import { describe, it, expect, beforeEach, vi } from "vitest";
import { NextRequest } from "next/server";
import { resetAndSeedTestDb } from "./test-helper";
import { prisma } from "@/lib/db";
import { SESSION_COOKIE_NAME, signSessionToken, type UserRole } from "@/lib/auth";
import { getCustomerProfile } from "@/lib/services/profile.service";

let activeSessionToken: string | undefined;

vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) =>
      name === SESSION_COOKIE_NAME && activeSessionToken
        ? { name, value: activeSessionToken }
        : undefined,
  }),
}));

import { GET as getOrders } from "@/app/api/orders/route";
import { GET as getReservations } from "@/app/api/reservations/route";
import { GET as getAdminStats } from "@/app/api/admin/stats/route";
import { GET as getAdminSettings, PUT as putAdminSettings } from "@/app/api/admin/settings/route";
import { GET as getAdminStaff } from "@/app/api/admin/staff/route";
import { POST as postAiParseOrder } from "@/app/api/ai/parse-order/route";

async function actAs(email: string | null) {
  if (!email) {
    activeSessionToken = undefined;
    return null;
  }
  const user = await prisma.user.findUniqueOrThrow({ where: { email } });
  activeSessionToken = await signSessionToken({
    userId: user.id,
    email: user.email,
    role: user.role as UserRole,
    fullName: user.fullName,
    branchCode: "CS1",
  });
  return user;
}

describe("HTTP Route RBAC Matrix & AI IDOR Protection (Guest / Customer / Chef / Staff / Admin)", () => {
  beforeEach(async () => {
    activeSessionToken = undefined;
    await resetAndSeedTestDb();
  });

  it("blocks unauthenticated Guests (401) and Customers (403) from orders, reservations, and admin APIs", async () => {
    // 1. Unauthenticated Guest -> 401 across protected endpoints
    await actAs(null);
    expect((await getOrders(new NextRequest("http://localhost:3000/api/orders"))).status).toBe(401);
    expect((await getReservations(new NextRequest("http://localhost:3000/api/reservations"))).status).toBe(401);
    expect((await getAdminStats(new NextRequest("http://localhost:3000/api/admin/stats"))).status).toBe(401);
    expect((await getAdminSettings()).status).toBe(401);
    expect((await getAdminStaff()).status).toBe(401);

    // 2. CUSTOMER -> 403 across all internal & admin endpoints
    await actAs("truongan@gmail.com");
    expect((await getOrders(new NextRequest("http://localhost:3000/api/orders"))).status).toBe(403);
    expect((await getReservations(new NextRequest("http://localhost:3000/api/reservations"))).status).toBe(403);
    expect((await getAdminStats(new NextRequest("http://localhost:3000/api/admin/stats"))).status).toBe(403);
    expect((await getAdminSettings()).status).toBe(403);
    expect((await getAdminStaff()).status).toBe(403);
  });

  it("restricts CHEF and STAFF from Admin settings/staff/revenue and redacts order prices for CHEF", async () => {
    // 1. CHEF: sees kitchen orders with ALL financial figures redacted (0), no revenue, blocked from reservations/settings/staff
    await actAs("bep@smartdine.vn");
    const chefOrdersRes = await getOrders(new NextRequest("http://localhost:3000/api/orders"));
    expect(chefOrdersRes.status).toBe(200);
    const chefOrdersBody = (await chefOrdersRes.json()) as {
      orders: { totalAmount: number; items: { unitPriceSnapshot: number }[] }[];
    };
    expect(chefOrdersBody.orders.length).toBeGreaterThan(0);
    for (const o of chefOrdersBody.orders) {
      expect(o.totalAmount).toBe(0);
      for (const it of o.items) {
        expect(it.unitPriceSnapshot).toBe(0);
      }
    }
    expect((await getReservations(new NextRequest("http://localhost:3000/api/reservations"))).status).toBe(403);
    const chefStats = await (await getAdminStats(new NextRequest("http://localhost:3000/api/admin/stats"))).json();
    expect(chefStats.stats.totalRevenue).toBeUndefined();
    expect((await getAdminSettings()).status).toBe(403);
    expect(
      (
        await putAdminSettings(
          new NextRequest("http://localhost:3000/api/admin/settings", {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ aiConfig: { mode: "deterministic" } }),
          })
        )
      ).status
    ).toBe(403);
    expect((await getAdminStaff()).status).toBe(403);

    // 2. STAFF: sees orders (with total for checkout) & reservations, NO totalRevenue, blocked from settings/staff
    await actAs("phucvu@smartdine.vn");
    const staffOrdersRes = await getOrders(new NextRequest("http://localhost:3000/api/orders"));
    expect(staffOrdersRes.status).toBe(200);
    const staffOrdersBody = (await staffOrdersRes.json()) as { orders: { totalAmount: number }[] };
    expect(staffOrdersBody.orders.some((o) => o.totalAmount > 0)).toBe(true);
    expect((await getReservations(new NextRequest("http://localhost:3000/api/reservations"))).status).toBe(200);
    const staffStats = await (await getAdminStats(new NextRequest("http://localhost:3000/api/admin/stats"))).json();
    expect(staffStats.stats.totalRevenue).toBeUndefined();
    expect((await getAdminSettings()).status).toBe(403);
    expect((await getAdminStaff()).status).toBe(403);

    // 3. ADMIN: full access including revenue, settings, and staff
    await actAs("an.nguyen@smartdine.vn");
    expect((await getOrders(new NextRequest("http://localhost:3000/api/orders"))).status).toBe(200);
    expect((await getReservations(new NextRequest("http://localhost:3000/api/reservations"))).status).toBe(200);
    const adminStats = await (await getAdminStats(new NextRequest("http://localhost:3000/api/admin/stats"))).json();
    expect(typeof adminStats.stats.totalRevenue).toBe("number");
    expect((await getAdminSettings()).status).toBe(200);
    expect((await getAdminStaff()).status).toBe(200);
  });

  it("prevents AI /api/ai/parse-order IDOR when a forged userId of another user is sent in request body", async () => {
    const victim = await prisma.user.create({
      data: {
        email: "victim.customer@smartdine.vn",
        passwordHash: "hash",
        fullName: "Khách Khác",
        phone: "0999888777",
        role: "CUSTOMER",
        allergenCodes: "[]",
        flavorPreferences: "[]",
        favoriteItemIds: "[]",
      },
    });
    const attacker = await actAs("truongan@gmail.com");
    expect(attacker).not.toBeNull();

    const res = await postAiParseOrder(
      new NextRequest("http://localhost:3000/api/ai/parse-order", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-forwarded-for": "test-idor-ip" },
        body: JSON.stringify({
          userId: victim.id,
          message: "Mình bị dị ứng trứng, thêm vào hồ sơ giúp mình",
          currentCart: [],
          excludeAllergens: [],
        }),
      })
    );
    expect(res.status).toBe(200);

    // Victim's profile MUST remain completely untouched!
    const victimProfile = await getCustomerProfile(victim.id);
    expect(victimProfile.allergenCodes).toEqual([]);

    // Mutation was applied ONLY to the authenticated caller's own profile
    const callerProfile = await getCustomerProfile(attacker!.id);
    expect(callerProfile.allergenCodes).toContain("egg");
  });
});

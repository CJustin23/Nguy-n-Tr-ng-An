import { describe, it, expect, beforeEach } from "vitest";
import { resetAndSeedTestDb } from "./test-helper";
import {
  authenticateUser,
  signSessionToken,
  verifySessionToken,
  hasRequiredRole,
  AuthError,
} from "@/lib/auth";
import { checkRateLimit, resetRateLimits } from "@/lib/rate-limit";
import {
  createOrUpdateMenuItem,
  deleteMenuItem,
  getAdminDashboardStats,
  listCustomersWithLoyalty,
  toggleDishAvailability,
  updateTableStatus,
} from "@/lib/services/admin.service";
import { createOrder, updateOrderStatus } from "@/lib/services/order.service";
import { upsertStaffMember } from "@/lib/services/staff.service";
import { prisma } from "@/lib/db";

describe("Task 5 — Auth (JWT/Bcrypt/Lockout), RBAC, Rate Limit & Admin Ops (F04 / SEC-01..05)", () => {
  beforeEach(async () => {
    await resetAndSeedTestDb();
    resetRateLimits();
  });

  it("hashes password with bcrypt, issues valid JWT, and locks account after 5 failed attempts", async () => {
    const user = await prisma.user.findUniqueOrThrow({ where: { email: "an.nguyen@smartdine.vn" } });
    expect(user.passwordHash).not.toBe("Admin1234!");
    expect(user.passwordHash.startsWith("$2")).toBe(true);

    // 5 consecutive wrong passwords -> 5th triggers lock, 6th throws 429 locked
    for (let i = 0; i < 5; i++) {
      await expect(authenticateUser("an.nguyen@smartdine.vn", "WrongPass!")).rejects.toBeInstanceOf(AuthError);
    }
    try {
      await authenticateUser("an.nguyen@smartdine.vn", "Admin1234!");
      expect.unreachable("Should be locked after 5 failed attempts");
    } catch (e) {
      expect(e).toBeInstanceOf(AuthError);
      expect((e as AuthError).statusCode).toBe(429);
    }

    // Chef account logs in cleanly and signs verifiable JWT
    const chef = await authenticateUser("bep@smartdine.vn", "Staff1234!");
    const chefToken = await signSessionToken({
      userId: chef.id,
      email: chef.email,
      role: chef.role,
      fullName: chef.fullName,
      branchCode: "CS1",
    });
    const chefPayload = await verifySessionToken(chefToken);
    expect(chefPayload?.role).toBe("CHEF");
    expect(chefPayload?.email).toBe("bep@smartdine.vn");

    // Front-of-house Staff account logs in cleanly and signs verifiable JWT
    const staff = await authenticateUser("phucvu@smartdine.vn", "Staff1234!");
    const staffToken = await signSessionToken({
      userId: staff.id,
      email: staff.email,
      role: staff.role,
      fullName: staff.fullName,
      branchCode: "CS1",
    });
    const staffPayload = await verifySessionToken(staffToken);
    expect(staffPayload?.role).toBe("STAFF");
    expect(staffPayload?.email).toBe("phucvu@smartdine.vn");
  });

  it("enforces strict RBAC separation between CUSTOMER, CHEF, STAFF, and ADMIN", () => {
    expect(hasRequiredRole("ADMIN", ["ADMIN"])).toBe(true);
    expect(hasRequiredRole("CHEF", ["ADMIN"])).toBe(false);
    expect(hasRequiredRole("CHEF", ["STAFF", "ADMIN"])).toBe(false);
    expect(hasRequiredRole("CHEF", ["CHEF", "STAFF", "ADMIN"])).toBe(true);
    expect(hasRequiredRole("STAFF", ["ADMIN"])).toBe(false);
    expect(hasRequiredRole("STAFF", ["STAFF", "ADMIN"])).toBe(true);
    expect(hasRequiredRole("CUSTOMER", ["CHEF", "STAFF", "ADMIN"])).toBe(false);
  });

  it("enforces 3-role order state machine (CHEF vs STAFF vs ADMIN) and immutability of finalized orders", async () => {
    const dish = await prisma.menuItem.findFirstOrThrow({ where: { isAvailable: true } });
    const order = await createOrder({
      tableCode: "T02",
      items: [{ menuItemId: dish.id, quantity: 1 }],
    });

    // STAFF cannot cook
    await expect(updateOrderStatus(order.id, "PREPARING", undefined, "STAFF")).rejects.toMatchObject({
      statusCode: 403,
    });
    // CHEF cannot skip straight to SERVED or checkout
    await expect(updateOrderStatus(order.id, "SERVED", undefined, "CHEF")).rejects.toThrow(/Nhận nấu/);
    await expect(updateOrderStatus(order.id, "COMPLETED", undefined, "CHEF")).rejects.toMatchObject({
      statusCode: 403,
    });

    // CHEF accepts order -> PREPARING
    const preparing = await updateOrderStatus(order.id, "PREPARING", undefined, "CHEF");
    expect(preparing.status).toBe("PREPARING");

    // STAFF cannot cancel mid-cook or mark SERVED
    await expect(updateOrderStatus(order.id, "CANCELLED", "Khách hủy", "STAFF")).rejects.toThrow(/chưa bắt đầu nấu/);
    await expect(updateOrderStatus(order.id, "SERVED", undefined, "STAFF")).rejects.toMatchObject({
      statusCode: 403,
    });

    // CHEF finishes cooking -> SERVED
    const served = await updateOrderStatus(order.id, "SERVED", undefined, "CHEF");
    expect(served.status).toBe("SERVED");

    // CHEF cannot collect payment; STAFF cannot cancel served order
    await expect(updateOrderStatus(order.id, "COMPLETED", undefined, "CHEF")).rejects.toMatchObject({
      statusCode: 403,
    });
    await expect(updateOrderStatus(order.id, "CANCELLED", "Hủy", "STAFF")).rejects.toThrow(/đã phục vụ/);

    // STAFF checks out -> COMPLETED
    const completed = await updateOrderStatus(order.id, "COMPLETED", undefined, "STAFF");
    expect(completed.status).toBe("COMPLETED");

    // Finalized order is immutable even for ADMIN
    await expect(updateOrderStatus(order.id, "PENDING", undefined, "ADMIN")).rejects.toThrow(/không thể thay đổi/);
  });

  it("auto-locks linked employee login on StaffMember INACTIVE and unlocks on ACTIVE", async () => {
    const member = await upsertStaffMember({
      fullName: "Nhân viên Phục vụ & Lễ tân",
      roleTitle: "Phục vụ bàn",
      department: "SERVICE",
      specialty: "Đón khách & Thu ngân",
      experienceYears: 2,
      phone: "0909888777",
      email: "phucvu@smartdine.vn",
      avatarUrl: "/images/avatar-an.jpg",
      bio: "Nhân sự thử nghiệm",
      shift: "09:00 – 22:00",
      status: "INACTIVE",
      showOnWeb: false,
      displayOrder: 99,
    });

    try {
      await authenticateUser("phucvu@smartdine.vn", "Staff1234!");
      expect.unreachable("Inactive employee must be blocked from login");
    } catch (err) {
      expect(err).toBeInstanceOf(AuthError);
      expect((err as AuthError).statusCode).toBe(403);
    }

    await upsertStaffMember({
      id: member.id,
      fullName: member.fullName,
      roleTitle: member.roleTitle,
      department: "SERVICE",
      specialty: member.specialty,
      experienceYears: member.experienceYears,
      phone: member.phone,
      email: member.email,
      avatarUrl: member.avatarUrl,
      bio: member.bio,
      shift: member.shift,
      status: "ACTIVE",
      showOnWeb: false,
      displayOrder: 99,
    });

    const restored = await authenticateUser("phucvu@smartdine.vn", "Staff1234!");
    expect(restored.role).toBe("STAFF");
  });

  it("enforces AI endpoint sliding-window rate limit (15 req/min/IP)", () => {
    for (let i = 0; i < 15; i++) {
      expect(checkRateLimit("127.0.0.1", 15).allowed).toBe(true);
    }
    expect(checkRateLimit("127.0.0.1", 15).allowed).toBe(false);
  });

  it("toggles dish availability and returns accurate Admin dashboard metrics", async () => {
    const pho = await prisma.menuItem.findFirstOrThrow({ where: { name: "Phở bò tái nạm" } });
    const toggled = await toggleDishAvailability(pho.id, false);
    expect(toggled.isAvailable).toBe(false);

    const stats = await getAdminDashboardStats();
    expect(stats.totalOrders).toBeGreaterThanOrEqual(3);
    expect(stats.aiOrderRate).toBeGreaterThan(0);
    expect(stats.jsonValidRate).toBe(100);
    expect(stats.memberStats.totalMembers).toBeGreaterThanOrEqual(1);

    const customers = await listCustomersWithLoyalty();
    expect(customers.length).toBeGreaterThanOrEqual(1);
    expect(customers[0].loyalty.tier).toBe("Bạc");

    const t01 = await prisma.diningTable.findUniqueOrThrow({ where: { tableCode: "T01" } });
    const updatedTbl = await updateTableStatus(t01.id, "INACTIVE");
    expect(updatedTbl.status).toBe("INACTIVE");

    // Existing ordered dish cannot be deleted (preserves OrderItem snapshot integrity)
    const bunCha = await prisma.menuItem.findFirstOrThrow({ where: { name: "Bún chả Hà Nội" } });
    await expect(deleteMenuItem(bunCha.id)).rejects.toThrow(/Tạm hết/);

    // Brand new un-ordered dish can be created and cleanly deleted
    const cat = await prisma.category.findFirstOrThrow();
    const freshDish = await createOrUpdateMenuItem({
      categoryId: cat.id,
      name: "Món thử nghiệm Admin",
      description: "Món tạm test",
      price: 45000,
      imageUrl: "/images/dish-pho.jpg",
      spicyLevel: 0,
      tasteTags: ["Thanh đạm"],
      isVegetarian: true,
      isAvailable: true,
      allergenCodes: [],
    });
    await deleteMenuItem(freshDish.id);
    const missing = await prisma.menuItem.findUnique({ where: { id: freshDish.id } });
    expect(missing).toBeNull();
  });
});

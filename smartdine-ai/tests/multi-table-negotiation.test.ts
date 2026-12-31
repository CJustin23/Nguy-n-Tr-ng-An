import { describe, it, expect, beforeEach } from "vitest";
import { resetAndSeedTestDb } from "./test-helper";
import { prisma } from "@/lib/db";
import {
  checkAvailability,
  createMultiTableReservation,
  createReservation,
  NegotiationRequiredError,
} from "@/lib/services/reservation.service";
import { updateAdminSettings } from "@/lib/services/site-config.service";
import {
  createGroupBookingInquiry,
  listGroupBookingInquiries,
  updateGroupBookingInquiryStatus,
} from "@/lib/services/group-inquiry.service";
import { parseNaturalOrder } from "@/lib/ai/orchestrator";
import { DeterministicVietnameseAiProvider } from "@/lib/ai/provider";

describe("Multi-Table Limit & Store Negotiation Policy", () => {
  beforeEach(async () => {
    await resetAndSeedTestDb();
  });

  it("allows booking up to maxOnlineTables (2-3 tables) atomically when combined seats cover guestCount", async () => {
    const tables = await prisma.diningTable.findMany({
      where: { tableCode: { in: ["T02", "T03"] } },
      orderBy: { tableCode: "asc" },
    });
    expect(tables).toHaveLength(2);

    const created = await createMultiTableReservation({
      tableIds: tables.map((t) => t.id),
      date: "2026-12-24",
      time: "19:00",
      guestCount: 8,
      customerName: "Trần Thị Minh",
      customerPhone: "0987654321",
    });

    expect(created).toHaveLength(2);
    expect(created[0].note).toContain("Nhóm 2 bàn");
    expect(created.reduce((s, r) => s + r.guestCount, 0)).toBe(8);
  });

  it("blocks booking > maxOnlineTables (4 tables) in one request with NegotiationRequiredError (422)", async () => {
    const tables = await prisma.diningTable.findMany({
      where: { tableCode: { in: ["T02", "T03", "T05", "T06"] } },
    });
    expect(tables).toHaveLength(4);

    await expect(
      createMultiTableReservation({
        tableIds: tables.map((t) => t.id),
        date: "2026-12-24",
        time: "19:00",
        guestCount: 12,
        customerName: "Nguyễn Văn Đoàn",
        customerPhone: "0977112233",
      })
    ).rejects.toSatisfy((err: unknown) => {
      expect(err).toBeInstanceOf(NegotiationRequiredError);
      const ne = err as NegotiationRequiredError;
      expect(ne.statusCode).toBe(422);
      expect(ne.code).toBe("STORE_NEGOTIATION_REQUIRED");
      expect(ne.policy.hotline).toBeTruthy();
      expect(ne.message).toContain("liên hệ trực tiếp cửa hàng");
      return true;
    });

    const countInDb = await prisma.reservation.count({
      where: { customerPhone: "0977112233" },
    });
    expect(countInDb).toBe(0);
  });

  it("prevents bypassing maxOnlineTables via multiple separate bookings by the same customer in overlapping 120-min slot", async () => {
    const [t02, t03, t05, t06] = await Promise.all([
      prisma.diningTable.findUniqueOrThrow({ where: { tableCode: "T02" } }),
      prisma.diningTable.findUniqueOrThrow({ where: { tableCode: "T03" } }),
      prisma.diningTable.findUniqueOrThrow({ where: { tableCode: "T05" } }),
      prisma.diningTable.findUniqueOrThrow({ where: { tableCode: "T06" } }),
    ]);

    // 1st booking: 2 tables at 19:00 -> allowed (2/3)
    await createMultiTableReservation({
      tableIds: [t02.id, t03.id],
      date: "2026-12-25",
      time: "19:00",
      guestCount: 6,
      customerName: "Lê Quốc Bảo",
      customerPhone: "0966554433",
    });

    // 2nd booking: 1 more table at 19:30 (overlaps 19:00-21:00) -> allowed (3/3)
    await createReservation({
      tableId: t05.id,
      date: "2026-12-25",
      time: "19:30",
      guestCount: 4,
      customerName: "Lê Quốc Bảo",
      customerPhone: "0966554433",
    });

    // 3rd booking: 4th table at 20:00 (still overlaps!) -> MUST be blocked with NegotiationRequiredError
    await expect(
      createReservation({
        tableId: t06.id,
        date: "2026-12-25",
        time: "20:00",
        guestCount: 4,
        customerName: "Lê Quốc Bảo",
        customerPhone: "0966554433",
      })
    ).rejects.toBeInstanceOf(NegotiationRequiredError);
  });

  it("flags requiresStoreNegotiation on availability check when tableCount or guestCount exceeds Admin-configured limit", async () => {
    const defaultOver = await checkAvailability({
      date: "2026-12-24",
      time: "19:00",
      guestCount: 16,
      tableCount: 4,
    });
    expect(defaultOver.requiresStoreNegotiation).toBe(true);
    expect(defaultOver.availableTables).toHaveLength(0);
    expect(defaultOver.negotiationReason).toContain("1900 6868");

    // Admin tightens threshold to max 2 tables / 8 guests
    await updateAdminSettings({
      reservationPolicy: {
        maxOnlineTables: 2,
        maxOnlineGuests: 8,
      },
    });

    const tightenedCheck = await checkAvailability({
      date: "2026-12-24",
      time: "19:00",
      guestCount: 8,
      tableCount: 3,
    });
    expect(tightenedCheck.requiresStoreNegotiation).toBe(true);
    expect(tightenedCheck.policy.maxOnlineTables).toBe(2);
    expect(tightenedCheck.policy.maxOnlineGuests).toBe(8);
  });

  it("persists and updates store-negotiation group booking inquiries cleanly", async () => {
    const inquiry = await createGroupBookingInquiry({
      customerName: "Phạm Minh Đức",
      customerPhone: "0911888999",
      branchCode: "CS1",
      date: "2026-12-26",
      time: "18:30",
      requestedTables: 5,
      guestCount: 24,
      note: "Đặt tiệc tất niên công ty cần ghép 5 bàn liền kề",
      source: "MOBILE_APP",
    });
    expect(inquiry.inquiryCode).toMatch(/^GRP-20261226-[0-9A-F]{4}$/);
    expect(inquiry.status).toBe("PENDING");

    const listed = await listGroupBookingInquiries();
    expect(listed.some((i) => i.id === inquiry.id)).toBe(true);

    const updated = await updateGroupBookingInquiryStatus(
      inquiry.id,
      "CONFIRMED",
      "Đã gọi khách chốt ghép khu VIP + T02-T05"
    );
    expect(updated.status).toBe("CONFIRMED");
    expect(updated.staffNote).toContain("khu VIP");
  });

  it("forces AI Copilot to require store negotiation when customer asks to book > maxOnlineTables or > maxOnlineGuests", async () => {
    const provider = new DeterministicVietnameseAiProvider();
    const res = await parseNaturalOrder(
      {
        message: "Đặt giúp anh 5 bàn cho 20 người tối nay lúc 19h nhé",
        currentCart: [],
        excludeAllergens: [],
      },
      { provider }
    );

    expect(res.status).toBe("NEEDS_CLARIFICATION");
    expect(res.available_tables ?? []).toHaveLength(0);
    expect(res.app_effects?.some((e) => e.type === "BOOK_TABLE")).toBe(false);
    const contactEffect = res.app_effects?.find((e) => e.type === "REQUIRE_STORE_CONTACT");
    expect(contactEffect).toBeDefined();
    expect(contactEffect?.requested_tables).toBe(5);
    expect(contactEffect?.requested_guests).toBe(20);
    expect(res.assistant_reply).toContain("liên hệ trực tiếp cửa hàng");
    expect(res.assistant_reply).toContain("1900 6868");
  });
});

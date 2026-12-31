import { describe, it, expect, beforeEach } from "vitest";
import { resetAndSeedTestDb } from "./test-helper";
import {
  checkAvailability,
  createReservation,
  lookupReservation,
  cancelReservation,
  checkInReservation,
  ConflictError,
  ValidationError,
} from "@/lib/services/reservation.service";
import { prisma } from "@/lib/db";
import { createOrder } from "@/lib/services/order.service";

describe("Task 3 — Table Reservation, 120-Min Conflict Lock & Lookup/Cancel (F02 / UC-02, UC-03)", () => {
  beforeEach(async () => {
    await resetAndSeedTestDb();
  });

  it("blocks overlapping 120-min booking on same table with ConflictError (409)", async () => {
    const t02 = await prisma.diningTable.findUniqueOrThrow({ where: { tableCode: "T02" } });

    const first = await createReservation({
      tableId: t02.id,
      date: "2026-12-22",
      time: "19:00",
      guestCount: 4,
      customerName: "Nguyễn Trường An",
      customerPhone: "0912345678",
      note: "Bàn gia đình",
    });
    expect(first.bookingCode).toMatch(/^RES-20261222-[0-9A-F]{8}$/);
    expect(first.endTime.getTime() - first.startTime.getTime()).toBe(120 * 60 * 1000);

    // 19:30 overlaps 19:00..21:00 -> MUST throw 409 ConflictError
    await expect(
      createReservation({
        tableId: t02.id,
        date: "2026-12-22",
        time: "19:30",
        guestCount: 2,
        customerName: "Khách B",
        customerPhone: "0988776655",
      })
    ).rejects.toBeInstanceOf(ConflictError);

    // 18:59 overlaps 19:00..21:00 -> MUST throw 409 ConflictError
    await expect(
      createReservation({
        tableId: t02.id,
        date: "2026-12-22",
        time: "18:59",
        guestCount: 2,
        customerName: "Khách C",
        customerPhone: "0988776654",
      })
    ).rejects.toBeInstanceOf(ConflictError);
  });

  it("allows boundary-touching reservation immediately after 120-min slot ends (21:00)", async () => {
    const t02 = await prisma.diningTable.findUniqueOrThrow({ where: { tableCode: "T02" } });
    await createReservation({
      tableId: t02.id,
      date: "2026-12-22",
      time: "19:00",
      guestCount: 4,
      customerName: "Nguyễn Trường An",
      customerPhone: "0912345678",
    });

    const nextSlot = await createReservation({
      tableId: t02.id,
      date: "2026-12-22",
      time: "21:00",
      guestCount: 2,
      customerName: "Khách tiếp theo",
      customerPhone: "0911223344",
    });
    expect(nextSlot.status).toBe("PENDING");
  });

  it("enforces SEC-05 lookup with exact bookingCode + customerPhone and 60-min cancel rule", async () => {
    // Wrong phone returns null
    const wrongPhone = await lookupReservation("RES-20261220-8F2A", "0999999999");
    expect(wrongPhone).toBeNull();

    // Right phone returns record
    const found = await lookupReservation("RES-20261220-8F2A", "0912345678");
    expect(found).not.toBeNull();
    expect(found!.customerName).toBe("Nguyễn Trường An");

    // Cancel < 60 min before 19:00 (e.g. at 18:15) -> rejected
    const tooLate = new Date("2026-12-20T18:15:00+07:00");
    await expect(
      cancelReservation("RES-20261220-8F2A", "0912345678", tooLate)
    ).rejects.toBeInstanceOf(ValidationError);

    // RES-20261220-8F2A already has a PREPARING kitchen order (ORD-20261220-015) -> blocked even >= 60 min early
    const inTime = new Date("2026-12-20T16:00:00+07:00");
    await expect(
      cancelReservation("RES-20261220-8F2A", "0912345678", inTime)
    ).rejects.toThrow(/đang chế biến/);

    // Fresh table + linked PENDING order cancelled >= 60 min early -> auto-cancels linked PENDING order & frees table
    const t04 = await prisma.diningTable.findUniqueOrThrow({ where: { tableCode: "T04" } });
    const pho = await prisma.menuItem.findFirstOrThrow({ where: { isAvailable: true } });
    const comboOrder = await createOrder({
      items: [{ menuItemId: pho.id, quantity: 2 }],
      reservation: {
        tableId: t04.id,
        date: "2026-12-23",
        time: "19:00",
        guestCount: 2,
        customerName: "Nguyễn Trường An",
        customerPhone: "0912345678",
      },
    });
    const comboCode = comboOrder.reservation!.bookingCode;

    const cancelled = await cancelReservation(
      comboCode,
      "0912345678",
      new Date("2026-12-23T16:00:00+07:00")
    );
    expect(cancelled.status).toBe("CANCELLED");
    expect(cancelled.cancelledLinkedOrderCodes).toContain(comboOrder.orderCode);

    const linkedAfter = await prisma.order.findUniqueOrThrow({ where: { id: comboOrder.id } });
    expect(linkedAfter.status).toBe("CANCELLED");
    const t04After = await prisma.diningTable.findUniqueOrThrow({ where: { id: t04.id } });
    expect(t04After.status).toBe("AVAILABLE");

    const avail = await checkAvailability({ date: "2026-12-23", time: "19:00", guestCount: 2, area: "INDOOR" });
    expect(avail.availableTables.some((t) => t.tableCode === "T04")).toBe(true);
  });

  it("supports Chick-fil-A style self check-in with SEC-05 phone check and marks table OCCUPIED", async () => {
    await expect(
      checkInReservation("RES-20261220-8F2A", "0999999999")
    ).rejects.toBeInstanceOf(ValidationError);

    const checkedIn = await checkInReservation("RES-20261220-8F2A", "0912345678");
    expect(checkedIn.status).toBe("CHECKED_IN");

    const table = await prisma.diningTable.findUniqueOrThrow({ where: { tableCode: "T05" } });
    expect(table.status).toBe("OCCUPIED");
  });
});

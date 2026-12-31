import { describe, it, expect, beforeEach } from "vitest";
import { resetAndSeedTestDb } from "./test-helper";
import {
  createOrder,
  getOrderByCode,
  updateOrderStatus,
  addTableServiceRequest,
  cancelOrderByCustomer,
} from "@/lib/services/order.service";
import {
  updateCustomerPreferences,
  getCustomerProfile,
  getCustomerHistory,
} from "@/lib/services/profile.service";
import { computeLoyaltySummary } from "@/lib/loyalty";
import { prisma } from "@/lib/db";

describe("Task 4 — Orders (DB Price Snapshots), Status Lifecycle & Customer Profile (F03, F07)", () => {
  beforeEach(async () => {
    await resetAndSeedTestDb();
  });

  it("calculates total strictly from DB price and preserves snapshots when menu price changes", async () => {
    const pho = await prisma.menuItem.findFirstOrThrow({ where: { name: "Phở bò tái nạm" } });
    const tra = await prisma.menuItem.findFirstOrThrow({ where: { name: "Trà đào cam sả" } });

    const order = await createOrder({
      tableCode: "T02",
      source: "MANUAL",
      items: [
        { menuItemId: pho.id, quantity: 2, itemNote: "Ít hành" },
        { menuItemId: tra.id, quantity: 1, itemNote: "Ít ngọt" },
      ],
    });

    expect(order.totalAmount).toBe(65000 * 2 + 35000);
    expect(order.orderCode).toMatch(/^ORD-\d{8}-[0-9A-F]{8}$/);

    // Mutate menu price AFTER order creation -> order snapshot MUST NOT change
    await prisma.menuItem.update({ where: { id: pho.id }, data: { price: 99000 } });
    const reloaded = await getOrderByCode(order.orderCode);
    expect(reloaded!.totalAmount).toBe(165000);
    expect(reloaded!.items.find((i) => i.menuItemId === pho.id)!.unitPriceSnapshot).toBe(65000);
  });

  it("rejects creating an order containing an out-of-stock dish", async () => {
    const goiCuon = await prisma.menuItem.findFirstOrThrow({ where: { name: "Gỏi cuốn tôm thịt" } });
    await expect(
      createOrder({
        tableCode: "T02",
        source: "MANUAL",
        items: [{ menuItemId: goiCuon.id, quantity: 1 }],
      })
    ).rejects.toThrow(/tạm hết/i);
  });

  it("advances order lifecycle PENDING -> PREPARING -> SERVED -> COMPLETED", async () => {
    const existing = await getOrderByCode("ORD-20261220-016");
    expect(existing!.status).toBe("PENDING");

    const preparing = await updateOrderStatus(existing!.id, "PREPARING");
    expect(preparing.status).toBe("PREPARING");

    const served = await updateOrderStatus(existing!.id, "SERVED");
    expect(served.status).toBe("SERVED");

    const completed = await updateOrderStatus(existing!.id, "COMPLETED");
    expect(completed.status).toBe("COMPLETED");
  });

  it("persists customer allergen & flavor profile (UC-08 / F07)", async () => {
    const user = await prisma.user.findUniqueOrThrow({ where: { email: "truongan@gmail.com" } });
    await updateCustomerPreferences(user.id, {
      flavorPreferences: ["Chay", "Ít cay"],
      allergenCodes: ["peanut", "shellfish", "dairy"],
    });
    const profile = await getCustomerProfile(user.id);
    expect(profile.allergenCodes).toEqual(["peanut", "shellfish", "dairy"]);
    expect(profile.flavorPreferences).toEqual(["Chay", "Ít cay"]);
  });

  it("atomically books selected table when ordering dishes first, and rolls back on 120-min table conflict", async () => {
    const pho = await prisma.menuItem.findFirstOrThrow({ where: { name: "Phở bò tái nạm" } });
    const tableT03 = await prisma.diningTable.findUniqueOrThrow({ where: { tableCode: "T03" } });
    const user = await prisma.user.findUniqueOrThrow({ where: { email: "truongan@gmail.com" } });

    const beforeOrderCount = await prisma.order.count();

    const order = await createOrder({
      userId: user.id,
      source: "MANUAL",
      items: [{ menuItemId: pho.id, quantity: 2 }],
      reservation: {
        tableId: tableT03.id,
        date: "2026-12-24",
        time: "19:00",
        guestCount: 4,
        customerName: "Nguyễn Trường An",
        customerPhone: "0912345678",
        note: "Đặt món xong rồi chọn bàn T03",
      },
    });

    expect(order.totalAmount).toBe(130000);
    expect(order.table?.tableCode).toBe("T03");
    expect(order.reservation?.bookingCode).toMatch(/^RES-20261224-/);
    expect(order.reservationId).not.toBeNull();

    // Conflicting checkout on same table within 120-min window MUST reject and NOT create an orphan order
    const countAfterFirst = await prisma.order.count();
    expect(countAfterFirst).toBe(beforeOrderCount + 1);

    await expect(
      createOrder({
        userId: user.id,
        source: "MANUAL",
        items: [{ menuItemId: pho.id, quantity: 1 }],
        reservation: {
          tableId: tableT03.id,
          date: "2026-12-24",
          time: "19:30",
          guestCount: 2,
          customerName: "Khách trùng giờ",
          customerPhone: "0988776655",
        },
      })
    ).rejects.toThrow(/trùng/i);

    const countAfterConflict = await prisma.order.count();
    expect(countAfterConflict).toBe(countAfterFirst);
  });

  it("persists Haidilao-style table service requests and computes confirmed vs pending Yum Rewards points", async () => {
    const updated = await addTableServiceRequest("ORD-20261220-015", "Xin thêm đá");
    expect(updated.note).toContain("Xin thêm đá");

    const user = await prisma.user.findUniqueOrThrow({ where: { email: "truongan@gmail.com" } });
    const historyPending = await getCustomerHistory(user.id);
    expect(historyPending.orders.length).toBeGreaterThanOrEqual(1);
    expect(historyPending.orders[0].items.length).toBeGreaterThan(0);
    // Seeded ORD-20261220-015 starts in PREPARING -> appears in pendingPoints without prematurely unlocking Gold
    expect(historyPending.loyalty.confirmedPoints).toBe(0);
    expect(historyPending.loyalty.pendingPoints).toBe(
      Math.floor(historyPending.loyalty.pendingSpent / 10000)
    );
    expect(["Bạc", "Vàng", "Kim Cương"]).toContain(historyPending.loyalty.tier);

    // Completing the order locks in confirmed points from DB
    await updateOrderStatus(updated.id, "COMPLETED");
    const historyCompleted = await getCustomerHistory(user.id);
    expect(historyCompleted.loyalty.confirmedPoints).toBe(
      Math.floor(historyCompleted.loyalty.confirmedSpent / 10000)
    );
  });

  it("enforces lifetime tier progression (Bạc -> Vàng -5% x1.2 -> Kim Cương -10% x1.5), blocks PENDING exploit, safely releases tables, and aggregates >10 orders", async () => {
    const user = await prisma.user.findUniqueOrThrow({ where: { email: "truongan@gmail.com" } });
    const pho = await prisma.menuItem.findFirstOrThrow({ where: { name: "Phở bò tái nạm" } });

    // 1. Pure math check: settled Vàng vs progress vs CANCELLED + unpaid PENDING anti-abuse guard
    const goldEdge = computeLoyaltySummary([{ status: "COMPLETED", totalAmount: 500_000 }]);
    expect(goldEdge.tier).toBe("Vàng");
    expect(goldEdge.discountPercent).toBe(5);
    expect(goldEdge.earnMultiplier).toBe(1.2);
    expect(goldEdge.progressPercent).toBe(0);
    expect(goldEdge.pointsToNextTier).toBe(100);

    const goldMid = computeLoyaltySummary([
      { status: "COMPLETED", totalAmount: 1_000_000 },
      { status: "CANCELLED", totalAmount: 5_000_000 }, // ignored
    ]);
    expect(goldMid.points).toBe(100);
    expect(goldMid.tier).toBe("Vàng");
    expect(goldMid.progressPercent).toBe(50);

    const pendingOnly = computeLoyaltySummary([{ status: "PENDING", totalAmount: 2_000_000 }]);
    expect(pendingOnly.points).toBe(0);
    expect(pendingOnly.pendingPoints).toBe(200);
    expect(pendingOnly.tier).toBe("Bạc");
    expect(pendingOnly.discountPercent).toBe(0);

    // 2. Unpaid PENDING orders (>10) do NOT unlock Gold -5% until Admin fulfills/completes them
    const createdBatch = [];
    for (let i = 0; i < 10; i++) {
      const ord = await createOrder({
        userId: user.id,
        tableCode: "T03",
        items: [{ menuItemId: pho.id, quantity: 1 }], // 65.000đ each
      });
      createdBatch.push(ord);
    }
    const beforeFulfill = await getCustomerHistory(user.id);
    expect(beforeFulfill.loyalty.tier).toBe("Bạc");
    expect(beforeFulfill.loyalty.discountPercent).toBe(0);

    for (const ord of createdBatch) {
      await updateOrderStatus(ord.id, "COMPLETED");
    }
    const afterGold = await getCustomerHistory(user.id);
    expect(afterGold.loyalty.orderCount).toBeGreaterThanOrEqual(11);
    expect(afterGold.loyalty.tier).toBe("Vàng");
    expect(afterGold.loyalty.discountPercent).toBe(5);
    expect(afterGold.loyalty.earnMultiplier).toBe(1.2);

    // 3. Next order as Hạng Vàng receives 5% DB discount automatically (2 * 65.000 = 130.000 -> 123.500đ)
    const goldOrder = await createOrder({
      userId: user.id,
      tableCode: "T03",
      items: [{ menuItemId: pho.id, quantity: 2 }],
    });
    expect(goldOrder.memberDiscount.tier).toBe("Vàng");
    expect(goldOrder.memberDiscount.discountPercent).toBe(5);
    expect(goldOrder.totalAmount).toBe(123500);
    await updateOrderStatus(goldOrder.id, "COMPLETED");

    // 4. Push past 150 confirmed points -> Kim Cương (-10% auto discount, x1.5 earn multiplier)
    const pushDiamond = await createOrder({
      userId: user.id,
      tableCode: "VIP1",
      items: [{ menuItemId: pho.id, quantity: 12 }],
    });
    await updateOrderStatus(pushDiamond.id, "COMPLETED");

    const diamondHist = await getCustomerHistory(user.id);
    expect(diamondHist.loyalty.tier).toBe("Kim Cương");
    expect(diamondHist.loyalty.discountPercent).toBe(10);
    expect(diamondHist.loyalty.earnMultiplier).toBe(1.5);
    expect(diamondHist.loyalty.progressPercent).toBe(100);

    const diamondOrder = await createOrder({
      userId: user.id,
      tableCode: "VIP1",
      items: [{ menuItemId: pho.id, quantity: 2 }], // 130.000 - 10% = 117.000đ
    });
    expect(diamondOrder.memberDiscount.tier).toBe("Kim Cương");
    expect(diamondOrder.memberDiscount.discountPercent).toBe(10);
    expect(diamondOrder.totalAmount).toBe(117000);

    // 5. Safe multi-order table guard: cancelling/completing 1 of 2 orders at T04 must keep T04 OCCUPIED
    const o1 = await createOrder({ tableCode: "T04", items: [{ menuItemId: pho.id, quantity: 1 }] });
    const o2 = await createOrder({ tableCode: "T04", items: [{ menuItemId: pho.id, quantity: 1 }] });
    await updateOrderStatus(o1.id, "CANCELLED", "Khách đổi ý");
    const t04Mid = await prisma.diningTable.findUniqueOrThrow({ where: { tableCode: "T04" } });
    expect(t04Mid.status).toBe("OCCUPIED");

    await updateOrderStatus(o2.id, "COMPLETED");
    const t04End = await prisma.diningTable.findUniqueOrThrow({ where: { tableCode: "T04" } });
    expect(t04End.status).toBe("AVAILABLE");

    await expect(updateOrderStatus(o2.id, "CANCELLED")).rejects.toThrow(/Không thể hủy/);
  });

  it("enforces customer self-cancel policy: allowed only while PENDING within 5 min, blocked once PREPARING or PAID/COMPLETED", async () => {
    const user = await prisma.user.findFirstOrThrow({ where: { email: "truongan@gmail.com" } });
    const pho = await prisma.menuItem.findFirstOrThrow({ where: { name: "Phở bò tái nạm" } });

    const freshOrder = await createOrder({
      userId: user.id,
      tableCode: "T04",
      items: [{ menuItemId: pho.id, quantity: 1 }],
    });

    // Wrong phone rejected
    await expect(
      cancelOrderByCustomer(freshOrder.orderCode, {
        customerPhone: "0999000111",
        now: new Date(freshOrder.createdAt.getTime() + 60_000),
      })
    ).rejects.toThrow(/không khớp/);

    // Past 5-minute window rejected
    await expect(
      cancelOrderByCustomer(freshOrder.orderCode, {
        customerPhone: user.phone,
        now: new Date(freshOrder.createdAt.getTime() + 6 * 60_000),
      })
    ).rejects.toThrow(/5 phút/);

    // Within 5 minutes & still PENDING -> succeeds and releases T04
    const cancelled = await cancelOrderByCustomer(freshOrder.orderCode, {
      customerPhone: user.phone,
      now: new Date(freshOrder.createdAt.getTime() + 2 * 60_000),
    });
    expect(cancelled.status).toBe("CANCELLED");
    const t04 = await prisma.diningTable.findUniqueOrThrow({ where: { tableCode: "T04" } });
    expect(t04.status).toBe("AVAILABLE");

    // Once kitchen starts PREPARING or settles COMPLETED -> blocked
    const cookingOrder = await createOrder({
      userId: user.id,
      tableCode: "T04",
      items: [{ menuItemId: pho.id, quantity: 1 }],
    });
    await updateOrderStatus(cookingOrder.id, "PREPARING");
    await expect(
      cancelOrderByCustomer(cookingOrder.orderCode, {
        customerPhone: user.phone,
        now: new Date(cookingOrder.createdAt.getTime() + 60_000),
      })
    ).rejects.toThrow(/đang chế biến/);

    await updateOrderStatus(cookingOrder.id, "COMPLETED");
    await expect(
      cancelOrderByCustomer(cookingOrder.orderCode, {
        customerPhone: user.phone,
        now: new Date(cookingOrder.createdAt.getTime() + 60_000),
      })
    ).rejects.toThrow(/đã phục vụ hoặc đã thanh toán/);
  });
});

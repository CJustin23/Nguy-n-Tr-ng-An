import { describe, it, expect, beforeEach } from "vitest";
import { resetAndSeedTestDb } from "./test-helper";
import { prisma } from "@/lib/db";
import { createOrder } from "@/lib/services/order.service";
import {
  confirmOrderByStaff,
  reviewDishCancelRequest,
  staffSplitTableItems,
  updateSingleOrderItemStatus,
} from "@/lib/services/item-workflow.service";
import {
  createPurchaseRequest,
  ensureBranchInventoryAndRecipes,
  recordInventoryAdjustment,
  reviewPurchaseRequest,
  transferInventoryBetweenBranches,
} from "@/lib/services/inventory.service";
import {
  closeCashierShift,
  openCashierShift,
  refundPaidOrder,
  settleCashierBill,
} from "@/lib/services/cashier.service";
import { getPublicSiteConfig, updateAdminSettings } from "@/lib/services/site-config.service";
import { BRANCHES } from "@/lib/web-pr-data";

describe("Full Restaurant Chain Operations (Step 4 Gate, Per-Dish KDS, Inventory, Cashier, Branch Activation)", () => {
  beforeEach(async () => {
    await resetAndSeedTestDb();
  });

  it("enforces Step 4 confirmation gate, per-dish KDS progression, and automatic ingredient deduction", async () => {
    await ensureBranchInventoryAndRecipes("CS1");
    const dishes = await prisma.menuItem.findMany({
      where: { isAvailable: true, name: { contains: "Phở" } },
      take: 1,
    });
    const pho =
      dishes[0] ?? (await prisma.menuItem.findFirstOrThrow({ where: { isAvailable: true } }));

    // Customer places dine-in order with Step 4 confirmation gate
    const order = await createOrder({
      branchCode: "CS1",
      tableCode: "T05",
      source: "MANUAL",
      requireStaffConfirm: true,
      items: [{ menuItemId: pho.id, quantity: 2, itemNote: "Ít hành" }],
    });

    expect(order.confirmedByStaff).toBe(false);
    expect(order.items[0].itemStatus).toBe("WAIT_CONFIRM");

    // Kitchen CANNOT cook before Staff confirms (Step 4 gate)
    await expect(
      updateSingleOrderItemStatus({
        itemId: order.items[0].id,
        nextStatus: "COOKING",
        actorRole: "CHEF",
        actorName: "Đầu bếp",
      })
    ).rejects.toThrow("Bước 4");

    // Staff confirms order -> moves items to QUEUED for Kitchen
    const confirmed = await confirmOrderByStaff(order.id, "PV Minh");
    expect(confirmed.confirmedByStaff).toBe(true);
    expect(confirmed.items[0].itemStatus).toBe("QUEUED");

    // Record stock before cooking
    const recipes = await prisma.dishRecipe.findMany({ where: { menuItemId: pho.id } });
    expect(recipes.length).toBeGreaterThan(0);
    const firstIngBefore = await prisma.ingredient.findUniqueOrThrow({
      where: { branchCode_name: { branchCode: "CS1", name: recipes[0].ingredientName } },
    });

    // Chef starts COOKING -> automatically deducts ingredient stock & records AUTO_DEDUCT
    const cookingRes = await updateSingleOrderItemStatus({
      itemId: order.items[0].id,
      nextStatus: "COOKING",
      actorRole: "CHEF",
      actorName: "Bếp nóng",
    });
    expect(cookingRes.item.itemStatus).toBe("COOKING");
    expect(cookingRes.order.status).toBe("PREPARING");
    expect(cookingRes.inventoryResult?.deducted.length).toBeGreaterThan(0);

    const firstIngAfter = await prisma.ingredient.findUniqueOrThrow({
      where: { id: firstIngBefore.id },
    });
    expect(firstIngAfter.stockQty).toBeLessThan(firstIngBefore.stockQty);

    const autoTx = await prisma.inventoryTransaction.findFirst({
      where: { branchCode: "CS1", ingredientId: firstIngBefore.id, type: "AUTO_DEDUCT" },
    });
    expect(autoTx).not.toBeNull();

    // Chef finishes READY -> Staff marks DELIVERED
    await updateSingleOrderItemStatus({
      itemId: order.items[0].id,
      nextStatus: "READY",
      actorRole: "CHEF",
      actorName: "Bếp nóng",
    });
    const delivered = await updateSingleOrderItemStatus({
      itemId: order.items[0].id,
      nextStatus: "DELIVERED",
      actorRole: "STAFF",
      actorName: "PV Minh",
    });
    expect(delivered.item.itemStatus).toBe("DELIVERED");
    expect(delivered.order.status).toBe("SERVED");
  });

  it("auto-disables dependent menu dishes when an ingredient stock drops to 0 during cooking", async () => {
    await ensureBranchInventoryAndRecipes("CS1");
    const recipe = await prisma.dishRecipe.findFirstOrThrow();
    const dish = await prisma.menuItem.findUniqueOrThrow({ where: { id: recipe.menuItemId } });

    // Set ingredient stock equal to exactly 1 serving so cooking 1 serving hits 0
    await prisma.ingredient.update({
      where: { branchCode_name: { branchCode: "CS1", name: recipe.ingredientName } },
      data: { stockQty: recipe.qtyPerServing },
    });

    const order = await createOrder({
      branchCode: "CS1",
      tableCode: "T05",
      source: "STAFF_POS",
      items: [{ menuItemId: dish.id, quantity: 1 }],
    });

    const res = await updateSingleOrderItemStatus({
      itemId: order.items[0].id,
      nextStatus: "COOKING",
      actorRole: "CHEF",
      actorName: "Bếp",
    });
    expect(res.inventoryResult?.autoDisabledDishes).toContain(dish.name);

    const refreshedDish = await prisma.menuItem.findUniqueOrThrow({ where: { id: dish.id } });
    expect(refreshedDish.isAvailable).toBe(false);
  });

  it("enforces cancel exception rules (direct before cooking vs Manager approval + waste after cooking) and supports table split", async () => {
    await ensureBranchInventoryAndRecipes("CS1");
    const [d1, d2, d3] = await prisma.menuItem.findMany({
      where: { isAvailable: true },
      take: 3,
      orderBy: { id: "asc" },
    });
    const [t05, t06] = await Promise.all([
      prisma.diningTable.findUniqueOrThrow({ where: { tableCode: "T05" } }),
      prisma.diningTable.findUniqueOrThrow({ where: { tableCode: "T06" } }),
    ]);

    const order = await createOrder({
      branchCode: "CS1",
      tableCode: "T05",
      source: "STAFF_POS",
      items: [
        { menuItemId: d1.id, quantity: 1 },
        { menuItemId: d2.id, quantity: 1 },
        { menuItemId: d3.id, quantity: 1 },
      ],
    });
    const [item1, item2, item3] = order.items;

    // 1. Staff cancels QUEUED item1 directly
    const directCancel = await updateSingleOrderItemStatus({
      itemId: item1.id,
      nextStatus: "CANCELLED",
      actorRole: "STAFF",
      actorName: "PV Lan",
      cancelReason: "Khách đổi ý trước khi nấu",
    });
    expect(directCancel.requiresManagerApproval).toBe(false);
    expect(directCancel.item.itemStatus).toBe("CANCELLED");

    // 2. Chef starts cooking item2 -> Staff requesting cancel MUST escalate to Manager
    await updateSingleOrderItemStatus({
      itemId: item2.id,
      nextStatus: "COOKING",
      actorRole: "CHEF",
      actorName: "Bếp",
    });
    const escalated = await updateSingleOrderItemStatus({
      itemId: item2.id,
      nextStatus: "CANCELLED",
      actorRole: "STAFF",
      actorName: "PV Lan",
      cancelReason: "Khách muốn đổi món",
    });
    expect(escalated.requiresManagerApproval).toBe(true);
    expect(escalated.item.itemStatus).toBe("COOKING");
    expect(escalated.item.cancelApprovalStatus).toBe("PENDING_APPROVAL");

    // 3. Manager approves cancel -> item2 becomes CANCELLED & logs WASTE
    const approved = await reviewDishCancelRequest({
      itemId: item2.id,
      decision: "APPROVED",
      managerName: "QL Hương",
      note: "Chấp nhận hao hụt",
    });
    expect(approved.item.itemStatus).toBe("CANCELLED");
    expect(approved.item.cancelApprovalStatus).toBe("APPROVED");

    const wasteTx = await prisma.inventoryTransaction.findFirst({
      where: { branchCode: "CS1", type: "WASTE" },
    });
    expect(wasteTx).not.toBeNull();

    // 4. Add a second active dish so we can split T05 -> T06
    const extra = await prisma.orderItem.create({
      data: {
        orderId: order.id,
        menuItemId: d1.id,
        itemNameSnapshot: d1.name,
        unitPriceSnapshot: d1.price,
        quantity: 1,
        itemStatus: "QUEUED",
      },
    });
    const split = await staffSplitTableItems({
      fromTableId: t05.id,
      toTableId: t06.id,
      itemIds: [extra.id],
    });
    expect(split.sourceOrder.items.some((i) => i.id === item3.id)).toBe(true);
    expect(split.targetOrder.items.map((i) => i.id)).toEqual([extra.id]);
    expect(split.targetOrder.tableId).toBe(t06.id);
  });

  it("handles Cashier Shift open/close reconciliation, QR unconfirmed WAITING_PAYMENT, VAT/deposit checkout, and refund", async () => {
    const dish = await prisma.menuItem.findFirstOrThrow({ where: { isAvailable: true } });
    const order = await createOrder({
      branchCode: "CS1",
      tableCode: "T04",
      source: "STAFF_POS",
      items: [{ menuItemId: dish.id, quantity: 3 }],
    });
    const subtotal = dish.price * 3;
    await prisma.order.update({ where: { id: order.id }, data: { status: "PREPARING" } });
    await prisma.order.update({ where: { id: order.id }, data: { status: "SERVED" } });

    // 1. Open shift
    const shift = await openCashierShift({
      branchCode: "CS1",
      cashierName: "Thu ngân Ngọc",
      openingCash: 2_000_000,
    });
    expect(shift.status).toBe("OPEN");

    // 2. QR payment not yet confirmed -> bill stays OPEN / WAITING_PAYMENT
    const qrPending = await settleCashierBill({
      orderId: order.id,
      paymentMethod: "QR",
      vatPercent: 8,
      serviceFeePercent: 5,
      manualDiscount: 10_000,
      depositDeducted: 50_000,
      paymentConfirmed: false,
      paymentRefNote: "Chờ ngân hàng báo về",
    });
    expect(qrPending.settled).toBe(false);
    expect(qrPending.order.billStatus).toBe("WAITING_PAYMENT");
    expect(qrPending.order.status).not.toBe("COMPLETED");

    // 3. Settle in CASH with VAT 8% + Fee 5% - Discount 10k - Deposit 50k
    const settled = await settleCashierBill({
      orderId: order.id,
      paymentMethod: "CASH",
      vatPercent: 8,
      serviceFeePercent: 5,
      manualDiscount: 10_000,
      depositDeducted: 50_000,
      paymentConfirmed: true,
    });
    expect(settled.settled).toBe(true);
    expect(settled.order.status).toBe("COMPLETED");
    expect(settled.order.billStatus).toBe("PAID");
    const expectedNet = Math.max(
      0,
      subtotal + Math.round(subtotal * 0.08) + Math.round(subtotal * 0.05) - 60_000
    );
    expect(settled.order.totalAmount).toBe(expectedNet);

    // Table moves to CLEANING
    const t04After = await prisma.diningTable.findUniqueOrThrow({ where: { tableCode: "T04" } });
    expect(t04After.status).toBe("CLEANING");

    // 4. Close shift & verify cash variance
    const closed = await closeCashierShift({
      shiftId: shift.id,
      actualCash: 2_000_000 + expectedNet - 5_000,
      closeNote: "Thiếu 5.000đ tiền lẻ",
    });
    expect(closed.status).toBe("CLOSED");
    expect(closed.expectedCash).toBe(2_000_000 + expectedNet);
    expect(closed.variance).toBe(-5_000);

    // 5. Refund paid bill
    const refunded = await refundPaidOrder({
      orderId: order.id,
      reason: "Hoàn tiền theo yêu cầu quản lý",
      actorName: "QL Hương",
    });
    expect(refunded.billStatus).toBe("REFUNDED");
  });

  it("supports Inventory import/transfer/purchase-approval and hides inactive test branches from Customer App", async () => {
    await ensureBranchInventoryAndRecipes("CS1");
    await ensureBranchInventoryAndRecipes("CS2");

    const beefCs1 = await prisma.ingredient.findUniqueOrThrow({
      where: { branchCode_name: { branchCode: "CS1", name: "Thịt bò tươi" } },
    });
    const beefCs2Before = await prisma.ingredient.findUniqueOrThrow({
      where: { branchCode_name: { branchCode: "CS2", name: "Thịt bò tươi" } },
    });

    // Import +5kg at CS1
    const imp = await recordInventoryAdjustment({
      branchCode: "CS1",
      ingredientId: beefCs1.id,
      type: "IMPORT",
      qty: 5,
      actorName: "Kho Nam",
    });
    expect(imp.ingredient.stockQty).toBeCloseTo(beefCs1.stockQty + 5, 2);

    // Transfer 3kg CS1 -> CS2
    await transferInventoryBetweenBranches({
      fromBranchCode: "CS1",
      toBranchCode: "CS2",
      ingredientName: "Thịt bò tươi",
      qty: 3,
      actorName: "Kho Nam",
    });
    const beefCs2After = await prisma.ingredient.findUniqueOrThrow({
      where: { id: beefCs2Before.id },
    });
    expect(beefCs2After.stockQty).toBeCloseTo(beefCs2Before.stockQty + 3, 2);

    // Purchase request + Manager approval
    const pr = await createPurchaseRequest({
      branchCode: "CS1",
      ingredientName: "Tôm sú & Hải sản",
      requestedQty: 10,
      unit: "kg",
      estimatedCost: 3_100_000,
      requestedBy: "Kho Nam",
    });
    const approvedPr = await reviewPurchaseRequest(pr.id, "APPROVED", "QL Hương", "Nhập sáng mai");
    expect(approvedPr.status).toBe("APPROVED");

    // Branch in test mode (isActive: false) is hidden from public customer config until enabled!
    await updateAdminSettings({
      branches: [
        ...BRANCHES,
        {
          code: "CS6",
          city: "Cần Thơ",
          district: "Quận Ninh Kiều",
          address: "12 Hai Bà Trưng, Ninh Kiều, Cần Thơ",
          hours: "09:00 – 22:00",
          note: "Đang chạy thử nội bộ",
          lat: 10.0342,
          lng: 105.7875,
          isActive: false,
        },
      ],
    });
    const publicBefore = await getPublicSiteConfig();
    expect(publicBefore.branches.some((b) => b.code === "CS6")).toBe(false);

    // Activate CS6 -> immediately appears on customer map & app
    await updateAdminSettings({
      branches: [
        ...BRANCHES,
        {
          code: "CS6",
          city: "Cần Thơ",
          district: "Quận Ninh Kiều",
          address: "12 Hai Bà Trưng, Ninh Kiều, Cần Thơ",
          hours: "09:00 – 22:00",
          note: "Chính thức khai trương",
          lat: 10.0342,
          lng: 105.7875,
          isActive: true,
        },
      ],
    });
    const publicAfter = await getPublicSiteConfig();
    expect(publicAfter.branches.some((b) => b.code === "CS6")).toBe(true);
  });

  it("handles early payOS QR settlement without double-counting shift, preserves QR method, and settles only remaining diff after append", async () => {
    const dish = await prisma.menuItem.findFirstOrThrow({ where: { isAvailable: true } });
    const order = await createOrder({
      branchCode: "CS1",
      tableCode: "T05",
      source: "STAFF_POS",
      items: [{ menuItemId: dish.id, quantity: 1 }],
    });
    const shift = await openCashierShift({
      branchCode: "CS1",
      cashierName: "Thu ngân Test",
      openingCash: 1_000_000,
    });
    const earlyPaid = Math.round(dish.price * 1.08);
    // 1. Early payOS QR while order is PENDING
    await settleCashierBill({
      orderId: order.id,
      paymentMethod: "QR",
      paymentConfirmed: true,
      allowUnservedPayosSettlement: true,
      paidAmountOverride: earlyPaid,
    });
    // Duplicate webhook should not double-count
    await settleCashierBill({
      orderId: order.id,
      paymentMethod: "QR",
      paymentConfirmed: true,
      allowUnservedPayosSettlement: true,
      paidAmountOverride: earlyPaid,
    });
    // 2. Order becomes SERVED, Cashier settles with CASH -> must NOT add CASH or increment orderCount, must keep QR
    await prisma.order.update({ where: { id: order.id }, data: { status: "SERVED" } });
    const closed = await settleCashierBill({
      orderId: order.id,
      paymentMethod: "CASH",
      vatPercent: 8,
      paymentConfirmed: true,
    });
    expect(closed.order.paymentMethod).toBe("QR");
    const shiftAfter = await prisma.cashierShift.findUniqueOrThrow({ where: { id: shift.id } });
    expect(shiftAfter.totalQrSales).toBe(earlyPaid);
    expect(shiftAfter.totalCashSales).toBe(0);
    expect(shiftAfter.orderCount).toBe(1);
  });

  it("refunds early-paid PAID order by paidAmount and blocks duplicate webhook on REFUNDED order", async () => {
    const dish = await prisma.menuItem.findFirstOrThrow({ where: { isAvailable: true } });
    const order = await createOrder({
      branchCode: "CS1",
      tableCode: "T06",
      source: "STAFF_POS",
      items: [{ menuItemId: dish.id, quantity: 1 }],
    });
    const shiftRefund = await openCashierShift({
      branchCode: "CS1",
      cashierName: "Thu ngân Refund",
      openingCash: 1_000_000,
    });
    const paid = dish.price;
    await settleCashierBill({
      orderId: order.id,
      paymentMethod: "QR",
      paymentConfirmed: true,
      allowUnservedPayosSettlement: true,
      paidAmountOverride: paid,
    });
    const refunded = await refundPaidOrder({
      orderId: order.id,
      reason: "Khách hủy trước khi ra món",
      actorName: "Quản lý",
    });
    expect(refunded.billStatus).toBe("REFUNDED");
    const shiftAfterRefund = await prisma.cashierShift.findUniqueOrThrow({
      where: { id: shiftRefund.id },
    });
    expect(shiftAfterRefund.totalRefunds).toBe(paid);
    // Webhook after REFUNDED must be rejected/ignored
    await expect(
      settleCashierBill({
        orderId: order.id,
        paymentMethod: "QR",
        paymentConfirmed: true,
        allowUnservedPayosSettlement: true,
        paidAmountOverride: paid,
      })
    ).rejects.toThrow();
  });

  it("early QR payment + append dish + cash settle: totalCashSales equals difference, totalQrSales unchanged", async () => {
    const dishes = await prisma.menuItem.findMany({ where: { isAvailable: true }, take: 2 });
    const dish1 = dishes[0];
    const dish2 = dishes[1] ?? dishes[0];

    const order = await createOrder({
      branchCode: "CS1",
      tableCode: "T06",
      source: "STAFF_POS",
      items: [{ menuItemId: dish1.id, quantity: 1 }],
    });

    const shift = await openCashierShift({
      branchCode: "CS1",
      cashierName: "Thu ngân Chênh Lệch",
      openingCash: 1_000_000,
    });

    const paidQr = dish1.price;
    await settleCashierBill({
      orderId: order.id,
      paymentMethod: "QR",
      paymentConfirmed: true,
      allowUnservedPayosSettlement: true,
      paidAmountOverride: paidQr,
    });

    // Append another dish after early QR payment
    await prisma.orderItem.create({
      data: {
        orderId: order.id,
        menuItemId: dish2.id,
        itemNameSnapshot: dish2.name,
        unitPriceSnapshot: dish2.price,
        quantity: 1,
        itemStatus: "SERVED",
      },
    });
    await prisma.order.update({
      where: { id: order.id },
      data: {
        status: "SERVED",
        totalAmount: paidQr + dish2.price,
      },
    });
    await prisma.orderItem.updateMany({
      where: { orderId: order.id },
      data: { itemStatus: "SERVED" },
    });

    await settleCashierBill({
      orderId: order.id,
      paymentMethod: "CASH",
      paymentConfirmed: true,
      vatPercent: 0,
      serviceFeePercent: 0,
    });

    const finalShift = await prisma.cashierShift.findUniqueOrThrow({
      where: { id: shift.id },
    });
    expect(finalShift.totalQrSales).toBe(paidQr);
    expect(finalShift.totalCashSales).toBe(dish2.price);
    expect(finalShift.orderCount).toBe(1);
  });

  it("payOS VAT 8% on 130k order: saves expectedAmount 140400, settles 140400 into order & shift, blocks duplicate, and settles diff by QR", async () => {
    const { computePayosAmountDue, savePayosPaymentLink, processPayosPaidTransaction } =
      await import("@/lib/services/payos.service");
    const dish = await prisma.menuItem.findFirstOrThrow({ where: { isAvailable: true } });
    const order = await createOrder({
      branchCode: "CS1",
      tableCode: "T06",
      source: "STAFF_POS",
      items: [{ menuItemId: dish.id, quantity: 1 }],
    });
    // Force unitPriceSnapshot to 130_000 for exact 130,000 + 8% VAT = 140,400 test
    await prisma.orderItem.updateMany({
      where: { orderId: order.id },
      data: { unitPriceSnapshot: 130_000, itemStatus: "SERVED" },
    });
    await prisma.order.update({
      where: { id: order.id },
      data: { status: "SERVED", totalAmount: 130_000 },
    });

    const shift = await openCashierShift({
      branchCode: "CS1",
      cashierName: "Thu ngân payOS VAT",
      openingCash: 1_000_000,
    });

    const { amountDue } = await computePayosAmountDue({
      orderId: order.id,
      vatPercent: 8,
      serviceFeePercent: 0,
      discountAmount: 0,
    });
    expect(amountDue).toBe(140_400);

    const orderCode1 = Number(`${order.id}111111`);
    await savePayosPaymentLink({
      orderCode: orderCode1,
      orderId: order.id,
      expectedAmount: amountDue,
      vatPercent: 8,
      serviceFeePercent: 0,
      discountAmount: 0,
    });

    const first = await processPayosPaidTransaction({
      orderId: order.id,
      orderCode: orderCode1,
      paidAmount: 140_400,
      sourceLabel: "payOS Webhook",
    });
    expect(first.skipped).toBe(false);

    const updatedOrder = await prisma.order.findUniqueOrThrow({ where: { id: order.id } });
    expect(updatedOrder.totalAmount).toBe(140_400);
    expect(updatedOrder.paidAmount).toBe(140_400);

    const shiftAfterFirst = await prisma.cashierShift.findUniqueOrThrow({ where: { id: shift.id } });
    expect(shiftAfterFirst.totalQrSales).toBe(140_400);

    // Duplicate webhook call with same orderCode must be skipped
    const dup = await processPayosPaidTransaction({
      orderId: order.id,
      orderCode: orderCode1,
      paidAmount: 140_400,
      sourceLabel: "payOS Webhook",
    });
    expect(dup.skipped).toBe(true);
    const shiftAfterDup = await prisma.cashierShift.findUniqueOrThrow({ where: { id: shift.id } });
    expect(shiftAfterDup.totalQrSales).toBe(140_400);

    // Append another 50,000 item (with 0% VAT) -> pay remaining difference by QR
    const order2 = await createOrder({
      branchCode: "CS1",
      tableCode: "T06",
      source: "STAFF_POS",
      items: [{ menuItemId: dish.id, quantity: 1 }],
    });
    await prisma.orderItem.updateMany({
      where: { orderId: order2.id },
      data: { unitPriceSnapshot: 100_000, itemStatus: "PREPARING" },
    });
    const codeEarly = Number(`${order2.id}222222`);
    await savePayosPaymentLink({
      orderCode: codeEarly,
      orderId: order2.id,
      expectedAmount: 100_000,
      vatPercent: 0,
      serviceFeePercent: 0,
      discountAmount: 0,
    });
    await processPayosPaidTransaction({
      orderId: order2.id,
      orderCode: codeEarly,
      paidAmount: 100_000,
      sourceLabel: "payOS Webhook",
    });
    // Append 50,000 item and mark SERVED
    await prisma.orderItem.create({
      data: {
        orderId: order2.id,
        menuItemId: dish.id,
        itemNameSnapshot: dish.name,
        unitPriceSnapshot: 50_000,
        quantity: 1,
        itemStatus: "SERVED",
      },
    });
    await prisma.order.update({ where: { id: order2.id }, data: { status: "SERVED" } });
    const diffCalc = await computePayosAmountDue({
      orderId: order2.id,
      vatPercent: 0,
      serviceFeePercent: 0,
      discountAmount: 0,
    });
    expect(diffCalc.amountDue).toBe(50_000);
    const codeDiff = Number(`${order2.id}333333`);
    await savePayosPaymentLink({
      orderCode: codeDiff,
      orderId: order2.id,
      expectedAmount: diffCalc.amountDue,
      vatPercent: 0,
      serviceFeePercent: 0,
      discountAmount: 0,
    });
    await processPayosPaidTransaction({
      orderId: order2.id,
      orderCode: codeDiff,
      paidAmount: 50_000,
      sourceLabel: "payOS Webhook",
    });
    const shiftFinal = await prisma.cashierShift.findUniqueOrThrow({ where: { id: shift.id } });
    expect(shiftFinal.totalQrSales).toBe(140_400 + 100_000 + 50_000);
  });

  it("payOS partial payment when dish appended before webhook + depositDeducted saved and settled", async () => {
    const { computePayosAmountDue, savePayosPaymentLink, processPayosPaidTransaction } =
      await import("@/lib/services/payos.service");
    const dish = await prisma.menuItem.findFirstOrThrow({ where: { isAvailable: true } });
    const shift = await openCashierShift({
      branchCode: "CS1",
      cashierName: "Thu ngân Partial & Deposit",
      openingCash: 1_000_000,
    });

    // Case 1: QR created for 100,000, then customer appends 50,000 dish (SERVED) before paying old QR
    const order1 = await createOrder({
      branchCode: "CS1",
      tableCode: "T06",
      source: "STAFF_POS",
      items: [{ menuItemId: dish.id, quantity: 1 }],
    });
    await prisma.orderItem.updateMany({
      where: { orderId: order1.id },
      data: { unitPriceSnapshot: 100_000, itemStatus: "SERVED" },
    });
    await prisma.order.update({ where: { id: order1.id }, data: { status: "SERVED" } });

    const code1 = Number(`${order1.id}444444`);
    await savePayosPaymentLink({
      orderCode: code1,
      orderId: order1.id,
      expectedAmount: 100_000,
      vatPercent: 0,
      serviceFeePercent: 0,
      discountAmount: 0,
      depositDeducted: 0,
    });

    // Appended dish arrives and is SERVED before webhook fires
    await prisma.orderItem.create({
      data: {
        orderId: order1.id,
        menuItemId: dish.id,
        itemNameSnapshot: dish.name,
        unitPriceSnapshot: 50_000,
        quantity: 1,
        itemStatus: "SERVED",
      },
    });

    await processPayosPaidTransaction({
      orderId: order1.id,
      orderCode: code1,
      paidAmount: 100_000,
      sourceLabel: "payOS Webhook",
    });

    // Order must NOT be COMPLETED; only 100,000 recorded
    const afterPartial = await prisma.order.findUniqueOrThrow({ where: { id: order1.id } });
    expect(afterPartial.status).toBe("SERVED");
    expect(afterPartial.billStatus).toBe("PAID");
    expect(afterPartial.paidAmount).toBe(100_000);

    // Next cash settlement collects only the remaining 50,000
    await settleCashierBill({
      orderId: order1.id,
      paymentMethod: "CASH",
      paymentConfirmed: true,
      vatPercent: 0,
      serviceFeePercent: 0,
    });
    const shiftAfter1 = await prisma.cashierShift.findUniqueOrThrow({ where: { id: shift.id } });
    expect(shiftAfter1.totalQrSales).toBe(100_000);
    expect(shiftAfter1.totalCashSales).toBe(50_000);

    // Case 2: depositDeducted = 30,000 on 100,000 order -> QR expectedAmount = 70,000
    const order2 = await createOrder({
      branchCode: "CS1",
      tableCode: "T06",
      source: "STAFF_POS",
      items: [{ menuItemId: dish.id, quantity: 1 }],
    });
    await prisma.orderItem.updateMany({
      where: { orderId: order2.id },
      data: { unitPriceSnapshot: 100_000, itemStatus: "SERVED" },
    });
    await prisma.order.update({ where: { id: order2.id }, data: { status: "SERVED" } });

    const { amountDue } = await computePayosAmountDue({
      orderId: order2.id,
      vatPercent: 0,
      serviceFeePercent: 0,
      discountAmount: 0,
      depositDeducted: 30_000,
    });
    expect(amountDue).toBe(70_000);

    const code2 = Number(`${order2.id}555555`);
    await savePayosPaymentLink({
      orderCode: code2,
      orderId: order2.id,
      expectedAmount: amountDue,
      vatPercent: 0,
      serviceFeePercent: 0,
      discountAmount: 0,
      depositDeducted: 30_000,
    });
    await processPayosPaidTransaction({
      orderId: order2.id,
      orderCode: code2,
      paidAmount: 70_000,
      sourceLabel: "payOS Webhook",
    });

    const shiftAfter2 = await prisma.cashierShift.findUniqueOrThrow({ where: { id: shift.id } });
    expect(shiftAfter2.totalQrSales).toBe(100_000 + 70_000);
  });
});

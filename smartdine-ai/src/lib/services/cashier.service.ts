import { prisma } from "@/lib/db";
import { normalizeBranchCode } from "./branch-ops.service";

export async function getCashierShiftState(branchCodeRaw: string) {
  const branchCode = normalizeBranchCode(branchCodeRaw);
  const [openShift, recentShifts, openBills] = await Promise.all([
    prisma.cashierShift.findFirst({
      where: { branchCode, status: "OPEN" },
      orderBy: { openedAt: "desc" },
    }),
    prisma.cashierShift.findMany({
      where: { branchCode },
      orderBy: { openedAt: "desc" },
      take: 10,
    }),
    prisma.order.findMany({
      where: {
        branchCode,
        status: { in: ["PENDING", "PREPARING", "SERVED"] },
      },
      include: {
        items: true,
        table: true,
        reservation: {
          select: { bookingCode: true, customerName: true, depositAmount: true },
        },
      },
      orderBy: { createdAt: "asc" },
    }),
  ]);

  const paidToday = await prisma.order.findMany({
    where: {
      branchCode,
      status: "COMPLETED",
    },
    include: { table: true, items: true },
    orderBy: { completedAt: "desc" },
    take: 15,
  });

  return { branchCode, openShift, recentShifts, openBills, paidToday };
}

export async function openCashierShift(input: {
  branchCode: string;
  cashierName: string;
  openingCash: number;
}) {
  const branchCode = normalizeBranchCode(input.branchCode);
  const existing = await prisma.cashierShift.findFirst({
    where: { branchCode, status: "OPEN" },
  });
  if (existing) {
    throw new Error(
      `Chi nhánh ${branchCode} đang có ca mở của ${existing.cashierName}. Vui lòng đóng ca cũ trước khi mở ca mới.`
    );
  }
  const opening = Math.max(0, Math.round(input.openingCash));
  return prisma.cashierShift.create({
    data: {
      branchCode,
      cashierName: input.cashierName,
      openingCash: opening,
      expectedCash: opening,
      status: "OPEN",
    },
  });
}

export async function closeCashierShift(input: {
  shiftId: number;
  actualCash: number;
  closeNote?: string;
}) {
  const shift = await prisma.cashierShift.findUnique({ where: { id: input.shiftId } });
  if (!shift || shift.status !== "OPEN") {
    throw new Error("Không tìm thấy ca Thu ngân đang mở.");
  }
  const actual = Math.max(0, Math.round(input.actualCash));
  const expected = shift.openingCash + shift.totalCashSales - shift.totalRefunds;
  const variance = actual - expected;

  return prisma.cashierShift.update({
    where: { id: shift.id },
    data: {
      expectedCash: expected,
      actualCash: actual,
      variance,
      closeNote: (input.closeNote ?? "").trim(),
      status: "CLOSED",
      closedAt: new Date(),
    },
  });
}

export async function settleCashierBill(input: {
  orderId: number;
  paymentMethod: "CASH" | "CARD" | "QR";
  vatPercent?: number;
  serviceFeePercent?: number;
  manualDiscount?: number;
  depositDeducted?: number;
  paymentConfirmed?: boolean;
  paymentRefNote?: string;
  allowUnservedPayosSettlement?: boolean;
  partialPayosOnly?: boolean;
  paidAmountOverride?: number;
}) {
  return prisma.$transaction(async (tx) => {
    const order = await tx.order.findUnique({
      where: { id: input.orderId },
      include: { items: true, table: true, reservation: true },
    });
    if (!order) throw new Error("Không tìm thấy hóa đơn.");
    if (order.status === "COMPLETED" || order.status === "CANCELLED" || order.billStatus === "REFUNDED") {
      throw new Error("Hóa đơn đã thanh toán, đã hủy hoặc đã hoàn tiền.");
    }
    if (order.status !== "SERVED" && !input.allowUnservedPayosSettlement) {
      throw new Error("Đơn hàng chưa nấu xong / chưa ra món (SERVED), chưa thể thanh toán.");
    }
    if ((order.status !== "SERVED" && input.allowUnservedPayosSettlement) || input.partialPayosOnly) {
      if (order.billStatus === "PAID") {
        return { order, settled: false, alreadyPaid: true };
      }
      const paid = Math.max(0, Number(input.paidAmountOverride ?? 0));
      const updated = await tx.order.update({
        where: { id: order.id },
        data: {
          billStatus: "PAID",
          paidAmount: paid,
          paymentMethod: "QR",
          paymentRefNote: input.paymentRefNote ?? "payOS PAID (early)",
        },
        include: { items: true, table: true, reservation: true },
      });
      const openShift = await tx.cashierShift.findFirst({
        where: { branchCode: order.branchCode, status: "OPEN" },
      });
      if (openShift && paid > 0) {
        await tx.cashierShift.update({
          where: { id: openShift.id },
          data: {
            totalQrSales: { increment: paid },
            orderCount: { increment: 1 },
          },
        });
      }
      return { order: updated, settled: false, paidEarly: true };
    }

    const activeSubtotal = order.items
      .filter((i) => i.itemStatus !== "CANCELLED")
      .reduce((s, i) => s + i.unitPriceSnapshot * i.quantity, 0);

    const vatPct = Math.max(0, Math.min(20, input.vatPercent ?? 0));
    const feePct = Math.max(0, Math.min(15, input.serviceFeePercent ?? 0));
    const discount = Math.max(0, Math.round(input.manualDiscount ?? 0));
    const deposit = Math.max(
      0,
      Math.round(input.depositDeducted ?? order.reservation?.depositAmount ?? 0)
    );

    const vatAmount = Math.round((activeSubtotal * vatPct) / 100);
    const serviceFee = Math.round((activeSubtotal * feePct) / 100);
    const finalAmount = Math.max(0, activeSubtotal + vatAmount + serviceFee - discount - deposit);

    // Exception rule: QR payment not confirmed yet -> keep WAITING_PAYMENT, do NOT close invoice!
    if (input.paymentMethod === "QR" && input.paymentConfirmed === false) {
      const pendingBill = await tx.order.update({
        where: { id: order.id },
        data: {
          billStatus: "WAITING_PAYMENT",
          vatAmount,
          serviceFee,
          manualDiscount: discount,
          depositDeducted: deposit,
          totalAmount: finalAmount,
          paymentMethod: "QR",
          paymentRefNote:
            (input.paymentRefNote ?? "").trim() || "Chờ xác nhận tiền về tài khoản QR",
        },
        include: { items: true, table: true },
      });
      return { order: pendingBill, settled: false };
    }

    const wasAlreadyPaid = order.billStatus === "PAID";
    const amountDue = wasAlreadyPaid ? Math.max(0, finalAmount - order.paidAmount) : finalAmount;
    const effectiveMethod =
      wasAlreadyPaid && amountDue === 0 ? order.paymentMethod || "QR" : input.paymentMethod;

    const settledOrder = await tx.order.update({
      where: { id: order.id },
      data: {
        status: "COMPLETED",
        billStatus: "PAID",
        paidAmount: Math.max(order.paidAmount, finalAmount),
        vatAmount,
        serviceFee,
        manualDiscount: discount,
        depositDeducted: deposit,
        totalAmount: finalAmount,
        paymentMethod: effectiveMethod,
        paymentRefNote:
          wasAlreadyPaid && amountDue === 0
            ? order.paymentRefNote
            : (input.paymentRefNote ?? "").trim(),
        completedAt: new Date(),
      },
      include: { items: true, table: true },
    });

    await tx.orderItem.updateMany({
      where: { orderId: order.id, itemStatus: { in: ["READY", "QUEUED", "COOKING"] } },
      data: { itemStatus: "DELIVERED", deliveredAt: new Date() },
    });

    // Move table to CLEANING so Staff cleans it before welcoming next guest
    if (settledOrder.tableId) {
      const otherOpen = await tx.order.count({
        where: {
          tableId: settledOrder.tableId,
          id: { not: settledOrder.id },
          status: { in: ["PENDING", "PREPARING", "SERVED"] },
        },
      });
      if (otherOpen === 0) {
        await tx.diningTable.update({
          where: { id: settledOrder.tableId },
          data: { status: "CLEANING" },
        });
      }
    }

    // Update active CashierShift totals if a shift is open for this branch
    const openShift = await tx.cashierShift.findFirst({
      where: { branchCode: settledOrder.branchCode, status: "OPEN" },
      orderBy: { openedAt: "desc" },
    });
    if (openShift && amountDue > 0) {
      const nextCash =
        openShift.totalCashSales + (effectiveMethod === "CASH" ? amountDue : 0);
      const nextCard =
        openShift.totalCardSales + (effectiveMethod === "CARD" ? amountDue : 0);
      const nextQr = openShift.totalQrSales + (effectiveMethod === "QR" ? amountDue : 0);
      await tx.cashierShift.update({
        where: { id: openShift.id },
        data: {
          totalCashSales: nextCash,
          totalCardSales: nextCard,
          totalQrSales: nextQr,
          expectedCash: openShift.openingCash + nextCash - openShift.totalRefunds,
          ...(wasAlreadyPaid ? {} : { orderCount: { increment: 1 } }),
        },
      });
    }

    return { order: settledOrder, settled: true };
  });
}

export async function refundPaidOrder(input: {
  orderId: number;
  reason: string;
  actorName: string;
}) {
  return prisma.$transaction(async (tx) => {
    const order = await tx.order.findUnique({ where: { id: input.orderId } });
    if (!order || (order.status !== "COMPLETED" && order.billStatus !== "PAID") || order.billStatus === "REFUNDED") {
      throw new Error("Chỉ hoàn tiền cho hóa đơn đã thanh toán và chưa hoàn.");
    }
    const refunded = await tx.order.update({
      where: { id: order.id },
      data: {
        billStatus: "REFUNDED",
        note: [order.note, `[Hoàn tiền bởi ${input.actorName}: ${input.reason}]`]
          .filter(Boolean)
          .join(" · ")
          .slice(-500),
      },
    });
    const openShift = await tx.cashierShift.findFirst({
      where: { branchCode: order.branchCode, status: "OPEN" },
      orderBy: { openedAt: "desc" },
    });
    if (openShift) {
      const refundAmount = order.paidAmount > 0 ? order.paidAmount : order.totalAmount;
      const nextRefunds = openShift.totalRefunds + refundAmount;
      await tx.cashierShift.update({
        where: { id: openShift.id },
        data: {
          totalRefunds: nextRefunds,
          expectedCash: openShift.openingCash + openShift.totalCashSales - nextRefunds,
        },
      });
    }
    return refunded;
  });
}

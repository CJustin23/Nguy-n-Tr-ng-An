import crypto from "crypto";
import { prisma } from "@/lib/db";
import { AuthError, type UserRole } from "@/lib/auth";
import { computeLoyaltySummary, MEMBERSHIP_TIERS, type LoyaltyTierDefinition } from "@/lib/loyalty";
import {
  createMultiTableReservationsInTx,
  type CreateReservationInput,
} from "@/lib/services/reservation.service";
import { validatePromoInTx, type ValidatedPromoResult } from "@/lib/services/promo.service";

export type OrderStatus = "PENDING" | "PREPARING" | "SERVED" | "COMPLETED" | "CANCELLED";

export interface CreateOrderItemInput {
  menuItemId: number;
  quantity: number;
  itemNote?: string;
}

export interface CreateOrderInput {
  branchCode?: string;
  tableCode?: string;
  bookingCode?: string;
  userId?: number;
  source?: "MANUAL" | "AI_ORDER" | "STAFF_POS";
  requireStaffConfirm?: boolean;
  allergenNote?: string;
  note?: string;
  promoCode?: string;
  items: CreateOrderItemInput[];
  /**
   * Optional table reservation created atomically in the same DB transaction
   * when the customer selects dishes FIRST and chooses a table at checkout.
   */
  reservation?: Omit<CreateReservationInput, "userId">;
}

function generateOrderCode(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  const suffix = crypto.randomBytes(4).toString("hex").toUpperCase();
  return `ORD-${y}${m}${d}-${suffix}`;
}

export async function createOrder(input: CreateOrderInput) {
  if (!input.items || input.items.length === 0) {
    throw new Error("Giỏ hàng đang trống. Vui lòng chọn ít nhất 1 món.");
  }

  for (const it of input.items) {
    if (!Number.isInteger(it.quantity) || it.quantity < 1 || it.quantity > 50) {
      throw new Error("Số lượng món phải từ 1 đến 50.");
    }
  }

  return prisma.$transaction(async (tx) => {
    const itemIds = [...new Set(input.items.map((i) => i.menuItemId))];
    const dbItems = await tx.menuItem.findMany({
      where: { id: { in: itemIds } },
    });
    const dbMap = new Map(dbItems.map((m) => [m.id, m]));

    let subtotal = 0;
    const snapshotRows: {
      menuItemId: number;
      itemNameSnapshot: string;
      unitPriceSnapshot: number;
      quantity: number;
      itemNote: string;
    }[] = [];

    for (const reqItem of input.items) {
      const dbItem = dbMap.get(reqItem.menuItemId);
      if (!dbItem) {
        throw new Error(`Món ăn mã #${reqItem.menuItemId} không tồn tại trong thực đơn.`);
      }
      if (!dbItem.isAvailable) {
        throw new Error(`Món "${dbItem.name}" hiện đang tạm hết hàng, vui lòng chọn món khác.`);
      }
      subtotal += dbItem.price * reqItem.quantity;
      snapshotRows.push({
        menuItemId: dbItem.id,
        itemNameSnapshot: dbItem.name,
        unitPriceSnapshot: dbItem.price,
        quantity: reqItem.quantity,
        itemNote: (reqItem.itemNote ?? "").trim(),
      });
    }

    let discountPercent = 0;
    let discountAmount = 0;
    let memberTier: string = "Bạc";

    if (input.userId) {
      const [userRecord, pastOrders, tierSetting] = await Promise.all([
        tx.user.findUnique({
          where: { id: input.userId },
          select: { loyaltyBonusPoints: true, lockedUntil: true },
        }),
        tx.order.findMany({
          where: { userId: input.userId },
          select: { status: true, totalAmount: true, createdAt: true },
          orderBy: { createdAt: "asc" },
        }),
        tx.siteSetting.findUnique({ where: { key: "loyalty_config" } }),
      ]);
      if (userRecord?.lockedUntil && userRecord.lockedUntil > new Date()) {
        throw new Error("Tài khoản của bạn hiện đang bị tạm khóa. Vui lòng liên hệ nhân viên nhà hàng.");
      }
      let configuredTiers: LoyaltyTierDefinition[] = MEMBERSHIP_TIERS;
      if (tierSetting?.value) {
        try {
          const parsed = JSON.parse(tierSetting.value) as LoyaltyTierDefinition[];
          if (Array.isArray(parsed) && parsed.length > 0) configuredTiers = parsed;
        } catch {
          // fallback
        }
      }
      const loyalty = computeLoyaltySummary(
        pastOrders,
        configuredTiers,
        userRecord?.loyaltyBonusPoints ?? 0
      );
      memberTier = loyalty.tier;
      discountPercent = loyalty.discountPercent;
      if (discountPercent > 0) {
        discountAmount = Math.round(subtotal * (discountPercent / 100));
      }
    }

    const afterMember = Math.max(0, subtotal - discountAmount);
    let appliedPromo: ValidatedPromoResult | null = null;
    let promoDiscountAmount = 0;

    if (input.promoCode && input.promoCode.trim()) {
      appliedPromo = await validatePromoInTx(tx, {
        code: input.promoCode,
        subtotal,
        afterMemberSubtotal: afterMember,
      });
      promoDiscountAmount = appliedPromo.discountAmount;
      await tx.promoCode.update({
        where: { id: appliedPromo.promoId },
        data: { usageCount: { increment: 1 } },
      });
    }

    const totalAmount = Math.max(0, afterMember - promoDiscountAmount);
    const discountNote =
      discountAmount > 0
        ? `Ưu đãi Hạng ${memberTier} (-${discountPercent}%): -${discountAmount.toLocaleString("vi-VN")}đ`
        : "";
    const promoNote =
      appliedPromo && promoDiscountAmount > 0
        ? `Mã ${appliedPromo.code}: -${promoDiscountAmount.toLocaleString("vi-VN")}đ`
        : "";
    const mergedNote = [input.note?.trim() ?? "", discountNote, promoNote]
      .filter(Boolean)
      .join(" · ");

    let tableId: number | null = null;
    let reservationId: number | null = null;
    let occupiedTableIds: number[] = [];
    let resolvedBranchCode = (input.branchCode ?? "").trim().toUpperCase() || "CS1";

    if (input.reservation) {
      const createdList = await createMultiTableReservationsInTx(tx, {
        ...input.reservation,
        userId: input.userId,
      });
      const primaryRes = createdList[0];
      reservationId = primaryRes.id;
      tableId = primaryRes.tableId;
      resolvedBranchCode = primaryRes.table.branchCode || resolvedBranchCode;
      occupiedTableIds = createdList.map((r) => r.tableId);
    } else {
      if (input.tableCode) {
        const table = await tx.diningTable.findFirst({
          where: {
            branchCode: resolvedBranchCode,
            tableCode: input.tableCode.trim().toUpperCase(),
          },
        });
        if (table) {
          tableId = table.id;
          resolvedBranchCode = table.branchCode || resolvedBranchCode;
        }
      }

      if (input.bookingCode) {
        const res = await tx.reservation.findUnique({
          where: { bookingCode: input.bookingCode.trim().toUpperCase() },
        });
        if (res) {
          reservationId = res.id;
          resolvedBranchCode = res.branchCode || resolvedBranchCode;
          if (!tableId) tableId = res.tableId;
        }
      }
      if (tableId) occupiedTableIds = [tableId];
    }

    const needsStaffConfirm = Boolean(input.requireStaffConfirm && input.source !== "STAFF_POS");
    const initialItemStatus = needsStaffConfirm ? "WAIT_CONFIRM" : "QUEUED";

    const order = await tx.order.create({
      data: {
        branchCode: resolvedBranchCode,
        orderCode: generateOrderCode(),
        userId: input.userId ?? null,
        tableId,
        reservationId,
        status: "PENDING",
        confirmedByStaff: !needsStaffConfirm,
        totalAmount,
        source: input.source ?? "MANUAL",
        allergenNote: (input.allergenNote ?? "").trim(),
        note: mergedNote,
        items: {
          create: snapshotRows.map((r) => ({ ...r, itemStatus: initialItemStatus })),
        },
      },
      include: {
        items: true,
        table: true,
        reservation: {
          select: {
            bookingCode: true,
            customerName: true,
            guestCount: true,
            startTime: true,
          },
        },
      },
    });

    if (occupiedTableIds.length > 0) {
      await tx.diningTable.updateMany({
        where: { id: { in: occupiedTableIds } },
        data: { status: "OCCUPIED" },
      });
    }

    return {
      ...order,
      memberDiscount: {
        tier: memberTier,
        discountPercent,
        subtotal,
        discountAmount,
      },
      promoDiscount: appliedPromo
        ? {
            code: appliedPromo.code,
            title: appliedPromo.title,
            discountAmount: promoDiscountAmount,
          }
        : null,
    };
  });
}

export async function getOrderByCode(orderCode: string) {
  return prisma.order.findUnique({
    where: { orderCode: orderCode.trim().toUpperCase() },
    include: {
      items: true,
      table: true,
      reservation: { select: { bookingCode: true, customerName: true } },
    },
  });
}

/**
 * Haidilao-style 1-tap in-table service request (ice, utensils, napkins, bill at counter).
 * Appends a timestamped entry to Order.note in DB so Admin/Staff dashboard receives it live.
 */
export async function addTableServiceRequest(orderCode: string, requestText: string) {
  const cleanText = requestText.trim();
  if (!cleanText || cleanText.length > 120) {
    throw new Error("Yêu cầu phục vụ không hợp lệ.");
  }
  const existing = await prisma.order.findUnique({
    where: { orderCode: orderCode.trim().toUpperCase() },
  });
  if (!existing) {
    throw new Error("Không tìm thấy đơn hàng.");
  }
  if (existing.status === "CANCELLED") {
    throw new Error("Đơn hàng đã hủy, không thể gửi yêu cầu phục vụ.");
  }

  const now = new Date();
  const hh = String(now.getHours()).padStart(2, "0");
  const mm = String(now.getMinutes()).padStart(2, "0");
  const entry = `[${hh}:${mm} Phục vụ bàn] ${cleanText}`;
  const mergedNote = existing.note ? `${existing.note} | ${entry}` : entry;

  return prisma.order.update({
    where: { id: existing.id },
    data: { note: mergedNote.slice(-500) },
    include: {
      items: true,
      table: true,
      reservation: { select: { bookingCode: true, customerName: true } },
    },
  });
}

export async function listOrders(status?: string, branchCode?: string) {
  const cleanBranch = (branchCode ?? "").trim().toUpperCase();
  return prisma.order.findMany({
    where: {
      ...(status && status !== "ALL" ? { status } : {}),
      ...(cleanBranch && cleanBranch !== "ALL" ? { branchCode: cleanBranch } : {}),
    },
    include: {
      items: {
        include: {
          menuItem: {
            select: {
              category: { select: { slug: true, name: true } },
            },
          },
        },
      },
      table: true,
      reservation: { select: { bookingCode: true, customerName: true } },
    },
    orderBy: { createdAt: "desc" },
  });
}

export async function updateOrderStatus(
  orderId: number,
  status: OrderStatus,
  cancelReason?: string,
  actorRole?: UserRole,
  options?: {
    paymentMethod?: "CASH" | "CARD" | "QR";
    markTableCleaning?: boolean;
  }
) {
  return prisma.$transaction(async (tx) => {
    const existing = await tx.order.findUnique({ where: { id: orderId } });
    if (!existing) {
      throw new Error("Không tìm thấy đơn hàng.");
    }
    if (
      status === "CANCELLED" &&
      (existing.status === "SERVED" || existing.status === "COMPLETED")
    ) {
      throw new Error("Không thể hủy đơn hàng đã phục vụ hoặc đã hoàn tất.");
    }
    if (existing.status === "COMPLETED" || existing.status === "CANCELLED") {
      throw new Error("Đơn hàng đã hoàn tất hoặc đã hủy, không thể thay đổi trạng thái.");
    }

    if (actorRole === "CHEF") {
      if (status === "COMPLETED") {
        throw new AuthError("Đầu bếp không có quyền chốt thanh toán thu tiền.", 403);
      }
      const allowedChef =
        (existing.status === "PENDING" && (status === "PREPARING" || status === "CANCELLED")) ||
        (existing.status === "PREPARING" && (status === "SERVED" || status === "CANCELLED"));
      if (!allowedChef) {
        throw new Error(
          existing.status === "PENDING" && status === "SERVED"
            ? "Đầu bếp cần bấm Nhận nấu trước khi báo Đã ra món."
            : "Đầu bếp không thể chuyển sang trạng thái này."
        );
      }
    } else if (actorRole === "STAFF") {
      if (status === "PREPARING" || status === "SERVED") {
        throw new AuthError(
          "Chỉ Đầu bếp hoặc Quản lý mới được chuyển trạng thái chế biến món.",
          403
        );
      }
      const allowedStaff =
        (existing.status === "SERVED" && status === "COMPLETED") ||
        (existing.status === "PENDING" && status === "CANCELLED");
      if (!allowedStaff) {
        throw new Error(
          status === "COMPLETED"
            ? "Chỉ được chốt thanh toán khi Bếp đã báo Đã ra món."
            : "Nhân viên phục vụ chỉ được hủy đơn khi Bếp chưa bắt đầu nấu."
        );
      }
    }

    const updated = await tx.order.update({
      where: { id: orderId },
      data: {
        status,
        ...(status === "PREPARING" && !existing.cookingStartedAt
          ? { cookingStartedAt: new Date() }
          : {}),
        ...(status === "SERVED" && !existing.servedAt ? { servedAt: new Date() } : {}),
        ...(status === "COMPLETED" && !existing.completedAt
          ? { completedAt: new Date(), billStatus: "PAID" }
          : {}),
        ...(status === "COMPLETED" && options?.paymentMethod
          ? { paymentMethod: options.paymentMethod }
          : {}),
        ...(cancelReason ? { cancelReason: cancelReason.trim() } : {}),
      },
      include: {
        items: true,
        table: true,
      },
    });

    if (status === "PREPARING") {
      await tx.orderItem.updateMany({
        where: { orderId, itemStatus: { in: ["WAIT_CONFIRM", "QUEUED"] } },
        data: { itemStatus: "COOKING", startedAt: new Date() },
      });
    } else if (status === "SERVED") {
      await tx.orderItem.updateMany({
        where: { orderId, itemStatus: { in: ["QUEUED", "COOKING"] } },
        data: { itemStatus: "READY", readyAt: new Date() },
      });
    } else if (status === "COMPLETED") {
      await tx.orderItem.updateMany({
        where: { orderId, itemStatus: { in: ["READY"] } },
        data: { itemStatus: "DELIVERED", deliveredAt: new Date() },
      });
    } else if (status === "CANCELLED") {
      await tx.orderItem.updateMany({
        where: { orderId, itemStatus: { not: "CANCELLED" } },
        data: { itemStatus: "CANCELLED" },
      });
    }

    if ((status === "COMPLETED" || status === "CANCELLED") && updated.tableId) {
      const otherActiveOrders = await tx.order.count({
        where: {
          tableId: updated.tableId,
          id: { not: updated.id },
          status: { in: ["PENDING", "PREPARING", "SERVED"] },
        },
      });
      if (otherActiveOrders === 0) {
        const nextTableStatus =
          status === "COMPLETED" && options?.markTableCleaning ? "CLEANING" : "AVAILABLE";
        await tx.diningTable.update({
          where: { id: updated.tableId },
          data: { status: nextTableStatus },
        });
      }
    }

    return updated;
  });
}

export const CUSTOMER_ORDER_CANCEL_WINDOW_MINUTES = 5;

function normalizeDigits(phone: string): string {
  return phone.replace(/\D/g, "");
}

/**
 * Allows a customer to self-cancel a freshly placed order ONLY while the kitchen
 * has not accepted it yet (`PENDING`) and within 5 minutes of creation.
 * Orders already `PREPARING`, `SERVED`, or `COMPLETED` (paid/settled) are strictly blocked.
 */
export async function cancelOrderByCustomer(
  orderCode: string,
  options?: {
    userId?: number;
    customerPhone?: string;
    now?: Date;
  }
) {
  const cleanCode = orderCode.trim().toUpperCase();
  if (!cleanCode) {
    throw new Error("Mã đơn hàng không hợp lệ.");
  }

  const now = options?.now ?? new Date();

  return prisma.$transaction(async (tx) => {
    const existing = await tx.order.findUnique({
      where: { orderCode: cleanCode },
      include: {
        user: { select: { id: true, phone: true } },
        reservation: { select: { id: true, bookingCode: true, customerPhone: true } },
      },
    });
    if (!existing) {
      throw new Error("Không tìm thấy đơn hàng này.");
    }

    if (options?.customerPhone) {
      const reqPhone = normalizeDigits(options.customerPhone);
      const validPhones = [existing.user?.phone, existing.reservation?.customerPhone]
        .filter((p): p is string => Boolean(p))
        .map(normalizeDigits);
      if (validPhones.length > 0 && !validPhones.includes(reqPhone)) {
        throw new Error("Số điện thoại không khớp với đơn hàng này.");
      }
    } else if (options?.userId && existing.userId && existing.userId !== options.userId) {
      throw new Error("Bạn không có quyền hủy đơn hàng này.");
    }

    if (existing.status === "CANCELLED") {
      throw new Error("Đơn hàng này đã được hủy trước đó.");
    }
    if (existing.status === "SERVED" || existing.status === "COMPLETED") {
      throw new Error("Đơn hàng đã phục vụ hoặc đã thanh toán xong, không thể hủy.");
    }
    if (existing.status === "PREPARING") {
      throw new Error(
        "Bếp đã nhận và đang chế biến món, không thể tự hủy. Vui lòng liên hệ nhân viên."
      );
    }

    const elapsedMinutes = (now.getTime() - existing.createdAt.getTime()) / (60 * 1000);
    if (elapsedMinutes > CUSTOMER_ORDER_CANCEL_WINDOW_MINUTES) {
      throw new Error(
        `Chỉ được tự hủy đơn trong vòng ${CUSTOMER_ORDER_CANCEL_WINDOW_MINUTES} phút đầu khi bếp chưa nhận. Vui lòng liên hệ nhân viên để được hỗ trợ.`
      );
    }

    const updated = await tx.order.update({
      where: { id: existing.id },
      data: {
        status: "CANCELLED",
        cancelReason: "Khách tự hủy đơn khi bếp chưa nhận",
      },
      include: {
        items: true,
        table: true,
        reservation: { select: { bookingCode: true, customerName: true } },
      },
    });

    if (updated.tableId) {
      const otherActiveOrders = await tx.order.count({
        where: {
          tableId: updated.tableId,
          id: { not: updated.id },
          status: { in: ["PENDING", "PREPARING", "SERVED"] },
        },
      });
      if (otherActiveOrders === 0) {
        await tx.diningTable.update({
          where: { id: updated.tableId },
          data: { status: "AVAILABLE" },
        });
      }
    }

    return updated;
  });
}

import crypto from "crypto";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { AuthError, type UserRole } from "@/lib/auth";
import {
  deductInventoryForOrderItemInTx,
  ensureBranchInventoryAndRecipes,
} from "./inventory.service";

export type OrderItemStatus =
  | "WAIT_CONFIRM"
  | "QUEUED"
  | "COOKING"
  | "READY"
  | "DELIVERED"
  | "CANCELLED";

function generateSplitOrderCode(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `ORD-${y}${m}${d}-${crypto.randomBytes(4).toString("hex").toUpperCase()}`;
}

/**
 * Recomputes parent Order.status and totalAmount cleanly from its per-dish OrderItem states.
 */
export async function syncOrderAggregateFromItemsInTx(
  tx: Prisma.TransactionClient,
  orderId: number
) {
  const order = await tx.order.findUniqueOrThrow({
    where: { id: orderId },
    include: { items: true },
  });

  if (order.status === "COMPLETED") return order;

  const activeItems = order.items.filter((i) => i.itemStatus !== "CANCELLED");
  const itemsSubtotal = activeItems.reduce(
    (sum, it) => sum + it.unitPriceSnapshot * it.quantity,
    0
  );
  const netTotal = Math.max(
    0,
    itemsSubtotal + order.vatAmount + order.serviceFee - order.manualDiscount - order.depositDeducted
  );

  let nextStatus = order.status;
  let cookingStartedAt = order.cookingStartedAt;
  let servedAt = order.servedAt;

  if (activeItems.length === 0) {
    nextStatus = "CANCELLED";
  } else if (activeItems.every((i) => i.itemStatus === "READY" || i.itemStatus === "DELIVERED")) {
    nextStatus = "SERVED";
    if (!servedAt) servedAt = new Date();
  } else if (activeItems.some((i) => i.itemStatus === "COOKING" || i.itemStatus === "READY" || i.itemStatus === "DELIVERED")) {
    nextStatus = "PREPARING";
    if (!cookingStartedAt) cookingStartedAt = new Date();
  } else {
    nextStatus = "PENDING";
  }

  return tx.order.update({
    where: { id: orderId },
    data: {
      status: nextStatus,
      totalAmount: netTotal,
      cookingStartedAt,
      servedAt,
    },
    include: {
      items: {
        include: {
          menuItem: { select: { category: { select: { slug: true, name: true } } } },
        },
      },
      table: true,
    },
  });
}

/**
 * Step 4 Gate: Staff verifies a customer-submitted order with the table and confirms it.
 * Only AFTER confirmation do WAIT_CONFIRM dishes move to QUEUED and appear on Kitchen & Bar KDS!
 */
export async function confirmOrderByStaff(orderId: number, staffName: string) {
  return prisma.$transaction(async (tx) => {
    const existing = await tx.order.findUnique({
      where: { id: orderId },
      include: { items: true },
    });
    if (!existing) throw new Error("Không tìm thấy đơn hàng.");
    if (existing.status === "CANCELLED" || existing.status === "COMPLETED") {
      throw new Error("Đơn hàng đã kết thúc, không thể xác nhận.");
    }

    const waitingIds = existing.items
      .filter((i) => i.itemStatus === "WAIT_CONFIRM")
      .map((i) => i.id);

    if (waitingIds.length > 0) {
      await tx.orderItem.updateMany({
        where: { id: { in: waitingIds } },
        data: { itemStatus: "QUEUED" },
      });
    }

    const now = new Date();
    const hm = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
    const confirmTag = `[${hm} PV ${staffName} đã xác nhận gửi bếp]`;

    await tx.order.update({
      where: { id: orderId },
      data: {
        confirmedByStaff: true,
        note: [existing.note, confirmTag].filter(Boolean).join(" · ").slice(-500),
      },
    });

    if (existing.tableId) {
      await tx.diningTable.update({
        where: { id: existing.tableId },
        data: { status: "OCCUPIED" },
      });
    }

    return syncOrderAggregateFromItemsInTx(tx, orderId);
  });
}

/**
 * Per-Dish State Machine:
 * WAIT_CONFIRM -> QUEUED (Staff confirms Step 4)
 * QUEUED -> COOKING (Chef starts cooking -> AUTO-DEDUCTS INVENTORY!)
 * COOKING -> READY (Chef finishes dish -> alerts Staff Mobile App!)
 * READY -> DELIVERED (Staff delivers to table!)
 * Cancel before cooking -> Staff/Manager cancels immediately; Cancel after cooking -> Manager approval + waste!
 */
export async function updateSingleOrderItemStatus(input: {
  itemId: number;
  nextStatus: OrderItemStatus;
  actorRole: UserRole;
  actorName: string;
  actorBranchCode?: string;
  cancelReason?: string;
}) {
  const existingItem = await prisma.orderItem.findUnique({
    where: { id: input.itemId },
    include: { order: true },
  });
  if (!existingItem) throw new Error("Không tìm thấy món ăn trong phiếu.");
  if (
    input.actorRole !== "ADMIN" &&
    input.actorBranchCode &&
    existingItem.order.branchCode !== input.actorBranchCode
  ) {
    throw new AuthError("Không có quyền thao tác đơn của cơ sở khác.", 403);
  }

  // Make sure branch inventory & recipes exist before deducting stock
  if (input.nextStatus === "COOKING") {
    await ensureBranchInventoryAndRecipes(existingItem.order.branchCode);
  }

  return prisma.$transaction(async (tx) => {
    const item = await tx.orderItem.findUniqueOrThrow({
      where: { id: input.itemId },
      include: { order: true },
    });

    const cur = item.itemStatus as OrderItemStatus;
    const next = input.nextStatus;

    if (cur === "CANCELLED" || cur === "DELIVERED") {
      throw new Error("Món này đã phục vụ xong hoặc đã hủy, không thể thay đổi.");
    }

    // Role permission enforcement
    if (next === "COOKING" || next === "READY") {
      if (!["CHEF", "MANAGER", "ADMIN"].includes(input.actorRole)) {
        throw new AuthError("Chỉ Bếp / Quầy Bar hoặc Quản lý mới được bấm Bắt đầu / Xong món.", 403);
      }
      if (next === "COOKING" && cur === "WAIT_CONFIRM") {
        throw new Error("Món chưa được Phục vụ xác nhận (Bước 4), chưa thể nấu.");
      }
    }

    if (next === "QUEUED") {
      if (!["STAFF", "MANAGER", "ADMIN"].includes(input.actorRole)) {
        throw new AuthError("Chỉ Phục vụ hoặc Quản lý mới được xác nhận gửi món xuống bếp.", 403);
      }
    }

    if (next === "DELIVERED") {
      if (!["STAFF", "MANAGER", "ADMIN"].includes(input.actorRole)) {
        throw new AuthError("Chỉ Phục vụ hoặc Quản lý mới được xác nhận đã mang món ra bàn.", 403);
      }
      if (cur !== "READY") {
        throw new Error("Chỉ đánh dấu Đã phục vụ khi Bếp đã bấm Xong món.");
      }
    }

    // Cancellation exception matrix from spec
    if (next === "CANCELLED") {
      const alreadyCooked = cur === "COOKING" || cur === "READY";
      if (alreadyCooked && !["MANAGER", "ADMIN"].includes(input.actorRole)) {
        // Staff requests manager approval for already-cooked dish
        const pendingItem = await tx.orderItem.update({
          where: { id: item.id },
          data: {
            cancelApprovalStatus: "PENDING_APPROVAL",
            cancelReason: (input.cancelReason ?? "").trim() || "Khách yêu cầu hủy sau khi bếp đã nấu",
            cancelRequestedBy: input.actorName,
          },
        });
        return {
          item: pendingItem,
          order: await syncOrderAggregateFromItemsInTx(tx, item.orderId),
          requiresManagerApproval: true,
          inventoryResult: null,
        };
      }

      const cancelledItem = await tx.orderItem.update({
        where: { id: item.id },
        data: {
          itemStatus: "CANCELLED",
          cancelReason: (input.cancelReason ?? "").trim() || "Hủy món theo yêu cầu",
          cancelApprovalStatus: alreadyCooked ? "APPROVED" : "",
          cancelRequestedBy: item.cancelRequestedBy || input.actorName,
        },
      });

      // If cancelling an already-cooked dish directly by Manager/Admin, log waste
      let wasteResult = null;
      if (alreadyCooked) {
        wasteResult = await deductInventoryForOrderItemInTx(tx, {
          branchCode: item.order.branchCode,
          menuItemId: item.menuItemId,
          itemName: item.itemNameSnapshot,
          quantity: item.quantity,
          actorName: input.actorName,
          txType: "WASTE",
          noteOverride: `Hao hụt hủy món đã nấu (${item.quantity}× ${item.itemNameSnapshot}): ${input.cancelReason || "Quản lý duyệt"}`,
        });
      }

      return {
        item: cancelledItem,
        order: await syncOrderAggregateFromItemsInTx(tx, item.orderId),
        requiresManagerApproval: false,
        inventoryResult: wasteResult,
      };
    }

    let inventoryResult = null;
    let updatedItem;
    if (next === "COOKING") {
      const claim = await tx.orderItem.updateMany({
        where: { id: item.id, itemStatus: "QUEUED" },
        data: {
          itemStatus: "COOKING",
          ...(item.startedAt ? {} : { startedAt: new Date() }),
        },
      });
      if (claim.count === 0) {
        throw new Error("Món này đã được bắt đầu nấu hoặc đã đổi trạng thái.");
      }
      inventoryResult = await deductInventoryForOrderItemInTx(tx, {
        branchCode: item.order.branchCode,
        menuItemId: item.menuItemId,
        itemName: item.itemNameSnapshot,
        quantity: item.quantity,
        actorName: input.actorName,
      });
      updatedItem = await tx.orderItem.findUniqueOrThrow({ where: { id: item.id } });
    } else {
      updatedItem = await tx.orderItem.update({
        where: { id: item.id },
        data: {
          itemStatus: next,
          ...(next === "READY" && !item.readyAt ? { readyAt: new Date() } : {}),
          ...(next === "DELIVERED" && !item.deliveredAt ? { deliveredAt: new Date() } : {}),
        },
      });
    }

    if (next === "QUEUED") {
      await tx.order.update({
        where: { id: item.orderId },
        data: { confirmedByStaff: true },
      });
    }

    const syncedOrder = await syncOrderAggregateFromItemsInTx(tx, item.orderId);
    return {
      item: updatedItem,
      order: syncedOrder,
      requiresManagerApproval: false,
      inventoryResult,
    };
  });
}

/**
 * Manager approves or rejects a pending dish cancellation (after Kitchen already started cooking).
 */
export async function reviewDishCancelRequest(input: {
  itemId: number;
  decision: "APPROVED" | "REJECTED";
  managerName: string;
  note?: string;
}) {
  const existing = await prisma.orderItem.findUnique({
    where: { id: input.itemId },
    include: { order: true },
  });
  if (!existing) throw new Error("Không tìm thấy món chờ duyệt hủy.");
  await ensureBranchInventoryAndRecipes(existing.order.branchCode);

  return prisma.$transaction(async (tx) => {
    const item = await tx.orderItem.findUniqueOrThrow({
      where: { id: input.itemId },
      include: { order: true },
    });

    if (input.decision === "REJECTED") {
      const rejected = await tx.orderItem.update({
        where: { id: item.id },
        data: {
          cancelApprovalStatus: "REJECTED",
          cancelReason: `${item.cancelReason}${input.note ? ` · Từ chối: ${input.note}` : ""}`,
        },
      });
      return { item: rejected, order: await syncOrderAggregateFromItemsInTx(tx, item.orderId) };
    }

    const approved = await tx.orderItem.update({
      where: { id: item.id },
      data: {
        itemStatus: "CANCELLED",
        cancelApprovalStatus: "APPROVED",
        cancelReason: `${item.cancelReason} · QL ${input.managerName} đã duyệt${input.note ? `: ${input.note}` : ""}`,
      },
    });

    await deductInventoryForOrderItemInTx(tx, {
      branchCode: item.order.branchCode,
      menuItemId: item.menuItemId,
      itemName: item.itemNameSnapshot,
      quantity: item.quantity,
      actorName: input.managerName,
      txType: "WASTE",
      noteOverride: `Hao hụt duyệt hủy món đã nấu (${item.quantity}× ${item.itemNameSnapshot})`,
    });

    return { item: approved, order: await syncOrderAggregateFromItemsInTx(tx, item.orderId) };
  });
}

/**
 * Staff / Cashier splits selected OrderItems from one table onto a new table/bill.
 */
export async function staffSplitTableItems(input: {
  fromTableId: number;
  toTableId: number;
  itemIds: number[];
}) {
  if (input.fromTableId === input.toTableId) {
    throw new Error("Bàn tách sang phải khác bàn hiện tại.");
  }
  if (!input.itemIds || input.itemIds.length === 0) {
    throw new Error("Vui lòng chọn ít nhất 1 món để tách bàn.");
  }

  return prisma.$transaction(async (tx) => {
    const [fromTable, toTable] = await Promise.all([
      tx.diningTable.findUnique({ where: { id: input.fromTableId } }),
      tx.diningTable.findUnique({ where: { id: input.toTableId } }),
    ]);
    if (!fromTable || !toTable) throw new Error("Không tìm thấy bàn nguồn hoặc bàn đích.");
    if (fromTable.branchCode !== toTable.branchCode) {
      throw new Error("Chỉ tách bàn trong cùng chi nhánh.");
    }

    const sourceOrder = await tx.order.findFirst({
      where: { tableId: fromTable.id, status: { in: ["PENDING", "PREPARING", "SERVED"] } },
      include: { items: true },
      orderBy: { createdAt: "desc" },
    });
    if (!sourceOrder) throw new Error("Bàn nguồn không có đơn đang mở.");

    const movable = sourceOrder.items.filter(
      (i) => input.itemIds.includes(i.id) && i.itemStatus !== "CANCELLED"
    );
    if (movable.length === 0) throw new Error("Không có món hợp lệ để tách.");
    if (movable.length >= sourceOrder.items.filter((i) => i.itemStatus !== "CANCELLED").length) {
      throw new Error("Để chuyển toàn bộ món hãy dùng chức năng Chuyển bàn.");
    }

    const splitTotal = movable.reduce((s, i) => s + i.unitPriceSnapshot * i.quantity, 0);
    const newOrder = await tx.order.create({
      data: {
        branchCode: toTable.branchCode,
        orderCode: generateSplitOrderCode(),
        tableId: toTable.id,
        status: sourceOrder.status,
        confirmedByStaff: sourceOrder.confirmedByStaff,
        totalAmount: splitTotal,
        source: "STAFF_POS",
        note: `Tách từ bàn ${fromTable.tableCode} (${sourceOrder.orderCode})`,
      },
    });

    await tx.orderItem.updateMany({
      where: { id: { in: movable.map((m) => m.id) } },
      data: { orderId: newOrder.id },
    });

    await tx.diningTable.update({
      where: { id: toTable.id },
      data: { status: "OCCUPIED" },
    });

    const [updatedSource, updatedTarget] = await Promise.all([
      syncOrderAggregateFromItemsInTx(tx, sourceOrder.id),
      syncOrderAggregateFromItemsInTx(tx, newOrder.id),
    ]);

    return { sourceOrder: updatedSource, targetOrder: updatedTarget };
  });
}

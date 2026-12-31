import crypto from "crypto";
import { prisma } from "@/lib/db";

const DEFAULT_TABLE_TEMPLATES = [
  { suffix: "T01", capacity: 2, area: "INDOOR", label: "Bàn đôi gần quầy" },
  { suffix: "T02", capacity: 4, area: "INDOOR", label: "Khu trung tâm" },
  { suffix: "T03", capacity: 4, area: "INDOOR", label: "Khu trung tâm" },
  { suffix: "T04", capacity: 2, area: "INDOOR", label: "Góc yên tĩnh" },
  { suffix: "T05", capacity: 4, area: "INDOOR", label: "Gần cửa sổ" },
  { suffix: "T06", capacity: 6, area: "INDOOR", label: "Bàn gia đình" },
  { suffix: "O01", capacity: 4, area: "OUTDOOR", label: "Sân vườn thoáng" },
  { suffix: "O02", capacity: 4, area: "OUTDOOR", label: "Góc đèn lồng" },
  { suffix: "O03", capacity: 6, area: "OUTDOOR", label: "Hiên ngoài trời" },
  { suffix: "O04", capacity: 2, area: "OUTDOOR", label: "Ban công" },
  { suffix: "VIP1", capacity: 8, area: "VIP", label: "Phòng VIP Hoa Sen" },
  { suffix: "VIP2", capacity: 10, area: "VIP", label: "Phòng VIP Trúc Xanh" },
];

export function normalizeBranchCode(raw?: string | null): string {
  const clean = (raw ?? "").trim().toUpperCase();
  return clean || "CS1";
}

function generatePosOrderCode(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  const suffix = crypto.randomBytes(4).toString("hex").toUpperCase();
  return `ORD-${y}${m}${d}-${suffix}`;
}

/**
 * Ensures every branch in the chain has its own isolated set of dining tables.
 * CS1 keeps clean codes (T01..VIP2); CS2+ uses CS2-T01..CS2-VIP2 so QR codes are globally unique.
 */
export async function ensureBranchTables(branchCodeRaw: string): Promise<number> {
  const branchCode = normalizeBranchCode(branchCodeRaw);
  const existingCount = await prisma.diningTable.count({
    where: { branchCode },
  });
  if (existingCount > 0) return existingCount;

  let created = 0;
  for (const tpl of DEFAULT_TABLE_TEMPLATES) {
    const tableCode = branchCode === "CS1" ? tpl.suffix : `${branchCode}-${tpl.suffix}`;
    const dup = await prisma.diningTable.findUnique({ where: { tableCode } });
    if (dup) continue;
    await prisma.diningTable.create({
      data: {
        branchCode,
        tableCode,
        capacity: tpl.capacity,
        area: tpl.area,
        status: "AVAILABLE",
        label: tpl.label,
      },
    });
    created += 1;
  }
  return created;
}

/**
 * Staff Mobile POS — Open a table OR append a new round of dishes to an occupied table's active order.
 * Prices are always computed strictly from live DB MenuItem rows.
 */
export async function staffAppendOrOpenTableOrder(input: {
  tableId: number;
  items: { menuItemId: number; quantity: number; itemNote?: string }[];
  note?: string;
  allergenNote?: string;
}) {
  if (!input.items || input.items.length === 0) {
    throw new Error("Vui lòng chọn ít nhất 1 món.");
  }

  return prisma.$transaction(async (tx) => {
    const table = await tx.diningTable.findUnique({ where: { id: input.tableId } });
    if (!table || table.status === "INACTIVE") {
      throw new Error("Bàn không tồn tại hoặc đang tạm khóa.");
    }

    const itemIds = [...new Set(input.items.map((i) => i.menuItemId))];
    const dbMenu = await tx.menuItem.findMany({ where: { id: { in: itemIds } } });
    const dbMap = new Map(dbMenu.map((m) => [m.id, m]));

    let addedTotal = 0;
    const newRows: {
      menuItemId: number;
      itemNameSnapshot: string;
      unitPriceSnapshot: number;
      quantity: number;
      itemNote: string;
    }[] = [];

    for (const req of input.items) {
      if (!Number.isInteger(req.quantity) || req.quantity < 1 || req.quantity > 50) {
        throw new Error("Số lượng mỗi món phải từ 1 đến 50.");
      }
      const dish = dbMap.get(req.menuItemId);
      if (!dish) throw new Error(`Món ăn #${req.menuItemId} không tồn tại.`);
      if (!dish.isAvailable) {
        throw new Error(`Món "${dish.name}" hiện đang tạm hết.`);
      }
      addedTotal += dish.price * req.quantity;
      newRows.push({
        menuItemId: dish.id,
        itemNameSnapshot: dish.name,
        unitPriceSnapshot: dish.price,
        quantity: req.quantity,
        itemNote: (req.itemNote ?? "").trim(),
      });
    }

    // Look for an open active order already sitting on this table
    const openOrder = await tx.order.findFirst({
      where: {
        tableId: table.id,
        status: { in: ["PENDING", "PREPARING", "SERVED"] },
      },
      orderBy: { createdAt: "desc" },
    });

    await tx.diningTable.update({
      where: { id: table.id },
      data: { status: "OCCUPIED" },
    });

    if (openOrder) {
      // Append new dishes to the active table bill; if previous round was SERVED, re-queue to PENDING for Kitchen KDS!
      const now = new Date();
      const hh = String(now.getHours()).padStart(2, "0");
      const mm = String(now.getMinutes()).padStart(2, "0");
      const roundTag = `[${hh}:${mm} Gọi thêm ${newRows.reduce((s, r) => s + r.quantity, 0)} món]`;
      const extraNote = [openOrder.note, roundTag, (input.note ?? "").trim()]
        .filter(Boolean)
        .join(" · ")
        .slice(-500);
      const mergedAllergen = [openOrder.allergenNote, (input.allergenNote ?? "").trim()]
        .filter(Boolean)
        .join(" · ")
        .slice(0, 200);

      const updated = await tx.order.update({
        where: { id: openOrder.id },
        data: {
          totalAmount: openOrder.totalAmount + addedTotal,
          status: openOrder.status === "SERVED" ? "PENDING" : openOrder.status,
          note: extraNote,
          allergenNote: mergedAllergen,
          items: {
            create: newRows,
          },
        },
        include: {
          items: true,
          table: true,
        },
      });
      return { order: updated, appended: true };
    }

    // No open order yet -> open a fresh table order from Staff POS
    const created = await tx.order.create({
      data: {
        branchCode: table.branchCode,
        orderCode: generatePosOrderCode(),
        tableId: table.id,
        status: "PENDING",
        totalAmount: addedTotal,
        source: "STAFF_POS",
        allergenNote: (input.allergenNote ?? "").trim(),
        note: (input.note ?? "").trim() || `Phục vụ mở bàn ${table.tableCode}`,
        items: {
          create: newRows,
        },
      },
      include: {
        items: true,
        table: true,
      },
    });
    return { order: created, appended: false };
  });
}

/**
 * Staff Mobile POS — Transfer or Merge a table's active order(s) & checked-in reservation
 * from `fromTableId` to `toTableId` within the same branch.
 */
export async function staffTransferOrMergeTable(input: {
  fromTableId: number;
  toTableId: number;
}) {
  if (input.fromTableId === input.toTableId) {
    throw new Error("Bàn đích phải khác bàn hiện tại.");
  }

  return prisma.$transaction(async (tx) => {
    const [fromTable, toTable] = await Promise.all([
      tx.diningTable.findUnique({ where: { id: input.fromTableId } }),
      tx.diningTable.findUnique({ where: { id: input.toTableId } }),
    ]);

    if (!fromTable || !toTable) {
      throw new Error("Không tìm thấy bàn nguồn hoặc bàn đích.");
    }
    if (toTable.status === "INACTIVE") {
      throw new Error(`Bàn ${toTable.tableCode} đang tạm khóa, không thể chuyển sang.`);
    }
    if (fromTable.branchCode !== toTable.branchCode) {
      throw new Error("Chỉ được chuyển hoặc gộp bàn trong cùng một chi nhánh.");
    }

    const fromOrders = await tx.order.findMany({
      where: {
        tableId: fromTable.id,
        status: { in: ["PENDING", "PREPARING", "SERVED"] },
      },
      include: { items: true },
      orderBy: { createdAt: "asc" },
    });

    const targetOpenOrder = await tx.order.findFirst({
      where: {
        tableId: toTable.id,
        status: { in: ["PENDING", "PREPARING", "SERVED"] },
      },
      orderBy: { createdAt: "desc" },
    });

    const merged = Boolean(targetOpenOrder && fromOrders.length > 0);

    if (merged && targetOpenOrder) {
      let extraAmount = 0;
      const mergedItems: {
        menuItemId: number;
        itemNameSnapshot: string;
        unitPriceSnapshot: number;
        quantity: number;
        itemNote: string;
      }[] = [];

      for (const fo of fromOrders) {
        extraAmount += fo.totalAmount;
        for (const it of fo.items) {
          mergedItems.push({
            menuItemId: it.menuItemId,
            itemNameSnapshot: it.itemNameSnapshot,
            unitPriceSnapshot: it.unitPriceSnapshot,
            quantity: it.quantity,
            itemNote: it.itemNote,
          });
        }
        await tx.order.update({
          where: { id: fo.id },
          data: {
            status: "CANCELLED",
            cancelReason: `Đã gộp sang bàn ${toTable.tableCode} (${targetOpenOrder.orderCode})`,
          },
        });
      }

      await tx.order.update({
        where: { id: targetOpenOrder.id },
        data: {
          totalAmount: targetOpenOrder.totalAmount + extraAmount,
          note: [targetOpenOrder.note, `Gộp từ bàn ${fromTable.tableCode}`]
            .filter(Boolean)
            .join(" · ")
            .slice(-500),
          items: { create: mergedItems },
        },
      });
    } else if (fromOrders.length > 0) {
      for (const fo of fromOrders) {
        await tx.order.update({
          where: { id: fo.id },
          data: {
            tableId: toTable.id,
            note: [fo.note, `Chuyển từ ${fromTable.tableCode} → ${toTable.tableCode}`]
              .filter(Boolean)
              .join(" · ")
              .slice(-500),
          },
        });
      }
    }

    // Move any active checked-in reservations on fromTable to toTable
    await tx.reservation.updateMany({
      where: {
        tableId: fromTable.id,
        status: "CHECKED_IN",
      },
      data: { tableId: toTable.id },
    });

    await tx.diningTable.update({
      where: { id: fromTable.id },
      data: { status: fromOrders.length > 0 ? "CLEANING" : "AVAILABLE" },
    });
    await tx.diningTable.update({
      where: { id: toTable.id },
      data: { status: "OCCUPIED" },
    });

    return {
      mode: merged ? ("MERGED" as const) : ("TRANSFERRED" as const),
      fromTableCode: fromTable.tableCode,
      toTableCode: toTable.tableCode,
      movedOrdersCount: fromOrders.length,
    };
  });
}

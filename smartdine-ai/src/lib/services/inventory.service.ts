import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { normalizeVietnamese } from "@/lib/vn-text";
import { normalizeBranchCode } from "./branch-ops.service";

const DEFAULT_INGREDIENTS: {
  name: string;
  unit: string;
  stockQty: number;
  minThreshold: number;
  costPerUnit: number;
  expiryDays: number;
}[] = [
  { name: "Thịt bò tươi", unit: "kg", stockQty: 18, minThreshold: 4, costPerUnit: 240000, expiryDays: 3 },
  { name: "Bánh phở & Bún tươi", unit: "kg", stockQty: 25, minThreshold: 6, costPerUnit: 22000, expiryDays: 2 },
  { name: "Thịt heo ba chỉ & sườn", unit: "kg", stockQty: 20, minThreshold: 5, costPerUnit: 145000, expiryDays: 3 },
  { name: "Gà ta tươi", unit: "kg", stockQty: 15, minThreshold: 4, costPerUnit: 135000, expiryDays: 3 },
  { name: "Tôm sú & Hải sản", unit: "kg", stockQty: 8, minThreshold: 3, costPerUnit: 310000, expiryDays: 2 },
  { name: "Gạo tấm & Cơm", unit: "kg", stockQty: 40, minThreshold: 10, costPerUnit: 24000, expiryDays: 60 },
  { name: "Đậu hũ & Nấm chay", unit: "kg", stockQty: 12, minThreshold: 3, costPerUnit: 65000, expiryDays: 4 },
  { name: "Rau củ & Rau thơm", unit: "kg", stockQty: 14, minThreshold: 4, costPerUnit: 35000, expiryDays: 2 },
  { name: "Trà đào & Syrup Bar", unit: "lít", stockQty: 16, minThreshold: 4, costPerUnit: 75000, expiryDays: 30 },
  { name: "Cà phê hạt & Sữa đặc", unit: "lít", stockQty: 10, minThreshold: 3, costPerUnit: 95000, expiryDays: 30 },
  { name: "Trứng & Nguyên liệu tráng miệng", unit: "phần", stockQty: 45, minThreshold: 10, costPerUnit: 12000, expiryDays: 5 },
];

function futureDateStr(daysFromNow: number): string {
  const d = new Date();
  d.setDate(d.getDate() + daysFromNow);
  return d.toISOString().slice(0, 10);
}

function inferRecipeIngredients(dishName: string, categorySlug: string): {
  ingredientName: string;
  unit: string;
  qtyPerServing: number;
}[] {
  const n = normalizeVietnamese(dishName);
  const picks: { ingredientName: string; unit: string; qtyPerServing: number }[] = [];

  if (n.includes("pho") || n.includes("bun")) {
    picks.push({ ingredientName: "Bánh phở & Bún tươi", unit: "kg", qtyPerServing: 0.2 });
  }
  if (n.includes("bo")) {
    picks.push({ ingredientName: "Thịt bò tươi", unit: "kg", qtyPerServing: 0.18 });
  }
  if (n.includes("ga")) {
    picks.push({ ingredientName: "Gà ta tươi", unit: "kg", qtyPerServing: 0.22 });
  }
  if (n.includes("tom") || n.includes("hai san")) {
    picks.push({ ingredientName: "Tôm sú & Hải sản", unit: "kg", qtyPerServing: 0.15 });
  }
  if (n.includes("cha") || n.includes("suon") || n.includes("heo") || n.includes("thit")) {
    picks.push({ ingredientName: "Thịt heo ba chỉ & sườn", unit: "kg", qtyPerServing: 0.18 });
  }
  if (n.includes("com")) {
    picks.push({ ingredientName: "Gạo tấm & Cơm", unit: "kg", qtyPerServing: 0.18 });
  }
  if (n.includes("chay") || n.includes("nam") || n.includes("dau hu")) {
    picks.push({ ingredientName: "Đậu hũ & Nấm chay", unit: "kg", qtyPerServing: 0.2 });
  }
  if (categorySlug === "khai-vi" || n.includes("salad") || n.includes("goi") || n.includes("nom")) {
    picks.push({ ingredientName: "Rau củ & Rau thơm", unit: "kg", qtyPerServing: 0.15 });
  }
  if (categorySlug === "do-uong") {
    if (n.includes("ca phe")) {
      picks.push({ ingredientName: "Cà phê hạt & Sữa đặc", unit: "lít", qtyPerServing: 0.15 });
    } else {
      picks.push({ ingredientName: "Trà đào & Syrup Bar", unit: "lít", qtyPerServing: 0.25 });
    }
  }
  if (categorySlug === "trang-mieng") {
    picks.push({ ingredientName: "Trứng & Nguyên liệu tráng miệng", unit: "phần", qtyPerServing: 1 });
  }

  if (picks.length === 0) {
    picks.push({ ingredientName: "Rau củ & Rau thơm", unit: "kg", qtyPerServing: 0.15 });
  }
  return picks;
}

export async function ensureBranchInventoryAndRecipes(branchCodeRaw: string) {
  const branchCode = normalizeBranchCode(branchCodeRaw);
  const count = await prisma.ingredient.count({ where: { branchCode } });
  if (count === 0) {
    for (const ing of DEFAULT_INGREDIENTS) {
      await prisma.ingredient.upsert({
        where: { branchCode_name: { branchCode, name: ing.name } },
        update: {},
        create: {
          branchCode,
          name: ing.name,
          unit: ing.unit,
          stockQty: ing.stockQty,
          minThreshold: ing.minThreshold,
          costPerUnit: ing.costPerUnit,
          expiryDate: futureDateStr(ing.expiryDays),
        },
      });
    }
  }

  const [items, existingRecipeLinks] = await Promise.all([
    prisma.menuItem.findMany({
      include: { category: { select: { slug: true } } },
    }),
    prisma.dishRecipe.findMany({ select: { menuItemId: true } }),
  ]);
  const coveredIds = new Set(existingRecipeLinks.map((r) => r.menuItemId));
  for (const item of items) {
    if (coveredIds.has(item.id)) continue;
    const recipes = inferRecipeIngredients(item.name, item.category.slug);
    for (const rec of recipes) {
      await prisma.dishRecipe.upsert({
        where: {
          menuItemId_ingredientName: {
            menuItemId: item.id,
            ingredientName: rec.ingredientName,
          },
        },
        update: {},
        create: {
          menuItemId: item.id,
          ingredientName: rec.ingredientName,
          unit: rec.unit,
          qtyPerServing: rec.qtyPerServing,
        },
      });
    }
  }
}

/**
 * Automatically deducts branch ingredient stock according to DishRecipe when Kitchen starts cooking a dish.
 * If an ingredient hits 0, automatically locks affected menu items so customers/staff can't order unavailable dishes!
 */
export async function deductInventoryForOrderItemInTx(
  tx: Prisma.TransactionClient,
  params: {
    branchCode: string;
    menuItemId: number;
    itemName: string;
    quantity: number;
    actorName: string;
    txType?: "AUTO_DEDUCT" | "WASTE";
    noteOverride?: string;
  }
): Promise<{
  deducted: { ingredientName: string; qtyUsed: number; remaining: number; unit: string }[];
  lowStockAlerts: string[];
  autoDisabledDishes: string[];
}> {
  const branchCode = normalizeBranchCode(params.branchCode);
  const recipes = await tx.dishRecipe.findMany({
    where: { menuItemId: params.menuItemId },
  });

  const deducted: { ingredientName: string; qtyUsed: number; remaining: number; unit: string }[] = [];
  const lowStockAlerts: string[] = [];
  const autoDisabledDishes: string[] = [];

  for (const r of recipes) {
    const ing = await tx.ingredient.findUnique({
      where: { branchCode_name: { branchCode, name: r.ingredientName } },
    });
    if (!ing) continue;

    const qtyUsed = Number((r.qtyPerServing * params.quantity).toFixed(3));
    if (params.txType !== "WASTE" && ing.stockQty < qtyUsed) {
      throw new Error(
        `Không đủ nguyên liệu "${ing.name}" (còn ${ing.stockQty} ${ing.unit}, cần ${qtyUsed} ${ing.unit}).`
      );
    }
    const nextQty = Math.max(0, Number((ing.stockQty - qtyUsed).toFixed(3)));

    await tx.ingredient.update({
      where: { id: ing.id },
      data: { stockQty: nextQty },
    });

    await tx.inventoryTransaction.create({
      data: {
        branchCode,
        ingredientId: ing.id,
        type: params.txType ?? "AUTO_DEDUCT",
        qtyDelta: -qtyUsed,
        note:
          params.noteOverride ??
          `Tự trừ định lượng nấu ${params.quantity}× ${params.itemName}`,
        actorName: params.actorName,
      },
    });

    deducted.push({
      ingredientName: ing.name,
      qtyUsed,
      remaining: nextQty,
      unit: ing.unit,
    });

    if (nextQty <= 0) {
      lowStockAlerts.push(`${ing.name} đã HẾT (0 ${ing.unit}) tại ${branchCode}!`);
      const dependentRecipes = await tx.dishRecipe.findMany({
        where: { ingredientName: ing.name },
        select: { menuItemId: true },
      });
      const dishIds = [...new Set(dependentRecipes.map((d) => d.menuItemId))];
      if (dishIds.length > 0) {
        const affected = await tx.menuItem.findMany({
          where: { id: { in: dishIds }, isAvailable: true },
          select: { id: true, name: true },
        });
        if (affected.length > 0) {
          await tx.menuItem.updateMany({
            where: { id: { in: affected.map((a) => a.id) } },
            data: { isAvailable: false },
          });
          autoDisabledDishes.push(...affected.map((a) => a.name));
        }
      }
    } else if (nextQty <= ing.minThreshold) {
      lowStockAlerts.push(
        `${ing.name} sắp hết tại ${branchCode}: còn ${nextQty} ${ing.unit} (ngưỡng ${ing.minThreshold})`
      );
    }
  }

  return { deducted, lowStockAlerts, autoDisabledDishes };
}

export async function listBranchInventory(branchCodeRaw: string) {
  const branchCode = normalizeBranchCode(branchCodeRaw);
  await ensureBranchInventoryAndRecipes(branchCode);

  const [ingredients, transactions, purchaseRequests, recipes] = await Promise.all([
    prisma.ingredient.findMany({
      where: { branchCode },
      orderBy: { name: "asc" },
    }),
    prisma.inventoryTransaction.findMany({
      where: { branchCode },
      include: { ingredient: { select: { name: true, unit: true } } },
      orderBy: { createdAt: "desc" },
      take: 40,
    }),
    prisma.purchaseRequest.findMany({
      where: { branchCode },
      orderBy: { createdAt: "desc" },
      take: 30,
    }),
    prisma.dishRecipe.findMany({ orderBy: { menuItemId: "asc" } }),
  ]);

  const today = new Date().toISOString().slice(0, 10);
  const lowStock = ingredients.filter((i) => i.stockQty <= i.minThreshold);
  const expiringSoon = ingredients.filter((i) => {
    if (!i.expiryDate) return false;
    const diff = (Date.parse(i.expiryDate) - Date.parse(today)) / (86400 * 1000);
    return diff <= 2;
  });

  return {
    branchCode,
    ingredients,
    lowStockCount: lowStock.length,
    expiringSoonCount: expiringSoon.length,
    transactions,
    purchaseRequests,
    recipesCount: recipes.length,
  };
}

export async function recordInventoryAdjustment(input: {
  branchCode: string;
  ingredientId: number;
  type: "IMPORT" | "WASTE" | "AUDIT";
  qty: number;
  expiryDate?: string;
  note?: string;
  actorName: string;
}) {
  const branchCode = normalizeBranchCode(input.branchCode);
  return prisma.$transaction(async (tx) => {
    const ing = await tx.ingredient.findUnique({ where: { id: input.ingredientId } });
    if (!ing || ing.branchCode !== branchCode) {
      throw new Error("Không tìm thấy nguyên liệu trong kho chi nhánh này.");
    }

    let nextQty = ing.stockQty;
    let delta = 0;

    if (input.type === "IMPORT") {
      delta = Math.abs(input.qty);
      nextQty = Number((ing.stockQty + delta).toFixed(3));
    } else if (input.type === "WASTE") {
      delta = -Math.abs(input.qty);
      nextQty = Math.max(0, Number((ing.stockQty + delta).toFixed(3)));
    } else {
      // AUDIT: input.qty is actual counted stock
      nextQty = Math.max(0, Number(input.qty.toFixed(3)));
      delta = Number((nextQty - ing.stockQty).toFixed(3));
    }

    const updated = await tx.ingredient.update({
      where: { id: ing.id },
      data: {
        stockQty: nextQty,
        ...(input.expiryDate?.trim() ? { expiryDate: input.expiryDate.trim() } : {}),
      },
    });

    const txRow = await tx.inventoryTransaction.create({
      data: {
        branchCode,
        ingredientId: ing.id,
        type: input.type,
        qtyDelta: delta,
        note: (input.note ?? "").trim() || (input.type === "IMPORT" ? "Nhập hàng mới" : input.type === "WASTE" ? "Ghi nhận hao hụt" : "Kiểm kê cuối ngày"),
        actorName: input.actorName,
      },
    });

    return { ingredient: updated, transaction: txRow };
  });
}

export async function transferInventoryBetweenBranches(input: {
  fromBranchCode: string;
  toBranchCode: string;
  ingredientName: string;
  qty: number;
  note?: string;
  actorName: string;
}) {
  const fromBranch = normalizeBranchCode(input.fromBranchCode);
  const toBranch = normalizeBranchCode(input.toBranchCode);
  if (fromBranch === toBranch) {
    throw new Error("Chi nhánh nhận kho phải khác chi nhánh xuất kho.");
  }
  if (input.qty <= 0) {
    throw new Error("Số lượng chuyển kho phải lớn hơn 0.");
  }
  await ensureBranchInventoryAndRecipes(fromBranch);
  await ensureBranchInventoryAndRecipes(toBranch);

  return prisma.$transaction(async (tx) => {
    const src = await tx.ingredient.findUnique({
      where: { branchCode_name: { branchCode: fromBranch, name: input.ingredientName } },
    });
    if (!src) throw new Error("Không tìm thấy nguyên liệu tại kho nguồn.");
    if (src.stockQty < input.qty) {
      throw new Error(`Kho ${fromBranch} chỉ còn ${src.stockQty} ${src.unit}, không đủ chuyển.`);
    }

    const dst = await tx.ingredient.upsert({
      where: { branchCode_name: { branchCode: toBranch, name: src.name } },
      update: {},
      create: {
        branchCode: toBranch,
        name: src.name,
        unit: src.unit,
        stockQty: 0,
        minThreshold: src.minThreshold,
        costPerUnit: src.costPerUnit,
        expiryDate: src.expiryDate,
      },
    });

    await tx.ingredient.update({
      where: { id: src.id },
      data: { stockQty: Number((src.stockQty - input.qty).toFixed(3)) },
    });
    await tx.ingredient.update({
      where: { id: dst.id },
      data: { stockQty: Number((dst.stockQty + input.qty).toFixed(3)) },
    });

    await tx.inventoryTransaction.createMany({
      data: [
        {
          branchCode: fromBranch,
          ingredientId: src.id,
          type: "TRANSFER_OUT",
          qtyDelta: -input.qty,
          note: `Chuyển sang ${toBranch}${input.note ? ` · ${input.note}` : ""}`,
          actorName: input.actorName,
        },
        {
          branchCode: toBranch,
          ingredientId: dst.id,
          type: "TRANSFER_IN",
          qtyDelta: input.qty,
          note: `Nhận từ ${fromBranch}${input.note ? ` · ${input.note}` : ""}`,
          actorName: input.actorName,
        },
      ],
    });

    return { fromBranch, toBranch, ingredientName: src.name, qty: input.qty, unit: src.unit };
  });
}

export async function createPurchaseRequest(input: {
  branchCode: string;
  ingredientName: string;
  requestedQty: number;
  unit: string;
  estimatedCost?: number;
  reason?: string;
  requestedBy: string;
}) {
  return prisma.purchaseRequest.create({
    data: {
      branchCode: normalizeBranchCode(input.branchCode),
      ingredientName: input.ingredientName.trim(),
      requestedQty: Math.max(0.1, input.requestedQty),
      unit: input.unit.trim() || "kg",
      estimatedCost: Math.max(0, Math.round(input.estimatedCost ?? 0)),
      reason: (input.reason ?? "").trim() || "Nguyên liệu chạm ngưỡng tối thiểu",
      requestedBy: input.requestedBy,
      status: "PENDING",
    },
  });
}

export async function reviewPurchaseRequest(
  id: number,
  status: "APPROVED" | "REJECTED",
  reviewedBy: string,
  reviewNote?: string
) {
  return prisma.purchaseRequest.update({
    where: { id },
    data: {
      status,
      reviewedBy,
      reviewNote: (reviewNote ?? "").trim(),
    },
  });
}

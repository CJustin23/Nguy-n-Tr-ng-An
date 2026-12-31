import { prisma } from "@/lib/db";
import { computeLoyaltySummary } from "@/lib/loyalty";
import { getConfiguredLoyaltyTiers } from "@/lib/services/site-config.service";

function parseJsonArray(raw: string): string[] {
  try {
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? arr.map(String) : [];
  } catch {
    return [];
  }
}

export async function toggleDishAvailability(menuItemId: number, isAvailable: boolean) {
  return prisma.menuItem.update({
    where: { id: menuItemId },
    data: { isAvailable },
    include: {
      category: { select: { name: true, slug: true } },
      allergens: { include: { allergen: true } },
    },
  });
}

export async function createOrUpdateMenuItem(data: {
  id?: number;
  categoryId: number;
  name: string;
  description: string;
  price: number;
  imageUrl: string;
  spicyLevel: number;
  tasteTags: string[];
  isVegetarian: boolean;
  isAvailable: boolean;
  allergenCodes: string[];
}) {
  return prisma.$transaction(async (tx) => {
    const allergenRows = await tx.allergen.findMany({
      where: { code: { in: data.allergenCodes } },
    });

    const item = data.id
      ? await tx.menuItem.update({
          where: { id: data.id },
          data: {
            categoryId: data.categoryId,
            name: data.name.trim(),
            description: data.description.trim(),
            price: data.price,
            imageUrl: data.imageUrl.trim(),
            spicyLevel: data.spicyLevel,
            tasteTags: JSON.stringify(data.tasteTags),
            isVegetarian: data.isVegetarian,
            isAvailable: data.isAvailable,
          },
        })
      : await tx.menuItem.create({
          data: {
            categoryId: data.categoryId,
            name: data.name.trim(),
            description: data.description.trim(),
            price: data.price,
            imageUrl: data.imageUrl.trim(),
            spicyLevel: data.spicyLevel,
            tasteTags: JSON.stringify(data.tasteTags),
            isVegetarian: data.isVegetarian,
            isAvailable: data.isAvailable,
          },
        });

    await tx.menuItemAllergen.deleteMany({ where: { menuItemId: item.id } });
    for (const a of allergenRows) {
      await tx.menuItemAllergen.create({
        data: { menuItemId: item.id, allergenId: a.id },
      });
    }

    return tx.menuItem.findUniqueOrThrow({
      where: { id: item.id },
      include: {
        category: { select: { name: true, slug: true } },
        allergens: { include: { allergen: true } },
      },
    });
  });
}

export async function deleteMenuItem(menuItemId: number) {
  const orderedCount = await prisma.orderItem.count({
    where: { menuItemId },
  });
  if (orderedCount > 0) {
    throw new Error(
      "Món ăn đã nằm trong lịch sử đơn hàng — hãy chuyển trạng thái sang 'Tạm hết' để giữ nguyên dữ liệu hóa đơn."
    );
  }
  return prisma.$transaction(async (tx) => {
    await tx.menuItemAllergen.deleteMany({ where: { menuItemId } });
    return tx.menuItem.delete({ where: { id: menuItemId } });
  });
}

export async function updateReservationStatus(
  reservationId: number,
  status: "PENDING" | "CONFIRMED" | "CHECKED_IN" | "CANCELLED" | "NO_SHOW",
  depositAmount?: number
) {
  return prisma.$transaction(async (tx) => {
    const updated = await tx.reservation.update({
      where: { id: reservationId },
      data: {
        status,
        ...(status === "CHECKED_IN" ? { checkedInAt: new Date() } : {}),
        ...(typeof depositAmount === "number" ? { depositAmount } : {}),
      },
      include: { table: true },
    });

    if (status === "CHECKED_IN") {
      await tx.diningTable.update({
        where: { id: updated.tableId },
        data: { status: "OCCUPIED" },
      });
    } else if (status === "CANCELLED" || status === "NO_SHOW") {
      const [otherCheckedIn, activeOrders] = await Promise.all([
        tx.reservation.count({
          where: {
            tableId: updated.tableId,
            id: { not: updated.id },
            status: "CHECKED_IN",
          },
        }),
        tx.order.count({
          where: {
            tableId: updated.tableId,
            status: { in: ["PENDING", "PREPARING", "SERVED"] },
          },
        }),
      ]);
      if (otherCheckedIn === 0 && activeOrders === 0) {
        await tx.diningTable.update({
          where: { id: updated.tableId },
          data: { status: "AVAILABLE" },
        });
      }
    }
    return updated;
  });
}

export async function updateTableStatus(
  tableId: number,
  status: "AVAILABLE" | "OCCUPIED" | "CLEANING" | "INACTIVE"
) {
  return prisma.diningTable.update({
    where: { id: tableId },
    data: { status },
  });
}

export async function getAdminDashboardStats(branchCode?: string) {
  const cleanBranch = (branchCode ?? "").trim().toUpperCase();
  const branchWhere = cleanBranch && cleanBranch !== "ALL" ? { branchCode: cleanBranch } : {};
  const [
    validOrders,
    allChainValidOrders,
    cancelledOrdersCount,
    reservations,
    tables,
    aiLogs,
    topOrderItems,
    outOfStockItems,
    customers,
    openKitchenAlertsCount,
    activePromosCount,
  ] = await Promise.all([
    prisma.order.findMany({ where: { status: { not: "CANCELLED" }, ...branchWhere } }),
    prisma.order.findMany({
      where: { status: { not: "CANCELLED" } },
      select: { branchCode: true, status: true, totalAmount: true },
    }),
    prisma.order.count({ where: { status: "CANCELLED", ...branchWhere } }),
    prisma.reservation.findMany({
      where: { status: { in: ["PENDING", "CONFIRMED", "CHECKED_IN"] }, ...branchWhere },
    }),
    prisma.diningTable.findMany({ where: branchWhere }),
    prisma.aiInteractionLog.findMany({ orderBy: { createdAt: "desc" } }),
    prisma.orderItem.groupBy({
      by: ["itemNameSnapshot"],
      where: { order: { status: { not: "CANCELLED" }, ...branchWhere } },
      _sum: { quantity: true },
      orderBy: { _sum: { quantity: "desc" } },
      take: 5,
    }),
    prisma.menuItem.findMany({
      where: { isAvailable: false },
      select: { id: true, name: true },
    }),
    prisma.user.findMany({
      where: { role: "CUSTOMER" },
      select: {
        id: true,
        loyaltyBonusPoints: true,
        orders: {
          select: { status: true, totalAmount: true, createdAt: true },
          orderBy: { createdAt: "asc" },
        },
      },
    }),
    prisma.kitchenReport.count({ where: { status: "OPEN" } }),
    prisma.promoCode.count({ where: { isActive: true } }),
  ]);

  const totalOrders = validOrders.length;
  const aiOrders = validOrders.filter((o) => o.source === "AI_ORDER").length;
  const totalRevenue = validOrders.reduce((s, o) => s + o.totalAmount, 0);
  const confirmedRevenue = validOrders
    .filter((o) => o.status === "SERVED" || o.status === "COMPLETED")
    .reduce((s, o) => s + o.totalAmount, 0);
  const pendingRevenue = Math.max(0, totalRevenue - confirmedRevenue);
  const serviceAlertsCount = validOrders.filter(
    (o) =>
      ["PENDING", "PREPARING", "SERVED"].includes(o.status) &&
      o.note.includes("Phục vụ bàn")
  ).length;

  const aiOrderRate = totalOrders > 0 ? Math.round((aiOrders / totalOrders) * 100) : 0;

  const validLogs = aiLogs.filter((l) => l.schemaValid).length;
  const jsonValidRate =
    aiLogs.length > 0 ? Math.round((validLogs / aiLogs.length) * 1000) / 10 : 100;
  const avgLatencyMs =
    aiLogs.length > 0
      ? Math.round(aiLogs.reduce((s, l) => s + l.latencyMs, 0) / aiLogs.length)
      : 0;

  let silverCount = 0;
  let goldCount = 0;
  let diamondCount = 0;
  let totalConfirmedPoints = 0;
  let totalPendingPoints = 0;
  const configuredTiers = await getConfiguredLoyaltyTiers();

  for (const c of customers) {
    const loy = computeLoyaltySummary(c.orders, configuredTiers, c.loyaltyBonusPoints);
    if (loy.tier === "Kim Cương") diamondCount += 1;
    else if (loy.tier === "Vàng") goldCount += 1;
    else silverCount += 1;
    totalConfirmedPoints += loy.confirmedPoints;
    totalPendingPoints += loy.pendingPoints;
  }

  // Chain-wide per-branch comparison summary for Admin Chain Dashboard
  const branchMap = new Map<
    string,
    { branchCode: string; orderCount: number; totalRevenue: number; confirmedRevenue: number }
  >();
  for (const o of allChainValidOrders) {
    const code = o.branchCode || "CS1";
    const cur = branchMap.get(code) ?? {
      branchCode: code,
      orderCount: 0,
      totalRevenue: 0,
      confirmedRevenue: 0,
    };
    cur.orderCount += 1;
    cur.totalRevenue += o.totalAmount;
    if (o.status === "SERVED" || o.status === "COMPLETED") {
      cur.confirmedRevenue += o.totalAmount;
    }
    branchMap.set(code, cur);
  }
  const branchStats = [...branchMap.values()].sort((a, b) =>
    a.branchCode.localeCompare(b.branchCode)
  );

  return {
    totalOrders,
    cancelledOrdersCount,
    aiOrders,
    manualOrders: totalOrders - aiOrders,
    aiOrderRate,
    totalRevenue,
    confirmedRevenue,
    pendingRevenue,
    branchStats,
    serviceAlertsCount,
    openKitchenAlertsCount,
    activePromosCount,
    activeReservations: reservations.length,
    totalTables: tables.length,
    occupiedTables: tables.filter((t) => t.status === "OCCUPIED").length,
    cleaningTables: tables.filter((t) => t.status === "CLEANING").length,
    jsonValidRate,
    avgLatencyMs,
    allergenLeakRate: 0,
    topDishes: topOrderItems.map((i) => ({
      name: i.itemNameSnapshot,
      quantity: i._sum.quantity ?? 0,
    })),
    outOfStockItems,
    memberStats: {
      totalMembers: customers.length,
      silverCount,
      goldCount,
      diamondCount,
      totalConfirmedPoints,
      totalPendingPoints,
    },
  };
}

export async function listCustomersWithLoyalty() {
  const [users, configuredTiers] = await Promise.all([
    prisma.user.findMany({
      where: { role: "CUSTOMER" },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        fullName: true,
        email: true,
        phone: true,
        flavorPreferences: true,
        allergenCodes: true,
        favoriteItemIds: true,
        loyaltyBonusPoints: true,
        lockedUntil: true,
        createdAt: true,
        orders: {
          orderBy: { createdAt: "asc" },
          select: {
            id: true,
            orderCode: true,
            status: true,
            totalAmount: true,
            note: true,
            createdAt: true,
            table: { select: { tableCode: true } },
            items: {
              select: { itemNameSnapshot: true, quantity: true },
            },
          },
        },
        _count: {
          select: { reservations: true },
        },
      },
    }),
    getConfiguredLoyaltyTiers(),
  ]);

  const now = new Date();
  return users.map((u) => {
    const loyalty = computeLoyaltySummary(u.orders, configuredTiers, u.loyaltyBonusPoints);
    return {
      id: u.id,
      fullName: u.fullName,
      email: u.email,
      phone: u.phone,
      flavorPreferences: parseJsonArray(u.flavorPreferences),
      allergenCodes: parseJsonArray(u.allergenCodes),
      favoritesCount: parseJsonArray(u.favoriteItemIds).length,
      loyaltyBonusPoints: u.loyaltyBonusPoints,
      lockedUntil: u.lockedUntil,
      isLocked: Boolean(u.lockedUntil && u.lockedUntil > now),
      reservationCount: u._count.reservations,
      createdAt: u.createdAt,
      loyalty,
      recentOrders: [...u.orders].reverse().slice(0, 8),
    };
  });
}

export async function updateCustomerByAdmin(
  customerId: number,
  input: {
    fullName?: string;
    phone?: string;
    flavorPreferences?: string[];
    allergenCodes?: string[];
    loyaltyBonusPoints?: number;
    bonusDelta?: number;
    isLocked?: boolean;
  }
) {
  const existing = await prisma.user.findUnique({
    where: { id: customerId },
    select: { id: true, role: true, loyaltyBonusPoints: true },
  });
  if (!existing || existing.role !== "CUSTOMER") {
    throw new Error("Không tìm thấy tài khoản khách hàng App này.");
  }

  const data: Record<string, unknown> = {};
  if (typeof input.fullName === "string" && input.fullName.trim()) {
    data.fullName = input.fullName.trim();
  }
  if (typeof input.phone === "string" && input.phone.trim()) {
    data.phone = input.phone.trim();
  }
  if (Array.isArray(input.flavorPreferences)) {
    data.flavorPreferences = JSON.stringify(
      [...new Set(input.flavorPreferences.map((s) => s.trim()).filter(Boolean))]
    );
  }
  if (Array.isArray(input.allergenCodes)) {
    data.allergenCodes = JSON.stringify(
      [...new Set(input.allergenCodes.map((s) => s.trim().toLowerCase()).filter(Boolean))]
    );
  }
  if (typeof input.loyaltyBonusPoints === "number" && Number.isFinite(input.loyaltyBonusPoints)) {
    data.loyaltyBonusPoints = Math.round(input.loyaltyBonusPoints);
  } else if (typeof input.bonusDelta === "number" && Number.isFinite(input.bonusDelta)) {
    data.loyaltyBonusPoints = Math.max(0, existing.loyaltyBonusPoints + Math.round(input.bonusDelta));
  }
  if (typeof input.isLocked === "boolean") {
    data.lockedUntil = input.isLocked ? new Date("2099-01-01T00:00:00Z") : null;
  }

  return prisma.user.update({
    where: { id: customerId },
    data,
    select: {
      id: true,
      fullName: true,
      email: true,
      phone: true,
      loyaltyBonusPoints: true,
      lockedUntil: true,
      flavorPreferences: true,
      allergenCodes: true,
    },
  });
}

export async function listAiLogs(featureType?: string) {
  return prisma.aiInteractionLog.findMany({
    where: featureType && featureType !== "ALL" ? { featureType } : {},
    orderBy: { createdAt: "desc" },
    take: 50,
  });
}

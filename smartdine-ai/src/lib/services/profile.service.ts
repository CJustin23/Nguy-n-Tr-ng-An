import { prisma } from "@/lib/db";
import { computeLoyaltySummary } from "@/lib/loyalty";
import { getConfiguredLoyaltyTiers } from "@/lib/services/site-config.service";

export interface CustomerProfileDto {
  id: number;
  fullName: string;
  email: string;
  phone: string;
  role: string;
  avatarUrl: string;
  flavorPreferences: string[];
  allergenCodes: string[];
  favoriteItemIds: number[];
}

function parseStringArray(raw: string): string[] {
  try {
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? arr.map(String) : [];
  } catch {
    return [];
  }
}

function parseNumberArray(raw: string): number[] {
  try {
    const arr = JSON.parse(raw);
    if (!Array.isArray(arr)) return [];
    return [...new Set(arr.map((n) => Number(n)).filter((n) => Number.isInteger(n) && n > 0))];
  } catch {
    return [];
  }
}

export async function getCustomerProfile(userId: number): Promise<CustomerProfileDto> {
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
  return {
    id: user.id,
    fullName: user.fullName,
    email: user.email,
    phone: user.phone,
    role: user.role,
    avatarUrl: user.avatarUrl || "/images/avatar-an.jpg",
    flavorPreferences: parseStringArray(user.flavorPreferences),
    allergenCodes: parseStringArray(user.allergenCodes),
    favoriteItemIds: parseNumberArray(user.favoriteItemIds),
  };
}

export async function getDefaultDemoCustomerProfile(): Promise<CustomerProfileDto | null> {
  const user = await prisma.user.findUnique({ where: { email: "truongan@gmail.com" } });
  if (!user) return null;
  return getCustomerProfile(user.id);
}

export async function updateCustomerPreferences(
  userId: number,
  prefs: {
    fullName?: string;
    phone?: string;
    avatarUrl?: string;
    flavorPreferences?: string[];
    allergenCodes?: string[];
    favoriteItemIds?: number[];
  }
): Promise<CustomerProfileDto> {
  const data: Record<string, string> = {};
  if (typeof prefs.fullName === "string" && prefs.fullName.trim()) {
    data.fullName = prefs.fullName.trim();
  }
  if (typeof prefs.phone === "string" && prefs.phone.trim()) {
    data.phone = prefs.phone.trim();
  }
  if (typeof prefs.avatarUrl === "string" && prefs.avatarUrl.trim()) {
    data.avatarUrl = prefs.avatarUrl.trim();
  }
  if (Array.isArray(prefs.allergenCodes)) {
    const cleanAllergens = [
      ...new Set(prefs.allergenCodes.map((a) => a.trim().toLowerCase()).filter(Boolean)),
    ];
    data.allergenCodes = JSON.stringify(cleanAllergens);
  }
  if (Array.isArray(prefs.flavorPreferences)) {
    const cleanFlavors = [...new Set(prefs.flavorPreferences.map((f) => f.trim()).filter(Boolean))];
    data.flavorPreferences = JSON.stringify(cleanFlavors);
  }
  if (Array.isArray(prefs.favoriteItemIds)) {
    const cleanFavs = [
      ...new Set(prefs.favoriteItemIds.map(Number).filter((n) => Number.isInteger(n) && n > 0)),
    ];
    data.favoriteItemIds = JSON.stringify(cleanFavs);
  }

  if (Object.keys(data).length > 0) {
    await prisma.user.update({
      where: { id: userId },
      data,
    });
  }

  return getCustomerProfile(userId);
}

export async function mutateFavoriteItem(
  userId: number,
  menuItemId: number,
  action: "TOGGLE" | "ADD" | "REMOVE" = "TOGGLE"
): Promise<{ profile: CustomerProfileDto; isFavorited: boolean }> {
  const profile = await getCustomerProfile(userId);
  const current = new Set(profile.favoriteItemIds);
  let isFavorited: boolean;

  if (action === "ADD") {
    current.add(menuItemId);
    isFavorited = true;
  } else if (action === "REMOVE") {
    current.delete(menuItemId);
    isFavorited = false;
  } else {
    if (current.has(menuItemId)) {
      current.delete(menuItemId);
      isFavorited = false;
    } else {
      current.add(menuItemId);
      isFavorited = true;
    }
  }

  const updated = await updateCustomerPreferences(userId, {
    favoriteItemIds: [...current],
  });
  return { profile: updated, isFavorited };
}

export async function getLastOrderedItemsForUser(userId: number) {
  const lastOrder = await prisma.order.findFirst({
    where: { userId },
    include: {
      items: {
        include: {
          menuItem: true,
        },
      },
      table: true,
    },
    orderBy: { createdAt: "desc" },
  });
  return lastOrder;
}

export async function getCustomerHistory(userId: number) {
  const [userRow, reservations, orders, allOrderTotals, configuredTiers] = await Promise.all([
    prisma.user.findUnique({
      where: { id: userId },
      select: { loyaltyBonusPoints: true },
    }),
    prisma.reservation.findMany({
      where: { userId },
      include: { table: true },
      orderBy: { startTime: "desc" },
      take: 10,
    }),
    prisma.order.findMany({
      where: { userId },
      include: {
        items: {
          include: {
            menuItem: {
              select: {
                id: true,
                name: true,
                price: true,
                imageUrl: true,
                isAvailable: true,
              },
            },
          },
        },
        table: true,
      },
      orderBy: { createdAt: "desc" },
      take: 10,
    }),
    prisma.order.findMany({
      where: { userId },
      select: { status: true, totalAmount: true, createdAt: true },
      orderBy: { createdAt: "asc" },
    }),
    getConfiguredLoyaltyTiers(),
  ]);

  const loyalty = computeLoyaltySummary(
    allOrderTotals,
    configuredTiers,
    userRow?.loyaltyBonusPoints ?? 0
  );

  return {
    reservations,
    orders,
    loyalty,
  };
}

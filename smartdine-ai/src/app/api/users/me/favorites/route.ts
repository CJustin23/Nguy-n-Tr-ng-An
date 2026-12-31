import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  getDefaultDemoCustomerProfile,
  mutateFavoriteItem,
} from "@/lib/services/profile.service";
import { prisma } from "@/lib/db";

const favoriteMutationSchema = z.object({
  menuItemId: z.number().int().positive(),
  action: z.enum(["TOGGLE", "ADD", "REMOVE"]).default("TOGGLE"),
});

export async function GET() {
  const profile = await getDefaultDemoCustomerProfile();
  if (!profile) {
    return NextResponse.json({ favoriteItemIds: [], dishes: [] });
  }
  const dishes =
    profile.favoriteItemIds.length > 0
      ? await prisma.menuItem.findMany({
          where: { id: { in: profile.favoriteItemIds } },
          select: { id: true, name: true, price: true, imageUrl: true, isAvailable: true },
        })
      : [];
  return NextResponse.json({ favoriteItemIds: profile.favoriteItemIds, dishes });
}

export async function POST(request: NextRequest) {
  try {
    const profile = await getDefaultDemoCustomerProfile();
    if (!profile) {
      return NextResponse.json({ error: "Chưa có hồ sơ khách hàng" }, { status: 404 });
    }
    const body = await request.json();
    const parsed = favoriteMutationSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Mã món yêu thích không hợp lệ" }, { status: 400 });
    }
    const item = await prisma.menuItem.findUnique({ where: { id: parsed.data.menuItemId } });
    if (!item) {
      return NextResponse.json({ error: "Món ăn không tồn tại" }, { status: 404 });
    }
    const result = await mutateFavoriteItem(profile.id, item.id, parsed.data.action);
    return NextResponse.json({
      favoriteItemIds: result.profile.favoriteItemIds,
      isFavorited: result.isFavorited,
      itemName: item.name,
    });
  } catch {
    return NextResponse.json({ error: "Không thể cập nhật món yêu thích" }, { status: 500 });
  }
}

import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  getCustomerHistory,
  getDefaultDemoCustomerProfile,
  updateCustomerPreferences,
} from "@/lib/services/profile.service";
import { listAllergens } from "@/lib/services/menu.service";
import { prisma } from "@/lib/db";

const safeAvatarUrlSchema = z
  .string()
  .trim()
  .min(1)
  .max(400)
  .refine(
    (v) =>
      v.startsWith("/images/") ||
      v.startsWith("/api/uploads/") ||
      /^https?:\/\/.+/i.test(v),
    "Đường dẫn ảnh đại diện không hợp lệ."
  );

const prefSchema = z.object({
  fullName: z.string().min(1).max(120).optional(),
  phone: z.string().min(8).max(20).optional(),
  avatarUrl: safeAvatarUrlSchema.optional(),
  flavorPreferences: z.array(z.string().max(60)).optional(),
  allergenCodes: z.array(z.string().max(40)).optional(),
  favoriteItemIds: z.array(z.number().int().positive()).optional(),
});

export async function GET() {
  const profile = await getDefaultDemoCustomerProfile();
  if (!profile) {
    return NextResponse.json({ error: "Chưa có hồ sơ khách hàng" }, { status: 404 });
  }
  const [history, allergens, favoriteDishes] = await Promise.all([
    getCustomerHistory(profile.id),
    listAllergens(),
    profile.favoriteItemIds.length > 0
      ? prisma.menuItem.findMany({
          where: { id: { in: profile.favoriteItemIds } },
          select: { id: true, name: true, price: true, imageUrl: true, isAvailable: true },
        })
      : Promise.resolve([]),
  ]);
  return NextResponse.json({ profile, history, allergens, favoriteDishes });
}

export async function PUT(request: NextRequest) {
  try {
    const profile = await getDefaultDemoCustomerProfile();
    if (!profile) {
      return NextResponse.json({ error: "Chưa có hồ sơ khách hàng" }, { status: 404 });
    }
    const body = await request.json();
    const parsed = prefSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Dữ liệu hồ sơ không hợp lệ" }, { status: 400 });
    }
    const updated = await updateCustomerPreferences(profile.id, parsed.data);
    return NextResponse.json({ profile: updated });
  } catch {
    return NextResponse.json({ error: "Không thể cập nhật hồ sơ" }, { status: 500 });
  }
}

import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { AuthError, requireSessionRole } from "@/lib/auth";
import { createOrUpdateMenuItem } from "@/lib/services/admin.service";
import { listAllergens, listCategories, listMenu } from "@/lib/services/menu.service";

const dishSchema = z.object({
  id: z.number().int().positive().optional(),
  categoryId: z.number().int().positive(),
  name: z.string().min(2).max(120),
  description: z.string().min(2).max(500),
  price: z.number().int().min(1000).max(50000000),
  imageUrl: z.string().min(1),
  spicyLevel: z.number().int().min(0).max(3),
  tasteTags: z.array(z.string()),
  isVegetarian: z.boolean(),
  isAvailable: z.boolean(),
  allergenCodes: z.array(z.string()),
});

export async function GET() {
  try {
    await requireSessionRole(["CHEF", "STAFF", "CASHIER", "RECEPTION", "WAREHOUSE", "MANAGER", "ADMIN"]);
    const [items, categories, allergens] = await Promise.all([
      listMenu({}),
      listCategories(),
      listAllergens(),
    ]);
    return NextResponse.json({ items, categories, allergens });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    return NextResponse.json({ error: "Lỗi tải thực đơn quản trị" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    await requireSessionRole(["ADMIN"]);
    const body = await request.json();
    const parsed = dishSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Thông tin món không hợp lệ" }, { status: 400 });
    }
    const item = await createOrUpdateMenuItem(parsed.data);
    return NextResponse.json({ item }, { status: 201 });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    return NextResponse.json({ error: "Không thể lưu món ăn" }, { status: 500 });
  }
}

import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { AuthError, requireSessionRole } from "@/lib/auth";
import { createOrUpdatePromo, listPromos } from "@/lib/services/promo.service";

const promoSchema = z.object({
  id: z.number().int().positive().optional(),
  code: z.string().min(3).max(40),
  title: z.string().min(2).max(160),
  description: z.string().max(400).optional(),
  discountType: z.enum(["PERCENT", "FIXED"]),
  discountValue: z.number().int().min(1).max(10000000),
  minOrderAmount: z.number().int().min(0).max(50000000).optional(),
  maxDiscountAmount: z.number().int().min(0).max(10000000).nullable().optional(),
  usageLimit: z.number().int().min(1).max(100000).nullable().optional(),
  isActive: z.boolean().optional(),
  expiresAt: z.string().nullable().optional(),
});

export async function GET() {
  try {
    await requireSessionRole(["ADMIN"]);
    const promos = await listPromos({ activeOnly: false });
    return NextResponse.json({ promos });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    return NextResponse.json({ error: "Không thể tải danh sách mã giảm giá." }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    await requireSessionRole(["ADMIN"]);
    const body = await request.json();
    const parsed = promoSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Dữ liệu mã giảm giá chưa hợp lệ.", details: parsed.error.flatten() },
        { status: 400 }
      );
    }
    const promo = await createOrUpdatePromo(parsed.data);
    return NextResponse.json({ promo }, { status: parsed.data.id ? 200 : 201 });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Không thể lưu mã giảm giá." },
      { status: 400 }
    );
  }
}

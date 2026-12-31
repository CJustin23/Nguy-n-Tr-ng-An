import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { listPromos, previewPromoCode } from "@/lib/services/promo.service";

export const dynamic = "force-dynamic";

const previewSchema = z.object({
  code: z.string().min(1).max(40),
  subtotal: z.number().int().min(0),
  memberDiscountPercent: z.number().min(0).max(100).optional(),
});

export async function GET() {
  const promos = await listPromos({ activeOnly: true });
  return NextResponse.json({ promos });
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = previewSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Thông tin kiểm tra mã giảm giá chưa hợp lệ." },
        { status: 400 }
      );
    }
    const result = await previewPromoCode(parsed.data);
    return NextResponse.json({ promo: result });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Mã giảm giá không hợp lệ." },
      { status: 400 }
    );
  }
}

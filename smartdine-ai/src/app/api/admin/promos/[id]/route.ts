import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { AuthError, requireSessionRole } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { createOrUpdatePromo, deletePromo } from "@/lib/services/promo.service";

const patchSchema = z.object({
  code: z.string().min(3).max(40).optional(),
  title: z.string().min(2).max(160).optional(),
  description: z.string().max(400).optional(),
  discountType: z.enum(["PERCENT", "FIXED"]).optional(),
  discountValue: z.number().int().min(1).max(10000000).optional(),
  minOrderAmount: z.number().int().min(0).max(50000000).optional(),
  maxDiscountAmount: z.number().int().min(0).max(10000000).nullable().optional(),
  usageLimit: z.number().int().min(1).max(100000).nullable().optional(),
  isActive: z.boolean().optional(),
  expiresAt: z.string().nullable().optional(),
});

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireSessionRole(["ADMIN"]);
    const { id: rawId } = await context.params;
    const id = Number(rawId);
    if (!Number.isInteger(id) || id <= 0) {
      return NextResponse.json({ error: "ID mã giảm giá không hợp lệ." }, { status: 400 });
    }

    const existing = await prisma.promoCode.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "Không tìm thấy mã giảm giá." }, { status: 404 });
    }

    const body = await request.json();
    const parsed = patchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Dữ liệu cập nhật chưa hợp lệ." }, { status: 400 });
    }

    const promo = await createOrUpdatePromo({
      id,
      code: parsed.data.code ?? existing.code,
      title: parsed.data.title ?? existing.title,
      description: parsed.data.description ?? existing.description,
      discountType: (parsed.data.discountType ?? existing.discountType) as "PERCENT" | "FIXED",
      discountValue: parsed.data.discountValue ?? existing.discountValue,
      minOrderAmount: parsed.data.minOrderAmount ?? existing.minOrderAmount,
      maxDiscountAmount:
        parsed.data.maxDiscountAmount !== undefined
          ? parsed.data.maxDiscountAmount
          : existing.maxDiscountAmount,
      usageLimit:
        parsed.data.usageLimit !== undefined ? parsed.data.usageLimit : existing.usageLimit,
      isActive: parsed.data.isActive ?? existing.isActive,
      expiresAt:
        parsed.data.expiresAt !== undefined ? parsed.data.expiresAt : existing.expiresAt,
    });

    return NextResponse.json({ promo });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Không thể cập nhật mã giảm giá." },
      { status: 400 }
    );
  }
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireSessionRole(["ADMIN"]);
    const { id: rawId } = await context.params;
    const id = Number(rawId);
    if (!Number.isInteger(id) || id <= 0) {
      return NextResponse.json({ error: "ID mã giảm giá không hợp lệ." }, { status: 400 });
    }
    await deletePromo(id);
    return NextResponse.json({ deleted: true });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    return NextResponse.json({ error: "Không thể xóa mã giảm giá." }, { status: 400 });
  }
}

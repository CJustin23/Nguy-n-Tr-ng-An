import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { AuthError, requireSessionRole } from "@/lib/auth";
import { prisma } from "@/lib/db";

const updateCatSchema = z.object({
  name: z.string().min(2).max(80).optional(),
  displayOrder: z.number().int().min(0).max(999).optional(),
  isActive: z.boolean().optional(),
});

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireSessionRole(["ADMIN"]);
    const { id } = await context.params;
    const catId = Number(id);
    const body = await request.json();
    const parsed = updateCatSchema.safeParse(body);
    if (!parsed.success || !Number.isInteger(catId)) {
      return NextResponse.json({ error: "Dữ liệu cập nhật không hợp lệ." }, { status: 400 });
    }
    const category = await prisma.category.update({
      where: { id: catId },
      data: parsed.data,
    });
    return NextResponse.json({ category });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    return NextResponse.json({ error: "Không thể cập nhật danh mục" }, { status: 400 });
  }
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireSessionRole(["ADMIN"]);
    const { id } = await context.params;
    const catId = Number(id);
    const count = await prisma.menuItem.count({ where: { categoryId: catId } });
    if (count > 0) {
      return NextResponse.json(
        { error: `Danh mục đang chứa ${count} món ăn — vui lòng chuyển món hoặc ẩn danh mục.` },
        { status: 400 }
      );
    }
    await prisma.category.delete({ where: { id: catId } });
    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    return NextResponse.json({ error: "Không thể xóa danh mục" }, { status: 400 });
  }
}

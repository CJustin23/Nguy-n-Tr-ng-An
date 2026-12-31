import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { AuthError, requireSessionRole } from "@/lib/auth";
import { prisma } from "@/lib/db";

const createCategorySchema = z.object({
  name: z.string().min(2).max(80),
  slug: z.string().min(2).max(80).optional(),
  displayOrder: z.number().int().min(0).max(999).optional(),
  isActive: z.boolean().optional(),
});

function toSlug(name: string): string {
  return name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[đĐ]/g, "d")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export async function GET() {
  try {
    await requireSessionRole(["ADMIN"]);
    const categories = await prisma.category.findMany({
      orderBy: [{ displayOrder: "asc" }, { id: "asc" }],
      include: { _count: { select: { menuItems: true } } },
    });
    return NextResponse.json({ categories });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    return NextResponse.json({ error: "Không thể tải danh mục" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    await requireSessionRole(["ADMIN"]);
    const body = await request.json();
    const parsed = createCategorySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Dữ liệu danh mục không hợp lệ." }, { status: 400 });
    }
    const slug = (parsed.data.slug?.trim() || toSlug(parsed.data.name)) || `cat-${Date.now()}`;
    const exists = await prisma.category.findUnique({ where: { slug } });
    if (exists) {
      return NextResponse.json({ error: "Slug danh mục này đã tồn tại." }, { status: 400 });
    }
    const category = await prisma.category.create({
      data: {
        name: parsed.data.name.trim(),
        slug,
        displayOrder: parsed.data.displayOrder ?? 10,
        isActive: parsed.data.isActive ?? true,
      },
    });
    return NextResponse.json({ category }, { status: 201 });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    return NextResponse.json({ error: "Không thể tạo danh mục" }, { status: 500 });
  }
}

import { NextRequest, NextResponse } from "next/server";
import { getMenuItemById } from "@/lib/services/menu.service";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const numId = Number(id);
  if (!Number.isInteger(numId) || numId <= 0) {
    return NextResponse.json({ error: "Mã món không hợp lệ" }, { status: 400 });
  }
  const item = await getMenuItemById(numId);
  if (!item) {
    return NextResponse.json({ error: "Không tìm thấy món ăn" }, { status: 404 });
  }
  return NextResponse.json({ item });
}

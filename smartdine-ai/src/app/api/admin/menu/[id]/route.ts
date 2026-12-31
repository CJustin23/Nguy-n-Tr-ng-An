import { NextRequest, NextResponse } from "next/server";
import { AuthError, requireSessionRole } from "@/lib/auth";
import { deleteMenuItem } from "@/lib/services/admin.service";

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireSessionRole(["ADMIN"]);
    const { id } = await context.params;
    const menuItemId = Number(id);
    if (!Number.isInteger(menuItemId) || menuItemId <= 0) {
      return NextResponse.json({ error: "Mã món không hợp lệ." }, { status: 400 });
    }
    await deleteMenuItem(menuItemId);
    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Không thể xóa món ăn" },
      { status: 400 }
    );
  }
}

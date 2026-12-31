import { NextRequest, NextResponse } from "next/server";
import { AuthError, requireSessionRole } from "@/lib/auth";
import { confirmOrderByStaff } from "@/lib/services/item-workflow.service";

export async function POST(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireSessionRole(["STAFF", "MANAGER", "ADMIN"]);
    const { id } = await context.params;
    const orderId = Number(id);
    if (!Number.isInteger(orderId) || orderId <= 0) {
      return NextResponse.json({ error: "Mã đơn không hợp lệ." }, { status: 400 });
    }
    const order = await confirmOrderByStaff(orderId, session.fullName);
    return NextResponse.json({ order });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Không thể xác nhận đơn hàng." },
      { status: 400 }
    );
  }
}

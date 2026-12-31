import { NextRequest, NextResponse } from "next/server";
import { getOrderByCode } from "@/lib/services/order.service";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ code: string }> }
) {
  const { code } = await context.params;
  const order = await getOrderByCode(code);
  if (!order) {
    return NextResponse.json({ error: "Không tìm thấy đơn hàng" }, { status: 404 });
  }
  return NextResponse.json({ order });
}

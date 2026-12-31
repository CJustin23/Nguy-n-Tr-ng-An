import { NextRequest, NextResponse } from "next/server";
import { cancelOrderByCustomer } from "@/lib/services/order.service";
import { getDefaultDemoCustomerProfile } from "@/lib/services/profile.service";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ code: string }> }
) {
  try {
    const { code } = await context.params;
    const body = await request.json().catch(() => ({}));
    const customerPhone =
      typeof body?.customerPhone === "string" && body.customerPhone.trim()
        ? body.customerPhone.trim()
        : undefined;

    let userId: number | undefined;
    if (!customerPhone) {
      const demo = await getDefaultDemoCustomerProfile();
      userId = demo?.id;
    }

    const order = await cancelOrderByCustomer(code, { customerPhone, userId });
    return NextResponse.json({ order });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Không thể hủy đơn hàng." },
      { status: 400 }
    );
  }
}

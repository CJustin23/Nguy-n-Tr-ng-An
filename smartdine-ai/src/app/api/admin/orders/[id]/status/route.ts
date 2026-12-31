import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { AuthError, requireSessionRole } from "@/lib/auth";
import { updateOrderStatus } from "@/lib/services/order.service";

const schema = z.object({
  status: z.enum(["PENDING", "PREPARING", "SERVED", "COMPLETED", "CANCELLED"]),
  cancelReason: z.string().max(200).optional(),
  paymentMethod: z.enum(["CASH", "CARD", "QR"]).optional(),
  markTableCleaning: z.boolean().optional(),
});

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireSessionRole(["CHEF", "STAFF", "CASHIER", "MANAGER", "ADMIN"]);
    const { id } = await context.params;
    const body = await request.json();
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Trạng thái đơn không hợp lệ" }, { status: 400 });
    }
    if (
      parsed.data.status === "COMPLETED" &&
      !["CASHIER", "MANAGER", "ADMIN"].includes(session.role)
    ) {
      return NextResponse.json(
        { error: "Chỉ Thu ngân hoặc Quản lý mới được chốt thanh toán đơn hàng." },
        { status: 403 }
      );
    }
    const order = await updateOrderStatus(
      Number(id),
      parsed.data.status,
      parsed.data.cancelReason,
      session.role,
      {
        paymentMethod: parsed.data.paymentMethod,
        markTableCleaning: parsed.data.markTableCleaning,
      }
    );
    return NextResponse.json({ order });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Không thể cập nhật đơn hàng" },
      { status: 400 }
    );
  }
}

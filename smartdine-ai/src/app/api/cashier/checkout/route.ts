import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { AuthError, requireSessionRole } from "@/lib/auth";
import { refundPaidOrder, settleCashierBill } from "@/lib/services/cashier.service";

const checkoutSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("PAY"),
    orderId: z.coerce.number().int().positive(),
    paymentMethod: z.enum(["CASH", "CARD", "QR"]),
    vatPercent: z.coerce.number().min(0).max(20).optional(),
    serviceFeePercent: z.coerce.number().min(0).max(15).optional(),
    manualDiscount: z.coerce.number().int().min(0).max(50000000).optional(),
    depositDeducted: z.coerce.number().int().min(0).max(50000000).optional(),
    paymentConfirmed: z.boolean().optional(),
    paymentRefNote: z.string().max(200).optional(),
  }),
  z.object({
    action: z.literal("REFUND"),
    orderId: z.coerce.number().int().positive(),
    reason: z.string().min(2).max(240),
  }),
]);

export async function POST(request: NextRequest) {
  try {
    const session = await requireSessionRole(["CASHIER", "MANAGER", "ADMIN"]);
    const body = await request.json();
    const parsed = checkoutSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Dữ liệu thanh toán không hợp lệ." }, { status: 400 });
    }

    if (parsed.data.action === "REFUND") {
      if (!["MANAGER", "ADMIN"].includes(session.role)) {
        return NextResponse.json(
          { error: "Chỉ Quản lý chi nhánh hoặc Admin mới được duyệt hoàn tiền." },
          { status: 403 }
        );
      }
      const order = await refundPaidOrder({
        orderId: parsed.data.orderId,
        reason: parsed.data.reason,
        actorName: session.fullName,
      });
      return NextResponse.json({ order, refunded: true });
    }

    const result = await settleCashierBill(parsed.data);
    return NextResponse.json(result);
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Không thể thanh toán hóa đơn." },
      { status: 400 }
    );
  }
}

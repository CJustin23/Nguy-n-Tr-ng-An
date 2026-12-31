import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { AuthError, requireSessionRole } from "@/lib/auth";
import {
  computePayosAmountDue,
  createPayosPaymentLink,
  isPayosConfigured,
  savePayosPaymentLink,
} from "@/lib/services/payos.service";

const createSchema = z.object({
  orderId: z.coerce.number().int().positive(),
  vatPercent: z.coerce.number().min(0).max(100).default(0),
  serviceFeePercent: z.coerce.number().min(0).max(100).default(0),
  discountAmount: z.coerce.number().int().min(0).default(0),
  depositDeducted: z.coerce.number().int().min(0).default(0),
  orderCodeLabel: z.string().min(1).max(40).optional(),
});

export async function POST(request: NextRequest) {
  try {
    await requireSessionRole(["CASHIER", "MANAGER", "ADMIN"]);
    if (!isPayosConfigured()) {
      return NextResponse.json(
        {
          error:
            "Chưa cấu hình payOS. Vui lòng thêm PAYOS_CLIENT_ID, PAYOS_API_KEY, PAYOS_CHECKSUM_KEY vào file .env.",
          payosConfigured: false,
        },
        { status: 400 }
      );
    }

    const body = await request.json();
    const parsed = createSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Dữ liệu tạo mã payOS không hợp lệ." }, { status: 400 });
    }

    const { amountDue, orderStatus } = await computePayosAmountDue({
      orderId: parsed.data.orderId,
      vatPercent: parsed.data.vatPercent,
      serviceFeePercent: parsed.data.serviceFeePercent,
      discountAmount: parsed.data.discountAmount,
      depositDeducted: parsed.data.depositDeducted,
    });
    if (orderStatus !== "SERVED") {
      return NextResponse.json(
        { error: "Đơn hàng chưa nấu xong / chưa ra món (SERVED), chưa thể tạo mã QR payOS." },
        { status: 400 }
      );
    }
    if (amountDue <= 0) {
      return NextResponse.json({ error: "Hóa đơn đã thanh toán đủ." }, { status: 400 });
    }

    const origin = request.nextUrl.origin;
    // payOS orderCode must be a positive integer <= 9007199254740991
    const numericOrderCode = Number(`${parsed.data.orderId}${String(Date.now()).slice(-6)}`);
    const description = `SmartDine #${parsed.data.orderId}`.slice(0, 25);

    const data = await createPayosPaymentLink({
      orderCode: numericOrderCode,
      amount: amountDue,
      description,
      returnUrl: `${origin}/cashier?payos=success&orderId=${parsed.data.orderId}&orderCode=${numericOrderCode}`,
      cancelUrl: `${origin}/cashier?payos=cancel&orderId=${parsed.data.orderId}`,
    });

    await savePayosPaymentLink({
      orderCode: numericOrderCode,
      orderId: parsed.data.orderId,
      expectedAmount: amountDue,
      vatPercent: parsed.data.vatPercent,
      serviceFeePercent: parsed.data.serviceFeePercent,
      discountAmount: parsed.data.discountAmount,
      depositDeducted: parsed.data.depositDeducted,
    });
    return NextResponse.json({
      payosConfigured: true,
      orderCode: numericOrderCode,
      expectedAmount: amountDue,
      checkoutUrl: data.checkoutUrl,
      qrCode: data.qrCode,
      paymentLinkId: data.paymentLinkId,
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Lỗi tạo thanh toán payOS." },
      { status: 400 }
    );
  }
}

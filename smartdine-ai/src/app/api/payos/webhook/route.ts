import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { settleCashierBill } from "@/lib/services/cashier.service";
import { getPayosExpectedAmount, verifyPayosWebhookSignature } from "@/lib/services/payos.service";

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as {
      code?: string;
      success?: boolean;
      signature?: string;
      data?: Record<string, string | number | boolean | null | undefined>;
    };

    if (!body.data || !body.signature) {
      return NextResponse.json({ error: "Thiếu dữ liệu webhook payOS." }, { status: 400 });
    }

    const valid = verifyPayosWebhookSignature(body.data, body.signature);
    if (!valid) {
      return NextResponse.json({ error: "Chữ ký webhook payOS không hợp lệ." }, { status: 401 });
    }

    if (body.code === "00" || body.success) {
      const desc = String(body.data.description ?? "");
      const match = desc.match(/#(\d+)/);
      const orderId = match ? Number(match[1]) : 0;
      const orderCode = Number(body.data.orderCode ?? 0);
      if (orderId > 0) {
        const order = await prisma.order.findUnique({ where: { id: orderId } });
        if (!order || order.status === "COMPLETED") {
          return NextResponse.json({ ok: true, skipped: true });
        }
        const paidAmount = Number(body.data.amount ?? 0);
        const expectedAmount = getPayosExpectedAmount(orderCode) ?? order.totalAmount;
        if (!Number.isFinite(paidAmount) || paidAmount < expectedAmount) {
          return NextResponse.json(
            { error: `Số tiền thanh toán (${paidAmount}) không đủ so với mã QR (${expectedAmount}).` },
            { status: 400 }
          );
        }
        await settleCashierBill({
          orderId,
          paymentMethod: "QR",
          paymentConfirmed: true,
          paymentRefNote: `payOS Webhook #${orderCode}`,
          allowUnservedPayosSettlement: true,
          paidAmountOverride: paidAmount,
        });
      }
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Lỗi xử lý webhook payOS." },
      { status: 400 }
    );
  }
}

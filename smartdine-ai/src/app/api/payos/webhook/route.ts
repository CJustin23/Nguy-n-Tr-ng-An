import { NextRequest, NextResponse } from "next/server";
import { processPayosPaidTransaction, verifyPayosWebhookSignature } from "@/lib/services/payos.service";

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
        const paidAmount = Number(body.data.amount ?? 0);
        const outcome = await processPayosPaidTransaction({
          orderId,
          orderCode,
          paidAmount,
          sourceLabel: "payOS Webhook",
        });
        if (outcome.skipped) {
          return NextResponse.json({ ok: true, skipped: true });
        }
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

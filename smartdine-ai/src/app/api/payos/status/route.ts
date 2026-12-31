import { NextRequest, NextResponse } from "next/server";
import { AuthError, requireSessionRole } from "@/lib/auth";
import { settleCashierBill } from "@/lib/services/cashier.service";
import { getPayosPaymentStatus } from "@/lib/services/payos.service";

export async function GET(request: NextRequest) {
  try {
    await requireSessionRole(["CASHIER", "MANAGER", "ADMIN"]);
    const orderCode = Number(request.nextUrl.searchParams.get("orderCode"));
    const orderId = Number(request.nextUrl.searchParams.get("orderId"));
    if (!Number.isFinite(orderCode) || !Number.isFinite(orderId)) {
      return NextResponse.json({ error: "Thiếu orderCode hoặc orderId." }, { status: 400 });
    }

    const statusData = await getPayosPaymentStatus(orderCode);
    if (statusData.status === "PAID") {
      const settled = await settleCashierBill({
        orderId,
        paymentMethod: "QR",
        paymentConfirmed: true,
        paymentRefNote: `payOS #${orderCode}`,
        allowUnservedPayosSettlement: true,
        paidAmountOverride: statusData.amountPaid,
      });
      return NextResponse.json({ status: "PAID", settled: true, result: settled });
    }

    return NextResponse.json({ status: statusData.status, settled: false });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Không thể kiểm tra trạng thái payOS." },
      { status: 400 }
    );
  }
}

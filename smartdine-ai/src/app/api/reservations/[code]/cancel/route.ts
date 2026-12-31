import { NextRequest, NextResponse } from "next/server";
import { cancelReservation, ValidationError } from "@/lib/services/reservation.service";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ code: string }> }
) {
  try {
    const { code } = await context.params;
    const body = await request.json();
    const phone = String(body?.customerPhone ?? "");
    const reservation = await cancelReservation(code, phone);
    return NextResponse.json({ reservation });
  } catch (err) {
    if (err instanceof ValidationError) {
      return NextResponse.json({ error: err.message }, { status: 400 });
    }
    return NextResponse.json({ error: "Không thể hủy đặt bàn" }, { status: 500 });
  }
}

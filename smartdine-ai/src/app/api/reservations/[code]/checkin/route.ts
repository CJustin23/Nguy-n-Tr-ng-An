import { NextRequest, NextResponse } from "next/server";
import { checkInReservation, ValidationError } from "@/lib/services/reservation.service";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ code: string }> }
) {
  try {
    const { code } = await context.params;
    const body = await request.json();
    const phone = String(body?.customerPhone ?? "");
    const reservation = await checkInReservation(code, phone);
    return NextResponse.json({ reservation });
  } catch (err) {
    if (err instanceof ValidationError) {
      return NextResponse.json({ error: err.message }, { status: 400 });
    }
    return NextResponse.json({ error: "Không thể check-in bàn" }, { status: 500 });
  }
}

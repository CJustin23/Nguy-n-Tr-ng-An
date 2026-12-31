import { NextRequest, NextResponse } from "next/server";
import { lookupReservation } from "@/lib/services/reservation.service";

export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code") ?? "";
  const phone = request.nextUrl.searchParams.get("phone") ?? "";
  const reservation = await lookupReservation(code, phone);
  if (!reservation) {
    return NextResponse.json(
      { error: "Không tìm thấy lịch đặt bàn khớp mã xác nhận và số điện thoại." },
      { status: 404 }
    );
  }
  return NextResponse.json({ reservation });
}

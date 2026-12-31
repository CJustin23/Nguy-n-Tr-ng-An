import { NextRequest, NextResponse } from "next/server";
import { checkAvailability, ValidationError } from "@/lib/services/reservation.service";

export async function GET(request: NextRequest) {
  try {
    const sp = request.nextUrl.searchParams;
    const date = sp.get("date") ?? "2026-12-20";
    const time = sp.get("time") ?? "19:00";
    const guestCount = Number(sp.get("guestCount") ?? "2");
    const tableCount = Number(sp.get("tableCount") ?? "1");
    const area = sp.get("area") ?? "ALL";
    const branchCode = sp.get("branchCode") ?? "CS1";

    const result = await checkAvailability({ date, time, guestCount, tableCount, area, branchCode });
    return NextResponse.json(result);
  } catch (err) {
    if (err instanceof ValidationError) {
      return NextResponse.json({ error: err.message }, { status: 400 });
    }
    return NextResponse.json({ error: "Không thể kiểm tra bàn trống" }, { status: 500 });
  }
}

import { NextResponse } from "next/server";
import { AuthError, requireSessionRole } from "@/lib/auth";
import { listGroupBookingInquiries } from "@/lib/services/group-inquiry.service";

export async function GET() {
  try {
    await requireSessionRole(["STAFF", "ADMIN"]);
    const inquiries = await listGroupBookingInquiries();
    return NextResponse.json({ inquiries });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    return NextResponse.json(
      { error: "Không thể tải danh sách yêu cầu đàm phán đặt tiệc." },
      { status: 500 }
    );
  }
}

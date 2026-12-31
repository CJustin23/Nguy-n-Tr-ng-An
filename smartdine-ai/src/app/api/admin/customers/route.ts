import { NextResponse } from "next/server";
import { AuthError, requireSessionRole } from "@/lib/auth";
import { MEMBERSHIP_TIERS } from "@/lib/loyalty";
import { listCustomersWithLoyalty } from "@/lib/services/admin.service";

export async function GET() {
  try {
    await requireSessionRole(["ADMIN"]);
    const customers = await listCustomersWithLoyalty();
    return NextResponse.json({ customers, tiers: MEMBERSHIP_TIERS });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    return NextResponse.json(
      { error: "Không thể tải danh sách khách hàng thành viên" },
      { status: 500 }
    );
  }
}

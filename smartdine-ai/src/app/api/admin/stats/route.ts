import { NextRequest, NextResponse } from "next/server";
import { AuthError, requireSessionRole } from "@/lib/auth";
import { getAdminDashboardStats } from "@/lib/services/admin.service";

export async function GET(request: NextRequest) {
  try {
    const session = await requireSessionRole([
      "CHEF",
      "STAFF",
      "RECEPTION",
      "CASHIER",
      "WAREHOUSE",
      "MANAGER",
      "ADMIN",
    ]);
    const branchCode = request?.nextUrl?.searchParams.get("branchCode") ?? undefined;
    const stats = await getAdminDashboardStats(branchCode);
    if (!["ADMIN", "MANAGER"].includes(session.role)) {
      const {
        totalRevenue: _totalRev,
        confirmedRevenue: _confirmedRev,
        pendingRevenue: _pendingRev,
        branchStats: _branchStats,
        ...opsStats
      } = stats;
      void _totalRev;
      void _confirmedRev;
      void _pendingRev;
      void _branchStats;
      return NextResponse.json({ stats: opsStats });
    }
    return NextResponse.json({ stats });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    return NextResponse.json({ error: "Không thể tải thống kê" }, { status: 500 });
  }
}

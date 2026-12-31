import { NextRequest, NextResponse } from "next/server";
import { AuthError, requireSessionRole } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { getAdminDashboardStats } from "@/lib/services/admin.service";
import { normalizeBranchCode } from "@/lib/services/branch-ops.service";

export async function GET(request: NextRequest) {
  try {
    await requireSessionRole(["MANAGER", "ADMIN"]);
    const rawBranch = (request.nextUrl.searchParams.get("branchCode") ?? "").trim().toUpperCase();
    const branchCode = rawBranch === "ALL" ? "ALL" : normalizeBranchCode(rawBranch);
    const branchFilter = branchCode === "ALL" ? {} : { branchCode };

    const [stats, pendingCancelItems, pendingPurchases, schedules, recentShifts] = await Promise.all([
      getAdminDashboardStats(branchCode),
      prisma.orderItem.findMany({
        where: {
          cancelApprovalStatus: "PENDING_APPROVAL",
          ...(branchCode !== "ALL" ? { order: { branchCode } } : {}),
        },
        include: {
          order: {
            select: {
              id: true,
              orderCode: true,
              branchCode: true,
              table: { select: { tableCode: true } },
            },
          },
        },
        orderBy: { id: "desc" },
      }),
      prisma.purchaseRequest.findMany({
        where: { ...branchFilter, status: "PENDING" },
        orderBy: { createdAt: "desc" },
      }),
      prisma.shiftSchedule.findMany({
        where: branchFilter,
        orderBy: [{ shiftDate: "desc" }, { id: "desc" }],
        take: 40,
      }),
      prisma.cashierShift.findMany({
        where: branchFilter,
        orderBy: { openedAt: "desc" },
        take: 10,
      }),
    ]);

    return NextResponse.json({
      branchCode,
      stats,
      pendingCancelItems,
      pendingPurchases,
      schedules,
      recentShifts,
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    return NextResponse.json({ error: "Không thể tải bảng điều hành chi nhánh." }, { status: 500 });
  }
}

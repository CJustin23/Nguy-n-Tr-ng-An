import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { AuthError, requireSessionRole } from "@/lib/auth";
import { createKitchenReport, listKitchenReports } from "@/lib/services/kitchen-report.service";

const createReportSchema = z.object({
  reportType: z.enum(["OUT_OF_INGREDIENT", "SPOILED_DISH", "EQUIPMENT", "OTHER"]),
  ingredientName: z.string().max(160).optional(),
  dishName: z.string().max(160).optional(),
  quantity: z.number().int().min(0).max(500).optional(),
  unit: z.string().max(40).optional(),
  note: z.string().max(600).optional(),
  affectedMenuIds: z.array(z.number().int().positive()).max(30).optional(),
  autoDisableDishes: z.boolean().optional(),
});

export async function GET(request: NextRequest) {
  try {
    await requireSessionRole(["CHEF", "STAFF", "ADMIN"]);
    const rawStatus = (request.nextUrl.searchParams.get("status") ?? "ALL").toUpperCase();
    const statusFilter =
      rawStatus === "OPEN" || rawStatus === "RESOLVED" ? rawStatus : "ALL";
    const reports = await listKitchenReports(statusFilter);
    const openCount = reports.filter((r) => r.status === "OPEN").length;
    return NextResponse.json({ reports, openCount });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    return NextResponse.json({ error: "Không thể tải danh sách báo bếp." }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await requireSessionRole(["CHEF", "STAFF", "ADMIN"]);
    const body = await request.json();
    const parsed = createReportSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Dữ liệu phiếu báo bếp chưa hợp lệ.", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const report = await createKitchenReport({
      ...parsed.data,
      reporterId: session.userId,
      reporterName: session.fullName,
      reporterRole: session.role,
    });
    return NextResponse.json({ report }, { status: 201 });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Không thể gửi báo cáo bếp." },
      { status: 400 }
    );
  }
}

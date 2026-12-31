import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { AuthError, requireSessionRole } from "@/lib/auth";
import { updateKitchenReportStatus } from "@/lib/services/kitchen-report.service";

const patchReportSchema = z.object({
  status: z.enum(["OPEN", "RESOLVED"]),
  resolvedNote: z.string().max(400).optional(),
  restoreDishes: z.boolean().optional(),
});

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireSessionRole(["CHEF", "STAFF", "ADMIN"]);
    const { id: rawId } = await context.params;
    const id = Number(rawId);
    if (!Number.isInteger(id) || id <= 0) {
      return NextResponse.json({ error: "ID phiếu báo bếp không hợp lệ." }, { status: 400 });
    }

    const body = await request.json();
    const parsed = patchReportSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Dữ liệu cập nhật chưa hợp lệ." }, { status: 400 });
    }

    let stampedNote = parsed.data.resolvedNote?.trim();
    if (parsed.data.status === "RESOLVED") {
      const now = new Date();
      const hh = String(now.getHours()).padStart(2, "0");
      const mm = String(now.getMinutes()).padStart(2, "0");
      const stamp = `[${session.fullName} · ${hh}:${mm}]`;
      stampedNote = stampedNote ? `${stamp} ${stampedNote}` : `${stamp} Đã xác nhận xử lý`;
    }

    const report = await updateKitchenReportStatus(id, {
      ...parsed.data,
      resolvedNote: stampedNote,
    });
    return NextResponse.json({ report });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Không thể cập nhật phiếu báo bếp." },
      { status: 400 }
    );
  }
}

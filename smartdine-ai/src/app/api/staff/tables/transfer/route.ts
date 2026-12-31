import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { AuthError, requireSessionRole } from "@/lib/auth";
import { staffTransferOrMergeTable } from "@/lib/services/branch-ops.service";

const transferSchema = z.object({
  fromTableId: z.number().int().positive(),
  toTableId: z.number().int().positive(),
});

export async function POST(request: NextRequest) {
  try {
    await requireSessionRole(["STAFF", "ADMIN"]);
    const body = await request.json();
    const parsed = transferSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Dữ liệu chuyển/gộp bàn không hợp lệ." }, { status: 400 });
    }
    const result = await staffTransferOrMergeTable(parsed.data);
    return NextResponse.json(result);
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Không thể chuyển/gộp bàn." },
      { status: 400 }
    );
  }
}

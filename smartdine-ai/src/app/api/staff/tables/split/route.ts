import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { AuthError, requireSessionRole } from "@/lib/auth";
import { staffSplitTableItems } from "@/lib/services/item-workflow.service";

const splitSchema = z.object({
  fromTableId: z.number().int().positive(),
  toTableId: z.number().int().positive(),
  itemIds: z.array(z.number().int().positive()).min(1),
});

export async function POST(request: NextRequest) {
  try {
    await requireSessionRole(["STAFF", "CASHIER", "MANAGER", "ADMIN"]);
    const body = await request.json();
    const parsed = splitSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Dữ liệu tách bàn không hợp lệ." }, { status: 400 });
    }
    const result = await staffSplitTableItems(parsed.data);
    return NextResponse.json(result);
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Không thể tách bàn." },
      { status: 400 }
    );
  }
}

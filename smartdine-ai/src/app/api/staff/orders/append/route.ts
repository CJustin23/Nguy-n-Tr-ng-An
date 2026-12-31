import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { AuthError, requireSessionRole } from "@/lib/auth";
import { staffAppendOrOpenTableOrder } from "@/lib/services/branch-ops.service";

const appendOrderSchema = z.object({
  tableId: z.number().int().positive(),
  note: z.string().max(300).optional(),
  allergenNote: z.string().max(200).optional(),
  items: z
    .array(
      z.object({
        menuItemId: z.number().int().positive(),
        quantity: z.number().int().min(1).max(50),
        itemNote: z.string().max(200).optional(),
      })
    )
    .min(1),
});

export async function POST(request: NextRequest) {
  try {
    await requireSessionRole(["STAFF", "ADMIN"]);
    const body = await request.json();
    const parsed = appendOrderSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Dữ liệu gọi món tại bàn chưa hợp lệ.", details: parsed.error.flatten() },
        { status: 400 }
      );
    }
    const result = await staffAppendOrOpenTableOrder(parsed.data);
    return NextResponse.json(result, { status: result.appended ? 200 : 201 });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Không thể gửi món xuống bếp." },
      { status: 400 }
    );
  }
}

import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { AuthError, requireSessionRole } from "@/lib/auth";
import { reviewDishCancelRequest } from "@/lib/services/item-workflow.service";

const reviewSchema = z.object({
  decision: z.enum(["APPROVED", "REJECTED"]),
  note: z.string().max(240).optional(),
});

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ itemId: string }> }
) {
  try {
    const session = await requireSessionRole(["MANAGER", "ADMIN"]);
    const { itemId } = await context.params;
    const parsedId = Number(itemId);
    if (!Number.isInteger(parsedId) || parsedId <= 0) {
      return NextResponse.json({ error: "Mã món không hợp lệ." }, { status: 400 });
    }
    const body = await request.json();
    const parsed = reviewSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Quyết định duyệt không hợp lệ." }, { status: 400 });
    }
    const result = await reviewDishCancelRequest({
      itemId: parsedId,
      decision: parsed.data.decision,
      managerName: session.fullName,
      note: parsed.data.note,
    });
    return NextResponse.json(result);
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Không thể xử lý duyệt hủy món." },
      { status: 400 }
    );
  }
}

import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { AuthError, requireSessionRole } from "@/lib/auth";
import { updateSingleOrderItemStatus } from "@/lib/services/item-workflow.service";

const itemStatusSchema = z.object({
  itemStatus: z.enum(["WAIT_CONFIRM", "QUEUED", "COOKING", "READY", "DELIVERED", "CANCELLED"]),
  cancelReason: z.string().max(240).optional(),
});

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ itemId: string }> }
) {
  try {
    const session = await requireSessionRole(["CHEF", "STAFF", "MANAGER", "ADMIN"]);
    const { itemId } = await context.params;
    const parsedId = Number(itemId);
    if (!Number.isInteger(parsedId) || parsedId <= 0) {
      return NextResponse.json({ error: "Mã món không hợp lệ." }, { status: 400 });
    }
    const body = await request.json();
    const parsed = itemStatusSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Trạng thái món không hợp lệ." }, { status: 400 });
    }

    const result = await updateSingleOrderItemStatus({
      itemId: parsedId,
      nextStatus: parsed.data.itemStatus,
      actorRole: session.role,
      actorName: session.fullName,
      actorBranchCode: (session as { branchCode?: string }).branchCode || "CS1",
      cancelReason: parsed.data.cancelReason,
    });
    return NextResponse.json(result);
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Không thể cập nhật trạng thái món." },
      { status: 400 }
    );
  }
}

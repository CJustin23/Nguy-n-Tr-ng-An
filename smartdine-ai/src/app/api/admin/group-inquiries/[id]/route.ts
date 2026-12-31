import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { AuthError, requireSessionRole } from "@/lib/auth";
import { updateGroupBookingInquiryStatus } from "@/lib/services/group-inquiry.service";

const patchSchema = z.object({
  status: z.enum(["PENDING", "CONTACTED", "CONFIRMED", "DECLINED"]),
  staffNote: z.string().max(400).optional(),
});

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireSessionRole(["STAFF", "ADMIN"]);
    const { id } = await context.params;
    const body = await request.json();
    const parsed = patchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Trạng thái không hợp lệ." }, { status: 400 });
    }
    const inquiry = await updateGroupBookingInquiryStatus(
      id,
      parsed.data.status,
      parsed.data.staffNote
    );
    return NextResponse.json({ inquiry });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Không thể cập nhật yêu cầu." },
      { status: 400 }
    );
  }
}

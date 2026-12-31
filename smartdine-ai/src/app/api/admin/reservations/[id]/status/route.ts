import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { AuthError, requireSessionRole } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { updateReservationStatus } from "@/lib/services/admin.service";

const statusSchema = z.object({
  status: z.enum(["PENDING", "CONFIRMED", "CHECKED_IN", "CANCELLED", "NO_SHOW"]),
  depositAmount: z.coerce.number().int().min(0).max(100000000).optional(),
});

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireSessionRole(["RECEPTION", "MANAGER", "ADMIN"]);
    const { id } = await context.params;
    const body = await request.json();
    const parsed = statusSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Trạng thái đặt bàn không hợp lệ" }, { status: 400 });
    }
    const existing = await prisma.reservation.findUnique({ where: { id: Number(id) } });
    if (!existing) {
      return NextResponse.json({ error: "Không tìm thấy lịch đặt bàn" }, { status: 404 });
    }
    if (["CANCELLED", "NO_SHOW", "COMPLETED"].includes(existing.status)) {
      return NextResponse.json(
        { error: "Lịch đặt bàn đã đóng, không thể thay đổi trạng thái." },
        { status: 400 }
      );
    }
    const reservation = await updateReservationStatus(
      Number(id),
      parsed.data.status,
      parsed.data.depositAmount
    );
    return NextResponse.json({ reservation });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    return NextResponse.json({ error: "Không thể cập nhật đặt bàn" }, { status: 500 });
  }
}

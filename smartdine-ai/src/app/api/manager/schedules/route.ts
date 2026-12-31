import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { AuthError, requireSessionRole } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { normalizeBranchCode } from "@/lib/services/branch-ops.service";

const createScheduleSchema = z.object({
  branchCode: z.string().max(20).default("CS1"),
  staffName: z.string().min(1).max(120),
  staffRole: z.string().min(1).max(40),
  shiftDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  shiftSlot: z.enum(["MORNING", "AFTERNOON", "EVENING"]),
  note: z.string().max(200).optional(),
});

const patchScheduleSchema = z.object({
  id: z.coerce.number().int().positive(),
  status: z.enum(["SCHEDULED", "CHECKED_IN", "COMPLETED", "ABSENT"]),
});

export async function POST(request: NextRequest) {
  try {
    await requireSessionRole(["MANAGER", "ADMIN"]);
    const body = await request.json();
    const parsed = createScheduleSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Dữ liệu xếp ca chưa hợp lệ." }, { status: 400 });
    }
    const schedule = await prisma.shiftSchedule.create({
      data: {
        branchCode: normalizeBranchCode(parsed.data.branchCode),
        staffName: parsed.data.staffName.trim(),
        staffRole: parsed.data.staffRole.trim(),
        shiftDate: parsed.data.shiftDate,
        shiftSlot: parsed.data.shiftSlot,
        note: (parsed.data.note ?? "").trim(),
      },
    });
    return NextResponse.json({ schedule }, { status: 201 });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    return NextResponse.json({ error: "Không thể xếp ca làm việc." }, { status: 400 });
  }
}

export async function PATCH(request: NextRequest) {
  try {
    await requireSessionRole(["MANAGER", "ADMIN"]);
    const body = await request.json();
    const parsed = patchScheduleSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Trạng thái chấm công không hợp lệ." }, { status: 400 });
    }
    const now = new Date();
    const schedule = await prisma.shiftSchedule.update({
      where: { id: parsed.data.id },
      data: {
        status: parsed.data.status,
        ...(parsed.data.status === "CHECKED_IN" ? { checkInAt: now } : {}),
        ...(parsed.data.status === "COMPLETED" ? { checkOutAt: now } : {}),
      },
    });
    return NextResponse.json({ schedule });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    return NextResponse.json({ error: "Không thể cập nhật chấm công." }, { status: 400 });
  }
}

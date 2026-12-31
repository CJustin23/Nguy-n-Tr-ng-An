import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { AuthError, requireSessionRole } from "@/lib/auth";
import { prisma } from "@/lib/db";

const patchSchema = z.object({
  status: z.enum(["WAITING", "SEATED", "CANCELLED"]),
  tableId: z.number().int().positive().optional(),
});

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireSessionRole(["RECEPTION", "STAFF", "MANAGER", "ADMIN"]);
    const { id } = await context.params;
    const entryId = Number(id);
    const body = await request.json();
    const parsed = patchSchema.safeParse(body);
    if (!parsed.success || !Number.isInteger(entryId) || entryId <= 0) {
      return NextResponse.json({ error: "Dữ liệu không hợp lệ." }, { status: 400 });
    }

    const updated = await prisma.$transaction(async (tx) => {
      let assignedTable = "";
      if (parsed.data.status === "SEATED" && parsed.data.tableId) {
        const tb = await tx.diningTable.update({
          where: { id: parsed.data.tableId },
          data: { status: "OCCUPIED" },
        });
        assignedTable = tb.tableCode;
      }
      return tx.waitlistEntry.update({
        where: { id: entryId },
        data: {
          status: parsed.data.status,
          ...(assignedTable ? { assignedTable } : {}),
        },
      });
    });

    return NextResponse.json({ entry: updated });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    return NextResponse.json({ error: "Không thể cập nhật hàng chờ." }, { status: 400 });
  }
}

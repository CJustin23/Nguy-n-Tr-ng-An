import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { AuthError, requireSessionRole } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { updateTableStatus } from "@/lib/services/admin.service";

const tableStatusSchema = z.object({
  status: z.enum(["AVAILABLE", "OCCUPIED", "CLEANING", "INACTIVE"]),
});

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireSessionRole(["RECEPTION", "STAFF", "CASHIER", "MANAGER", "ADMIN"]);
    const { id } = await context.params;
    const tableId = Number(id);
    if (!Number.isInteger(tableId) || tableId <= 0) {
      return NextResponse.json({ error: "Mã bàn không hợp lệ." }, { status: 400 });
    }
    const body = await request.json();
    const parsed = tableStatusSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Trạng thái bàn không hợp lệ." }, { status: 400 });
    }
    const table = await updateTableStatus(tableId, parsed.data.status);
    if (parsed.data.status === "AVAILABLE") {
      const openOrders = await prisma.order.count({
        where: { tableId, status: { in: ["PENDING", "PREPARING", "SERVED"] } },
      });
      if (openOrders === 0) {
        await prisma.reservation.updateMany({
          where: { tableId, status: "CHECKED_IN" },
          data: { status: "COMPLETED" },
        });
      }
    }
    return NextResponse.json({ table });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    return NextResponse.json({ error: "Không thể cập nhật trạng thái bàn" }, { status: 500 });
  }
}

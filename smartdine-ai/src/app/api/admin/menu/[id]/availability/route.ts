import { NextRequest, NextResponse } from "next/server";
import { AuthError, requireSessionRole } from "@/lib/auth";
import { toggleDishAvailability } from "@/lib/services/admin.service";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireSessionRole(["CHEF", "STAFF", "WAREHOUSE", "MANAGER", "ADMIN"]);
    const { id } = await context.params;
    const body = await request.json();
    const item = await toggleDishAvailability(Number(id), Boolean(body?.isAvailable));
    return NextResponse.json({ item });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    return NextResponse.json({ error: "Không thể đổi trạng thái món" }, { status: 500 });
  }
}

import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { AuthError, requireSessionRole } from "@/lib/auth";
import {
  deleteInternalAccount,
  deleteStaffMember,
  updateInternalAccount,
} from "@/lib/services/staff.service";

const patchAccountSchema = z.object({
  fullName: z.string().min(2).max(120).optional(),
  phone: z.string().min(9).max(20).optional(),
  role: z.enum(["ADMIN", "MANAGER", "RECEPTION", "STAFF", "CHEF", "CASHIER", "WAREHOUSE"]).optional(),
  newPassword: z.string().max(100).optional(),
  unlock: z.boolean().optional(),
});

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireSessionRole(["ADMIN"]);
    const { id } = await context.params;
    const userId = Number(id);
    if (!Number.isInteger(userId) || userId <= 0) {
      return NextResponse.json({ error: "Mã tài khoản không hợp lệ." }, { status: 400 });
    }
    const body = await request.json();
    const parsed = patchAccountSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Thông tin cập nhật không hợp lệ." }, { status: 400 });
    }
    const account = await updateInternalAccount(userId, session.userId, parsed.data);
    return NextResponse.json({ account });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Không thể cập nhật tài khoản" },
      { status: 400 }
    );
  }
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireSessionRole(["ADMIN"]);
    const { id } = await context.params;
    const numericId = Number(id);
    if (!Number.isInteger(numericId) || numericId <= 0) {
      return NextResponse.json({ error: "Mã không hợp lệ." }, { status: 400 });
    }
    const kind = request.nextUrl.searchParams.get("kind") || "CHEF_STAFF";
    if (kind === "ACCOUNT") {
      await deleteInternalAccount(numericId, session.userId);
    } else {
      await deleteStaffMember(numericId);
    }
    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Không thể xóa" },
      { status: 400 }
    );
  }
}

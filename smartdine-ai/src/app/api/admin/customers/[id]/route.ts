import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { AuthError, requireSessionRole } from "@/lib/auth";
import { updateCustomerByAdmin } from "@/lib/services/admin.service";

const patchCustomerSchema = z.object({
  fullName: z.string().min(2).max(120).optional(),
  phone: z.string().min(8).max(20).optional(),
  flavorPreferences: z.array(z.string().max(60)).max(20).optional(),
  allergenCodes: z.array(z.string().max(40)).max(20).optional(),
  loyaltyBonusPoints: z.number().int().min(0).max(500000).optional(),
  bonusDelta: z.number().int().min(-100000).max(100000).optional(),
  isLocked: z.boolean().optional(),
});

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireSessionRole(["ADMIN"]);
    const { id: rawId } = await context.params;
    const id = Number(rawId);
    if (!Number.isInteger(id) || id <= 0) {
      return NextResponse.json({ error: "ID khách hàng không hợp lệ." }, { status: 400 });
    }

    const body = await request.json();
    const parsed = patchCustomerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Dữ liệu cập nhật khách hàng chưa hợp lệ.", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const customer = await updateCustomerByAdmin(id, parsed.data);
    return NextResponse.json({ customer });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Không thể cập nhật người dùng App." },
      { status: 400 }
    );
  }
}

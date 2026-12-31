import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { AuthError, requireSessionRole } from "@/lib/auth";
import {
  closeCashierShift,
  getCashierShiftState,
  openCashierShift,
} from "@/lib/services/cashier.service";

const shiftActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("OPEN"),
    branchCode: z.string().max(20).default("CS1"),
    openingCash: z.coerce.number().int().min(0).max(500000000),
  }),
  z.object({
    action: z.literal("CLOSE"),
    shiftId: z.coerce.number().int().positive(),
    actualCash: z.coerce.number().int().min(0).max(500000000),
    closeNote: z.string().max(300).optional(),
  }),
]);

export async function GET(request: NextRequest) {
  try {
    await requireSessionRole(["CASHIER", "MANAGER", "ADMIN"]);
    const branchCode = request.nextUrl.searchParams.get("branchCode") ?? "CS1";
    const state = await getCashierShiftState(branchCode);
    return NextResponse.json(state);
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    return NextResponse.json({ error: "Không thể tải trạng thái ca Thu ngân." }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await requireSessionRole(["CASHIER", "MANAGER", "ADMIN"]);
    const body = await request.json();
    const parsed = shiftActionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Dữ liệu mở/đóng ca chưa hợp lệ." }, { status: 400 });
    }

    if (parsed.data.action === "OPEN") {
      const shift = await openCashierShift({
        branchCode: parsed.data.branchCode,
        cashierName: session.fullName,
        openingCash: parsed.data.openingCash,
      });
      return NextResponse.json({ shift }, { status: 201 });
    }

    const shift = await closeCashierShift({
      shiftId: parsed.data.shiftId,
      actualCash: parsed.data.actualCash,
      closeNote: parsed.data.closeNote,
    });
    return NextResponse.json({ shift });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Thao tác ca Thu ngân thất bại." },
      { status: 400 }
    );
  }
}

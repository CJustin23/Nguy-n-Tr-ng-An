import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { AuthError, requireSessionRole } from "@/lib/auth";
import {
  listBranchInventory,
  recordInventoryAdjustment,
  transferInventoryBetweenBranches,
} from "@/lib/services/inventory.service";

const adjustSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("ADJUST"),
    branchCode: z.string().max(20).default("CS1"),
    ingredientId: z.coerce.number().int().positive(),
    type: z.enum(["IMPORT", "WASTE", "AUDIT"]),
    qty: z.coerce.number().min(0).max(10000),
    expiryDate: z.string().max(20).optional(),
    note: z.string().max(240).optional(),
  }),
  z.object({
    action: z.literal("TRANSFER"),
    fromBranchCode: z.string().max(20),
    toBranchCode: z.string().max(20),
    ingredientName: z.string().min(1).max(120),
    qty: z.coerce.number().positive().max(10000),
    note: z.string().max(240).optional(),
  }),
]);

export async function GET(request: NextRequest) {
  try {
    await requireSessionRole(["WAREHOUSE", "CHEF", "MANAGER", "ADMIN"]);
    const branchCode = request.nextUrl.searchParams.get("branchCode") ?? "CS1";
    const data = await listBranchInventory(branchCode);
    return NextResponse.json(data);
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    return NextResponse.json({ error: "Không thể tải dữ liệu kho." }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await requireSessionRole(["WAREHOUSE", "MANAGER", "ADMIN"]);
    const body = await request.json();
    const parsed = adjustSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Dữ liệu xuất/nhập kho không hợp lệ." }, { status: 400 });
    }
    if (parsed.data.action === "TRANSFER") {
      const res = await transferInventoryBetweenBranches({
        ...parsed.data,
        actorName: session.fullName,
      });
      return NextResponse.json(res);
    }
    const res = await recordInventoryAdjustment({
      ...parsed.data,
      actorName: session.fullName,
    });
    return NextResponse.json(res);
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Thao tác kho thất bại." },
      { status: 400 }
    );
  }
}

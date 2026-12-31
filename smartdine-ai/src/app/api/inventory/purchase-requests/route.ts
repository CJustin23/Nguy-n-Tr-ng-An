import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { AuthError, requireSessionRole } from "@/lib/auth";
import {
  createPurchaseRequest,
  reviewPurchaseRequest,
} from "@/lib/services/inventory.service";

const createSchema = z.object({
  branchCode: z.string().max(20).default("CS1"),
  ingredientName: z.string().min(1).max(120),
  requestedQty: z.coerce.number().positive().max(10000),
  unit: z.string().max(30).default("kg"),
  estimatedCost: z.coerce.number().int().min(0).max(500000000).optional(),
  reason: z.string().max(300).optional(),
});

const reviewSchema = z.object({
  id: z.coerce.number().int().positive(),
  status: z.enum(["APPROVED", "REJECTED"]),
  reviewNote: z.string().max(300).optional(),
});

export async function POST(request: NextRequest) {
  try {
    const session = await requireSessionRole(["WAREHOUSE", "CHEF", "MANAGER", "ADMIN"]);
    const body = await request.json();
    const parsed = createSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Dữ liệu đề nghị mua hàng chưa hợp lệ." }, { status: 400 });
    }
    const reqRow = await createPurchaseRequest({
      ...parsed.data,
      requestedBy: session.fullName,
    });
    return NextResponse.json({ request: reqRow }, { status: 201 });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    return NextResponse.json({ error: "Không thể tạo đề nghị mua hàng." }, { status: 400 });
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const session = await requireSessionRole(["MANAGER", "ADMIN"]);
    const body = await request.json();
    const parsed = reviewSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Dữ liệu duyệt mua hàng chưa hợp lệ." }, { status: 400 });
    }
    const updated = await reviewPurchaseRequest(
      parsed.data.id,
      parsed.data.status,
      session.fullName,
      parsed.data.reviewNote
    );
    return NextResponse.json({ request: updated });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    return NextResponse.json({ error: "Không thể duyệt đề nghị mua hàng." }, { status: 400 });
  }
}

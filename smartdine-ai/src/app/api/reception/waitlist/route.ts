import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { AuthError, requireSessionRole } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { normalizeBranchCode } from "@/lib/services/branch-ops.service";

const createWaitlistSchema = z.object({
  branchCode: z.string().max(20).optional(),
  customerName: z.string().min(1).max(120),
  customerPhone: z.string().min(9).max(20),
  guestCount: z.coerce.number().int().min(1).max(50),
  areaPreference: z.enum(["ALL", "INDOOR", "OUTDOOR", "VIP"]).default("ALL"),
  note: z.string().max(300).optional(),
});

export async function GET(request: NextRequest) {
  try {
    await requireSessionRole(["RECEPTION", "STAFF", "MANAGER", "ADMIN"]);
    const branchCode = normalizeBranchCode(request.nextUrl.searchParams.get("branchCode"));
    const entries = await prisma.waitlistEntry.findMany({
      where: { branchCode },
      orderBy: [{ status: "asc" }, { createdAt: "asc" }],
      take: 50,
    });
    return NextResponse.json({ entries, branchCode });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    return NextResponse.json({ error: "Không thể tải hàng chờ." }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    await requireSessionRole(["RECEPTION", "STAFF", "MANAGER", "ADMIN"]);
    const body = await request.json();
    const parsed = createWaitlistSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Thông tin khách hàng chờ chưa hợp lệ." }, { status: 400 });
    }
    const entry = await prisma.waitlistEntry.create({
      data: {
        branchCode: normalizeBranchCode(parsed.data.branchCode),
        customerName: parsed.data.customerName.trim(),
        customerPhone: parsed.data.customerPhone.trim(),
        guestCount: parsed.data.guestCount,
        areaPreference: parsed.data.areaPreference,
        note: (parsed.data.note ?? "").trim(),
        status: "WAITING",
      },
    });
    return NextResponse.json({ entry }, { status: 201 });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    return NextResponse.json({ error: "Không thể thêm khách vào hàng chờ." }, { status: 500 });
  }
}

import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { AuthError, requireSessionRole } from "@/lib/auth";
import {
  ConflictError,
  createMultiTableReservation,
  listReservations,
  NegotiationRequiredError,
  ValidationError,
} from "@/lib/services/reservation.service";
import { getDefaultDemoCustomerProfile } from "@/lib/services/profile.service";

const createSchema = z
  .object({
    tableId: z.number().int().positive().optional(),
    tableIds: z.array(z.number().int().positive()).min(1).max(20).optional(),
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    time: z.string().regex(/^\d{2}:\d{2}$/),
    guestCount: z.number().int().min(1).max(300),
    customerName: z.string().min(1).max(120),
    customerPhone: z.string().min(9).max(15),
    note: z.string().max(300).optional(),
    userId: z.number().int().positive().optional(),
  })
  .refine((d) => Boolean(d.tableId) || (Array.isArray(d.tableIds) && d.tableIds.length > 0), {
    message: "Vui lòng chọn ít nhất 1 bàn trống.",
  });

export async function GET(request: NextRequest) {
  try {
    const session = await requireSessionRole(["RECEPTION", "STAFF", "MANAGER", "ADMIN"]);
    const date = request.nextUrl.searchParams.get("date") ?? undefined;
    const requestedBranch = request.nextUrl.searchParams.get("branchCode") ?? undefined;
    const sessionBranch = (session as { branchCode?: string }).branchCode;
    if (session.role !== "ADMIN" && !sessionBranch) {
      return NextResponse.json({ error: "Tài khoản chưa được gán cơ sở." }, { status: 403 });
    }
    const branchCode = session.role === "ADMIN" ? requestedBranch : sessionBranch;
    const reservations = await listReservations(date, branchCode);
    return NextResponse.json({ reservations });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    return NextResponse.json({ error: "Không thể tải danh sách đặt bàn" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = createSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Thông tin đặt bàn chưa hợp lệ", details: parsed.error.flatten() },
        { status: 400 }
      );
    }
    let resolvedUserId = parsed.data.userId;
    if (!resolvedUserId) {
      const demoProfile = await getDefaultDemoCustomerProfile();
      resolvedUserId = demoProfile?.id;
    }
    const reservations = await createMultiTableReservation({
      ...parsed.data,
      userId: resolvedUserId,
    });
    return NextResponse.json(
      { reservation: reservations[0], reservations },
      { status: 201 }
    );
  } catch (err) {
    if (err instanceof NegotiationRequiredError) {
      return NextResponse.json(
        {
          error: err.message,
          code: err.code,
          requiresStoreNegotiation: true,
          maxOnlineTables: err.policy.maxOnlineTables,
          maxOnlineGuests: err.policy.maxOnlineGuests,
          requestedTables: err.requestedTables,
          requestedGuests: err.requestedGuests,
          hotline: err.policy.hotline,
          supportPhone: err.policy.supportPhone,
          email: err.policy.email,
        },
        { status: err.statusCode }
      );
    }
    if (err instanceof ConflictError) {
      return NextResponse.json({ error: err.message }, { status: 409 });
    }
    if (err instanceof ValidationError) {
      return NextResponse.json({ error: err.message }, { status: 400 });
    }
    return NextResponse.json({ error: "Không thể tạo lịch đặt bàn" }, { status: 500 });
  }
}

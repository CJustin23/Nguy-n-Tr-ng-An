import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { AuthError, getCurrentSession, requireSessionRole } from "@/lib/auth";
import { createOrder, listOrders } from "@/lib/services/order.service";
import {
  ConflictError,
  NegotiationRequiredError,
  ValidationError,
} from "@/lib/services/reservation.service";

const createOrderSchema = z.object({
  branchCode: z.string().max(20).optional(),
  tableCode: z.string().max(24).optional(),
  bookingCode: z.string().max(40).optional(),
  userId: z.number().int().positive().optional(),
  source: z.enum(["MANUAL", "AI_ORDER", "STAFF_POS"]).optional(),
  requireStaffConfirm: z.boolean().optional(),
  allergenNote: z.string().max(200).optional(),
  note: z.string().max(300).optional(),
  promoCode: z.string().max(40).optional(),
  reservation: z
    .object({
      tableId: z.number().int().positive().optional(),
      tableIds: z.array(z.number().int().positive()).min(1).max(20).optional(),
      date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      time: z.string().regex(/^\d{2}:\d{2}$/),
      guestCount: z.number().int().min(1).max(300),
      customerName: z.string().min(1).max(120),
      customerPhone: z.string().min(9).max(20),
      note: z.string().max(300).optional(),
    })
    .refine((d) => Boolean(d.tableId) || (Array.isArray(d.tableIds) && d.tableIds.length > 0), {
      message: "Vui lòng chọn ít nhất 1 bàn trống.",
    })
    .optional(),
  items: z
    .array(
      z.object({
        menuItemId: z.number().int().positive(),
        quantity: z.number().int().min(1).max(50),
        itemNote: z.string().max(200).optional(),
      })
    )
    .min(1),
});

export async function GET(request: NextRequest) {
  try {
    const session = await requireSessionRole([
      "CHEF",
      "STAFF",
      "CASHIER",
      "RECEPTION",
      "MANAGER",
      "ADMIN",
    ]);
    const status = request.nextUrl.searchParams.get("status") ?? undefined;
    const requestedBranch = request.nextUrl.searchParams.get("branchCode") ?? undefined;
    const sessionBranch = (session as { branchCode?: string }).branchCode;
    if (session.role !== "ADMIN" && !sessionBranch) {
      return NextResponse.json({ error: "Tài khoản chưa được gán cơ sở." }, { status: 403 });
    }
    const branchCode = session.role === "ADMIN" ? requestedBranch : sessionBranch;
    const orders = await listOrders(status, branchCode);

    // CHEF kitchen screen must never receive revenue/pricing figures even via raw API inspection
    if (session.role === "CHEF") {
      const sanitized = orders.map((order) => ({
        ...order,
        totalAmount: 0,
        items: order.items.map((it) => ({
          ...it,
          unitPriceSnapshot: 0,
        })),
      }));
      return NextResponse.json({ orders: sanitized });
    }

    return NextResponse.json({ orders });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    return NextResponse.json({ error: "Không thể tải danh sách đơn hàng" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = createOrderSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Dữ liệu đơn hàng không hợp lệ", details: parsed.error.flatten() },
        { status: 400 }
      );
    }
    const session = await getCurrentSession();
    const isStaffPos = Boolean(
      session && ["STAFF", "MANAGER", "ADMIN"].includes(session.role)
    );
    const resolvedSource = isStaffPos
      ? parsed.data.source ?? "STAFF_POS"
      : parsed.data.source === "AI_ORDER"
        ? "AI_ORDER"
        : "MANUAL";
    const resolvedUserId = session?.role === "CUSTOMER" ? session.userId : undefined;
    const order = await createOrder({
      ...parsed.data,
      source: resolvedSource,
      requireStaffConfirm: !isStaffPos,
      userId: resolvedUserId,
    });
    return NextResponse.json({ order, reservation: order.reservation }, { status: 201 });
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
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Không thể tạo đơn gọi món" },
      { status: 400 }
    );
  }
}

import crypto from "crypto";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import {
  buildStoreNegotiationMessage,
  DEFAULT_RESERVATION_POLICY,
  sanitizeReservationPolicy,
  type EffectiveReservationPolicy,
  type ReservationPolicyConfig,
} from "@/lib/reservation-policy";
import { DEFAULT_SITE_PROFILE, type SiteProfileConfig } from "@/lib/web-pr-data";

export const HOLD_DURATION_MINUTES = 120;
export const CANCEL_DEADLINE_MINUTES = 60;

export class ConflictError extends Error {
  statusCode = 409;
  constructor(message: string) {
    super(message);
    this.name = "ConflictError";
  }
}

export class ValidationError extends Error {
  statusCode = 400;
  constructor(message: string) {
    super(message);
    this.name = "ValidationError";
  }
}

export class NegotiationRequiredError extends ValidationError {
  statusCode = 422;
  code = "STORE_NEGOTIATION_REQUIRED";
  policy: EffectiveReservationPolicy;
  requestedTables: number;
  requestedGuests: number;
  existingTablesInSlot: number;

  constructor(params: {
    policy: EffectiveReservationPolicy;
    requestedTables: number;
    requestedGuests: number;
    existingTablesInSlot?: number;
  }) {
    super(buildStoreNegotiationMessage(params));
    this.name = "NegotiationRequiredError";
    this.policy = params.policy;
    this.requestedTables = params.requestedTables;
    this.requestedGuests = params.requestedGuests;
    this.existingTablesInSlot = params.existingTablesInSlot ?? 0;
  }
}

async function readEffectiveReservationPolicy(
  db: Prisma.TransactionClient | typeof prisma = prisma
): Promise<EffectiveReservationPolicy> {
  const rows = await db.siteSetting.findMany({
    where: { key: { in: ["reservation_policy", "site_profile"] } },
  });
  const map = new Map(rows.map((r) => [r.key, r.value]));

  let parsedPolicy: Partial<ReservationPolicyConfig> = DEFAULT_RESERVATION_POLICY;
  try {
    const raw = map.get("reservation_policy");
    if (raw) parsedPolicy = JSON.parse(raw) as Partial<ReservationPolicyConfig>;
  } catch {
    // fallback to default
  }

  let parsedProfile: Partial<SiteProfileConfig> = {};
  try {
    const raw = map.get("site_profile");
    if (raw) parsedProfile = JSON.parse(raw) as Partial<SiteProfileConfig>;
  } catch {
    // fallback to default
  }

  const sanitized = sanitizeReservationPolicy(parsedPolicy);
  return {
    ...sanitized,
    hotline: parsedProfile.hotline || DEFAULT_SITE_PROFILE.hotline,
    supportPhone: parsedProfile.supportPhone || DEFAULT_SITE_PROFILE.supportPhone,
    email: parsedProfile.email || DEFAULT_SITE_PROFILE.email,
  };
}

export async function getEffectiveReservationPolicy(): Promise<EffectiveReservationPolicy> {
  return readEffectiveReservationPolicy(prisma);
}

export interface CreateReservationInput {
  tableId?: number;
  tableIds?: number[];
  date: string; // YYYY-MM-DD
  time: string; // HH:mm
  guestCount: number;
  customerName: string;
  customerPhone: string;
  note?: string;
  userId?: number;
}

export function parseLocalDateTime(date: string, time: string): Date {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(time)) {
    throw new ValidationError("Định dạng ngày (YYYY-MM-DD) hoặc giờ (HH:mm) không hợp lệ.");
  }
  const dt = new Date(`${date}T${time}:00+07:00`);
  if (Number.isNaN(dt.getTime())) {
    throw new ValidationError("Thời gian đặt bàn không hợp lệ.");
  }
  const [hh, mm] = time.split(":").map(Number);
  if (hh < 9 || hh > 22 || (hh === 22 && mm > 0)) {
    throw new ValidationError("Nhà hàng nhận đặt bàn trong khung giờ 09:00 – 22:00.");
  }
  return dt;
}

function normalizePhone(phone: string): string {
  return phone.replace(/[\s.-]/g, "").trim();
}

function generateBookingCode(date: string): string {
  const compact = date.replace(/-/g, "");
  const rand = crypto.randomBytes(4).toString("hex").toUpperCase();
  return `RES-${compact}-${rand}`;
}

export async function checkAvailability(params: {
  date: string;
  time: string;
  guestCount: number;
  tableCount?: number;
  area?: string;
  branchCode?: string;
}) {
  const startTime = parseLocalDateTime(params.date, params.time);
  const endTime = new Date(startTime.getTime() + HOLD_DURATION_MINUTES * 60 * 1000);
  const policy = await readEffectiveReservationPolicy(prisma);
  const requestedTables = Math.max(1, Math.round(Number(params.tableCount ?? 1)));
  const cleanBranch = (params.branchCode ?? "").trim().toUpperCase() || "CS1";
  const requiresStoreNegotiation =
    requestedTables > policy.maxOnlineTables || params.guestCount > policy.maxOnlineGuests;

  if (requiresStoreNegotiation) {
    return {
      date: params.date,
      time: params.time,
      holdMinutes: HOLD_DURATION_MINUTES,
      policy,
      requiresStoreNegotiation: true,
      negotiationReason: buildStoreNegotiationMessage({
        policy,
        requestedTables,
        requestedGuests: params.guestCount,
      }),
      availableTables: [],
      allTables: [],
      suggestedSlots: [],
    };
  }

  // When booking 1 table, the single table must fit all guests.
  // When splitting across 2..maxOnlineTables tables, show all active tables in area so customer can combine seats.
  const tables = await prisma.diningTable.findMany({
    where: {
      branchCode: cleanBranch,
      status: { not: "INACTIVE" },
      ...(requestedTables === 1 ? { capacity: { gte: params.guestCount } } : {}),
      ...(params.area && params.area !== "ALL" ? { area: params.area } : {}),
    },
    orderBy: [{ capacity: "asc" }, { tableCode: "asc" }],
  });

  const conflicts = await prisma.reservation.findMany({
    where: {
      status: { in: ["PENDING", "CONFIRMED", "CHECKED_IN"] },
      startTime: { lt: endTime },
      endTime: { gt: startTime },
    },
    select: { tableId: true },
  });

  const busyTableIds = new Set(conflicts.map((c) => c.tableId));
  const availableTables = tables.filter((t) => !busyTableIds.has(t.id));

  // Suggest adjacent ±30 min slots if requested slot has fewer free tables than needed
  const suggestedSlots: string[] = [];
  if (availableTables.length < requestedTables) {
    const [hh, mm] = params.time.split(":").map(Number);
    const totalMin = hh * 60 + mm;
    for (const delta of [-30, 30, 60]) {
      const m = totalMin + delta;
      if (m >= 9 * 60 && m <= 21 * 60) {
        const sh = String(Math.floor(m / 60)).padStart(2, "0");
        const sm = String(m % 60).padStart(2, "0");
        suggestedSlots.push(`${sh}:${sm}`);
      }
    }
  }

  return {
    date: params.date,
    time: params.time,
    holdMinutes: HOLD_DURATION_MINUTES,
    policy,
    requiresStoreNegotiation: false,
    negotiationReason: null,
    availableTables,
    allTables: tables.map((t) => ({ ...t, isAvailableForSlot: !busyTableIds.has(t.id) })),
    suggestedSlots,
  };
}

function resolveRequestedTableIds(input: CreateReservationInput): number[] {
  const raw =
    Array.isArray(input.tableIds) && input.tableIds.length > 0
      ? input.tableIds
      : typeof input.tableId === "number"
        ? [input.tableId]
        : [];
  return [...new Set(raw.filter((id) => Number.isInteger(id) && id > 0))];
}

export async function createMultiTableReservationsInTx(
  tx: Prisma.TransactionClient,
  input: CreateReservationInput
) {
  const cleanPhone = normalizePhone(input.customerPhone);
  if (!/^0\d{9}$/.test(cleanPhone)) {
    throw new ValidationError("Số điện thoại phải gồm đúng 10 chữ số bắt đầu bằng 0.");
  }
  if (!input.customerName.trim()) {
    throw new ValidationError("Vui lòng nhập họ và tên khách hàng.");
  }

  const policy = await readEffectiveReservationPolicy(tx);
  const requestedTableIds = resolveRequestedTableIds(input);
  if (requestedTableIds.length === 0) {
    throw new ValidationError("Vui lòng chọn ít nhất 1 bàn trống.");
  }
  if (input.guestCount < 1) {
    throw new ValidationError("Số lượng khách phải ít nhất là 1 người.");
  }

  // Hard Policy Guardrail #1: single request exceeds max online tables or guests -> store negotiation required
  if (
    requestedTableIds.length > policy.maxOnlineTables ||
    input.guestCount > policy.maxOnlineGuests
  ) {
    throw new NegotiationRequiredError({
      policy,
      requestedTables: requestedTableIds.length,
      requestedGuests: input.guestCount,
    });
  }

  const startTime = parseLocalDateTime(input.date, input.time);
  const endTime = new Date(startTime.getTime() + HOLD_DURATION_MINUTES * 60 * 1000);

  // Hard Policy Guardrail #2 (Anti-bypass): count concurrent active reservations by same customer in same 120-min slot
  const existingCustomerSlots = await tx.reservation.count({
    where: {
      status: { in: ["PENDING", "CONFIRMED", "CHECKED_IN"] },
      startTime: { lt: endTime },
      endTime: { gt: startTime },
      OR: [
        { customerPhone: cleanPhone },
        ...(input.userId ? [{ userId: input.userId }] : []),
      ],
    },
  });
  if (existingCustomerSlots + requestedTableIds.length > policy.maxOnlineTables) {
    throw new NegotiationRequiredError({
      policy,
      requestedTables: existingCustomerSlots + requestedTableIds.length,
      requestedGuests: input.guestCount,
      existingTablesInSlot: existingCustomerSlots,
    });
  }

  const tables = await tx.diningTable.findMany({
    where: { id: { in: requestedTableIds } },
  });
  const tableMap = new Map(tables.map((t) => [t.id, t]));

  for (const tid of requestedTableIds) {
    const t = tableMap.get(tid);
    if (!t || t.status === "INACTIVE") {
      throw new ValidationError("Bàn được chọn không tồn tại hoặc đang tạm khóa.");
    }
  }

  const orderedTables = requestedTableIds.map((tid) => tableMap.get(tid)!);
  const totalCapacity = orderedTables.reduce((sum, t) => sum + t.capacity, 0);
  if (totalCapacity < input.guestCount) {
    throw new ValidationError(
      orderedTables.length === 1
        ? `Bàn ${orderedTables[0].tableCode} chỉ có sức chứa tối đa ${orderedTables[0].capacity} khách.`
        : `Tổng sức chứa của ${orderedTables.length} bàn đã chọn (${orderedTables.map((t) => t.tableCode).join(", ")}) là ${totalCapacity} khách, chưa đủ cho ${input.guestCount} khách.`
    );
  }

  const overlap = await tx.reservation.findFirst({
    where: {
      tableId: { in: requestedTableIds },
      status: { in: ["PENDING", "CONFIRMED", "CHECKED_IN"] },
      startTime: { lt: endTime },
      endTime: { gt: startTime },
    },
    include: { table: true },
  });

  if (overlap) {
    throw new ConflictError(
      `Bàn ${overlap.table.tableCode} đã có lịch đặt trùng trong khung giữ bàn 120 phút. Vui lòng chọn bàn hoặc khung giờ khác.`
    );
  }

  const groupTag =
    orderedTables.length > 1
      ? `Nhóm ${orderedTables.length} bàn (${orderedTables.map((t) => t.tableCode).join(" + ")})`
      : "";
  const mergedNote = [groupTag, (input.note ?? "").trim()].filter(Boolean).join(" · ");

  // Split guest count proportionally across selected tables for accurate per-table tracking
  let remainingGuests = input.guestCount;
  const created = [];
  for (let i = 0; i < orderedTables.length; i++) {
    const t = orderedTables[i];
    const isLast = i === orderedTables.length - 1;
    const allocGuests = isLast
      ? Math.max(1, remainingGuests)
      : Math.max(1, Math.min(t.capacity, Math.ceil(remainingGuests / (orderedTables.length - i))));
    remainingGuests = Math.max(0, remainingGuests - allocGuests);

    const rec = await tx.reservation.create({
      data: {
        branchCode: t.branchCode || "CS1",
        bookingCode: generateBookingCode(input.date),
        userId: input.userId ?? null,
        tableId: t.id,
        customerName: input.customerName.trim(),
        customerPhone: cleanPhone,
        guestCount: orderedTables.length === 1 ? input.guestCount : allocGuests,
        startTime,
        endTime,
        status: "PENDING",
        note: mergedNote,
      },
      include: { table: true },
    });
    created.push(rec);
  }

  return created;
}

export async function createReservationInTx(
  tx: Prisma.TransactionClient,
  input: CreateReservationInput
) {
  const created = await createMultiTableReservationsInTx(tx, input);
  return created[0];
}

export async function createMultiTableReservation(input: CreateReservationInput) {
  return prisma.$transaction((tx) => createMultiTableReservationsInTx(tx, input));
}

export async function createReservation(input: CreateReservationInput) {
  return prisma.$transaction((tx) => createReservationInTx(tx, input));
}

export async function lookupReservation(bookingCode: string, customerPhone: string) {
  const cleanCode = bookingCode.trim().toUpperCase();
  const cleanPhone = normalizePhone(customerPhone);
  if (!cleanCode || !cleanPhone) return null;

  const rec = await prisma.reservation.findUnique({
    where: { bookingCode: cleanCode },
    include: { table: true },
  });
  if (!rec || normalizePhone(rec.customerPhone) !== cleanPhone) {
    return null;
  }
  return rec;
}

export async function cancelReservation(
  bookingCode: string,
  customerPhone: string,
  now: Date = new Date()
) {
  const rec = await lookupReservation(bookingCode, customerPhone);
  if (!rec) {
    throw new ValidationError("Không tìm thấy lịch đặt bàn khớp mã xác nhận và số điện thoại.");
  }
  if (rec.status === "CANCELLED") {
    throw new ValidationError("Lịch đặt bàn này đã được hủy trước đó.");
  }
  if (rec.status === "CHECKED_IN") {
    throw new ValidationError("Bàn đã Check-in, không thể tự hủy trực tuyến.");
  }
  if (rec.status === "NO_SHOW" || rec.status === "COMPLETED") {
    throw new ValidationError("Lịch đặt bàn này đã kết thúc, không thể hủy.");
  }
  const diffMinutes = (rec.startTime.getTime() - now.getTime()) / (60 * 1000);
  if (diffMinutes < CANCEL_DEADLINE_MINUTES) {
    throw new ValidationError(
      "Chỉ được tự hủy đặt bàn trước giờ đến ít nhất 60 phút. Vui lòng gọi trực tiếp nhà hàng."
    );
  }

  return prisma.$transaction(async (tx) => {
    const linkedOrders = await tx.order.findMany({
      where: {
        reservationId: rec.id,
        status: { not: "CANCELLED" },
      },
      select: { id: true, orderCode: true, status: true },
    });

    const lockedOrder = linkedOrders.find((o) =>
      ["PREPARING", "SERVED", "COMPLETED"].includes(o.status)
    );
    if (lockedOrder) {
      throw new ValidationError(
        `Bàn đã có đơn ${lockedOrder.orderCode} đang chế biến hoặc đã phục vụ/thanh toán, không thể tự hủy trực tuyến. Vui lòng liên hệ nhà hàng.`
      );
    }

    const cancelledLinkedOrderCodes: string[] = [];
    if (linkedOrders.length > 0) {
      await tx.order.updateMany({
        where: { id: { in: linkedOrders.map((o) => o.id) } },
        data: {
          status: "CANCELLED",
          cancelReason: "Khách tự hủy lịch đặt bàn trước 60 phút",
        },
      });
      cancelledLinkedOrderCodes.push(...linkedOrders.map((o) => o.orderCode));
    }

    const updated = await tx.reservation.update({
      where: { id: rec.id },
      data: { status: "CANCELLED" },
      include: { table: true },
    });

    const otherActiveOrders = await tx.order.count({
      where: {
        tableId: rec.tableId,
        status: { in: ["PENDING", "PREPARING", "SERVED"] },
      },
    });
    if (otherActiveOrders === 0) {
      await tx.diningTable.update({
        where: { id: rec.tableId },
        data: { status: "AVAILABLE" },
      });
    }

    return {
      ...updated,
      cancelledLinkedOrderCodes,
    };
  });
}

/**
 * Chick-fil-A "I'm Here" / Haidilao self check-in:
 * Verifies bookingCode + customerPhone (SEC-05), transitions reservation to CHECKED_IN
 * and marks the assigned dining table as OCCUPIED so staff/kitchen start serving immediately.
 */
export async function checkInReservation(bookingCode: string, customerPhone: string) {
  const rec = await lookupReservation(bookingCode, customerPhone);
  if (!rec) {
    throw new ValidationError("Không tìm thấy lịch đặt bàn khớp mã xác nhận và số điện thoại.");
  }
  if (rec.status === "CANCELLED" || rec.status === "NO_SHOW" || rec.status === "COMPLETED") {
    throw new ValidationError("Lịch đặt bàn này đã bị hủy, không thể check-in.");
  }
  if (rec.status === "CHECKED_IN") {
    return rec;
  }

  return prisma.$transaction(async (tx) => {
    const updated = await tx.reservation.update({
      where: { id: rec.id },
      data: { status: "CHECKED_IN" },
      include: { table: true },
    });
    await tx.diningTable.update({
      where: { id: rec.tableId },
      data: { status: "OCCUPIED" },
    });
    return updated;
  });
}

export async function listReservations(date?: string, branchCode?: string) {
  const cleanBranch = (branchCode ?? "").trim().toUpperCase();
  const where: Record<string, unknown> = {};
  if (date && /^\d{4}-\d{2}-\d{2}$/.test(date)) {
    const dayStart = new Date(`${date}T00:00:00+07:00`);
    const dayEnd = new Date(`${date}T23:59:59+07:00`);
    where.startTime = { gte: dayStart, lte: dayEnd };
  }
  if (cleanBranch && cleanBranch !== "ALL") {
    where.branchCode = cleanBranch;
  }
  return prisma.reservation.findMany({
    where,
    include: { table: true, orders: { select: { orderCode: true, status: true } } },
    orderBy: { startTime: "asc" },
  });
}

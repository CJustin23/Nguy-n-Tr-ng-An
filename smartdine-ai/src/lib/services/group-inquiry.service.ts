import crypto from "crypto";
import { prisma } from "@/lib/db";

export type GroupInquiryStatus = "PENDING" | "CONTACTED" | "CONFIRMED" | "DECLINED";

export interface GroupBookingInquiry {
  id: string;
  inquiryCode: string;
  customerName: string;
  customerPhone: string;
  email: string;
  branchCode: string;
  date: string;
  time: string;
  requestedTables: number;
  guestCount: number;
  subject: string;
  note: string;
  source: "WEB" | "MOBILE_APP" | "AI_CHAT";
  status: GroupInquiryStatus;
  staffNote: string;
  createdAt: string;
  updatedAt: string;
}

const SETTING_KEY = "group_booking_inquiries";
const MAX_STORED_INQUIRIES = 150;

function parseInquiries(raw: string | undefined | null): GroupBookingInquiry[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as GroupBookingInquiry[]) : [];
  } catch {
    return [];
  }
}

function generateInquiryCode(dateStr?: string): string {
  const base =
    dateStr && /^\d{4}-\d{2}-\d{2}$/.test(dateStr)
      ? dateStr.replace(/-/g, "")
      : new Date().toISOString().slice(0, 10).replace(/-/g, "");
  const rand = crypto.randomBytes(2).toString("hex").toUpperCase();
  return `GRP-${base}-${rand}`;
}

export async function listGroupBookingInquiries(): Promise<GroupBookingInquiry[]> {
  const row = await prisma.siteSetting.findUnique({ where: { key: SETTING_KEY } });
  const list = parseInquiries(row?.value);
  return list.sort((a, b) => (b.createdAt || "").localeCompare(a.createdAt || ""));
}

export async function createGroupBookingInquiry(input: {
  customerName: string;
  customerPhone: string;
  email?: string;
  branchCode?: string;
  date?: string;
  time?: string;
  requestedTables: number;
  guestCount: number;
  subject?: string;
  note?: string;
  source?: "WEB" | "MOBILE_APP" | "AI_CHAT";
}): Promise<GroupBookingInquiry> {
  const cleanPhone = input.customerPhone.replace(/[\s.-]/g, "").trim();
  if (!/^0\d{8,10}$/.test(cleanPhone)) {
    throw new Error("Số điện thoại không hợp lệ (cần 9–11 chữ số bắt đầu bằng 0).");
  }
  const cleanName = input.customerName.trim();
  if (!cleanName) {
    throw new Error("Vui lòng nhập họ và tên người liên hệ.");
  }

  const nowIso = new Date().toISOString();
  const item: GroupBookingInquiry = {
    id: crypto.randomUUID(),
    inquiryCode: generateInquiryCode(input.date),
    customerName: cleanName,
    customerPhone: cleanPhone,
    email: (input.email ?? "").trim(),
    branchCode: (input.branchCode ?? "CS1").trim().toUpperCase(),
    date: input.date?.trim() || nowIso.slice(0, 10),
    time: input.time?.trim() || "19:00",
    requestedTables: Math.max(1, Math.min(50, Math.round(input.requestedTables))),
    guestCount: Math.max(1, Math.min(300, Math.round(input.guestCount))),
    subject:
      input.subject?.trim() ||
      `Đàm phán đặt ${input.requestedTables} bàn (${input.guestCount} khách)`,
    note: (input.note ?? "").trim(),
    source: input.source ?? "WEB",
    status: "PENDING",
    staffNote: "",
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  await prisma.$transaction(async (tx) => {
    const existingRow = await tx.siteSetting.findUnique({ where: { key: SETTING_KEY } });
    const list = parseInquiries(existingRow?.value);
    const next = [item, ...list].slice(0, MAX_STORED_INQUIRIES);
    await tx.siteSetting.upsert({
      where: { key: SETTING_KEY },
      update: { value: JSON.stringify(next) },
      create: { key: SETTING_KEY, value: JSON.stringify(next) },
    });
  });

  return item;
}

export async function updateGroupBookingInquiryStatus(
  id: string,
  status: GroupInquiryStatus,
  staffNote?: string
): Promise<GroupBookingInquiry> {
  return prisma.$transaction(async (tx) => {
    const existingRow = await tx.siteSetting.findUnique({ where: { key: SETTING_KEY } });
    const list = parseInquiries(existingRow?.value);
    const idx = list.findIndex((x) => x.id === id || x.inquiryCode === id);
    if (idx < 0) {
      throw new Error("Không tìm thấy yêu cầu đàm phán đặt tiệc này.");
    }
    const updated: GroupBookingInquiry = {
      ...list[idx],
      status,
      staffNote: staffNote !== undefined ? staffNote.trim() : list[idx].staffNote,
      updatedAt: new Date().toISOString(),
    };
    list[idx] = updated;
    await tx.siteSetting.upsert({
      where: { key: SETTING_KEY },
      update: { value: JSON.stringify(list) },
      create: { key: SETTING_KEY, value: JSON.stringify(list) },
    });
    return updated;
  });
}

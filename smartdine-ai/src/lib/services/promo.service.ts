import { prisma } from "@/lib/db";
import type { Prisma } from "@prisma/client";
import { ensureInitialCmsData } from "@/lib/services/site-config.service";

export type PromoDiscountType = "PERCENT" | "FIXED";

export interface ValidatedPromoResult {
  promoId: number;
  code: string;
  title: string;
  description: string;
  discountType: string;
  discountValue: number;
  maxDiscountAmount: number | null;
  minOrderAmount: number;
  discountAmount: number;
}

type DbClient = Prisma.TransactionClient | typeof prisma;

export function normalizePromoCode(raw: string): string {
  return raw.trim().toUpperCase().replace(/\s+/g, "_");
}

export async function listPromos(options?: { activeOnly?: boolean }) {
  await ensureInitialCmsData();
  const promos = await prisma.promoCode.findMany({
    where: options?.activeOnly ? { isActive: true } : undefined,
    orderBy: [{ isActive: "desc" }, { id: "asc" }],
  });

  if (!options?.activeOnly) {
    return promos;
  }

  const now = new Date();
  return promos.filter(
    (p) =>
      (!p.expiresAt || p.expiresAt > now) &&
      (p.usageLimit === null || p.usageCount < p.usageLimit)
  );
}

export async function validatePromoInTx(
  db: DbClient,
  params: {
    code: string;
    subtotal: number;
    afterMemberSubtotal?: number;
  }
): Promise<ValidatedPromoResult> {
  const cleanCode = normalizePromoCode(params.code);
  if (!cleanCode) {
    throw new Error("Vui lòng nhập mã giảm giá hợp lệ.");
  }

  const promo = await db.promoCode.findUnique({ where: { code: cleanCode } });
  if (!promo) {
    throw new Error(`Mã giảm giá "${cleanCode}" không tồn tại.`);
  }
  if (!promo.isActive) {
    throw new Error(`Mã giảm giá "${cleanCode}" hiện đang tạm ngưng.`);
  }
  const now = new Date();
  if (promo.expiresAt && promo.expiresAt <= now) {
    throw new Error(`Mã giảm giá "${cleanCode}" đã hết hạn sử dụng.`);
  }
  if (promo.usageLimit !== null && promo.usageCount >= promo.usageLimit) {
    throw new Error(`Mã giảm giá "${cleanCode}" đã đạt giới hạn lượt dùng.`);
  }
  if (params.subtotal < promo.minOrderAmount) {
    throw new Error(
      `Đơn tối thiểu ${promo.minOrderAmount.toLocaleString("vi-VN")}đ để dùng mã "${cleanCode}".`
    );
  }

  const baseAmount = Math.max(0, params.afterMemberSubtotal ?? params.subtotal);
  let discountAmount = 0;

  if (promo.discountType === "PERCENT") {
    discountAmount = Math.round(baseAmount * (promo.discountValue / 100));
    if (promo.maxDiscountAmount !== null && promo.maxDiscountAmount > 0) {
      discountAmount = Math.min(discountAmount, promo.maxDiscountAmount);
    }
  } else {
    discountAmount = Math.min(baseAmount, promo.discountValue);
  }

  discountAmount = Math.max(0, Math.min(baseAmount, discountAmount));

  return {
    promoId: promo.id,
    code: promo.code,
    title: promo.title,
    description: promo.description,
    discountType: promo.discountType,
    discountValue: promo.discountValue,
    maxDiscountAmount: promo.maxDiscountAmount,
    minOrderAmount: promo.minOrderAmount,
    discountAmount,
  };
}

export async function previewPromoCode(params: {
  code: string;
  subtotal: number;
  memberDiscountPercent?: number;
}) {
  const memberDiscountAmount =
    params.memberDiscountPercent && params.memberDiscountPercent > 0
      ? Math.round(params.subtotal * (params.memberDiscountPercent / 100))
      : 0;
  const afterMemberSubtotal = Math.max(0, params.subtotal - memberDiscountAmount);
  return validatePromoInTx(prisma, {
    code: params.code,
    subtotal: params.subtotal,
    afterMemberSubtotal,
  });
}

export async function createOrUpdatePromo(input: {
  id?: number;
  code: string;
  title: string;
  description?: string;
  discountType: PromoDiscountType;
  discountValue: number;
  minOrderAmount?: number;
  maxDiscountAmount?: number | null;
  usageLimit?: number | null;
  isActive?: boolean;
  expiresAt?: string | Date | null;
}) {
  const code = normalizePromoCode(input.code);
  if (!code || code.length < 3) {
    throw new Error("Mã giảm giá cần tối thiểu 3 ký tự.");
  }
  if (input.discountType === "PERCENT" && (input.discountValue < 1 || input.discountValue > 100)) {
    throw new Error("Phần trăm giảm giá phải từ 1% đến 100%.");
  }
  if (input.discountType === "FIXED" && input.discountValue < 1000) {
    throw new Error("Số tiền giảm cố định phải từ 1.000đ trở lên.");
  }

  let parsedExpires: Date | null = null;
  if (input.expiresAt) {
    const dt = new Date(input.expiresAt);
    if (Number.isNaN(dt.getTime())) {
      throw new Error("Ngày hết hạn không hợp lệ.");
    }
    parsedExpires = dt;
  }

  const payload = {
    code,
    title: input.title.trim(),
    description: (input.description ?? "").trim(),
    discountType: input.discountType,
    discountValue: Math.round(input.discountValue),
    minOrderAmount: Math.max(0, Math.round(input.minOrderAmount ?? 0)),
    maxDiscountAmount:
      input.maxDiscountAmount !== undefined && input.maxDiscountAmount !== null && input.maxDiscountAmount > 0
        ? Math.round(input.maxDiscountAmount)
        : null,
    usageLimit:
      input.usageLimit !== undefined && input.usageLimit !== null && input.usageLimit > 0
        ? Math.round(input.usageLimit)
        : null,
    isActive: input.isActive ?? true,
    expiresAt: parsedExpires,
  };

  if (input.id) {
    return prisma.promoCode.update({
      where: { id: input.id },
      data: payload,
    });
  }

  const duplicate = await prisma.promoCode.findUnique({ where: { code } });
  if (duplicate) {
    throw new Error(`Mã giảm giá "${code}" đã tồn tại.`);
  }

  return prisma.promoCode.create({ data: payload });
}

export async function deletePromo(id: number) {
  return prisma.promoCode.delete({ where: { id } });
}

import crypto from "crypto";
import { prisma } from "@/lib/db";
import { settleCashierBill } from "@/lib/services/cashier.service";

const PAYOS_BASE_URL = "https://api-merchant.payos.vn/v2";

export async function computePayosAmountDue(params: {
  orderId: number;
  vatPercent: number;
  serviceFeePercent: number;
  discountAmount: number;
  depositDeducted?: number;
}): Promise<{ amountDue: number; orderStatus: string }> {
  const order = await prisma.order.findUnique({
    where: { id: params.orderId },
    include: { items: true, reservation: true },
  });
  if (!order) {
    throw new Error("Không tìm thấy hóa đơn.");
  }
  const subtotal = order.items
    .filter((i) => i.itemStatus !== "CANCELLED")
    .reduce((s, i) => s + i.unitPriceSnapshot * i.quantity, 0);
  const vatAmount = Math.round((subtotal * params.vatPercent) / 100);
  const serviceFee = Math.round((subtotal * params.serviceFeePercent) / 100);
  const depositDeducted = params.depositDeducted ?? order.reservation?.depositAmount ?? order.depositDeducted ?? 0;
  const finalAmount = Math.max(
    0,
    subtotal + vatAmount + serviceFee - params.discountAmount - depositDeducted
  );
  const amountDue =
    order.billStatus === "PAID" ? Math.max(0, finalAmount - order.paidAmount) : finalAmount;
  return { amountDue, orderStatus: order.status };
}

export async function savePayosPaymentLink(params: {
  orderCode: number;
  orderId: number;
  expectedAmount: number;
  vatPercent: number;
  serviceFeePercent: number;
  discountAmount: number;
  depositDeducted?: number;
}) {
  return prisma.payosPaymentLink.create({
    data: {
      orderCode: BigInt(params.orderCode),
      orderId: params.orderId,
      expectedAmount: params.expectedAmount,
      vatPercent: params.vatPercent,
      serviceFeePercent: params.serviceFeePercent,
      discountAmount: params.discountAmount,
      depositDeducted: params.depositDeducted ?? 0,
      status: "PENDING",
    },
  });
}

export async function processPayosPaidTransaction(params: {
  orderId: number;
  orderCode: number;
  paidAmount: number;
  sourceLabel: string;
}) {
  const link = await prisma.payosPaymentLink.findUnique({
    where: { orderCode: BigInt(params.orderCode) },
  });
  if (link && link.status === "PAID") {
    return { skipped: true as const };
  }

  const order = await prisma.order.findUnique({ where: { id: params.orderId } });
  if (!order || order.status === "COMPLETED" || order.billStatus === "REFUNDED") {
    return { skipped: true as const };
  }

  const expectedAmount = link?.expectedAmount ?? order.totalAmount;
  if (!Number.isFinite(params.paidAmount) || params.paidAmount < expectedAmount) {
    throw new Error(
      `Số tiền thanh toán (${params.paidAmount}) không đủ so với mã QR (${expectedAmount}).`
    );
  }

  const { amountDue: currentAmountDue } = await computePayosAmountDue({
    orderId: params.orderId,
    vatPercent: link?.vatPercent ?? 0,
    serviceFeePercent: link?.serviceFeePercent ?? 0,
    discountAmount: link?.discountAmount ?? 0,
    depositDeducted: link?.depositDeducted ?? 0,
  });
  const isPartial = params.paidAmount < currentAmountDue;

  const result = await settleCashierBill({
    orderId: params.orderId,
    paymentMethod: "QR",
    paymentConfirmed: true,
    paymentRefNote: `${params.sourceLabel} #${params.orderCode}`,
    allowUnservedPayosSettlement: true,
    partialPayosOnly: isPartial,
    paidAmountOverride: params.paidAmount,
    vatPercent: link?.vatPercent ?? 0,
    serviceFeePercent: link?.serviceFeePercent ?? 0,
    manualDiscount: link?.discountAmount ?? 0,
    depositDeducted: link?.depositDeducted ?? 0,
  });

  if (link) {
    await prisma.payosPaymentLink.update({
      where: { id: link.id },
      data: { status: "PAID", paidAt: new Date() },
    });
  }

  return { skipped: false as const, result };
}

function getPayosCredentials() {
  const clientId = process.env.PAYOS_CLIENT_ID?.trim() || "";
  const apiKey = process.env.PAYOS_API_KEY?.trim() || "";
  const checksumKey = process.env.PAYOS_CHECKSUM_KEY?.trim() || "";
  return {
    clientId,
    apiKey,
    checksumKey,
    configured: Boolean(clientId && apiKey && checksumKey),
  };
}

function buildSignature(data: Record<string, string | number>, checksumKey: string): string {
  const sortedKeys = Object.keys(data).sort();
  const query = sortedKeys.map((k) => `${k}=${data[k]}`).join("&");
  return crypto.createHmac("sha256", checksumKey).update(query).digest("hex");
}

export function isPayosConfigured(): boolean {
  return getPayosCredentials().configured;
}

export async function createPayosPaymentLink(params: {
  orderCode: number;
  amount: number;
  description: string;
  returnUrl: string;
  cancelUrl: string;
}) {
  const { clientId, apiKey, checksumKey, configured } = getPayosCredentials();
  if (!configured) {
    throw new Error(
      "Chưa cấu hình payOS (thiếu PAYOS_CLIENT_ID, PAYOS_API_KEY, PAYOS_CHECKSUM_KEY trong .env)."
    );
  }

  // payOS description max 25 chars
  const safeDesc = params.description.slice(0, 25);
  const signature = buildSignature(
    {
      amount: params.amount,
      cancelUrl: params.cancelUrl,
      description: safeDesc,
      orderCode: params.orderCode,
      returnUrl: params.returnUrl,
    },
    checksumKey
  );

  const res = await fetch(`${PAYOS_BASE_URL}/payment-requests`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-client-id": clientId,
      "x-api-key": apiKey,
    },
    body: JSON.stringify({
      orderCode: params.orderCode,
      amount: params.amount,
      description: safeDesc,
      cancelUrl: params.cancelUrl,
      returnUrl: params.returnUrl,
      signature,
    }),
  });

  const json = (await res.json()) as {
    code?: string;
    desc?: string;
    data?: {
      checkoutUrl: string;
      qrCode: string;
      paymentLinkId: string;
      orderCode: number;
      amount: number;
      status: string;
    };
  };

  if (!res.ok || json.code !== "00" || !json.data) {
    throw new Error(json.desc || "Không thể tạo liên kết thanh toán payOS.");
  }

  return json.data;
}

export async function getPayosPaymentStatus(orderCode: number) {
  const { clientId, apiKey, configured } = getPayosCredentials();
  if (!configured) {
    throw new Error("Chưa cấu hình payOS.");
  }

  const res = await fetch(`${PAYOS_BASE_URL}/payment-requests/${orderCode}`, {
    method: "GET",
    headers: {
      "x-client-id": clientId,
      "x-api-key": apiKey,
    },
  });

  const json = (await res.json()) as {
    code?: string;
    desc?: string;
    data?: {
      id: string;
      orderCode: number;
      amount: number;
      amountPaid: number;
      status: "PENDING" | "PROCESSING" | "PAID" | "CANCELLED" | "EXPIRED";
    };
  };

  if (!res.ok || json.code !== "00" || !json.data) {
    throw new Error(json.desc || "Không thể kiểm tra trạng thái payOS.");
  }

  return json.data;
}

export function verifyPayosWebhookSignature(
  data: Record<string, string | number | boolean | null | undefined>,
  signature: string
): boolean {
  const { checksumKey, configured } = getPayosCredentials();
  if (!configured || !signature) return false;
  const normalized: Record<string, string | number> = {};
  for (const [k, v] of Object.entries(data)) {
    normalized[k] = v === null || v === undefined ? "" : String(v);
  }
  const expected = buildSignature(normalized, checksumKey);
  return expected === signature;
}

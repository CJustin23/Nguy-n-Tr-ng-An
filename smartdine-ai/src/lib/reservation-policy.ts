export interface ReservationPolicyConfig {
  /** Maximum tables a customer may self-book online per order / per overlapping 120-min slot */
  maxOnlineTables: number;
  /** Maximum guests allowed for automatic online table booking before store negotiation */
  maxOnlineGuests: number;
  /** Optional custom Vietnamese policy notice shown to customers */
  negotiationNotice: string;
}

export interface EffectiveReservationPolicy extends ReservationPolicyConfig {
  hotline: string;
  supportPhone: string;
  email: string;
}

export const DEFAULT_RESERVATION_POLICY: ReservationPolicyConfig = {
  maxOnlineTables: 3,
  maxOnlineGuests: 12,
  negotiationNotice:
    "Đặt trực tuyến tự động tối đa 3 bàn (≤ 12 khách) mỗi khung giờ. Với đoàn từ 4 bàn hoặc trên 12 khách, quý khách vui lòng liên hệ trực tiếp cửa hàng để đàm phán ghép bàn liền kề & ưu đãi đặt tiệc.",
};

export function sanitizeReservationPolicy(
  raw?: Partial<ReservationPolicyConfig> | null
): ReservationPolicyConfig {
  const maxOnlineTables = Math.max(
    1,
    Math.min(10, Math.round(Number(raw?.maxOnlineTables ?? DEFAULT_RESERVATION_POLICY.maxOnlineTables)))
  );
  const maxOnlineGuests = Math.max(
    4,
    Math.min(60, Math.round(Number(raw?.maxOnlineGuests ?? DEFAULT_RESERVATION_POLICY.maxOnlineGuests)))
  );
  const notice =
    typeof raw?.negotiationNotice === "string" && raw.negotiationNotice.trim().length > 0
      ? raw.negotiationNotice.trim()
      : `Đặt trực tuyến tự động tối đa ${maxOnlineTables} bàn (≤ ${maxOnlineGuests} khách) mỗi khung giờ. Với nhu cầu từ ${maxOnlineTables + 1} bàn hoặc trên ${maxOnlineGuests} khách, quý khách vui lòng liên hệ trực tiếp cửa hàng để đàm phán sắp xếp ghép bàn & ưu đãi đặt tiệc.`;

  return {
    maxOnlineTables,
    maxOnlineGuests,
    negotiationNotice: notice,
  };
}

export function buildStoreNegotiationMessage(params: {
  policy: EffectiveReservationPolicy;
  requestedTables?: number;
  requestedGuests?: number;
  existingTablesInSlot?: number;
}): string {
  const { policy, requestedTables, requestedGuests, existingTablesInSlot } = params;
  const overTables =
    typeof requestedTables === "number" && requestedTables > policy.maxOnlineTables;
  const overGuests =
    typeof requestedGuests === "number" && requestedGuests > policy.maxOnlineGuests;

  const reasonParts: string[] = [];
  if (overTables) {
    if (existingTablesInSlot && existingTablesInSlot > 0) {
      reasonParts.push(
        `bạn đã giữ ${existingTablesInSlot} bàn và tổng yêu cầu là ${requestedTables} bàn trong cùng khung giờ (vượt mức tự đặt tối đa ${policy.maxOnlineTables} bàn)`
      );
    } else {
      reasonParts.push(
        `nhu cầu đặt ${requestedTables} bàn vượt mức tự đặt trực tuyến tối đa ${policy.maxOnlineTables} bàn`
      );
    }
  }
  if (overGuests) {
    reasonParts.push(
      `đoàn ${requestedGuests} khách vượt mức tự đặt trực tuyến tối đa ${policy.maxOnlineGuests} khách`
    );
  }

  const reasonText =
    reasonParts.length > 0
      ? `Hiện ${reasonParts.join(" và ")} nên hệ thống không thể tự động sắp xếp bàn liền kề.`
      : `Hệ thống chỉ hỗ trợ tự đặt tối đa ${policy.maxOnlineTables} bàn (≤ ${policy.maxOnlineGuests} khách) mỗi khung giờ.`;

  return `${reasonText} Vui lòng liên hệ trực tiếp cửa hàng qua Hotline ${policy.hotline} (${policy.supportPhone}) hoặc gửi yêu cầu đàm phán đặt tiệc để quản lý sắp xếp bàn phù hợp nhất cho bạn!`;
}

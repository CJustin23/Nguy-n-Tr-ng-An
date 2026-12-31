export type MemberTierKey = "Bạc" | "Vàng" | "Kim Cương";

export interface LoyaltyTierDefinition {
  key: MemberTierKey;
  label: string;
  minPoints: number;
  maxPoints: number | null;
  discountPercent: number;
  earnMultiplier: number;
  accentHex: string;
  badgeTextHex: string;
  cardBgHex: string;
  perks: string[];
}

export const MEMBERSHIP_TIERS: LoyaltyTierDefinition[] = [
  {
    key: "Bạc",
    label: "Hạng Bạc",
    minPoints: 0,
    maxPoints: 49,
    discountPercent: 0,
    earnMultiplier: 1,
    accentHex: "#CBD5E1",
    badgeTextHex: "#0F172A",
    cardBgHex: "#334155",
    perks: [
      "Tích 1 điểm Yum cho mỗi 10.000đ đơn đã phục vụ / hoàn tất (hệ số 1x)",
      "Điểm chờ duyệt tự động cộng ngay sau khi Bếp xác nhận đơn",
      "Lưu sẵn ghi chú nhà bếp, khẩu vị & quét mã QR tại quầy",
    ],
  },
  {
    key: "Vàng",
    label: "Hạng Vàng",
    minPoints: 50,
    maxPoints: 149,
    discountPercent: 5,
    earnMultiplier: 1.2,
    accentHex: "#FFE066",
    badgeTextHex: "#422006",
    cardBgHex: "#422006",
    perks: [
      "Giảm tự động 5% trên tổng mọi hóa đơn đặt món",
      "Tích điểm nhanh hệ số x1.2 (+20% điểm Yum mỗi đơn hoàn tất)",
      "Quà thăng hạng / sinh nhật & ưu tiên đặt bàn giờ cao điểm",
    ],
  },
  {
    key: "Kim Cương",
    label: "Hạng Kim Cương",
    minPoints: 150,
    maxPoints: null,
    discountPercent: 10,
    earnMultiplier: 1.5,
    accentHex: "#7DD3FC",
    badgeTextHex: "#082F49",
    cardBgHex: "#0F172A",
    perks: [
      "Giảm tự động 10% trên tổng mọi hóa đơn đặt món",
      "Tích điểm VIP hệ số x1.5 (+50% điểm Yum mỗi đơn hoàn tất)",
      "Ưu tiên Phòng VIP, giữ bàn sát giờ & tặng món dịp đặc biệt",
    ],
  },
];

export interface LoyaltyComputation {
  /** Confirmed points earned strictly from SERVED / COMPLETED orders (governs tier & discount). */
  points: number;
  confirmedPoints: number;
  bonusPoints: number;
  pendingPoints: number;
  totalSpent: number;
  confirmedSpent: number;
  pendingSpent: number;
  orderCount: number;
  confirmedOrderCount: number;
  pendingOrderCount: number;
  tier: MemberTierKey;
  tierLabel: string;
  discountPercent: number;
  earnMultiplier: number;
  currentTierMinPoints: number;
  nextTierName: string;
  nextTierPoints: number;
  pointsToNextTier: number;
  progressPercent: number;
  perks: string[];
  tiers: LoyaltyTierDefinition[];
}

export function resolveTierDefinition(
  points: number,
  tiers: LoyaltyTierDefinition[] = MEMBERSHIP_TIERS
): {
  current: LoyaltyTierDefinition;
  next: LoyaltyTierDefinition | null;
} {
  const sorted = [...tiers].sort((a, b) => a.minPoints - b.minPoints);
  let idx = 0;
  for (let i = 0; i < sorted.length; i++) {
    if (points >= sorted[i].minPoints) idx = i;
  }
  return {
    current: sorted[idx] ?? MEMBERSHIP_TIERS[0],
    next: idx + 1 < sorted.length ? sorted[idx + 1] : null,
  };
}

/**
 * Computes complete membership tier, progress %, earn multiplier, auto-discount rate,
 * and confirmed vs pending points from order history.
 *
 * Anti-abuse rule: Only settled/fulfilled orders (SERVED, COMPLETED) advance member tier
 * and unlock auto-discounts; PENDING/PREPARING orders appear cleanly as pendingPoints.
 */
export function computeLoyaltySummary(
  orders: { status: string; totalAmount: number; createdAt?: Date | string }[],
  tiers: LoyaltyTierDefinition[] = MEMBERSHIP_TIERS,
  bonusPoints = 0
): LoyaltyComputation {
  const activeTiers = tiers.length > 0 ? tiers : MEMBERSHIP_TIERS;
  const validOrders = orders.filter((o) => o.status !== "CANCELLED");

  const hasTimestamps = validOrders.some((o) => o.createdAt !== undefined);
  const orderedList = hasTimestamps
    ? [...validOrders].sort(
        (a, b) =>
          new Date(a.createdAt ?? 0).getTime() - new Date(b.createdAt ?? 0).getTime()
      )
    : validOrders;

  let confirmedSpent = 0;
  let pendingSpent = 0;
  let confirmedOrderCount = 0;
  let pendingOrderCount = 0;
  let confirmedPoints = 0;

  for (const order of orderedList) {
    if (order.status === "SERVED" || order.status === "COMPLETED") {
      confirmedSpent += order.totalAmount;
      confirmedOrderCount += 1;
      const { current } = resolveTierDefinition(confirmedPoints, activeTiers);
      confirmedPoints += Math.floor((order.totalAmount / 10000) * current.earnMultiplier);
    } else {
      pendingSpent += order.totalAmount;
      pendingOrderCount += 1;
    }
  }

  const normalizedBonus = Math.trunc(Number.isFinite(bonusPoints) ? bonusPoints : 0);
  const adjustedPoints = Math.max(0, confirmedPoints + normalizedBonus);
  const totalSpent = confirmedSpent + pendingSpent;
  const { current, next } = resolveTierDefinition(adjustedPoints, activeTiers);
  const pendingPoints = Math.floor((pendingSpent / 10000) * current.earnMultiplier);

  const nextTierPoints = next ? next.minPoints : current.minPoints;
  const nextTierName = next ? next.key : `${current.key} (Tối đa)`;
  const pointsToNextTier = next ? Math.max(0, next.minPoints - adjustedPoints) : 0;

  const progressPercent = next
    ? Math.min(
        100,
        Math.max(
          0,
          Math.round(
            ((adjustedPoints - current.minPoints) / (next.minPoints - current.minPoints)) * 100
          )
        )
      )
    : 100;

  return {
    points: adjustedPoints,
    confirmedPoints: adjustedPoints,
    bonusPoints: normalizedBonus,
    pendingPoints,
    totalSpent,
    confirmedSpent,
    pendingSpent,
    orderCount: validOrders.length,
    confirmedOrderCount,
    pendingOrderCount,
    tier: current.key,
    tierLabel: current.label,
    discountPercent: current.discountPercent,
    earnMultiplier: current.earnMultiplier,
    currentTierMinPoints: current.minPoints,
    nextTierName,
    nextTierPoints,
    pointsToNextTier,
    progressPercent,
    perks: current.perks,
    tiers: activeTiers,
  };
}

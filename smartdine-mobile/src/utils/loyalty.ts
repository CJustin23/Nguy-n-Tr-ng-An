import type { LoyaltyInfo, LoyaltyTierRule } from "../types";

export function stripTierPrefix(name: string): string {
  return name.trim().replace(/^hạng\s+/i, "");
}

export function formatTierLabel(name: string): string {
  const clean = stripTierPrefix(name);
  return clean ? `Hạng ${clean}` : "Hạng Bạc";
}

export const DEFAULT_LOYALTY_TIERS: LoyaltyTierRule[] = [
  {
    key: "BAC",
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
    key: "VANG",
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
    key: "KIM_CUONG",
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

function matchTier(points: number, tiers: LoyaltyTierRule[]): LoyaltyTierRule {
  let active = tiers[0];
  for (const t of tiers) {
    if (points >= t.minPoints) active = t;
  }
  return active;
}

export function resolveLoyaltyDisplay(loyalty?: LoyaltyInfo) {
  const rawTiers = loyalty?.tiers?.length ? loyalty.tiers : DEFAULT_LOYALTY_TIERS;
  const tiers = rawTiers.map((t) => ({
    ...t,
    label: formatTierLabel(t.label),
    earnMultiplier: t.earnMultiplier ?? (t.discountPercent >= 10 ? 1.5 : t.discountPercent >= 5 ? 1.2 : 1),
  }));
  const points = Math.max(0, loyalty?.confirmedPoints ?? loyalty?.points ?? 0);
  const confirmedPoints = points;
  const pendingPoints = Math.max(0, loyalty?.pendingPoints ?? 0);
  const totalSpent = Math.max(0, loyalty?.totalSpent ?? points * 10000);
  const orderCount = Math.max(0, loyalty?.orderCount ?? 0);

  const activeTier =
    tiers.find(
      (t) =>
        stripTierPrefix(t.label).toLowerCase() ===
          stripTierPrefix(loyalty?.tier ?? "").toLowerCase() || t.key === loyalty?.tier
    ) ?? matchTier(points, tiers);
  const idx = tiers.findIndex((t) => t.key === activeTier.key);
  const nextTier = idx >= 0 && idx < tiers.length - 1 ? tiers[idx + 1] : null;

  const discountPercent = loyalty?.discountPercent ?? activeTier.discountPercent;
  const earnMultiplier = loyalty?.earnMultiplier ?? activeTier.earnMultiplier ?? 1;
  const rawNextName =
    loyalty?.nextTierName !== undefined ? loyalty.nextTierName : nextTier?.label ?? null;
  const nextTierName = rawNextName ? stripTierPrefix(rawNextName) : null;
  const nextTierLabel = rawNextName ? formatTierLabel(rawNextName) : null;
  const nextTierPoints =
    loyalty?.nextTierPoints !== undefined
      ? loyalty.nextTierPoints
      : nextTier?.minPoints ?? null;
  const pointsToNextTier =
    loyalty?.pointsToNextTier ??
    (nextTierPoints !== null ? Math.max(0, nextTierPoints - points) : 0);

  let progressPct = loyalty?.progressPercent;
  if (typeof progressPct !== "number") {
    if (nextTierPoints === null || nextTierPoints <= activeTier.minPoints) {
      progressPct = 100;
    } else {
      const span = nextTierPoints - activeTier.minPoints;
      progressPct = Math.min(
        100,
        Math.max(0, Math.round(((points - activeTier.minPoints) / span) * 100))
      );
    }
  }

  return {
    points,
    confirmedPoints,
    pendingPoints,
    totalSpent,
    orderCount,
    tier: stripTierPrefix(activeTier.label),
    tierLabel: activeTier.label,
    tierKey: activeTier.key,
    discountPercent,
    earnMultiplier,
    nextTierName,
    nextTierLabel,
    nextTierPoints,
    pointsToNextTier,
    progressPct,
    currentPerks: loyalty?.perks?.length ? loyalty.perks : activeTier.perks,
    tiers,
    accentHex: activeTier.accentHex,
    badgeTextHex: activeTier.badgeTextHex,
    cardBgHex: activeTier.cardBgHex,
  };
}

export function computeClientMemberDiscount(cartTotal: number, loyalty?: LoyaltyInfo) {
  const resolved = resolveLoyaltyDisplay(loyalty);
  const discountAmount = Math.round(cartTotal * (resolved.discountPercent / 100));
  const finalTotal = Math.max(0, cartTotal - discountAmount);
  return {
    ...resolved,
    discountAmount,
    finalTotal,
    estimatedEarnPoints: Math.floor((finalTotal / 10000) * resolved.earnMultiplier),
  };
}

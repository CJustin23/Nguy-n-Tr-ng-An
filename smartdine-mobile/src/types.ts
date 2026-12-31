export interface ReservationPolicy {
  maxOnlineTables: number;
  maxOnlineGuests: number;
  negotiationNotice: string;
  hotline: string;
  supportPhone: string;
}

export interface BranchOption {
  code: string;
  city: string;
  address: string;
}

export interface HeroBannerSlide {
  id: string;
  badge: string;
  title: string;
  subtitle: string;
  imageUrl: string;
  ctaLabel: string;
  ctaHref: string;
  isActive: boolean;
}

export type AppTab = "HOME" | "RESERVE" | "AI" | "CART" | "PROFILE";

export interface Allergen {
  id: number;
  code: string;
  nameVi: string;
  severityNote: string;
}

export interface MenuItem {
  id: number;
  categoryName: string;
  categorySlug: string;
  name: string;
  description: string;
  price: number;
  imageUrl: string;
  spicyLevel: number;
  tasteTags: string[];
  isVegetarian: boolean;
  isAvailable: boolean;
  allergens: Allergen[];
}

export interface Category {
  id: number;
  name: string;
  slug: string;
}

export interface CartItem {
  menuItemId: number;
  name: string;
  price: number;
  imageUrl: string;
  quantity: number;
  itemNote: string;
}

export interface TableOption {
  id: number;
  tableCode: string;
  capacity: number;
  area: string;
  label: string;
  isAvailableForSlot: boolean;
}

export interface ReservationHistory {
  id: number;
  bookingCode: string;
  guestCount: number;
  startTime: string;
  endTime?: string;
  status: string;
  note?: string;
  table: { tableCode: string; label?: string; area?: string };
}

export interface OrderHistoryItem {
  id: number;
  menuItemId?: number;
  itemNameSnapshot: string;
  quantity: number;
  unitPriceSnapshot: number;
  itemNote?: string;
  itemStatus?: string;
  cancelApprovalStatus?: string;
  startedAt?: string | null;
  readyAt?: string | null;
  deliveredAt?: string | null;
}

export interface HistoryOrder {
  id: number;
  orderCode: string;
  totalAmount: number;
  status: string;
  billStatus?: string;
  confirmedByStaff?: boolean;
  source?: string;
  allergenNote?: string;
  cancelReason?: string | null;
  createdAt?: string;
  cookingStartedAt?: string | null;
  servedAt?: string | null;
  completedAt?: string | null;
  table?: { tableCode: string } | null;
  items?: OrderHistoryItem[];
}

export interface LoyaltyTierRule {
  key: "BAC" | "VANG" | "KIM_CUONG" | string;
  label: string;
  minPoints: number;
  maxPoints: number | null;
  discountPercent: number;
  earnMultiplier?: number;
  accentHex: string;
  badgeTextHex: string;
  cardBgHex: string;
  perks: string[];
}

export interface LoyaltyInfo {
  points: number;
  confirmedPoints?: number;
  pendingPoints?: number;
  totalSpent?: number;
  confirmedSpent?: number;
  pendingSpent?: number;
  orderCount?: number;
  tier: string;
  tierLabel?: string;
  discountPercent?: number;
  earnMultiplier?: number;
  currentTierMinPoints?: number;
  nextTierName: string | null;
  nextTierPoints: number | null;
  pointsToNextTier?: number;
  progressPercent?: number;
  perks?: string[];
  tiers?: LoyaltyTierRule[];
}

export interface AiActionPayload {
  type: "ADD" | "UPDATE" | "REMOVE";
  item_id: number;
  name: string;
  quantity: number;
  unit_price?: number;
  image_url?: string;
  note: string;
}

export interface AiAppEffect {
  type: string;
  item_id?: number;
  name?: string;
  code?: string;
  label?: string;
  requested_tables?: number;
  requested_guests?: number;
  max_online_tables?: number;
  max_online_guests?: number;
  hotline?: string;
  support_phone?: string;
  applied: boolean;
}

export interface AiReferencedDish {
  item_id: number;
  name: string;
  price: number;
  image_url: string;
  is_available: boolean;
}

export interface AiParsedResponse {
  status: string;
  assistant_reply: string;
  actions: AiActionPayload[];
  referenced_dishes?: AiReferencedDish[];
  app_effects?: AiAppEffect[];
  estimated_delta_total?: number;
  warnings?: string[];
  synced_profile?: {
    favoriteItemIds?: number[];
    allergenCodes?: string[];
    flavorPreferences?: string[];
    fullName?: string;
    phone?: string;
  };
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
  parsed?: AiParsedResponse;
  applied?: boolean;
}

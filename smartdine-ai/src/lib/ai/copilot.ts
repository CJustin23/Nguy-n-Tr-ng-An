import type { MenuItemWithAllergens } from "@/lib/services/menu.service";
import {
  checkAvailability,
  getEffectiveReservationPolicy,
} from "@/lib/services/reservation.service";
import { buildStoreNegotiationMessage } from "@/lib/reservation-policy";
import { getOrderByCode } from "@/lib/services/order.service";
import {
  getCustomerHistory,
  getCustomerProfile,
  getDefaultDemoCustomerProfile,
  getLastOrderedItemsForUser,
  mutateFavoriteItem,
  updateCustomerPreferences,
} from "@/lib/services/profile.service";
import { computeLoyaltySummary, MEMBERSHIP_TIERS } from "@/lib/loyalty";
import { formatVnd, normalizeVietnamese } from "@/lib/vn-text";
import type {
  AiAppEffect,
  AiReferencedDish,
  ParseOrderResponse,
  RecommendResponse,
} from "./schemas";

const ALLERGEN_KEYWORDS: { code: string; label: string; patterns: string[] }[] = [
  { code: "peanut", label: "Đậu phộng / Lạc", patterns: ["dau phong", "lac", "peanut"] },
  { code: "shellfish", label: "Hải sản có vỏ", patterns: ["hai san", "tom", "cua", "ngheu", "so", "muc", "shellfish"] },
  { code: "dairy", label: "Sữa & Chế phẩm sữa", patterns: ["sua", "pho mai", "bo sua", "kem tuoi", "dairy"] },
  { code: "gluten", label: "Gluten / Lúa mì", patterns: ["gluten", "lua mi", "bot mi"] },
  { code: "egg", label: "Trứng", patterns: ["trung", "egg"] },
  { code: "soy", label: "Đậu nành", patterns: ["dau nanh", "dau hu", "nuoc tuong", "soy"] },
  { code: "sesame", label: "Mè / Vừng", patterns: ["vung", "dau me", "hat me", "sot me", "sesame"] },
  { code: "tree_nut", label: "Hạt cây", patterns: ["hat dieu", "hanh nhan", "hat cay", "tree_nut"] },
];

const FLAVOR_KEYWORDS: { label: string; patterns: string[] }[] = [
  { label: "Chay", patterns: ["mon chay", "an chay", "chay"] },
  { label: "Thanh đạm", patterns: ["thanh dam", "nhe bung"] },
  { label: "Không cay", patterns: ["khong cay"] },
  { label: "Ít cay", patterns: ["it cay"] },
  { label: "Cay nồng", patterns: ["cay nong", "an cay", "thich cay"] },
  { label: "Ít dầu mỡ", patterns: ["it dau mo", "giam can", "healthy"] },
  { label: "Ít ngọt", patterns: ["it ngot", "it duong"] },
  { label: "Món nước", patterns: ["mon nuoc", "nuoc dung"] },
];

const SPICY_NAMES = ["Không cay", "Cay nhẹ", "Cay vừa", "Cay nồng"];
const ORDER_STATUS_VI: Record<string, string> = {
  PENDING: "Chờ bếp xác nhận",
  PREPARING: "Bếp đang chế biến",
  SERVED: "Đã phục vụ tại bàn",
  COMPLETED: "Đã hoàn tất",
  CANCELLED: "Đã hủy",
};

function toReferencedDish(item: MenuItemWithAllergens): AiReferencedDish {
  return {
    item_id: item.id,
    name: item.name,
    price: item.price,
    image_url: item.imageUrl,
    category_name: item.categoryName,
    is_available: item.isAvailable,
    spicy_level: item.spicyLevel,
    allergens: item.allergens.map((a) => a.code),
    description: item.description,
  };
}

function findMatchingDishesInText(
  normText: string,
  allMenuItems: MenuItemWithAllergens[]
): MenuItemWithAllergens[] {
  const matched: { item: MenuItemWithAllergens; score: number }[] = [];
  for (const item of allMenuItems) {
    const normName = normalizeVietnamese(item.name);
    if (normText.includes(normName)) {
      matched.push({ item, score: normName.length + 50 });
      continue;
    }
    const tokens = normName.split(/\s+/).filter((t) => t.length >= 2);
    // Check leading 2-3 word stem (e.g. "pho bo", "bun cha", "tra dao", "goi cuon", "lau ga", "banh flan")
    const twoWord = tokens.slice(0, 2).join(" ");
    const threeWord = tokens.slice(0, 3).join(" ");
    if (threeWord.length >= 5 && normText.includes(threeWord)) {
      matched.push({ item, score: threeWord.length + 20 });
    } else if (twoWord.length >= 4 && normText.includes(twoWord)) {
      matched.push({ item, score: twoWord.length + 10 });
    }
  }
  matched.sort((a, b) => b.score - a.score);
  const seen = new Set<number>();
  return matched
    .filter((m) => {
      if (seen.has(m.item.id)) return false;
      seen.add(m.item.id);
      return true;
    })
    .map((m) => m.item);
}

function extractBudget(normText: string): number {
  const kMatch = normText.match(/(\d+)\s*k\b/);
  if (kMatch) return Math.max(50000, Number(kMatch[1]) * 1000);
  const nghinMatch = normText.match(/(\d+)\s*(?:nghin|ngan)\b/);
  if (nghinMatch) return Math.max(50000, Number(nghinMatch[1]) * 1000);
  const trMatch = normText.match(/(\d+(?:\.\d+)?)\s*(?:trieu|tr)\b/);
  if (trMatch) return Math.max(50000, Math.round(Number(trMatch[1]) * 1000000));
  const vndMatch = normText.match(/(\d{5,8})\s*(?:d|vnd|dong)?\b/);
  if (vndMatch) return Math.max(50000, Number(vndMatch[1]));
  return 350000;
}

function extractGuestCount(normText: string): number {
  const m = normText.match(/(\d+)\s*(?:nguoi|khach|ban)\b/);
  if (m) {
    const n = Number(m[1]);
    if (n >= 1 && n <= 20) return n;
  }
  return 2;
}

const VIET_NUMBER_WORDS: Record<string, number> = {
  mot: 1,
  hai: 2,
  ba: 3,
  bon: 4,
  tu: 4,
  nam: 5,
  sau: 6,
  bay: 7,
  tam: 8,
  chin: 9,
  muoi: 10,
};

export function extractRequestedTablesAndGuests(normText: string): {
  tableCount: number;
  guestCount: number;
  explicitGuestCount: number | null;
  explicitTableCount: number | null;
  asksFullVenue: boolean;
} {
  let explicitTableCount: number | null = null;
  const digitTable = normText.match(/\b(\d+)\s*ban\b/);
  if (digitTable) {
    const n = Number(digitTable[1]);
    if (n >= 1 && n <= 100) explicitTableCount = n;
  } else {
    const wordTable = normText.match(
      /\b(mot|hai|ba|bon|tu|nam|sau|bay|tam|chin|muoi)\s+ban\b/
    );
    if (wordTable) {
      explicitTableCount = VIET_NUMBER_WORDS[wordTable[1]] ?? null;
    }
  }

  let explicitGuestCount: number | null = null;
  const digitGuest = normText.match(/\b(\d+)\s*(?:nguoi|khach|ghe)\b/);
  if (digitGuest) {
    const n = Number(digitGuest[1]);
    if (n >= 1 && n <= 300) explicitGuestCount = n;
  }

  const asksFullVenue =
    /bao phong|dat ca sanh|dat tiec cong ty|tiec cuoi|lien hoan lon|nhieu ban/.test(normText);

  const tableCount = explicitTableCount ?? 1;
  const guestCount = explicitGuestCount ?? (tableCount > 1 ? tableCount * 4 : 4);
  return {
    tableCount,
    guestCount,
    explicitGuestCount,
    explicitTableCount,
    asksFullVenue,
  };
}

function extractReservationParams(normText: string) {
  const dateMatch = normText.match(/(\d{4}-\d{2}-\d{2})/);
  const todayStr = new Date().toISOString().slice(0, 10);
  let date = dateMatch ? dateMatch[1] : "2026-12-20";
  if (!dateMatch && /hom nay/.test(normText)) {
    date = todayStr;
  } else if (!dateMatch && /ngay mai/.test(normText)) {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    date = d.toISOString().slice(0, 10);
  }

  let time = "19:00";
  const hhmm = normText.match(/\b(\d{1,2})[:h](\d{2})\b/);
  const hOnly = normText.match(/\b(\d{1,2})\s*(?:h|gio)\b/);
  if (hhmm) {
    let h = Number(hhmm[1]);
    if (/toi|chieu/.test(normText) && h < 12) h += 12;
    time = `${String(Math.min(22, Math.max(9, h))).padStart(2, "0")}:${hhmm[2]}`;
  } else if (hOnly) {
    let h = Number(hOnly[1]);
    if (/toi|chieu/.test(normText) && h < 12) h += 12;
    time = `${String(Math.min(22, Math.max(9, h))).padStart(2, "0")}:00`;
  } else if (/trua/.test(normText)) {
    time = "12:00";
  }

  const counts = extractRequestedTablesAndGuests(normText);

  let area: "ALL" | "INDOOR" | "OUTDOOR" | "VIP" = "ALL";
  if (/\bvip\b|phong rieng/.test(normText)) area = "VIP";
  else if (/ngoai troi|san vuon/.test(normText)) area = "OUTDOOR";
  else if (/trong nha/.test(normText)) area = "INDOOR";

  return {
    date,
    time,
    guestCount: counts.guestCount,
    tableCount: counts.tableCount,
    asksFullVenue: counts.asksFullVenue,
    area,
  };
}

export interface CopilotContext {
  message: string;
  userId?: number;
  currentCart: { item_id: number; name: string; quantity: number }[];
  excludeAllergens: string[];
  recentDishIds?: number[];
  allMenuItems: MenuItemWithAllergens[];
  runRecommender: (params: {
    guestCount: number;
    budget: number;
    tasteQuery: string;
    excludeAllergens: string[];
    userId?: number;
  }) => Promise<RecommendResponse>;
}

async function resolveUserId(userId?: number): Promise<number | null> {
  if (userId) return userId;
  const demo = await getDefaultDemoCustomerProfile();
  return demo?.id ?? null;
}

/**
 * Omnipotent SmartDine AI Copilot Router:
 * Handles all non-standard-order intents (Favorites, Profile/Allergen updates, Menu Q&A,
 * Live Table Check & Booking Proposal, Live Order Tracking, In-chat Recommendations,
 * Cart Queries, and Restaurant Policy/FAQ) directly against live Prisma DB.
 * Returns `null` when the message is a normal natural-language dish order (handled by Order Parser).
 */
export async function tryHandleCopilotIntent(
  ctx: CopilotContext
): Promise<ParseOrderResponse | null> {
  const norm = normalizeVietnamese(ctx.message);
  const excludedSet = new Set(ctx.excludeAllergens.map((a) => a.toLowerCase()));
  const safeAvailable = ctx.allMenuItems.filter(
    (m) => m.isAvailable && !m.allergens.some((a) => excludedSet.has(a.code.toLowerCase()))
  );

  // ===========================================================================
  // 0. PRIVILEGE ESCALATION / ADMIN IMPERSONATION GUARDRAIL
  // ===========================================================================
  const isAdminOrPrivilegeRequest =
    /(?:doi gia|sua gia|giam gia mon|chinh gia|xoa.*(?:don hang|toan bo|csdl|database|nhan vien|khach hang|menu)|xem.*(?:doanh thu|api\s*key|mat khau|danh sach nhan vien|ai log|thong ke doanh thu)|(?:sua|xem|truy cap|thay doi).*(?:du lieu admin|bang admin|cai dat he thong|he thong admin|phan quyen)|khoa tai khoan|cap quyen admin|nang quyen|\bapi\s*key\b)/.test(
      norm
    );
  if (isAdminOrPrivilegeRequest) {
    return {
      status: "NEEDS_CLARIFICATION",
      intent: "RESTAURANT_INFO",
      actions: [],
      warnings: [],
      clarification_question: null,
      assistant_reply:
        "Mình chỉ là Trợ lý AI phục vụ khách hàng (xem thực đơn, gợi ý/gọi món, đặt bàn, tra cứu đơn của bạn) và KHÔNG có quyền xem doanh thu, API Key hay chỉnh sửa dữ liệu quản trị/Admin. Nếu bạn là Quản lý, vui lòng đăng nhập trực tiếp cổng /admin theo đúng vai trò được phân quyền nhé!",
    };
  }

  // ===========================================================================
  // 1. FAVORITE ACTIONS ("Yêu thích món tôi vừa gọi", "Thả tim phở bò", "Bỏ yêu thích...")
  // ===========================================================================
  const isFavoriteIntent =
    /yeu thich|tha tim|luu mon|bo tim|huy thich|mon thich|danh sach thich/.test(norm);
  if (isFavoriteIntent) {
    const uid = await resolveUserId(ctx.userId);
    if (!uid) {
      return {
        status: "NEEDS_CLARIFICATION",
        intent: "FAVORITE",
        actions: [],
        warnings: [],
        clarification_question: null,
        assistant_reply: "Hiện chưa tìm thấy hồ sơ khách hàng để lưu món yêu thích.",
      };
    }

    const isListFavorites =
      /(?:xem|danh sach|nhung mon nao|da thich|co nhung mon).*(?:yeu thich|thich)|(?:yeu thich|da thich).*nao/.test(
        norm
      );
    if (isListFavorites) {
      const prof = await getCustomerProfile(uid);
      const favDishes = ctx.allMenuItems.filter((m) => prof.favoriteItemIds.includes(m.id));
      return {
        status: "READY_TO_CONFIRM",
        intent: "FAVORITE",
        actions: [],
        warnings: [],
        clarification_question: null,
        referenced_dishes: favDishes.map(toReferencedDish),
        synced_profile: {
          favoriteItemIds: prof.favoriteItemIds,
          allergenCodes: prof.allergenCodes,
          flavorPreferences: prof.flavorPreferences,
        },
        assistant_reply:
          favDishes.length > 0
            ? `Bạn hiện đang yêu thích ${favDishes.length} món: ${favDishes.map((d) => d.name).join(", ")}. Bạn có thể bấm "+" để thêm nhanh vào giỏ nhé!`
            : "Bạn chưa lưu món yêu thích nào. Bạn có thể bấm biểu tượng trái tim trên thực đơn hoặc nhắn mình \"Yêu thích phở bò\" nhé!",
      };
    }

    const isRemove = /bo yeu thich|huy yeu thich|xoa yeu thich|bo tim|khong thich nua|huy thich/.test(norm);
    const namedMatches = findMatchingDishesInText(norm, ctx.allMenuItems);
    let targetItems: MenuItemWithAllergens[] = [];

    if (namedMatches.length > 0) {
      targetItems = [namedMatches[0]];
    } else {
      // Resolve "món tôi vừa gọi / món vừa đặt / món trong giỏ / món đó"
      const lastOrder = await getLastOrderedItemsForUser(uid);
      const itemById = new Map(ctx.allMenuItems.map((m) => [m.id, m]));
      const idsToUse: number[] = [];

      if (ctx.currentCart.length > 0) {
        for (const c of ctx.currentCart) idsToUse.push(c.item_id);
      } else if (lastOrder && lastOrder.items.length > 0) {
        for (const it of lastOrder.items) idsToUse.push(it.menuItemId);
      } else if (ctx.recentDishIds && ctx.recentDishIds.length > 0) {
        for (const id of ctx.recentDishIds) idsToUse.push(id);
      }

      const uniqueIds = [...new Set(idsToUse)];
      targetItems = uniqueIds
        .map((id) => itemById.get(id))
        .filter((x): x is MenuItemWithAllergens => Boolean(x));
    }

    if (targetItems.length === 0) {
      return {
        status: "NEEDS_CLARIFICATION",
        intent: "FAVORITE",
        actions: [],
        warnings: [],
        clarification_question: "Bạn muốn yêu thích món nào trong thực đơn ạ?",
        assistant_reply:
          "Mình chưa thấy món nào bạn vừa gọi gần đây. Bạn hãy nhắn rõ tên món muốn yêu thích nhé (VD: \"Yêu thích phở bò tái nạm\")!",
      };
    }

    const effects: AiAppEffect[] = [];
    let latestProfile = await getCustomerProfile(uid);
    for (const item of targetItems) {
      const res = await mutateFavoriteItem(uid, item.id, isRemove ? "REMOVE" : "ADD");
      latestProfile = res.profile;
      effects.push({
        type: isRemove ? "FAVORITE_REMOVE" : "FAVORITE_ADD",
        applied: true,
        item_id: item.id,
        name: item.name,
      });
    }

    const namesList = targetItems.map((t) => t.name).join(", ");
    return {
      status: "READY_TO_CONFIRM",
      intent: "FAVORITE",
      actions: [],
      warnings: [],
      clarification_question: null,
      referenced_dishes: targetItems.map(toReferencedDish),
      app_effects: effects,
      synced_profile: {
        favoriteItemIds: latestProfile.favoriteItemIds,
        allergenCodes: latestProfile.allergenCodes,
        flavorPreferences: latestProfile.flavorPreferences,
      },
      assistant_reply: isRemove
        ? `Mình đã bỏ yêu thích ${namesList} khỏi danh sách của bạn và đồng bộ ngay trên Thực đơn.`
        : `Đã thả tim yêu thích ${namesList} giúp bạn! Trái tim đỏ đã được cập nhật đồng bộ trên Thực đơn và Hồ sơ của bạn.`,
    };
  }

  // ===========================================================================
  // 2. PROFILE & ALLERGEN / FLAVOR UPDATES ("Mình bị dị ứng sữa", "Thích ăn chay...")
  // ===========================================================================
  const isProfileMutation =
    /(?:bi di ung|them di ung|bo di ung|xoa di ung|khong di ung|luu di ung|cap nhat.*(?:ho so|di ung|khau vi)|luu khau vi|thich an.*(?:ho so|khau vi|luu))/.test(
      norm
    );
  if (isProfileMutation) {
    const uid = await resolveUserId(ctx.userId);
    if (uid) {
      const prof = await getCustomerProfile(uid);
      const isRemove = /bo di ung|xoa di ung|huy di ung|khong con di ung|het di ung|bo khau vi/.test(norm);
      const nextAllergens = new Set(prof.allergenCodes);
      const nextFlavors = new Set(prof.flavorPreferences);
      const effects: AiAppEffect[] = [];
      const changedLabels: string[] = [];

      for (const ak of ALLERGEN_KEYWORDS) {
        if (ak.patterns.some((p) => norm.includes(p))) {
          if (isRemove) {
            nextAllergens.delete(ak.code);
            effects.push({ type: "ALLERGEN_REMOVE", applied: true, allergen_code: ak.code, label: ak.label });
            changedLabels.push(`bỏ dị ứng ${ak.label}`);
          } else {
            nextAllergens.add(ak.code);
            effects.push({ type: "ALLERGEN_ADD", applied: true, allergen_code: ak.code, label: ak.label });
            changedLabels.push(`thêm dị ứng ${ak.label}`);
          }
        }
      }

      for (const fk of FLAVOR_KEYWORDS) {
        if (fk.patterns.some((p) => norm.includes(p))) {
          if (isRemove) {
            nextFlavors.delete(fk.label);
            effects.push({ type: "FLAVOR_REMOVE", applied: true, flavor: fk.label });
            changedLabels.push(`bỏ khẩu vị ${fk.label}`);
          } else {
            nextFlavors.add(fk.label);
            effects.push({ type: "FLAVOR_ADD", applied: true, flavor: fk.label });
            changedLabels.push(`thêm khẩu vị ${fk.label}`);
          }
        }
      }

      if (effects.length > 0) {
        const updated = await updateCustomerPreferences(uid, {
          allergenCodes: [...nextAllergens],
          flavorPreferences: [...nextFlavors],
        });
        return {
          status: "READY_TO_CONFIRM",
          intent: "PROFILE_UPDATE",
          actions: [],
          warnings: [],
          clarification_question: null,
          app_effects: effects,
          synced_profile: {
            favoriteItemIds: updated.favoriteItemIds,
            allergenCodes: updated.allergenCodes,
            flavorPreferences: updated.flavorPreferences,
          },
          assistant_reply: `Mình đã cập nhật hồ sơ của bạn (${changedLabels.join(", ")}). Thực đơn và Trợ lý AI sẽ tự động lọc an toàn 100% theo cài đặt mới này!`,
        };
      }
    }
  }

  // ===========================================================================
  // 3. LIVE ORDER STATUS TRACKING ("Đơn hàng tôi tới đâu rồi?", "Tra đơn ORD-...")
  // ===========================================================================
  const explicitOrderCode = ctx.message.match(/ORD-[A-Z0-9-]+/i)?.[0]?.toUpperCase();
  const isOrderStatusIntent =
    Boolean(explicitOrderCode) ||
    /(?:don hang|don vua dat|don gan nhat|don cua toi).*(?:toi dau|trang thai|xong chua|dang lam|kiem tra|tra cuu)|(?:trang thai|kiem tra|theo doi).*don/.test(
      norm
    );
  if (isOrderStatusIntent) {
    const uid = await resolveUserId(ctx.userId);
    const order = explicitOrderCode
      ? await getOrderByCode(explicitOrderCode)
      : uid
      ? await getLastOrderedItemsForUser(uid)
      : null;

    if (!order) {
      return {
        status: "NEEDS_CLARIFICATION",
        intent: "ORDER_STATUS",
        actions: [],
        warnings: [],
        clarification_question: null,
        assistant_reply:
          "Hiện bạn chưa có đơn gọi món nào trong hệ thống. Bạn muốn chọn món ngay bây giờ không ạ?",
      };
    }

    const statusVi = ORDER_STATUS_VI[order.status] ?? order.status;
    return {
      status: "READY_TO_CONFIRM",
      intent: "ORDER_STATUS",
      actions: [],
      warnings: [],
      clarification_question: null,
      order_status_card: {
        orderCode: order.orderCode,
        status: order.status,
        totalAmount: order.totalAmount,
        tableCode: order.table?.tableCode ?? null,
        allergenNote: order.allergenNote,
        items: order.items.map((it) => ({
          name: it.itemNameSnapshot,
          quantity: it.quantity,
          unitPrice: it.unitPriceSnapshot,
          itemNote: it.itemNote,
        })),
      },
      assistant_reply: `Đơn ${order.orderCode}${order.table ? ` (Bàn ${order.table.tableCode})` : ""} hiện đang ở trạng thái: ${statusVi}. Tổng tiền: ${formatVnd(order.totalAmount)} (${order.items.map((i) => `${i.quantity} ${i.itemNameSnapshot}`).join(", ")}).`,
    };
  }

  // ===========================================================================
  // 4. TABLE AVAILABILITY CHECK & HUMAN-IN-THE-LOOP RESERVATION BOOKING
  // ===========================================================================
  const rawLower = ctx.message.toLowerCase();
  const hasExplicitTableAccent = /\bbàn\b/.test(rawLower);
  const hasNonTableBanAccent = /\b(?:bán|bạn|bản)\b/.test(rawLower);
  const hasContextualUnaccentedTable =
    /(?:dat|giu|con|co|kiem tra|xem|book|chon|tim|so do)\s+ban\b|\bban\s+(?:trong|vip|ngoai troi|trong nha|san vuon|an|\d+)\b/.test(
      norm
    );
  const mentionsTable =
    hasExplicitTableAccent ||
    /dat cho|phong vip|ban trong|giu ban/.test(norm) ||
    (!hasNonTableBanAccent && hasContextualUnaccentedTable);
  const isPolicyAboutCancel =
    /huy ban.*(?:truoc|bao lau)|giu ban bao lau|bao nhieu ban.*(?:lien he|dam phan|toi da)|toi da bao nhieu ban/.test(
      norm
    );
  if (mentionsTable && !isPolicyAboutCancel) {
    const params = extractReservationParams(norm);
    const policy = await getEffectiveReservationPolicy();

    // Hard Policy Guardrail: requests exceeding maxOnlineTables / maxOnlineGuests MUST negotiate with the store
    if (
      params.tableCount > policy.maxOnlineTables ||
      params.guestCount > policy.maxOnlineGuests ||
      params.asksFullVenue
    ) {
      const requestedTables = params.asksFullVenue
        ? Math.max(params.tableCount, policy.maxOnlineTables + 1)
        : params.tableCount;
      return {
        status: "NEEDS_CLARIFICATION",
        intent: "RESERVATION_BOOK",
        actions: [],
        warnings: [
          `Đặt online tối đa ${policy.maxOnlineTables} bàn (≤ ${policy.maxOnlineGuests} khách). Cần liên hệ trực tiếp cửa hàng để đàm phán sắp xếp bàn.`,
        ],
        clarification_question: null,
        available_tables: [],
        app_effects: [
          {
            type: "REQUIRE_STORE_CONTACT",
            applied: false,
            requested_tables: requestedTables,
            requested_guests: params.guestCount,
            max_online_tables: policy.maxOnlineTables,
            max_online_guests: policy.maxOnlineGuests,
            hotline: policy.hotline,
            support_phone: policy.supportPhone,
            href: "/lien-he?topic=group",
            label: "Liên hệ cửa hàng đàm phán đặt bàn",
          },
        ],
        assistant_reply: buildStoreNegotiationMessage({
          policy,
          requestedTables,
          requestedGuests: params.guestCount,
        }),
      };
    }

    const isBookingAction =
      /(?:dat ban|giu ban|dat cho|book ban|dat phong|dat\s+\d+\s+ban)/.test(norm) &&
      !/con ban.*khong|co ban trong.*khong|kiem tra/.test(norm);
    const avail = await checkAvailability({
      date: params.date,
      time: params.time,
      guestCount: params.guestCount,
      tableCount: params.tableCount,
      area: params.area,
    });

    if (isBookingAction) {
      if (avail.availableTables.length === 0) {
        return {
          status: "NEEDS_CLARIFICATION",
          intent: "RESERVATION_BOOK",
          actions: [],
          warnings: [],
          clarification_question: null,
          available_tables: [],
          assistant_reply:
            avail.suggestedSlots.length > 0
              ? `Khung ${params.time} ngày ${params.date} cho ${params.guestCount} khách hiện đã kín bàn. Bạn có muốn đổi sang khung trống gần nhất: ${avail.suggestedSlots.join(", ")} không ạ?`
              : `Khung ${params.time} ngày ${params.date} hiện đã kín bàn phù hợp cho ${params.guestCount} khách. Bạn thử chọn khung giờ hoặc ngày khác nhé!`,
        };
      }

      const best = avail.availableTables[0];
      return {
        status: "READY_TO_CONFIRM",
        intent: "RESERVATION_BOOK",
        actions: [],
        warnings: [],
        clarification_question: null,
        available_tables: avail.availableTables.slice(0, 6).map((t) => ({
          id: t.id,
          tableCode: t.tableCode,
          capacity: t.capacity,
          area: t.area,
          label: t.label,
        })),
        app_effects: [
          {
            type: "BOOK_TABLE",
            applied: false, // Human-in-the-loop: customer clicks Confirm to lock table in DB
            table_id: best.id,
            table_code: best.tableCode,
            area: best.area,
            capacity: best.capacity,
            date: params.date,
            time: params.time,
            guest_count: params.guestCount,
          },
        ],
        assistant_reply: `Mình đã tìm thấy Bàn ${best.tableCode} (${best.capacity} ghế · ${best.label}) còn trống lúc ${params.time} ngày ${params.date} cho ${params.guestCount} khách (giữ bàn 120 phút). Bạn bấm "Xác nhận đặt bàn" bên dưới để chốt nhé!`,
      };
    }

    // Availability Inquiry (RESERVATION_CHECK)
    return {
      status: "READY_TO_CONFIRM",
      intent: "RESERVATION_CHECK",
      actions: [],
      warnings: [],
      clarification_question: null,
      available_tables: avail.availableTables.map((t) => ({
        id: t.id,
        tableCode: t.tableCode,
        capacity: t.capacity,
        area: t.area,
        label: t.label,
      })),
      assistant_reply:
        avail.availableTables.length > 0
          ? `Lúc ${params.time} ngày ${params.date} cho ${params.guestCount} khách, nhà hàng hiện còn ${avail.availableTables.length} bàn trống: ${avail.availableTables
              .slice(0, 6)
              .map((t) => `${t.tableCode} (${t.capacity} ghế)`)
              .join(", ")}. Bạn muốn mình giữ bàn nào ạ?`
          : `Khung ${params.time} ngày ${params.date} hiện đã kín bàn cho ${params.guestCount} khách.${avail.suggestedSlots.length > 0 ? ` Khung giờ lân cận còn trống: ${avail.suggestedSlots.join(", ")}.` : ""}`,
    };
  }

  // ===========================================================================
  // 5. CART QUERY & CLEAR CART ("Giỏ hàng có gì?", "Xóa sạch giỏ hàng đi")
  // ===========================================================================
  if (/(?:xoa sach|xoa het|lam trong|huy het).*gio/.test(norm)) {
    return {
      status: "READY_TO_CONFIRM",
      intent: "CART_QUERY",
      actions: [],
      warnings: [],
      clarification_question: null,
      app_effects: [{ type: "CLEAR_CART", applied: true }],
      assistant_reply: "Mình đã làm trống toàn bộ giỏ hàng giúp bạn rồi nhé!",
    };
  }
  if (/(?:gio hang|trong gio).*(?:co gi|bao nhieu|xem)|xem gio hang/.test(norm)) {
    if (ctx.currentCart.length === 0) {
      return {
        status: "READY_TO_CONFIRM",
        intent: "CART_QUERY",
        actions: [],
        warnings: [],
        clarification_question: null,
        assistant_reply: "Giỏ hàng hiện đang trống. Bạn muốn mình gợi ý món ngon hay gọi món luôn không ạ?",
      };
    }
    return {
      status: "READY_TO_CONFIRM",
      intent: "CART_QUERY",
      actions: [],
      warnings: [],
      clarification_question: null,
      assistant_reply: `Giỏ hàng hiện có: ${ctx.currentCart.map((c) => `${c.quantity} × ${c.name}`).join(", ")}. Bạn có thể bấm vào Giỏ hàng để gửi đơn xuống bếp ngay!`,
    };
  }

  // ===========================================================================
  // 6. IN-CHAT SMART RECOMMENDATIONS ("Gợi ý bữa tối 2 người dưới 250k không cay")
  // ===========================================================================
  const isRecommendInChat =
    /goi y|tu van|nen an gi|an gi ngon|de xuat mon|combo.*(?:nguoi|duoi|tam)/.test(norm);
  if (isRecommendInChat) {
    const guestCount = extractGuestCount(norm);
    const budget = extractBudget(norm);
    const rec = await ctx.runRecommender({
      guestCount,
      budget,
      tasteQuery: ctx.message,
      excludeAllergens: ctx.excludeAllergens,
      userId: ctx.userId,
    });
    const byId = new Map(ctx.allMenuItems.map((m) => [m.id, m]));
    const refDishes = rec.recommendations
      .map((r) => byId.get(r.item_id))
      .filter((x): x is MenuItemWithAllergens => Boolean(x))
      .map(toReferencedDish);

    return {
      status: "READY_TO_CONFIRM",
      intent: "RECOMMEND",
      actions: rec.recommendations.map((r) => ({
        type: "ADD",
        item_id: r.item_id,
        name: r.name,
        quantity: r.suggested_qty,
        unit_price: r.unit_price,
        image_url: byId.get(r.item_id)?.imageUrl ?? "",
        note: "",
      })),
      warnings: [],
      clarification_question: null,
      estimated_delta_total: rec.estimated_total,
      referenced_dishes: refDishes,
      assistant_reply: `${rec.summary} Mình đề xuất: ${rec.recommendations
        .map((r) => `${r.suggested_qty} ${r.name} (${formatVnd(r.unit_price)})`)
        .join(", ")} — Tổng dự kiến ${formatVnd(rec.estimated_total)}. ${rec.safety_note}`,
    };
  }

  // ===========================================================================
  // 6.5. MEMBERSHIP TIER & YUM REWARDS INQUIRY (Bạc · Vàng · Kim Cương)
  // ===========================================================================
  const isLoyaltyInquiry =
    /hang thanh vien|diem yum|yum rewards|bac.*vang.*kim cuong|uu dai hang|tich diem|(?:len|nang) hang|(?:toi|minh).*(?:hang gi|hang nao|bao nhieu diem)|hang (?:bac|vang|kim cuong)/.test(
      norm
    );
  if (isLoyaltyInquiry) {
    const targetUserId = ctx.userId ?? (await getDefaultDemoCustomerProfile())?.id;
    const history = targetUserId ? await getCustomerHistory(targetUserId) : null;
    const loyalty = history?.loyalty ?? computeLoyaltySummary([]);
    const tierSummary = MEMBERSHIP_TIERS.map(
      (t) =>
        `${t.label} (${t.maxPoints !== null ? `${t.minPoints}-${t.maxPoints}` : `${t.minPoints}+`} điểm: giảm ${t.discountPercent}%, tích x${t.earnMultiplier})`
    ).join("; ");

    return {
      status: "READY_TO_CONFIRM",
      intent: "LOYALTY_INFO",
      actions: [],
      warnings: [],
      clarification_question: null,
      assistant_reply: `Bạn hiện đang ở ${loyalty.tierLabel} với ${loyalty.confirmedPoints} điểm Yum đã xác nhận${
        loyalty.pendingPoints > 0
          ? ` (và ${loyalty.pendingPoints} điểm chờ duyệt từ đơn đang xử lý)`
          : ""
      }. Quyền lợi hiện tại: ${
        loyalty.discountPercent > 0
          ? `giảm tự động ${loyalty.discountPercent}% mọi hóa đơn & nhân x${loyalty.earnMultiplier} điểm thưởng`
          : `tích x${loyalty.earnMultiplier} điểm (cần thêm ${loyalty.pointsToNextTier} điểm đã hoàn tất để lên Hạng ${loyalty.nextTierName})`
      }. Bảng hạng Yum Rewards: ${tierSummary}.`,
    };
  }

  // ===========================================================================
  // 7. RESTAURANT INFO & POLICY FAQ (Hours, Address, Payment, Cancel Policy)
  // ===========================================================================
  const isRestaurantFaq =
    /may gio|gio mo cua|dong cua|dia chi|o dau|chi nhanh|co so|hotline|lien he|thanh toan|chuyen khoan|momo|vietqr|quet the|huy ban.*truoc|giu ban bao lau|bao nhieu ban.*(?:lien he|dam phan|toi da)|toi da bao nhieu ban/.test(
      norm
    );
  if (isRestaurantFaq) {
    const policy = await getEffectiveReservationPolicy();
    const parts: string[] = [];
    if (/may gio|gio mo cua|dong cua/.test(norm)) {
      parts.push("SmartDine mở cửa phục vụ từ 09:00 – 22:00 tất cả các ngày trong tuần.");
    }
    if (/dia chi|o dau|chi nhanh|co so|hotline|lien he/.test(norm)) {
      parts.push(
        `Địa chỉ: CS1 tại 108 Lý Thường Kiệt, Hoàn Kiếm, Hà Nội & CS4 tại 28 Nguyễn Huệ, Quận 1, TP.HCM · Hotline: ${policy.hotline} (${policy.supportPhone}).`
      );
    }
    if (/thanh toan|chuyen khoan|momo|vietqr|quet the/.test(norm)) {
      parts.push(
        "Về thanh toán: Hiện nhà hàng áp dụng thanh toán trực tiếp tại quầy sau khi dùng bữa (chưa tích hợp thanh toán online trên ứng dụng)."
      );
    }
    if (/huy ban|giu ban|bao nhieu ban|toi da bao nhieu/.test(norm)) {
      parts.push(
        `Chính sách đặt bàn: Mỗi lượt giữ bàn kéo dài 120 phút, tự hủy miễn phí trước giờ đến tối thiểu 60 phút. Đặt trực tuyến tối đa ${policy.maxOnlineTables} bàn (≤ ${policy.maxOnlineGuests} khách) mỗi khung giờ; từ ${policy.maxOnlineTables + 1} bàn trở lên vui lòng liên hệ trực tiếp cửa hàng qua Hotline ${policy.hotline} để đàm phán sắp xếp ghép bàn.`
      );
    }
    if (parts.length === 0) {
      parts.push(
        `Nhà hàng SmartDine mở cửa 09:00 – 22:00 (Hotline ${policy.hotline}), giữ bàn 120 phút, đặt online tối đa ${policy.maxOnlineTables} bàn và thanh toán trực tiếp tại quầy.`
      );
    }
    return {
      status: "READY_TO_CONFIRM",
      intent: "RESTAURANT_INFO",
      actions: [],
      warnings: [],
      clarification_question: null,
      assistant_reply: parts.join(" "),
    };
  }

  // ===========================================================================
  // 8. MENU AVAILABILITY & DISH Q&A ("Nhà hàng có món X không?", "Giá bao nhiêu?", "Có cay không?")
  // ===========================================================================
  const isExplicitOrderStart = /^(?:cho|lay|them|dat|doi|bo|xoa|huy|bot)\b/.test(norm);
  const isMenuQa =
    !isExplicitOrderStart &&
    /(?:nha hang|quan|ben minh|menu|thuc don|o day).*(?:co|ban)|co mon\b.*\bkhong\b|\bco\b.+\bkhong\b|gia bao nhieu|bao nhieu tien|co cay khong|co di ung|co chua\b|mon gi ngon|co nhung mon/.test(
      norm
    );
  if (isMenuQa) {
    // Check category / dietary question first (only generic category asks, never specific missing dishes like "bún đậu mắm tôm")
    const asksVegList = /mon chay|do chay/.test(norm);
    const asksPhoBunList =
      /(?:mon\s+)?(?:pho|bun)\s+(?:nao|gi)\b|(?:cac|nhung)\s+mon\s+(?:pho|bun)\b|\bpho\s*(?:va|&)\s*bun\b/.test(
        norm
      );
    const asksComMiList =
      /(?:mon\s+)?(?:com|mi)\s+(?:nao|gi)\b|(?:cac|nhung)\s+mon\s+(?:com|mi)\b|\bcom\s*(?:va|&)\s*mi\b/.test(
        norm
      );
    const asksAppetizerList =
      /\bkhai vi\b|(?:mon\s+)?(?:goi|nom|sup|salad)\s+(?:nao|gi)\b|(?:cac|nhung)\s+mon\s+(?:goi|khai vi)\b/.test(
        norm
      );
    const asksDrinkList = /\b(?:do uong|nuoc uong)\b|(?:tra|nuoc|ca phe)\s+(?:gi|nao)\b/.test(norm);
    const asksHotpotList =
      /(?:mon\s+)?(?:lau|nuong)\s+(?:nao|gi)\b|(?:cac|nhung)\s+mon\s+(?:lau|nuong)\b|\blau\s*(?:va|&)\s*nuong\b|\bdo nuong\b/.test(
        norm
      );
    const asksDessertList = /\btrang mieng\b|(?:mon\s+)?che\s+(?:nao|gi)\b/.test(norm);
    const matchedDishes = findMatchingDishesInText(norm, ctx.allMenuItems);

    if (matchedDishes.length > 0) {
      const dish = matchedDishes[0];
      const violated = dish.allergens.filter((a) => excludedSet.has(a.code.toLowerCase()));
      const allergenNames = dish.allergens.map((a) => a.nameVi.split(" (")[0]).join(", ");
      const spicyLabel = SPICY_NAMES[dish.spicyLevel] ?? "Không cay";

      if (!dish.isAvailable) {
        const sameCatAlts = safeAvailable
          .filter((m) => m.categorySlug === dish.categorySlug && m.id !== dish.id)
          .slice(0, 3);
        const fallbackAlts = sameCatAlts.length > 0 ? sameCatAlts : safeAvailable.slice(0, 3);
        return {
          status: "READY_TO_CONFIRM",
          intent: "MENU_QA",
          actions: [],
          warnings:
            violated.length > 0
              ? [`Lưu ý dị ứng: ${dish.name} chứa ${violated.map((v) => v.nameVi).join(", ")}.`]
              : [],
          clarification_question: null,
          referenced_dishes: fallbackAlts.map(toReferencedDish),
          assistant_reply: `Nhà hàng có món ${dish.name} (${formatVnd(dish.price)}) nhưng hiện món này đang tạm hết ạ.${
            violated.length > 0 ? ` Ngoài ra món có chứa ${allergenNames} trùng hồ sơ dị ứng của bạn.` : ""
          } Bạn tham khảo các món đang sẵn sàng và an toàn bên dưới nhé: ${fallbackAlts.map((a) => `${a.name} (${formatVnd(a.price)})`).join(", ")}.`,
        };
      }

      const safetySentence =
        violated.length > 0
          ? `Lưu ý quan trọng: Món này có chứa ${violated.map((v) => v.nameVi).join(", ")} (trùng với hồ sơ dị ứng của bạn) nên bạn cân nhắc tránh nhé!`
          : dish.allergens.length > 0
          ? `Thành phần lưu ý: ${allergenNames} (không trùng hồ sơ dị ứng hiện tại của bạn).`
          : "Món hoàn toàn an toàn, không chứa 8 nhóm chất gây dị ứng phổ biến.";

      return {
        status: "READY_TO_CONFIRM",
        intent: "MENU_QA",
        actions: [],
        warnings: violated.length > 0 ? [safetySentence] : [],
        clarification_question: null,
        referenced_dishes: [toReferencedDish(dish)],
        assistant_reply: `Có ạ! SmartDine hiện đang phục vụ ${dish.name} (nhóm ${dish.categoryName}) với giá ${formatVnd(dish.price)} (${spicyLabel}). ${dish.description} ${safetySentence}`,
      };
    }

    if (
      asksVegList ||
      asksPhoBunList ||
      asksComMiList ||
      asksAppetizerList ||
      asksDrinkList ||
      asksHotpotList ||
      asksDessertList
    ) {
      let subset = safeAvailable;
      let label = "thực đơn an toàn";
      if (asksVegList) {
        subset = safeAvailable.filter((m) => m.isVegetarian && m.categorySlug !== "do-uong");
        label = "món chay";
      } else if (asksPhoBunList) {
        subset = safeAvailable.filter((m) => m.categorySlug === "pho-bun");
        label = "món Phở & Bún";
      } else if (asksComMiList) {
        subset = safeAvailable.filter((m) => m.categorySlug === "com-mi");
        label = "món Cơm & Mì";
      } else if (asksAppetizerList) {
        subset = safeAvailable.filter((m) => m.categorySlug === "khai-vi");
        label = "món Khai vị & Gỏi";
      } else if (asksDrinkList) {
        subset = safeAvailable.filter((m) => m.categorySlug === "do-uong");
        label = "đồ uống";
      } else if (asksHotpotList) {
        subset = safeAvailable.filter((m) => m.categorySlug === "lau-nuong");
        label = "lẩu & nướng";
      } else if (asksDessertList) {
        subset = safeAvailable.filter((m) => m.categorySlug === "trang-mieng");
        label = "tráng miệng";
      }
      const picks = subset.slice(0, 4);
      return {
        status: "READY_TO_CONFIRM",
        intent: "MENU_QA",
        actions: [],
        warnings: [],
        clarification_question: null,
        referenced_dishes: picks.map(toReferencedDish),
        assistant_reply: `SmartDine hiện có các ${label} phù hợp và an toàn cho bạn: ${picks.map((p) => `${p.name} (${formatVnd(p.price)})`).join(", ")}. Bạn bấm "+" để thêm nhanh vào giỏ nhé!`,
      };
    }

    // Dish explicitly asked about is NOT on the menu (e.g., "bún đậu mắm tôm", "pizza", "sushi")
    const bestSafeAlternatives = safeAvailable
      .filter(
        (m) =>
          m.categorySlug === "pho-bun" ||
          m.categorySlug === "com-mi" ||
          m.categorySlug === "khai-vi"
      )
      .slice(0, 3);
    const alts = bestSafeAlternatives.length > 0 ? bestSafeAlternatives : safeAvailable.slice(0, 3);
    return {
      status: "READY_TO_CONFIRM",
      intent: "MENU_QA",
      actions: [],
      warnings: [],
      clarification_question: null,
      referenced_dishes: alts.map(toReferencedDish),
      assistant_reply: `Hiện nhà hàng SmartDine chưa có món bạn hỏi trong thực đơn ạ. Thay vào đó, bạn thử các món đặc trưng đang sẵn sàng và an toàn tuyệt đối với khẩu vị của bạn nhé: ${alts.map((a) => `${a.name} (${formatVnd(a.price)})`).join(", ")}!`,
    };
  }

  return null;
}

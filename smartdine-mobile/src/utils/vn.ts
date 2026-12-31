import type { Category, MenuItem } from "../types";

export function normalizeVietnamese(input: string): string {
  return input
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "d")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

export function formatVnd(amount: number): string {
  return `${Math.round(amount).toLocaleString("vi-VN")}đ`;
}

function extractWords(input: string): string[] {
  return input
    .normalize("NFC")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .split(/\s+/)
    .filter(Boolean);
}

function tokenMatchesDish(token: string, normWords: string[], rawWords: string[]): boolean {
  const normToken = normalizeVietnamese(token);
  const rawLower = token.toLowerCase();
  if (normToken !== rawLower) {
    return rawWords.includes(rawLower);
  }
  if (normWords.includes(normToken)) return true;
  return normToken.length >= 4 && normWords.some((w) => w.startsWith(normToken));
}

export function matchesDishQuery(item: MenuItem, rawQuery: string): boolean {
  const qNorm = normalizeVietnamese(rawQuery);
  if (!qNorm) return true;

  const rawText = `${item.name} ${item.description} ${(item.tasteTags ?? []).join(" ")}`;
  const rawWords = extractWords(rawText);
  const normWords = extractWords(normalizeVietnamese(rawText));

  const queryTokens = extractWords(rawQuery);
  if (queryTokens.length > 0 && queryTokens.every((t) => tokenMatchesDish(t, normWords, rawWords))) {
    return true;
  }
  return normalizeVietnamese(item.categoryName) === qNorm;
}

export function filterAndAnalyzeMenu(params: {
  items: MenuItem[];
  categories: Category[];
  query: string;
  activeCategory: string;
  favoritesOnly?: boolean;
  favoriteIds?: number[];
}) {
  const favSet = params.favoritesOnly ? new Set(params.favoriteIds ?? []) : null;
  const baseItems = favSet ? params.items.filter((i) => favSet.has(i.id)) : params.items;

  const trimmedQuery = params.query.trim();
  const queryMatchedItems = trimmedQuery
    ? baseItems.filter((it) => matchesDishQuery(it, trimmedQuery))
    : baseItems;

  const bySlug: Record<string, number> = {};
  for (const cat of params.categories) {
    bySlug[cat.slug] = 0;
  }
  for (const it of queryMatchedItems) {
    bySlug[it.categorySlug] = (bySlug[it.categorySlug] ?? 0) + 1;
  }

  const isAll = params.activeCategory === "all";
  const categoryOnlyItems = isAll
    ? baseItems
    : baseItems.filter((it) => it.categorySlug === params.activeCategory);
  const visibleItems = isAll
    ? queryMatchedItems
    : queryMatchedItems.filter((it) => it.categorySlug === params.activeCategory);
  const otherCategoryMatches =
    !isAll && trimmedQuery
      ? queryMatchedItems.filter((it) => it.categorySlug !== params.activeCategory)
      : [];

  return {
    visibleItems,
    queryMatchedItems,
    categoryOnlyItems,
    otherCategoryMatches,
    categoryCounts: { all: queryMatchedItems.length, bySlug },
  };
}

export function resolveCategoryAfterSearchChange(params: {
  items: MenuItem[];
  nextQuery: string;
  activeCategory: string;
  favoritesOnly?: boolean;
  favoriteIds?: number[];
}): { nextCategory: string; autoExpandedFrom: string | null } {
  const trimmed = params.nextQuery.trim();
  if (!trimmed || params.activeCategory === "all") {
    return { nextCategory: params.activeCategory, autoExpandedFrom: null };
  }
  const favSet = params.favoritesOnly ? new Set(params.favoriteIds ?? []) : null;
  const baseItems = favSet ? params.items.filter((i) => favSet.has(i.id)) : params.items;
  const allMatches = baseItems.filter((it) => matchesDishQuery(it, trimmed));
  if (allMatches.length === 0) {
    return { nextCategory: params.activeCategory, autoExpandedFrom: null };
  }
  if (allMatches.some((it) => it.categorySlug === params.activeCategory)) {
    return { nextCategory: params.activeCategory, autoExpandedFrom: null };
  }
  return { nextCategory: "all", autoExpandedFrom: params.activeCategory };
}

export const DEFAULT_KITCHEN_SUGGESTIONS = [
  "Không đậu phộng",
  "Không hải sản",
  "Không hành ngò",
  "Ít dầu mỡ",
  "Không mì chính",
];

const ALLERGEN_NOTE_PATTERNS: { code: string; keywords: string[]; rawKeywords?: string[] }[] = [
  { code: "peanut", keywords: ["dau phong", "lac"] },
  { code: "shellfish", keywords: ["hai san", "tom", "cua", "muc", "ngheu", "hau"], rawKeywords: ["sò", "ốc"] },
  { code: "dairy", keywords: ["sua", "pho mai", "kem tuoi"], rawKeywords: ["bơ"] },
  { code: "egg", keywords: ["trung"] },
  { code: "soy", keywords: ["dau nanh", "dau hu", "xi dau"] },
  { code: "gluten", keywords: ["gluten", "lua mi", "bot mi"] },
  { code: "sesame", keywords: ["dau me", "sot me", "vung"], rawKeywords: ["mè"] },
  { code: "fish", keywords: ["nuoc mam", "mam tom", "di ung ca", "khong ca"], rawKeywords: ["cá"] },
];

export function inferAllergensFromKitchenNote(note: string): string[] {
  const cleanNorm = normalizeVietnamese(note)
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
  const norm = ` ${cleanNorm} `;
  const raw = ` ${note.normalize("NFC").toLowerCase()} `;
  if (!cleanNorm) return [];
  const found: string[] = [];
  for (const entry of ALLERGEN_NOTE_PATTERNS) {
    const matchedNorm = entry.keywords.some((kw) => norm.includes(` ${kw} `));
    const matchedRaw = (entry.rawKeywords ?? []).some((rw) =>
      new RegExp(`(^|[\\s,.])${rw}($|[\\s,.])`, "i").test(raw)
    );
    if (matchedNorm || matchedRaw) {
      found.push(entry.code);
    }
  }
  return [...new Set(found)];
}

export function appendKitchenSuggestion(current: string, chip: string): string {
  const trimmed = current.trim();
  if (!trimmed) return chip;
  if (normalizeVietnamese(trimmed).includes(normalizeVietnamese(chip))) {
    return trimmed;
  }
  return `${trimmed.replace(/[,\s]+$/, "")}, ${chip}`;
}

export const BEST_SELLER_NAMES = new Set([
  "Phở bò tái nạm",
  "Bún chả Hà Nội",
  "Cơm tấm sườn bì chả",
  "Lẩu gà lá é (nồi nhỏ 2 người)",
  "Gỏi ngó sen tôm thịt",
  "Trà đào cam sả",
]);

export function getDishRating(id: number): string {
  const ratings = ["4.9", "4.8", "4.7", "4.9", "4.6", "4.8"];
  return ratings[id % ratings.length];
}

import { normalizeVietnamese } from "./vn-text";

export interface SearchableDish {
  id: number;
  categoryName: string;
  categorySlug: string;
  name: string;
  description: string;
  tasteTags?: string[];
  spicyLevel: number;
  isVegetarian: boolean;
}

export interface CategoryLike {
  slug: string;
  name: string;
}

export interface MenuFilterInput<T extends SearchableDish> {
  items: T[];
  categories: CategoryLike[];
  query: string;
  activeCategory: string;
  vegOnly?: boolean;
  noSpicyOnly?: boolean;
  favoritesOnly?: boolean;
  favoriteIds?: number[];
}

export interface MenuFilterResult<T extends SearchableDish> {
  visibleItems: T[];
  queryMatchedItems: T[];
  categoryOnlyItems: T[];
  otherCategoryMatches: T[];
  categoryCounts: {
    all: number;
    bySlug: Record<string, number>;
  };
  fullCategoryCounts: {
    all: number;
    bySlug: Record<string, number>;
  };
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
  const hasVietnameseDiacritic = normToken !== rawLower;

  if (hasVietnameseDiacritic) {
    // When the user explicitly typed Vietnamese diacritics (e.g. "phở" or "trà"),
    // require exact accented word equality so "phở" never matches "đậu phộng" and "trà" never matches "trái".
    return rawWords.includes(rawLower);
  }

  if (normWords.includes(normToken)) return true;

  // Allow prefix completion only for longer unaccented tokens (>= 4 chars, e.g. "cara" -> "caramel")
  // so short syllables like "pho", "cha", "tra" never leak into "phong", "chay", "trai".
  return normToken.length >= 4 && normWords.some((w) => w.startsWith(normToken));
}

/**
 * Matches a dish against a search query using Vietnamese word-aware & diacritic-smart
 * matching on dish name, description, and taste tags (plus exact category phrase match).
 * Prevents substring false positives (e.g. "phở" matching "đậu phộng" / "Bún", or "chả" matching "chay").
 */
export function matchesDishQuery(item: SearchableDish, rawQuery: string): boolean {
  const qNorm = normalizeVietnamese(rawQuery);
  if (!qNorm) return true;

  const rawText = `${item.name} ${item.description} ${(item.tasteTags ?? []).join(" ")}`;
  const rawWords = extractWords(rawText);
  const normWords = extractWords(normalizeVietnamese(rawText));

  const queryTokens = extractWords(rawQuery);
  if (
    queryTokens.length > 0 &&
    queryTokens.every((t) => tokenMatchesDish(t, normWords, rawWords))
  ) {
    return true;
  }

  // Allow typing an exact category title such as "đồ uống" or "tráng miệng".
  return normalizeVietnamese(item.categoryName) === qNorm;
}

function applyDietaryFilters<T extends SearchableDish>(
  items: T[],
  options: {
    vegOnly?: boolean;
    noSpicyOnly?: boolean;
    favoritesOnly?: boolean;
    favoriteIds?: number[];
  }
): T[] {
  const favSet = options.favoritesOnly ? new Set(options.favoriteIds ?? []) : null;
  return items.filter((item) => {
    if (options.vegOnly && !item.isVegetarian) return false;
    if (options.noSpicyOnly && item.spicyLevel > 0) return false;
    if (favSet && !favSet.has(item.id)) return false;
    return true;
  });
}

function countByCategory<T extends SearchableDish>(
  items: T[],
  categories: CategoryLike[]
): { all: number; bySlug: Record<string, number> } {
  const bySlug: Record<string, number> = {};
  for (const cat of categories) {
    bySlug[cat.slug] = 0;
  }
  for (const item of items) {
    bySlug[item.categorySlug] = (bySlug[item.categorySlug] ?? 0) + 1;
  }
  return { all: items.length, bySlug };
}

/**
 * Computes consistent search results, live per-category counts, and cross-category
 * fallback matches so combining search + category filter never silently shows an unexplained void.
 */
export function filterAndAnalyzeMenu<T extends SearchableDish>(
  input: MenuFilterInput<T>
): MenuFilterResult<T> {
  const dietaryItems = applyDietaryFilters(input.items, input);
  const fullCategoryCounts = countByCategory(dietaryItems, input.categories);

  const trimmedQuery = input.query.trim();
  const queryMatchedItems = trimmedQuery
    ? dietaryItems.filter((item) => matchesDishQuery(item, trimmedQuery))
    : dietaryItems;

  const categoryCounts = countByCategory(queryMatchedItems, input.categories);

  const isAll = input.activeCategory === "all";
  const categoryOnlyItems = isAll
    ? dietaryItems
    : dietaryItems.filter((item) => item.categorySlug === input.activeCategory);

  const visibleItems = isAll
    ? queryMatchedItems
    : queryMatchedItems.filter((item) => item.categorySlug === input.activeCategory);

  const otherCategoryMatches =
    !isAll && trimmedQuery
      ? queryMatchedItems.filter((item) => item.categorySlug !== input.activeCategory)
      : [];

  return {
    visibleItems,
    queryMatchedItems,
    categoryOnlyItems,
    otherCategoryMatches,
    categoryCounts,
    fullCategoryCounts,
  };
}

/**
 * When a user types into the global search box while currently viewing a category tab that has
 * 0 matches for that keyword (while other categories do match), automatically switches to "all"
 * so searching always finds dishes across the menu instead of getting trapped in a wrong category.
 */
export function resolveCategoryAfterSearchChange<T extends SearchableDish>(params: {
  items: T[];
  nextQuery: string;
  activeCategory: string;
  vegOnly?: boolean;
  noSpicyOnly?: boolean;
  favoritesOnly?: boolean;
  favoriteIds?: number[];
}): { nextCategory: string; autoExpandedFrom: string | null } {
  const trimmed = params.nextQuery.trim();
  if (!trimmed || params.activeCategory === "all") {
    return { nextCategory: params.activeCategory, autoExpandedFrom: null };
  }

  const dietaryItems = applyDietaryFilters(params.items, params);
  const allMatches = dietaryItems.filter((item) => matchesDishQuery(item, trimmed));
  if (allMatches.length === 0) {
    return { nextCategory: params.activeCategory, autoExpandedFrom: null };
  }

  const inCategory = allMatches.some((item) => item.categorySlug === params.activeCategory);
  if (inCategory) {
    return { nextCategory: params.activeCategory, autoExpandedFrom: null };
  }

  return { nextCategory: "all", autoExpandedFrom: params.activeCategory };
}

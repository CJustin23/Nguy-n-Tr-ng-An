import { prisma } from "@/lib/db";
import { matchesDishQuery } from "@/lib/menu-filter";

export interface AllergenDto {
  id: number;
  code: string;
  nameVi: string;
  severityNote: string;
}

export interface MenuItemWithAllergens {
  id: number;
  categoryId: number;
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
  allergens: AllergenDto[];
}

export interface MenuFilterParams {
  query?: string;
  categorySlug?: string;
  maxPrice?: number;
  maxSpicy?: number;
  vegetarianOnly?: boolean;
  excludeAllergens?: string[];
  onlyAvailable?: boolean;
}

function parseJsonArray(raw: string): string[] {
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}

function mapMenuItem(row: {
  id: number;
  categoryId: number;
  name: string;
  description: string;
  price: number;
  imageUrl: string;
  spicyLevel: number;
  tasteTags: string;
  isVegetarian: boolean;
  isAvailable: boolean;
  category: { name: string; slug: string };
  allergens: { allergen: AllergenDto }[];
}): MenuItemWithAllergens {
  return {
    id: row.id,
    categoryId: row.categoryId,
    categoryName: row.category.name,
    categorySlug: row.category.slug,
    name: row.name,
    description: row.description,
    price: row.price,
    imageUrl: row.imageUrl,
    spicyLevel: row.spicyLevel,
    tasteTags: parseJsonArray(row.tasteTags),
    isVegetarian: row.isVegetarian,
    isAvailable: row.isAvailable,
    allergens: row.allergens.map((a) => a.allergen),
  };
}

export async function listCategories() {
  return prisma.category.findMany({
    where: { isActive: true },
    orderBy: { displayOrder: "asc" },
  });
}

export async function listAllergens() {
  return prisma.allergen.findMany({ orderBy: { id: "asc" } });
}

export async function listMenu(filters: MenuFilterParams = {}): Promise<MenuItemWithAllergens[]> {
  const excluded = (filters.excludeAllergens ?? [])
    .map((c) => c.trim().toLowerCase())
    .filter(Boolean);

  const rows = await prisma.menuItem.findMany({
    where: {
      ...(filters.onlyAvailable ? { isAvailable: true } : {}),
      ...(filters.vegetarianOnly ? { isVegetarian: true } : {}),
      ...(filters.maxPrice !== undefined ? { price: { lte: filters.maxPrice } } : {}),
      ...(filters.maxSpicy !== undefined ? { spicyLevel: { lte: filters.maxSpicy } } : {}),
      ...(filters.categorySlug && filters.categorySlug !== "all"
        ? { category: { slug: filters.categorySlug } }
        : {}),
      ...(excluded.length > 0
        ? {
            allergens: {
              none: {
                allergen: {
                  code: { in: excluded },
                },
              },
            },
          }
        : {}),
    },
    include: {
      category: { select: { name: true, slug: true } },
      allergens: { include: { allergen: true } },
    },
    orderBy: [{ category: { displayOrder: "asc" } }, { id: "asc" }],
  });

  let mapped = rows.map(mapMenuItem);

  if (filters.query && filters.query.trim().length > 0) {
    const query = filters.query;
    mapped = mapped.filter((item) => matchesDishQuery(item, query));
  }

  return mapped;
}

export async function getMenuItemById(id: number): Promise<MenuItemWithAllergens | null> {
  const row = await prisma.menuItem.findUnique({
    where: { id },
    include: {
      category: { select: { name: true, slug: true } },
      allergens: { include: { allergen: true } },
    },
  });
  return row ? mapMenuItem(row) : null;
}

/**
 * LAYER 1 ALLERGEN SAFETY (DB HARD-FILTER):
 * Always excludes 100% of out-of-stock dishes and 100% of dishes linked
 * to any excluded allergen code directly in SQL before calling LLM.
 */
export async function hardFilterSafeCandidates(
  excludeAllergens: string[] = []
): Promise<MenuItemWithAllergens[]> {
  return listMenu({
    onlyAvailable: true,
    excludeAllergens,
  });
}

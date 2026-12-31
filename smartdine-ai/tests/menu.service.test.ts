import { describe, it, expect, beforeAll } from "vitest";
import { resetAndSeedTestDb } from "./test-helper";
import {
  listCategories,
  listMenu,
  getMenuItemById,
  hardFilterSafeCandidates,
} from "@/lib/services/menu.service";
import {
  filterAndAnalyzeMenu,
  matchesDishQuery,
  resolveCategoryAfterSearchChange,
} from "@/lib/menu-filter";

describe("Task 2 — Menu & SQL Allergen Hard-Filter (F01 / UC-01)", () => {
  beforeAll(async () => {
    await resetAndSeedTestDb();
  });

  it("classifies all 30 dishes accurately into 6 Vietnamese culinary categories in dining order", async () => {
    const categories = await listCategories();
    expect(categories.map((c) => c.slug)).toEqual([
      "pho-bun",
      "com-mi",
      "lau-nuong",
      "khai-vi",
      "do-uong",
      "trang-mieng",
    ]);

    const all = await listMenu({});
    expect(all.length).toBe(30);

    const bySlug = (slug: string) => all.filter((i) => i.categorySlug === slug).map((i) => i.name);

    expect(bySlug("pho-bun")).toEqual([
      "Phở bò tái nạm",
      "Phở gà ta lá chanh",
      "Bún chả Hà Nội",
      "Bún bò Huế đặc biệt",
      "Bún thái hải sản",
    ]);
    expect(bySlug("com-mi")).toEqual([
      "Cơm tấm sườn bì chả",
      "Cơm gà xé Hội An",
      "Gà xào sả ớt cơm trắng",
      "Mì xào bò rau cải",
      "Cơm chiên rau củ chay",
      "Đậu hũ sốt nấm chay",
    ]);
    expect(bySlug("lau-nuong")).toEqual([
      "Lẩu gà lá é (nồi nhỏ 2 người)",
      "Lẩu nấm chay thanh vị",
      "Ba chỉ bò Mỹ nướng sốt mè",
      "Tôm sú nướng muối ớt",
    ]);
    expect(bySlug("khai-vi")).toEqual([
      "Gỏi cuốn tôm thịt",
      "Salad ức gà áp chảo",
      "Chả giò rế chay giòn",
      "Gỏi ngó sen tôm thịt",
      "Nộm hoa chuối tai heo",
      "Súp bí đỏ kem tươi",
    ]);
    expect(bySlug("do-uong").length).toBe(6);
    expect(bySlug("trang-mieng")).toEqual([
      "Chè khúc bạch hạnh nhân",
      "Bánh flan caramel",
      "Trái cây nhiệt đới theo mùa",
    ]);

    // Dietary accuracy checks
    const flan = all.find((i) => i.name === "Bánh flan caramel")!;
    expect(flan.isVegetarian).toBe(false);
    const lauNamChay = all.find((i) => i.name === "Lẩu nấm chay thanh vị")!;
    expect(lauNamChay.isVegetarian).toBe(true);
    expect(lauNamChay.imageUrl).toBe("/images/dish-hotpot.jpg");
    const phoGa = all.find((i) => i.name === "Phở gà ta lá chanh")!;
    expect(phoGa.imageUrl).toBe("/images/dish-pho.jpg");
  });

  it("supports Vietnamese diacritic-insensitive search (pho bo -> Phở bò tái nạm)", async () => {
    const items = await listMenu({ query: "pho bo" });
    expect(items.length).toBeGreaterThanOrEqual(1);
    expect(items.some((i) => i.name === "Phở bò tái nạm")).toBe(true);
  });

  it("filters simultaneously by maxSpicy, maxPrice, and excludeAllergens", async () => {
    const items = await listMenu({
      maxSpicy: 0,
      maxPrice: 70000,
      excludeAllergens: ["peanut", "shellfish"],
    });
    expect(items.length).toBeGreaterThan(0);
    for (const item of items) {
      expect(item.spicyLevel).toBeLessThanOrEqual(0);
      expect(item.price).toBeLessThanOrEqual(70000);
      expect(item.allergens.map((a) => a.code)).not.toContain("peanut");
      expect(item.allergens.map((a) => a.code)).not.toContain("shellfish");
    }
  });

  it("hardFilterSafeCandidates excludes 100% of out-of-stock dishes and declared allergens (Layer 1 Safety)", async () => {
    const safe = await hardFilterSafeCandidates(["peanut", "shellfish", "dairy"]);
    expect(safe.length).toBeGreaterThan(5);
    for (const item of safe) {
      expect(item.isAvailable).toBe(true);
      const codes = item.allergens.map((a) => a.code);
      expect(codes).not.toContain("peanut");
      expect(codes).not.toContain("shellfish");
      expect(codes).not.toContain("dairy");
    }
    // Out-of-stock Gỏi cuốn tôm thịt must NOT be in candidates
    expect(safe.some((i) => i.name === "Gỏi cuốn tôm thịt")).toBe(false);
  });

  it("fetches single dish detail including allergen tags", async () => {
    const all = await listMenu({ query: "goi cuon" });
    expect(all.length).toBe(1);
    const detail = await getMenuItemById(all[0].id);
    expect(detail).not.toBeNull();
    expect(detail!.allergens.map((a) => a.code).sort()).toEqual(["peanut", "shellfish"]);
    expect(detail!.isAvailable).toBe(false);
  });

  it("handles cross-category search ('phở' + 'đồ uống') cleanly with live counts and auto-expand", async () => {
    const [categories, items] = await Promise.all([listCategories(), listMenu({})]);

    // Searching "phở" returns actual Phở dishes (including token order variants like "phở nạm"),
    // without falsely dragging in Bún dishes via category label.
    const phoMatches = items.filter((d) => matchesDishQuery(d, "phở"));
    expect(phoMatches.map((d) => d.name)).toEqual([
      "Phở bò tái nạm",
      "Phở gà ta lá chanh",
    ]);
    expect(items.some((d) => matchesDishQuery(d, "phở nạm") && d.name === "Phở bò tái nạm")).toBe(
      true
    );

    // Scenario 1: Searching "phở" while already viewing "do-uong" auto-expands to "all"
    const expanded = resolveCategoryAfterSearchChange({
      items,
      nextQuery: "phở",
      activeCategory: "do-uong",
    });
    expect(expanded).toEqual({ nextCategory: "all", autoExpandedFrom: "do-uong" });

    // Typing "trà" inside "do-uong" keeps "do-uong" selected because drinks match
    const stayInDrinks = resolveCategoryAfterSearchChange({
      items,
      nextQuery: "trà",
      activeCategory: "do-uong",
    });
    expect(stayInDrinks).toEqual({ nextCategory: "do-uong", autoExpandedFrom: null });

    // Scenario 2: Query "phở" + activeCategory "do-uong" exposes exact counts + fallback dishes
    const analysis = filterAndAnalyzeMenu({
      items,
      categories,
      query: "phở",
      activeCategory: "do-uong",
    });
    expect(analysis.visibleItems).toEqual([]);
    expect(analysis.categoryCounts.all).toBe(2);
    expect(analysis.categoryCounts.bySlug["pho-bun"]).toBe(2);
    expect(analysis.categoryCounts.bySlug["do-uong"]).toBe(0);
    expect(analysis.otherCategoryMatches.map((d) => d.name)).toEqual([
      "Phở bò tái nạm",
      "Phở gà ta lá chanh",
    ]);
    expect(analysis.categoryOnlyItems.length).toBe(6);
  });
});

"use client";

import React, { useEffect, useState, useCallback, useMemo } from "react";
import { Leaf } from "lucide-react";
import { WebPrShell, WebBreadcrumb } from "@/components/WebPrShell";
import { WebDishCard, WebPageHeader } from "@/components/WebDishCard";
import { AppOrderQrModal, type QrDishPreview } from "@/components/AppOrderQrModal";
import { filterAndAnalyzeMenu } from "@/lib/menu-filter";
import { useSiteConfig } from "@/lib/site-config-client";

interface Allergen {
  id: number;
  code: string;
  nameVi: string;
}

interface MenuItem {
  id: number;
  categoryName: string;
  categorySlug: string;
  name: string;
  description: string;
  price: number;
  imageUrl: string;
  spicyLevel: number;
  tasteTags?: string[];
  isVegetarian: boolean;
  isAvailable: boolean;
  allergens: Allergen[];
}

interface Category {
  id: number;
  name: string;
  slug: string;
}

export default function DedicatedMenuPage() {
  const { config: siteConfig } = useSiteConfig();
  const sp = siteConfig.siteProfile;
  const [allItems, setAllItems] = useState<MenuItem[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeCategory, setActiveCategory] = useState("all");
  const [vegOnly, setVegOnly] = useState(false);

  const [qrModal, setQrModal] = useState<{
    open: boolean;
    dish?: QrDishPreview | null;
    title?: string;
    subtitle?: string;
  }>({ open: false });

  const loadCatalog = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/menu");
      const data = await res.json();
      setAllItems(data.items ?? []);
      setCategories(data.categories ?? []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCatalog();
  }, [loadCatalog]);

  const analysis = useMemo(
    () =>
      filterAndAnalyzeMenu({
        items: allItems,
        categories,
        query: "",
        activeCategory,
        vegOnly,
      }),
    [allItems, categories, activeCategory, vegOnly]
  );

  const openQrForDish = (dish: {
    id: number;
    name: string;
    price: number;
    imageUrl: string;
    categoryName: string;
  }) => {
    setQrModal({
      open: true,
      dish: {
        id: dish.id,
        name: dish.name,
        price: dish.price,
        imageUrl: dish.imageUrl,
        categoryName: dish.categoryName,
      },
      title: `Đặt "${dish.name}" trên SmartDine App`,
      subtitle:
        "Trang Thực đơn chỉ trưng bày món ăn & bảng giá. Quét mã QR hoặc bấm mở SmartDine App để chọn món và giữ bàn ngay!",
    });
  };

  const openQrGeneral = (customTitle?: string) => {
    setQrModal({
      open: true,
      dish: null,
      title: customTitle || "Quét QR Đặt Món Trên SmartDine App",
    });
  };

  const activeCategoryName =
    categories.find((c) => c.slug === activeCategory)?.name ?? activeCategory;

  const sectionsToRender = categories
    .map((cat, idx) => ({
      cat,
      isBlush: idx % 2 === 0,
      dishes: analysis.visibleItems.filter((it) => it.categorySlug === cat.slug),
    }))
    .filter((sec) => sec.dishes.length > 0);

  return (
    <WebPrShell onOpenQr={() => openQrGeneral()}>
      <WebBreadcrumb current="Thực đơn" />

      {/* Clean Pastel Header & Category Pill Row (No Search Clutter, Synced with /app) */}
      <section className="bg-[#FFF8F9] border-b border-[#FFE4E8] py-8">
        <div className="max-w-[1200px] mx-auto px-4 space-y-6">
          <div className="space-y-2">
            <WebPageHeader
              badge={sp.menuHeaderBadge || "30 Món Ngon Chọn Lọc"}
              title={sp.menuHeaderTitle || "Thực Đơn Nhà Hàng SmartDine"}
              subtitle={sp.menuHeaderSubtitle || "Yum Yum · Chạm Món Để Quét QR Đặt Trên App"}
            />
          </div>

          <div className="flex items-center justify-start lg:justify-center gap-2 overflow-x-auto no-scrollbar py-1">
            <button
              type="button"
              onClick={() => setActiveCategory("all")}
              className={`px-4 h-9 rounded-full text-xs font-extrabold whitespace-nowrap transition-all active:scale-95 ${
                activeCategory === "all"
                  ? "bg-foodgo-gradient text-pure-white shadow-foodgo-red"
                  : "bg-pure-white text-foodgo-dark border border-[#FFE1E6] hover:border-foodgo-pink"
              }`}
            >
              Tất cả ({loading ? 30 : analysis.categoryCounts.all})
            </button>
            {categories.map((c) => {
              const count = analysis.categoryCounts.bySlug[c.slug] ?? 0;
              const isSelected = activeCategory === c.slug;
              const isZeroVeg = !loading && vegOnly && count === 0;
              return (
                <button
                  key={c.slug}
                  type="button"
                  onClick={() => setActiveCategory(c.slug)}
                  className={`px-4 h-9 rounded-full text-xs font-extrabold whitespace-nowrap transition-all active:scale-95 ${
                    isSelected
                      ? "bg-foodgo-gradient text-pure-white shadow-foodgo-red"
                      : isZeroVeg
                        ? "bg-pure-white/70 text-foodgo-muted/65 border border-[#FFE4E8]"
                        : "bg-pure-white text-foodgo-dark border border-[#FFE1E6] hover:border-foodgo-pink"
                  }`}
                >
                  {c.name}
                  {!loading && ` (${count})`}
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => setVegOnly((v) => !v)}
              className={`inline-flex items-center justify-center gap-1.5 px-4 h-9 rounded-full text-xs font-extrabold whitespace-nowrap border transition-all active:scale-95 ${
                vegOnly
                  ? "bg-safe-green text-pure-white border-safe-green shadow-sm"
                  : "bg-pure-white text-foodgo-dark border-[#FFE1E6] hover:border-safe-green"
              }`}
            >
              <Leaf className="w-3.5 h-3.5" />
              <span>Món chay</span>
            </button>
          </div>
        </div>
      </section>

      {/* Alternating Blush & Pure White Rounded Card Showcases */}
      {loading ? (
        <section className="bg-pure-white py-12">
          <div className="max-w-[1200px] mx-auto px-4 grid grid-cols-2 md:grid-cols-4 gap-4">
            {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
              <div key={n} className="h-64 rounded-[22px] bg-[#FFF8F9] animate-pulse" />
            ))}
          </div>
        </section>
      ) : sectionsToRender.length === 0 ? (
        <section className="bg-pure-white py-16 text-center space-y-4 px-4">
          <p className="text-sm font-bold text-foodgo-dark">
            {vegOnly && activeCategory !== "all"
              ? `Danh mục "${activeCategoryName}" hiện chưa có món chay riêng.`
              : "Không tìm thấy món ăn phù hợp."}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2.5">
            {vegOnly && (
              <button
                type="button"
                onClick={() => setVegOnly(false)}
                className="px-6 h-10 rounded-full bg-foodgo-gradient text-pure-white text-xs font-extrabold shadow-foodgo-red"
              >
                Xem toàn bộ {activeCategoryName}
              </button>
            )}
            <button
              type="button"
              onClick={() => setActiveCategory("all")}
              className="px-6 h-10 rounded-full bg-pure-white text-foodgo-dark border border-[#FFE1E6] text-xs font-extrabold hover:border-foodgo-red"
            >
              Xem toàn bộ {vegOnly ? "món chay" : "30 món"}
            </button>
          </div>
        </section>
      ) : (
        sectionsToRender.map(({ cat, isBlush, dishes }) => (
          <section
            key={cat.slug}
            className={`py-11 md:py-14 ${
              isBlush
                ? "bg-pure-white border-b border-[#FFF0F2]"
                : "bg-[#FFF8F9] border-y border-[#FFE4E8]"
            }`}
          >
            <div className="max-w-[1200px] mx-auto px-4">
              <div className="text-center mb-8 space-y-1">
                <h2 className="text-2xl sm:text-3xl font-extrabold text-foodgo-dark">
                  {cat.name}
                </h2>
                <p className="text-xs font-bold text-foodgo-red">
                  {dishes.length} món · Chạm vào thẻ để đặt qua App
                </p>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-5">
                {dishes.map((dish) => (
                  <WebDishCard key={dish.id} dish={dish} onSelect={openQrForDish} />
                ))}
              </div>
            </div>
          </section>
        ))
      )}

      <AppOrderQrModal
        open={qrModal.open}
        dish={qrModal.dish}
        title={qrModal.title}
        subtitle={qrModal.subtitle}
        onClose={() => setQrModal((prev) => ({ ...prev, open: false }))}
      />
    </WebPrShell>
  );
}

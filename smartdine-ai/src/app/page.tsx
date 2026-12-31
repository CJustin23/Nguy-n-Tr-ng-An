"use client";

import React, { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import {
  Camera,
  ChevronLeft,
  ChevronRight,
  HeartHandshake,
  Newspaper,
  QrCode,
  ShieldCheck,
  Smartphone,
  Sparkles,
  ArrowRight,
} from "lucide-react";
import { WebPrShell } from "@/components/WebPrShell";
import { WebDishCard, type WebDishSummary } from "@/components/WebDishCard";
import { AppOrderQrModal, type QrDishPreview } from "@/components/AppOrderQrModal";
import { KawaiiYumMascot } from "@/components/FoodgoSplash";
import { VietnamBranchMap } from "@/components/VietnamBranchMap";
import { useSiteConfig } from "@/lib/site-config-client";

interface Category {
  id: number;
  name: string;
  slug: string;
}

const VALUE_PILLAR_ICONS = [ShieldCheck, Smartphone, HeartHandshake];

// Homepage highlights 3 flagship culinary groups (4 dishes/group); full 30 dishes live on /thuc-don
const FEATURED_GROUP_SLUGS = ["pho-bun", "com-mi", "lau-nuong"];

export default function SmartDineHomePage() {
  const { config: siteConfig } = useSiteConfig();
  const sp = siteConfig.siteProfile;
  const banners = siteConfig.heroBanners;
  const [bannerIdx, setBannerIdx] = useState(0);
  const [items, setItems] = useState<WebDishSummary[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);

  const [qrModal, setQrModal] = useState<{
    open: boolean;
    dish?: QrDishPreview | null;
    title?: string;
    subtitle?: string;
  }>({ open: false });

  const loadHighlights = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/menu");
      const data = await res.json();
      setItems(data.items ?? []);
      setCategories(data.categories ?? []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadHighlights();
  }, [loadHighlights]);

  const openQrForDish = (dish: WebDishSummary) => {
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
        "Quét mã QR hoặc bấm mở SmartDine App — món này sẽ được mở sẵn để bạn chọn khẩu vị và chọn bàn trống ngay!",
    });
  };

  const openQrGeneral = (customTitle?: string) => {
    setQrModal({
      open: true,
      dish: null,
      title: customTitle || "Quét QR Đặt Món & Chọn Bàn Trên App",
    });
  };

  const highlightSections = FEATURED_GROUP_SLUGS.map((slug, idx) => {
    const cat = categories.find((c) => c.slug === slug);
    const dishes = items.filter((it) => it.categorySlug === slug).slice(0, 4);
    return cat && dishes.length > 0 ? { cat, isBlush: idx % 2 === 0, dishes } : null;
  }).filter(Boolean) as { cat: Category; isBlush: boolean; dishes: WebDishSummary[] }[];

  return (
    <WebPrShell onOpenQr={() => openQrGeneral()}>
      {/* ===================================================================
          1. CUTE KAWAII CRIMSON-PINK HERO BANNER (100% Synced with /app!)
      =================================================================== */}
      <section className="relative overflow-hidden bg-foodgo-gradient text-pure-white">
        {/* Decorative floating Kawaii bokeh orbs matching FoodgoSplash */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-12 -left-10 w-56 h-56 rounded-full bg-pure-white/15 animate-float-slow"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-1/4 right-12 w-36 h-36 rounded-full bg-[#FFE066]/20 animate-float-reverse"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-16 left-1/3 w-64 h-64 rounded-full bg-pure-white/10"
        />

        <div className="max-w-[1200px] mx-auto px-4 py-9 md:py-12 grid grid-cols-1 md:grid-cols-12 gap-8 items-center relative z-10">
          {/* Left: Floating Phở Bowl Showcase + Cute Kawaii Mascot Buddy */}
          <div className="md:col-span-6 flex items-center justify-center relative">
            <div className="relative">
              <div
                onClick={() => {
                  const pho = items.find((i) => i.name.includes("Phở bò"));
                  if (pho) openQrForDish(pho);
                  else openQrGeneral();
                }}
                className="relative w-[260px] h-[260px] sm:w-[330px] sm:h-[330px] lg:w-[360px] lg:h-[360px] rounded-full bg-pure-white/95 p-3 shadow-[0_22px_54px_rgba(140,14,28,0.34)] cursor-pointer hover:scale-[1.03] transition-transform border-4 border-pure-white/80 animate-float-slow"
                title="Bấm để quét QR đặt Phở bò trên App"
              >
                <img
                  src={sp.heroImageUrl || "/images/dish-pho.jpg"}
                  alt={sp.heroTitle}
                  className="w-full h-full object-cover rounded-full"
                />
              </div>

              {/* Cute Blinking Kawaii Bowl Mascot Floating on Top-Right */}
              <div className="hidden sm:block absolute -top-4 -right-6 bg-pure-white/95 rounded-[26px] p-2.5 shadow-floating border-2 border-[#FFD6DC]">
                <div className="w-20 h-20 flex items-center justify-center">
                  <KawaiiYumMascot excited size="sm" />
                </div>
                <p className="text-[10px] font-extrabold text-foodgo-red text-center -mt-1">
                  Yum Yum!
                </p>
              </div>

              <button
                type="button"
                onClick={() => openQrGeneral()}
                className="absolute -bottom-2 left-1/2 -translate-x-1/2 px-4 py-1.5 rounded-full bg-foodgo-dark text-pure-white text-xs font-extrabold whitespace-nowrap shadow-floating inline-flex items-center gap-1.5 hover:scale-105 transition-transform"
              >
                <QrCode className="w-3.5 h-3.5 text-foodgo-pink" />
                <span>Chạm đặt món trên App</span>
              </button>
            </div>
          </div>

          {/* Right: Cute Rounded Brand Card + Action Pills + Floating Mini Dish Medallions */}
          <div className="md:col-span-6 flex flex-col items-center md:items-start space-y-5">
            <div className="bg-pure-white/95 px-6 sm:px-8 py-5 rounded-[28px] shadow-floating border-2 border-pure-white/90 max-w-full text-center md:text-left space-y-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-foodgo-tint text-foodgo-red text-[11px] font-extrabold uppercase tracking-wider">
                <Sparkles className="w-3 h-3" /> {sp.heroPill}
              </span>
              <h1 className="font-brand text-4xl sm:text-5xl text-foodgo-red leading-none">
                {sp.heroTitle}
              </h1>
              <p className="text-sm sm:text-base font-extrabold text-foodgo-dark">
                {sp.heroSubtitle}
              </p>
              <div className="flex flex-wrap items-center justify-center md:justify-start gap-2.5 pt-1.5">
                <Link
                  href="/thuc-don"
                  className="inline-flex items-center gap-1.5 px-5 h-10 rounded-full bg-foodgo-gradient text-pure-white text-xs font-extrabold shadow-foodgo-red hover:scale-105 transition-transform"
                >
                  <span>{sp.heroExploreBtnLabel || "Khám phá 30 món"}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
                <button
                  type="button"
                  onClick={() => openQrGeneral()}
                  className="inline-flex items-center gap-1.5 px-5 h-10 rounded-full bg-foodgo-dark text-pure-white text-xs font-extrabold hover:bg-black transition-colors"
                >
                  <QrCode className="w-3.5 h-3.5 text-foodgo-pink" />
                  <span>{sp.heroQrBtnLabel || "Quét QR Mở App"}</span>
                </button>
              </div>
            </div>

            {/* 3 Cute Floating Dish Medallions (Editable via Admin CMS) */}
            <div className="flex items-center justify-center md:justify-start gap-4 sm:gap-5 pt-1">
              {(sp.heroMedallions ?? []).slice(0, 3).map((med, i) => (
                <button
                  key={`${med.name}-${i}`}
                  type="button"
                  onClick={() => {
                    const found = items.find((it) =>
                      it.name.toLowerCase().includes(med.name.toLowerCase())
                    );
                    if (found) openQrForDish(found);
                    else openQrGeneral(`Đặt ${med.name} qua SmartDine App`);
                  }}
                  title={`Xem & đặt ${med.name} qua App`}
                  className={`group flex flex-col items-center gap-1.5 ${
                    i % 2 === 1 ? "animate-float-reverse" : "animate-float-slow"
                  }`}
                >
                  <span className="w-[84px] h-[84px] sm:w-[98px] sm:h-[98px] rounded-full border-[3px] border-pure-white p-1 bg-pure-white/30 group-hover:scale-110 transition-transform shadow-floating block">
                    <img
                      src={med.img}
                      alt={med.name}
                      className="w-full h-full object-cover rounded-full bg-pure-white"
                    />
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full bg-pure-white/90 text-foodgo-dark text-[10px] font-extrabold shadow-sm">
                    {med.label || med.name}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ===================================================================
          2. SOFT BLUSH 3-PILLAR STRIP (Matching App Warmth)
      =================================================================== */}
      <section className="bg-[#FFF4F6] border-b border-[#FFE1E6] py-6">
        <div className="max-w-[1200px] mx-auto px-4 grid grid-cols-1 md:grid-cols-3 gap-4 items-stretch">
          {(sp.valuePillars ?? []).map((p, idx) => {
            const Icon = VALUE_PILLAR_ICONS[idx % VALUE_PILLAR_ICONS.length];
            return (
              <div
                key={`${p.title}-${idx}`}
                className="rounded-[22px] bg-pure-white border border-[#FFE4E8] p-4 shadow-foodgo-card flex items-center gap-3.5 hover:-translate-y-0.5 transition-transform"
              >
                <div className="w-12 h-12 rounded-[16px] bg-foodgo-gradient text-pure-white flex items-center justify-center shrink-0 shadow-foodgo-red">
                  <Icon className="w-6 h-6" />
                </div>
                <div>
                  <h2 className="text-sm font-extrabold text-foodgo-dark">{p.title}</h2>
                  <p className="text-xs text-foodgo-muted leading-snug mt-0.5">{p.desc}</p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* ===================================================================
          2.5 DYNAMIC ADMIN PROMO / AD BANNER CAROUSEL
      =================================================================== */}
      {banners.length > 0 && (() => {
        const safeIdx = bannerIdx % banners.length;
        const activeBanner = banners[safeIdx];
        return (
          <section className="bg-pure-white border-b border-[#FFE4E8] py-7">
            <div className="max-w-[1200px] mx-auto px-4">
              <div className="rounded-[26px] border border-[#FFE1E6] bg-gradient-to-r from-[#FFF5F7] via-[#FFF9FA] to-[#FFF2E6] p-5 md:p-6 shadow-foodgo-card grid grid-cols-1 md:grid-cols-12 gap-5 items-center">
                <div className="md:col-span-4 aspect-[16/10] rounded-[20px] overflow-hidden bg-pure-white border border-[#FFE4E8] shadow-sm">
                  <img
                    src={activeBanner.imageUrl}
                    alt={activeBanner.title}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="md:col-span-8 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-foodgo-gradient text-pure-white text-[11px] font-extrabold">
                      <Sparkles className="w-3 h-3" /> {activeBanner.badge}
                    </span>
                    {banners.length > 1 && (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          aria-label="Banner trước"
                          onClick={() =>
                            setBannerIdx((i) => (i - 1 + banners.length) % banners.length)
                          }
                          className="w-7 h-7 rounded-full bg-pure-white border border-[#FFD6DC] text-foodgo-dark flex items-center justify-center hover:border-foodgo-red"
                        >
                          <ChevronLeft className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          aria-label="Banner sau"
                          onClick={() => setBannerIdx((i) => (i + 1) % banners.length)}
                          className="w-7 h-7 rounded-full bg-pure-white border border-[#FFD6DC] text-foodgo-dark flex items-center justify-center hover:border-foodgo-red"
                        >
                          <ChevronRight className="w-4 h-4" />
                        </button>
                      </div>
                    )}
                  </div>
                  <h2 className="text-xl sm:text-2xl font-extrabold text-foodgo-dark leading-snug">
                    {activeBanner.title}
                  </h2>
                  <p className="text-xs sm:text-sm text-foodgo-muted leading-relaxed">
                    {activeBanner.subtitle}
                  </p>
                  <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                    <Link
                      href={
                        !activeBanner.ctaHref || activeBanner.ctaHref === "/app"
                          ? "/dat-mon"
                          : activeBanner.ctaHref
                      }
                      className="inline-flex items-center gap-1.5 px-5 h-9 rounded-full bg-foodgo-dark text-pure-white text-xs font-extrabold hover:bg-black transition-colors"
                    >
                      <span>{activeBanner.ctaLabel || "Khám phá ngay"}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                    {banners.length > 1 && (
                      <div className="flex items-center gap-1.5">
                        {banners.map((b, i) => (
                          <button
                            key={b.id}
                            type="button"
                            aria-label={`Chọn banner ${i + 1}`}
                            onClick={() => setBannerIdx(i)}
                            className={`h-2 rounded-full transition-all ${
                              i === safeIdx ? "w-6 bg-foodgo-red" : "w-2 bg-[#FFD1D8]"
                            }`}
                          />
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </section>
        );
      })()}

      {/* ===================================================================
          3. "WELCOME TO SMARTDINE" TEASER ("Xem thêm" -> /gioi-thieu)
      =================================================================== */}
      <section className="bg-pure-white py-12 md:py-16">
        <div className="max-w-[1200px] mx-auto px-4 grid grid-cols-1 md:grid-cols-12 gap-8 md:gap-10 items-center">
          <div className="md:col-span-6">
            <div className="relative rounded-[28px] border border-[#FFE4E8] shadow-floating bg-[#FFF8F9] p-3.5">
              <div className="grid grid-cols-2 gap-3">
                {(sp.welcomeImages ?? []).slice(0, 4).map((imgSrc, idx) => (
                  <img
                    key={`${imgSrc}-${idx}`}
                    src={imgSrc}
                    alt={`${sp.brandName} - ảnh ${idx + 1}`}
                    className="w-full h-40 sm:h-44 object-cover rounded-[18px] bg-pure-white shadow-sm"
                  />
                ))}
              </div>
              <span className="absolute bottom-6 left-6 px-4 py-1.5 rounded-full bg-foodgo-gradient text-pure-white text-xs font-extrabold shadow-foodgo-red inline-flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5" /> SmartDine · Yum Yum!
              </span>
            </div>
          </div>

          <div className="md:col-span-6 space-y-4">
            <div>
              <p className="font-brand text-2xl sm:text-3xl text-foodgo-red leading-none">
                Welcome to
              </p>
              <h2 className="text-3xl sm:text-4xl font-extrabold text-foodgo-dark tracking-tight mt-1">
                SmartDine <span className="text-foodgo-red">Việt Nam</span>
              </h2>
            </div>

            <p className="text-sm text-foodgo-muted leading-relaxed text-justify">
              {sp.storyBody1}
            </p>
            <p className="text-sm text-foodgo-muted leading-relaxed text-justify">
              {sp.storyBody2}
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Link
                href="/gioi-thieu"
                className="inline-flex items-center justify-center px-7 h-10 rounded-full bg-foodgo-gradient text-pure-white text-xs font-extrabold shadow-foodgo-red hover:scale-105 transition-transform"
              >
                Xem thêm về quán
              </Link>
              <Link
                href="/dat-mon"
                className="inline-flex items-center gap-1.5 px-5 h-10 rounded-full border-2 border-foodgo-red text-foodgo-red hover:bg-foodgo-tint text-xs font-extrabold transition-colors"
              >
                <QrCode className="w-4 h-4" />
                <span>Hướng dẫn Đặt món App</span>
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* ===================================================================
          4. FEATURED MENU HIGHLIGHTS (Alternating Blush #FFF8F9 & Pure White)
      =================================================================== */}
      {loading ? (
        <section className="bg-[#FFF8F9] py-12">
          <div className="max-w-[1200px] mx-auto px-4 grid grid-cols-2 md:grid-cols-4 gap-4">
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className="h-64 rounded-[22px] bg-pure-white animate-pulse" />
            ))}
          </div>
        </section>
      ) : (
        highlightSections.map(({ cat, isBlush, dishes }) => (
          <section
            key={cat.slug}
            className={`py-11 md:py-14 ${
              isBlush
                ? "bg-[#FFF8F9] border-y border-[#FFE4E8]"
                : "bg-pure-white border-b border-[#FFF0F2]"
            }`}
          >
            <div className="max-w-[1200px] mx-auto px-4">
              <div className="text-center mb-7 space-y-1">
                <span className="inline-block px-3 py-0.5 rounded-full bg-foodgo-tint text-foodgo-red text-[10px] font-extrabold uppercase tracking-wider">
                  {sp.featuredMenuBadge || "Món ngon nổi bật"}
                </span>
                <h2 className="text-2xl sm:text-3xl font-extrabold text-foodgo-dark">{cat.name}</h2>
              </div>

              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 sm:gap-5">
                {dishes.map((dish) => (
                  <WebDishCard key={dish.id} dish={dish} onSelect={openQrForDish} />
                ))}
              </div>
            </div>
          </section>
        ))
      )}

      {/* Clean Strip Linking to Dedicated /thuc-don Page */}
      <div className="bg-[#FFF4F6] border-b border-[#FFE1E6] py-6 text-center">
        <Link
          href="/thuc-don"
          className="inline-flex items-center gap-2 px-7 h-11 rounded-full bg-foodgo-gradient text-pure-white text-xs font-extrabold shadow-foodgo-red hover:scale-105 transition-transform"
        >
          <span>Xem Toàn Bộ Thực Đơn 30 Món (6 Nhóm)</span>
          <ArrowRight className="w-4 h-4" />
        </Link>
      </div>

      {/* ===================================================================
          4.5 GHN-STYLE INTERACTIVE VIETNAM STORE LOCATOR MAP
      =================================================================== */}
      <section className="bg-pure-white py-12 md:py-14 border-b border-[#FFE4E8]">
        <div className="max-w-[1200px] mx-auto px-4 space-y-6">
          <div className="text-center space-y-1">
            <span className="inline-flex items-center gap-1 px-3 py-0.5 rounded-full bg-foodgo-tint text-foodgo-red text-[10px] font-extrabold uppercase tracking-wider">
              <Sparkles className="w-3 h-3" /> Tra cứu nhanh · Toàn quốc Việt Nam
            </span>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-foodgo-dark">
              Hệ Thống Cửa Hàng {sp.brandName}
            </h2>
            <p className="text-xs sm:text-sm text-foodgo-muted">
              Tìm cơ sở gần bạn nhất, xem vị trí trực tiếp trên bản đồ Việt Nam &amp; chỉ đường nhanh
            </p>
          </div>

          <VietnamBranchMap
            branches={siteConfig.branches}
            brandName={sp.brandName}
            onOpenQr={() => openQrGeneral("Quét QR Đặt Bàn Tại Cơ Sở SmartDine")}
          />
        </div>
      </section>

      {/* ===================================================================
          5. "HÌNH ẢNH" TEASER (-> /hinh-anh)
      =================================================================== */}
      <section className="bg-pure-white py-12 md:py-14 border-b border-[#FFE4E8]">
        <div className="max-w-[1200px] mx-auto px-4 text-center space-y-7">
          <div>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-foodgo-dark">
              {sp.gallerySectionTitle || "Khoảnh Khắc & Món Ngon"}
            </h2>
            <p className="font-brand text-xl sm:text-2xl text-foodgo-red mt-0.5">
              {sp.gallerySectionSubtitle || "Hương vị Hà Thành"}
            </p>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 sm:gap-5">
            {siteConfig.galleryPhotos.slice(0, 4).map((g) => (
              <Link
                key={g.id}
                href="/hinh-anh"
                className="group relative rounded-[22px] bg-pure-white border border-[#FFE4E8] shadow-foodgo-card overflow-hidden hover:-translate-y-1 transition-all"
              >
                <div className="aspect-square bg-[#FFF8F9] p-4 flex items-center justify-center">
                  <img
                    src={g.img}
                    alt={g.title}
                    className="w-full h-full object-contain mix-blend-multiply group-hover:scale-105 transition-transform duration-300"
                  />
                </div>
                <div className="bg-pure-white border-t border-[#FFF0F2] px-3.5 py-3 text-left">
                  <p className="text-xs font-extrabold text-foodgo-red truncate">{g.title}</p>
                  <p className="text-[11px] text-foodgo-muted truncate mt-0.5">{g.subtitle}</p>
                </div>
                <span className="absolute top-2.5 right-2.5 w-7 h-7 rounded-full bg-pure-white text-foodgo-red border border-[#FFD6DC] flex items-center justify-center shadow-sm">
                  <Camera className="w-3.5 h-3.5" />
                </span>
              </Link>
            ))}
          </div>

          <div>
            <Link
              href="/hinh-anh"
              className="inline-flex items-center justify-center px-7 h-10 rounded-full bg-foodgo-gradient text-pure-white text-xs font-extrabold shadow-foodgo-red hover:scale-105 transition-transform"
            >
              Xem thêm hình ảnh
            </Link>
          </div>
        </div>
      </section>

      {/* ===================================================================
          6. "TIN TỨC SỰ KIỆN" TEASER (-> /tin-tuc)
      =================================================================== */}
      <section className="bg-[#FFF8F9] py-12 md:py-14">
        <div className="max-w-[1200px] mx-auto px-4 space-y-8">
          <div className="text-center">
            <h2 className="text-2xl sm:text-3xl font-extrabold text-foodgo-dark">
              {sp.newsSectionTitle || "Tin Tức & Sự Kiện"}
            </h2>
            <p className="font-brand text-xl sm:text-2xl text-foodgo-red mt-0.5">
              {sp.newsSectionSubtitle || "SmartDine · Yum Yum!"}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {siteConfig.newsArticles.slice(0, 3).map((art) => (
              <article
                key={art.id}
                className="rounded-[24px] border border-[#FFE4E8] bg-pure-white shadow-foodgo-card flex flex-col justify-between overflow-hidden hover:-translate-y-1 transition-all"
              >
                <div>
                  <div className="h-44 bg-[#FFF8F9] p-4 flex items-center justify-center border-b border-[#FFF0F2]">
                    <img
                      src={art.img}
                      alt={art.title}
                      className="max-h-full max-w-full object-contain mix-blend-multiply"
                    />
                  </div>
                  <div className="p-5 space-y-2">
                    <div className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-foodgo-tint text-[10px] font-extrabold text-foodgo-red">
                      <Newspaper className="w-3 h-3" />
                      <span>{art.category}</span>
                    </div>
                    <h3 className="text-sm font-extrabold text-foodgo-dark leading-snug">
                      {art.title}
                    </h3>
                    <p className="text-xs text-foodgo-muted leading-relaxed">{art.excerpt}</p>
                  </div>
                </div>
                <div className="px-5 pb-5">
                  <Link
                    href="/tin-tuc"
                    className="inline-flex items-center justify-center px-5 h-8 rounded-full bg-foodgo-gradient text-pure-white text-[11px] font-extrabold shadow-foodgo-red hover:scale-105 transition-transform"
                  >
                    Xem thêm
                  </Link>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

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

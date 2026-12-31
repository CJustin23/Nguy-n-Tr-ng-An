"use client";

import React from "react";
import { Leaf, QrCode, ShieldAlert, Star } from "lucide-react";
import { formatVnd } from "@/lib/vn-text";

export interface WebDishSummary {
  id: number;
  categoryName: string;
  categorySlug: string;
  name: string;
  price: number;
  imageUrl: string;
  isVegetarian: boolean;
  isAvailable: boolean;
  allergens?: { id: number; code: string; nameVi: string }[];
}

const BEST_SELLER_DISHES = new Set([
  "Phở bò tái nạm",
  "Bún chả Hà Nội",
  "Cơm tấm sườn bì chả",
  "Lẩu gà lá é (nồi nhỏ 2 người)",
  "Gỏi ngó sen tôm thịt",
  "Trà đào cam sả",
]);

function getConsistentRating(id: number): string {
  return (4.6 + ((id * 7) % 4) * 0.1).toFixed(1);
}

/** Cute editorial heading synced between Web PR pages and SmartDine Mobile App */
export function WebPageHeader({
  badge,
  title,
  subtitle,
}: {
  badge?: string;
  title: string;
  subtitle?: string;
}) {
  return (
    <div className="text-center space-y-2">
      {badge && (
        <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-foodgo-tint border border-[#FFD6DC] text-foodgo-red text-[11px] font-extrabold uppercase tracking-wider">
          {badge}
        </span>
      )}
      <h1 className="text-2xl sm:text-3xl font-extrabold text-foodgo-dark tracking-tight">
        {title}
      </h1>
      {subtitle && (
        <p className="font-brand text-xl sm:text-2xl text-foodgo-red leading-tight">{subtitle}</p>
      )}
    </div>
  );
}

/** Rounded Foodgo-synced dish card for Web PR showcase pages (triggers QR app handoff on click) */
export function WebDishCard({
  dish,
  onSelect,
}: {
  dish: WebDishSummary;
  onSelect: (dish: WebDishSummary) => void;
}) {
  const showVeg =
    dish.isVegetarian &&
    dish.categorySlug !== "do-uong" &&
    dish.categorySlug !== "trang-mieng";
  const isBestSeller = BEST_SELLER_DISHES.has(dish.name);

  return (
    <article
      onClick={() => onSelect(dish)}
      className={`group relative rounded-[22px] bg-pure-white border border-[#FFE4E8] shadow-foodgo-card p-3 flex flex-col justify-between cursor-pointer hover:-translate-y-1.5 hover:shadow-floating active:scale-[0.98] transition-all duration-200 ${
        !dish.isAvailable ? "opacity-65" : ""
      }`}
    >
      {/* Cute Top Status Badges matching /app */}
      <div className="relative rounded-[16px] bg-[#FFF8F9] overflow-hidden aspect-[4/3] flex items-center justify-center p-2.5 border border-[#FFF0F2]">
        {(showVeg || isBestSeller || !dish.isAvailable) && (
          <div className="absolute top-2 left-2 z-10 flex flex-wrap gap-1">
            {showVeg && (
              <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-safe-tint border border-safe-border text-safe-green text-[10px] font-extrabold">
                <Leaf className="w-2.5 h-2.5" /> Chay
              </span>
            )}
            {isBestSeller && dish.isAvailable && (
              <span className="px-2 py-0.5 rounded-full bg-[#FFF3CD] text-[#9A6700] text-[10px] font-extrabold">
                Phải thử
              </span>
            )}
            {!dish.isAvailable && (
              <span className="px-2 py-0.5 rounded-full bg-foodgo-dark text-pure-white text-[10px] font-extrabold">
                Tạm hết
              </span>
            )}
          </div>
        )}

        <img
          src={dish.imageUrl}
          alt={dish.name}
          className={`w-full h-full object-contain mix-blend-multiply group-hover:scale-105 transition-transform duration-300 ${
            !dish.isAvailable ? "grayscale" : ""
          }`}
        />
      </div>

      {/* Dish Info + Price + Rating + App QR Pill */}
      <div className="pt-3 px-1 flex-1 flex flex-col justify-between gap-2">
        <div className="space-y-1">
          <p className="text-[10px] font-bold text-foodgo-red/80 truncate">{dish.categoryName}</p>
          <h3 className="text-sm font-extrabold text-foodgo-dark leading-snug line-clamp-2 min-h-[38px] group-hover:text-foodgo-red transition-colors">
            {dish.name}
          </h3>
          {dish.allergens && dish.allergens.length > 0 && (
            <p className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-allergen-tint text-allergen-red-text text-[10px] font-bold">
              <ShieldAlert className="w-3 h-3 shrink-0" />
              <span className="truncate">
                {dish.allergens
                  .map((a) => a.nameVi.split(" (")[0].split(" /")[0])
                  .join(", ")}
              </span>
            </p>
          )}
        </div>

        <div className="flex items-center justify-between gap-1 pt-1 border-t border-[#FFF1F2]">
          <div className="space-y-0.5">
            <p className="text-sm sm:text-[15px] font-extrabold text-foodgo-red tabular-nums">
              {formatVnd(dish.price)}
            </p>
            <p className="inline-flex items-center gap-1 text-[11px] font-bold text-foodgo-dark">
              <Star className="w-3 h-3 fill-foodgo-star text-foodgo-star" />
              <span>{getConsistentRating(dish.id)}</span>
            </p>
          </div>
          <span className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-foodgo-tint text-foodgo-red group-hover:bg-foodgo-red group-hover:text-pure-white text-[10px] font-extrabold transition-colors shrink-0">
            <QrCode className="w-3 h-3" />
            <span>Đặt App</span>
          </span>
        </div>
      </div>
    </article>
  );
}

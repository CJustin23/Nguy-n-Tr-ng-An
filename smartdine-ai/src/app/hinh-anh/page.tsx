"use client";

import React, { useState } from "react";
import { Camera, QrCode, X } from "lucide-react";
import { WebPrShell, WebBreadcrumb } from "@/components/WebPrShell";
import { WebPageHeader } from "@/components/WebDishCard";
import { AppOrderQrModal } from "@/components/AppOrderQrModal";
import { type GalleryItem } from "@/lib/web-pr-data";
import { useSiteConfig } from "@/lib/site-config-client";

export default function GalleryPage() {
  const { config: siteConfig } = useSiteConfig();
  const [filter, setFilter] = useState<"ALL" | "DISH" | "SPACE">("ALL");
  const [lightbox, setLightbox] = useState<GalleryItem | null>(null);
  const [qrOpen, setQrOpen] = useState(false);

  const visible =
    filter === "ALL"
      ? siteConfig.galleryPhotos
      : siteConfig.galleryPhotos.filter((g) => g.group === filter);

  return (
    <WebPrShell onOpenQr={() => setQrOpen(true)}>
      <WebBreadcrumb current="Hình ảnh" />

      <section className="max-w-[1200px] mx-auto px-4 py-10 md:py-12 space-y-8">
        <WebPageHeader
          badge="Bộ sưu tập món ngon"
          title="Thư Viện Hình Ảnh SmartDine"
          subtitle="Hương Vị Hà Thành · Yum Yum!"
        />

        <div className="flex flex-wrap items-center justify-center gap-2">
          {[
            { k: "ALL" as const, l: "Tất cả hình ảnh" },
            { k: "DISH" as const, l: "Món ăn đặc trưng" },
            { k: "SPACE" as const, l: "Món sum vầy & Tráng miệng" },
          ].map((tab) => (
            <button
              key={tab.k}
              type="button"
              onClick={() => setFilter(tab.k)}
              className={`px-4 h-9 rounded-full text-xs font-extrabold transition-all active:scale-95 ${
                filter === tab.k
                  ? "bg-foodgo-gradient text-pure-white shadow-foodgo-red"
                  : "bg-pure-white text-foodgo-dark border border-[#FFE1E6] hover:border-foodgo-pink"
              }`}
            >
              {tab.l}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 sm:gap-5">
          {visible.map((g) => (
            <div
              key={g.id}
              onClick={() => setLightbox(g)}
              className="group relative rounded-[22px] bg-pure-white border border-[#FFE4E8] shadow-foodgo-card overflow-hidden cursor-pointer hover:-translate-y-1.5 hover:shadow-floating transition-all"
            >
              <div className="aspect-square bg-[#FFF8F9] p-4 flex items-center justify-center">
                <img
                  src={g.img}
                  alt={g.title}
                  className="w-full h-full object-contain mix-blend-multiply group-hover:scale-105 transition-transform duration-300"
                />
              </div>
              <div className="bg-pure-white border-t border-[#FFF0F2] p-3.5">
                <h2 className="text-xs font-extrabold text-foodgo-red truncate">{g.title}</h2>
                <p className="text-[11px] text-foodgo-muted mt-0.5 line-clamp-1">{g.subtitle}</p>
              </div>
              <span className="absolute top-2.5 right-2.5 w-7 h-7 rounded-full bg-pure-white text-foodgo-red border border-[#FFD6DC] flex items-center justify-center shadow-sm">
                <Camera className="w-3.5 h-3.5" />
              </span>
            </div>
          ))}
        </div>
      </section>

      {/* Cute Photo Lightbox Modal */}
      {lightbox && (
        <div
          onClick={() => setLightbox(null)}
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="animate-modal-pop max-w-lg w-full bg-pure-white rounded-[26px] overflow-hidden shadow-floating"
          >
            <div className="bg-foodgo-gradient text-pure-white px-5 py-3.5 flex items-center justify-between">
              <p className="text-xs font-extrabold uppercase tracking-wider">{lightbox.title}</p>
              <button
                type="button"
                onClick={() => setLightbox(null)}
                aria-label="Đóng ảnh"
                className="w-7 h-7 rounded-full bg-pure-white/25 hover:bg-pure-white/35 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="bg-[#FFF8F9] p-6 flex items-center justify-center h-80">
              <img
                src={lightbox.img}
                alt={lightbox.title}
                className="max-h-full max-w-full object-contain mix-blend-multiply"
              />
            </div>
            <div className="p-4 flex items-center justify-between gap-3">
              <p className="text-xs text-foodgo-muted font-medium">{lightbox.subtitle}</p>
              <button
                type="button"
                onClick={() => {
                  setLightbox(null);
                  setQrOpen(true);
                }}
                className="px-4 h-9 rounded-full bg-foodgo-gradient text-pure-white text-xs font-extrabold shadow-foodgo-red whitespace-nowrap inline-flex items-center gap-1.5"
              >
                <QrCode className="w-3.5 h-3.5" /> Đặt qua App
              </button>
            </div>
          </div>
        </div>
      )}

      <AppOrderQrModal open={qrOpen} onClose={() => setQrOpen(false)} />
    </WebPrShell>
  );
}

"use client";

import React, { useState } from "react";
import { Calendar, Newspaper, QrCode, X } from "lucide-react";
import { WebPrShell, WebBreadcrumb } from "@/components/WebPrShell";
import { WebPageHeader } from "@/components/WebDishCard";
import { AppOrderQrModal } from "@/components/AppOrderQrModal";
import { type NewsArticle } from "@/lib/web-pr-data";
import { useSiteConfig } from "@/lib/site-config-client";

export default function NewsAndEventsPage() {
  const { config: siteConfig } = useSiteConfig();
  const [selectedArticle, setSelectedArticle] = useState<NewsArticle | null>(null);
  const [qrOpen, setQrOpen] = useState(false);

  return (
    <WebPrShell onOpenQr={() => setQrOpen(true)}>
      <WebBreadcrumb current="Tin tức sự kiện" />

      <section className="max-w-[1200px] mx-auto px-4 py-10 md:py-12 space-y-8">
        <WebPageHeader
          badge="Bản tin & Sự kiện"
          title="Tin Tức & Sự Kiện SmartDine"
          subtitle="Hương Vị Hà Thành · Yum Yum!"
        />

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {siteConfig.newsArticles.map((art) => (
            <article
              key={art.id}
              onClick={() => setSelectedArticle(art)}
              className="group rounded-[24px] border border-[#FFE4E8] bg-pure-white shadow-foodgo-card hover:-translate-y-1 hover:shadow-floating transition-all grid grid-cols-1 sm:grid-cols-12 overflow-hidden cursor-pointer"
            >
              <div className="sm:col-span-5 bg-[#FFF8F9] p-4 flex items-center justify-center border-b sm:border-b-0 sm:border-r border-[#FFF0F2]">
                <img
                  src={art.img}
                  alt={art.title}
                  className="max-h-44 object-contain mix-blend-multiply group-hover:scale-105 transition-transform duration-300"
                />
              </div>
              <div className="sm:col-span-7 p-5 flex flex-col justify-between gap-3">
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-[11px] font-bold">
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-foodgo-tint text-foodgo-red">
                      <Newspaper className="w-3 h-3" />
                      {art.category}
                    </span>
                    <span className="inline-flex items-center gap-1 text-foodgo-muted">
                      <Calendar className="w-3 h-3" />
                      {art.date}
                    </span>
                  </div>
                  <h2 className="text-base font-extrabold text-foodgo-dark leading-snug group-hover:text-foodgo-red transition-colors">
                    {art.title}
                  </h2>
                  <p className="text-xs text-foodgo-muted leading-relaxed">{art.excerpt}</p>
                </div>

                <div>
                  <span className="inline-flex items-center justify-center px-4 h-8 rounded-full bg-foodgo-gradient text-pure-white text-[11px] font-extrabold shadow-foodgo-red">
                    Đọc chi tiết
                  </span>
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* Cute Article Reader Modal */}
      {selectedArticle && (
        <div
          onClick={() => setSelectedArticle(null)}
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="animate-modal-pop max-w-xl w-full max-h-[calc(100dvh-28px)] overflow-y-auto bg-pure-white rounded-[26px] shadow-floating"
          >
            <div className="bg-foodgo-gradient text-pure-white px-5 py-3.5 flex items-center justify-between gap-2 sticky top-0">
              <span className="text-xs font-extrabold uppercase tracking-wider">
                {selectedArticle.category} · {selectedArticle.date}
              </span>
              <button
                type="button"
                onClick={() => setSelectedArticle(null)}
                aria-label="Đóng bài viết"
                className="w-7 h-7 rounded-full bg-pure-white/25 hover:bg-pure-white/35 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-6 space-y-4">
              <h3 className="text-xl font-extrabold text-foodgo-dark leading-snug">
                {selectedArticle.title}
              </h3>
              <div className="bg-[#FFF8F9] rounded-[18px] p-4 flex items-center justify-center h-52 border border-[#FFE4E8]">
                <img
                  src={selectedArticle.img}
                  alt={selectedArticle.title}
                  className="max-h-full max-w-full object-contain mix-blend-multiply"
                />
              </div>
              <div className="space-y-3 text-sm text-foodgo-dark/85 leading-relaxed text-justify">
                {selectedArticle.paragraphs.map((p, i) => (
                  <p key={i}>{p}</p>
                ))}
              </div>
              <div className="pt-3 border-t border-[#FFF0F2] flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedArticle(null);
                    setQrOpen(true);
                  }}
                  className="px-5 h-9 rounded-full bg-foodgo-gradient text-pure-white text-xs font-extrabold shadow-foodgo-red inline-flex items-center gap-1.5"
                >
                  <QrCode className="w-3.5 h-3.5" /> Đặt món ngay trên App
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedArticle(null)}
                  className="px-4 h-9 rounded-full bg-foodgo-surface text-foodgo-dark text-xs font-extrabold"
                >
                  Đóng
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <AppOrderQrModal open={qrOpen} onClose={() => setQrOpen(false)} />
    </WebPrShell>
  );
}

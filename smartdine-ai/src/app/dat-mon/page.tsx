"use client";

import React, { useState } from "react";
import {
  Smartphone,
  QrCode,
  Copy,
  Check,
  ExternalLink,
  UtensilsCrossed,
  CalendarDays,
  Sparkles,
  Users,
  Phone,
} from "lucide-react";
import { WebPrShell, WebBreadcrumb } from "@/components/WebPrShell";
import { WebPageHeader } from "@/components/WebDishCard";
import { AppOrderQrModal, QrCodeBox } from "@/components/AppOrderQrModal";
import { KawaiiYumMascot } from "@/components/FoodgoSplash";
import { useSiteConfig } from "@/lib/site-config-client";
import { useMobileLink } from "@/lib/mobile-link-client";

export default function AppHandoffPage() {
  const { config: siteConfig } = useSiteConfig();
  const mobile = useMobileLink();
  const sp = siteConfig.siteProfile;
  const [copied, setCopied] = useState(false);
  const [qrOpen, setQrOpen] = useState(false);

  const appUrl = mobile.expoUrl;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(appUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <WebPrShell onOpenQr={() => setQrOpen(true)}>
      <WebBreadcrumb current="Đặt món qua App" />

      <section className="max-w-[1200px] mx-auto px-4 py-10 md:py-14 space-y-10">
        <WebPageHeader
          badge={sp.appGuideBadge || "Đồng bộ SmartDine App"}
          title={sp.appGuideTitle || "Đặt Món & Chọn Bàn Qua SmartDine App"}
          subtitle={sp.appGuideSubtitle || "Yum Yum · Nhanh chóng · An toàn dị ứng 100%"}
        />

        {/* Cute Gradient App QR + Copyable Link Card */}
        <div className="rounded-[28px] bg-foodgo-gradient p-6 sm:p-10 grid grid-cols-1 md:grid-cols-12 gap-8 items-center text-pure-white shadow-floating relative overflow-hidden">
          <div className="md:col-span-7 space-y-4 relative z-10">
            <div className="inline-flex items-center gap-2 px-3 py-1 bg-pure-white/25 rounded-full text-xs font-extrabold">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Ứng dụng dễ thương dành cho thực khách</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-extrabold leading-snug">
              {sp.appGuideHeadline || "Quét Mã QR Hoặc Mở Đường Link Để Bắt Đầu Đặt Món"}
            </h2>
            <p className="text-sm text-pure-white/95 leading-relaxed">
              {sp.appGuideBody ||
                "Website dùng để giới thiệu quán & trưng bày thực đơn. Để đặt món tùy chỉnh khẩu vị, chọn bàn trống giữ chỗ 120 phút và trò chuyện với Trợ lý AI lọc dị ứng, mời quý khách mở SmartDine App ngay bên dưới."}
            </p>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 pt-1">
              <div className="flex-1 flex items-center gap-2 rounded-full bg-pure-white text-foodgo-dark pl-4 pr-1.5 py-1.5 shadow-sm">
                <span className="text-xs font-bold truncate flex-1 select-all">{appUrl}</span>
                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex items-center gap-1 px-3.5 h-8 rounded-full bg-foodgo-tint hover:bg-[#FFE1E6] text-xs font-extrabold text-foodgo-red shrink-0 transition-colors"
                >
                  {copied ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-safe-green" />
                      <span className="text-safe-green">Đã chép</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Sao chép</span>
                    </>
                  )}
                </button>
              </div>
              <a
                href={appUrl}
                className="inline-flex items-center justify-center gap-2 px-6 h-11 rounded-full bg-foodgo-dark hover:bg-black text-pure-white text-xs font-extrabold shadow-floating whitespace-nowrap shrink-0 hover:scale-105 transition-transform"
              >
                <Smartphone className="w-4 h-4 text-foodgo-pink" />
                <span>Mở Expo Go</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
            <p className="text-[11px] text-pure-white/85">
              Cài <strong>Expo Go</strong> miễn phí trên iOS / Android, kết nối cùng mạng Wi-Fi (API LAN:{" "}
              <span className="font-mono font-bold">{mobile.apiBaseUrl}</span>), rồi quét mã QR bên phải.
            </p>
          </div>

          <div className="md:col-span-5 flex flex-col items-center md:items-end gap-3 relative z-10">
            <div className="bg-pure-white text-foodgo-dark p-5 rounded-[24px] shadow-floating text-center space-y-2.5 w-full max-w-[270px] border-2 border-pure-white/80">
              <div className="flex items-center justify-center gap-2">
                <KawaiiYumMascot excited size="sm" />
                <span className="font-brand text-2xl text-foodgo-red">Yum Yum!</span>
              </div>
              <QrCodeBox value={appUrl} size={172} />
              <p className="text-xs font-extrabold text-foodgo-red inline-flex items-center gap-1">
                <QrCode className="w-4 h-4" />
                <span>Quét QR bằng điện thoại</span>
              </p>
            </div>
          </div>
        </div>

        {/* 3 Clear Cute Steps Inside App */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {(sp.appGuideSteps ?? []).map((s, idx) => {
            const GUIDE_ICONS = [UtensilsCrossed, CalendarDays, Sparkles];
            const Icon = GUIDE_ICONS[idx % GUIDE_ICONS.length];
            const stepLabel = `Bước ${idx + 1}`;
            return (
              <div
                key={`${s.title}-${idx}`}
                className="rounded-[22px] border border-[#FFE4E8] bg-[#FFF8F9] p-5 space-y-2.5 shadow-foodgo-card hover:-translate-y-1 transition-transform"
              >
                <div className="flex items-center gap-2.5">
                  <span className="w-10 h-10 rounded-[14px] bg-foodgo-gradient text-pure-white flex items-center justify-center shadow-foodgo-red">
                    <Icon className="w-4 h-4" />
                  </span>
                  <span className="text-xs font-extrabold uppercase text-foodgo-red">{stepLabel}</span>
                </div>
                <h3 className="text-sm font-extrabold text-foodgo-dark">{s.title}</h3>
                <p className="text-xs text-foodgo-muted leading-relaxed">{s.desc}</p>
              </div>
            );
          })}
        </div>
        {/* Multi-Table Group Negotiation Policy Banner */}
        <div className="rounded-[22px] border border-[#FFD6DC] bg-[#FFF5F6] p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-foodgo-card">
          <div className="space-y-1.5">
            <p className="text-xs font-extrabold uppercase text-foodgo-red inline-flex items-center gap-1.5">
              <Users className="w-4 h-4" />
              <span>
                Đặt trên {siteConfig.reservationPolicy.maxOnlineTables} bàn hoặc trên{" "}
                {siteConfig.reservationPolicy.maxOnlineGuests} khách?
              </span>
            </p>
            <p className="text-xs sm:text-[13px] text-foodgo-dark/85 leading-relaxed">
              {siteConfig.reservationPolicy.negotiationNotice}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <a
              href={`tel:${sp.hotline.replace(/\s+/g, "")}`}
              className="inline-flex items-center gap-1.5 px-5 h-10 rounded-full bg-foodgo-gradient text-pure-white text-xs font-extrabold shadow-foodgo-red"
            >
              <Phone className="w-3.5 h-3.5" />
              <span>Gọi lễ tân {sp.hotline}</span>
            </a>
          </div>
        </div>
      </section>

      <AppOrderQrModal open={qrOpen} onClose={() => setQrOpen(false)} />
    </WebPrShell>
  );
}

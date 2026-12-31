"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  Flame,
  ShieldCheck,
  Clock,
  Award,
  MapPin,
  QrCode,
  ArrowRight,
  Users,
  Sparkles,
} from "lucide-react";
import { WebPrShell, WebBreadcrumb } from "@/components/WebPrShell";
import { WebPageHeader } from "@/components/WebDishCard";
import { AppOrderQrModal } from "@/components/AppOrderQrModal";
import { KawaiiYumMascot } from "@/components/FoodgoSplash";
import { useSiteConfig } from "@/lib/site-config-client";

export default function AboutPage() {
  const { config: siteConfig } = useSiteConfig();
  const sp = siteConfig.siteProfile;
  const [qrOpen, setQrOpen] = useState(false);

  return (
    <WebPrShell onOpenQr={() => setQrOpen(true)}>
      <WebBreadcrumb current="Giới thiệu" />

      <section className="max-w-[1200px] mx-auto px-4 py-10 md:py-12 space-y-12">
        <WebPageHeader
          badge={sp.aboutBadge || "Câu chuyện SmartDine"}
          title={sp.aboutTitle || "Giới Thiệu SmartDine Việt Nam"}
          subtitle={sp.aboutSubtitle || "Hương Vị Hà Thành · Yum Yum!"}
        />

        {/* Cute Split Story Section */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-8 lg:gap-10 items-center">
          <div className="md:col-span-5">
            <div className="relative rounded-[28px] border border-[#FFE4E8] shadow-floating bg-[#FFF8F9] p-3.5">
              <div className="grid grid-cols-2 gap-3">
                {(sp.welcomeImages ?? []).slice(0, 4).map((imgSrc, idx) => (
                  <img
                    key={`${imgSrc}-${idx}`}
                    src={imgSrc}
                    alt={`${sp.brandName} - ảnh ${idx + 1}`}
                    className="w-full h-36 object-cover rounded-[18px] bg-pure-white shadow-sm"
                  />
                ))}
              </div>
              <div className="hidden sm:flex items-center gap-2 absolute -bottom-4 -right-3 bg-pure-white border-2 border-[#FFD6DC] rounded-full pl-2 pr-4 py-1 shadow-floating">
                <KawaiiYumMascot size="sm" />
                <span className="text-xs font-extrabold text-foodgo-red">Yum Yum!</span>
              </div>
            </div>
          </div>

          <div className="md:col-span-7 space-y-4">
            <p className="font-brand text-2xl text-foodgo-red">Welcome to {sp.brandName}</p>
            <h2 className="text-xl sm:text-2xl font-extrabold text-foodgo-dark leading-snug">
              {sp.storyHeadline}
            </h2>
            <p className="text-sm text-foodgo-muted leading-relaxed text-justify">
              {sp.storyBody1}
            </p>
            <p className="text-sm text-foodgo-muted leading-relaxed text-justify">
              {sp.storyBody2}
            </p>

            <div className="flex flex-wrap gap-3 pt-2">
              <Link
                href="/thuc-don"
                className="inline-flex items-center gap-1.5 px-6 h-10 rounded-full bg-foodgo-gradient text-pure-white text-xs font-extrabold shadow-foodgo-red hover:scale-105 transition-transform"
              >
                <span>Xem Thực Đơn 30 Món</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <button
                type="button"
                onClick={() => setQrOpen(true)}
                className="inline-flex items-center gap-1.5 px-5 h-10 rounded-full border-2 border-foodgo-red text-foodgo-red hover:bg-foodgo-tint text-xs font-extrabold transition-colors"
              >
                <QrCode className="w-4 h-4" />
                <span>Đặt Món Qua App</span>
              </button>
            </div>
          </div>
        </div>

        {/* 4 Core Values */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {(sp.aboutValues ?? []).map((v, idx) => {
            const ABOUT_ICONS = [Flame, ShieldCheck, Clock, Award];
            const Icon = ABOUT_ICONS[idx % ABOUT_ICONS.length];
            return (
              <div
                key={`${v.title}-${idx}`}
                className="rounded-[22px] border border-[#FFE4E8] bg-[#FFF8F9] p-5 space-y-2.5 shadow-foodgo-card hover:-translate-y-1 transition-transform"
              >
                <div className="w-11 h-11 rounded-[15px] bg-foodgo-gradient text-pure-white flex items-center justify-center shadow-foodgo-red">
                  <Icon className="w-5 h-5" />
                </div>
                <h3 className="text-sm font-extrabold text-foodgo-dark">{v.title}</h3>
                <p className="text-xs text-foodgo-muted leading-relaxed">{v.desc}</p>
              </div>
            );
          })}
        </div>

        {/* Live Chefs & Staff Team Showcase (Managed in /admin/staff) */}
        {siteConfig.chefs.length > 0 && (
          <div className="space-y-6">
            <div className="text-center space-y-1">
              <span className="inline-flex items-center gap-1 px-3 py-0.5 rounded-full bg-foodgo-tint text-foodgo-red text-[10px] font-extrabold uppercase tracking-wider">
                <Sparkles className="w-3 h-3" /> Nghệ nhân Bếp &amp; Điều hành
              </span>
              <h2 className="text-2xl font-extrabold text-foodgo-dark">
                Đội Ngũ Đầu Bếp &amp; Quản Lý SmartDine
              </h2>
              <p className="text-xs text-foodgo-muted">
                Dữ liệu cập nhật trực tiếp từ Cổng Quản trị · Đảm bảo chuẩn vị và an toàn thực phẩm.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {siteConfig.chefs.map((c) => (
                <div
                  key={c.id}
                  className="rounded-[22px] border border-[#FFE4E8] bg-pure-white p-5 shadow-foodgo-card flex flex-col items-center text-center space-y-3 hover:-translate-y-1 transition-transform"
                >
                  <div className="w-20 h-20 rounded-full p-1 bg-foodgo-gradient shadow-foodgo-red">
                    <img
                      src={c.avatarUrl}
                      alt={c.fullName}
                      className="w-full h-full object-cover rounded-full bg-pure-white"
                    />
                  </div>
                  <div className="space-y-1">
                    <span className="inline-block px-2.5 py-0.5 rounded-full bg-foodgo-tint text-foodgo-red text-[10px] font-extrabold">
                      {c.experienceYears} năm kinh nghiệm
                    </span>
                    <h3 className="text-sm font-extrabold text-foodgo-dark">{c.fullName}</h3>
                    <p className="text-[11px] font-bold text-foodgo-red">{c.roleTitle}</p>
                    {c.specialty && (
                      <p className="text-[11px] font-semibold text-foodgo-dark/80">{c.specialty}</p>
                    )}
                    {c.bio && (
                      <p className="text-[11px] text-foodgo-muted leading-relaxed pt-1">{c.bio}</p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Dining Spaces & 4 Branches */}
        <div className="space-y-6">
          <div className="text-center space-y-1">
            <span className="inline-flex items-center gap-1 px-3 py-0.5 rounded-full bg-foodgo-tint text-foodgo-red text-[10px] font-extrabold uppercase tracking-wider">
              <Sparkles className="w-3 h-3" /> {siteConfig.branches.length} cơ sở Hà Nội &amp; TP.HCM
            </span>
            <h2 className="text-2xl font-extrabold text-foodgo-dark">
              Hệ Thống Cơ Sở &amp; Không Gian Quán
            </h2>
            <p className="text-xs text-foodgo-muted">
              Mỗi cơ sở có 12 bàn chia 3 khu vực: Trong nhà, Sân vườn và Phòng VIP riêng tư.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {siteConfig.branches.map((b) => (
              <div
                key={b.code}
                className="rounded-[22px] border border-[#FFE4E8] bg-pure-white p-5 shadow-foodgo-card flex items-start justify-between gap-4 hover:-translate-y-0.5 transition-transform"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2">
                    <span className="px-3 py-0.5 rounded-full bg-foodgo-gradient text-pure-white text-[11px] font-extrabold">
                      {b.code} · {b.city}
                    </span>
                    <span className="text-[11px] font-bold text-safe-green">{b.hours}</span>
                  </div>
                  <p className="text-sm font-extrabold text-foodgo-dark inline-flex items-start gap-1.5">
                    <MapPin className="w-4 h-4 text-foodgo-red shrink-0 mt-0.5" />
                    <span>{b.address}</span>
                  </p>
                  <p className="text-xs text-foodgo-muted inline-flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5 text-foodgo-pink" />
                    <span>{b.note}</span>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setQrOpen(true)}
                  className="px-3.5 py-2 rounded-full bg-foodgo-tint border border-[#FFD6DC] text-foodgo-red hover:bg-foodgo-red hover:text-pure-white text-[11px] font-extrabold whitespace-nowrap transition-colors shrink-0"
                >
                  Đặt bàn App
                </button>
              </div>
            ))}
          </div>
        </div>
      </section>

      <AppOrderQrModal open={qrOpen} onClose={() => setQrOpen(false)} />
    </WebPrShell>
  );
}

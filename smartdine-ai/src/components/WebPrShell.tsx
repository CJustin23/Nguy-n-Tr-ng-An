"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Phone,
  MapPin,
  Mail,
  QrCode,
  Smartphone,
  Menu,
  X,
  Send,
  ArrowUp,
  MessageCircle,
  Clock,
  Check,
  LayoutDashboard,
  ChevronRight,
  Sparkles,
} from "lucide-react";
import { useSiteConfig } from "@/lib/site-config-client";
import { KawaiiYumMascot } from "@/components/FoodgoSplash";

const NAV_ITEMS = [
  { href: "/", label: "TRANG CHỦ" },
  { href: "/gioi-thieu", label: "GIỚI THIỆU" },
  { href: "/thuc-don", label: "THỰC ĐƠN" },
  { href: "/hinh-anh", label: "HÌNH ẢNH" },
  { href: "/tin-tuc", label: "TIN TỨC SỰ KIỆN" },
  { href: "/dat-mon", label: "ĐẶT MÓN APP" },
  { href: "/lien-he", label: "LIÊN HỆ" },
];

export function WebBreadcrumb({ current }: { current: string }) {
  return (
    <div className="bg-[#FFF8F9] border-b border-[#FFE4E8] py-3">
      <div className="max-w-[1200px] mx-auto px-4 flex items-center gap-1.5 text-xs font-semibold text-foodgo-muted">
        <Link href="/" className="hover:text-foodgo-red transition-colors">
          Trang chủ
        </Link>
        <ChevronRight className="w-3.5 h-3.5 text-foodgo-pink" />
        <span className="text-foodgo-red font-extrabold">{current}</span>
      </div>
    </div>
  );
}

export function WebPrShell({
  children,
  onOpenQr,
}: {
  children: React.ReactNode;
  onOpenQr: () => void;
}) {
  const pathname = usePathname();
  const { config: siteConfig } = useSiteConfig();
  const sp = siteConfig.siteProfile;
  const branches = siteConfig.branches;
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [newsletterEmail, setNewsletterEmail] = useState("");
  const [newsletterSent, setNewsletterSent] = useState(false);

  const handleNewsletter = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newsletterEmail.trim()) return;
    setNewsletterSent(true);
    setNewsletterEmail("");
    window.setTimeout(() => setNewsletterSent(false), 3500);
  };

  const scrollToTop = () => {
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-pure-white text-foodgo-dark pb-14 md:pb-0">
      {sp.showPromoStrip && sp.promoStripText?.trim() && (
        <div className="bg-foodgo-dark text-pure-white text-[11px] sm:text-xs font-semibold text-center px-4 py-1.5 tracking-wide">
          {sp.promoStripText}
        </div>
      )}
      {/* =====================================================================
          TOP KAWAII BRAND HEADER (Blush Cream + Mascot + Lobster Script Logo)
      ===================================================================== */}
      <div
        className="border-b border-[#FFE4E8] bg-[#FFF8F9]"
        style={{
          backgroundImage:
            "radial-gradient(#FFD8DF 1.2px, transparent 1.2px), radial-gradient(#FFE8EC 1.2px, #FFF8F9 1.2px)",
          backgroundSize: "24px 24px",
          backgroundPosition: "0 0, 12px 12px",
        }}
      >
        <div className="max-w-[1200px] mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-3.5 group">
            <div className="w-[62px] h-[62px] sm:w-[68px] sm:h-[68px] rounded-[22px] bg-foodgo-gradient p-1 flex items-center justify-center shadow-foodgo-red group-hover:scale-105 transition-transform shrink-0">
              <KawaiiYumMascot size="sm" />
            </div>
            <div className="leading-tight">
              <div className="flex items-center gap-2">
                <p className="font-brand text-3xl sm:text-[36px] text-foodgo-red leading-none drop-shadow-[0_2px_6px_rgba(239,42,57,0.14)]">
                  {sp.brandName.replace(/\s*Việt Nam$/i, "") || "SmartDine"}
                </p>
                <span className="hidden sm:inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-pure-white border border-[#FFD6DC] text-[10px] font-extrabold text-foodgo-red shadow-sm">
                  <Sparkles className="w-3 h-3" /> Yum Yum!
                </span>
              </div>
              <p className="text-xs sm:text-[13px] font-extrabold text-foodgo-dark/85 mt-1">
                {sp.tagline}
              </p>
            </div>
          </Link>

          <div className="hidden md:flex items-center">
            <a
              href={`tel:${sp.hotline.replace(/\s+/g, "")}`}
              className="flex items-center gap-3 rounded-full bg-pure-white/95 border border-[#FFE1E6] pl-2 pr-5 py-1.5 shadow-foodgo-card hover:border-foodgo-pink transition-colors"
            >
              <span className="w-10 h-10 rounded-full bg-foodgo-gradient text-pure-white flex items-center justify-center shadow-foodgo-red shrink-0">
                <Phone className="w-4 h-4 fill-pure-white" />
              </span>
              <div>
                <p className="text-[10px] font-extrabold uppercase tracking-wider text-foodgo-muted">
                  Hotline đặt món &amp; đặt bàn
                </p>
                <p className="text-base lg:text-lg font-extrabold text-foodgo-red tabular-nums leading-tight">
                  {sp.hotline} - {sp.supportPhone}
                </p>
                <p className="text-[11px] text-foodgo-muted">
                  {branches[0]?.address ?? "108 Lý Thường Kiệt, Hoàn Kiếm, Hà Nội"}
                </p>
              </div>
            </a>
          </div>
        </div>
      </div>

      {/* =====================================================================
          CRIMSON-PINK GRADIENT MULTI-PAGE NAVBAR (Synced with /app)
      ===================================================================== */}
      <nav
        aria-label="Điều hướng chính Website"
        className="sticky top-0 z-40 bg-foodgo-gradient text-pure-white shadow-foodgo-red"
      >
        <div className="max-w-[1200px] mx-auto px-4">
          {/* Desktop / Medium+ Pill Tab Bar */}
          <div className="hidden md:flex items-center justify-between h-[52px] gap-2">
            <ul className="flex items-center justify-center flex-1 gap-1 overflow-x-auto no-scrollbar py-1">
              {NAV_ITEMS.map((item) => {
                const isActive = pathname === item.href;
                return (
                  <li key={item.href} className="shrink-0">
                    <Link
                      href={item.href}
                      className={`inline-flex items-center px-3 lg:px-3.5 h-8 rounded-full text-[11px] lg:text-xs font-extrabold tracking-wide whitespace-nowrap transition-all ${
                        isActive
                          ? "bg-pure-white text-foodgo-red shadow-sm"
                          : "text-pure-white/95 hover:bg-pure-white/20"
                      }`}
                    >
                      {item.label}
                    </Link>
                  </li>
                );
              })}
            </ul>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={onOpenQr}
                className="inline-flex items-center gap-1 px-3 h-8 rounded-full bg-pure-white text-foodgo-red text-[11px] font-extrabold hover:scale-105 active:scale-95 transition-transform shadow-sm whitespace-nowrap"
              >
                <QrCode className="w-3.5 h-3.5" />
                <span>QR ĐẶT MÓN</span>
              </button>
              <Link
                href="/dat-mon"
                className="inline-flex items-center gap-1 px-3 h-8 rounded-full bg-foodgo-dark text-pure-white text-[11px] font-extrabold hover:bg-black transition-colors whitespace-nowrap"
              >
                <Smartphone className="w-3.5 h-3.5" />
                <span>Tải App Mobile</span>
              </Link>
              <Link
                href="/admin/login"
                title="Cổng Quản trị Admin"
                className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-pure-white/20 text-pure-white/95 transition-colors"
              >
                <LayoutDashboard className="w-4 h-4" />
              </Link>
            </div>
          </div>

          {/* Mobile Narrow Viewport Nav Bar (< md 768px) */}
          <div className="md:hidden flex items-center justify-between h-[50px] gap-2">
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Mở menu điều hướng"
              className="w-9 h-9 rounded-full flex items-center justify-center text-pure-white hover:bg-pure-white/20"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>

            <a
              href={`tel:${sp.hotline.replace(/\s+/g, "")}`}
              className="text-sm font-extrabold tracking-wide tabular-nums truncate"
            >
              {sp.hotline} - {sp.supportPhone}
            </a>

            <button
              type="button"
              onClick={onOpenQr}
              className="inline-flex items-center gap-1 px-3 h-8 rounded-full bg-pure-white text-foodgo-red text-[11px] font-extrabold shrink-0 shadow-sm"
            >
              <QrCode className="w-3.5 h-3.5" />
              <span>App</span>
            </button>
          </div>
        </div>

        {/* Slide-down Mobile Navigation Drawer */}
        {mobileMenuOpen && (
          <div className="md:hidden bg-[#D61F2D] border-t border-pure-white/20 px-4 py-3 space-y-1.5">
            {NAV_ITEMS.map((item) => {
              const isActive = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className={`block py-2 px-4 rounded-full text-xs font-extrabold uppercase tracking-wide ${
                    isActive
                      ? "bg-pure-white text-foodgo-red"
                      : "text-pure-white hover:bg-pure-white/15"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onOpenQr();
              }}
              className="w-full text-center py-2.5 px-4 rounded-full text-xs font-extrabold uppercase tracking-wide bg-pure-white text-foodgo-red"
            >
              Quét Mã QR Đặt Món Qua App
            </button>
          </div>
        )}
      </nav>

      {/* Main Content */}
      <main className="flex-1">{children}</main>

      {/* =====================================================================
          WARM ESPRESSO KAWAII FOOTER (Synced with #3C2F2F + Mascot)
      ===================================================================== */}
      <footer className="bg-foodgo-dark text-pure-white border-t-4 border-foodgo-red">
        <div className="max-w-[1200px] mx-auto px-4 py-12 grid grid-cols-1 md:grid-cols-12 gap-8">
          <div className="md:col-span-6 space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-[16px] bg-foodgo-gradient p-1 flex items-center justify-center shrink-0">
                <KawaiiYumMascot size="sm" />
              </div>
              <div>
                <h2 className="font-brand text-3xl text-pure-white leading-none">
                  {sp.brandName}
                </h2>
                <p className="text-[11px] font-extrabold uppercase tracking-widest text-foodgo-pink mt-1">
                  {sp.tagline}
                </p>
              </div>
            </div>
            <ul className="space-y-2 text-xs sm:text-[13px] text-pure-white/85 leading-relaxed">
              {branches.map((b) => (
                <li key={b.code} className="flex items-start gap-2">
                  <MapPin className="w-3.5 h-3.5 text-foodgo-pink shrink-0 mt-1" />
                  <span>
                    <strong className="text-pure-white">{b.code}:</strong> {b.address}
                  </span>
                </li>
              ))}
              <li className="flex items-center gap-2 pt-1">
                <Phone className="w-3.5 h-3.5 text-foodgo-pink shrink-0" />
                <span>
                  <strong className="text-pure-white">Điện thoại:</strong> {sp.hotline} -{" "}
                  {sp.supportPhone}
                </span>
              </li>
              <li className="flex items-center gap-2">
                <Mail className="w-3.5 h-3.5 text-foodgo-pink shrink-0" />
                <span>
                  <strong className="text-pure-white">Email:</strong> {sp.email}
                </span>
              </li>
            </ul>
          </div>

          <div className="md:col-span-3 space-y-4">
            <div className="space-y-2">
              <h3 className="text-sm font-extrabold uppercase tracking-wider text-foodgo-pink">
                Đăng ký nhận ưu đãi
              </h3>
              <p className="text-xs text-pure-white/75 leading-relaxed">
                Nhận thông báo món mới, voucher dễ thương &amp; điểm thưởng Yum Rewards từ SmartDine
              </p>
              <form onSubmit={handleNewsletter} className="flex items-center gap-1.5">
                <input
                  type="email"
                  required
                  value={newsletterEmail}
                  onChange={(e) => setNewsletterEmail(e.target.value)}
                  placeholder="Email nhận tin"
                  className="flex-1 h-9 px-3.5 rounded-full bg-pure-white text-foodgo-dark text-xs focus:outline-none"
                />
                <button
                  type="submit"
                  className="h-9 px-4 rounded-full bg-foodgo-gradient hover:opacity-95 text-pure-white text-xs font-extrabold inline-flex items-center gap-1 shrink-0"
                >
                  <Send className="w-3 h-3" />
                  <span>Gửi</span>
                </button>
              </form>
              {newsletterSent && (
                <p className="text-[11px] font-bold text-[#4ADE80] inline-flex items-center gap-1">
                  <Check className="w-3.5 h-3.5" /> Đã đăng ký nhận tin ưu đãi SmartDine!
                </p>
              )}
            </div>

            <div className="space-y-1.5 pt-1 text-xs text-pure-white/75">
              <p className="font-extrabold text-pure-white uppercase tracking-wider">
                Trang riêng biệt
              </p>
              <div className="grid grid-cols-2 gap-x-2 gap-y-1">
                <Link href="/gioi-thieu" className="hover:text-foodgo-pink transition-colors">
                  Giới thiệu
                </Link>
                <Link href="/thuc-don" className="hover:text-foodgo-pink transition-colors">
                  Thực đơn 30 món
                </Link>
                <Link href="/hinh-anh" className="hover:text-foodgo-pink transition-colors">
                  Hình ảnh quán
                </Link>
                <Link href="/tin-tuc" className="hover:text-foodgo-pink transition-colors">
                  Tin tức sự kiện
                </Link>
                <Link href="/lien-he" className="hover:text-foodgo-pink transition-colors">
                  Liên hệ
                </Link>
                <Link href="/dat-mon" className="text-foodgo-pink font-bold hover:underline">
                  Đặt món qua App
                </Link>
              </div>
            </div>
          </div>

          <div className="md:col-span-3 space-y-4">
            <div className="rounded-[20px] border border-pure-white/15 bg-pure-white/5 p-4 space-y-2">
              <h3 className="text-sm font-extrabold uppercase tracking-wider text-foodgo-pink inline-flex items-center gap-1.5">
                <Clock className="w-4 h-4" />
                <span>Giờ mở cửa</span>
              </h3>
              <p className="text-sm font-extrabold text-pure-white">{sp.openingHours}</p>
              <p className="text-xs text-pure-white/75">
                Phục vụ cả Thứ 7 - Chủ nhật &amp; Ngày lễ
              </p>
            </div>

            <button
              type="button"
              onClick={onOpenQr}
              className="w-full py-2.5 px-4 rounded-full bg-foodgo-gradient hover:opacity-95 text-pure-white text-xs font-extrabold uppercase tracking-wide flex items-center justify-center gap-2 shadow-foodgo-red transition-all active:scale-95"
            >
              <QrCode className="w-4 h-4" />
              <span>Quét QR Đặt Món Trên App</span>
            </button>
          </div>
        </div>

        <div className="bg-[#2B2121] border-t border-pure-white/10">
          <div className="max-w-[1200px] mx-auto px-4 py-3.5 flex flex-wrap items-center justify-between gap-2 text-xs text-pure-white/65">
            <span>{sp.footerCopyright}</span>
            <span>{sp.footerCredit}</span>
          </div>
        </div>
      </footer>

      {/* Floating Outer-Gutter Action Stack */}
      <div className="hidden xl:flex fixed right-3 bottom-6 z-30 flex-col items-center gap-2.5">
        <button
          type="button"
          onClick={onOpenQr}
          title="Quét QR Đặt Món App"
          className="relative w-12 h-12 rounded-full bg-foodgo-gradient text-pure-white shadow-foodgo-red flex items-center justify-center hover:scale-110 transition-transform border-2 border-pure-white"
        >
          <QrCode className="w-5 h-5" />
        </button>
        <a
          href="tel:19006868"
          title="Gọi Hotline 1900 6868"
          className="w-11 h-11 rounded-full bg-foodgo-dark text-pure-white shadow-floating flex items-center justify-center hover:scale-110 transition-transform border-2 border-pure-white"
        >
          <Phone className="w-4 h-4" />
        </a>
        <Link
          href="/lien-he"
          title="Gửi tin nhắn Liên hệ"
          className="w-11 h-11 rounded-full bg-pure-white text-foodgo-red shadow-floating flex items-center justify-center hover:scale-110 transition-transform border-2 border-foodgo-pink"
        >
          <MessageCircle className="w-4 h-4" />
        </Link>
        <button
          type="button"
          onClick={scrollToTop}
          title="Lên đầu trang"
          className="w-9 h-9 rounded-full bg-foodgo-tint text-foodgo-red border border-[#FFD6DC] shadow flex items-center justify-center hover:bg-foodgo-red hover:text-pure-white transition-colors"
        >
          <ArrowUp className="w-4 h-4" />
        </button>
      </div>

      {/* Bottom Fixed Mobile Utility Strip */}
      <div className="md:hidden fixed bottom-0 inset-x-0 z-30 h-12 bg-foodgo-gradient text-pure-white grid grid-cols-3 divide-x divide-pure-white/25 text-xs font-extrabold shadow-[0_-2px_12px_rgba(239,42,57,0.22)]">
        <a href="tel:19006868" className="flex items-center justify-center gap-1.5">
          <Phone className="w-4 h-4" />
          <span>Gọi điện</span>
        </a>
        <button
          type="button"
          onClick={onOpenQr}
          className="flex items-center justify-center gap-1.5 bg-[#D61F2D]"
        >
          <Smartphone className="w-4 h-4" />
          <span>Đặt App QR</span>
        </button>
        <Link href="/lien-he" className="flex items-center justify-center gap-1.5">
          <MapPin className="w-4 h-4" />
          <span>Liên hệ</span>
        </Link>
      </div>
    </div>
  );
}

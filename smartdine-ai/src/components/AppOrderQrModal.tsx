"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import QRCode from "qrcode";
import {
  X,
  Smartphone,
  Copy,
  Check,
  ExternalLink,
  QrCode,
  UtensilsCrossed,
  CalendarDays,
  Sparkles,
} from "lucide-react";
import { formatVnd } from "@/lib/vn-text";
import { buildExpoDeepLink, useMobileLink } from "@/lib/mobile-link-client";

export interface QrDishPreview {
  id: number;
  name: string;
  price: number;
  imageUrl: string;
  categoryName?: string;
}

export function QrCodeBox({
  value,
  size = 188,
}: {
  value: string;
  size?: number;
}) {
  const [dataUrl, setDataUrl] = useState<string>("");

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(value, {
      width: size * 2,
      margin: 1,
      errorCorrectionLevel: "M",
      color: {
        dark: "#261C1C",
        light: "#FFFFFF",
      },
    })
      .then((url) => {
        if (active) setDataUrl(url);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [value, size]);

  if (!dataUrl) {
    return (
      <div
        style={{ width: size, height: size }}
        className="rounded-2xl bg-foodgo-surface animate-pulse mx-auto"
      />
    );
  }

  return (
    <img
      src={dataUrl}
      alt={`Mã QR mở ứng dụng SmartDine: ${value}`}
      width={size}
      height={size}
      className="rounded-xl block mx-auto"
    />
  );
}

export function AppOrderQrModal({
  open,
  dish,
  title,
  subtitle,
  onClose,
}: {
  open: boolean;
  dish?: QrDishPreview | null;
  title?: string;
  subtitle?: string;
  onClose: () => void;
}) {
  const mobile = useMobileLink();
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  const fullAppUrl = buildExpoDeepLink(mobile.expoUrl, dish ? { dish: dish.id } : undefined);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(fullAppUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore clipboard errors in restricted frames
    }
  };

  return (
    <div
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Quét mã QR hoặc mở đường link ứng dụng SmartDine"
      className="fixed inset-0 z-50 bg-black/55 flex items-center justify-center p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="animate-modal-pop w-full max-w-[420px] max-h-[calc(100dvh-24px)] overflow-y-auto no-scrollbar rounded-[24px] bg-pure-white shadow-floating"
      >
        {/* Top Crimson App Handoff Header */}
        <div className="bg-foodgo-gradient px-5 py-4 text-pure-white relative">
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="absolute top-3.5 right-3.5 w-8 h-8 rounded-full bg-pure-white/25 hover:bg-pure-white/35 flex items-center justify-center text-pure-white transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-pure-white/20 text-[10px] font-extrabold uppercase tracking-wider mb-1.5">
            <Smartphone className="w-3 h-3" />
            <span>SmartDine App</span>
          </div>
          <h2 className="text-lg font-extrabold leading-snug pr-9">
            {title || "Đặt món & Chọn bàn trên Ứng dụng"}
          </h2>
          <p className="text-[11px] text-pure-white/90 mt-1 leading-relaxed">
            {subtitle ||
              "Trang Web dùng để giới thiệu quán & thực đơn. Quét mã QR hoặc mở đường link bên dưới để đặt món và chọn bàn trực tiếp trên SmartDine App!"}
          </p>
        </div>

        {/* Body: Optional Selected Dish + Live QR + Copyable URL + Open App Button */}
        <div className="p-5 space-y-3">
          {dish && (
            <div className="rounded-[16px] bg-[#FFF4F6] border border-[#FFE1E6] p-2.5 flex items-center gap-3">
              <img
                src={dish.imageUrl}
                alt={dish.name}
                className="w-12 h-12 object-contain mix-blend-multiply shrink-0"
              />
              <div className="min-w-0">
                <p className="text-[10px] font-extrabold uppercase tracking-wider text-foodgo-red">
                  Món mở sẵn trên App
                </p>
                <p className="text-sm font-extrabold text-foodgo-dark truncate">{dish.name}</p>
                <p className="text-xs font-bold text-foodgo-muted tabular-nums">
                  {formatVnd(dish.price)}
                  {dish.categoryName ? ` · ${dish.categoryName}` : ""}
                </p>
              </div>
            </div>
          )}

          {/* Genuine Camera-Scannable QR Code */}
          <div className="rounded-[18px] bg-[#FAF8F6] border border-subtle-border p-3 text-center space-y-2">
            <div className="inline-block p-2.5 rounded-[16px] bg-pure-white shadow-foodgo-card border border-subtle-border/60">
              <QrCodeBox value={fullAppUrl} size={146} />
            </div>
            <p className="text-[11px] font-bold text-foodgo-dark inline-flex items-center justify-center gap-1.5">
              <QrCode className="w-3.5 h-3.5 text-foodgo-red" />
              <span>Quét bằng Camera iPhone hoặc app Expo Go (Android)</span>
            </p>
            <p className="text-[10.5px] text-foodgo-muted">
              Cài ứng dụng <strong>Expo Go</strong> miễn phí trên điện thoại &amp; kết nối cùng Wi-Fi
            </p>
          </div>

          {/* Direct Link + 1-Click Copy */}
          <div className="space-y-1.5">
            <p className="text-[11px] font-bold text-foodgo-muted">
              Hoặc mở đường link ứng dụng trực tiếp:
            </p>
            <div className="flex items-center gap-2 rounded-[14px] bg-foodgo-surface p-1.5 pl-3">
              <span className="text-xs font-semibold text-foodgo-dark truncate flex-1 select-all">
                {fullAppUrl}
              </span>
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1 px-3 h-8 rounded-[10px] bg-pure-white text-xs font-bold text-foodgo-dark hover:text-foodgo-red shadow-sm shrink-0 transition-colors"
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
          </div>

          {/* 3-step App flow pills */}
          <div className="grid grid-cols-3 gap-2 text-center text-[10px] font-bold text-foodgo-muted">
            <div className="rounded-xl bg-foodgo-surface/70 py-2 px-1.5 space-y-1">
              <UtensilsCrossed className="w-3.5 h-3.5 text-foodgo-red mx-auto" />
              <span>1. Chọn món</span>
            </div>
            <div className="rounded-xl bg-foodgo-surface/70 py-2 px-1.5 space-y-1">
              <CalendarDays className="w-3.5 h-3.5 text-foodgo-red mx-auto" />
              <span>2. Chọn bàn</span>
            </div>
            <div className="rounded-xl bg-foodgo-surface/70 py-2 px-1.5 space-y-1">
              <Sparkles className="w-3.5 h-3.5 text-foodgo-red mx-auto" />
              <span>3. AI hỗ trợ</span>
            </div>
          </div>

          {/* Big Primary CTA */}
          <div className="space-y-2">
            <a
              href={fullAppUrl}
              className="w-full h-12 rounded-[16px] bg-foodgo-red hover:bg-foodgo-red-dark text-pure-white text-sm font-extrabold shadow-foodgo-red flex items-center justify-center gap-2 transition-colors"
            >
              <Smartphone className="w-4 h-4" />
              <span>Mở trên ứng dụng Expo Go</span>
              <ExternalLink className="w-4 h-4" />
            </a>
            <Link
              href="/dat-mon"
              onClick={onClose}
              className="block text-center text-xs font-bold text-foodgo-muted hover:text-foodgo-red"
            >
              Xem hướng dẫn cài Expo Go &amp; đặt món trên điện thoại →
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

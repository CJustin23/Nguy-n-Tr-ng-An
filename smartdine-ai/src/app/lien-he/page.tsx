"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  MapPin,
  Phone,
  Mail,
  Clock,
  Send,
  CheckCircle2,
  QrCode,
  Smartphone,
  Users,
} from "lucide-react";
import { WebPrShell, WebBreadcrumb } from "@/components/WebPrShell";
import { WebPageHeader } from "@/components/WebDishCard";
import { AppOrderQrModal, QrCodeBox } from "@/components/AppOrderQrModal";
import { VietnamBranchMap } from "@/components/VietnamBranchMap";
import { useSiteConfig } from "@/lib/site-config-client";
import { useMobileLink } from "@/lib/mobile-link-client";

export default function ContactPage() {
  const { config: siteConfig } = useSiteConfig();
  const mobile = useMobileLink();
  const sp = siteConfig.siteProfile;
  const policy = siteConfig.reservationPolicy;
  const [qrOpen, setQrOpen] = useState(false);
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [branchCode, setBranchCode] = useState("CS1");
  const [email, setEmail] = useState("");
  const [requestedTables, setRequestedTables] = useState(policy.maxOnlineTables + 1);
  const [guestCount, setGuestCount] = useState(Math.max(16, policy.maxOnlineGuests + 4));
  const [bookingDate, setBookingDate] = useState("2026-12-20");
  const [bookingTime, setBookingTime] = useState("19:00");
  const [subject, setSubject] = useState("");
  const [content, setContent] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitErr, setSubmitErr] = useState<string | null>(null);
  const [submittedCode, setSubmittedCode] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const br = params.get("branch")?.trim().toUpperCase();
    const topic = params.get("topic")?.trim().toLowerCase();
    if (br) setBranchCode(br);
    if (topic === "group") {
      setSubject(
        `Đàm phán đặt từ ${policy.maxOnlineTables + 1} bàn / Tiệc đoàn (${br || "CS1"})`
      );
    }
  }, [policy.maxOnlineTables]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim() || !phone.trim() || !content.trim()) return;
    setSubmitting(true);
    setSubmitErr(null);
    try {
      const res = await fetch("/api/group-inquiries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerName: fullName,
          customerPhone: phone,
          email,
          branchCode,
          date: bookingDate,
          time: bookingTime,
          requestedTables,
          guestCount,
          subject: subject || `Đàm phán đặt ${requestedTables} bàn (${guestCount} khách)`,
          note: content,
          source: "WEB",
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setSubmitErr(data.error || "Không thể gửi yêu cầu. Vui lòng kiểm tra lại số điện thoại.");
        return;
      }
      setSubmittedCode(data.inquiry?.inquiryCode ?? null);
      setSubmitted(true);
    } catch {
      setSubmitErr("Mất kết nối máy chủ, vui lòng gọi trực tiếp Hotline cửa hàng.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <WebPrShell onOpenQr={() => setQrOpen(true)}>
      <WebBreadcrumb current="Liên hệ" />

      <section className="max-w-[1200px] mx-auto px-4 py-10 md:py-12 space-y-10">
        <WebPageHeader
          badge="Kết nối với chúng tôi"
          title="Liên Hệ Với SmartDine"
          subtitle="Hương Vị Hà Thành · Yum Yum!"
        />

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left Column: Branch Contact Directory + Embedded App QR Box */}
          <div className="lg:col-span-5 space-y-5">
            <div className="rounded-[24px] border border-[#FFE4E8] bg-[#FFF8F9] p-6 space-y-3.5 shadow-foodgo-card">
              <h2 className="font-brand text-2xl text-foodgo-red">{sp.brandName}</h2>
              <p className="text-xs font-extrabold uppercase tracking-wider text-foodgo-dark/70">
                Hệ thống cơ sở chính thức
              </p>

              <ul className="space-y-2.5 text-xs sm:text-[13px] text-foodgo-dark">
                {siteConfig.branches.map((b) => (
                  <li key={b.code} className="flex items-start gap-2">
                    <MapPin className="w-4 h-4 text-foodgo-red shrink-0 mt-0.5" />
                    <span>
                      <strong>{b.code}:</strong> {b.address}
                    </span>
                  </li>
                ))}
                <li className="flex items-center gap-2 pt-1">
                  <Phone className="w-4 h-4 text-foodgo-red shrink-0" />
                  <span>
                    <strong>Hotline đặt hàng:</strong>{" "}
                    <span className="font-extrabold text-foodgo-red">
                      {sp.hotline} - {sp.supportPhone}
                    </span>
                  </span>
                </li>
                <li className="flex items-center gap-2">
                  <Mail className="w-4 h-4 text-foodgo-red shrink-0" />
                  <span>
                    <strong>Email:</strong> {sp.email}
                  </span>
                </li>
                <li className="flex items-center gap-2">
                  <Clock className="w-4 h-4 text-foodgo-red shrink-0" />
                  <span>
                    <strong>Giờ mở cửa:</strong> {sp.openingHours}
                  </span>
                </li>
              </ul>
            </div>

            {/* Direct QR Card matching /app */}
            <div className="rounded-[24px] border border-[#FFD6DC] bg-pure-white p-5 shadow-foodgo-card flex items-center gap-4">
              <div className="shrink-0">
                <QrCodeBox value={mobile.expoUrl} size={104} />
              </div>
              <div className="space-y-2">
                <p className="text-xs font-extrabold uppercase text-foodgo-red">
                  Đặt món &amp; Chọn bàn trên App Mobile
                </p>
                <p className="text-xs text-foodgo-muted leading-relaxed">
                  Quét mã QR bằng điện thoại (ứng dụng Expo Go) để đặt món trước &amp; chọn bàn trống tức thì.
                </p>
                <Link
                  href="/dat-mon"
                  className="inline-flex items-center gap-1.5 px-4 h-8 rounded-full bg-foodgo-gradient text-pure-white text-[11px] font-extrabold shadow-foodgo-red"
                >
                  <Smartphone className="w-3.5 h-3.5" />
                  <span>Hướng dẫn Mở App</span>
                </Link>
              </div>
            </div>
          </div>

          {/* Right Column: Group Booking Negotiation & Contact Form */}
          <div className="lg:col-span-7 rounded-[24px] border border-[#FFE4E8] bg-pure-white p-6 shadow-foodgo-card space-y-4">
            <div className="rounded-[18px] border border-[#FFD6DC] bg-[#FFF5F6] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-1">
                <p className="text-xs font-extrabold text-foodgo-red flex items-center gap-1.5">
                  <Users className="w-4 h-4" />
                  <span>
                    Quy định đặt trên {policy.maxOnlineTables} bàn / đoàn trên{" "}
                    {policy.maxOnlineGuests} khách
                  </span>
                </p>
                <p className="text-[11.5px] text-foodgo-dark/80 leading-relaxed">
                  {policy.negotiationNotice}
                </p>
              </div>
              <a
                href={`tel:${sp.hotline.replace(/\s+/g, "")}`}
                className="shrink-0 inline-flex items-center justify-center gap-1.5 px-4 h-9 rounded-full bg-foodgo-gradient text-pure-white text-xs font-extrabold shadow-foodgo-red whitespace-nowrap"
              >
                <Phone className="w-3.5 h-3.5" />
                <span>Gọi {sp.hotline}</span>
              </a>
            </div>

            <h2 className="text-base font-extrabold text-foodgo-dark border-b border-[#FFF0F2] pb-3">
              Gửi thông tin liên hệ / Đặt tiệc &amp; Tư vấn
            </h2>

            {submitted ? (
              <div className="rounded-[20px] bg-safe-tint border border-safe-border p-6 text-center space-y-3">
                <CheckCircle2 className="w-10 h-10 text-safe-green mx-auto" />
                <p className="text-sm font-extrabold text-safe-green">
                  Cảm ơn {fullName}! SmartDine đã tiếp nhận yêu cầu đàm phán đặt {requestedTables} bàn ({guestCount} khách).
                </p>
                {submittedCode && (
                  <p className="inline-block px-3 py-1 rounded-full bg-pure-white border border-safe-border text-xs font-extrabold text-foodgo-dark">
                    Mã tiếp nhận: {submittedCode} · Cơ sở {branchCode}
                  </p>
                )}
                <p className="text-xs text-foodgo-muted">
                  Quản lý cơ sở sẽ gọi lại số <strong>{phone}</strong> để đàm phán sắp xếp ghép bàn liền kề &amp; thực đơn trong vòng 15 phút (hoặc gọi gấp {sp.hotline}).
                </p>
                <div className="flex items-center justify-center gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setSubmitted(false);
                      setSubmittedCode(null);
                      setFullName("");
                      setPhone("");
                      setEmail("");
                      setSubject("");
                      setContent("");
                    }}
                    className="px-5 h-9 rounded-full bg-foodgo-gradient text-pure-white text-xs font-extrabold shadow-foodgo-red"
                  >
                    Gửi yêu cầu khác
                  </button>
                  <button
                    type="button"
                    onClick={() => setQrOpen(true)}
                    className="px-4 h-9 rounded-full border border-foodgo-red text-foodgo-red text-xs font-extrabold inline-flex items-center gap-1"
                  >
                    <QrCode className="w-3.5 h-3.5" /> Đặt ≤ {policy.maxOnlineTables} bàn qua App
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-3.5 text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block font-bold text-foodgo-dark mb-1">Họ và tên *</label>
                    <input
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Vui lòng nhập họ và tên"
                      className="w-full h-10 px-3.5 rounded-[14px] border border-[#FFE1E6] bg-[#FFFDFD] focus:outline-none focus:border-foodgo-red"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-foodgo-dark mb-1">Số điện thoại *</label>
                    <input
                      type="tel"
                      required
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="VD: 0912345678"
                      className="w-full h-10 px-3.5 rounded-[14px] border border-[#FFE1E6] bg-[#FFFDFD] focus:outline-none focus:border-foodgo-red"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div>
                    <label className="block font-bold text-foodgo-dark mb-1">Cơ sở muốn đặt</label>
                    <select
                      value={branchCode}
                      onChange={(e) => setBranchCode(e.target.value)}
                      className="w-full h-10 px-2.5 rounded-[14px] border border-[#FFE1E6] bg-[#FFFDFD] font-bold focus:outline-none focus:border-foodgo-red"
                    >
                      {siteConfig.branches.map((b) => (
                        <option key={b.code} value={b.code}>
                          {b.code} — {b.city}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block font-bold text-foodgo-dark mb-1">Số bàn dự kiến</label>
                    <input
                      type="number"
                      min={1}
                      max={50}
                      value={requestedTables}
                      onChange={(e) => setRequestedTables(Math.max(1, Number(e.target.value) || 1))}
                      className="w-full h-10 px-3 rounded-[14px] border border-[#FFE1E6] bg-[#FFFDFD] font-bold tabular-nums focus:outline-none focus:border-foodgo-red"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-foodgo-dark mb-1">Số lượng khách</label>
                    <input
                      type="number"
                      min={1}
                      max={300}
                      value={guestCount}
                      onChange={(e) => setGuestCount(Math.max(1, Number(e.target.value) || 1))}
                      className="w-full h-10 px-3 rounded-[14px] border border-[#FFE1E6] bg-[#FFFDFD] font-bold tabular-nums focus:outline-none focus:border-foodgo-red"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-foodgo-dark mb-1">Giờ dự kiến</label>
                    <input
                      type="time"
                      value={bookingTime}
                      onChange={(e) => setBookingTime(e.target.value)}
                      className="w-full h-10 px-2.5 rounded-[14px] border border-[#FFE1E6] bg-[#FFFDFD] font-bold focus:outline-none focus:border-foodgo-red"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block font-bold text-foodgo-dark mb-1">Ngày dự kiến</label>
                    <input
                      type="date"
                      value={bookingDate}
                      onChange={(e) => setBookingDate(e.target.value)}
                      className="w-full h-10 px-3.5 rounded-[14px] border border-[#FFE1E6] bg-[#FFFDFD] focus:outline-none focus:border-foodgo-red"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-foodgo-dark mb-1">Địa chỉ Email</label>
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="Vui lòng nhập địa chỉ email"
                      className="w-full h-10 px-3.5 rounded-[14px] border border-[#FFE1E6] bg-[#FFFDFD] focus:outline-none focus:border-foodgo-red"
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-bold text-foodgo-dark mb-1">Chủ đề</label>
                  <input
                    type="text"
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    placeholder={`VD: Đàm phán đặt ${policy.maxOnlineTables + 1} bàn liên hoan công ty, ghép khu VIP...`}
                    className="w-full h-10 px-3.5 rounded-[14px] border border-[#FFE1E6] bg-[#FFFDFD] focus:outline-none focus:border-foodgo-red"
                  />
                </div>

                <div>
                  <label className="block font-bold text-foodgo-dark mb-1">Nội dung &amp; Yêu cầu sắp xếp *</label>
                  <textarea
                    rows={3}
                    required
                    value={content}
                    onChange={(e) => setContent(e.target.value)}
                    placeholder="VD: Cần ghép 5 bàn liền kề khu Trong nhà, có trẻ nhỏ & 2 khách dị ứng hải sản, tư vấn set lẩu..."
                    className="w-full p-3.5 rounded-[16px] border border-[#FFE1E6] bg-[#FFFDFD] focus:outline-none focus:border-foodgo-red"
                  />
                </div>

                {submitErr && (
                  <p className="text-xs font-bold text-foodgo-red bg-[#FFF1F2] border border-[#FFE1E6] rounded-xl px-3 py-2">
                    {submitErr}
                  </p>
                )}

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <button
                    type="submit"
                    disabled={submitting}
                    className="px-7 h-10 rounded-full bg-foodgo-gradient text-pure-white text-xs font-extrabold shadow-foodgo-red inline-flex items-center gap-1.5 hover:scale-105 transition-transform disabled:opacity-60"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>{submitting ? "Đang gửi..." : "Gửi thông tin liên hệ"}</span>
                  </button>
                  <button
                    type="reset"
                    onClick={() => {
                      setFullName("");
                      setPhone("");
                      setEmail("");
                      setSubject("");
                      setContent("");
                      setSubmitErr(null);
                    }}
                    className="px-5 h-10 rounded-full bg-foodgo-surface hover:bg-[#EAECEF] text-foodgo-dark text-xs font-bold"
                  >
                    Nhập lại
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>

        {/* Interactive GHN-Style Vietnam Store Locator Map */}
        <div className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <p className="text-xs font-extrabold uppercase text-foodgo-red">
                Bản đồ hệ thống {siteConfig.branches.length} cơ sở {sp.brandName}
              </p>
              <h2 className="text-xl font-extrabold text-foodgo-dark">
                Tra Cứu Cửa Hàng Trên Bản Đồ Việt Nam
              </h2>
            </div>
            <p className="text-xs text-foodgo-muted">
              Chọn tỉnh/thành, quận/huyện hoặc bấm &ldquo;Vị trí của tôi&rdquo; để tìm quán gần nhất
            </p>
          </div>

          <VietnamBranchMap
            branches={siteConfig.branches}
            brandName={sp.brandName}
            onOpenQr={() => setQrOpen(true)}
          />
        </div>
      </section>

      <AppOrderQrModal open={qrOpen} onClose={() => setQrOpen(false)} />
    </WebPrShell>
  );
}

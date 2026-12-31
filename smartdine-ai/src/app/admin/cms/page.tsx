"use client";

import React, { useEffect, useState, useCallback } from "react";
import dynamic from "next/dynamic";
import { Check, MapPin, Plus, RefreshCw, Trash2, ChevronDown } from "lucide-react";
import { AdminShell } from "@/components/AdminShell";
import { AdminImagePicker } from "@/components/AdminImagePicker";
import { resolveVietnamBranch } from "@/lib/vietnam-branches";
import type {
  BranchInfo,
  GalleryItem,
  HeroBannerSlide,
  NewsArticle,
  SiteProfileConfig,
} from "@/lib/web-pr-data";

const AdminBranchMapPicker = dynamic(() => import("@/components/AdminBranchMapPicker"), {
  ssr: false,
  loading: () => (
    <div className="h-[260px] rounded-xl bg-[#EFF6FF] flex items-center justify-center text-xs font-bold text-[#475569]">
      Đang tải bản đồ chọn tọa độ...
    </div>
  ),
});

const VN_PROVINCE_SUGGESTIONS = [
  "Hà Nội",
  "TP. Hồ Chí Minh",
  "Đà Nẵng",
  "Hải Phòng",
  "Cần Thơ",
  "Khánh Hòa",
  "Lâm Đồng",
  "Thừa Thiên Huế",
  "Quảng Ninh",
  "Bà Rịa - Vũng Tàu",
  "Bắc Ninh",
  "Nghệ An",
  "Thanh Hóa",
  "Bình Dương",
  "Đồng Nai",
  "Kiên Giang",
];

type CmsTab = "BRANCHES" | "BANNERS" | "CONTENT" | "BRAND";

export default function AdminCmsPage() {
  const [tab, setTab] = useState<CmsTab>("BRANCHES");
  const [contentSub, setContentSub] = useState<"NEWS" | "GALLERY">("NEWS");
  const [siteProfile, setSiteProfile] = useState<SiteProfileConfig | null>(null);
  const [heroBanners, setHeroBanners] = useState<HeroBannerSlide[]>([]);
  const [branches, setBranches] = useState<BranchInfo[]>([]);
  const [openPickerIdx, setOpenPickerIdx] = useState<number | null>(null);
  const [galleryPhotos, setGalleryPhotos] = useState<GalleryItem[]>([]);
  const [newsArticles, setNewsArticles] = useState<NewsArticle[]>([]);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const load = useCallback(async () => {
    const res = await fetch("/api/admin/settings");
    if (!res.ok) return;
    const data = await res.json();
    setSiteProfile(data.siteProfile ?? null);
    setHeroBanners(data.heroBanners ?? []);
    setBranches(data.branches ?? []);
    setGalleryPhotos(data.galleryPhotos ?? []);
    setNewsArticles(data.newsArticles ?? []);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const saveSection = async (payload: Record<string, unknown>, label: string) => {
    setSaving(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/admin/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ ok: false, text: data.error || "Lưu thất bại." });
        return;
      }
      setSiteProfile(data.siteProfile ?? siteProfile);
      setHeroBanners(data.heroBanners ?? heroBanners);
      setBranches(data.branches ?? branches);
      setGalleryPhotos(data.galleryPhotos ?? galleryPhotos);
      setNewsArticles(data.newsArticles ?? newsArticles);
      setFeedback({ ok: true, text: `Đã lưu ${label} và đồng bộ ngay ra Website.` });
    } finally {
      setSaving(false);
    }
  };

  return (
    <AdminShell
      title="Nội dung Website"
      subtitle="Quản lý ảnh quảng cáo, bài viết, thư viện ảnh và toàn bộ thông tin trên Website."
    >
      {/* Clean 4-Tab Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div className="inline-flex flex-wrap gap-1 bg-[#EFF2F6] p-1 rounded-xl">
          {[
            { k: "BRANCHES" as const, l: `Chi nhánh / Cửa hàng (${branches.length})` },
            { k: "BANNERS" as const, l: `Ảnh Quảng cáo & Hero (${heroBanners.length})` },
            { k: "CONTENT" as const, l: `Bài viết & Thư viện ảnh` },
            { k: "BRAND" as const, l: "Thông tin Quán & Web" },
          ].map((t) => (
            <button
              key={t.k}
              type="button"
              onClick={() => {
                setFeedback(null);
                setTab(t.k);
              }}
              className={`px-3.5 py-2 rounded-lg text-xs font-bold transition-colors ${
                tab === t.k ? "bg-pure-white text-[#0F172A] shadow-sm" : "text-[#64748B]"
              }`}
            >
              {t.l}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={load}
          className="inline-flex items-center gap-1.5 px-3 h-9 rounded-xl bg-pure-white border border-[#E2E8F0] text-xs font-semibold"
        >
          <RefreshCw className="w-3.5 h-3.5" /> Tải lại
        </button>
      </div>

      {feedback && (
        <div
          className={`mb-4 rounded-xl border px-4 py-2.5 text-xs font-semibold ${
            feedback.ok
              ? "bg-[#ECFDF5] border-[#A7F3D0] text-[#065F46]"
              : "bg-[#FEF2F2] border-[#FECACA] text-foodgo-red"
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* TAB 0: MULTI-BRANCH STORE LOCATIONS & MAP PIN MANAGER */}
      {tab === "BRANCHES" && (
        <div className="rounded-2xl bg-pure-white border border-[#E8ECF0] p-5 space-y-4 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-bold text-[#0F172A] flex items-center gap-2">
                <MapPin className="w-4 h-4 text-foodgo-red" /> Quản lý Hệ thống Chi nhánh SmartDine Việt Nam
              </h2>
              <p className="text-[#64748B] mt-0.5">
                Thêm cửa hàng mới tại bất kỳ tỉnh/thành nào — khi bấm Lưu, hệ thống tự động tạo bộ 12 bàn riêng cho chi nhánh mới và cập nhật ghim lên Bản đồ Việt Nam.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                const nextNum = branches.length + 1;
                const nextCode = `CS${nextNum}`;
                setBranches((prev) => [
                  ...prev,
                  {
                    code: nextCode,
                    city: "Đà Nẵng",
                    district: "Quận Hải Châu",
                    address: "Số 68 Bạch Đằng, Quận Hải Châu, Đà Nẵng",
                    hours: "09:00 – 22:00",
                    note: "Chi nhánh mới — Đầy đủ thực đơn 30 món & Khu VIP",
                    lat: 16.0678,
                    lng: 108.2248,
                    isActive: false,
                  },
                ]);
                setOpenPickerIdx(branches.length);
              }}
              className="px-4 h-9 rounded-xl bg-foodgo-red text-pure-white font-bold inline-flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4" /> Thêm cửa hàng mới
            </button>
          </div>

          <datalist id="vn-provinces-list">
            {VN_PROVINCE_SUGGESTIONS.map((p) => (
              <option key={p} value={p} />
            ))}
          </datalist>

          <div className="space-y-3">
            {branches.map((br, idx) => {
              const resolved = resolveVietnamBranch(br, idx);
              const pickerOpen = openPickerIdx === idx;
              return (
                <div
                  key={`${br.code}-${idx}`}
                  className="rounded-2xl border border-[#E8ECF0] bg-[#F8FAFC] p-4 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="px-2.5 py-0.5 rounded-full bg-foodgo-red text-pure-white font-extrabold text-[11px]">
                        {br.code || `CS${idx + 1}`}
                      </span>
                      <span className="font-bold text-[#0F172A]">{resolved.displayName}</span>
                      <button
                        type="button"
                        onClick={() =>
                          setBranches((prev) =>
                            prev.map((x, i) =>
                              i === idx ? { ...x, isActive: x.isActive === false } : x
                            )
                          )
                        }
                        className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border transition-colors ${
                          br.isActive !== false
                            ? "bg-[#ECFDF5] border-[#A7F3D0] text-[#047857]"
                            : "bg-[#FFFBEB] border-[#FDE68A] text-[#B45309]"
                        }`}
                        title="Chi nhánh mới nên để Chạy thử nội bộ trước khi bật Hoạt động cho khách thấy trên App & Bản đồ"
                      >
                        {br.isActive !== false
                          ? "● Hoạt động (Khách thấy trên App)"
                          : "○ Chạy thử nội bộ (Ẩn với Khách)"}
                      </button>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setOpenPickerIdx(pickerOpen ? null : idx)}
                        className={`px-3 h-8 rounded-lg font-bold inline-flex items-center gap-1 border transition-colors ${
                          pickerOpen
                            ? "bg-[#0F172A] text-pure-white border-[#0F172A]"
                            : "bg-pure-white text-[#0F172A] border-[#CBD5E1] hover:border-foodgo-red"
                        }`}
                      >
                        <MapPin className="w-3.5 h-3.5" />
                        <span>{pickerOpen ? "Ẩn bản đồ" : "Chấm vị trí trên bản đồ"}</span>
                      </button>
                      {branches.length > 1 && (
                        <button
                          type="button"
                          onClick={() => {
                            setBranches((prev) => prev.filter((_, i) => i !== idx));
                            if (openPickerIdx === idx) setOpenPickerIdx(null);
                          }}
                          className="px-2.5 h-8 rounded-lg border border-[#E2E8F0] bg-pure-white text-[#64748B] hover:text-foodgo-red inline-flex items-center gap-1 font-semibold"
                        >
                          <Trash2 className="w-3.5 h-3.5" /> Xóa
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                    <div>
                      <label className="block font-semibold text-[#475569] mb-1">Mã chi nhánh *</label>
                      <input
                        value={br.code}
                        onChange={(e) =>
                          setBranches((prev) =>
                            prev.map((x, i) =>
                              i === idx ? { ...x, code: e.target.value.toUpperCase() } : x
                            )
                          )
                        }
                        placeholder="VD: CS5"
                        className="w-full h-9 px-3 rounded-xl border border-[#E2E8F0] bg-pure-white font-bold"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-[#475569] mb-1">Tỉnh / Thành phố *</label>
                      <input
                        list="vn-provinces-list"
                        value={br.city}
                        onChange={(e) =>
                          setBranches((prev) =>
                            prev.map((x, i) => (i === idx ? { ...x, city: e.target.value } : x))
                          )
                        }
                        placeholder="VD: Đà Nẵng"
                        className="w-full h-9 px-3 rounded-xl border border-[#E2E8F0] bg-pure-white font-semibold"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-[#475569] mb-1">Quận / Huyện</label>
                      <input
                        value={br.district ?? resolved.district}
                        onChange={(e) =>
                          setBranches((prev) =>
                            prev.map((x, i) => (i === idx ? { ...x, district: e.target.value } : x))
                          )
                        }
                        placeholder="VD: Quận Hải Châu"
                        className="w-full h-9 px-3 rounded-xl border border-[#E2E8F0] bg-pure-white"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-[#475569] mb-1">Giờ mở cửa</label>
                      <input
                        value={br.hours}
                        onChange={(e) =>
                          setBranches((prev) =>
                            prev.map((x, i) => (i === idx ? { ...x, hours: e.target.value } : x))
                          )
                        }
                        placeholder="09:00 – 22:00"
                        className="w-full h-9 px-3 rounded-xl border border-[#E2E8F0] bg-pure-white"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-2.5">
                    <div className="lg:col-span-6">
                      <label className="block font-semibold text-[#475569] mb-1">Địa chỉ chi tiết *</label>
                      <input
                        value={br.address}
                        onChange={(e) =>
                          setBranches((prev) =>
                            prev.map((x, i) => (i === idx ? { ...x, address: e.target.value } : x))
                          )
                        }
                        placeholder="Số nhà, Đường, Phường, Quận, Tỉnh/Thành"
                        className="w-full h-9 px-3 rounded-xl border border-[#E2E8F0] bg-pure-white"
                      />
                    </div>
                    <div className="lg:col-span-3">
                      <label className="block font-semibold text-[#475569] mb-1">Ghi chú không gian</label>
                      <input
                        value={br.note}
                        onChange={(e) =>
                          setBranches((prev) =>
                            prev.map((x, i) => (i === idx ? { ...x, note: e.target.value } : x))
                          )
                        }
                        placeholder="VD: Có sân vườn & phòng VIP"
                        className="w-full h-9 px-3 rounded-xl border border-[#E2E8F0] bg-pure-white"
                      />
                    </div>
                    <div className="lg:col-span-3 grid grid-cols-2 gap-1.5">
                      <div>
                        <label className="block font-semibold text-[#475569] mb-1">Vĩ độ (Lat)</label>
                        <input
                          type="number"
                          step="0.0001"
                          value={br.lat ?? resolved.lat}
                          onChange={(e) =>
                            setBranches((prev) =>
                              prev.map((x, i) =>
                                i === idx ? { ...x, lat: Number(e.target.value) } : x
                              )
                            )
                          }
                          className="w-full h-9 px-2 rounded-xl border border-[#E2E8F0] bg-pure-white tabular-nums"
                        />
                      </div>
                      <div>
                        <label className="block font-semibold text-[#475569] mb-1">Kinh độ (Lng)</label>
                        <input
                          type="number"
                          step="0.0001"
                          value={br.lng ?? resolved.lng}
                          onChange={(e) =>
                            setBranches((prev) =>
                              prev.map((x, i) =>
                                i === idx ? { ...x, lng: Number(e.target.value) } : x
                              )
                            )
                          }
                          className="w-full h-9 px-2 rounded-xl border border-[#E2E8F0] bg-pure-white tabular-nums"
                        />
                      </div>
                    </div>
                  </div>

                  {pickerOpen && (
                    <AdminBranchMapPicker
                      lat={typeof br.lat === "number" ? br.lat : resolved.lat}
                      lng={typeof br.lng === "number" ? br.lng : resolved.lng}
                      branchCode={br.code || `CS${idx + 1}`}
                      onPick={(nextLat, nextLng) =>
                        setBranches((prev) =>
                          prev.map((x, i) =>
                            i === idx ? { ...x, lat: nextLat, lng: nextLng } : x
                          )
                        )
                      }
                    />
                  )}
                </div>
              );
            })}
          </div>

          <button
            type="button"
            disabled={saving}
            onClick={() =>
              saveSection(
                {
                  branches: branches.map((b, idx) => {
                    const r = resolveVietnamBranch(b, idx);
                    return {
                      code: (b.code || `CS${idx + 1}`).trim().toUpperCase(),
                      city: b.city.trim() || r.normalizedCity,
                      district: (b.district ?? r.district).trim(),
                      address: b.address.trim(),
                      hours: b.hours.trim() || "09:00 – 22:00",
                      note: b.note.trim(),
                      lat: typeof b.lat === "number" && Number.isFinite(b.lat) ? b.lat : r.lat,
                      lng: typeof b.lng === "number" && Number.isFinite(b.lng) ? b.lng : r.lng,
                      isActive: b.isActive !== false,
                    };
                  }),
                },
                "Hệ thống Chi nhánh & Bản đồ Việt Nam"
              )
            }
            className="px-6 h-10 rounded-xl bg-foodgo-red text-pure-white font-bold inline-flex items-center gap-1.5"
          >
            <Check className="w-4 h-4" />{" "}
            {saving ? "Đang lưu & tạo sơ đồ bàn..." : "Lưu Hệ thống Cửa hàng & Đồng bộ Bản đồ"}
          </button>
        </div>
      )}

      {/* TAB 1: HERO & AD BANNERS */}
      {tab === "BANNERS" && siteProfile && (
        <div className="space-y-5 text-xs">
          <section className="rounded-2xl bg-pure-white border border-[#E8ECF0] p-5 space-y-4">
            <h2 className="text-sm font-bold text-[#0F172A]">Ảnh &amp; Tiêu đề Hero Trang chủ</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <AdminImagePicker
                label="Ảnh tròn chính Hero"
                value={siteProfile.heroImageUrl}
                onChange={(url) => setSiteProfile({ ...siteProfile, heroImageUrl: url })}
              />
              <div className="space-y-2.5">
                <div>
                  <label className="block font-semibold text-[#475569] mb-1">Nhãn nhỏ</label>
                  <input
                    value={siteProfile.heroPill}
                    onChange={(e) => setSiteProfile({ ...siteProfile, heroPill: e.target.value })}
                    className="w-full h-9 px-3 rounded-xl border border-[#E2E8F0]"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[#475569] mb-1">Tiêu đề chính</label>
                  <input
                    value={siteProfile.heroTitle}
                    onChange={(e) => setSiteProfile({ ...siteProfile, heroTitle: e.target.value })}
                    className="w-full h-9 px-3 rounded-xl border border-[#E2E8F0]"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[#475569] mb-1">Mô tả ngắn</label>
                  <input
                    value={siteProfile.heroSubtitle}
                    onChange={(e) =>
                      setSiteProfile({ ...siteProfile, heroSubtitle: e.target.value })
                    }
                    className="w-full h-9 px-3 rounded-xl border border-[#E2E8F0]"
                  />
                </div>
              </div>
            </div>

            <details className="rounded-xl bg-[#F8FAFC] border border-[#E8ECF0] p-3">
              <summary className="cursor-pointer font-semibold text-[#334155] flex items-center justify-between">
                <span>Tùy chỉnh nút bấm &amp; 3 ảnh tròn nổi trên Hero</span>
                <ChevronDown className="w-4 h-4 text-[#64748B]" />
              </summary>
              <div className="mt-3 space-y-3">
                <div className="grid grid-cols-2 gap-2.5">
                  <input
                    value={siteProfile.heroExploreBtnLabel}
                    onChange={(e) =>
                      setSiteProfile({ ...siteProfile, heroExploreBtnLabel: e.target.value })
                    }
                    placeholder="Chữ nút Khám phá"
                    className="h-9 px-3 rounded-xl border border-[#E2E8F0] bg-pure-white"
                  />
                  <input
                    value={siteProfile.heroQrBtnLabel}
                    onChange={(e) =>
                      setSiteProfile({ ...siteProfile, heroQrBtnLabel: e.target.value })
                    }
                    placeholder="Chữ nút QR App"
                    className="h-9 px-3 rounded-xl border border-[#E2E8F0] bg-pure-white"
                  />
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  {(siteProfile.heroMedallions ?? []).map((med, idx) => (
                    <div key={idx} className="rounded-xl border border-[#E2E8F0] bg-pure-white p-3 space-y-2">
                      <AdminImagePicker
                        label={`Ảnh nổi #${idx + 1}`}
                        value={med.img}
                        onChange={(url) => {
                          const next = [...siteProfile.heroMedallions];
                          next[idx] = { ...med, img: url };
                          setSiteProfile({ ...siteProfile, heroMedallions: next });
                        }}
                      />
                      <input
                        value={med.label ?? ""}
                        onChange={(e) => {
                          const next = [...siteProfile.heroMedallions];
                          next[idx] = { ...med, label: e.target.value };
                          setSiteProfile({ ...siteProfile, heroMedallions: next });
                        }}
                        placeholder="Nhãn hiển thị"
                        className="w-full h-8 px-2.5 rounded-lg border border-[#E2E8F0]"
                      />
                    </div>
                  ))}
                </div>
              </div>
            </details>

            <button
              type="button"
              disabled={saving}
              onClick={() => saveSection({ siteProfile }, "Hero Trang chủ")}
              className="px-5 h-9 rounded-xl bg-[#0F172A] text-pure-white font-bold inline-flex items-center gap-1.5"
            >
              <Check className="w-4 h-4" /> Lưu Hero
            </button>
          </section>

          <section className="rounded-2xl bg-pure-white border border-[#E8ECF0] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-[#0F172A]">Slider Banner Quảng cáo</h2>
              <button
                type="button"
                onClick={() =>
                  setHeroBanners((prev) => [
                    ...prev,
                    {
                      id: `banner-${Date.now()}`,
                      badge: "Ưu đãi mới",
                      title: "Combo SmartDine giảm 15%",
                      subtitle: "Áp dụng đặt qua SmartDine App",
                      imageUrl: "/images/dish-comtam.jpg",
                      ctaLabel: "Đặt món trên App",
                      ctaHref: "/dat-mon",
                      isActive: true,
                    },
                  ])
                }
                className="px-3.5 h-9 rounded-xl bg-foodgo-red text-pure-white font-bold inline-flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" /> Thêm Banner
              </button>
            </div>

            <div className="space-y-3">
              {heroBanners.map((b, idx) => (
                <div
                  key={b.id}
                  className="rounded-xl border border-[#E8ECF0] bg-[#F8FAFC] p-4 grid grid-cols-1 md:grid-cols-2 gap-4"
                >
                  <AdminImagePicker
                    label={`Ảnh Banner #${idx + 1}`}
                    value={b.imageUrl}
                    onChange={(url) =>
                      setHeroBanners((prev) =>
                        prev.map((x, i) => (i === idx ? { ...x, imageUrl: url } : x))
                      )
                    }
                  />
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <label className="flex items-center gap-1.5 font-semibold text-[#334155]">
                        <input
                          type="checkbox"
                          checked={b.isActive}
                          onChange={(e) =>
                            setHeroBanners((prev) =>
                              prev.map((x, i) =>
                                i === idx ? { ...x, isActive: e.target.checked } : x
                              )
                            )
                          }
                          className="accent-foodgo-red"
                        />
                        Đang hiển thị
                      </label>
                      <button
                        type="button"
                        onClick={() =>
                          setHeroBanners((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="text-[#64748B] hover:text-foodgo-red inline-flex items-center gap-1"
                      >
                        <Trash2 className="w-3.5 h-3.5" /> Xóa
                      </button>
                    </div>
                    <input
                      value={b.title}
                      onChange={(e) =>
                        setHeroBanners((prev) =>
                          prev.map((x, i) => (i === idx ? { ...x, title: e.target.value } : x))
                        )
                      }
                      placeholder="Tiêu đề banner"
                      className="w-full h-9 px-3 rounded-xl border border-[#E2E8F0] bg-pure-white font-semibold"
                    />
                    <input
                      value={b.subtitle}
                      onChange={(e) =>
                        setHeroBanners((prev) =>
                          prev.map((x, i) => (i === idx ? { ...x, subtitle: e.target.value } : x))
                        )
                      }
                      placeholder="Mô tả ngắn"
                      className="w-full h-9 px-3 rounded-xl border border-[#E2E8F0] bg-pure-white"
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        value={b.ctaLabel}
                        onChange={(e) =>
                          setHeroBanners((prev) =>
                            prev.map((x, i) => (i === idx ? { ...x, ctaLabel: e.target.value } : x))
                          )
                        }
                        placeholder="Chữ nút bấm"
                        className="h-9 px-3 rounded-xl border border-[#E2E8F0] bg-pure-white"
                      />
                      <input
                        value={b.ctaHref}
                        onChange={(e) =>
                          setHeroBanners((prev) =>
                            prev.map((x, i) => (i === idx ? { ...x, ctaHref: e.target.value } : x))
                          )
                        }
                        placeholder="Link (/thuc-don, /dat-mon)"
                        className="h-9 px-3 rounded-xl border border-[#E2E8F0] bg-pure-white"
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <button
              type="button"
              disabled={saving}
              onClick={() => saveSection({ heroBanners }, "Slider Banner")}
              className="px-5 h-9 rounded-xl bg-foodgo-red text-pure-white font-bold inline-flex items-center gap-1.5"
            >
              <Check className="w-4 h-4" /> Lưu Slider Banner
            </button>
          </section>
        </div>
      )}

      {/* TAB 3: NEWS & GALLERY */}
      {tab === "CONTENT" && (
        <div className="space-y-4 text-xs">
          <div className="inline-flex gap-1 bg-[#EFF2F6] p-1 rounded-xl">
            <button
              type="button"
              onClick={() => setContentSub("NEWS")}
              className={`px-3.5 py-1.5 rounded-lg font-bold ${
                contentSub === "NEWS" ? "bg-pure-white text-[#0F172A] shadow-sm" : "text-[#64748B]"
              }`}
            >
              Bài viết / Tin tức ({newsArticles.length})
            </button>
            <button
              type="button"
              onClick={() => setContentSub("GALLERY")}
              className={`px-3.5 py-1.5 rounded-lg font-bold ${
                contentSub === "GALLERY"
                  ? "bg-pure-white text-[#0F172A] shadow-sm"
                  : "text-[#64748B]"
              }`}
            >
              Thư viện hình ảnh ({galleryPhotos.length})
            </button>
          </div>

          {contentSub === "NEWS" ? (
            <div className="rounded-2xl bg-pure-white border border-[#E8ECF0] p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-[#0F172A]">Danh sách Bài viết</h2>
                <button
                  type="button"
                  onClick={() =>
                    setNewsArticles((prev) => [
                      {
                        id: Math.max(0, ...prev.map((a) => a.id)) + 1,
                        slug: `bai-viet-${Date.now()}`,
                        date: new Date().toLocaleDateString("vi-VN"),
                        category: "Tin tức",
                        img: "/images/dish-pho.jpg",
                        title: "Bài viết mới từ SmartDine",
                        excerpt: "Tóm tắt ngắn gọn bài viết...",
                        paragraphs: ["Nội dung chi tiết bài viết..."],
                      },
                      ...prev,
                    ])
                  }
                  className="px-3.5 h-9 rounded-xl bg-foodgo-red text-pure-white font-bold inline-flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" /> Thêm bài viết
                </button>
              </div>
              <div className="space-y-3">
                {newsArticles.map((art, idx) => (
                  <div
                    key={art.id}
                    className="rounded-xl border border-[#E8ECF0] bg-[#F8FAFC] p-4 grid grid-cols-1 md:grid-cols-2 gap-4"
                  >
                    <AdminImagePicker
                      label="Ảnh bìa bài viết"
                      value={art.img}
                      onChange={(url) =>
                        setNewsArticles((prev) =>
                          prev.map((x, i) => (i === idx ? { ...x, img: url } : x))
                        )
                      }
                    />
                    <div className="space-y-2">
                      <div className="flex justify-between items-center">
                        <span className="font-bold text-[#64748B]">{art.date}</span>
                        <button
                          type="button"
                          onClick={() =>
                            setNewsArticles((prev) => prev.filter((_, i) => i !== idx))
                          }
                          className="text-[#64748B] hover:text-foodgo-red inline-flex items-center gap-1"
                        >
                          <Trash2 className="w-3.5 h-3.5" /> Xóa
                        </button>
                      </div>
                      <input
                        value={art.title}
                        onChange={(e) =>
                          setNewsArticles((prev) =>
                            prev.map((x, i) => (i === idx ? { ...x, title: e.target.value } : x))
                          )
                        }
                        placeholder="Tiêu đề bài viết"
                        className="w-full h-9 px-3 rounded-xl border border-[#E2E8F0] bg-pure-white font-bold"
                      />
                      <textarea
                        rows={2}
                        value={art.excerpt}
                        onChange={(e) =>
                          setNewsArticles((prev) =>
                            prev.map((x, i) => (i === idx ? { ...x, excerpt: e.target.value } : x))
                          )
                        }
                        placeholder="Tóm tắt"
                        className="w-full p-2.5 rounded-xl border border-[#E2E8F0] bg-pure-white"
                      />
                      <textarea
                        rows={3}
                        value={art.paragraphs.join("\n")}
                        onChange={(e) =>
                          setNewsArticles((prev) =>
                            prev.map((x, i) =>
                              i === idx
                                ? {
                                    ...x,
                                    paragraphs: e.target.value
                                      .split("\n")
                                      .map((p) => p.trim())
                                      .filter(Boolean),
                                  }
                                : x
                            )
                          )
                        }
                        placeholder="Nội dung (mỗi đoạn 1 dòng)"
                        className="w-full p-2.5 rounded-xl border border-[#E2E8F0] bg-pure-white"
                      />
                    </div>
                  </div>
                ))}
              </div>
              <button
                type="button"
                disabled={saving}
                onClick={() => saveSection({ newsArticles }, "Bài viết Tin tức")}
                className="px-5 h-9 rounded-xl bg-foodgo-red text-pure-white font-bold inline-flex items-center gap-1.5"
              >
                <Check className="w-4 h-4" /> Lưu Bài viết
              </button>
            </div>
          ) : (
            <div className="rounded-2xl bg-pure-white border border-[#E8ECF0] p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-[#0F172A]">Thư viện ảnh</h2>
                <button
                  type="button"
                  onClick={() =>
                    setGalleryPhotos((prev) => [
                      ...prev,
                      {
                        id: `gal-${Date.now()}`,
                        title: "Ảnh món ngon",
                        group: "DISH",
                        img: "/images/dish-pho.jpg",
                        subtitle: "SmartDine",
                      },
                    ])
                  }
                  className="px-3.5 h-9 rounded-xl bg-foodgo-red text-pure-white font-bold inline-flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" /> Thêm ảnh
                </button>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {galleryPhotos.map((g, idx) => (
                  <div
                    key={g.id}
                    className="rounded-xl border border-[#E8ECF0] bg-[#F8FAFC] p-3.5 space-y-2"
                  >
                    <AdminImagePicker
                      label={g.title}
                      value={g.img}
                      onChange={(url) =>
                        setGalleryPhotos((prev) =>
                          prev.map((x, i) => (i === idx ? { ...x, img: url } : x))
                        )
                      }
                    />
                    <div className="flex gap-2">
                      <input
                        value={g.title}
                        onChange={(e) =>
                          setGalleryPhotos((prev) =>
                            prev.map((x, i) => (i === idx ? { ...x, title: e.target.value } : x))
                          )
                        }
                        className="flex-1 h-8 px-2.5 rounded-lg border border-[#E2E8F0] bg-pure-white font-semibold"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setGalleryPhotos((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="p-1.5 rounded-lg text-[#64748B] hover:text-foodgo-red"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
              <button
                type="button"
                disabled={saving}
                onClick={() => saveSection({ galleryPhotos }, "Thư viện ảnh")}
                className="px-5 h-9 rounded-xl bg-foodgo-red text-pure-white font-bold inline-flex items-center gap-1.5"
              >
                <Check className="w-4 h-4" /> Lưu Thư viện ảnh
              </button>
            </div>
          )}
        </div>
      )}

      {/* TAB 4: BRAND, PROMO STRIP, FOOTER & COLLAPSIBLE ADVANCED */}
      {tab === "BRAND" && siteProfile && (
        <div className="rounded-2xl bg-pure-white border border-[#E8ECF0] p-5 space-y-4 text-xs">
          <h2 className="text-sm font-bold text-[#0F172A]">Thông tin Thương hiệu &amp; Liên hệ</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-[#475569] mb-1">Tên thương hiệu</label>
              <input
                value={siteProfile.brandName}
                onChange={(e) => setSiteProfile({ ...siteProfile, brandName: e.target.value })}
                className="w-full h-9 px-3 rounded-xl border border-[#E2E8F0]"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#475569] mb-1">Khẩu hiệu</label>
              <input
                value={siteProfile.tagline}
                onChange={(e) => setSiteProfile({ ...siteProfile, tagline: e.target.value })}
                className="w-full h-9 px-3 rounded-xl border border-[#E2E8F0]"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#475569] mb-1">Hotline</label>
              <input
                value={siteProfile.hotline}
                onChange={(e) => setSiteProfile({ ...siteProfile, hotline: e.target.value })}
                className="w-full h-9 px-3 rounded-xl border border-[#E2E8F0]"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#475569] mb-1">Giờ mở cửa</label>
              <input
                value={siteProfile.openingHours}
                onChange={(e) => setSiteProfile({ ...siteProfile, openingHours: e.target.value })}
                className="w-full h-9 px-3 rounded-xl border border-[#E2E8F0]"
              />
            </div>
          </div>

          <div className="rounded-xl bg-[#F8FAFC] border border-[#E8ECF0] p-3.5 space-y-2">
            <label className="flex items-center gap-2 font-bold text-[#0F172A] cursor-pointer">
              <input
                type="checkbox"
                checked={siteProfile.showPromoStrip}
                onChange={(e) =>
                  setSiteProfile({ ...siteProfile, showPromoStrip: e.target.checked })
                }
                className="accent-foodgo-red"
              />
              Hiện thanh thông báo ưu đãi đầu Website
            </label>
            <input
              value={siteProfile.promoStripText}
              onChange={(e) =>
                setSiteProfile({ ...siteProfile, promoStripText: e.target.value })
              }
              className="w-full h-9 px-3 rounded-xl border border-[#E2E8F0] bg-pure-white"
            />
          </div>

          <div>
            <label className="block font-semibold text-[#475569] mb-1">Giới thiệu quán</label>
            <textarea
              rows={2}
              value={siteProfile.storyBody1}
              onChange={(e) => setSiteProfile({ ...siteProfile, storyBody1: e.target.value })}
              className="w-full p-2.5 rounded-xl border border-[#E2E8F0]"
            />
          </div>

          <details className="rounded-xl bg-[#F8FAFC] border border-[#E8ECF0] p-3.5">
            <summary className="cursor-pointer font-semibold text-[#334155] flex items-center justify-between">
              <span>Chỉnh sửa nâng cao (4 ảnh Welcome, Footer, Chi nhánh &amp; Tiêu đề các trang)</span>
              <ChevronDown className="w-4 h-4 text-[#64748B]" />
            </summary>
            <div className="mt-3 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {(siteProfile.welcomeImages ?? []).slice(0, 4).map((imgUrl, idx) => (
                  <AdminImagePicker
                    key={idx}
                    label={`Ảnh Welcome #${idx + 1}`}
                    value={imgUrl}
                    onChange={(url) => {
                      const next = [...siteProfile.welcomeImages];
                      next[idx] = url;
                      setSiteProfile({ ...siteProfile, welcomeImages: next });
                    }}
                  />
                ))}
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                <input
                  value={siteProfile.footerCopyright}
                  onChange={(e) =>
                    setSiteProfile({ ...siteProfile, footerCopyright: e.target.value })
                  }
                  placeholder="Bản quyền Footer"
                  className="h-9 px-3 rounded-xl border border-[#E2E8F0] bg-pure-white"
                />
                <input
                  value={siteProfile.footerCredit}
                  onChange={(e) =>
                    setSiteProfile({ ...siteProfile, footerCredit: e.target.value })
                  }
                  placeholder="Chữ ký Footer"
                  className="h-9 px-3 rounded-xl border border-[#E2E8F0] bg-pure-white"
                />
                <input
                  value={siteProfile.menuHeaderTitle}
                  onChange={(e) =>
                    setSiteProfile({ ...siteProfile, menuHeaderTitle: e.target.value })
                  }
                  placeholder="Tiêu đề Thực đơn"
                  className="h-9 px-3 rounded-xl border border-[#E2E8F0] bg-pure-white"
                />
                <input
                  value={siteProfile.aboutTitle}
                  onChange={(e) => setSiteProfile({ ...siteProfile, aboutTitle: e.target.value })}
                  placeholder="Tiêu đề Giới thiệu"
                  className="h-9 px-3 rounded-xl border border-[#E2E8F0] bg-pure-white"
                />
              </div>
              <div className="space-y-2">
                <p className="font-bold text-[#0F172A]">Danh sách Cơ sở ({branches.length})</p>
                {branches.map((br, idx) => (
                  <div key={idx} className="grid grid-cols-1 md:grid-cols-3 gap-2">
                    <input
                      value={br.code}
                      onChange={(e) =>
                        setBranches((prev) =>
                          prev.map((x, i) => (i === idx ? { ...x, code: e.target.value } : x))
                        )
                      }
                      className="h-8 px-2.5 rounded-lg border border-[#E2E8F0] bg-pure-white font-bold"
                    />
                    <input
                      value={br.address}
                      onChange={(e) =>
                        setBranches((prev) =>
                          prev.map((x, i) => (i === idx ? { ...x, address: e.target.value } : x))
                        )
                      }
                      className="md:col-span-2 h-8 px-2.5 rounded-lg border border-[#E2E8F0] bg-pure-white"
                    />
                  </div>
                ))}
              </div>
            </div>
          </details>

          <button
            type="button"
            disabled={saving}
            onClick={() => saveSection({ siteProfile, branches }, "Thông tin Website & Cơ sở")}
            className="px-6 h-10 rounded-xl bg-foodgo-red text-pure-white font-bold inline-flex items-center gap-1.5"
          >
            <Check className="w-4 h-4" /> Lưu Thông tin Website
          </button>
        </div>
      )}
    </AdminShell>
  );
}

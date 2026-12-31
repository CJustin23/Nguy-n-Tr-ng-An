"use client";

import React, { useMemo, useState } from "react";
import dynamic from "next/dynamic";
import {
  Clock,
  Crosshair,
  MapPin,
  Minus,
  Plus,
  QrCode,
  RotateCcw,
  Search,
  Send,
} from "lucide-react";
import type { BranchInfo } from "@/lib/web-pr-data";
import { normalizeVietnamese } from "@/lib/vn-text";
import {
  buildGoogleMapsDirectionsUrl,
  haversineDistanceKm,
  resolveVietnamBranch,
  type ResolvedBranch,
} from "@/lib/vietnam-branches";

const VietnamBranchMapCanvas = dynamic(() => import("./VietnamBranchMapCanvas"), {
  ssr: false,
  loading: () => (
    <div className="w-full h-full bg-[#DCEFFC] flex items-center justify-center text-xs font-bold text-[#4B6B82]">
      Đang tải bản đồ cửa hàng SmartDine Việt Nam...
    </div>
  ),
});

interface VietnamBranchMapProps {
  branches: BranchInfo[];
  brandName?: string;
  onOpenQr?: () => void;
}

export function VietnamBranchMap({
  branches,
  brandName = "SmartDine",
  onOpenQr,
}: VietnamBranchMapProps) {
  const [query, setQuery] = useState("");
  const [selectedCity, setSelectedCity] = useState("ALL");
  const [selectedDistrict, setSelectedDistrict] = useState("ALL");
  const [selectedCode, setSelectedCode] = useState<string | null>(null);
  const [userLocation, setUserLocation] = useState<{ lat: number; lng: number } | null>(null);
  const [locating, setLocating] = useState(false);
  const [geoMessage, setGeoMessage] = useState<string | null>(null);
  const [resetSignal, setResetSignal] = useState(0);
  const [zoomCommand, setZoomCommand] = useState<{ type: "in" | "out"; nonce: number } | null>(
    null
  );

  const resolvedBranches = useMemo<ResolvedBranch[]>(
    () => branches.map((b, idx) => resolveVietnamBranch(b, idx)),
    [branches]
  );

  const cities = useMemo(
    () => [...new Set(resolvedBranches.map((b) => b.normalizedCity))],
    [resolvedBranches]
  );

  const districts = useMemo(() => {
    if (selectedCity === "ALL") return [];
    return [
      ...new Set(
        resolvedBranches
          .filter((b) => b.normalizedCity === selectedCity)
          .map((b) => b.district)
      ),
    ];
  }, [resolvedBranches, selectedCity]);

  const filteredBranches = useMemo(() => {
    const q = normalizeVietnamese(query);
    const list = resolvedBranches.filter((b) => {
      if (selectedCity !== "ALL" && b.normalizedCity !== selectedCity) return false;
      if (selectedDistrict !== "ALL" && b.district !== selectedDistrict) return false;
      if (q) {
        const hay = normalizeVietnamese(
          `${b.displayName} ${b.code} ${b.address} ${b.normalizedCity} ${b.district} ${b.note}`
        );
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (userLocation) {
      return [...list].sort(
        (a, b) =>
          haversineDistanceKm(userLocation.lat, userLocation.lng, a.lat, a.lng) -
          haversineDistanceKm(userLocation.lat, userLocation.lng, b.lat, b.lng)
      );
    }
    return list;
  }, [resolvedBranches, selectedCity, selectedDistrict, query, userLocation]);

  const handleLocateMe = () => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setGeoMessage("Trình duyệt không hỗ trợ định vị GPS.");
      return;
    }
    setLocating(true);
    setGeoMessage(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const loc = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        setUserLocation(loc);
        setSelectedCity("ALL");
        setSelectedDistrict("ALL");
        setQuery("");
        const nearest = [...resolvedBranches].sort(
          (a, b) =>
            haversineDistanceKm(loc.lat, loc.lng, a.lat, a.lng) -
            haversineDistanceKm(loc.lat, loc.lng, b.lat, b.lng)
        )[0];
        if (nearest) {
          const km = haversineDistanceKm(loc.lat, loc.lng, nearest.lat, nearest.lng);
          setSelectedCode(nearest.code);
          setGeoMessage(`Gần bạn nhất: ${nearest.displayName} (~${km.toFixed(1)} km)`);
        }
        setLocating(false);
      },
      () => {
        setGeoMessage("Chưa cấp quyền vị trí — bạn có thể chọn Tỉnh/Thành để xem cửa hàng.");
        setLocating(false);
      },
      { timeout: 8000 }
    );
  };

  const handleResetView = () => {
    setQuery("");
    setSelectedCity("ALL");
    setSelectedDistrict("ALL");
    setSelectedCode(null);
    setGeoMessage(null);
    setResetSignal((n) => n + 1);
  };

  return (
    <div className="relative isolate z-0 rounded-[24px] border border-[#FFE1E6] bg-[#E8F4FC] shadow-floating overflow-hidden">
      {/* Interactive Full-Bleed Leaflet Vietnam Map Canvas */}
      <div className="relative w-full h-[540px] md:h-[580px]">
        <VietnamBranchMapCanvas
          branches={filteredBranches}
          selectedCode={selectedCode}
          filterKey={`${selectedCity}|${selectedDistrict}`}
          onSelectBranch={(code) => setSelectedCode(code)}
          userLocation={userLocation}
          resetSignal={resetSignal}
          zoomCommand={zoomCommand}
        />

        {/* Top-Right GHN-Style Square Zoom & Reset Controls */}
        <div className="absolute top-4 right-4 z-[450] flex flex-col gap-1.5">
          <div className="rounded-xl bg-white border border-[#E2E8F0] shadow-md overflow-hidden flex flex-col">
            <button
              type="button"
              onClick={() => setZoomCommand({ type: "in", nonce: Date.now() })}
              aria-label="Phóng to bản đồ"
              className="w-9 h-9 flex items-center justify-center text-foodgo-dark hover:bg-[#FFF1F2] hover:text-foodgo-red border-b border-[#F1F5F9] transition-colors"
            >
              <Plus className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setZoomCommand({ type: "out", nonce: Date.now() })}
              aria-label="Thu nhỏ bản đồ"
              className="w-9 h-9 flex items-center justify-center text-foodgo-dark hover:bg-[#FFF1F2] hover:text-foodgo-red transition-colors"
            >
              <Minus className="w-4 h-4" />
            </button>
          </div>
          <button
            type="button"
            onClick={handleResetView}
            title="Xem toàn cảnh Việt Nam"
            aria-label="Xem toàn cảnh Việt Nam"
            className="w-9 h-9 rounded-xl bg-white border border-[#E2E8F0] shadow-md flex items-center justify-center text-foodgo-dark hover:bg-[#FFF1F2] hover:text-foodgo-red transition-colors"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>

        {/* Floating Left White Search & Store List Card (Exact GHN Overlay Layout on Desktop) */}
        <div className="hidden md:flex flex-col absolute top-4 left-4 bottom-4 w-[355px] lg:w-[375px] z-[450] rounded-[20px] bg-white border border-[#FFE1E6] shadow-[0_14px_38px_rgba(30,20,25,0.16)] p-4 gap-3">
          <StoreSidebarContent
            brandName={brandName}
            query={query}
            setQuery={setQuery}
            cities={cities}
            districts={districts}
            selectedCity={selectedCity}
            setSelectedCity={(city) => {
              setSelectedCity(city);
              setSelectedDistrict("ALL");
              setSelectedCode(null);
            }}
            selectedDistrict={selectedDistrict}
            setSelectedDistrict={(d) => {
              setSelectedDistrict(d);
              setSelectedCode(null);
            }}
            filteredBranches={filteredBranches}
            selectedCode={selectedCode}
            onSelectBranch={(code) => setSelectedCode(code)}
            userLocation={userLocation}
            locating={locating}
            geoMessage={geoMessage}
            onLocateMe={handleLocateMe}
            onResetView={handleResetView}
            onOpenQr={onOpenQr}
          />
        </div>
      </div>

      {/* Mobile Stacked Card Below Map */}
      <div className="md:hidden bg-pure-white border-t border-[#FFE1E6] p-4 flex flex-col gap-3">
        <StoreSidebarContent
          brandName={brandName}
          query={query}
          setQuery={setQuery}
          cities={cities}
          districts={districts}
          selectedCity={selectedCity}
          setSelectedCity={(city) => {
            setSelectedCity(city);
            setSelectedDistrict("ALL");
            setSelectedCode(null);
          }}
          selectedDistrict={selectedDistrict}
          setSelectedDistrict={(d) => {
            setSelectedDistrict(d);
            setSelectedCode(null);
          }}
          filteredBranches={filteredBranches}
          selectedCode={selectedCode}
          onSelectBranch={(code) => setSelectedCode(code)}
          userLocation={userLocation}
          locating={locating}
          geoMessage={geoMessage}
          onLocateMe={handleLocateMe}
          onResetView={handleResetView}
          onOpenQr={onOpenQr}
        />
      </div>
    </div>
  );
}

function StoreSidebarContent({
  brandName,
  query,
  setQuery,
  cities,
  districts,
  selectedCity,
  setSelectedCity,
  selectedDistrict,
  setSelectedDistrict,
  filteredBranches,
  selectedCode,
  onSelectBranch,
  userLocation,
  locating,
  geoMessage,
  onLocateMe,
  onResetView,
  onOpenQr,
}: {
  brandName: string;
  query: string;
  setQuery: (v: string) => void;
  cities: string[];
  districts: string[];
  selectedCity: string;
  setSelectedCity: (v: string) => void;
  selectedDistrict: string;
  setSelectedDistrict: (v: string) => void;
  filteredBranches: ResolvedBranch[];
  selectedCode: string | null;
  onSelectBranch: (code: string) => void;
  userLocation: { lat: number; lng: number } | null;
  locating: boolean;
  geoMessage: string | null;
  onLocateMe: () => void;
  onResetView: () => void;
  onOpenQr?: () => void;
}) {
  return (
    <>
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-base font-extrabold text-foodgo-dark">Tra cứu cửa hàng</h3>
        <span className="px-2.5 py-0.5 rounded-full bg-foodgo-tint text-foodgo-red text-[10px] font-extrabold">
          {brandName}
        </span>
      </div>

      {/* Search Box */}
      <div className="relative">
        <Search className="w-4 h-4 text-foodgo-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Tìm theo tên, địa chỉ cửa hàng..."
          className="w-full h-9 pl-9 pr-3 rounded-xl border border-[#E2E8F0] bg-pure-white text-xs text-foodgo-dark placeholder:text-foodgo-muted focus:outline-none focus:border-foodgo-red"
        />
      </div>

      {/* Province / District 2-Column Selects (Exact GHN Pattern) */}
      <div className="grid grid-cols-2 gap-2">
        <select
          value={selectedCity}
          onChange={(e) => setSelectedCity(e.target.value)}
          aria-label="Chọn Tỉnh/Thành phố"
          className={`h-9 px-2.5 rounded-xl border text-xs font-semibold bg-pure-white focus:outline-none ${
            selectedCity !== "ALL"
              ? "border-foodgo-red text-foodgo-red"
              : "border-[#E2E8F0] text-foodgo-dark"
          }`}
        >
          <option value="ALL">Tất cả tỉnh/thành</option>
          {cities.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>

        <select
          value={selectedDistrict}
          onChange={(e) => setSelectedDistrict(e.target.value)}
          disabled={selectedCity === "ALL"}
          aria-label="Chọn Quận/Huyện"
          className={`h-9 px-2.5 rounded-xl border text-xs font-semibold bg-pure-white focus:outline-none disabled:opacity-50 disabled:bg-[#F8FAFC] ${
            selectedDistrict !== "ALL"
              ? "border-foodgo-red text-foodgo-red"
              : "border-[#E2E8F0] text-foodgo-dark"
          }`}
        >
          <option value="ALL">Tất cả quận/huyện</option>
          {districts.map((d) => (
            <option key={d} value={d}>
              {d}
            </option>
          ))}
        </select>
      </div>

      {/* Geolocation + Full Vietnam View Pills */}
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          disabled={locating}
          onClick={onLocateMe}
          className="inline-flex items-center gap-1.5 px-3 h-8 rounded-full border border-[#E2E8F0] bg-pure-white hover:border-foodgo-red hover:text-foodgo-red text-[11px] font-bold text-foodgo-dark transition-colors disabled:opacity-60"
        >
          <Crosshair className="w-3.5 h-3.5 text-foodgo-red" />
          <span>{locating ? "Đang định vị..." : "Vị trí của tôi"}</span>
        </button>

        {(selectedCode || selectedCity !== "ALL" || query.trim()) && (
          <button
            type="button"
            onClick={onResetView}
            className="text-[11px] font-bold text-foodgo-red hover:underline"
          >
            Toàn cảnh VN
          </button>
        )}
      </div>

      {geoMessage && (
        <p className="text-[11px] font-semibold text-foodgo-red bg-[#FFF5F6] border border-[#FFE1E6] rounded-xl px-2.5 py-1.5">
          {geoMessage}
        </p>
      )}

      {/* Store Count */}
      <div className="text-xs text-foodgo-muted">
        <strong className="text-foodgo-dark font-extrabold">{filteredBranches.length}</strong> cửa
        hàng tại Việt Nam
      </div>

      {/* Scrollable Branch Cards */}
      <div className="flex-1 overflow-y-auto space-y-2.5 pr-1 max-h-[300px] md:max-h-none">
        {filteredBranches.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#E2E8F0] p-5 text-center text-xs text-foodgo-muted">
            Không tìm thấy cửa hàng phù hợp bộ lọc hiện tại.
          </div>
        ) : (
          filteredBranches.map((b) => {
            const isSelected = selectedCode === b.code;
            const distKm = userLocation
              ? haversineDistanceKm(userLocation.lat, userLocation.lng, b.lat, b.lng)
              : null;
            return (
              <div
                key={b.code}
                role="button"
                tabIndex={0}
                onClick={() => onSelectBranch(b.code)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    onSelectBranch(b.code);
                  }
                }}
                className={`rounded-2xl border p-3.5 space-y-2 cursor-pointer transition-all ${
                  isSelected
                    ? "border-foodgo-red bg-[#FFF5F6] shadow-sm"
                    : "border-[#E8ECF0] bg-pure-white hover:border-[#FFB8C0]"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <h4
                    className={`text-xs font-extrabold leading-snug ${
                      isSelected ? "text-foodgo-red" : "text-foodgo-dark"
                    }`}
                  >
                    {b.displayName}
                  </h4>
                  {distKm !== null ? (
                    <span className="shrink-0 px-2 py-0.5 rounded-full bg-[#FFF0F2] text-foodgo-red text-[10px] font-extrabold tabular-nums">
                      {distKm.toFixed(1)} km
                    </span>
                  ) : (
                    <span className="shrink-0 px-2 py-0.5 rounded-full bg-[#F1F5F9] text-foodgo-dark text-[10px] font-bold">
                      {b.normalizedCity}
                    </span>
                  )}
                </div>

                <div className="space-y-1 text-[11px] text-foodgo-muted">
                  <p className="flex items-start gap-1.5 leading-snug">
                    <MapPin className="w-3.5 h-3.5 text-foodgo-muted shrink-0 mt-0.5" />
                    <span>{b.address}</span>
                  </p>
                  <p className="flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-foodgo-muted shrink-0" />
                    <span>{b.hours} (Thứ Hai – Chủ Nhật)</span>
                  </p>
                </div>

                <div className="pt-2 border-t border-dashed border-[#E2E8F0] flex items-center justify-between gap-2">
                  <a
                    href={buildGoogleMapsDirectionsUrl(b.lat, b.lng)}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={(e) => e.stopPropagation()}
                    className="inline-flex items-center gap-1 text-[11px] font-extrabold text-foodgo-red hover:underline"
                  >
                    <Send className="w-3 h-3" />
                    <span>Chỉ đường</span>
                  </a>
                  {onOpenQr && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onOpenQr();
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-foodgo-tint text-foodgo-red hover:bg-foodgo-red hover:text-pure-white text-[10px] font-extrabold transition-colors"
                    >
                      <QrCode className="w-3 h-3" />
                      <span>Đặt bàn App</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
    </>
  );
}

"use client";

import React, { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

interface AdminBranchMapPickerProps {
  lat: number;
  lng: number;
  branchCode: string;
  onPick: (lat: number, lng: number) => void;
}

const QUICK_CITIES: { label: string; lat: number; lng: number }[] = [
  { label: "Hà Nội", lat: 21.0285, lng: 105.8542 },
  { label: "TP. HCM", lat: 10.7769, lng: 106.7009 },
  { label: "Đà Nẵng", lat: 16.0544, lng: 108.2022 },
  { label: "Hải Phòng", lat: 20.8449, lng: 106.6881 },
  { label: "Cần Thơ", lat: 10.0452, lng: 105.7469 },
  { label: "Nha Trang", lat: 12.2388, lng: 109.1967 },
  { label: "Đà Lạt", lat: 11.9404, lng: 108.4583 },
  { label: "Huế", lat: 16.4637, lng: 107.5909 },
  { label: "Hạ Long", lat: 20.9599, lng: 107.0425 },
  { label: "Vũng Tàu", lat: 10.346, lng: 107.0843 },
];

export default function AdminBranchMapPicker({
  lat,
  lng,
  branchCode,
  onPick,
}: AdminBranchMapPickerProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.Marker | null>(null);
  const onPickRef = useRef(onPick);
  onPickRef.current = onPick;

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const safeLat = Number.isFinite(lat) ? lat : 16.0544;
    const safeLng = Number.isFinite(lng) ? lng : 108.2022;

    const map = L.map(containerRef.current, {
      center: [safeLat, safeLng],
      zoom: 13,
      minZoom: 5,
      maxZoom: 18,
    });

    L.tileLayer(
      "https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}",
      {
        attribution: "Tiles &copy; Esri",
        maxZoom: 18,
      }
    ).addTo(map);

    const pinIcon = L.divIcon({
      className: "sd-map-pin-wrapper",
      iconSize: [34, 44],
      iconAnchor: [17, 42],
      html: `<div class="sd-pin sd-pin-selected"><svg width="34" height="44" viewBox="0 0 38 48" fill="none"><path d="M19 2C9.611 2 2 9.611 2 19C2 31.25 19 46 19 46C19 46 36 31.25 36 19C36 9.611 28.389 2 19 2Z" fill="#EF2A39" stroke="#FFFFFF" stroke-width="2.5"/><circle cx="19" cy="18" r="10.5" fill="#FFFFFF"/><text x="19" y="21.5" text-anchor="middle" font-size="9" font-weight="900" fill="#EF2A39" font-family="system-ui,sans-serif">${branchCode.replace(/[<>&"]/g, "")}</text></svg></div>`,
    });

    const marker = L.marker([safeLat, safeLng], { icon: pinIcon, draggable: true }).addTo(map);
    marker.on("dragend", () => {
      const pos = marker.getLatLng();
      onPickRef.current(Number(pos.lat.toFixed(5)), Number(pos.lng.toFixed(5)));
    });

    map.on("click", (ev: L.LeafletMouseEvent) => {
      const nextLat = Number(ev.latlng.lat.toFixed(5));
      const nextLng = Number(ev.latlng.lng.toFixed(5));
      marker.setLatLng([nextLat, nextLng]);
      onPickRef.current(nextLat, nextLng);
    });

    mapRef.current = map;
    markerRef.current = marker;

    const rafId = window.requestAnimationFrame(() => map.invalidateSize({ animate: false }));
    return () => {
      window.cancelAnimationFrame(rafId);
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const marker = markerRef.current;
    if (!map || !marker || !Number.isFinite(lat) || !Number.isFinite(lng)) return;
    marker.setLatLng([lat, lng]);
    map.panTo([lat, lng], { animate: true });
  }, [lat, lng]);

  return (
    <div className="space-y-2 rounded-xl border border-[#FFD6DC] bg-pure-white p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-[11px] font-bold text-[#0F172A]">
          Nhấp trực tiếp lên bản đồ hoặc kéo ghim đỏ để chọn đúng vị trí cơ sở {branchCode}:
        </p>
        <div className="flex flex-wrap gap-1">
          {QUICK_CITIES.map((c) => (
            <button
              key={c.label}
              type="button"
              onClick={() => {
                onPick(c.lat, c.lng);
                mapRef.current?.setView([c.lat, c.lng], 13);
              }}
              className="px-2 py-0.5 rounded-full bg-[#F1F5F9] hover:bg-[#FFF1F2] hover:text-foodgo-red text-[10px] font-bold text-[#334155]"
            >
              {c.label}
            </button>
          ))}
        </div>
      </div>
      <div className="relative isolate z-0 w-full h-[260px] rounded-xl overflow-hidden border border-[#E2E8F0]">
        <div ref={containerRef} className="w-full h-full" />
      </div>
    </div>
  );
}

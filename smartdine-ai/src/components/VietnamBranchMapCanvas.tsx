"use client";

import React, { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import {
  buildGoogleMapsDirectionsUrl,
  type ResolvedBranch,
} from "@/lib/vietnam-branches";

interface Props {
  branches: ResolvedBranch[];
  selectedCode: string | null;
  filterKey: string;
  onSelectBranch: (code: string) => void;
  userLocation: { lat: number; lng: number } | null;
  resetSignal: number;
  zoomCommand: { type: "in" | "out"; nonce: number } | null;
}

// Offset center slightly west on desktop so Vietnam sits cleanly beside the left floating card (GHN layout)
const VIETNAM_CENTER: [number, number] = [15.85, 104.55];
const VIETNAM_ZOOM = 6;

const SEA_LABELS: { pos: [number, number]; text: string; small?: boolean }[] = [
  { pos: [20.35, 107.55], text: "Vịnh Bắc Bộ", small: true },
  { pos: [16.55, 112.1], text: "Quần đảo Hoàng Sa<br/>(Việt Nam)", small: true },
  { pos: [13.85, 112.7], text: "Biển Đông" },
  { pos: [11.15, 113.8], text: "Quần đảo Trường Sa<br/>(Việt Nam)", small: true },
  { pos: [10.15, 102.2], text: "Vịnh Thái Lan", small: true },
];

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function createPinIcon(code: string, isSelected: boolean): L.DivIcon {
  return L.divIcon({
    className: "sd-map-pin-wrapper",
    iconSize: [38, 48],
    iconAnchor: [19, 46],
    popupAnchor: [0, -44],
    html: `
      <div class="sd-pin ${isSelected ? "sd-pin-selected" : ""}">
        <svg width="38" height="48" viewBox="0 0 38 48" fill="none" xmlns="http://www.w3.org/2000/svg">
          <path d="M19 2C9.611 2 2 9.611 2 19C2 31.25 19 46 19 46C19 46 36 31.25 36 19C36 9.611 28.389 2 19 2Z" fill="#EF2A39" stroke="#FFFFFF" stroke-width="2.5"/>
          <circle cx="19" cy="18" r="10.5" fill="#FFFFFF"/>
          <text x="19" y="21.5" text-anchor="middle" font-size="9" font-weight="900" fill="#EF2A39" font-family="system-ui, -apple-system, sans-serif">${escapeHtml(code)}</text>
        </svg>
      </div>
    `,
  });
}

function createClusterIcon(count: number, city: string): L.DivIcon {
  const size = count >= 10 ? 52 : 44;
  return L.divIcon({
    className: "sd-map-cluster-wrapper",
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    html: `
      <div class="sd-cluster-badge" title="${escapeHtml(city)} (${count} cửa hàng)">
        <div class="sd-cluster-inner">${count}</div>
      </div>
    `,
  });
}

function createPopupHtml(branch: ResolvedBranch): string {
  const dirUrl = buildGoogleMapsDirectionsUrl(branch.lat, branch.lng);
  return `
    <div class="sd-popup-card">
      <div class="sd-popup-title">${escapeHtml(branch.displayName)}</div>
      <div class="sd-popup-addr">${escapeHtml(branch.address)}</div>
      <div class="sd-popup-hours">Giờ mở cửa: <strong>${escapeHtml(branch.hours)}</strong> (Thứ 2 – CN)</div>
      ${branch.note ? `<div class="sd-popup-note">${escapeHtml(branch.note)}</div>` : ""}
      <a class="sd-popup-dir" href="${dirUrl}" target="_blank" rel="noopener noreferrer">
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><polygon points="3 11 22 2 13 21 11 13 3 11"/></svg>
        <span>Chỉ đường trên Google Maps</span>
      </a>
    </div>
  `;
}

export default function VietnamBranchMapCanvas({
  branches,
  selectedCode,
  filterKey,
  onSelectBranch,
  userLocation,
  resetSignal,
  zoomCommand,
}: Props) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);
  const labelsLayerRef = useRef<L.LayerGroup | null>(null);
  const userLayerRef = useRef<L.LayerGroup | null>(null);
  const markerMapRef = useRef<Map<string, L.Marker>>(new Map());
  const zoomStateRef = useRef<number>(VIETNAM_ZOOM);
  const prevFilterKeyRef = useRef<string>(filterKey);
  const onSelectRef = useRef(onSelectBranch);
  onSelectRef.current = onSelectBranch;

  // 1. Initialize Leaflet Map once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: VIETNAM_CENTER,
      zoom: VIETNAM_ZOOM,
      minZoom: 5,
      maxZoom: 18,
      zoomControl: false,
      scrollWheelZoom: false,
    });

    // Free Esri World Street Map tiles (no API key required, crisp light land + clear blue ocean + Vietnamese street names)
    L.tileLayer(
      "https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}",
      {
        attribution: "Tiles &copy; Esri &mdash; SmartDine Việt Nam",
        maxZoom: 18,
      }
    ).addTo(map);

    // Vietnamese sea & island sovereignty labels (matching ghn.vn)
    const labelsLayer = L.layerGroup().addTo(map);
    for (const lbl of SEA_LABELS) {
      L.marker(lbl.pos, {
        interactive: false,
        zIndexOffset: -500,
        icon: L.divIcon({
          className: "sd-sea-label-wrapper",
          html: `<div class="sd-sea-label ${lbl.small ? "sd-sea-label-sm" : ""}">${lbl.text}</div>`,
          iconSize: [170, 32],
          iconAnchor: [85, 16],
        }),
      }).addTo(labelsLayer);
    }

    const markersLayer = L.layerGroup().addTo(map);
    const userLayer = L.layerGroup().addTo(map);

    mapRef.current = map;
    markersLayerRef.current = markersLayer;
    labelsLayerRef.current = labelsLayer;
    userLayerRef.current = userLayer;

    const handleZoomEnd = () => {
      const z = map.getZoom();
      zoomStateRef.current = z;
      if (z >= 9) {
        if (map.hasLayer(labelsLayer)) map.removeLayer(labelsLayer);
      } else {
        if (!map.hasLayer(labelsLayer)) map.addLayer(labelsLayer);
      }
    };
    map.on("zoomend", handleZoomEnd);

    // Ensure accurate framing even if fonts/layout shift after initial mount
    const ro =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(() => {
            map.invalidateSize({ animate: false });
          })
        : null;
    if (ro && containerRef.current) {
      ro.observe(containerRef.current);
    }
    const rafId = window.requestAnimationFrame(() => {
      map.invalidateSize({ animate: false });
    });

    return () => {
      window.cancelAnimationFrame(rafId);
      ro?.disconnect();
      map.off("zoomend", handleZoomEnd);
      map.remove();
      mapRef.current = null;
      markersLayerRef.current = null;
      labelsLayerRef.current = null;
      userLayerRef.current = null;
    };
  }, []);

  // 2. Render clusters (overview zoom) or individual store teardrop pins
  useEffect(() => {
    const map = mapRef.current;
    const layer = markersLayerRef.current;
    if (!map || !layer) return;

    const renderMarkers = () => {
      layer.clearLayers();
      markerMapRef.current.clear();

      const zoom = map.getZoom();
      const shouldCluster = zoom <= 8 && !selectedCode && filterKey === "ALL|ALL" && branches.length > 1;

      if (shouldCluster) {
        const byCity = new Map<string, ResolvedBranch[]>();
        for (const b of branches) {
          const arr = byCity.get(b.normalizedCity) ?? [];
          arr.push(b);
          byCity.set(b.normalizedCity, arr);
        }

        for (const [city, group] of byCity.entries()) {
          if (group.length >= 2) {
            const avgLat = group.reduce((s, x) => s + x.lat, 0) / group.length;
            const avgLng = group.reduce((s, x) => s + x.lng, 0) / group.length;
            const clusterMarker = L.marker([avgLat, avgLng], {
              icon: createClusterIcon(group.length, city),
            });
            clusterMarker.on("click", () => {
              const bounds = L.latLngBounds(group.map((g) => [g.lat, g.lng] as [number, number]));
              const isDesktop = typeof window !== "undefined" && window.innerWidth >= 768;
              map.flyToBounds(bounds, {
                paddingTopLeft: isDesktop ? [400, 60] : [40, 40],
                paddingBottomRight: [56, 56],
                maxZoom: 13,
                duration: 0.75,
              });
            });
            clusterMarker.addTo(layer);
          } else {
            const b = group[0];
            const m = L.marker([b.lat, b.lng], {
              icon: createPinIcon(b.code, selectedCode === b.code),
            });
            m.bindPopup(createPopupHtml(b), { className: "sd-leaflet-popup", maxWidth: 280 });
            m.on("click", () => onSelectRef.current(b.code));
            m.addTo(layer);
            markerMapRef.current.set(b.code, m);
          }
        }
      } else {
        for (const b of branches) {
          const isSel = selectedCode === b.code;
          const m = L.marker([b.lat, b.lng], {
            icon: createPinIcon(b.code, isSel),
            zIndexOffset: isSel ? 500 : 0,
          });
          m.bindPopup(createPopupHtml(b), { className: "sd-leaflet-popup", maxWidth: 280 });
          m.on("click", () => onSelectRef.current(b.code));
          m.addTo(layer);
          markerMapRef.current.set(b.code, m);
          if (isSel) {
            m.openPopup();
          }
        }
      }
    };

    renderMarkers();
    map.on("zoomend", renderMarkers);
    return () => {
      map.off("zoomend", renderMarkers);
    };
  }, [branches, selectedCode, filterKey]);

  // 3. Auto-fit bounds when user changes Province / District filter
  useEffect(() => {
    if (prevFilterKeyRef.current === filterKey) return;
    prevFilterKeyRef.current = filterKey;
    const map = mapRef.current;
    if (!map) return;

    map.closePopup();
    if (filterKey === "ALL|ALL") {
      map.flyTo(VIETNAM_CENTER, VIETNAM_ZOOM, { duration: 0.75 });
      return;
    }

    if (branches.length === 0) return;
    const isDesktop = typeof window !== "undefined" && window.innerWidth >= 768;
    if (branches.length === 1) {
      const b = branches[0];
      map.flyTo([b.lat, isDesktop ? b.lng - 0.008 : b.lng], 14, { duration: 0.75 });
    } else {
      const bounds = L.latLngBounds(branches.map((b) => [b.lat, b.lng] as [number, number]));
      map.flyToBounds(bounds, {
        paddingTopLeft: isDesktop ? [400, 60] : [40, 40],
        paddingBottomRight: [56, 56],
        maxZoom: 12,
        duration: 0.75,
      });
    }
  }, [filterKey, branches]);

  // 4. Fly to selected branch & open its popup (offset slightly west on desktop so popup clears left card)
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !selectedCode) return;
    const target = branches.find((b) => b.code === selectedCode);
    if (!target) return;

    const isDesktop = typeof window !== "undefined" && window.innerWidth >= 768;
    const centerLng = isDesktop ? target.lng - 0.0065 : target.lng;
    map.flyTo([target.lat + 0.0012, centerLng], 15, { duration: 0.8 });
    const timer = window.setTimeout(() => {
      const m = markerMapRef.current.get(target.code);
      if (m) m.openPopup();
    }, 500);
    return () => window.clearTimeout(timer);
  }, [selectedCode, branches]);

  // 4. Reset camera back to full Vietnam overview
  useEffect(() => {
    if (resetSignal === 0) return;
    const map = mapRef.current;
    if (!map) return;
    map.closePopup();
    map.flyTo(VIETNAM_CENTER, VIETNAM_ZOOM, { duration: 0.75 });
  }, [resetSignal]);

  // 5. External + / - zoom buttons (GHN style top-right controls)
  useEffect(() => {
    if (!zoomCommand) return;
    const map = mapRef.current;
    if (!map) return;
    if (zoomCommand.type === "in") map.zoomIn();
    else map.zoomOut();
  }, [zoomCommand]);

  // 6. Render pulsing blue dot when user shares "Vị trí của tôi"
  useEffect(() => {
    const layer = userLayerRef.current;
    if (!layer) return;
    layer.clearLayers();
    if (!userLocation) return;

    L.marker([userLocation.lat, userLocation.lng], {
      interactive: false,
      icon: L.divIcon({
        className: "sd-user-loc-wrapper",
        iconSize: [24, 24],
        iconAnchor: [12, 12],
        html: `<div class="sd-user-loc-pulse"></div><div class="sd-user-loc-dot"></div>`,
      }),
    }).addTo(layer);
  }, [userLocation]);

  return <div ref={containerRef} className="w-full h-full z-0" />;
}

import type { BranchInfo } from "./web-pr-data";
import { normalizeVietnamese } from "./vn-text";

export interface ResolvedBranch extends BranchInfo {
  displayName: string;
  normalizedCity: string;
  district: string;
  lat: number;
  lng: number;
}

const KNOWN_BRANCH_GEO: {
  match: RegExp;
  city: string;
  district: string;
  displayNameSuffix: string;
  lat: number;
  lng: number;
}[] = [
  {
    match: /108 ly thuong kiet|hoan kiem/,
    city: "Hà Nội",
    district: "Quận Hoàn Kiếm",
    displayNameSuffix: "Hoàn Kiếm",
    lat: 21.0245,
    lng: 105.8473,
  },
  {
    match: /156 vo chi cong|tay ho|xuan la/,
    city: "Hà Nội",
    district: "Quận Tây Hồ",
    displayNameSuffix: "Tây Hồ",
    lat: 21.0695,
    lng: 105.8058,
  },
  {
    match: /vo van kiet|dong anh/,
    city: "Hà Nội",
    district: "Huyện Đông Anh",
    displayNameSuffix: "Đông Anh",
    lat: 21.1327,
    lng: 105.7885,
  },
  {
    match: /28 nguyen hue|ben nghe|quan 1\b/,
    city: "TP. Hồ Chí Minh",
    district: "Quận 1",
    displayNameSuffix: "Quận 1",
    lat: 10.7744,
    lng: 106.7034,
  },
];

const VIETNAM_CITY_CENTERS: { match: RegExp; city: string; lat: number; lng: number }[] = [
  { match: /ha noi/, city: "Hà Nội", lat: 21.0285, lng: 105.8542 },
  { match: /ho chi minh|tp\.?\s*hcm|sai gon/, city: "TP. Hồ Chí Minh", lat: 10.7769, lng: 106.7009 },
  { match: /da nang/, city: "Đà Nẵng", lat: 16.0544, lng: 108.2022 },
  { match: /hai phong/, city: "Hải Phòng", lat: 20.8449, lng: 106.6881 },
  { match: /can tho/, city: "Cần Thơ", lat: 10.0452, lng: 105.7469 },
  { match: /hue/, city: "Thừa Thiên Huế", lat: 16.4637, lng: 107.5909 },
  { match: /nha trang|khanh hoa/, city: "Khánh Hòa", lat: 12.2388, lng: 109.1967 },
  { match: /da lat|lam dong/, city: "Lâm Đồng", lat: 11.9404, lng: 108.4583 },
  { match: /vung tau|ba ria/, city: "Bà Rịa - Vũng Tàu", lat: 10.346, lng: 107.0843 },
  { match: /quang ninh|ha long/, city: "Quảng Ninh", lat: 20.9599, lng: 107.0425 },
  { match: /bac ninh/, city: "Bắc Ninh", lat: 21.1861, lng: 106.0763 },
  { match: /nghe an|vinh/, city: "Nghệ An", lat: 18.6796, lng: 105.6813 },
  { match: /thanh hoa/, city: "Thanh Hóa", lat: 19.8067, lng: 105.7852 },
  { match: /binh duong/, city: "Bình Dương", lat: 10.9804, lng: 106.6519 },
  { match: /dong nai|bien hoa/, city: "Đồng Nai", lat: 10.9574, lng: 106.8427 },
  { match: /phu quoc|kien giang/, city: "Kiên Giang", lat: 10.2899, lng: 103.984 },
  { match: /an giang/, city: "An Giang", lat: 10.5216, lng: 105.1259 },
  { match: /lao cai|sa pa/, city: "Lào Cai", lat: 22.4856, lng: 103.9707 },
];

function extractDistrictFromAddress(address: string): string {
  const match = address.match(
    /(?:Quận|Huyện|Thị xã|TP\.?|Thành phố)\s+[^,]+/i
  );
  if (match) return match[0].trim();
  const parts = address
    .split(",")
    .map((p) => p.trim())
    .filter(Boolean);
  if (parts.length >= 2) return parts[parts.length - 2];
  return "Trung tâm";
}

export function normalizeCityLabel(rawCity: string): string {
  const n = normalizeVietnamese(rawCity);
  if (/tp\.?\s*hcm|ho chi minh|sai gon/.test(n)) return "TP. Hồ Chí Minh";
  if (/ha noi/.test(n)) return "Hà Nội";
  return rawCity.trim() || "Việt Nam";
}

export function resolveVietnamBranch(branch: BranchInfo, idx: number): ResolvedBranch {
  const normAddr = normalizeVietnamese(`${branch.address} ${branch.city}`);
  const known = KNOWN_BRANCH_GEO.find((k) => k.match.test(normAddr));
  const cityMatch = VIETNAM_CITY_CENTERS.find((c) => c.match.test(normAddr));

  const normalizedCity = known?.city ?? cityMatch?.city ?? normalizeCityLabel(branch.city);
  const district = branch.district?.trim() || known?.district || extractDistrictFromAddress(branch.address);

  // Small deterministic offset if multiple branches share a city center fallback
  const fallbackOffset = (idx % 5) * 0.012;
  const lat =
    typeof branch.lat === "number" && Number.isFinite(branch.lat)
      ? branch.lat
      : known?.lat ?? (cityMatch ? cityMatch.lat + fallbackOffset : 16.0544);
  const lng =
    typeof branch.lng === "number" && Number.isFinite(branch.lng)
      ? branch.lng
      : known?.lng ?? (cityMatch ? cityMatch.lng + fallbackOffset : 108.2022);

  const shortDistrict = known?.displayNameSuffix || district.replace(/^(Quận|Huyện|Thị xã)\s+/i, "");
  return {
    ...branch,
    city: normalizedCity,
    normalizedCity,
    district,
    lat,
    lng,
    displayName: `SmartDine ${branch.code} — ${shortDistrict}`,
  };
}

export function haversineDistanceKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function buildGoogleMapsDirectionsUrl(lat: number, lng: number): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;
}

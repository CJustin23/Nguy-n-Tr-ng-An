import { normalizeVietnamese } from "./vn-text";

/**
 * Estimates kitchen preparation duration (in minutes) per dish based on Vietnamese F&B culinary type.
 * Examples:
 *  - Bottled drinks: 2 min
 *  - Tea / Coffee / Fresh juice: 5 min
 *  - Desserts (Chè / Flan / Fruit): 6 min
 *  - Appetizers / Salads / Soups / Spring rolls: 9 min
 *  - Rice & Stir-fried noodles / Tofu: 12 min
 *  - Phở / Bún / Grilled pork noodles: 15 min
 *  - Grilled meat / seafood: 18 min
 *  - Hotpot (Lẩu): 20 min
 */
export function estimateDishPrepMinutes(dishName: string): number {
  const n = normalizeVietnamese(dishName);
  if (/nuoc suoi|coca|pepsi|bia\b|dong chai|\blon\b/.test(n)) return 2;
  if (/tra dao|tra tac|nuoc ep|ca phe|sinh to|\btra\b/.test(n)) return 5;
  if (/che |banh flan|flan|trai cay|trang mieng|kem\b/.test(n)) return 6;
  if (/goi cuon|salad|cha gio|goi ngo sen|sup |nom |khai vi/.test(n)) return 9;
  if (/\blau\b/.test(n)) return 20;
  if (/nuong/.test(n)) return 18;
  if (/\bpho\b|\bbun\b/.test(n)) return 15;
  if (/\bcom\b|\bmi\b|dau hu|ga xao|xao/.test(n)) return 12;
  return 12;
}

export function estimateOrderPrepMinutes(
  items: { itemNameSnapshot: string; quantity: number }[]
): number {
  if (!items || items.length === 0) return 12;
  let maxDish = 5;
  let totalQty = 0;
  for (const it of items) {
    const mins = estimateDishPrepMinutes(it.itemNameSnapshot);
    if (mins > maxDish) maxDish = mins;
    totalQty += Math.max(1, it.quantity);
  }
  // Parallel kitchen stations: longest dish dominates + small batching buffer for extra portions
  const batchExtra = totalQty > 2 ? Math.min(5, totalQty - 2) : 0;
  return maxDish + batchExtra;
}

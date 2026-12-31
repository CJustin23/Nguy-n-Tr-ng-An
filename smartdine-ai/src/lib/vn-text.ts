/**
 * Vietnamese text utilities:
 * - Diacritic-insensitive normalization for menu search & AI natural-language matching.
 * - PII phone masking before storing raw user prompts in ai_interaction_logs (SEC-10).
 * - Tabular VND formatting matching SmartDine Design System (no space before đ).
 */

export function normalizeVietnamese(input: string): string {
  return input
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "d")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

export function maskPhoneNumbers(input: string): string {
  // Matches Vietnamese 10-digit mobile/landline numbers starting with 0, with optional spaces/dashes/dots
  return input.replace(/(?<!\d)(0\d{3})[\s.-]?(\d{3})[\s.-]?(\d{3})(?!\d)/g, "$1***$3");
}

export function formatVnd(amount: number): string {
  return `${Math.round(amount).toLocaleString("vi-VN")}đ`;
}

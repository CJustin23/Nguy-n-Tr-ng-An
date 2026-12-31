import { describe, it, expect } from "vitest";
import { normalizeVietnamese, maskPhoneNumbers } from "@/lib/vn-text";

describe("Vietnamese text normalization & PII phone masking (SEC-10)", () => {
  it("normalizes Vietnamese diacritics and đ/Đ to lowercase ASCII", () => {
    expect(normalizeVietnamese("Phở bò tái nạm")).toBe("pho bo tai nam");
    expect(normalizeVietnamese("Đậu hũ sốt nấm chay")).toBe("dau hu sot nam chay");
    expect(normalizeVietnamese("BÚN CHẢ HÀ NỘI")).toBe("bun cha ha noi");
  });

  it("masks 10-digit Vietnamese phone numbers before logging AI input", () => {
    expect(maskPhoneNumbers("SĐT tôi là 0912345678, cho 2 phở bò")).toBe(
      "SĐT tôi là 0912***678, cho 2 phở bò"
    );
    expect(maskPhoneNumbers("Liên hệ 0988 112 233 hoặc 0905-445-667")).toBe(
      "Liên hệ 0988***233 hoặc 0905***667"
    );
  });

  it("leaves prices and dish quantities untouched when masking phone numbers", () => {
    expect(maskPhoneNumbers("2 người ngân sách 350000đ cho 2 phở bò")).toBe(
      "2 người ngân sách 350000đ cho 2 phở bò"
    );
  });
});

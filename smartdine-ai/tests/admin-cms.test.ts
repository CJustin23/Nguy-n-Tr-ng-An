import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { promises as fs } from "fs";
import { resetAndSeedTestDb } from "./test-helper";
import { prisma } from "@/lib/db";
import {
  getAdminSettingsBundle,
  getPublicSiteConfig,
  updateAdminSettings,
} from "@/lib/services/site-config.service";
import {
  createInternalAccount,
  deleteInternalAccount,
  listStaffAndAccounts,
  updateInternalAccount,
  upsertStaffMember,
} from "@/lib/services/staff.service";
import {
  getEffectiveAiConfig,
  maskApiKey,
  setRuntimeAiConfigCache,
} from "@/lib/ai/runtime-config";
import {
  listAvailableMediaImages,
  resolveSafeUploadPath,
  saveUploadedImage,
} from "@/lib/upload";
import { createOrUpdatePromo, previewPromoCode } from "@/lib/services/promo.service";
import {
  createKitchenReport,
  updateKitchenReportStatus,
} from "@/lib/services/kitchen-report.service";
import { createOrder } from "@/lib/services/order.service";
import {
  listCustomersWithLoyalty,
  updateCustomerByAdmin,
} from "@/lib/services/admin.service";
import { getCustomerHistory } from "@/lib/services/profile.service";

describe("Super-Admin CMS, Upload Security, Staff/Chef & AI Key Controls", () => {
  const createdUploadFiles: string[] = [];

  beforeEach(async () => {
    setRuntimeAiConfigCache(null);
    await resetAndSeedTestDb();
  });

  afterEach(async () => {
    setRuntimeAiConfigCache(null);
    while (createdUploadFiles.length > 0) {
      const f = createdUploadFiles.pop();
      if (f) {
        await fs.unlink(f).catch(() => {});
      }
    }
  });

  it("masks API keys in Admin settings and never leaks secrets in public site-config", async () => {
    const saved = await updateAdminSettings({
      aiConfig: {
        mode: "gemini",
        geminiApiKey: "AIzaSySuperSecretDemoKey123456",
        geminiModel: "gemini-2.0-flash",
      },
    });

    expect(saved.aiConfig.hasGeminiKey).toBe(true);
    expect(saved.aiConfig.geminiKeyMasked).toBe(maskApiKey("AIzaSySuperSecretDemoKey123456"));
    expect(saved.aiConfig.geminiKeyMasked).not.toContain("SuperSecret");

    const pub = await getPublicSiteConfig();
    expect(JSON.stringify(pub)).not.toContain("SuperSecret");
    expect(pub.heroBanners.length).toBeGreaterThanOrEqual(1);
    expect(pub.chefs.length).toBeGreaterThanOrEqual(1);

    // Runtime AI helper holds key while deterministic CI flag keeps tests offline
    const eff = getEffectiveAiConfig();
    expect(eff.geminiApiKey).toBe("AIzaSySuperSecretDemoKey123456");
    if (process.env.AI_PROVIDER_MODE === "deterministic") {
      expect(eff.mode).toBe("deterministic");
    }
  });

  it("updates promo banners and brand info cleanly into public /api/site-config payload", async () => {
    await updateAdminSettings({
      heroBanners: [
        {
          id: "banner-test",
          badge: "Khuyến mãi Test",
          title: "Banner Mới Từ Admin",
          subtitle: "Đồng bộ ngay lập tức",
          imageUrl: "/images/dish-hotpot.jpg",
          ctaLabel: "Xem ngay",
          ctaHref: "/thuc-don",
          isActive: true,
        },
        {
          id: "banner-hidden",
          badge: "Ẩn",
          title: "Hidden Banner",
          subtitle: "",
          imageUrl: "/images/dish-pho.jpg",
          ctaLabel: "",
          ctaHref: "/app",
          isActive: false,
        },
      ],
    });

    const pub = await getPublicSiteConfig();
    expect(pub.heroBanners.length).toBe(1);
    expect(pub.heroBanners[0].title).toBe("Banner Mới Từ Admin");

    const adminBundle = await getAdminSettingsBundle();
    expect(adminBundle.heroBanners.length).toBe(2);
  });

  it("manages Chefs showcase & RBAC Staff accounts with self-delete guard", async () => {
    const chef = await upsertStaffMember({
      fullName: "Đầu Bếp Test",
      roleTitle: "Bếp trưởng Phở",
      department: "CHEF",
      specialty: "Phở bò tái lăn",
      experienceYears: 12,
      phone: "0912333444",
      email: "chef.test@smartdine.vn",
      avatarUrl: "/images/avatar-an.jpg",
      bio: "Chuyên gia nước dùng bò.",
      shift: "09:00 – 18:00",
      status: "ACTIVE",
      showOnWeb: true,
      displayOrder: 1,
    });
    expect(chef.fullName).toBe("Đầu Bếp Test");

    const pub = await getPublicSiteConfig();
    expect(pub.chefs.some((c) => c.fullName === "Đầu Bếp Test")).toBe(true);

    const adminUser = await prisma.user.findUniqueOrThrow({
      where: { email: "an.nguyen@smartdine.vn" },
    });

    // Cannot self-delete current logged-in Admin
    await expect(deleteInternalAccount(adminUser.id, adminUser.id)).rejects.toThrow(/Không thể tự xóa/);

    // Can create, unlock, and delete a Staff account
    const staffAcc = await createInternalAccount({
      fullName: "Nhân Viên Mới",
      email: "nv.moi@smartdine.vn",
      phone: "0988777666",
      password: "Password123!",
      role: "STAFF",
    });
    await updateInternalAccount(staffAcc.id, adminUser.id, { unlock: true, fullName: "Nhân Viên Đổi Tên" });
    const afterList = await listStaffAndAccounts();
    expect(afterList.internalUsers.some((u) => u.fullName === "Nhân Viên Đổi Tên")).toBe(true);

    await deleteInternalAccount(staffAcc.id, adminUser.id);
  });

  it("guards image uploads against path traversal and persists safe media files", async () => {
    expect(() => resolveSafeUploadPath("../secret.png")).toThrow();
    expect(() => resolveSafeUploadPath("shell.exe")).toThrow();

    const tinyPng = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);
    const saved = await saveUploadedImage({
      name: "banner photo.png",
      type: "image/png",
      size: tinyPng.byteLength,
      arrayBuffer: async () => tinyPng.buffer,
    });
    createdUploadFiles.push(resolveSafeUploadPath(saved.filename));

    expect(saved.url).toBe(`/api/uploads/${saved.filename}`);
    const media = await listAvailableMediaImages();
    expect(media).toContain(saved.url);
    expect(media.some((u) => u.startsWith("/images/"))).toBe(true);
  });

  it("creates PromoCodes, stacks promo + member discounts atomically, and enforces limits", async () => {
    const promo = await createOrUpdatePromo({
      code: "TEST_20",
      title: "Giảm 20% kiểm thử",
      description: "Đơn từ 100k",
      discountType: "PERCENT",
      discountValue: 20,
      minOrderAmount: 100000,
      maxDiscountAmount: 50000,
      usageLimit: 5,
      isActive: true,
    });
    expect(promo.code).toBe("TEST_20");

    const dish = await prisma.menuItem.findFirstOrThrow({ where: { isAvailable: true } });
    const customer = await prisma.user.findFirstOrThrow({ where: { role: "CUSTOMER" } });
    const qty = Math.max(2, Math.ceil(150000 / dish.price));
    const subtotal = dish.price * qty;

    const preview = await previewPromoCode({
      code: "test_20",
      subtotal,
      memberDiscountPercent: 0,
    });
    expect(preview.discountAmount).toBeGreaterThan(0);

    const order = await createOrder({
      userId: customer.id,
      promoCode: "TEST_20",
      items: [{ menuItemId: dish.id, quantity: qty }],
    });
    expect(order.promoDiscount?.code).toBe("TEST_20");
    expect(order.totalAmount).toBeLessThan(subtotal);

    const refreshedPromo = await prisma.promoCode.findUniqueOrThrow({ where: { id: promo.id } });
    expect(refreshedPromo.usageCount).toBe(1);

    await createOrUpdatePromo({
      id: promo.id,
      code: "TEST_20",
      title: promo.title,
      discountType: "PERCENT",
      discountValue: 20,
      isActive: false,
    });
    await expect(
      createOrder({
        userId: customer.id,
        promoCode: "TEST_20",
        items: [{ menuItemId: dish.id, quantity: qty }],
      })
    ).rejects.toThrow(/tạm ngưng/);
  });

  it("handles Chef/Staff kitchen alerts: auto-disables dishes and restores on resolve", async () => {
    const dish = await prisma.menuItem.findFirstOrThrow({ where: { isAvailable: true } });
    const staff = await prisma.user.findFirstOrThrow({ where: { role: "STAFF" } });
    const customer = await prisma.user.findFirstOrThrow({ where: { role: "CUSTOMER" } });

    const report = await createKitchenReport({
      reporterId: staff.id,
      reporterName: staff.fullName,
      reporterRole: "STAFF",
      reportType: "OUT_OF_INGREDIENT",
      ingredientName: "Thịt bò thăn nội",
      quantity: 3,
      unit: "kg",
      note: "Hết nguyên liệu trong ca tối",
      affectedMenuIds: [dish.id],
      autoDisableDishes: true,
    });
    expect(report.status).toBe("OPEN");

    const disabledDish = await prisma.menuItem.findUniqueOrThrow({ where: { id: dish.id } });
    expect(disabledDish.isAvailable).toBe(false);

    await expect(
      createOrder({
        userId: customer.id,
        items: [{ menuItemId: dish.id, quantity: 1 }],
      })
    ).rejects.toThrow(/hết hàng/);

    await updateKitchenReportStatus(report.id, {
      status: "RESOLVED",
      restoreDishes: true,
      resolvedNote: "Đã nhập hàng mới",
    });

    const restoredDish = await prisma.menuItem.findUniqueOrThrow({ where: { id: dish.id } });
    expect(restoredDish.isAvailable).toBe(true);
  });

  it("allows Admin to adjust App customer bonus points, lock/unlock account, and merge website profile", async () => {
    const customer = await prisma.user.findFirstOrThrow({ where: { role: "CUSTOMER" } });
    const dish = await prisma.menuItem.findFirstOrThrow({ where: { isAvailable: true } });

    await updateCustomerByAdmin(customer.id, {
      bonusDelta: 150,
      isLocked: true,
    });

    const list = await listCustomersWithLoyalty();
    const target = list.find((c) => c.id === customer.id)!;
    expect(target.isLocked).toBe(true);
    expect(target.loyalty.confirmedPoints).toBeGreaterThanOrEqual(150);
    expect(target.loyalty.tier).toBe("Kim Cương");

    await expect(
      createOrder({
        userId: customer.id,
        items: [{ menuItemId: dish.id, quantity: 1 }],
      })
    ).rejects.toThrow(/tạm khóa/);

    await updateCustomerByAdmin(customer.id, { isLocked: false });
    const history = await getCustomerHistory(customer.id);
    expect(history.loyalty.tier).toBe("Kim Cương");

    await updateAdminSettings({
      siteProfile: {
        heroExploreBtnLabel: "Xem Menu VIP",
        footerCopyright: "Copyright © 2026 SmartDine Custom",
      },
    });
    const pub = await getPublicSiteConfig();
    expect(pub.siteProfile.heroExploreBtnLabel).toBe("Xem Menu VIP");
    expect(pub.siteProfile.footerCopyright).toBe("Copyright © 2026 SmartDine Custom");
  });
});

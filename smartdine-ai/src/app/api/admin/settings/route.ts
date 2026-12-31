import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { AuthError, requireSessionRole } from "@/lib/auth";
import { getAdminSettingsBundle, updateAdminSettings } from "@/lib/services/site-config.service";

const settingsUpdateSchema = z.object({
  siteProfile: z
    .object({
      brandName: z.string().min(1).max(120),
      tagline: z.string().min(1).max(180),
      heroPill: z.string().min(1).max(120),
      heroTitle: z.string().min(1).max(120),
      heroSubtitle: z.string().min(1).max(200),
      heroImageUrl: z.string().min(1).max(400),
      hotline: z.string().min(3).max(40),
      supportPhone: z.string().min(3).max(40),
      email: z.string().email(),
      openingHours: z.string().min(1).max(120),
      storyHeadline: z.string().min(1).max(300),
      storyBody1: z.string().min(1).max(1500),
      storyBody2: z.string().min(1).max(1500),
      promoStripText: z.string().max(300),
      showPromoStrip: z.boolean().optional(),
      heroExploreBtnLabel: z.string().max(80).optional(),
      heroQrBtnLabel: z.string().max(80).optional(),
      heroMedallions: z
        .array(
          z.object({
            name: z.string().min(1).max(80),
            label: z.string().min(1).max(60),
            img: z.string().min(1).max(400),
          })
        )
        .max(6)
        .optional(),
      valuePillars: z
        .array(
          z.object({
            title: z.string().min(1).max(120),
            desc: z.string().min(1).max(300),
          })
        )
        .max(6)
        .optional(),
      welcomeImages: z.array(z.string().min(1).max(400)).max(8).optional(),
      featuredMenuBadge: z.string().max(120).optional(),
      menuHeaderBadge: z.string().max(120).optional(),
      menuHeaderTitle: z.string().max(160).optional(),
      menuHeaderSubtitle: z.string().max(400).optional(),
      gallerySectionTitle: z.string().max(160).optional(),
      gallerySectionSubtitle: z.string().max(400).optional(),
      newsSectionTitle: z.string().max(160).optional(),
      newsSectionSubtitle: z.string().max(400).optional(),
      appGuideBadge: z.string().max(120).optional(),
      appGuideTitle: z.string().max(160).optional(),
      appGuideSubtitle: z.string().max(400).optional(),
      appGuideHeadline: z.string().max(240).optional(),
      appGuideBody: z.string().max(600).optional(),
      appGuideSteps: z
        .array(
          z.object({
            title: z.string().min(1).max(120),
            desc: z.string().min(1).max(300),
          })
        )
        .max(6)
        .optional(),
      aboutBadge: z.string().max(120).optional(),
      aboutTitle: z.string().max(160).optional(),
      aboutSubtitle: z.string().max(400).optional(),
      aboutValues: z
        .array(
          z.object({
            title: z.string().min(1).max(120),
            desc: z.string().min(1).max(300),
          })
        )
        .max(6)
        .optional(),
      footerCopyright: z.string().max(200).optional(),
      footerCredit: z.string().max(200).optional(),
    })
    .optional(),
  heroBanners: z
    .array(
      z.object({
        id: z.string().min(1).max(80),
        badge: z.string().min(1).max(80),
        title: z.string().min(1).max(160),
        subtitle: z.string().max(300),
        imageUrl: z.string().min(1).max(400),
        ctaLabel: z.string().max(60),
        ctaHref: z.string().max(200),
        isActive: z.boolean(),
      })
    )
    .optional(),
  branches: z
    .array(
      z.object({
        code: z.string().min(1).max(20),
        city: z.string().min(1).max(60),
        district: z.string().max(80).optional(),
        address: z.string().min(1).max(240),
        hours: z.string().min(1).max(60),
        note: z.string().max(240),
        lat: z.number().min(-90).max(90).optional(),
        lng: z.number().min(-180).max(180).optional(),
        isActive: z.boolean().optional(),
      })
    )
    .optional(),
  galleryPhotos: z
    .array(
      z.object({
        id: z.string().min(1).max(80),
        title: z.string().min(1).max(120),
        group: z.enum(["DISH", "SPACE"]),
        img: z.string().min(1).max(400),
        subtitle: z.string().max(200),
      })
    )
    .optional(),
  newsArticles: z
    .array(
      z.object({
        id: z.number().int().positive(),
        slug: z.string().min(1).max(140),
        date: z.string().min(1).max(40),
        category: z.string().min(1).max(80),
        img: z.string().min(1).max(400),
        title: z.string().min(1).max(200),
        excerpt: z.string().max(600),
        paragraphs: z.array(z.string().max(2000)).min(1),
      })
    )
    .optional(),
  loyaltyTiers: z
    .array(
      z.object({
        key: z.enum(["Bạc", "Vàng", "Kim Cương"]),
        label: z.string().min(1).max(60),
        minPoints: z.number().int().min(0).max(100000),
        maxPoints: z.number().int().min(0).nullable(),
        discountPercent: z.number().int().min(0).max(50),
        earnMultiplier: z.number().min(1).max(5),
        accentHex: z.string().min(4).max(20),
        badgeTextHex: z.string().min(4).max(20),
        cardBgHex: z.string().min(4).max(20),
        perks: z.array(z.string().max(240)).min(1),
      })
    )
    .optional(),
  reservationPolicy: z
    .object({
      maxOnlineTables: z.coerce.number().int().min(1).max(10),
      maxOnlineGuests: z.coerce.number().int().min(4).max(60),
      negotiationNotice: z.string().max(600).optional(),
    })
    .optional(),
  aiConfig: z
    .object({
      mode: z.enum(["auto", "deterministic", "gemini", "openai"]).optional(),
      geminiApiKey: z.string().max(300).optional(),
      clearGeminiKey: z.boolean().optional(),
      geminiModel: z.string().max(80).optional(),
      openaiApiKey: z.string().max(300).optional(),
      clearOpenaiKey: z.boolean().optional(),
      openaiBaseUrl: z.string().max(240).optional(),
      openaiModel: z.string().max(80).optional(),
    })
    .optional(),
});

export async function GET() {
  try {
    await requireSessionRole(["ADMIN"]);
    const bundle = await getAdminSettingsBundle();
    return NextResponse.json(bundle);
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    return NextResponse.json({ error: "Không thể tải cấu hình hệ thống" }, { status: 500 });
  }
}

export async function PUT(request: NextRequest) {
  try {
    await requireSessionRole(["ADMIN"]);
    const body = await request.json();
    const parsed = settingsUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Dữ liệu cấu hình không hợp lệ.", details: parsed.error.flatten() },
        { status: 400 }
      );
    }
    const updated = await updateAdminSettings(parsed.data);
    return NextResponse.json(updated);
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    return NextResponse.json({ error: "Không thể lưu cấu hình hệ thống" }, { status: 500 });
  }
}

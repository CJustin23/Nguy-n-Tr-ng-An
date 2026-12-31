import { prisma } from "@/lib/db";
import { MEMBERSHIP_TIERS, type LoyaltyTierDefinition } from "@/lib/loyalty";
import {
  DEFAULT_RESERVATION_POLICY,
  sanitizeReservationPolicy,
  type ReservationPolicyConfig,
} from "@/lib/reservation-policy";
import {
  BRANCHES,
  DEFAULT_CHEFS_AND_STAFF,
  DEFAULT_HERO_BANNERS,
  DEFAULT_PROMO_CODES,
  DEFAULT_SITE_PROFILE,
  GALLERY_PHOTOS,
  NEWS_ARTICLES,
  type BranchInfo,
  type GalleryItem,
  type HeroBannerSlide,
  type NewsArticle,
  type SiteProfileConfig,
} from "@/lib/web-pr-data";
import {
  getEffectiveAiConfig,
  maskApiKey,
  refreshRuntimeAiConfig,
  setRuntimeAiConfigCache,
  type RuntimeAiConfig,
} from "@/lib/ai/runtime-config";
import { isLocalLlmBaseUrl } from "@/lib/ai/provider";
import { ensureBranchTables } from "@/lib/services/branch-ops.service";

function safeParseJson<T>(raw: string | undefined | null, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export async function ensureInitialCmsData() {
  const existingKeys = await prisma.siteSetting.findMany({ select: { key: true } });
  const keySet = new Set(existingKeys.map((r) => r.key));
  const defaults: { key: string; value: unknown }[] = [
    { key: "site_profile", value: DEFAULT_SITE_PROFILE },
    { key: "hero_banners", value: DEFAULT_HERO_BANNERS },
    { key: "branches", value: BRANCHES },
    { key: "gallery_photos", value: GALLERY_PHOTOS },
    { key: "news_articles", value: NEWS_ARTICLES },
    { key: "loyalty_config", value: MEMBERSHIP_TIERS },
    { key: "reservation_policy", value: DEFAULT_RESERVATION_POLICY },
  ];

  for (const item of defaults) {
    if (!keySet.has(item.key)) {
      await prisma.siteSetting.upsert({
        where: { key: item.key },
        update: {},
        create: { key: item.key, value: JSON.stringify(item.value) },
      });
    }
  }

  const staffCount = await prisma.staffMember.count();
  if (staffCount === 0) {
    for (const s of DEFAULT_CHEFS_AND_STAFF) {
      await prisma.staffMember.create({ data: s });
    }
  }

  if (!keySet.has("promos_seeded")) {
    const promoCount = await prisma.promoCode.count();
    if (promoCount === 0) {
      for (const p of DEFAULT_PROMO_CODES) {
        await prisma.promoCode.upsert({
          where: { code: p.code },
          update: {},
          create: p,
        });
      }
    }
    await prisma.siteSetting.upsert({
      where: { key: "promos_seeded" },
      update: { value: "true" },
      create: { key: "promos_seeded", value: "true" },
    });
  }
}

export async function getConfiguredLoyaltyTiers(): Promise<LoyaltyTierDefinition[]> {
  try {
    const row = await prisma.siteSetting.findUnique({ where: { key: "loyalty_config" } });
    if (row?.value) {
      const parsed = JSON.parse(row.value) as LoyaltyTierDefinition[];
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {
    // Fallback to default tiers
  }
  return MEMBERSHIP_TIERS;
}

export async function getAllCmsSettings() {
  await ensureInitialCmsData();
  const rows = await prisma.siteSetting.findMany();
  const map = new Map(rows.map((r) => [r.key, r.value]));

  return {
    siteProfile: {
      ...DEFAULT_SITE_PROFILE,
      ...safeParseJson<Partial<SiteProfileConfig>>(map.get("site_profile"), {}),
    },
    heroBanners: safeParseJson<HeroBannerSlide[]>(map.get("hero_banners"), DEFAULT_HERO_BANNERS),
    branches: safeParseJson<BranchInfo[]>(map.get("branches"), BRANCHES),
    galleryPhotos: safeParseJson<GalleryItem[]>(map.get("gallery_photos"), GALLERY_PHOTOS),
    newsArticles: safeParseJson<NewsArticle[]>(map.get("news_articles"), NEWS_ARTICLES),
    loyaltyTiers: safeParseJson<LoyaltyTierDefinition[]>(map.get("loyalty_config"), MEMBERSHIP_TIERS),
    reservationPolicy: sanitizeReservationPolicy(
      safeParseJson<Partial<ReservationPolicyConfig>>(
        map.get("reservation_policy"),
        DEFAULT_RESERVATION_POLICY
      )
    ),
  };
}

export async function getPublicSiteConfig() {
  const [cms, chefs] = await Promise.all([
    getAllCmsSettings(),
    prisma.staffMember.findMany({
      where: { showOnWeb: true, status: "ACTIVE" },
      orderBy: [{ displayOrder: "asc" }, { id: "asc" }],
      select: {
        id: true,
        fullName: true,
        roleTitle: true,
        department: true,
        specialty: true,
        experienceYears: true,
        avatarUrl: true,
        bio: true,
      },
    }),
  ]);

  return {
    siteProfile: cms.siteProfile,
    heroBanners: cms.heroBanners
      .filter((b) => b.isActive !== false)
      .map((b) => ({
        ...b,
        ctaHref: !b.ctaHref || b.ctaHref === "/app" ? "/dat-mon" : b.ctaHref,
      })),
    branches: cms.branches.filter((b) => b.isActive !== false),
    galleryPhotos: cms.galleryPhotos,
    newsArticles: cms.newsArticles,
    loyaltyTiers: cms.loyaltyTiers,
    reservationPolicy: cms.reservationPolicy,
    chefs,
  };
}

export async function getAdminSettingsBundle() {
  const [cms, dbAi] = await Promise.all([
    getAllCmsSettings(),
    refreshRuntimeAiConfig(),
  ]);
  const effective = getEffectiveAiConfig();

  const isLocalOpenai = isLocalLlmBaseUrl(effective.openaiBaseUrl);

  return {
    ...cms,
    aiConfig: {
      mode: dbAi?.mode ?? effective.mode,
      geminiModel: dbAi?.geminiModel || effective.geminiModel,
      openaiBaseUrl: dbAi?.openaiBaseUrl || effective.openaiBaseUrl,
      openaiModel: dbAi?.openaiModel || effective.openaiModel,
      hasGeminiKey: Boolean(effective.geminiApiKey),
      geminiKeyMasked: maskApiKey(effective.geminiApiKey),
      hasOpenaiKey: Boolean(effective.openaiApiKey) || isLocalOpenai,
      openaiKeyMasked: effective.openaiApiKey
        ? maskApiKey(effective.openaiApiKey)
        : isLocalOpenai
        ? "Ollama Local (không cần Key)"
        : "",
      source:
        dbAi?.geminiApiKey || dbAi?.openaiApiKey || isLocalLlmBaseUrl(dbAi?.openaiBaseUrl)
          ? "admin_db"
          : effective.geminiApiKey || effective.openaiApiKey || isLocalOpenai
          ? "env"
          : "none",
    },
  };
}

export async function updateAdminSettings(input: {
  siteProfile?: Partial<SiteProfileConfig>;
  heroBanners?: HeroBannerSlide[];
  branches?: BranchInfo[];
  galleryPhotos?: GalleryItem[];
  newsArticles?: NewsArticle[];
  loyaltyTiers?: LoyaltyTierDefinition[];
  reservationPolicy?: Partial<ReservationPolicyConfig>;
  aiConfig?: {
    mode?: RuntimeAiConfig["mode"];
    geminiApiKey?: string;
    clearGeminiKey?: boolean;
    geminiModel?: string;
    openaiApiKey?: string;
    clearOpenaiKey?: boolean;
    openaiBaseUrl?: string;
    openaiModel?: string;
  };
}) {
  const writes: { key: string; value: string }[] = [];

  if (input.siteProfile) {
    const existingProfileRow = await prisma.siteSetting.findUnique({ where: { key: "site_profile" } });
    const existingProfile = safeParseJson<Partial<SiteProfileConfig>>(existingProfileRow?.value, {});
    const mergedProfile: SiteProfileConfig = {
      ...DEFAULT_SITE_PROFILE,
      ...existingProfile,
      ...input.siteProfile,
    };
    writes.push({ key: "site_profile", value: JSON.stringify(mergedProfile) });
  }
  if (input.heroBanners) {
    writes.push({ key: "hero_banners", value: JSON.stringify(input.heroBanners) });
  }
  if (input.branches) {
    writes.push({ key: "branches", value: JSON.stringify(input.branches) });
    for (const br of input.branches) {
      if (br.code?.trim()) {
        await ensureBranchTables(br.code);
      }
    }
  }
  if (input.galleryPhotos) {
    writes.push({ key: "gallery_photos", value: JSON.stringify(input.galleryPhotos) });
  }
  if (input.newsArticles) {
    writes.push({ key: "news_articles", value: JSON.stringify(input.newsArticles) });
  }
  if (input.loyaltyTiers) {
    writes.push({ key: "loyalty_config", value: JSON.stringify(input.loyaltyTiers) });
  }
  if (input.reservationPolicy) {
    const existingPolicyRow = await prisma.siteSetting.findUnique({
      where: { key: "reservation_policy" },
    });
    const existingPolicy = safeParseJson<Partial<ReservationPolicyConfig>>(
      existingPolicyRow?.value,
      DEFAULT_RESERVATION_POLICY
    );
    const mergedPolicy = sanitizeReservationPolicy({
      ...existingPolicy,
      ...input.reservationPolicy,
    });
    writes.push({ key: "reservation_policy", value: JSON.stringify(mergedPolicy) });
  }

  if (input.aiConfig) {
    const existingRow = await prisma.siteSetting.findUnique({ where: { key: "ai_config" } });
    const existing = safeParseJson<Partial<RuntimeAiConfig>>(existingRow?.value, {});
    const nextAi: Partial<RuntimeAiConfig> = {
      mode: input.aiConfig.mode ?? existing.mode ?? "auto",
      geminiModel: input.aiConfig.geminiModel?.trim() || existing.geminiModel || "gemini-2.0-flash",
      openaiBaseUrl:
        input.aiConfig.openaiBaseUrl?.trim() || existing.openaiBaseUrl || "https://api.openai.com/v1",
      openaiModel: input.aiConfig.openaiModel?.trim() || existing.openaiModel || "gpt-4o-mini",
      geminiApiKey: input.aiConfig.clearGeminiKey
        ? ""
        : input.aiConfig.geminiApiKey?.trim()
        ? input.aiConfig.geminiApiKey.trim()
        : existing.geminiApiKey || "",
      openaiApiKey: input.aiConfig.clearOpenaiKey
        ? ""
        : input.aiConfig.openaiApiKey?.trim()
        ? input.aiConfig.openaiApiKey.trim()
        : existing.openaiApiKey || "",
    };
    writes.push({ key: "ai_config", value: JSON.stringify(nextAi) });
    setRuntimeAiConfigCache(nextAi);
  }

  for (const w of writes) {
    await prisma.siteSetting.upsert({
      where: { key: w.key },
      update: { value: w.value },
      create: { key: w.key, value: w.value },
    });
  }

  return getAdminSettingsBundle();
}

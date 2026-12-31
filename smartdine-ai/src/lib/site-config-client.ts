"use client";

import { useEffect, useState } from "react";
import {
  BRANCHES,
  DEFAULT_CHEFS_AND_STAFF,
  DEFAULT_HERO_BANNERS,
  DEFAULT_SITE_PROFILE,
  GALLERY_PHOTOS,
  NEWS_ARTICLES,
  type BranchInfo,
  type GalleryItem,
  type HeroBannerSlide,
  type NewsArticle,
  type SiteProfileConfig,
} from "./web-pr-data";
import { MEMBERSHIP_TIERS, type LoyaltyTierDefinition } from "./loyalty";
import {
  DEFAULT_RESERVATION_POLICY,
  sanitizeReservationPolicy,
  type ReservationPolicyConfig,
} from "./reservation-policy";

export interface PublicChefItem {
  id: number;
  fullName: string;
  roleTitle: string;
  department: string;
  specialty: string;
  experienceYears: number;
  avatarUrl: string;
  bio: string;
}

export interface PublicSiteConfigPayload {
  siteProfile: SiteProfileConfig;
  heroBanners: HeroBannerSlide[];
  branches: BranchInfo[];
  galleryPhotos: GalleryItem[];
  newsArticles: NewsArticle[];
  loyaltyTiers: LoyaltyTierDefinition[];
  reservationPolicy: ReservationPolicyConfig;
  chefs: PublicChefItem[];
}

export const INITIAL_PUBLIC_SITE_CONFIG: PublicSiteConfigPayload = {
  siteProfile: DEFAULT_SITE_PROFILE,
  heroBanners: DEFAULT_HERO_BANNERS,
  branches: BRANCHES,
  galleryPhotos: GALLERY_PHOTOS,
  newsArticles: NEWS_ARTICLES,
  loyaltyTiers: MEMBERSHIP_TIERS,
  reservationPolicy: DEFAULT_RESERVATION_POLICY,
  chefs: DEFAULT_CHEFS_AND_STAFF.map((c, idx) => ({
    id: idx + 1,
    fullName: c.fullName,
    roleTitle: c.roleTitle,
    department: c.department,
    specialty: c.specialty,
    experienceYears: c.experienceYears,
    avatarUrl: c.avatarUrl,
    bio: c.bio,
  })),
};

export function useSiteConfig() {
  const [config, setConfig] = useState<PublicSiteConfigPayload>(INITIAL_PUBLIC_SITE_CONFIG);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let active = true;
    fetch("/api/site-config", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!active || !data) return;
        setConfig((prev) => ({
          siteProfile: data.siteProfile ?? prev.siteProfile,
          heroBanners: Array.isArray(data.heroBanners) ? data.heroBanners : prev.heroBanners,
          branches: Array.isArray(data.branches) ? data.branches : prev.branches,
          galleryPhotos: Array.isArray(data.galleryPhotos)
            ? data.galleryPhotos
            : prev.galleryPhotos,
          newsArticles: Array.isArray(data.newsArticles) ? data.newsArticles : prev.newsArticles,
          loyaltyTiers: Array.isArray(data.loyaltyTiers) ? data.loyaltyTiers : prev.loyaltyTiers,
          reservationPolicy: data.reservationPolicy
            ? sanitizeReservationPolicy(data.reservationPolicy)
            : prev.reservationPolicy,
          chefs: Array.isArray(data.chefs) ? data.chefs : prev.chefs,
        }));
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoaded(true);
      });
    return () => {
      active = false;
    };
  }, []);

  return { config, loaded };
}

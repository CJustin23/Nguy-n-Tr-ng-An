"use client";

import { useEffect, useState } from "react";

export interface MobileLinkInfo {
  lanIp: string;
  expoPort: number;
  apiPort: number;
  expoUrl: string;
  apiBaseUrl: string;
}

const DEFAULT_MOBILE_LINK: MobileLinkInfo = {
  lanIp: "127.0.0.1",
  expoPort: 8081,
  apiPort: 3000,
  expoUrl: "exp://127.0.0.1:8081",
  apiBaseUrl: "http://127.0.0.1:3000",
};

let cachedMobileLink: MobileLinkInfo | null = null;
let inflightPromise: Promise<MobileLinkInfo> | null = null;

async function fetchMobileLink(): Promise<MobileLinkInfo> {
  if (cachedMobileLink) return cachedMobileLink;
  if (!inflightPromise) {
    inflightPromise = fetch("/api/mobile-link")
      .then((res) => (res.ok ? res.json() : DEFAULT_MOBILE_LINK))
      .then((data: MobileLinkInfo) => {
        cachedMobileLink = data;
        return data;
      })
      .catch(() => DEFAULT_MOBILE_LINK)
      .finally(() => {
        inflightPromise = null;
      });
  }
  return inflightPromise;
}

export function useMobileLink(): MobileLinkInfo {
  const [info, setInfo] = useState<MobileLinkInfo>(cachedMobileLink ?? DEFAULT_MOBILE_LINK);

  useEffect(() => {
    let active = true;
    fetchMobileLink().then((data) => {
      if (active) setInfo(data);
    });
    return () => {
      active = false;
    };
  }, []);

  return info;
}

export function buildExpoDeepLink(
  expoUrl: string,
  params?: { table?: string; branch?: string; dish?: number }
): string {
  const base = expoUrl.replace(/\/+$/, "");
  const qs = new URLSearchParams();
  if (params?.table) qs.set("table", params.table);
  if (params?.branch) qs.set("branch", params.branch);
  if (params?.dish) qs.set("dish", String(params.dish));
  const query = qs.toString();
  return query ? `${base}/--/?${query}` : base;
}

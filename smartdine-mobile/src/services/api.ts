import { NativeModules, Platform } from "react-native";

function detectExpoHostApiBaseUrl(): string {
  if (process.env.EXPO_PUBLIC_API_URL?.trim()) {
    return process.env.EXPO_PUBLIC_API_URL.trim().replace(/\/+$/, "");
  }

  if (Platform.OS === "web") {
    if (typeof window !== "undefined" && window.location?.hostname) {
      return `http://${window.location.hostname}:3000`;
    }
    return "http://localhost:3000";
  }

  // In Expo Go on real iOS/Android phones, Metro scriptURL carries the exact PC LAN IP.
  const scriptURL: string | undefined = NativeModules?.SourceCode?.scriptURL;
  if (typeof scriptURL === "string") {
    const match = scriptURL.match(/^https?:\/\/([^/:]+)/i);
    const host = match?.[1];
    if (host && host !== "localhost" && host !== "127.0.0.1") {
      return `http://${host}:3000`;
    }
  }

  return "http://10.10.0.226:3000";
}

export const DEFAULT_API_BASE_URL = detectExpoHostApiBaseUrl();

let currentApiBaseUrl = DEFAULT_API_BASE_URL;

export function getApiBaseUrl(): string {
  return currentApiBaseUrl;
}

export function setApiBaseUrl(url: string): string {
  const cleaned = url.trim().replace(/\/+$/, "");
  if (cleaned) {
    currentApiBaseUrl = cleaned;
  }
  return currentApiBaseUrl;
}

export function resolveAssetUrl(pathOrUrl: string): string {
  if (!pathOrUrl) return `${currentApiBaseUrl}/images/dish-pho.jpg`;
  if (/^https?:\/\//i.test(pathOrUrl)) return pathOrUrl;
  const normalized = pathOrUrl.startsWith("/") ? pathOrUrl : `/${pathOrUrl}`;
  return `${currentApiBaseUrl}${normalized}`;
}

export async function apiRequest<T = Record<string, unknown>>(
  path: string,
  options: RequestInit = {}
): Promise<{ ok: boolean; status: number; data: T }> {
  const url = `${currentApiBaseUrl}${path.startsWith("/") ? path : `/${path}`}`;
  const controller = new AbortController();
  const timeoutMs = path.startsWith("/api/ai/") ? 95000 : 12000;
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch(url, {
      ...options,
      signal: controller.signal,
      headers: {
        "Content-Type": "application/json",
        ...(options.headers ?? {}),
      },
    });
    const data = (await res.json().catch(() => ({}))) as T;
    return { ok: res.ok, status: res.status, data };
  } finally {
    clearTimeout(timer);
  }
}

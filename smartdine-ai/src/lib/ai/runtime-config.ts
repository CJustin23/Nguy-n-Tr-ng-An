import { prisma } from "@/lib/db";

export interface RuntimeAiConfig {
  mode: "auto" | "deterministic" | "gemini" | "openai";
  geminiApiKey: string;
  geminiModel: string;
  openaiApiKey: string;
  openaiBaseUrl: string;
  openaiModel: string;
}

let cachedDbConfig: Partial<RuntimeAiConfig> | null = null;
let loadedOnce = false;

export function maskApiKey(raw?: string | null): string {
  const clean = (raw ?? "").trim();
  if (!clean) return "";
  if (clean.length <= 8) return "••••••••";
  return `${clean.slice(0, 4)}••••••••${clean.slice(-4)}`;
}

export function setRuntimeAiConfigCache(cfg: Partial<RuntimeAiConfig> | null) {
  cachedDbConfig = cfg ? { ...cfg } : null;
  loadedOnce = true;
}

export async function refreshRuntimeAiConfig(): Promise<Partial<RuntimeAiConfig> | null> {
  try {
    const row = await prisma.siteSetting.findUnique({ where: { key: "ai_config" } });
    if (row?.value) {
      const parsed = JSON.parse(row.value) as Partial<RuntimeAiConfig>;
      cachedDbConfig = parsed;
    } else {
      cachedDbConfig = null;
    }
    loadedOnce = true;
  } catch {
    // Ignore transient DB errors (e.g., during early startup)
  }
  return cachedDbConfig;
}

export async function ensureRuntimeAiConfigLoaded() {
  if (!loadedOnce) {
    await refreshRuntimeAiConfig();
  }
}

export function getEffectiveAiConfig(): RuntimeAiConfig {
  const envForceDeterministic = process.env.AI_PROVIDER_MODE === "deterministic";
  const dbMode = cachedDbConfig?.mode;
  const envMode = process.env.AI_PROVIDER_MODE as RuntimeAiConfig["mode"] | undefined;
  const mode: RuntimeAiConfig["mode"] = envForceDeterministic
    ? "deterministic"
    : dbMode ?? envMode ?? "auto";

  return {
    mode,
    geminiApiKey: (cachedDbConfig?.geminiApiKey || process.env.GEMINI_API_KEY || "").trim(),
    geminiModel: (
      cachedDbConfig?.geminiModel ||
      process.env.GEMINI_MODEL ||
      "gemini-2.0-flash"
    ).trim(),
    openaiApiKey: (cachedDbConfig?.openaiApiKey || process.env.OPENAI_API_KEY || "").trim(),
    openaiBaseUrl: (
      cachedDbConfig?.openaiBaseUrl ||
      process.env.OPENAI_BASE_URL ||
      "https://api.openai.com/v1"
    ).trim(),
    openaiModel: (
      cachedDbConfig?.openaiModel ||
      process.env.OPENAI_MODEL ||
      "gpt-4o-mini"
    ).trim(),
  };
}

import { NextRequest, NextResponse } from "next/server";
import { AuthError, requireSessionRole } from "@/lib/auth";
import {
  GeminiLlmProvider,
  OpenAiCompatibleLlmProvider,
  isLocalLlmBaseUrl,
} from "@/lib/ai/provider";
import { recommendResponseSchema } from "@/lib/ai/schemas";
import { getEffectiveAiConfig, refreshRuntimeAiConfig } from "@/lib/ai/runtime-config";
import { listMenu } from "@/lib/services/menu.service";

export async function POST(request: NextRequest) {
  const start = Date.now();
  try {
    await requireSessionRole(["ADMIN"]);
    await refreshRuntimeAiConfig();
    const effective = getEffectiveAiConfig();
    const body = (await request.json().catch(() => ({}))) as {
      provider?: "gemini" | "openai";
      apiKey?: string;
      model?: string;
      baseUrl?: string;
    };

    const providerChoice =
      body.provider ??
      (effective.mode === "openai" || (!effective.geminiApiKey && effective.openaiApiKey)
        ? "openai"
        : "gemini");

    const baseUrl = body.baseUrl?.trim() || effective.openaiBaseUrl;
    const isLocalOpenai = providerChoice === "openai" && isLocalLlmBaseUrl(baseUrl);
    const providerChoiceResolved = providerChoice;

    const apiKey =
      body.apiKey?.trim() ||
      (providerChoiceResolved === "gemini"
        ? effective.geminiApiKey
        : effective.openaiApiKey || (isLocalOpenai ? "ollama" : ""));

    if (!apiKey) {
      return NextResponse.json(
        {
          ok: false,
          error: `Chưa có API Key cho ${providerChoiceResolved === "gemini" ? "Gemini" : "OpenAI"}. Vui lòng nhập API Key rồi thử lại.`,
        },
        { status: 400 }
      );
    }

    const menuItems = await listMenu({ onlyAvailable: true });
    const sample = menuItems.slice(0, 3);
    const model =
      body.model?.trim() ||
      (providerChoiceResolved === "gemini" ? effective.geminiModel : effective.openaiModel);

    const llm =
      providerChoiceResolved === "gemini"
        ? new GeminiLlmProvider(apiKey, model)
        : new OpenAiCompatibleLlmProvider(apiKey, model, baseUrl);

    const rec = await llm.recommend({
      guestCount: 2,
      budget: 250000,
      tasteQuery: "Thanh đạm",
      excludeAllergens: [],
      safeCandidates: sample,
    });
    const validated = recommendResponseSchema.parse(rec);

    return NextResponse.json({
      ok: true,
      provider: isLocalOpenai ? "ollama-local" : providerChoiceResolved,
      model,
      latencyMs: Math.max(1, Date.now() - start),
      message: `Kết nối thành công! (${validated.recommendations.length} gợi ý test JSON hợp lệ)`,
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    const rawMsg = err instanceof Error ? err.message : "Kết nối API Key thất bại.";
    const friendlyError =
      /fetch failed|ECONNREFUSED/i.test(rawMsg)
        ? "Không kết nối được tới Ollama Local. Hãy đảm bảo bạn đã mở ứng dụng Ollama và đã tải model (VD: ollama pull qwen2.5:3b)."
        : rawMsg;
    return NextResponse.json(
      {
        ok: false,
        latencyMs: Math.max(1, Date.now() - start),
        error: friendlyError,
      },
      { status: 400 }
    );
  }
}

"use client";

import React, { useEffect, useState, useCallback } from "react";
import { Award, Bot, CalendarClock, Check, Eye, EyeOff, KeyRound, RefreshCw, Zap } from "lucide-react";
import { AdminShell } from "@/components/AdminShell";
import type { LoyaltyTierDefinition } from "@/lib/loyalty";
import {
  DEFAULT_RESERVATION_POLICY,
  type ReservationPolicyConfig,
} from "@/lib/reservation-policy";

interface AiConfigView {
  mode: "auto" | "deterministic" | "gemini" | "openai";
  geminiModel: string;
  openaiBaseUrl: string;
  openaiModel: string;
  hasGeminiKey: boolean;
  geminiKeyMasked: string;
  hasOpenaiKey: boolean;
  openaiKeyMasked: string;
  source: string;
}

export default function AdminSettingsPage() {
  const [aiView, setAiView] = useState<AiConfigView | null>(null);
  const [mode, setMode] = useState<AiConfigView["mode"]>("auto");
  const [geminiKey, setGeminiKey] = useState("");
  const [geminiModel, setGeminiModel] = useState("gemini-2.0-flash");
  const [clearGemini, setClearGemini] = useState(false);
  const [openaiKey, setOpenaiKey] = useState("");
  const [openaiBaseUrl, setOpenaiBaseUrl] = useState("https://api.openai.com/v1");
  const [openaiModel, setOpenaiModel] = useState("gpt-4o-mini");
  const [clearOpenai, setClearOpenai] = useState(false);
  const [showKeys, setShowKeys] = useState(false);
  const [tiers, setTiers] = useState<LoyaltyTierDefinition[]>([]);
  const [resPolicy, setResPolicy] = useState<ReservationPolicyConfig>(DEFAULT_RESERVATION_POLICY);
  const [savingAi, setSavingAi] = useState(false);
  const [testingAi, setTestingAi] = useState(false);
  const [savingTiers, setSavingTiers] = useState(false);
  const [savingPolicy, setSavingPolicy] = useState(false);
  const [aiResult, setAiResult] = useState<{ ok: boolean; text: string } | null>(null);
  const [tierResult, setTierResult] = useState<{ ok: boolean; text: string } | null>(null);
  const [policyResult, setPolicyResult] = useState<{ ok: boolean; text: string } | null>(null);

  const load = useCallback(async () => {
    const res = await fetch("/api/admin/settings");
    if (!res.ok) {
      setAiResult({
        ok: false,
        text: "Chỉ tài khoản Quản lý (ADMIN) mới xem và thay đổi API Key / Cấu hình.",
      });
      return;
    }
    const data = await res.json();
    if (data.aiConfig) {
      setAiView(data.aiConfig);
      setMode(data.aiConfig.mode);
      setGeminiModel(data.aiConfig.geminiModel || "gemini-2.0-flash");
      setOpenaiBaseUrl(data.aiConfig.openaiBaseUrl || "https://api.openai.com/v1");
      setOpenaiModel(data.aiConfig.openaiModel || "gpt-4o-mini");
    }
    if (Array.isArray(data.loyaltyTiers)) {
      setTiers(data.loyaltyTiers);
    }
    if (data.reservationPolicy) {
      setResPolicy(data.reservationPolicy);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const saveAiConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingAi(true);
    setAiResult(null);
    try {
      const res = await fetch("/api/admin/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          aiConfig: {
            mode,
            geminiApiKey: geminiKey,
            clearGeminiKey: clearGemini,
            geminiModel,
            openaiApiKey: openaiKey,
            clearOpenaiKey: clearOpenai,
            openaiBaseUrl,
            openaiModel,
          },
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAiResult({ ok: false, text: data.error || "Không thể lưu API Key." });
        return;
      }
      setAiView(data.aiConfig);
      setGeminiKey("");
      setOpenaiKey("");
      setClearGemini(false);
      setClearOpenai(false);
      setAiResult({
        ok: true,
        text: "Đã cập nhật API Key & chế độ AI! Có hiệu lực ngay lập tức mà không cần khởi động lại server.",
      });
    } finally {
      setSavingAi(false);
    }
  };

  const testAiConnection = async (provider: "gemini" | "openai") => {
    setTestingAi(true);
    setAiResult(null);
    try {
      const res = await fetch("/api/admin/settings/test-ai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          provider,
          apiKey: provider === "gemini" ? geminiKey : openaiKey,
          model: provider === "gemini" ? geminiModel : openaiModel,
          baseUrl: provider === "openai" ? openaiBaseUrl : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setAiResult({ ok: false, text: data.error || "Kiểm tra kết nối thất bại." });
        return;
      }
      setAiResult({
        ok: true,
        text: `[${data.provider} · ${data.model} · ${data.latencyMs}ms] ${data.message}`,
      });
    } finally {
      setTestingAi(false);
    }
  };

  const saveTiers = async () => {
    setSavingTiers(true);
    setTierResult(null);
    try {
      const res = await fetch("/api/admin/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ loyaltyTiers: tiers }),
      });
      const data = await res.json();
      if (!res.ok) {
        setTierResult({ ok: false, text: data.error || "Không thể lưu cấu hình hạng thẻ." });
        return;
      }
      setTiers(data.loyaltyTiers ?? tiers);
      setTierResult({
        ok: true,
        text: "Đã lưu chính sách Hạng Bạc · Vàng · Kim Cương! Tự động áp dụng ngay vào Giỏ hàng & Hồ sơ.",
      });
    } finally {
      setSavingTiers(false);
    }
  };

  const saveReservationPolicy = async () => {
    setSavingPolicy(true);
    setPolicyResult(null);
    try {
      const res = await fetch("/api/admin/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reservationPolicy: resPolicy }),
      });
      const data = await res.json();
      if (!res.ok) {
        setPolicyResult({
          ok: false,
          text: data.error || "Không thể lưu giới hạn đặt bàn trực tuyến.",
        });
        return;
      }
      if (data.reservationPolicy) setResPolicy(data.reservationPolicy);
      setPolicyResult({
        ok: true,
        text: `Đã lưu quy định! Khách tự đặt online tối đa ${resPolicy.maxOnlineTables} bàn (≤ ${resPolicy.maxOnlineGuests} khách); từ ${resPolicy.maxOnlineTables + 1} bàn trở lên bắt buộc liên hệ cửa hàng đàm phán.`,
      });
    } finally {
      setSavingPolicy(false);
    }
  };

  return (
    <AdminShell
      title="Cài đặt hệ thống"
      subtitle="Quản lý API Key Trợ lý AI và tỷ lệ ưu đãi hạng thành viên."
    >
      <div className="space-y-6">
        {/* AI PROVIDER & API KEY CONTROL */}
        <section className="rounded-2xl bg-pure-white border border-subtle-border p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-headline text-base font-bold flex items-center gap-2">
                <Bot className="w-5 h-5 text-ai-violet" /> Quản lý API Key &amp; Bộ não Trợ lý AI
              </h2>
              <p className="text-xs text-muted-text">
                Bảo mật: API Key luôn được che mờ khi hiển thị và chỉ Admin (Quản lý) mới được cập nhật.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowKeys((v) => !v)}
                className="inline-flex items-center gap-1 px-3 h-9 rounded-full border border-subtle-border text-xs font-semibold"
              >
                {showKeys ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                <span>{showKeys ? "Ẩn ô nhập Key" : "Hiện ô nhập Key"}</span>
              </button>
              <button
                type="button"
                onClick={load}
                className="inline-flex items-center gap-1 px-3 h-9 rounded-full border border-subtle-border text-xs font-semibold"
              >
                <RefreshCw className="w-3.5 h-3.5" /> Làm mới
              </button>
            </div>
          </div>

          <form onSubmit={saveAiConfig} className="space-y-4 text-xs">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
              <div>
                <label className="block font-semibold mb-1">Chế độ vận hành AI</label>
                <select
                  value={mode}
                  onChange={(e) => setMode(e.target.value as AiConfigView["mode"])}
                  className="w-full h-10 px-3 rounded-xl border border-subtle-border bg-pure-white font-bold"
                >
                  <option value="auto">Tự động (Ưu tiên Key có sẵn)</option>
                  <option value="gemini">Ép dùng Google Gemini</option>
                  <option value="openai">Ép dùng OpenAI-Compatible</option>
                  <option value="deterministic">Offline Deterministic (Không gọi ngoài)</option>
                </select>
              </div>
              <div className="rounded-xl bg-ops-canvas border border-subtle-border p-3">
                <span className="text-[10px] font-bold text-muted-text block">Trạng thái Gemini Key</span>
                <span className="font-bold text-warm-espresso">
                  {aiView?.hasGeminiKey ? aiView.geminiKeyMasked : "Chưa nhập Key"}
                </span>
              </div>
              <div className="rounded-xl bg-ops-canvas border border-subtle-border p-3">
                <span className="text-[10px] font-bold text-muted-text block">Trạng thái OpenAI Key</span>
                <span className="font-bold text-warm-espresso">
                  {aiView?.hasOpenaiKey ? aiView.openaiKeyMasked : "Chưa nhập Key"}
                </span>
              </div>
              <div className="rounded-xl bg-ai-tint border border-ai-border p-3">
                <span className="text-[10px] font-bold text-ai-violet block">Nguồn cấu hình</span>
                <span className="font-bold text-ai-violet">
                  {aiView?.source === "admin_db"
                    ? "Admin DB (Đã ghi đè)"
                    : aiView?.source === "env"
                    ? "Biến môi trường (.env)"
                    : "Offline Fallback"}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {/* Google Gemini Card */}
              <div className="rounded-xl border border-subtle-border bg-ops-canvas p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-sm flex items-center gap-1.5">
                    <KeyRound className="w-4 h-4 text-ai-violet" /> Google Gemini API
                  </span>
                  <button
                    type="button"
                    disabled={testingAi}
                    onClick={() => testAiConnection("gemini")}
                    className="px-3 py-1 rounded-full bg-ai-tint text-ai-violet font-bold inline-flex items-center gap-1 hover:opacity-85"
                  >
                    <Zap className="w-3 h-3" /> {testingAi ? "Đang test..." : "Test Gemini Key"}
                  </button>
                </div>
                <div>
                  <label className="block font-semibold mb-1">
                    GEMINI_API_KEY mới (để trống nếu giữ Key cũ)
                  </label>
                  <input
                    type={showKeys ? "text" : "password"}
                    value={geminiKey}
                    onChange={(e) => setGeminiKey(e.target.value)}
                    placeholder={aiView?.geminiKeyMasked || "AIzaSy..."}
                    className="w-full h-9 px-3 rounded-lg border border-subtle-border bg-pure-white"
                  />
                </div>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex-1">
                    <label className="block font-semibold mb-1">Gemini Model</label>
                    <input
                      value={geminiModel}
                      onChange={(e) => setGeminiModel(e.target.value)}
                      className="w-full h-9 px-3 rounded-lg border border-subtle-border bg-pure-white"
                    />
                  </div>
                  <label className="flex items-center gap-1.5 pt-5 cursor-pointer font-semibold text-allergen-red-text">
                    <input
                      type="checkbox"
                      checked={clearGemini}
                      onChange={(e) => setClearGemini(e.target.checked)}
                    />
                    <span>Xóa Key DB</span>
                  </label>
                </div>
              </div>

              {/* OpenAI-Compatible Card */}
              <div className="rounded-xl border border-subtle-border bg-ops-canvas p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-sm flex items-center gap-1.5">
                    <KeyRound className="w-4 h-4 text-terracotta" /> Open-Source / Ollama / OpenAI-Compatible
                  </span>
                  <button
                    type="button"
                    disabled={testingAi}
                    onClick={() => testAiConnection("openai")}
                    className="px-3 py-1 rounded-full bg-terracotta-tint text-terracotta font-bold inline-flex items-center gap-1 hover:opacity-85 shrink-0"
                  >
                    <Zap className="w-3 h-3" /> {testingAi ? "Đang test..." : "Test kết nối"}
                  </button>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] font-semibold text-muted-text">Điền nhanh:</span>
                  <button
                    type="button"
                    onClick={() => {
                      setMode("openai");
                      setOpenaiBaseUrl("http://localhost:11434/v1");
                      setOpenaiModel("qwen2.5:3b");
                      setOpenaiKey("");
                      setClearOpenai(true);
                    }}
                    className="px-2.5 py-0.5 rounded-full border border-subtle-border bg-pure-white text-[11px] font-bold hover:border-terracotta"
                  >
                    Ollama Local (qwen2.5:3b)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMode("openai");
                      setOpenaiBaseUrl("https://openrouter.ai/api/v1");
                      setOpenaiModel("openrouter/free");
                      setClearOpenai(false);
                    }}
                    className="px-2.5 py-0.5 rounded-full border border-subtle-border bg-pure-white text-[11px] font-bold hover:border-terracotta"
                  >
                    OpenRouter (:free)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMode("openai");
                      setOpenaiBaseUrl("https://api.groq.com/openai/v1");
                      setOpenaiModel("qwen/qwen3.8-27b");
                      setClearOpenai(false);
                    }}
                    className="px-2.5 py-0.5 rounded-full border border-subtle-border bg-pure-white text-[11px] font-bold hover:border-terracotta"
                  >
                    Groq (Free)
                  </button>
                </div>
                <div>
                  <label className="block font-semibold mb-1">
                    API Key {/localhost|127\.0\.0\.1/i.test(openaiBaseUrl) ? "(Ollama Local không cần nhập Key)" : "mới (để trống nếu giữ Key cũ)"}
                  </label>
                  <input
                    type={showKeys ? "text" : "password"}
                    value={openaiKey}
                    onChange={(e) => setOpenaiKey(e.target.value)}
                    placeholder={
                      /localhost|127\.0\.0\.1/i.test(openaiBaseUrl)
                        ? "Không cần nhập Key cho Ollama Local"
                        : aiView?.openaiKeyMasked || "sk-..."
                    }
                    className="w-full h-9 px-3 rounded-lg border border-subtle-border bg-pure-white"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block font-semibold mb-1">Base URL</label>
                    <input
                      value={openaiBaseUrl}
                      onChange={(e) => setOpenaiBaseUrl(e.target.value)}
                      className="w-full h-9 px-2.5 rounded-lg border border-subtle-border bg-pure-white"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">Model</label>
                    <input
                      value={openaiModel}
                      onChange={(e) => setOpenaiModel(e.target.value)}
                      className="w-full h-9 px-2.5 rounded-lg border border-subtle-border bg-pure-white"
                    />
                  </div>
                </div>
                <label className="flex items-center gap-1.5 cursor-pointer font-semibold text-allergen-red-text">
                  <input
                    type="checkbox"
                    checked={clearOpenai}
                    onChange={(e) => setClearOpenai(e.target.checked)}
                  />
                  <span>Xóa OpenAI Key trong DB</span>
                </label>
              </div>
            </div>

            {aiResult && (
              <div
                className={`rounded-xl border px-4 py-2.5 font-bold ${
                  aiResult.ok
                    ? "bg-safe-tint border-safe-border text-safe-green"
                    : "bg-allergen-tint border-allergen-border text-allergen-red-text"
                }`}
              >
                {aiResult.text}
              </div>
            )}

            <button
              type="submit"
              disabled={savingAi}
              className="px-6 h-10 rounded-full bg-warm-espresso text-pure-white text-xs font-bold inline-flex items-center gap-1.5"
            >
              <Check className="w-4 h-4" /> {savingAi ? "Đang lưu..." : "Lưu Cấu hình & API Key"}
            </button>
          </form>
        </section>

        {/* LOYALTY TIERS CONFIGURATION */}
        <section className="rounded-2xl bg-pure-white border border-subtle-border p-5 space-y-4">
          <div>
            <h2 className="font-headline text-base font-bold flex items-center gap-2">
              <Award className="w-5 h-5 text-terracotta" /> Điều chỉnh Quyền lợi Bạc · Vàng · Kim Cương
            </h2>
            <p className="text-xs text-muted-text">
              Admin có thể thay đổi ngưỡng điểm, % giảm giá tự động và hệ số nhân điểm thưởng trực tiếp tại đây.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
            {tiers.map((t, idx) => (
              <div
                key={t.key}
                className="rounded-xl border border-subtle-border bg-ops-canvas p-4 space-y-2.5"
              >
                <div className="flex items-center justify-between">
                  <span
                    className="px-2.5 py-0.5 rounded-full text-[11px] font-extrabold uppercase"
                    style={{ backgroundColor: t.accentHex, color: t.badgeTextHex }}
                  >
                    {t.label}
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="block font-semibold mb-1">Điểm mốc</label>
                    <input
                      type="number"
                      min={0}
                      value={t.minPoints}
                      onChange={(e) =>
                        setTiers((prev) =>
                          prev.map((x, i) =>
                            i === idx ? { ...x, minPoints: Number(e.target.value) } : x
                          )
                        )
                      }
                      className="w-full h-9 px-2 rounded-lg border border-subtle-border bg-pure-white tabular-nums font-bold"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">% Giảm giá</label>
                    <input
                      type="number"
                      min={0}
                      max={50}
                      value={t.discountPercent}
                      onChange={(e) =>
                        setTiers((prev) =>
                          prev.map((x, i) =>
                            i === idx ? { ...x, discountPercent: Number(e.target.value) } : x
                          )
                        )
                      }
                      className="w-full h-9 px-2 rounded-lg border border-subtle-border bg-pure-white tabular-nums font-bold"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">Hệ số điểm</label>
                    <input
                      type="number"
                      min={1}
                      max={5}
                      step={0.1}
                      value={t.earnMultiplier}
                      onChange={(e) =>
                        setTiers((prev) =>
                          prev.map((x, i) =>
                            i === idx ? { ...x, earnMultiplier: Number(e.target.value) } : x
                          )
                        )
                      }
                      className="w-full h-9 px-2 rounded-lg border border-subtle-border bg-pure-white tabular-nums font-bold"
                    />
                  </div>
                </div>
                <div>
                  <label className="block font-semibold mb-1">Quyền lợi (mỗi dòng 1 ý)</label>
                  <textarea
                    rows={3}
                    value={t.perks.join("\n")}
                    onChange={(e) =>
                      setTiers((prev) =>
                        prev.map((x, i) =>
                          i === idx
                            ? {
                                ...x,
                                perks: e.target.value
                                  .split("\n")
                                  .map((p) => p.trim())
                                  .filter(Boolean),
                              }
                            : x
                        )
                      )
                    }
                    className="w-full p-2 rounded-lg border border-subtle-border bg-pure-white"
                  />
                </div>
              </div>
            ))}
          </div>

          {tierResult && (
            <div
              className={`rounded-xl border px-4 py-2.5 text-xs font-bold ${
                tierResult.ok
                  ? "bg-safe-tint border-safe-border text-safe-green"
                  : "bg-allergen-tint border-allergen-border text-allergen-red-text"
              }`}
            >
              {tierResult.text}
            </div>
          )}

          <button
            type="button"
            disabled={savingTiers}
            onClick={saveTiers}
            className="px-6 h-10 rounded-full bg-terracotta text-pure-white text-xs font-bold inline-flex items-center gap-1.5"
          >
            <Check className="w-4 h-4" /> {savingTiers ? "Đang lưu..." : "Lưu Chính sách Hạng Thành viên"}
          </button>
        </section>

        {/* MULTI-TABLE & GROUP NEGOTIATION POLICY */}
        <section className="rounded-2xl bg-pure-white border border-subtle-border p-5 space-y-4">
          <div>
            <h2 className="font-headline text-base font-bold flex items-center gap-2">
              <CalendarClock className="w-5 h-5 text-foodgo-red" /> Giới hạn đặt nhiều bàn &amp; Đàm phán tiệc đoàn
            </h2>
            <p className="text-xs text-muted-text">
              Quy định số bàn tối đa khách được tự đặt online trên App / AI trong cùng khung giờ 120 phút. Vượt ngưỡng này, hệ thống sẽ chặn tự đặt và yêu cầu khách liên hệ cửa hàng để đàm phán sắp xếp ghép bàn.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div className="rounded-xl border border-subtle-border bg-ops-canvas p-4 space-y-2">
              <label className="block font-bold text-warm-espresso">
                Số bàn tối đa tự đặt online (1 – 10 bàn)
              </label>
              <input
                type="number"
                min={1}
                max={10}
                value={resPolicy.maxOnlineTables}
                onChange={(e) =>
                  setResPolicy((prev) => ({
                    ...prev,
                    maxOnlineTables: Math.max(1, Math.min(10, Number(e.target.value) || 1)),
                  }))
                }
                className="w-full h-10 px-3 rounded-lg border border-subtle-border bg-pure-white font-bold tabular-nums"
              />
              <p className="text-[11px] text-muted-text">
                Đặt từ <strong>{resPolicy.maxOnlineTables + 1} bàn trở lên</strong> sẽ yêu cầu khách gọi Hotline hoặc gửi yêu cầu đàm phán.
              </p>
            </div>

            <div className="rounded-xl border border-subtle-border bg-ops-canvas p-4 space-y-2">
              <label className="block font-bold text-warm-espresso">
                Số khách tối đa tự đặt online (4 – 60 khách)
              </label>
              <input
                type="number"
                min={4}
                max={60}
                value={resPolicy.maxOnlineGuests}
                onChange={(e) =>
                  setResPolicy((prev) => ({
                    ...prev,
                    maxOnlineGuests: Math.max(4, Math.min(60, Number(e.target.value) || 4)),
                  }))
                }
                className="w-full h-10 px-3 rounded-lg border border-subtle-border bg-pure-white font-bold tabular-nums"
              />
              <p className="text-[11px] text-muted-text">
                Đoàn trên <strong>{resPolicy.maxOnlineGuests} khách</strong> sẽ chuyển sang quy trình liên hệ cửa hàng đàm phán ghép bàn / phòng VIP.
              </p>
            </div>
          </div>

          <div className="text-xs space-y-1">
            <label className="block font-bold text-warm-espresso">
              Thông báo hiển thị cho khách khi vượt ngưỡng
            </label>
            <textarea
              rows={2}
              value={resPolicy.negotiationNotice}
              onChange={(e) =>
                setResPolicy((prev) => ({ ...prev, negotiationNotice: e.target.value }))
              }
              className="w-full p-3 rounded-xl border border-subtle-border bg-pure-white"
            />
          </div>

          {policyResult && (
            <div
              className={`rounded-xl border px-4 py-2.5 text-xs font-bold ${
                policyResult.ok
                  ? "bg-safe-tint border-safe-border text-safe-green"
                  : "bg-allergen-tint border-allergen-border text-allergen-red-text"
              }`}
            >
              {policyResult.text}
            </div>
          )}

          <button
            type="button"
            disabled={savingPolicy}
            onClick={saveReservationPolicy}
            className="px-6 h-10 rounded-full bg-foodgo-red text-pure-white text-xs font-bold inline-flex items-center gap-1.5"
          >
            <Check className="w-4 h-4" />{" "}
            {savingPolicy ? "Đang lưu..." : "Lưu Quy định Đặt Nhiều Bàn"}
          </button>
        </section>
      </div>
    </AdminShell>
  );
}

"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Plus, Save, Tag, Trash2, ToggleLeft, ToggleRight } from "lucide-react";
import { formatVnd } from "@/lib/vn-text";

interface PromoRow {
  id: number;
  code: string;
  title: string;
  description: string;
  discountType: "PERCENT" | "FIXED";
  discountValue: number;
  minOrderAmount: number;
  maxDiscountAmount: number | null;
  usageLimit: number | null;
  usageCount: number;
  isActive: boolean;
  expiresAt: string | null;
}

const EMPTY_FORM = {
  id: undefined as number | undefined,
  code: "",
  title: "",
  description: "",
  discountType: "PERCENT" as "PERCENT" | "FIXED",
  discountValue: 15,
  minOrderAmount: 100000,
  maxDiscountAmount: 60000 as number | null,
  usageLimit: 100 as number | null,
  isActive: true,
  expiresAt: "",
};

export function DiscountsPanel() {
  const [promos, setPromos] = useState<PromoRow[]>([]);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await fetch("/api/admin/promos");
    if (!res.ok) return;
    const data = await res.json();
    setPromos(data.promos ?? []);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);
    setError(null);
    try {
      const payload = {
        id: form.id,
        code: form.code,
        title: form.title,
        description: form.description,
        discountType: form.discountType,
        discountValue: Number(form.discountValue),
        minOrderAmount: Number(form.minOrderAmount) || 0,
        maxDiscountAmount:
          form.discountType === "PERCENT" && form.maxDiscountAmount
            ? Number(form.maxDiscountAmount)
            : null,
        usageLimit: form.usageLimit ? Number(form.usageLimit) : null,
        isActive: form.isActive,
        expiresAt: form.expiresAt.trim() ? new Date(form.expiresAt).toISOString() : null,
      };
      const res = await fetch("/api/admin/promos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Không thể lưu mã giảm giá.");
        return;
      }
      setFeedback(`Đã lưu mã ${data.promo.code}.`);
      setForm(EMPTY_FORM);
      await load();
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (p: PromoRow) => {
    const res = await fetch(`/api/admin/promos/${p.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive: !p.isActive }),
    });
    if (res.ok) {
      setFeedback(`Đã ${!p.isActive ? "bật" : "tắt"} mã ${p.code}.`);
      await load();
    }
  };

  const removePromo = async (p: PromoRow) => {
    const res = await fetch(`/api/admin/promos/${p.id}`, { method: "DELETE" });
    if (res.ok) {
      setFeedback(`Đã xóa mã ${p.code}.`);
      if (form.id === p.id) setForm(EMPTY_FORM);
      await load();
    }
  };

  return (
    <div className="space-y-4">
      {feedback && (
        <div className="rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] px-4 py-2.5 text-xs font-semibold text-[#065F46]">
          {feedback}
        </div>
      )}
      {error && (
        <div className="rounded-xl bg-[#FEF2F2] border border-[#FECACA] px-4 py-2.5 text-xs font-semibold text-foodgo-red">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        <div className="xl:col-span-7 space-y-3">
          {promos.length === 0 ? (
            <div className="rounded-2xl bg-pure-white border border-[#E8ECF0] p-8 text-center text-xs text-[#64748B]">
              Chưa có mã giảm giá nào.
            </div>
          ) : (
            promos.map((p) => (
              <div
                key={p.id}
                className="rounded-2xl bg-pure-white border border-[#E8ECF0] p-4 flex flex-wrap items-center justify-between gap-3"
              >
                <div className="space-y-1 min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-[#FFF1F2] text-foodgo-red text-xs font-bold">
                      <Tag className="w-3 h-3" /> {p.code}
                    </span>
                    <span className="text-xs font-bold text-[#0F172A]">
                      {p.discountType === "PERCENT"
                        ? `-${p.discountValue}%${p.maxDiscountAmount ? ` (tối đa ${formatVnd(p.maxDiscountAmount)})` : ""}`
                        : `-${formatVnd(p.discountValue)}`}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        p.isActive
                          ? "bg-[#ECFDF5] text-[#059669]"
                          : "bg-[#F1F5F9] text-[#64748B]"
                      }`}
                    >
                      {p.isActive ? "Đang bật" : "Tắt"}
                    </span>
                  </div>
                  <p className="text-xs font-semibold text-[#334155]">{p.title}</p>
                  <p className="text-[11px] text-[#64748B]">
                    Đơn tối thiểu {formatVnd(p.minOrderAmount)} · Đã dùng {p.usageCount}/
                    {p.usageLimit ?? "∞"}
                  </p>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => toggleActive(p)}
                    className="px-2.5 py-1.5 rounded-lg border border-[#E2E8F0] text-xs font-semibold inline-flex items-center gap-1 hover:bg-[#F8FAFC]"
                  >
                    {p.isActive ? (
                      <>
                        <ToggleRight className="w-4 h-4 text-[#059669]" /> Tắt
                      </>
                    ) : (
                      <>
                        <ToggleLeft className="w-4 h-4 text-[#94A3B8]" /> Bật
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setForm({
                        id: p.id,
                        code: p.code,
                        title: p.title,
                        description: p.description,
                        discountType: p.discountType,
                        discountValue: p.discountValue,
                        minOrderAmount: p.minOrderAmount,
                        maxDiscountAmount: p.maxDiscountAmount,
                        usageLimit: p.usageLimit,
                        isActive: p.isActive,
                        expiresAt: p.expiresAt ? p.expiresAt.slice(0, 10) : "",
                      })
                    }
                    className="px-2.5 py-1.5 rounded-lg border border-[#E2E8F0] text-xs font-semibold hover:bg-[#F8FAFC]"
                  >
                    Sửa
                  </button>
                  <button
                    type="button"
                    onClick={() => removePromo(p)}
                    aria-label="Xóa mã"
                    className="p-1.5 rounded-lg text-[#64748B] hover:text-foodgo-red hover:bg-[#FEF2F2]"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        <aside className="xl:col-span-5 rounded-2xl bg-pure-white border border-[#E8ECF0] p-5 sticky top-6">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-bold text-[#0F172A]">
              {form.id ? `Sửa mã ${form.code}` : "Tạo mã giảm giá mới"}
            </h3>
            {form.id && (
              <button
                type="button"
                onClick={() => setForm(EMPTY_FORM)}
                className="text-xs font-semibold text-foodgo-red"
              >
                + Tạo mới
              </button>
            )}
          </div>

          <form onSubmit={handleSave} className="space-y-3 text-xs">
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block font-semibold text-[#475569] mb-1">Mã giảm giá</label>
                <input
                  required
                  value={form.code}
                  onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
                  placeholder="VD: TET20"
                  className="w-full h-9 px-3 rounded-xl border border-[#E2E8F0] uppercase font-bold"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#475569] mb-1">Kiểu giảm</label>
                <select
                  value={form.discountType}
                  onChange={(e) =>
                    setForm({ ...form, discountType: e.target.value as "PERCENT" | "FIXED" })
                  }
                  className="w-full h-9 px-3 rounded-xl border border-[#E2E8F0] bg-pure-white"
                >
                  <option value="PERCENT">Phần trăm (%)</option>
                  <option value="FIXED">Tiền mặt (đ)</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block font-semibold text-[#475569] mb-1">Tên chương trình</label>
              <input
                required
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="VD: Giảm 20% cuối tuần"
                className="w-full h-9 px-3 rounded-xl border border-[#E2E8F0]"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block font-semibold text-[#475569] mb-1">
                  {form.discountType === "PERCENT" ? "Giảm (%)" : "Giảm (VNĐ)"}
                </label>
                <input
                  type="number"
                  required
                  min={1}
                  value={form.discountValue}
                  onChange={(e) => setForm({ ...form, discountValue: Number(e.target.value) })}
                  className="w-full h-9 px-3 rounded-xl border border-[#E2E8F0] font-bold"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#475569] mb-1">Đơn tối thiểu</label>
                <input
                  type="number"
                  min={0}
                  step={5000}
                  value={form.minOrderAmount}
                  onChange={(e) => setForm({ ...form, minOrderAmount: Number(e.target.value) })}
                  className="w-full h-9 px-3 rounded-xl border border-[#E2E8F0]"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              {form.discountType === "PERCENT" && (
                <div>
                  <label className="block font-semibold text-[#475569] mb-1">Giảm tối đa</label>
                  <input
                    type="number"
                    min={0}
                    step={5000}
                    value={form.maxDiscountAmount ?? ""}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        maxDiscountAmount: e.target.value ? Number(e.target.value) : null,
                      })
                    }
                    placeholder="Không giới hạn"
                    className="w-full h-9 px-3 rounded-xl border border-[#E2E8F0]"
                  />
                </div>
              )}
              <div>
                <label className="block font-semibold text-[#475569] mb-1">Hạn dùng</label>
                <input
                  type="date"
                  value={form.expiresAt}
                  onChange={(e) => setForm({ ...form, expiresAt: e.target.value })}
                  className="w-full h-9 px-3 rounded-xl border border-[#E2E8F0]"
                />
              </div>
            </div>

            <label className="flex items-center gap-2 font-semibold text-[#334155] cursor-pointer">
              <input
                type="checkbox"
                checked={form.isActive}
                onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
                className="w-4 h-4 accent-foodgo-red"
              />
              Kích hoạt ngay trên App
            </label>

            <button
              type="submit"
              disabled={saving}
              className="w-full h-10 rounded-xl bg-foodgo-red text-pure-white font-bold inline-flex items-center justify-center gap-1.5 hover:opacity-95 disabled:opacity-50"
            >
              {form.id ? <Save className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
              {saving ? "Đang lưu..." : form.id ? "Lưu thay đổi" : "Tạo mã giảm giá"}
            </button>
          </form>
        </aside>
      </div>
    </div>
  );
}

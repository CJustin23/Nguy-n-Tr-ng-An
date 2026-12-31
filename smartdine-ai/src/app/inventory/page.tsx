"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeftRight,
  Boxes,
  CheckCircle2,
  LogOut,
  Plus,
  RefreshCw,
  ShoppingCart,
} from "lucide-react";
import { formatVnd } from "@/lib/vn-text";
import { useSiteConfig } from "@/lib/site-config-client";

interface SessionUser {
  userId: number;
  email: string;
  role: string;
  fullName: string;
}

interface IngredientDto {
  id: number;
  branchCode: string;
  name: string;
  unit: string;
  stockQty: number;
  minThreshold: number;
  costPerUnit: number;
  expiryDate: string;
}

interface TxDto {
  id: number;
  type: string;
  qtyDelta: number;
  note: string;
  actorName: string;
  createdAt: string;
  ingredient: { name: string; unit: string };
}

interface PurchaseReqDto {
  id: number;
  ingredientName: string;
  requestedQty: number;
  unit: string;
  estimatedCost: number;
  reason: string;
  requestedBy: string;
  status: string;
  reviewedBy: string;
}

export default function InventoryWorkspacePage() {
  const router = useRouter();
  const { config: siteConfig } = useSiteConfig();

  const [user, setUser] = useState<SessionUser | null>(null);
  const [checking, setChecking] = useState(true);
  const [branchCode, setBranchCode] = useState("CS1");
  const [ingredients, setIngredients] = useState<IngredientDto[]>([]);
  const [transactions, setTransactions] = useState<TxDto[]>([]);
  const [purchaseRequests, setPurchaseRequests] = useState<PurchaseReqDto[]>([]);
  const [lowStockCount, setLowStockCount] = useState(0);
  const [expiringSoonCount, setExpiringSoonCount] = useState(0);

  // Quick action states
  const [qtyDrafts, setQtyDrafts] = useState<Record<number, string>>({});
  const [transferTo, setTransferTo] = useState("CS2");
  const [transferIng, setTransferIng] = useState("");
  const [transferQty, setTransferQty] = useState("2");
  const [toast, setToast] = useState<{ ok: boolean; text: string } | null>(null);

  const flash = useCallback((text: string, ok = true) => {
    setToast({ ok, text });
    window.setTimeout(() => setToast(null), 3200);
  }, []);

  useEffect(() => {
    fetch("/api/auth/me")
      .then((r) => r.json())
      .then((d) => {
        if (!d.user || !["WAREHOUSE", "MANAGER", "ADMIN"].includes(d.user.role)) {
          router.replace("/admin/login");
          return;
        }
        setUser(d.user);
      })
      .finally(() => setChecking(false));
  }, [router]);

  const loadAll = useCallback(async () => {
    if (!user) return;
    const res = await fetch(`/api/inventory?branchCode=${encodeURIComponent(branchCode)}`);
    if (!res.ok) return;
    const d = await res.json();
    const list: IngredientDto[] = d.ingredients ?? [];
    setIngredients(list);
    setTransactions(d.transactions ?? []);
    setPurchaseRequests(d.purchaseRequests ?? []);
    setLowStockCount(d.lowStockCount ?? 0);
    setExpiringSoonCount(d.expiringSoonCount ?? 0);
    if (!transferIng && list.length > 0) setTransferIng(list[0].name);
  }, [user, branchCode, transferIng]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const adjustStock = async (ing: IngredientDto, type: "IMPORT" | "WASTE" | "AUDIT") => {
    const qty = Number(qtyDrafts[ing.id] ?? (type === "IMPORT" ? "5" : type === "WASTE" ? "0.5" : String(ing.stockQty)));
    const res = await fetch("/api/inventory", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "ADJUST",
        branchCode,
        ingredientId: ing.id,
        type,
        qty,
      }),
    });
    const d = await res.json();
    if (!res.ok) {
      flash(d.error || "Không thể cập nhật tồn kho.", false);
      return;
    }
    flash(
      type === "IMPORT"
        ? `Đã nhập +${qty} ${ing.unit} ${ing.name}!`
        : type === "WASTE"
          ? `Đã ghi nhận hao hụt -${qty} ${ing.unit} ${ing.name}.`
          : `Đã kiểm kê ${ing.name} thành ${qty} ${ing.unit}.`
    );
    await loadAll();
  };

  const handleTransfer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!transferIng) return;
    const res = await fetch("/api/inventory", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "TRANSFER",
        fromBranchCode: branchCode,
        toBranchCode: transferTo,
        ingredientName: transferIng,
        qty: Number(transferQty) || 1,
      }),
    });
    const d = await res.json();
    if (!res.ok) {
      flash(d.error || "Chuyển kho thất bại.", false);
      return;
    }
    flash(`Đã chuyển ${d.qty} ${d.unit} ${d.ingredientName} từ ${d.fromBranch} sang ${d.toBranch}!`);
    await loadAll();
  };

  const requestPurchase = async (ing: IngredientDto) => {
    const inputQty = Number(qtyDrafts[ing.id]);
    const reqQty = Number.isFinite(inputQty) && inputQty > 0 ? inputQty : Math.max(5, Math.ceil(ing.minThreshold * 3));
    const res = await fetch("/api/inventory/purchase-requests", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        branchCode,
        ingredientName: ing.name,
        requestedQty: reqQty,
        unit: ing.unit,
        estimatedCost: Math.round(reqQty * ing.costPerUnit),
        reason: `Tồn kho còn ${ing.stockQty} ${ing.unit} (ngưỡng ${ing.minThreshold})`,
      }),
    });
    if (res.ok) {
      flash(`Đã gửi đề nghị mua ${reqQty} ${ing.unit} ${ing.name} lên Quản lý chi nhánh!`);
      await loadAll();
    }
  };

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.replace("/admin/login");
  };

  if (checking || !user) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center text-sm font-bold text-[#64748B]">
        Đang mở Quản lý Kho &amp; Định lượng...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F4F6F9] text-[#0F172A] flex flex-col">
      <header className="sticky top-0 z-30 bg-[#0F172A] text-pure-white px-5 py-3 shadow-md">
        <div className="max-w-[1440px] mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-[#D97706] flex items-center justify-center">
              <Boxes className="w-5 h-5" />
            </div>
            <div>
              <h1 className="font-black text-base">Kho Nguyên liệu &amp; Định lượng tự trừ</h1>
              <p className="text-[11px] text-[#94A3B8]">
                {user.fullName} · Nhập hàng, Kiểm kê, Chuyển kho &amp; Tự động trừ khi Bếp nấu
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {user.role === "ADMIN" ? (
              <select
                value={branchCode}
                onChange={(e) => setBranchCode(e.target.value)}
                className="h-9 px-3 rounded-xl bg-[#1E293B] border border-[#334155] text-xs font-extrabold"
              >
                {siteConfig.branches.map((b) => (
                  <option key={b.code} value={b.code}>
                    Kho {b.code} — {b.city}
                  </option>
                ))}
              </select>
            ) : (
              <span className="h-9 px-3 rounded-xl bg-[#1E293B] border border-[#334155] text-xs font-extrabold inline-flex items-center">
                Kho {branchCode}
              </span>
            )}
            <button
              type="button"
              onClick={loadAll}
              className="w-9 h-9 rounded-xl bg-[#1E293B] flex items-center justify-center"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
            {["ADMIN", "MANAGER"].includes(user.role) && (
              <Link href="/admin" className="px-3 h-9 rounded-xl bg-[#1E293B] text-xs font-bold inline-flex items-center">
                Admin
              </Link>
            )}
            <button
              type="button"
              onClick={handleLogout}
              className="w-9 h-9 rounded-xl bg-[#1E293B] hover:bg-foodgo-red flex items-center justify-center"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {toast && (
        <div className="max-w-[1440px] w-full mx-auto px-5 pt-3">
          <div
            className={`rounded-xl px-4 py-2.5 text-xs font-bold flex items-center gap-2 ${
              toast.ok
                ? "bg-[#ECFDF5] border border-[#6EE7B7] text-[#065F46]"
                : "bg-[#FEF2F2] border border-[#FCA5A5] text-foodgo-red"
            }`}
          >
            <CheckCircle2 className="w-4 h-4" /> {toast.text}
          </div>
        </div>
      )}

      <main className="max-w-[1440px] w-full mx-auto p-5 space-y-5">
        {/* KPIs */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="rounded-2xl bg-pure-white border border-[#E2E8F0] p-4">
            <p className="text-xs font-bold text-[#64748B]">Tổng nhóm nguyên liệu ({branchCode})</p>
            <p className="text-2xl font-black mt-1">{ingredients.length}</p>
          </div>
          <div className="rounded-2xl bg-[#FFF1F2] border border-[#FECDD3] p-4">
            <p className="text-xs font-bold text-foodgo-red flex items-center gap-1">
              <AlertTriangle className="w-3.5 h-3.5" /> Sắp hết / Chạm ngưỡng tối thiểu
            </p>
            <p className="text-2xl font-black text-foodgo-red mt-1">{lowStockCount}</p>
          </div>
          <div className="rounded-2xl bg-[#FFFBEB] border border-[#FDE68A] p-4">
            <p className="text-xs font-bold text-[#B45309]">Sắp hết hạn sử dụng (≤ 2 ngày)</p>
            <p className="text-2xl font-black text-[#B45309] mt-1">{expiringSoonCount}</p>
          </div>
        </div>

        {/* Ingredients Table */}
        <section className="rounded-2xl bg-pure-white border border-[#E2E8F0] overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-[#475569] font-extrabold">
              <tr>
                <th className="p-3.5">Nguyên liệu</th>
                <th className="p-3.5">Tồn kho</th>
                <th className="p-3.5">Hạn dùng</th>
                <th className="p-3.5">Số lượng nhập/kiểm kê</th>
                <th className="p-3.5 text-right">Thao tác nhanh</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F5F9]">
              {ingredients.map((ing) => {
                const isOut = ing.stockQty <= 0;
                const isLow = ing.stockQty <= ing.minThreshold;
                return (
                  <tr key={ing.id} className={isOut ? "bg-[#FEF2F2]" : isLow ? "bg-[#FFFBEB]/60" : ""}>
                    <td className="p-3.5">
                      <p className="font-extrabold text-[#0F172A]">{ing.name}</p>
                      <p className="text-[11px] text-[#64748B]">
                        Đơn giá: {formatVnd(ing.costPerUnit)}/{ing.unit} · Ngưỡng: {ing.minThreshold} {ing.unit}
                      </p>
                    </td>
                    <td className="p-3.5 font-black tabular-nums">
                      <span className={isOut ? "text-foodgo-red" : isLow ? "text-[#B45309]" : "text-[#059669]"}>
                        {ing.stockQty} {ing.unit}
                      </span>
                    </td>
                    <td className="p-3.5 font-semibold">{ing.expiryDate || "—"}</td>
                    <td className="p-3.5">
                      <input
                        type="number"
                        step="0.5"
                        min={0}
                        placeholder="VD: 5"
                        value={qtyDrafts[ing.id] ?? ""}
                        onChange={(e) =>
                          setQtyDrafts((prev) => ({ ...prev, [ing.id]: e.target.value }))
                        }
                        className="w-24 h-8 px-2.5 rounded-lg border border-[#CBD5E1] font-bold"
                      />
                    </td>
                    <td className="p-3.5 text-right whitespace-nowrap">
                      <div className="inline-flex gap-1.5">
                        <button
                          type="button"
                          onClick={() => adjustStock(ing, "IMPORT")}
                          className="px-2.5 h-8 rounded-lg bg-[#059669] text-pure-white font-bold inline-flex items-center gap-1"
                        >
                          <Plus className="w-3 h-3" /> Nhập
                        </button>
                        <button
                          type="button"
                          onClick={() => adjustStock(ing, "AUDIT")}
                          className="px-2.5 h-8 rounded-lg bg-[#0F172A] text-pure-white font-bold"
                        >
                          Kiểm kê
                        </button>
                        <button
                          type="button"
                          onClick={() => adjustStock(ing, "WASTE")}
                          className="px-2.5 h-8 rounded-lg border border-[#FECACA] text-foodgo-red font-bold"
                        >
                          Hao hụt
                        </button>
                        <button
                          type="button"
                          onClick={() => requestPurchase(ing)}
                          className="px-2.5 h-8 rounded-lg bg-[#FFFBEB] border border-[#FCD34D] text-[#92400E] font-bold inline-flex items-center gap-1"
                        >
                          <ShoppingCart className="w-3 h-3" /> Đề nghị mua
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </section>

        {/* Transfer & Purchase Requests + Ledger */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 text-xs">
          <form
            onSubmit={handleTransfer}
            className="lg:col-span-4 rounded-2xl bg-pure-white border border-[#E2E8F0] p-4 space-y-3"
          >
            <h2 className="text-sm font-black flex items-center gap-1.5">
              <ArrowLeftRight className="w-4 h-4 text-foodgo-red" /> Chuyển kho giữa chi nhánh
            </h2>
            <div>
              <label className="block font-bold mb-1">Nguyên liệu xuất từ {branchCode}</label>
              <select
                value={transferIng}
                onChange={(e) => setTransferIng(e.target.value)}
                className="w-full h-9 px-2.5 rounded-xl border border-[#CBD5E1] font-semibold"
              >
                {ingredients.map((i) => (
                  <option key={i.id} value={i.name}>
                    {i.name} (còn {i.stockQty} {i.unit})
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block font-bold mb-1">Sang chi nhánh</label>
                <select
                  value={transferTo}
                  onChange={(e) => setTransferTo(e.target.value)}
                  className="w-full h-9 px-2.5 rounded-xl border border-[#CBD5E1] font-bold"
                >
                  {siteConfig.branches
                    .filter((b) => b.code !== branchCode)
                    .map((b) => (
                      <option key={b.code} value={b.code}>
                        {b.code} — {b.city}
                      </option>
                    ))}
                </select>
              </div>
              <div>
                <label className="block font-bold mb-1">Số lượng</label>
                <input
                  type="number"
                  step="0.5"
                  min={0.5}
                  value={transferQty}
                  onChange={(e) => setTransferQty(e.target.value)}
                  className="w-full h-9 px-2.5 rounded-xl border border-[#CBD5E1] font-bold"
                />
              </div>
            </div>
            <button type="submit" className="w-full h-10 rounded-xl bg-[#0F172A] text-pure-white font-extrabold">
              Xác nhận chuyển kho
            </button>
          </form>

          <section className="lg:col-span-4 rounded-2xl bg-pure-white border border-[#E2E8F0] p-4 space-y-2.5">
            <h2 className="text-sm font-black">Đề nghị mua hàng ({purchaseRequests.length})</h2>
            {purchaseRequests.length === 0 ? (
              <p className="text-[#64748B] py-4 text-center">Chưa có đề nghị mua hàng.</p>
            ) : (
              purchaseRequests.map((pr) => (
                <div key={pr.id} className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-2.5 space-y-1">
                  <div className="flex justify-between font-bold">
                    <span>{pr.ingredientName} ({pr.requestedQty} {pr.unit})</span>
                    <span
                      className={
                        pr.status === "APPROVED"
                          ? "text-[#059669]"
                          : pr.status === "REJECTED"
                            ? "text-foodgo-red"
                            : "text-[#D97706]"
                      }
                    >
                      {pr.status === "APPROVED" ? "Đã duyệt" : pr.status === "REJECTED" ? "Từ chối" : "Chờ QL duyệt"}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#64748B]">
                    Dự chi: {formatVnd(pr.estimatedCost)} · {pr.reason}
                  </p>
                </div>
              ))
            )}
          </section>

          <section className="lg:col-span-4 rounded-2xl bg-pure-white border border-[#E2E8F0] p-4 space-y-2">
            <h2 className="text-sm font-black">Nhật ký Xuất / Nhập / Tự trừ định lượng</h2>
            <div className="space-y-1.5 max-h-[260px] overflow-y-auto">
              {transactions.map((tx) => (
                <div key={tx.id} className="rounded-lg bg-[#F8FAFC] p-2 flex justify-between gap-2">
                  <div>
                    <p className="font-bold">
                      {tx.ingredient.name} ({tx.type})
                    </p>
                    <p className="text-[10px] text-[#64748B]">{tx.note}</p>
                  </div>
                  <span
                    className={`font-black tabular-nums shrink-0 ${
                      tx.qtyDelta >= 0 ? "text-[#059669]" : "text-foodgo-red"
                    }`}
                  >
                    {tx.qtyDelta >= 0 ? `+${tx.qtyDelta}` : tx.qtyDelta} {tx.ingredient.unit}
                  </span>
                </div>
              ))}
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}

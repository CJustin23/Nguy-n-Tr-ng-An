"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  ChefHat,
  Clock,
  Flame,
  LogOut,
  PackageX,
  RefreshCw,
  Search,
  ShieldAlert,
} from "lucide-react";
import { estimateOrderPrepMinutes } from "@/lib/dish-prep-time";
import { normalizeVietnamese } from "@/lib/vn-text";
import { useSiteConfig } from "@/lib/site-config-client";

interface SessionUser {
  userId: number;
  email: string;
  role: string;
  fullName: string;
}

interface KdsOrderItem {
  id: number;
  itemNameSnapshot: string;
  quantity: number;
  itemNote: string;
  itemStatus?: string;
  menuItem?: {
    category?: { slug: string; name: string } | null;
  } | null;
}

interface KdsOrder {
  id: number;
  branchCode: string;
  orderCode: string;
  status: string;
  confirmedByStaff?: boolean;
  allergenNote: string;
  note: string;
  cookingStartedAt?: string | null;
  createdAt: string;
  table?: { tableCode: string } | null;
  items: KdsOrderItem[];
}

interface StockDish {
  id: number;
  name: string;
  categoryName: string;
  categorySlug: string;
  isAvailable: boolean;
}

type StationKey = "ALL" | "HOT" | "GRILL" | "COLD" | "BAR";

const STATIONS: { key: StationKey; label: string; slugs: string[] }[] = [
  { key: "ALL", label: "Tất cả khu", slugs: [] },
  { key: "HOT", label: "🔥 Bếp nóng", slugs: ["pho-bun", "com-mi"] },
  { key: "GRILL", label: "🍲 Lẩu & Nướng", slugs: ["lau-nuong"] },
  { key: "COLD", label: "🥗 Khai vị / Nguội", slugs: ["khai-vi"] },
  { key: "BAR", label: "🧋 Quầy Bar & Tráng miệng", slugs: ["do-uong", "trang-mieng"] },
];

function getCourseOrder(slug?: string | null): { rank: number; label: string } {
  if (slug === "khai-vi") return { rank: 1, label: "1. Khai vị" };
  if (slug === "pho-bun" || slug === "com-mi" || slug === "lau-nuong") {
    return { rank: 2, label: "2. Món chính" };
  }
  if (slug === "do-uong" || slug === "trang-mieng") {
    return { rank: 3, label: "3. Bar / Tráng miệng" };
  }
  return { rank: 2, label: "2. Món chính" };
}

function minutesSince(iso?: string | null, nowMs = Date.now()): number {
  if (!iso) return 0;
  const ts = Date.parse(iso);
  if (Number.isNaN(ts)) return 0;
  return Math.max(0, Math.floor((nowMs - ts) / 60000));
}

export default function KitchenKdsAppPage() {
  const router = useRouter();
  const { config: siteConfig } = useSiteConfig();

  const [user, setUser] = useState<SessionUser | null>(null);
  const [checking, setChecking] = useState(true);
  const [branchCode, setBranchCode] = useState("CS1");
  const [view, setView] = useState<"KDS" | "STOCK">("KDS");
  const [station, setStation] = useState<StationKey>("ALL");

  const [orders, setOrders] = useState<KdsOrder[]>([]);
  const [dishes, setDishes] = useState<StockDish[]>([]);
  const [stockSearch, setStockSearch] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  const [busyOrderId, setBusyOrderId] = useState<number | null>(null);
  const [toast, setToast] = useState<{ ok: boolean; text: string } | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const flash = useCallback((text: string, ok = true) => {
    setToast({ ok, text });
    window.setTimeout(() => setToast(null), 3000);
  }, []);

  useEffect(() => {
    fetch("/api/auth/me")
      .then((r) => r.json())
      .then((d) => {
        if (!d.user || !["CHEF", "MANAGER", "ADMIN"].includes(d.user.role)) {
          if (d.user?.role === "STAFF") {
            router.replace("/staff");
          } else {
            router.replace("/admin/login");
          }
          return;
        }
        setUser(d.user);
      })
      .finally(() => setChecking(false));
  }, [router]);

  const loadAll = useCallback(async () => {
    if (!user) return;
    setRefreshing(true);
    try {
      const qs = `?branchCode=${encodeURIComponent(branchCode)}`;
      const [oRes, mRes] = await Promise.all([
        fetch(`/api/orders${qs}`),
        fetch("/api/admin/menu"),
      ]);
      if (oRes.ok) setOrders((await oRes.json()).orders ?? []);
      if (mRes.ok) {
        const raw = (await mRes.json()).items ?? [];
        setDishes(
          raw.map(
            (m: {
              id: number;
              name: string;
              isAvailable: boolean;
              category?: { name: string; slug: string };
              categoryName?: string;
              categorySlug?: string;
            }) => ({
              id: m.id,
              name: m.name,
              isAvailable: m.isAvailable,
              categoryName: m.categoryName ?? m.category?.name ?? "Khác",
              categorySlug: m.categorySlug ?? m.category?.slug ?? "khac",
            })
          )
        );
      }
    } finally {
      setRefreshing(false);
    }
  }, [user, branchCode]);

  useEffect(() => {
    loadAll();
    const timer = window.setInterval(loadAll, 5000);
    return () => window.clearInterval(timer);
  }, [loadAll]);

  useEffect(() => {
    const t = window.setInterval(() => setNowMs(Date.now()), 15000);
    return () => window.clearInterval(t);
  }, []);

  const activeStationSlugs = useMemo(
    () => STATIONS.find((s) => s.key === station)?.slugs ?? [],
    [station]
  );

  const filterTicketItems = useCallback(
    (items: KdsOrderItem[], allowedStatuses: string[]) => {
      const filtered = items.filter((it) => {
        const st = it.itemStatus ?? "QUEUED";
        if (!allowedStatuses.includes(st)) return false;
        if (station === "ALL") return true;
        const slug = it.menuItem?.category?.slug ?? "";
        return activeStationSlugs.includes(slug);
      });
      return [...filtered].sort(
        (a, b) =>
          getCourseOrder(a.menuItem?.category?.slug).rank -
          getCourseOrder(b.menuItem?.category?.slug).rank
      );
    },
    [station, activeStationSlugs]
  );

  // Step 4 Gate: Kitchen NEVER sees WAIT_CONFIRM items until Staff confirms them -> QUEUED!
  const pendingOrders = useMemo(() => {
    return orders
      .filter((o) => !["COMPLETED", "CANCELLED"].includes(o.status) && o.confirmedByStaff !== false)
      .filter((o) => filterTicketItems(o.items, ["QUEUED"]).length > 0)
      .sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt));
  }, [orders, filterTicketItems]);

  const cookingOrders = useMemo(() => {
    return orders
      .filter((o) => !["COMPLETED", "CANCELLED"].includes(o.status))
      .filter((o) => filterTicketItems(o.items, ["COOKING"]).length > 0)
      .sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt));
  }, [orders, filterTicketItems]);

  const advanceSingleDish = async (item: KdsOrderItem, nextStatus: "COOKING" | "READY") => {
    setBusyOrderId(item.id);
    try {
      const res = await fetch(`/api/orders/items/${item.id}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ itemStatus: nextStatus }),
      });
      const data = await res.json();
      if (!res.ok) {
        flash(data.error || "Không thể cập nhật trạng thái món.", false);
        return;
      }
      const alerts: string[] = data.inventoryResult?.lowStockAlerts ?? [];
      const disabled: string[] = data.inventoryResult?.autoDisabledDishes ?? [];
      if (nextStatus === "COOKING") {
        const extra =
          disabled.length > 0
            ? ` · Đã tự khóa do hết NL: ${disabled.join(", ")}`
            : alerts.length > 0
              ? ` · Cảnh báo kho: ${alerts[0]}`
              : " (đã tự trừ tồn kho định lượng)";
        flash(`Bắt đầu nấu ${item.quantity}× ${item.itemNameSnapshot}${extra}`);
      } else {
        flash(`Đã XONG ${item.quantity}× ${item.itemNameSnapshot} — đã báo Phục vụ ra bưng!`);
      }
      await loadAll();
    } finally {
      setBusyOrderId(null);
    }
  };

  const outOfStockCount = useMemo(
    () => dishes.filter((d) => !d.isAvailable).length,
    [dishes]
  );

  const advanceOrder = async (order: KdsOrder, nextStatus: "PREPARING" | "SERVED") => {
    setBusyOrderId(order.id);
    try {
      const res = await fetch(`/api/admin/orders/${order.id}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      const data = await res.json();
      if (!res.ok) {
        flash(data.error || "Không thể cập nhật trạng thái phiếu bếp.", false);
        return;
      }
      flash(
        nextStatus === "PREPARING"
          ? `Đã nhận nấu ${order.table ? `Bàn ${order.table.tableCode}` : order.orderCode} — bắt đầu đếm giờ!`
          : `Đã báo XONG ${order.table ? `Bàn ${order.table.tableCode}` : order.orderCode} — đã gọi Phục vụ ra bưng!`
      );
      await loadAll();
    } finally {
      setBusyOrderId(null);
    }
  };

  const toggleDishStock = async (dish: StockDish) => {
    const res = await fetch(`/api/admin/menu/${dish.id}/availability`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isAvailable: !dish.isAvailable }),
    });
    if (res.ok) {
      flash(
        !dish.isAvailable
          ? `Mở bán lại "${dish.name}".`
          : `Đã báo HẾT "${dish.name}" — tự ẩn trên máy khách & Phục vụ!`
      );
      await loadAll();
    }
  };

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.replace("/admin/login");
  };

  if (checking || !user) {
    return (
      <div className="min-h-screen bg-[#0F172A] flex items-center justify-center text-sm font-bold text-[#94A3B8]">
        Đang mở Màn hình Bếp SmartDine KDS...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F1F5F9] text-[#0F172A] flex flex-col">
      {/* High-Contrast Dark KDS Top Bar */}
      <header className="sticky top-0 z-30 bg-[#0F172A] text-pure-white px-4 py-3 shadow-lg">
        <div className="max-w-[1440px] mx-auto flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-foodgo-red flex items-center justify-center shrink-0">
              <ChefHat className="w-5 h-5" />
            </div>
            <div className="leading-tight">
              <h1 className="font-black text-base">Bếp &amp; Quầy Bar KDS</h1>
              <p className="text-[11px] text-[#94A3B8]">
                {user.fullName} · Chờ nhận: <strong className="text-[#FCA5A5]">{pendingOrders.length}</strong> · Đang nấu: <strong className="text-[#FDE047]">{cookingOrders.length}</strong>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Switch KDS vs Out-of-Stock */}
            <div className="inline-flex rounded-xl bg-[#1E293B] p-1">
              <button
                type="button"
                onClick={() => setView("KDS")}
                className={`px-3.5 h-8 rounded-lg text-xs font-extrabold ${
                  view === "KDS" ? "bg-foodgo-red text-pure-white" : "text-[#CBD5E1]"
                }`}
              >
                Phiếu bếp ({pendingOrders.length + cookingOrders.length})
              </button>
              <button
                type="button"
                onClick={() => setView("STOCK")}
                className={`px-3.5 h-8 rounded-lg text-xs font-extrabold inline-flex items-center gap-1.5 ${
                  view === "STOCK" ? "bg-[#F59E0B] text-[#0F172A]" : "text-[#CBD5E1]"
                }`}
              >
                <PackageX className="w-3.5 h-3.5" />
                <span>Báo hết ({outOfStockCount})</span>
              </button>
            </div>

            {user.role === "ADMIN" ? (
              <select
                value={branchCode}
                onChange={(e) => setBranchCode(e.target.value)}
                aria-label="Chọn chi nhánh bếp"
                className="h-9 px-2.5 rounded-xl bg-[#1E293B] border border-[#334155] text-pure-white text-xs font-extrabold"
              >
                {siteConfig.branches.map((b) => (
                  <option key={b.code} value={b.code}>
                    {b.code} — {b.city}
                  </option>
                ))}
              </select>
            ) : (
              <span className="h-9 px-3 rounded-xl bg-[#1E293B] border border-[#334155] text-pure-white text-xs font-extrabold inline-flex items-center">
                {branchCode}
              </span>
            )}

            <button
              type="button"
              onClick={loadAll}
              aria-label="Làm mới phiếu bếp"
              className="w-9 h-9 rounded-xl bg-[#1E293B] hover:bg-[#334155] flex items-center justify-center"
            >
              <RefreshCw className={`w-4 h-4 ${refreshing ? "animate-spin" : ""}`} />
            </button>

            <Link
              href="/admin/kitchen-alerts"
              className="px-3 h-9 rounded-xl bg-[#1E293B] hover:bg-[#334155] text-xs font-bold inline-flex items-center gap-1 text-[#FDE047]"
            >
              <AlertTriangle className="w-3.5 h-3.5" /> Báo NL hỏng
            </Link>

            {user.role === "ADMIN" && (
              <Link
                href="/admin"
                className="px-3 h-9 rounded-xl bg-[#1E293B] hover:bg-[#334155] text-xs font-bold inline-flex items-center"
              >
                Admin
              </Link>
            )}

            <button
              type="button"
              onClick={handleLogout}
              aria-label="Đăng xuất"
              className="w-9 h-9 rounded-xl bg-[#1E293B] hover:bg-foodgo-red flex items-center justify-center"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Live Toast */}
      {toast && (
        <div className="max-w-[1440px] w-full mx-auto px-4 pt-3">
          <div
            className={`rounded-xl px-4 py-2.5 text-sm font-extrabold flex items-center gap-2 ${
              toast.ok
                ? "bg-[#ECFDF5] border border-[#6EE7B7] text-[#065F46]"
                : "bg-[#FEF2F2] border border-[#FCA5A5] text-foodgo-red"
            }`}
          >
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{toast.text}</span>
          </div>
        </div>
      )}

      {view === "KDS" ? (
        <main className="flex-1 max-w-[1440px] w-full mx-auto p-4 space-y-4">
          {/* Station Filter Strip */}
          <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
            {STATIONS.map((st) => (
              <button
                key={st.key}
                type="button"
                onClick={() => setStation(st.key)}
                className={`px-4 h-10 rounded-full text-xs sm:text-sm font-extrabold whitespace-nowrap transition-colors ${
                  station === st.key
                    ? "bg-[#0F172A] text-pure-white shadow-sm"
                    : "bg-pure-white border border-[#CBD5E1] text-[#334155] hover:border-[#0F172A]"
                }`}
              >
                {st.label}
              </button>
            ))}
          </div>

          {/* 2-Column FIFO KDS Board */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
            {/* LEFT COLUMN: CHỜ NHẬN (PENDING) */}
            <section className="space-y-3">
              <div className="flex items-center justify-between px-1">
                <h2 className="text-base font-black text-foodgo-red flex items-center gap-2">
                  <Flame className="w-5 h-5" /> CHỜ BẾP NHẬN ({pendingOrders.length})
                </h2>
                <span className="text-xs font-bold text-[#64748B]">Vào trước nấu trước (FIFO)</span>
              </div>

              {pendingOrders.length === 0 ? (
                <div className="rounded-2xl bg-pure-white border-2 border-dashed border-[#CBD5E1] p-10 text-center text-sm font-bold text-[#64748B]">
                  Không có phiếu mới chờ nhận ở khu này.
                </div>
              ) : (
                pendingOrders.map((ord) => {
                  const items = filterTicketItems(ord.items, ["QUEUED"]);
                  const waitMin = minutesSince(ord.createdAt, nowMs);
                  const urgent = waitMin >= 10;
                  return (
                    <article
                      key={ord.id}
                      className={`rounded-2xl bg-pure-white border-2 p-4 space-y-3 shadow-sm ${
                        urgent ? "border-foodgo-red" : "border-[#FDA4AF]"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="px-3 py-1 rounded-xl bg-foodgo-red text-pure-white text-base font-black">
                            {ord.table ? `Bàn ${ord.table.tableCode}` : "MANG VỀ"}
                          </span>
                          <span className="text-xs font-bold text-[#64748B]">{ord.orderCode}</span>
                        </div>
                        <span
                          className={`px-2.5 py-1 rounded-full text-xs font-black inline-flex items-center gap-1 tabular-nums ${
                            urgent
                              ? "bg-foodgo-red text-pure-white"
                              : "bg-[#FFF1F2] text-foodgo-red"
                          }`}
                        >
                          <Clock className="w-3.5 h-3.5" /> Chờ {waitMin}p
                        </span>
                      </div>

                      {ord.allergenNote && (
                        <div className="rounded-xl bg-[#FEF2F2] border-2 border-foodgo-red px-3 py-2 text-xs sm:text-sm font-black text-foodgo-red flex items-center gap-2">
                          <ShieldAlert className="w-5 h-5 shrink-0" />
                          <span>DỊ ỨNG / LƯU Ý: {ord.allergenNote}</span>
                        </div>
                      )}

                      <ul className="divide-y divide-[#E2E8F0]">
                        {items.map((it) => {
                          const course = getCourseOrder(it.menuItem?.category?.slug);
                          return (
                            <li key={it.id} className="py-2 flex items-center justify-between gap-3">
                              <div className="space-y-0.5 min-w-0">
                                <p className="text-base sm:text-lg font-black text-[#0F172A] leading-snug">
                                  <span className="inline-block min-w-[32px] text-foodgo-red">
                                    {it.quantity}×
                                  </span>{" "}
                                  {it.itemNameSnapshot}
                                </p>
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className="px-2 py-0.5 rounded-md bg-[#F1F5F9] text-[10px] font-bold text-[#475569]">
                                    {course.label}
                                  </span>
                                  {it.itemNote && (
                                    <span className="text-xs font-extrabold text-[#B45309] bg-[#FFFBEB] px-2 py-0.5 rounded-lg">
                                      Ghi chú: {it.itemNote}
                                    </span>
                                  )}
                                </div>
                              </div>
                              <button
                                type="button"
                                disabled={busyOrderId === it.id}
                                onClick={() => advanceSingleDish(it, "COOKING")}
                                className="shrink-0 px-3.5 h-10 rounded-xl bg-foodgo-red hover:bg-[#DC1B2B] text-pure-white text-xs font-black"
                              >
                                🔥 Bắt đầu
                              </button>
                            </li>
                          );
                        })}
                      </ul>

                      <button
                        type="button"
                        disabled={busyOrderId === ord.id}
                        onClick={() => advanceOrder(ord, "PREPARING")}
                        className="w-full h-12 rounded-2xl bg-[#0F172A] hover:bg-black text-pure-white text-sm font-black inline-flex items-center justify-center gap-2 active:scale-[0.98] disabled:opacity-50"
                      >
                        <Flame className="w-4 h-4 text-foodgo-pink" />
                        <span>
                          {busyOrderId === ord.id ? "Đang cập nhật..." : "BẮT ĐẦU NẤU CẢ PHIẾU"}
                        </span>
                      </button>
                    </article>
                  );
                })
              )}
            </section>

            {/* RIGHT COLUMN: ĐANG NẤU (PREPARING) */}
            <section className="space-y-3">
              <div className="flex items-center justify-between px-1">
                <h2 className="text-base font-black text-[#B45309] flex items-center gap-2">
                  <Clock className="w-5 h-5" /> ĐANG CHẾ BIẾN ({cookingOrders.length})
                </h2>
                <span className="text-xs font-bold text-[#64748B]">Bấm XONG để báo Phục vụ ra bưng</span>
              </div>

              {cookingOrders.length === 0 ? (
                <div className="rounded-2xl bg-pure-white border-2 border-dashed border-[#CBD5E1] p-10 text-center text-sm font-bold text-[#64748B]">
                  Chưa có phiếu nào đang nấu ở khu này.
                </div>
              ) : (
                cookingOrders.map((ord) => {
                  const items = filterTicketItems(ord.items, ["COOKING"]);
                  const cookMin = minutesSince(ord.cookingStartedAt ?? ord.createdAt, nowMs);
                  const estMin = estimateOrderPrepMinutes(ord.items);
                  const overdue = cookMin >= estMin;

                  return (
                    <article
                      key={ord.id}
                      className={`rounded-2xl bg-pure-white border-2 p-4 space-y-3 shadow-sm ${
                        overdue ? "border-[#EF4444]" : "border-[#FCD34D]"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="px-3 py-1 rounded-xl bg-[#D97706] text-pure-white text-base font-black">
                            {ord.table ? `Bàn ${ord.table.tableCode}` : "MANG VỀ"}
                          </span>
                          <span className="text-xs font-bold text-[#64748B]">{ord.orderCode}</span>
                        </div>
                        <span
                          className={`px-2.5 py-1 rounded-full text-xs font-black inline-flex items-center gap-1 tabular-nums ${
                            overdue
                              ? "bg-[#FEF2F2] text-foodgo-red"
                              : "bg-[#FFFBEB] text-[#B45309]"
                          }`}
                        >
                          <Clock className="w-3.5 h-3.5" /> Nấu {cookMin}p / ~{estMin}p
                        </span>
                      </div>

                      {ord.allergenNote && (
                        <div className="rounded-xl bg-[#FEF2F2] border-2 border-foodgo-red px-3 py-2 text-xs sm:text-sm font-black text-foodgo-red flex items-center gap-2">
                          <ShieldAlert className="w-5 h-5 shrink-0" />
                          <span>DỊ ỨNG / LƯU Ý: {ord.allergenNote}</span>
                        </div>
                      )}

                      <ul className="divide-y divide-[#E2E8F0]">
                        {items.map((it) => {
                          const course = getCourseOrder(it.menuItem?.category?.slug);
                          return (
                            <li key={it.id} className="py-2 flex items-center justify-between gap-3">
                              <div className="space-y-0.5 min-w-0">
                                <p className="text-base sm:text-lg font-black text-[#0F172A] leading-snug">
                                  <span className="inline-block min-w-[32px] text-[#D97706]">
                                    {it.quantity}×
                                  </span>{" "}
                                  {it.itemNameSnapshot}
                                </p>
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className="px-2 py-0.5 rounded-md bg-[#F1F5F9] text-[10px] font-bold text-[#475569]">
                                    {course.label}
                                  </span>
                                  {it.itemNote && (
                                    <span className="text-xs font-extrabold text-[#B45309] bg-[#FFFBEB] px-2 py-0.5 rounded-lg">
                                      Ghi chú: {it.itemNote}
                                    </span>
                                  )}
                                </div>
                              </div>
                              <button
                                type="button"
                                disabled={busyOrderId === it.id}
                                onClick={() => advanceSingleDish(it, "READY")}
                                className="shrink-0 px-3.5 h-10 rounded-xl bg-[#059669] hover:bg-[#047857] text-pure-white text-xs font-black"
                              >
                                ✅ Xong món
                              </button>
                            </li>
                          );
                        })}
                      </ul>

                      <button
                        type="button"
                        disabled={busyOrderId === ord.id}
                        onClick={() => advanceOrder(ord, "SERVED")}
                        className="w-full h-12 rounded-2xl bg-[#059669] hover:bg-[#047857] text-pure-white text-sm font-black inline-flex items-center justify-center gap-2 active:scale-[0.98] disabled:opacity-50"
                      >
                        <Check className="w-4 h-4" />
                        <span>
                          {busyOrderId === ord.id
                            ? "Đang báo phục vụ..."
                            : "XONG TOÀN BỘ PHIẾU — GỌI PHỤC VỤ"}
                        </span>
                      </button>
                    </article>
                  );
                })
              )}
            </section>
          </div>
        </main>
      ) : (
        /* 1-TAP KITCHEN OUT-OF-STOCK TOGGLE BOARD */
        <main className="flex-1 max-w-[1200px] w-full mx-auto p-4 space-y-4">
          <div className="relative">
            <Search className="w-5 h-5 text-[#94A3B8] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              value={stockSearch}
              onChange={(e) => setStockSearch(e.target.value)}
              placeholder="Tìm nhanh tên món để gạt Tạm hết / Có lại..."
              className="w-full h-12 pl-11 pr-4 rounded-2xl bg-pure-white border border-[#CBD5E1] text-sm font-bold"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {dishes
              .filter(
                (d) =>
                  !stockSearch.trim() ||
                  normalizeVietnamese(d.name).includes(normalizeVietnamese(stockSearch))
              )
              .map((d) => (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => toggleDishStock(d)}
                  className={`rounded-2xl border-2 p-4 text-left flex items-center justify-between gap-3 transition-transform active:scale-95 ${
                    d.isAvailable
                      ? "bg-pure-white border-[#CBD5E1]"
                      : "bg-[#FEF2F2] border-foodgo-red"
                  }`}
                >
                  <div className="min-w-0">
                    <p className="text-sm font-black text-[#0F172A] truncate">{d.name}</p>
                    <p className="text-xs font-semibold text-[#64748B]">{d.categoryName}</p>
                  </div>
                  <span
                    className={`shrink-0 px-3 py-1.5 rounded-xl text-xs font-black ${
                      d.isAvailable
                        ? "bg-[#ECFDF5] text-[#059669]"
                        : "bg-foodgo-red text-pure-white"
                    }`}
                  >
                    {d.isAvailable ? "CÒN MÓN" : "TẠM HẾT"}
                  </span>
                </button>
              ))}
          </div>
        </main>
      )}
    </div>
  );
}

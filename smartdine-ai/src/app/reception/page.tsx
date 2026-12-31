"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CalendarDays,
  CheckCircle2,
  Clock,
  ConciergeBell,
  LogOut,
  Phone,
  Plus,
  RefreshCw,
  Users,
} from "lucide-react";
import { formatVnd } from "@/lib/vn-text";
import { useSiteConfig } from "@/lib/site-config-client";

interface SessionUser {
  userId: number;
  email: string;
  role: string;
  fullName: string;
}

interface TableDto {
  id: number;
  branchCode: string;
  tableCode: string;
  capacity: number;
  area: string;
  status: string;
  label: string;
  reservations: { id: number; customerName: string; startTime: string }[];
  orders: { id: number; totalAmount: number }[];
}

interface ReservationDto {
  id: number;
  bookingCode: string;
  customerName: string;
  customerPhone: string;
  guestCount: number;
  depositAmount?: number;
  startTime: string;
  status: string;
  note: string;
  table: { id: number; tableCode: string; area: string };
}

interface WaitlistDto {
  id: number;
  customerName: string;
  customerPhone: string;
  guestCount: number;
  areaPreference: string;
  note: string;
  status: string;
  assignedTable: string;
  createdAt: string;
}

export default function ReceptionTabletPage() {
  const router = useRouter();
  const { config: siteConfig } = useSiteConfig();

  const [user, setUser] = useState<SessionUser | null>(null);
  const [checking, setChecking] = useState(true);
  const [branchCode, setBranchCode] = useState("CS1");
  const [tables, setTables] = useState<TableDto[]>([]);
  const [reservations, setReservations] = useState<ReservationDto[]>([]);
  const [waitlist, setWaitlist] = useState<WaitlistDto[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [toast, setToast] = useState<{ ok: boolean; text: string } | null>(null);

  // New waitlist form
  const [wlName, setWlName] = useState("");
  const [wlPhone, setWlPhone] = useState("");
  const [wlGuests, setWlGuests] = useState(4);
  const [wlArea, setWlArea] = useState<"ALL" | "INDOOR" | "OUTDOOR" | "VIP">("ALL");
  const [wlNote, setWlNote] = useState("");
  const [depositDrafts, setDepositDrafts] = useState<Record<number, string>>({});

  const flash = useCallback((text: string, ok = true) => {
    setToast({ ok, text });
    window.setTimeout(() => setToast(null), 3200);
  }, []);

  useEffect(() => {
    fetch("/api/auth/me")
      .then((r) => r.json())
      .then((d) => {
        if (!d.user || !["RECEPTION", "STAFF", "MANAGER", "ADMIN"].includes(d.user.role)) {
          router.replace("/admin/login");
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
      const [tRes, rRes, wRes] = await Promise.all([
        fetch(`/api/admin/tables${qs}`),
        fetch(`/api/reservations${qs}`),
        fetch(`/api/reception/waitlist${qs}`),
      ]);
      if (tRes.ok) setTables((await tRes.json()).tables ?? []);
      if (rRes.ok) setReservations((await rRes.json()).reservations ?? []);
      if (wRes.ok) setWaitlist((await wRes.json()).entries ?? []);
    } finally {
      setRefreshing(false);
    }
  }, [user, branchCode]);

  useEffect(() => {
    loadAll();
    const t = window.setInterval(loadAll, 8000);
    return () => window.clearInterval(t);
  }, [loadAll]);

  const updateRes = async (id: number, status: string, depositAmount?: number) => {
    const res = await fetch(`/api/admin/reservations/${id}/status`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        status,
        ...(depositAmount !== undefined ? { depositAmount } : {}),
      }),
    });
    if (res.ok) {
      flash(
        status === "CHECKED_IN"
          ? "Đã xếp khách vào bàn & mở bàn!"
          : status === "NO_SHOW"
            ? "Đã đánh dấu Khách không đến & trả bàn trống."
            : "Đã cập nhật trạng thái đặt bàn."
      );
      await loadAll();
    }
  };

  const toggleTable = async (tb: TableDto) => {
    const next = tb.status === "AVAILABLE" ? "OCCUPIED" : "AVAILABLE";
    const res = await fetch(`/api/admin/tables/${tb.id}/status`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: next }),
    });
    if (res.ok) {
      flash(next === "OCCUPIED" ? `Đã mở bàn ${tb.tableCode} đón khách!` : `Đã trả bàn ${tb.tableCode} về Trống.`);
      await loadAll();
    }
  };

  const addWaitlist = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!wlName.trim() || !wlPhone.trim()) return;
    const res = await fetch("/api/reception/waitlist", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        branchCode,
        customerName: wlName,
        customerPhone: wlPhone,
        guestCount: wlGuests,
        areaPreference: wlArea,
        note: wlNote,
      }),
    });
    if (res.ok) {
      setWlName("");
      setWlPhone("");
      setWlNote("");
      flash("Đã thêm khách vào Hàng chờ!");
      await loadAll();
    } else {
      flash("Thông tin khách chờ chưa hợp lệ (kiểm tra SĐT).", false);
    }
  };

  const seatWaitlist = async (entryId: number, tableId: number) => {
    const res = await fetch(`/api/reception/waitlist/${entryId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: "SEATED", tableId }),
    });
    if (res.ok) {
      flash("Đã xếp khách hàng chờ vào bàn & mở bàn!");
      await loadAll();
    }
  };

  const cancelWaitlist = async (entryId: number) => {
    const res = await fetch(`/api/reception/waitlist/${entryId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: "CANCELLED" }),
    });
    if (res.ok) {
      flash("Đã hủy lượt hàng chờ.");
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
        Đang mở Bàn làm việc Lễ tân...
      </div>
    );
  }

  const nowMs = Date.now();
  const reservedTableIds = new Set(
    reservations
      .filter((r) => {
        if (!["PENDING", "CONFIRMED"].includes(r.status)) return false;
        const diffHours = (new Date(r.startTime).getTime() - nowMs) / (1000 * 60 * 60);
        return diffHours >= -1 && diffHours <= 3;
      })
      .map((r) => r.table.id)
  );
  const freeTables = tables.filter((t) => t.status === "AVAILABLE" && !reservedTableIds.has(t.id));
  const activeReservations = reservations.filter((r) =>
    ["PENDING", "CONFIRMED", "CHECKED_IN"].includes(r.status)
  );
  const waitingEntries = waitlist.filter((w) => w.status === "WAITING");

  return (
    <div className="min-h-screen bg-[#F4F6F9] text-[#0F172A] flex flex-col">
      <header className="sticky top-0 z-30 bg-[#0F172A] text-pure-white px-5 py-3 shadow-md">
        <div className="max-w-[1440px] mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-foodgo-red flex items-center justify-center">
              <ConciergeBell className="w-5 h-5" />
            </div>
            <div>
              <h1 className="font-black text-base">Quầy Lễ tân — Đón khách &amp; Hàng chờ</h1>
              <p className="text-[11px] text-[#94A3B8]">
                {user.fullName} · Bàn trống: <strong className="text-[#34D399]">{freeTables.length}/{tables.length}</strong> · Hàng chờ: <strong className="text-[#FDE047]">{waitingEntries.length}</strong>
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
                    {b.code} — {b.city}
                  </option>
                ))}
              </select>
            ) : (
              <span className="h-9 px-3 rounded-xl bg-[#1E293B] border border-[#334155] text-xs font-extrabold inline-flex items-center">
                {branchCode}
              </span>
            )}
            <button
              type="button"
              onClick={loadAll}
              className="w-9 h-9 rounded-xl bg-[#1E293B] flex items-center justify-center"
            >
              <RefreshCw className={`w-4 h-4 ${refreshing ? "animate-spin" : ""}`} />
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

      <main className="max-w-[1440px] w-full mx-auto p-5 grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* LEFT: SƠ ĐỒ BÀN + LỊCH ĐẶT BÀN */}
        <div className="lg:col-span-8 space-y-5">
          {/* Floor Overview */}
          <section className="rounded-2xl bg-pure-white border border-[#E2E8F0] p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-black">Sơ đồ bàn trực tiếp ({branchCode}) — Chạm mở bàn nhanh</h2>
              <span className="text-[11px] text-[#64748B]">Xanh: Trống · Đỏ: Đang dùng · Tím: Chờ dọn</span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-2.5">
              {tables.map((tb) => {
                const cls =
                  tb.status === "CLEANING"
                    ? "bg-[#F5F3FF] border-[#C4B5FD] text-[#5B21B6]"
                    : tb.status === "OCCUPIED"
                      ? "bg-[#FFF1F2] border-[#FDA4AF] text-foodgo-red"
                      : tb.reservations.length > 0
                        ? "bg-[#FFFBEB] border-[#FCD34D] text-[#92400E]"
                        : "bg-[#ECFDF5] border-[#6EE7B7] text-[#065F46]";
                return (
                  <button
                    key={tb.id}
                    type="button"
                    onClick={() => toggleTable(tb)}
                    className={`rounded-xl border-2 p-2.5 text-left transition-transform active:scale-95 ${cls}`}
                  >
                    <p className="text-sm font-black">{tb.tableCode}</p>
                    <p className="text-[10px] font-bold">{tb.capacity} ghế · {tb.area === "INDOOR" ? "Trong nhà" : tb.area === "OUTDOOR" ? "Sân vườn" : tb.area}</p>
                    <p className="text-[10px] font-extrabold mt-1">
                      {tb.status === "CLEANING"
                        ? "Chờ dọn"
                        : tb.status === "OCCUPIED"
                          ? "Đang dùng"
                          : tb.reservations.length > 0
                            ? "Đã giữ chỗ"
                            : "Trống"}
                    </p>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Reservations List */}
          <section className="rounded-2xl bg-pure-white border border-[#E2E8F0] p-4 space-y-3">
            <h2 className="text-sm font-black flex items-center gap-2">
              <CalendarDays className="w-4 h-4 text-foodgo-red" /> Lịch đặt bàn &amp; Tiền cọc ({activeReservations.length})
            </h2>
            {activeReservations.length === 0 ? (
              <p className="text-xs text-[#64748B] py-6 text-center">Chưa có lịch đặt bàn hoạt động.</p>
            ) : (
              <div className="space-y-2.5">
                {activeReservations.map((r) => (
                  <div
                    key={r.id}
                    className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-black text-sm">{r.table.tableCode}</span>
                        <span className="px-2 py-0.5 rounded-full bg-pure-white border font-bold">
                          {r.guestCount} khách
                        </span>
                        <span className="text-[#475569] font-semibold inline-flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5" />
                          {new Date(r.startTime).toLocaleDateString("vi-VN")}{" "}
                          {new Date(r.startTime).toLocaleTimeString("vi-VN", {
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </span>
                        {(r.depositAmount ?? 0) > 0 && (
                          <span className="px-2 py-0.5 rounded-full bg-[#ECFDF5] text-[#059669] font-extrabold">
                            Đã cọc {formatVnd(r.depositAmount ?? 0)}
                          </span>
                        )}
                      </div>
                      <p className="font-bold text-[#0F172A]">
                        {r.customerName} ·{" "}
                        <a href={`tel:${r.customerPhone}`} className="text-foodgo-red inline-flex items-center gap-1">
                          <Phone className="w-3 h-3" /> {r.customerPhone}
                        </a>
                      </p>
                      {r.note && <p className="text-[11px] text-[#64748B]">{r.note}</p>}
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <input
                        type="number"
                        min={0}
                        step={50000}
                        placeholder="Tiền cọc (đ)"
                        value={depositDrafts[r.id] ?? String(r.depositAmount || "")}
                        onChange={(e) =>
                          setDepositDrafts((prev) => ({ ...prev, [r.id]: e.target.value }))
                        }
                        className="w-28 h-8 px-2 rounded-lg border border-[#CBD5E1] bg-pure-white text-xs font-bold tabular-nums"
                      />
                      {r.status === "PENDING" && (
                        <button
                          type="button"
                          onClick={() =>
                            updateRes(r.id, "CONFIRMED", Number(depositDrafts[r.id] || r.depositAmount || 0))
                          }
                          className="px-3 h-8 rounded-lg bg-[#0F172A] text-pure-white font-bold"
                        >
                          Xác nhận
                        </button>
                      )}
                      {r.status !== "CHECKED_IN" && (
                        <>
                          <button
                            type="button"
                            onClick={() =>
                              updateRes(r.id, "CHECKED_IN", Number(depositDrafts[r.id] || r.depositAmount || 0))
                            }
                            className="px-3 h-8 rounded-lg bg-[#059669] text-pure-white font-extrabold"
                          >
                            Xếp bàn
                          </button>
                          <button
                            type="button"
                            onClick={() => updateRes(r.id, "NO_SHOW")}
                            className="px-2.5 h-8 rounded-lg bg-[#FEF2F2] text-foodgo-red font-bold"
                          >
                            Không đến
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* RIGHT: HÀNG CHỜ (WAITLIST) */}
        <aside className="lg:col-span-4 space-y-4">
          <section className="rounded-2xl bg-pure-white border border-[#E2E8F0] p-4 space-y-3 text-xs">
            <h2 className="text-sm font-black flex items-center gap-2">
              <Users className="w-4 h-4 text-[#D97706]" /> Thêm khách vào Hàng chờ (khi hết bàn)
            </h2>
            <form onSubmit={addWaitlist} className="space-y-2.5">
              <input
                required
                value={wlName}
                onChange={(e) => setWlName(e.target.value)}
                placeholder="Tên khách hàng *"
                className="w-full h-9 px-3 rounded-xl border border-[#CBD5E1]"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  required
                  value={wlPhone}
                  onChange={(e) => setWlPhone(e.target.value)}
                  placeholder="Số điện thoại *"
                  className="h-9 px-3 rounded-xl border border-[#CBD5E1]"
                />
                <input
                  type="number"
                  min={1}
                  max={30}
                  value={wlGuests}
                  onChange={(e) => setWlGuests(Math.max(1, Number(e.target.value) || 1))}
                  className="h-9 px-3 rounded-xl border border-[#CBD5E1] font-bold"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={wlArea}
                  onChange={(e) => setWlArea(e.target.value as typeof wlArea)}
                  className="h-9 px-2.5 rounded-xl border border-[#CBD5E1] font-semibold"
                >
                  <option value="ALL">Khu bất kỳ</option>
                  <option value="INDOOR">Trong nhà</option>
                  <option value="OUTDOOR">Sân vườn</option>
                  <option value="VIP">Phòng VIP</option>
                </select>
                <input
                  value={wlNote}
                  onChange={(e) => setWlNote(e.target.value)}
                  placeholder="Ghi chú (ghế trẻ em...)"
                  className="h-9 px-3 rounded-xl border border-[#CBD5E1]"
                />
              </div>
              <button
                type="submit"
                className="w-full h-10 rounded-xl bg-foodgo-red text-pure-white font-extrabold inline-flex items-center justify-center gap-1.5"
              >
                <Plus className="w-4 h-4" /> Thêm vào Hàng chờ
              </button>
            </form>
          </section>

          <section className="rounded-2xl bg-pure-white border border-[#E2E8F0] p-4 space-y-2.5 text-xs">
            <h3 className="text-sm font-black">Đang chờ xếp bàn ({waitingEntries.length})</h3>
            {waitingEntries.length === 0 ? (
              <p className="text-[#64748B] py-4 text-center">Hiện không có khách đứng chờ.</p>
            ) : (
              waitingEntries.map((w, idx) => (
                <div key={w.id} className="rounded-xl border border-[#FDE68A] bg-[#FFFBEB] p-3 space-y-2">
                  <div className="flex justify-between items-center">
                    <span className="font-black text-[#0F172A]">
                      #{idx + 1} · {w.customerName} ({w.guestCount} khách)
                    </span>
                    <button
                      type="button"
                      onClick={() => cancelWaitlist(w.id)}
                      className="text-[#64748B] hover:text-foodgo-red font-bold"
                    >
                      Hủy
                    </button>
                  </div>
                  <p className="text-[#92400E] font-semibold">
                    {w.customerPhone} · Khu: {w.areaPreference === "INDOOR" ? "Trong nhà" : w.areaPreference === "OUTDOOR" ? "Sân vườn" : w.areaPreference === "ALL" ? "Tất cả" : w.areaPreference} {w.note ? `· ${w.note}` : ""}
                  </p>
                  {freeTables.length > 0 ? (
                    <div className="flex flex-wrap gap-1 pt-1">
                      {freeTables.slice(0, 5).map((ft) => (
                        <button
                          key={ft.id}
                          type="button"
                          onClick={() => seatWaitlist(w.id, ft.id)}
                          className="px-2.5 py-1 rounded-lg bg-[#059669] text-pure-white font-bold text-[11px]"
                        >
                          Xếp {ft.tableCode} ({ft.capacity}g)
                        </button>
                      ))}
                    </div>
                  ) : (
                    <p className="text-[11px] font-bold text-foodgo-red">Chưa có bàn trống phù hợp.</p>
                  )}
                </div>
              ))
            )}
          </section>
        </aside>
      </main>
    </div>
  );
}

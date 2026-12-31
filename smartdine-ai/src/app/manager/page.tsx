"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  BarChart3,
  CalendarClock,
  Check,
  CheckCircle2,
  ClipboardCheck,
  LogOut,
  Plus,
  RefreshCw,
  ShieldCheck,
  X,
} from "lucide-react";
import { formatVnd } from "@/lib/vn-text";
import { useSiteConfig } from "@/lib/site-config-client";

interface SessionUser {
  userId: number;
  email: string;
  role: string;
  fullName: string;
}

interface ManagerOverviewDto {
  branchCode: string;
  stats: {
    totalOrders: number;
    totalRevenue: number;
    confirmedRevenue: number;
    occupiedTables: number;
    totalTables: number;
    topDishes: { name: string; quantity: number }[];
    branchStats: {
      branchCode: string;
      orderCount: number;
      totalRevenue: number;
      confirmedRevenue: number;
    }[];
  };
  pendingCancelItems: {
    id: number;
    itemNameSnapshot: string;
    quantity: number;
    unitPriceSnapshot: number;
    cancelReason: string;
    cancelRequestedBy: string;
    order: { orderCode: string; branchCode: string; table?: { tableCode: string } | null };
  }[];
  pendingPurchases: {
    id: number;
    branchCode: string;
    ingredientName: string;
    requestedQty: number;
    unit: string;
    estimatedCost: number;
    reason: string;
    requestedBy: string;
  }[];
  schedules: {
    id: number;
    branchCode: string;
    staffName: string;
    staffRole: string;
    shiftDate: string;
    shiftSlot: string;
    status: string;
    note: string;
  }[];
}

export default function BranchManagerPage() {
  const router = useRouter();
  const { config: siteConfig } = useSiteConfig();

  const [user, setUser] = useState<SessionUser | null>(null);
  const [checking, setChecking] = useState(true);
  const [branchCode, setBranchCode] = useState("CS1");
  const [data, setData] = useState<ManagerOverviewDto | null>(null);
  const [toast, setToast] = useState<{ ok: boolean; text: string } | null>(null);

  // New shift schedule form
  const [staffName, setStaffName] = useState("");
  const [staffRole, setStaffRole] = useState("Phục vụ");
  const [shiftDate, setShiftDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [shiftSlot, setShiftSlot] = useState<"MORNING" | "AFTERNOON" | "EVENING">("MORNING");

  const flash = useCallback((text: string, ok = true) => {
    setToast({ ok, text });
    window.setTimeout(() => setToast(null), 3200);
  }, []);

  useEffect(() => {
    fetch("/api/auth/me")
      .then((r) => r.json())
      .then((d) => {
        if (!d.user || !["MANAGER", "ADMIN"].includes(d.user.role)) {
          router.replace("/admin/login");
          return;
        }
        setUser(d.user);
      })
      .finally(() => setChecking(false));
  }, [router]);

  const loadAll = useCallback(async () => {
    if (!user) return;
    const res = await fetch(`/api/manager/overview?branchCode=${encodeURIComponent(branchCode)}`);
    if (res.ok) setData(await res.json());
  }, [user, branchCode]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const reviewCancel = async (itemId: number, decision: "APPROVED" | "REJECTED") => {
    const res = await fetch(`/api/manager/cancel-approvals/${itemId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ decision }),
    });
    if (res.ok) {
      flash(
        decision === "APPROVED"
          ? "Đã duyệt hủy món đã nấu, trừ tiền cho khách và tự ghi hao hụt kho!"
          : "Đã từ chối yêu cầu hủy món."
      );
      await loadAll();
    }
  };

  const reviewPurchase = async (id: number, status: "APPROVED" | "REJECTED") => {
    const res = await fetch("/api/inventory/purchase-requests", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status }),
    });
    if (res.ok) {
      flash(status === "APPROVED" ? "Đã duyệt đề nghị mua hàng!" : "Đã từ chối đề nghị mua hàng.");
      await loadAll();
    }
  };

  const createSchedule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!staffName.trim()) return;
    const res = await fetch("/api/manager/schedules", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        branchCode: branchCode === "ALL" ? "CS1" : branchCode,
        staffName,
        staffRole,
        shiftDate,
        shiftSlot,
      }),
    });
    if (res.ok) {
      setStaffName("");
      flash("Đã xếp ca làm việc thành công!");
      await loadAll();
    }
  };

  const updateAttendance = async (id: number, status: "CHECKED_IN" | "COMPLETED" | "ABSENT") => {
    const res = await fetch("/api/manager/schedules", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status }),
    });
    if (res.ok) {
      flash("Đã cập nhật chấm công ca làm việc.");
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
        Đang mở Bảng Quản lý Chi nhánh...
      </div>
    );
  }

  const slotVi: Record<string, string> = {
    MORNING: "Ca Sáng (09:00–14:00)",
    AFTERNOON: "Ca Chiều (14:00–18:00)",
    EVENING: "Ca Tối (18:00–22:00)",
  };

  return (
    <div className="min-h-screen bg-[#F4F6F9] text-[#0F172A] flex flex-col">
      <header className="sticky top-0 z-30 bg-[#0F172A] text-pure-white px-5 py-3 shadow-md">
        <div className="max-w-[1440px] mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-[#7C3AED] flex items-center justify-center">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h1 className="font-black text-base">Quản lý Chi nhánh — Duyệt, Xếp ca &amp; Doanh thu</h1>
              <p className="text-[11px] text-[#94A3B8]">{user.fullName}</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            {user.role === "ADMIN" ? (
              <select
                value={branchCode}
                onChange={(e) => setBranchCode(e.target.value)}
                className="h-9 px-3 rounded-xl bg-[#1E293B] border border-[#334155] font-extrabold"
              >
                <option value="ALL">Toàn chuỗi (So sánh)</option>
                {siteConfig.branches.map((b) => (
                  <option key={b.code} value={b.code}>
                    {b.code} — {b.city}
                  </option>
                ))}
              </select>
            ) : (
              <span className="h-9 px-3 rounded-xl bg-[#1E293B] border border-[#334155] font-extrabold inline-flex items-center">
                {branchCode}
              </span>
            )}
            <Link href="/staff" className="px-2.5 h-9 rounded-xl bg-[#1E293B] font-bold inline-flex items-center">
              Phục vụ
            </Link>
            <Link href="/kitchen" className="px-2.5 h-9 rounded-xl bg-[#1E293B] font-bold inline-flex items-center">
              Bếp
            </Link>
            <Link href="/cashier" className="px-2.5 h-9 rounded-xl bg-[#1E293B] font-bold inline-flex items-center">
              Thu ngân
            </Link>
            <Link href="/inventory" className="px-2.5 h-9 rounded-xl bg-[#1E293B] font-bold inline-flex items-center">
              Kho
            </Link>
            {user.role === "ADMIN" && (
              <Link href="/admin" className="px-2.5 h-9 rounded-xl bg-foodgo-red font-extrabold inline-flex items-center">
                Admin chuỗi
              </Link>
            )}
            <button type="button" onClick={loadAll} className="w-9 h-9 rounded-xl bg-[#1E293B] flex items-center justify-center">
              <RefreshCw className="w-4 h-4" />
            </button>
            <button type="button" onClick={handleLogout} className="w-9 h-9 rounded-xl bg-[#1E293B] hover:bg-foodgo-red flex items-center justify-center">
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {toast && (
        <div className="max-w-[1440px] w-full mx-auto px-5 pt-3">
          <div className="rounded-xl px-4 py-2.5 text-xs font-bold bg-[#ECFDF5] border border-[#6EE7B7] text-[#065F46] flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4" /> {toast.text}
          </div>
        </div>
      )}

      {data && (
        <main className="max-w-[1440px] w-full mx-auto p-5 space-y-5">
          {/* KPIs + Chain Comparison */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="rounded-2xl bg-pure-white border border-[#E2E8F0] p-4">
              <p className="text-xs font-bold text-[#64748B]">Doanh thu xác nhận ({branchCode})</p>
              <p className="text-xl font-black text-foodgo-red tabular-nums mt-1">
                {formatVnd(data.stats.confirmedRevenue)}
              </p>
            </div>
            <div className="rounded-2xl bg-pure-white border border-[#E2E8F0] p-4">
              <p className="text-xs font-bold text-[#64748B]">Tổng đơn hàng</p>
              <p className="text-xl font-black tabular-nums mt-1">{data.stats.totalOrders}</p>
            </div>
            <div className="rounded-2xl bg-pure-white border border-[#E2E8F0] p-4">
              <p className="text-xs font-bold text-[#64748B]">Công suất bàn đang dùng</p>
              <p className="text-xl font-black tabular-nums mt-1">
                {data.stats.occupiedTables} / {data.stats.totalTables}
              </p>
            </div>
            <div className="rounded-2xl bg-[#FFF1F2] border border-[#FECDD3] p-4">
              <p className="text-xs font-bold text-foodgo-red">Chờ duyệt (Hủy món + Mua kho)</p>
              <p className="text-xl font-black text-foodgo-red tabular-nums mt-1">
                {data.pendingCancelItems.length + data.pendingPurchases.length}
              </p>
            </div>
          </div>

          {/* Chain Branch Comparison */}
          <section className="rounded-2xl bg-pure-white border border-[#E2E8F0] p-4 space-y-3 text-xs">
            <h2 className="text-sm font-black flex items-center gap-1.5">
              <BarChart3 className="w-4 h-4 text-[#7C3AED]" /> So sánh Doanh thu giữa các chi nhánh
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
              {data.stats.branchStats.map((bs) => (
                <div key={bs.branchCode} className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-3">
                  <p className="font-black text-sm text-[#0F172A]">{bs.branchCode}</p>
                  <p className="text-foodgo-red font-black text-base tabular-nums">
                    {formatVnd(bs.confirmedRevenue)}
                  </p>
                  <p className="text-[11px] text-[#64748B]">{bs.orderCount} đơn hợp lệ</p>
                </div>
              ))}
            </div>
          </section>

          {/* Approval Queues */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 text-xs">
            <section className="rounded-2xl bg-pure-white border border-[#E2E8F0] p-4 space-y-2.5">
              <h2 className="text-sm font-black flex items-center gap-1.5 text-foodgo-red">
                <ClipboardCheck className="w-4 h-4" /> Duyệt hủy món ĐÃ NẤU ({data.pendingCancelItems.length})
              </h2>
              {data.pendingCancelItems.length === 0 ? (
                <p className="text-[#64748B] py-4 text-center">Không có yêu cầu hủy món đã nấu chờ duyệt.</p>
              ) : (
                data.pendingCancelItems.map((it) => (
                  <div key={it.id} className="rounded-xl border border-[#FECACA] bg-[#FFF5F6] p-3 flex items-center justify-between gap-2">
                    <div>
                      <p className="font-black">
                        {it.order.branchCode} · Bàn {it.order.table?.tableCode ?? "Mang về"} · {it.quantity}× {it.itemNameSnapshot}
                      </p>
                      <p className="text-[11px] text-[#64748B]">
                        Lý do: {it.cancelReason} (NV: {it.cancelRequestedBy})
                      </p>
                    </div>
                    <div className="flex gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => reviewCancel(it.id, "APPROVED")}
                        className="px-3 h-8 rounded-lg bg-[#059669] text-pure-white font-bold inline-flex items-center gap-1"
                      >
                        <Check className="w-3.5 h-3.5" /> Duyệt + Hao hụt
                      </button>
                      <button
                        type="button"
                        onClick={() => reviewCancel(it.id, "REJECTED")}
                        className="px-2.5 h-8 rounded-lg border border-[#CBD5E1] bg-pure-white font-bold"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </section>

            <section className="rounded-2xl bg-pure-white border border-[#E2E8F0] p-4 space-y-2.5">
              <h2 className="text-sm font-black flex items-center gap-1.5 text-[#B45309]">
                <ClipboardCheck className="w-4 h-4" /> Duyệt Đề nghị mua hàng từ Kho ({data.pendingPurchases.length})
              </h2>
              {data.pendingPurchases.length === 0 ? (
                <p className="text-[#64748B] py-4 text-center">Không có đề nghị mua hàng chờ duyệt.</p>
              ) : (
                data.pendingPurchases.map((pr) => (
                  <div key={pr.id} className="rounded-xl border border-[#FDE68A] bg-[#FFFBEB] p-3 flex items-center justify-between gap-2">
                    <div>
                      <p className="font-black">
                        {pr.branchCode} · {pr.ingredientName} ({pr.requestedQty} {pr.unit})
                      </p>
                      <p className="text-[11px] text-[#92400E]">
                        Dự chi: {formatVnd(pr.estimatedCost)} · {pr.reason}
                      </p>
                    </div>
                    <div className="flex gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => reviewPurchase(pr.id, "APPROVED")}
                        className="px-3 h-8 rounded-lg bg-[#059669] text-pure-white font-bold"
                      >
                        Duyệt mua
                      </button>
                      <button
                        type="button"
                        onClick={() => reviewPurchase(pr.id, "REJECTED")}
                        className="px-2.5 h-8 rounded-lg border border-[#CBD5E1] bg-pure-white font-bold"
                      >
                        Từ chối
                      </button>
                    </div>
                  </div>
                ))
              )}
            </section>
          </div>

          {/* Shift Scheduling & Attendance */}
          <section className="rounded-2xl bg-pure-white border border-[#E2E8F0] p-5 space-y-4 text-xs">
            <h2 className="text-sm font-black flex items-center gap-1.5">
              <CalendarClock className="w-4 h-4 text-[#0F172A]" /> Xếp ca &amp; Chấm công nhân viên
            </h2>
            <form onSubmit={createSchedule} className="grid grid-cols-1 sm:grid-cols-5 gap-2">
              <input
                required
                value={staffName}
                onChange={(e) => setStaffName(e.target.value)}
                placeholder="Tên nhân viên..."
                className="h-9 px-3 rounded-xl border border-[#CBD5E1]"
              />
              <select
                value={staffRole}
                onChange={(e) => setStaffRole(e.target.value)}
                className="h-9 px-2.5 rounded-xl border border-[#CBD5E1] font-semibold"
              >
                <option value="Phục vụ">Phục vụ</option>
                <option value="Lễ tân">Lễ tân</option>
                <option value="Đầu bếp / Bar">Đầu bếp / Bar</option>
                <option value="Thu ngân">Thu ngân</option>
                <option value="Thủ kho">Thủ kho</option>
              </select>
              <input
                type="date"
                value={shiftDate}
                onChange={(e) => setShiftDate(e.target.value)}
                className="h-9 px-2.5 rounded-xl border border-[#CBD5E1]"
              />
              <select
                value={shiftSlot}
                onChange={(e) => setShiftSlot(e.target.value as typeof shiftSlot)}
                className="h-9 px-2.5 rounded-xl border border-[#CBD5E1] font-semibold"
              >
                <option value="MORNING">Ca Sáng</option>
                <option value="AFTERNOON">Ca Chiều</option>
                <option value="EVENING">Ca Tối</option>
              </select>
              <button
                type="submit"
                className="h-9 rounded-xl bg-[#0F172A] text-pure-white font-extrabold inline-flex items-center justify-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" /> Xếp ca
              </button>
            </form>

            <div className="space-y-1.5">
              {data.schedules.map((sc) => (
                <div key={sc.id} className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-2.5 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="font-black">{sc.staffName}</span>{" "}
                    <span className="text-[#64748B]">
                      ({sc.staffRole} · {sc.branchCode}) — {sc.shiftDate} · {slotVi[sc.shiftSlot] ?? sc.shiftSlot}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="px-2 py-0.5 rounded-full bg-pure-white border font-bold text-[10px]">
                      {sc.status}
                    </span>
                    {sc.status === "SCHEDULED" && (
                      <button
                        type="button"
                        onClick={() => updateAttendance(sc.id, "CHECKED_IN")}
                        className="px-2.5 h-7 rounded-lg bg-[#059669] text-pure-white font-bold"
                      >
                        Chấm vào ca
                      </button>
                    )}
                    {sc.status === "CHECKED_IN" && (
                      <button
                        type="button"
                        onClick={() => updateAttendance(sc.id, "COMPLETED")}
                        className="px-2.5 h-7 rounded-lg bg-[#0F172A] text-pure-white font-bold"
                      >
                        Tan ca
                      </button>
                    )}
                    {sc.status === "SCHEDULED" && (
                      <button
                        type="button"
                        onClick={() => updateAttendance(sc.id, "ABSENT")}
                        className="px-2.5 h-7 rounded-lg border border-[#FECACA] text-foodgo-red font-bold"
                      >
                        Vắng
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </section>
        </main>
      )}
    </div>
  );
}

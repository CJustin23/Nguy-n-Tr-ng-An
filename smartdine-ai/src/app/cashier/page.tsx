"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  CreditCard,
  Lock,
  LogOut,
  Printer,
  QrCode,
  RefreshCw,
  RotateCcw,
  Unlock,
  Wallet,
} from "lucide-react";
import { formatVnd } from "@/lib/vn-text";
import { useSiteConfig } from "@/lib/site-config-client";

interface SessionUser {
  userId: number;
  email: string;
  role: string;
  fullName: string;
}

interface ShiftDto {
  id: number;
  branchCode: string;
  cashierName: string;
  openingCash: number;
  expectedCash: number;
  actualCash: number | null;
  variance: number;
  totalCashSales: number;
  totalCardSales: number;
  totalQrSales: number;
  totalRefunds: number;
  orderCount: number;
  status: string;
  closeNote: string;
  openedAt: string;
  closedAt: string | null;
}

interface BillOrderDto {
  id: number;
  orderCode: string;
  status: string;
  billStatus: string;
  totalAmount: number;
  paymentMethod: string;
  paymentRefNote: string;
  table?: { tableCode: string } | null;
  reservation?: { bookingCode: string; customerName: string; depositAmount: number } | null;
  paidAmount?: number;
  items: {
    id: number;
    itemNameSnapshot: string;
    unitPriceSnapshot: number;
    quantity: number;
    itemStatus: string;
  }[];
}

export default function CashierPosPage() {
  const router = useRouter();
  const { config: siteConfig } = useSiteConfig();

  const [user, setUser] = useState<SessionUser | null>(null);
  const [checking, setChecking] = useState(true);
  const [branchCode, setBranchCode] = useState("CS1");
  const [openShift, setOpenShift] = useState<ShiftDto | null>(null);
  const [recentShifts, setRecentShifts] = useState<ShiftDto[]>([]);
  const [openBills, setOpenBills] = useState<BillOrderDto[]>([]);
  const [paidToday, setPaidToday] = useState<BillOrderDto[]>([]);
  const [selectedOrderId, setSelectedOrderId] = useState<number | null>(null);

  // Shift form states
  const [openingCash, setOpeningCash] = useState("2000000");
  const [showCloseModal, setShowCloseModal] = useState(false);
  const [actualCash, setActualCash] = useState("");
  const [closeNote, setCloseNote] = useState("");

  // Checkout calculation states
  const [vatPct, setVatPct] = useState(8);
  const [feePct, setFeePct] = useState(0);
  const [manualDiscount, setManualDiscount] = useState(0);
  const [depositDeducted, setDepositDeducted] = useState(0);
  const [payMethod, setPayMethod] = useState<"CASH" | "CARD" | "QR">("CASH");
  const [payosData, setPayosData] = useState<{
    orderId: number;
    orderCode: number;
    checkoutUrl: string;
    qrCode: string;
  } | null>(null);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<{ ok: boolean; text: string } | null>(null);

  const flash = useCallback((text: string, ok = true) => {
    setToast({ ok, text });
    window.setTimeout(() => setToast(null), 3500);
  }, []);

  useEffect(() => {
    fetch("/api/auth/me")
      .then((r) => r.json())
      .then((d) => {
        if (!d.user || !["CASHIER", "MANAGER", "ADMIN"].includes(d.user.role)) {
          router.replace("/admin/login");
          return;
        }
        setUser(d.user);
      })
      .finally(() => setChecking(false));
  }, [router]);

  const loadAll = useCallback(async () => {
    if (!user) return;
    const res = await fetch(`/api/cashier/shifts?branchCode=${encodeURIComponent(branchCode)}`);
    if (!res.ok) return;
    const d = await res.json();
    setOpenShift(d.openShift ?? null);
    setRecentShifts(d.recentShifts ?? []);
    const bills: BillOrderDto[] = d.openBills ?? [];
    setOpenBills(bills);
    setPaidToday(d.paidToday ?? []);
    setSelectedOrderId((prev) =>
      bills.some((b) => b.id === prev) ? prev : bills[0]?.id ?? null
    );
  }, [user, branchCode]);

  useEffect(() => {
    loadAll();
    const t = window.setInterval(loadAll, 8000);
    return () => window.clearInterval(t);
  }, [loadAll]);

  const selectedBill = openBills.find((b) => b.id === selectedOrderId) ?? null;

  useEffect(() => {
    if (selectedBill) {
      setDepositDeducted(selectedBill.reservation?.depositAmount ?? 0);
      setManualDiscount(0);
    }
  }, [selectedBill]);

  const activeSubtotal = selectedBill
    ? selectedBill.items
        .filter((i) => i.itemStatus !== "CANCELLED")
        .reduce((s, i) => s + i.unitPriceSnapshot * i.quantity, 0)
    : 0;
  const vatAmount = Math.round((activeSubtotal * vatPct) / 100);
  const serviceFee = Math.round((activeSubtotal * feePct) / 100);
  const finalPayable = Math.max(0, activeSubtotal + vatAmount + serviceFee - manualDiscount - depositDeducted);
  const amountDue =
    selectedBill?.billStatus === "PAID"
      ? Math.max(0, finalPayable - (selectedBill.paidAmount ?? 0))
      : finalPayable;

  const handleOpenShift = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await fetch("/api/cashier/shifts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "OPEN",
          branchCode,
          openingCash: Number(openingCash) || 0,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        flash(data.error || "Không thể mở ca.", false);
        return;
      }
      flash(`Đã mở ca Thu ngân chi nhánh ${branchCode} với quỹ đầu ca ${formatVnd(Number(openingCash) || 0)}!`);
      await loadAll();
    } finally {
      setBusy(false);
    }
  };



  const handleCloseShift = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!openShift) return;
    setBusy(true);
    try {
      const res = await fetch("/api/cashier/shifts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "CLOSE",
          shiftId: openShift.id,
          actualCash: Number(actualCash) || 0,
          closeNote,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        flash(data.error || "Không thể đóng ca.", false);
        return;
      }
      const diff = data.shift?.variance ?? 0;
      flash(
        `Đã đóng ca! Chênh lệch két tiền mặt: ${diff === 0 ? "Khớp 0đ" : `${diff > 0 ? "+" : ""}${formatVnd(diff)}`}`
      );
      setShowCloseModal(false);
      setActualCash("");
      setCloseNote("");
      await loadAll();
    } finally {
      setBusy(false);
    }
  };



  const handleCreatePayos = async () => {
    if (!selectedBill || amountDue <= 0) return;
    setBusy(true);
    try {
      const res = await fetch("/api/payos/create-link", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderId: selectedBill.id,
          vatPercent: vatPct,
          serviceFeePercent: feePct,
          discountAmount: manualDiscount,
          depositDeducted,
          orderCodeLabel: selectedBill.orderCode,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        flash(data.error || "Không thể tạo mã thanh toán payOS.", false);
        return;
      }
      setPayosData({
        orderId: selectedBill.id,
        orderCode: data.orderCode,
        checkoutUrl: data.checkoutUrl,
        qrCode: data.qrCode,
      });
      flash("Đã tạo mã QR payOS! Khách quét mã hoặc mở link thanh toán.");
    } finally {
      setBusy(false);
    }
  };

  const handleCheckPayos = async () => {
    if (!payosData) return;
    setBusy(true);
    try {
      const res = await fetch(
        `/api/payos/status?orderCode=${payosData.orderCode}&orderId=${payosData.orderId}`
      );
      const data = await res.json();
      if (!res.ok) {
        flash(data.error || "Không thể kiểm tra trạng thái payOS.", false);
        return;
      }
      if (data.settled) {
        flash(`payOS đã xác nhận thanh toán thành công! Đã đóng hóa đơn.`);
        setPayosData(null);
        await loadAll();
      } else {
        flash(`Trạng thái payOS: ${data.status} (chưa thanh toán).`, false);
      }
    } finally {
      setBusy(false);
    }
  };

  const handleSettle = async (paymentConfirmed: boolean) => {
    if (!selectedBill) return;
    setBusy(true);
    try {
      const res = await fetch("/api/cashier/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "PAY",
          orderId: selectedBill.id,
          paymentMethod: payMethod,
          vatPercent: vatPct,
          serviceFeePercent: feePct,
          manualDiscount,
          depositDeducted,
          paymentConfirmed,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        flash(data.error || "Thanh toán thất bại.", false);
        return;
      }
      flash(
        data.settled
          ? `Đã thanh toán ${formatVnd(finalPayable)} (${payMethod}) & chuyển bàn sang Chờ dọn!`
          : "Đã giữ hóa đơn ở trạng thái CHỜ THANH TOÁN QR (chưa đóng hóa đơn) cho tới khi tiền về."
      );
      await loadAll();
    } finally {
      setBusy(false);
    }
  };



  const handleRefund = async (orderId: number) => {
    setBusy(true);
    try {
      const res = await fetch("/api/cashier/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "REFUND",
          orderId,
          reason: "Quản lý duyệt hoàn tiền tại quầy",
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        flash(data.error || "Không thể hoàn tiền.", false);
        return;
      }
      flash("Đã hoàn tiền hóa đơn và trừ vào doanh thu ca.");
      await loadAll();
    } finally {
      setBusy(false);
    }
  };



  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.replace("/admin/login");
  };

  if (checking || !user) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center text-sm font-bold text-[#64748B]">
        Đang mở Quầy Thu ngân POS...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F1F5F9] text-[#0F172A] flex flex-col">
      <header className="sticky top-0 z-30 bg-[#0F172A] text-pure-white px-5 py-3 shadow-md print:hidden">
        <div className="max-w-[1440px] mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-[#059669] flex items-center justify-center">
              <Wallet className="w-5 h-5" />
            </div>
            <div>
              <h1 className="font-black text-base">Thu ngân POS — Thanh toán &amp; Ca quầy</h1>
              <p className="text-[11px] text-[#94A3B8]">
                {user.fullName} · {openShift ? `Ca đang mở (${openShift.orderCount} hóa đơn)` : "Chưa mở ca"}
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
            {openShift && (
              <button
                type="button"
                onClick={() => {
                  setActualCash(String(openShift.expectedCash));
                  setShowCloseModal(true);
                }}
                className="px-3.5 h-9 rounded-xl bg-foodgo-red text-xs font-extrabold inline-flex items-center gap-1.5"
              >
                <Lock className="w-3.5 h-3.5" /> Đóng ca &amp; Kiểm tiền
              </button>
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
        <div className="max-w-[1440px] w-full mx-auto px-5 pt-3 print:hidden">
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
        {/* SHIFT STATUS BAR */}
        {!openShift ? (
          <form
            onSubmit={handleOpenShift}
            className="rounded-2xl bg-[#FFFBEB] border-2 border-[#FCD34D] p-5 flex flex-wrap items-end justify-between gap-4 print:hidden"
          >
            <div>
              <h2 className="text-sm font-black text-[#92400E] flex items-center gap-1.5">
                <Unlock className="w-4 h-4" /> Bắt đầu ca Thu ngân — Nhập tiền quỹ đầu ca ({branchCode})
              </h2>
              <p className="text-xs text-[#B45309] mt-0.5">
                Mở ca giúp hệ thống tự cộng dồn tiền mặt / QR / thẻ và đối soát chênh lệch khi đóng ca.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="number"
                min={0}
                step={100000}
                value={openingCash}
                onChange={(e) => setOpeningCash(e.target.value)}
                className="w-full sm:w-44 h-10 px-3 rounded-xl border border-[#F59E0B] bg-pure-white text-sm font-black tabular-nums"
              />
              <button
                type="submit"
                disabled={busy}
                className="px-5 h-10 rounded-xl bg-[#059669] text-pure-white text-xs font-extrabold shrink-0"
              >
                Mở ca ngay
              </button>
            </div>
          </form>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-5 gap-3 print:hidden">
            {[
              { l: "Quỹ đầu ca", v: formatVnd(openShift.openingCash), c: "text-[#0F172A]" },
              { l: "Thu Tiền mặt", v: formatVnd(openShift.totalCashSales), c: "text-[#059669]" },
              { l: "Thu Chuyển QR", v: formatVnd(openShift.totalQrSales), c: "text-[#2563EB]" },
              { l: "Thu Quẹt thẻ", v: formatVnd(openShift.totalCardSales), c: "text-[#7C3AED]" },
              { l: "Tiền mặt dự kiến trong két", v: formatVnd(openShift.expectedCash), c: "text-foodgo-red" },
            ].map((s) => (
              <div key={s.l} className="rounded-2xl bg-pure-white border border-[#E2E8F0] p-3.5">
                <p className="text-[11px] font-bold text-[#64748B]">{s.l}</p>
                <p className={`text-base font-black tabular-nums mt-0.5 ${s.c}`}>{s.v}</p>
              </div>
            ))}
          </div>
        )}

        {/* POS BILLING GRID */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* LEFT: OPEN BILLS */}
          <div className="lg:col-span-5 space-y-4 print:hidden">
            <section className="rounded-2xl bg-pure-white border border-[#E2E8F0] p-4 space-y-2.5">
              <h2 className="text-sm font-black">Bàn đang mở &amp; Chờ thanh toán ({openBills.length})</h2>
              {openBills.length === 0 ? (
                <p className="text-xs text-[#64748B] py-6 text-center">Không có hóa đơn đang mở tại {branchCode}.</p>
              ) : (
                openBills.map((b) => {
                  const sel = b.id === selectedOrderId;
                  return (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() => setSelectedOrderId(b.id)}
                      className={`w-full rounded-xl border-2 p-3 text-left flex items-center justify-between gap-2 ${
                        sel
                          ? "border-foodgo-red bg-[#FFF5F6]"
                          : "border-[#E2E8F0] bg-[#F8FAFC] hover:border-[#CBD5E1]"
                      }`}
                    >
                      <div>
                        <p className="text-sm font-black">
                          {b.table ? `Bàn ${b.table.tableCode}` : "Mang về"}{" "}
                          <span className="text-xs font-semibold text-[#64748B]">· {b.orderCode}</span>
                        </p>
                        <p className="text-[11px] font-bold text-[#64748B]">
                          {b.billStatus === "WAITING_PAYMENT"
                            ? "⏳ Chờ tiền QR báo về"
                            : b.status === "SERVED"
                              ? "✅ Đã ra món — Sẵn sàng thu tiền"
                              : "🔥 Đang phục vụ"}
                        </p>
                      </div>
                      <span className="text-sm font-black text-foodgo-red tabular-nums">
                        {formatVnd(b.totalAmount)}
                      </span>
                    </button>
                  );
                })
              )}
            </section>

            {/* Recent Paid Invoices & Shifts */}
            <section className="rounded-2xl bg-pure-white border border-[#E2E8F0] p-4 space-y-2.5 text-xs">
              <h3 className="text-sm font-black">Hóa đơn đã thanh toán gần đây ({paidToday.length})</h3>
              <div className="space-y-1.5 max-h-[260px] overflow-y-auto">
                {paidToday.map((p) => (
                  <div key={p.id} className="rounded-xl bg-[#F8FAFC] p-2.5 flex items-center justify-between gap-2">
                    <div>
                      <p className="font-bold">
                        {p.table ? `Bàn ${p.table.tableCode}` : "Mang về"} · {p.orderCode}
                      </p>
                      <p className="text-[11px] text-[#64748B]">
                        {p.paymentMethod || "CASH"} · {p.billStatus === "REFUNDED" ? "ĐÃ HOÀN TIỀN" : "Đã thanh toán"}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-black tabular-nums">{formatVnd(p.totalAmount)}</span>
                      {["ADMIN", "MANAGER"].includes(user.role) && p.billStatus !== "REFUNDED" && (
                        <button
                          type="button"
                          onClick={() => handleRefund(p.id)}
                          className="px-2 py-1 rounded-lg border border-[#FECACA] text-foodgo-red font-bold text-[10px] inline-flex items-center gap-0.5"
                        >
                          <RotateCcw className="w-3 h-3" /> Hoàn
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              {recentShifts.length > 0 && (
                <div className="pt-2 border-t border-[#E2E8F0] space-y-1">
                  <p className="font-extrabold text-[#475569]">Lịch sử Ca gần nhất:</p>
                  {recentShifts.slice(0, 3).map((s) => (
                    <p key={s.id} className="text-[11px] text-[#64748B]">
                      • {s.cashierName} ({s.status}): Thu mặt {formatVnd(s.totalCashSales)} · QR {formatVnd(s.totalQrSales)}
                      {s.status === "CLOSED" ? ` · Lệch ${formatVnd(s.variance)}` : ""}
                    </p>
                  ))}
                </div>
              )}
            </section>
          </div>

          {/* RIGHT: PROVISIONAL RECEIPT + CHECKOUT */}
          <div className="lg:col-span-7">
            {!selectedBill ? (
              <div className="rounded-2xl bg-pure-white border border-[#E2E8F0] p-12 text-center text-sm text-[#64748B]">
                Chọn 1 bàn bên trái để xem phiếu tạm tính &amp; thanh toán.
              </div>
            ) : (
              <div className="rounded-2xl bg-pure-white border border-[#E2E8F0] p-6 space-y-4">
                <div className="flex items-start justify-between border-b border-dashed border-[#CBD5E1] pb-4">
                  <div>
                    <p className="text-xs font-extrabold uppercase text-foodgo-red">
                      PHIẾU TẠM TÍNH / HÓA ĐƠN · SMARTDINE {branchCode}
                    </p>
                    <h2 className="text-xl font-black mt-0.5">
                      {selectedBill.table ? `Bàn ${selectedBill.table.tableCode}` : "Đơn Mang về"} —{" "}
                      {selectedBill.orderCode}
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="px-3.5 h-9 rounded-xl border border-[#CBD5E1] text-xs font-bold inline-flex items-center gap-1.5 print:hidden"
                  >
                    <Printer className="w-4 h-4" /> In phiếu tạm tính
                  </button>
                </div>

                <table className="w-full text-xs">
                  <thead className="border-b border-[#E2E8F0] text-[#64748B]">
                    <tr>
                      <th className="py-2 text-left">Món ăn</th>
                      <th className="py-2 text-center">SL</th>
                      <th className="py-2 text-right">Đơn giá</th>
                      <th className="py-2 text-right">Thành tiền</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F1F5F9]">
                    {selectedBill.items
                      .filter((i) => i.itemStatus !== "CANCELLED")
                      .map((it) => (
                        <tr key={it.id}>
                          <td className="py-2 font-bold">{it.itemNameSnapshot}</td>
                          <td className="py-2 text-center font-bold">{it.quantity}</td>
                          <td className="py-2 text-right tabular-nums">
                            {formatVnd(it.unitPriceSnapshot)}
                          </td>
                          <td className="py-2 text-right font-extrabold tabular-nums">
                            {formatVnd(it.unitPriceSnapshot * it.quantity)}
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>

                {/* Adjustments: VAT, Service Fee, Discount, Deposit */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs print:hidden">
                  <div>
                    <label className="block font-bold text-[#475569] mb-1">VAT (%)</label>
                    <input
                      type="number"
                      min={0}
                      max={20}
                      value={vatPct}
                      onChange={(e) => setVatPct(Math.max(0, Number(e.target.value) || 0))}
                      className="w-full h-9 px-2.5 rounded-xl border border-[#CBD5E1] font-bold"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-[#475569] mb-1">Phí phục vụ (%)</label>
                    <input
                      type="number"
                      min={0}
                      max={15}
                      value={feePct}
                      onChange={(e) => setFeePct(Math.max(0, Number(e.target.value) || 0))}
                      className="w-full h-9 px-2.5 rounded-xl border border-[#CBD5E1] font-bold"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-[#475569] mb-1">Giảm giá (đ)</label>
                    <input
                      type="number"
                      min={0}
                      step={10000}
                      value={manualDiscount}
                      onChange={(e) => setManualDiscount(Math.max(0, Number(e.target.value) || 0))}
                      className="w-full h-9 px-2.5 rounded-xl border border-[#CBD5E1] font-bold"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-[#475569] mb-1">Trừ tiền cọc (đ)</label>
                    <input
                      type="number"
                      min={0}
                      step={50000}
                      value={depositDeducted}
                      onChange={(e) => setDepositDeducted(Math.max(0, Number(e.target.value) || 0))}
                      className="w-full h-9 px-2.5 rounded-xl border border-[#CBD5E1] font-bold"
                    />
                  </div>
                </div>

                {/* Totals */}
                <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-4 space-y-1.5 text-xs">
                  <div className="flex justify-between">
                    <span>Tạm tính món</span>
                    <span className="font-bold tabular-nums">{formatVnd(activeSubtotal)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Thuế VAT ({vatPct}%)</span>
                    <span className="font-bold tabular-nums">+{formatVnd(vatAmount)}</span>
                  </div>
                  {serviceFee > 0 && (
                    <div className="flex justify-between">
                      <span>Phí phục vụ ({feePct}%)</span>
                      <span className="font-bold tabular-nums">+{formatVnd(serviceFee)}</span>
                    </div>
                  )}
                  {manualDiscount > 0 && (
                    <div className="flex justify-between text-[#059669]">
                      <span>Giảm giá</span>
                      <span className="font-bold tabular-nums">-{formatVnd(manualDiscount)}</span>
                    </div>
                  )}
                  {depositDeducted > 0 && (
                    <div className="flex justify-between text-[#059669]">
                      <span>Trừ tiền đặt cọc</span>
                      <span className="font-bold tabular-nums">-{formatVnd(depositDeducted)}</span>
                    </div>
                  )}
                  <div className="pt-2 border-t border-dashed border-[#CBD5E1] flex justify-between text-lg font-black">
                    <span>TỔNG THANH TOÁN</span>
                    <span className="text-foodgo-red tabular-nums">{formatVnd(finalPayable)}</span>
                  </div>
                  {selectedBill.billStatus === "PAID" && (
                    <div className="pt-1.5 flex justify-between text-xs font-extrabold text-[#059669]">
                      <span>✅ Đã trả QR: {formatVnd(selectedBill.paidAmount ?? 0)}</span>
                      <span>
                        Còn thiếu: {formatVnd(Math.max(0, finalPayable - (selectedBill.paidAmount ?? 0)))}
                      </span>
                    </div>
                  )}
                </div>

                {/* Payment Method & Actions */}
                <div className="space-y-3 print:hidden">
                  <div className="grid grid-cols-3 gap-2 text-xs">
                    {(
                      [
                        { k: "CASH", l: "Tiền mặt", icon: Wallet },
                        { k: "QR", l: "payOS QR", icon: QrCode },
                        { k: "CARD", l: "Quẹt thẻ", icon: CreditCard },
                      ] as const
                    ).map((m) => {
                      const Icon = m.icon;
                      return (
                        <button
                          key={m.k}
                          type="button"
                          onClick={() => setPayMethod(m.k)}
                          className={`h-11 rounded-xl border-2 font-extrabold inline-flex items-center justify-center gap-1.5 ${
                            payMethod === m.k
                              ? "border-[#0F172A] bg-[#0F172A] text-pure-white"
                              : "border-[#CBD5E1] bg-pure-white text-[#334155]"
                          }`}
                        >
                          <Icon className="w-4 h-4" /> {m.l}
                        </button>
                      );
                    })}
                  </div>

                  {payMethod === "QR" && amountDue > 0 && (
                    <div className="rounded-2xl border border-[#BFDBFE] bg-[#EFF6FF] p-4 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <p className="text-xs font-black text-[#1E3A8A]">Cổng thanh toán payOS</p>
                          <p className="text-[11px] text-[#3B82F6]">
                            Tạo mã VietQR động &amp; tự động đối soát khi khách chuyển khoản.
                          </p>
                        </div>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={handleCreatePayos}
                          className="px-4 h-9 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-pure-white text-xs font-extrabold"
                        >
                          Tạo mã QR payOS
                        </button>
                      </div>

                      {payosData && payosData.orderId === selectedBill.id && (
                        <div className="flex flex-col sm:flex-row items-center gap-4 pt-2 border-t border-[#BFDBFE]">
                          <img
                            src={`https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=${encodeURIComponent(payosData.qrCode)}`}
                            alt="payOS QR"
                            className="w-40 h-40 rounded-xl border border-[#CBD5E1] bg-pure-white p-1.5"
                          />
                          <div className="space-y-2 text-xs">
                            <p className="font-bold text-[#0F172A]">
                              Mã giao dịch payOS: <span className="font-mono">#{payosData.orderCode}</span>
                            </p>
                            <div className="flex flex-wrap gap-2">
                              <a
                                href={payosData.checkoutUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="px-3 py-2 rounded-xl bg-[#0F172A] text-pure-white font-bold inline-block"
                              >
                                Mở trang payOS
                              </a>
                              <button
                                type="button"
                                disabled={busy}
                                onClick={handleCheckPayos}
                                className="px-3 py-2 rounded-xl bg-[#059669] text-pure-white font-bold"
                              >
                                Kiểm tra đã thanh toán
                              </button>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleSettle(true)}
                      className="flex-1 h-12 rounded-2xl bg-[#059669] hover:bg-[#047857] text-pure-white text-sm font-black"
                    >
                      {selectedBill.billStatus === "PAID" && amountDue === 0
                        ? "Đóng đơn (Đã trả đủ QR)"
                        : `Thu ${formatVnd(amountDue)} & Xuất hóa đơn`}
                    </button>
                    {payMethod === "QR" && amountDue > 0 && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleSettle(false)}
                        className="px-4 h-12 rounded-2xl border-2 border-[#F59E0B] bg-[#FFFBEB] text-[#92400E] text-xs font-extrabold"
                      >
                        QR chưa báo về (Giữ chờ)
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </main>

      {/* CLOSE SHIFT MODAL */}
      {showCloseModal && openShift && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleCloseShift}
            className="w-full max-w-md rounded-2xl bg-pure-white p-6 space-y-4 text-xs shadow-2xl"
          >
            <h3 className="text-base font-black">Đóng ca Thu ngân &amp; Đối soát tiền mặt</h3>
            <p className="text-[#475569]">
              Tiền mặt dự kiến trong két:{" "}
              <strong className="text-sm text-[#0F172A]">{formatVnd(openShift.expectedCash)}</strong>
            </p>
            <div>
              <label className="block font-bold mb-1">Tiền mặt thực tế đếm được (đ) *</label>
              <input
                type="number"
                required
                min={0}
                value={actualCash}
                onChange={(e) => setActualCash(e.target.value)}
                className="w-full h-11 px-3 rounded-xl border border-[#CBD5E1] text-sm font-black tabular-nums"
              />
              {actualCash !== "" && (
                <p className="mt-1 font-bold text-foodgo-red">
                  Chênh lệch: {formatVnd((Number(actualCash) || 0) - openShift.expectedCash)}
                </p>
              )}
            </div>
            <div>
              <label className="block font-bold mb-1">Ghi chú đóng ca (nếu có chênh lệch)</label>
              <textarea
                rows={2}
                value={closeNote}
                onChange={(e) => setCloseNote(e.target.value)}
                className="w-full p-2.5 rounded-xl border border-[#CBD5E1]"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowCloseModal(false)}
                className="px-4 h-10 rounded-xl border font-bold"
              >
                Hủy
              </button>
              <button
                type="submit"
                disabled={busy}
                className="px-5 h-10 rounded-xl bg-foodgo-red text-pure-white font-extrabold"
              >
                Chốt đóng ca
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

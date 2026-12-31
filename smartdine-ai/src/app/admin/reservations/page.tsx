"use client";

import React, { useEffect, useState, useCallback } from "react";
import { PhoneCall, RefreshCw, Search, Users } from "lucide-react";
import { AdminShell } from "@/components/AdminShell";
import { normalizeVietnamese } from "@/lib/vn-text";
import type { GroupBookingInquiry, GroupInquiryStatus } from "@/lib/services/group-inquiry.service";

interface ReservationRow {
  id: number;
  bookingCode: string;
  customerName: string;
  customerPhone: string;
  guestCount: number;
  startTime: string;
  endTime: string;
  status: string;
  note: string;
  table: { tableCode: string; area: string };
}

const RES_STATUS_VI: Record<string, { label: string; cls: string }> = {
  PENDING: { label: "Chờ xác nhận", cls: "bg-[#FFF1F2] text-foodgo-red" },
  CONFIRMED: { label: "Đã xác nhận", cls: "bg-[#FFFBEB] text-[#B45309]" },
  CHECKED_IN: { label: "Đã Check-in", cls: "bg-[#ECFDF5] text-[#059669]" },
  NO_SHOW: { label: "Vắng mặt", cls: "bg-[#F1F5F9] text-[#64748B]" },
  CANCELLED: { label: "Đã hủy", cls: "bg-[#F1F5F9] text-[#64748B]" },
};

const INQUIRY_STATUS_VI: Record<GroupInquiryStatus, { label: string; cls: string }> = {
  PENDING: { label: "Chờ liên hệ đàm phán", cls: "bg-[#FFF1F2] text-foodgo-red" },
  CONTACTED: { label: "Đang đàm phán", cls: "bg-[#FFFBEB] text-[#B45309]" },
  CONFIRMED: { label: "Đã chốt sắp xếp bàn", cls: "bg-[#ECFDF5] text-[#059669]" },
  DECLINED: { label: "Không sắp xếp được", cls: "bg-[#F1F5F9] text-[#64748B]" },
};

export default function AdminReservationsPage() {
  const [rows, setRows] = useState<ReservationRow[]>([]);
  const [inquiries, setInquiries] = useState<GroupBookingInquiry[]>([]);
  const [filter, setFilter] = useState("ALL");
  const [query, setQuery] = useState("");
  const [dateFilter, setDateFilter] = useState("");

  const load = useCallback(async () => {
    const qs = dateFilter ? `?date=${encodeURIComponent(dateFilter)}` : "";
    const [res, inqRes] = await Promise.all([
      fetch(`/api/reservations${qs}`),
      fetch("/api/admin/group-inquiries"),
    ]);
    if (res.ok) setRows((await res.json()).reservations ?? []);
    if (inqRes.ok) setInquiries((await inqRes.json()).inquiries ?? []);
  }, [dateFilter]);

  useEffect(() => {
    load();
  }, [load]);

  const setStatus = async (id: number, status: string) => {
    const res = await fetch(`/api/admin/reservations/${id}/status`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    if (res.ok) load();
  };

  const setInquiryStatus = async (id: string, status: GroupInquiryStatus) => {
    const res = await fetch(`/api/admin/group-inquiries/${encodeURIComponent(id)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    if (res.ok) load();
  };

  const filtered = rows.filter((r) => {
    if (filter !== "ALL" && r.status !== filter) return false;
    if (!query.trim()) return true;
    const q = normalizeVietnamese(query);
    return (
      normalizeVietnamese(r.bookingCode).includes(q) ||
      normalizeVietnamese(r.customerName).includes(q) ||
      normalizeVietnamese(r.customerPhone).includes(q) ||
      normalizeVietnamese(r.table.tableCode).includes(q)
    );
  });

  return (
    <AdminShell
      title="Lịch đặt bàn"
      subtitle="Xác nhận lịch khách đến, Check-in và quản lý khung giữ bàn 120 phút."
    >
      <div className="space-y-6">
        {/* Group Booking Negotiation Requests Queue */}
        <section className="rounded-2xl bg-pure-white border border-[#FFE1E6] overflow-hidden">
          <div className="px-4 py-3.5 bg-[#FFF8F9] border-b border-[#FFE4E8] flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Users className="w-4 h-4 text-foodgo-red" />
              <h2 className="text-sm font-extrabold text-[#0F172A]">
                Yêu cầu đàm phán đặt nhiều bàn / Tiệc đoàn ({inquiries.length})
              </h2>
            </div>
            <span className="text-[11px] font-semibold text-[#64748B]">
              Khách đặt vượt giới hạn bàn online gửi từ Web / App để cửa hàng gọi đàm phán sắp xếp ghép bàn
            </span>
          </div>
          {inquiries.length === 0 ? (
            <p className="p-5 text-xs text-center text-[#64748B]">
              Chưa có yêu cầu đàm phán đặt nhiều bàn nào.
            </p>
          ) : (
            <div className="divide-y divide-[#F1F5F9]">
              {inquiries.map((inq) => {
                const st = INQUIRY_STATUS_VI[inq.status] ?? INQUIRY_STATUS_VI.PENDING;
                return (
                  <div
                    key={inq.id}
                    className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3 text-xs hover:bg-[#FFFDFD]"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-extrabold text-[#0F172A]">{inq.inquiryCode}</span>
                        <span className="px-2 py-0.5 rounded-full bg-[#FFF0F2] text-foodgo-red text-[10px] font-extrabold">
                          {inq.requestedTables} bàn · {inq.guestCount} khách
                        </span>
                        <span className="px-2 py-0.5 rounded-full bg-[#F1F5F9] text-[#334155] text-[10px] font-bold">
                          {inq.branchCode} · {inq.date} {inq.time}
                        </span>
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${st.cls}`}>
                          {st.label}
                        </span>
                      </div>
                      <p className="text-[#334155]">
                        <strong>{inq.customerName}</strong> —{" "}
                        <a
                          href={`tel:${inq.customerPhone}`}
                          className="font-bold text-foodgo-red hover:underline inline-flex items-center gap-1"
                        >
                          <PhoneCall className="w-3 h-3" /> {inq.customerPhone}
                        </a>
                        {inq.email ? ` · ${inq.email}` : ""}
                      </p>
                      {inq.note && <p className="text-[#64748B]">{inq.note}</p>}
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                      {inq.status === "PENDING" && (
                        <button
                          type="button"
                          onClick={() => setInquiryStatus(inq.id, "CONTACTED")}
                          className="px-3 py-1.5 rounded-lg bg-[#0F172A] text-pure-white font-semibold"
                        >
                          Đã gọi đàm phán
                        </button>
                      )}
                      {(inq.status === "PENDING" || inq.status === "CONTACTED") && (
                        <>
                          <button
                            type="button"
                            onClick={() => setInquiryStatus(inq.id, "CONFIRMED")}
                            className="px-3 py-1.5 rounded-lg bg-[#059669] text-pure-white font-semibold"
                          >
                            Chốt sắp xếp bàn
                          </button>
                          <button
                            type="button"
                            onClick={() => setInquiryStatus(inq.id, "DECLINED")}
                            className="px-3 py-1.5 rounded-lg border border-[#E2E8F0] text-[#64748B] hover:text-foodgo-red font-semibold"
                          >
                            Từ chối
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1.5">
            {[
              { key: "ALL", label: `Tất cả (${rows.length})` },
              { key: "PENDING", label: "Chờ xác nhận" },
              { key: "CONFIRMED", label: "Đã xác nhận" },
              { key: "CHECKED_IN", label: "Đã Check-in" },
              { key: "CANCELLED", label: "Đã hủy" },
            ].map((t) => (
              <button
                key={t.key}
                type="button"
                onClick={() => setFilter(t.key)}
                className={`px-3 h-8 rounded-lg text-xs font-semibold ${
                  filter === t.key
                    ? "bg-[#0F172A] text-pure-white"
                    : "bg-pure-white border border-[#E2E8F0] text-[#475569]"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              type="date"
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
              className="h-9 px-3 rounded-xl bg-pure-white border border-[#E2E8F0] text-xs"
            />
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Tìm mã, tên, SĐT, bàn..."
                className="h-9 pl-8 pr-3 rounded-xl bg-pure-white border border-[#E2E8F0] text-xs"
              />
            </div>
            <button
              type="button"
              onClick={load}
              className="inline-flex items-center gap-1.5 px-3 h-9 rounded-xl bg-pure-white border border-[#E2E8F0] text-xs font-semibold"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Làm mới
            </button>
          </div>
        </div>

        <div className="rounded-2xl bg-pure-white border border-[#E8ECF0] overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F8FAFC] text-[#475569] font-bold border-b border-[#E8ECF0]">
              <tr>
                <th className="p-3.5">Mã &amp; Giờ</th>
                <th className="p-3.5">Bàn</th>
                <th className="p-3.5">Khách hàng</th>
                <th className="p-3.5">Trạng thái</th>
                <th className="p-3.5 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F5F9]">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={5} className="p-8 text-center text-[#64748B]">
                    Không có lịch đặt bàn nào.
                  </td>
                </tr>
              ) : (
                filtered.map((r) => {
                  const st = RES_STATUS_VI[r.status] ?? {
                    label: r.status,
                    cls: "bg-[#F1F5F9] text-[#475569]",
                  };
                  return (
                    <tr key={r.id} className="hover:bg-[#F8FAFC]">
                      <td className="p-3.5 whitespace-nowrap">
                        <p className="font-bold text-[#0F172A]">{r.bookingCode}</p>
                        <p className="text-[11px] text-[#64748B]">
                          {new Date(r.startTime).toLocaleDateString("vi-VN")}{" "}
                          {new Date(r.startTime).toLocaleTimeString("vi-VN", {
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </p>
                      </td>
                      <td className="p-3.5 font-bold whitespace-nowrap">
                        {r.table.tableCode} ({r.guestCount} khách)
                      </td>
                      <td className="p-3.5">
                        <p className="font-semibold text-[#0F172A]">{r.customerName}</p>
                        <p className="text-[11px] text-[#64748B]">{r.customerPhone}</p>
                        {r.note && (
                          <p className="text-[11px] text-[#64748B] truncate max-w-[220px]">
                            {r.note}
                          </p>
                        )}
                      </td>
                      <td className="p-3.5 whitespace-nowrap">
                        <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${st.cls}`}>
                          {st.label}
                        </span>
                      </td>
                      <td className="p-3.5 text-right whitespace-nowrap">
                        <div className="inline-flex gap-1.5">
                          {r.status === "PENDING" && (
                            <button
                              type="button"
                              onClick={() => setStatus(r.id, "CONFIRMED")}
                              className="px-2.5 py-1 rounded-lg bg-[#0F172A] text-pure-white font-semibold"
                            >
                              Xác nhận
                            </button>
                          )}
                          {(r.status === "PENDING" || r.status === "CONFIRMED") && (
                            <>
                              <button
                                type="button"
                                onClick={() => setStatus(r.id, "CHECKED_IN")}
                                className="px-2.5 py-1 rounded-lg bg-[#059669] text-pure-white font-semibold"
                              >
                                Check-in
                              </button>
                              <button
                                type="button"
                                onClick={() => setStatus(r.id, "CANCELLED")}
                                className="px-2.5 py-1 rounded-lg border border-[#E2E8F0] text-[#64748B] hover:text-foodgo-red font-semibold"
                              >
                                Hủy
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </AdminShell>
  );
}

"use client";

import React, { useEffect, useState, useCallback } from "react";
import { Award, RefreshCw, Search } from "lucide-react";
import { AdminShell } from "@/components/AdminShell";
import { MEMBERSHIP_TIERS, type LoyaltyComputation } from "@/lib/loyalty";
import { formatVnd, normalizeVietnamese } from "@/lib/vn-text";

interface CustomerOrderRow {
  id: number;
  orderCode: string;
  status: string;
  totalAmount: number;
  items: { itemNameSnapshot: string; quantity: number }[];
}

interface CustomerRow {
  id: number;
  fullName: string;
  email: string;
  phone: string;
  flavorPreferences: string[];
  allergenCodes: string[];
  loyaltyBonusPoints?: number;
  isLocked?: boolean;
  loyalty: LoyaltyComputation;
  recentOrders: CustomerOrderRow[];
}

export default function AdminCustomersPage() {
  const [customers, setCustomers] = useState<CustomerRow[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [query, setQuery] = useState("");
  const [statusMsg] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await fetch("/api/admin/customers");
    if (!res.ok) return;
    const list: CustomerRow[] = (await res.json()).customers ?? [];
    setCustomers(list);
    setSelectedId((prev) => (list.some((c) => c.id === prev) ? prev : list[0]?.id ?? null));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const filtered = customers.filter((c) => {
    if (!query.trim()) return true;
    const q = normalizeVietnamese(query);
    return (
      normalizeVietnamese(c.fullName).includes(q) ||
      normalizeVietnamese(c.phone).includes(q) ||
      normalizeVietnamese(c.email).includes(q)
    );
  });

  const selected = customers.find((c) => c.id === selectedId) ?? filtered[0] ?? null;



  return (
    <AdminShell
      title="Khách hàng App"
      subtitle="Quản lý tài khoản khách hàng, điểm thưởng hạng thẻ Bạc · Vàng · Kim Cương và khóa/mở tài khoản."
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Tìm tên, SĐT, email khách..."
              className="h-9 pl-8 pr-3 rounded-xl bg-pure-white border border-[#E2E8F0] text-xs w-64"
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

        {statusMsg && (
          <div className="rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] px-4 py-2.5 text-xs font-semibold text-[#065F46]">
            {statusMsg}
          </div>
        )}

        <div>
          <section className="rounded-2xl bg-pure-white border border-[#E8ECF0] overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F8FAFC] border-b border-[#E8ECF0] text-[#475569] font-bold">
                <tr>
                  <th className="p-3.5">Khách hàng</th>
                  <th className="p-3.5">Hạng</th>
                  <th className="p-3.5">Điểm</th>
                  <th className="p-3.5 text-right">Tổng chi tiêu</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9]">
                {filtered.map((c) => {
                  const tierRule =
                    MEMBERSHIP_TIERS.find((t) => t.key === c.loyalty.tier) ?? MEMBERSHIP_TIERS[0];
                  const active = selected?.id === c.id;
                  return (
                    <tr
                      key={c.id}
                      onClick={() => setSelectedId(c.id)}
                      className={`cursor-pointer ${active ? "bg-[#FFF5F5]" : "hover:bg-[#F8FAFC]"}`}
                    >
                      <td className="p-3.5">
                        <div className="flex items-center gap-1.5">
                          <span className="font-bold text-[#0F172A]">{c.fullName}</span>
                          {c.isLocked && (
                            <span className="px-1.5 py-0.5 rounded bg-[#FEF2F2] text-foodgo-red text-[10px] font-bold">
                              Đã khóa
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-[#64748B]">{c.phone}</p>
                      </td>
                      <td className="p-3.5">
                        <span
                          className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold"
                          style={{
                            backgroundColor: tierRule.accentHex,
                            color: tierRule.badgeTextHex,
                          }}
                        >
                          <Award className="w-3 h-3" /> {c.loyalty.tier}
                        </span>
                      </td>
                      <td className="p-3.5 font-bold tabular-nums">
                        {c.loyalty.confirmedPoints} điểm
                        {c.loyalty.pendingPoints > 0 && (
                          <span className="text-[#94A3B8] font-normal ml-1">
                            (+{c.loyalty.pendingPoints})
                          </span>
                        )}
                      </td>
                      <td className="p-3.5 text-right font-bold tabular-nums">
                        {formatVnd(c.loyalty.totalSpent)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </section>
        </div>
      </div>
    </AdminShell>
  );
}

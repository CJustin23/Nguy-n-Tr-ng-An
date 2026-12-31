"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Building2,
  UtensilsCrossed,
  Users,
  Tag,
  UserCheck,
  Settings,
  RefreshCw,
} from "lucide-react";
import { AdminShell } from "@/components/AdminShell";

interface AdminStats {
  totalRevenue?: number;
  totalRevenueToday?: number;
  activeOrdersCount?: number;
  occupiedTables?: number;
  totalTables?: number;
}

const formatVnd = (n: number) => `${n.toLocaleString("vi-VN")}đ`;

export default function AdminOverviewPage() {
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [loading, setLoading] = useState(true);

  const loadStats = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/stats");
      if (res.ok) {
        const d = await res.json();
        setStats(d.stats ?? d);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadStats();
  }, []);

  const cards = [
    {
      href: "/admin/tables",
      title: "Chi nhánh & Bàn",
      desc: "Quản lý cơ sở, sơ đồ bàn và mã QR tại bàn.",
      icon: Building2,
    },
    {
      href: "/admin/menu",
      title: "Thực đơn chung",
      desc: "Thêm/sửa món, giá bán, danh mục và dị ứng.",
      icon: UtensilsCrossed,
    },
    {
      href: "/admin/staff",
      title: "Nhân sự & Phân quyền",
      desc: "Cấp tài khoản nhân viên theo từng cơ sở.",
      icon: Users,
    },
    {
      href: "/admin/discounts",
      title: "Khuyến mãi",
      desc: "Thiết lập mã giảm giá và ưu đãi toàn chuỗi.",
      icon: Tag,
    },
    {
      href: "/admin/customers",
      title: "Khách hàng",
      desc: "Danh sách thành viên và điểm tích lũy.",
      icon: UserCheck,
    },
    {
      href: "/admin/settings",
      title: "Cài đặt hệ thống",
      desc: "Cấu hình AI, thanh toán và thông số chuỗi.",
      icon: Settings,
    },
  ];

  return (
    <AdminShell title="Tổng quan chuỗi SmartDine">
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-xl font-black text-[#0F172A]">Tổng quan chuỗi</h1>
            <p className="text-xs text-[#64748B]">
              Chỉ số tổng hợp toàn hệ thống và lối tắt quản trị cấp chuỗi.
            </p>
          </div>
          <button
            type="button"
            onClick={loadStats}
            disabled={loading}
            className="h-9 px-3 rounded-xl border border-[#CBD5E1] bg-pure-white text-xs font-bold inline-flex items-center gap-1.5 hover:bg-[#F8FAFC]"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
            Làm mới
          </button>
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="rounded-2xl border border-[#E2E8F0] bg-pure-white p-4">
            <p className="text-xs font-bold text-[#64748B]">Tổng doanh thu chuỗi</p>
            <p className="mt-1 text-xl font-black text-foodgo-red tabular-nums truncate">
              {stats ? formatVnd(stats.totalRevenue ?? stats.totalRevenueToday ?? 0) : "—"}
            </p>
          </div>
          <div className="rounded-2xl border border-[#E2E8F0] bg-pure-white p-4">
            <p className="text-xs font-bold text-[#64748B]">Đơn đang mở</p>
            <p className="mt-1 text-xl font-black text-[#0F172A] tabular-nums">
              {stats ? stats.activeOrdersCount ?? 0 : "—"}
            </p>
          </div>
          <div className="rounded-2xl border border-[#E2E8F0] bg-pure-white p-4">
            <p className="text-xs font-bold text-[#64748B]">Bàn đang dùng</p>
            <p className="mt-1 text-xl font-black text-[#0F172A] tabular-nums">
              {stats ? `${stats.occupiedTables ?? 0}/${stats.totalTables ?? 0}` : "—"}
            </p>
          </div>
          <div className="rounded-2xl border border-[#E2E8F0] bg-pure-white p-4">
            <p className="text-xs font-bold text-[#64748B]">Phạm vi quản trị</p>
            <p className="mt-1 text-xl font-black text-[#059669]">Toàn chuỗi</p>
          </div>
        </div>

        {/* Chain Management Shortcuts */}
        <div>
          <h2 className="text-sm font-black text-[#0F172A] mb-3">Quản trị chuỗi</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {cards.map((c) => {
              const Icon = c.icon;
              return (
                <Link
                  key={c.href}
                  href={c.href}
                  className="rounded-2xl border border-[#E2E8F0] bg-pure-white p-4 hover:border-foodgo-red/40 hover:shadow-sm transition flex items-start gap-3"
                >
                  <div className="w-10 h-10 rounded-xl bg-[#FFF1F2] text-foodgo-red flex items-center justify-center shrink-0">
                    <Icon className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-black text-[#0F172A]">{c.title}</p>
                    <p className="text-xs text-[#64748B] mt-0.5">{c.desc}</p>
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      </div>
    </AdminShell>
  );
}

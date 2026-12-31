"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  UtensilsCrossed,
  ChefHat,
  Map,
  ClipboardList,
  Tag,
  Megaphone,
  Award,
  Users,
  Settings,
  LogOut,
  ArrowLeft,
  AlertTriangle,
  ShieldAlert,
  Smartphone,
  Flame,
  CalendarCheck,
  Receipt,
  Package,
  Briefcase,
} from "lucide-react";

import { ALL_INTERNAL_ROLES, getDefaultHomeForRole } from "@/lib/ops-workflow";

interface SessionUser {
  userId: number;
  email: string;
  role: string;
  fullName: string;
}

interface NavItem {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  badgeKey?: "ALERTS";
  dividerBefore?: boolean;
}

const ADMIN_NAV: NavItem[] = [
  { href: "/admin", label: "Tổng quan chuỗi", icon: ChefHat },
  { href: "/admin/tables", label: "Chi nhánh & Bàn", icon: Map },
  { href: "/admin/menu", label: "Thực đơn chung", icon: ClipboardList, dividerBefore: true },
  { href: "/admin/discounts", label: "Khuyến mãi", icon: Tag },
  { href: "/admin/cms", label: "Nội dung Website", icon: Megaphone },
  { href: "/admin/customers", label: "Khách hàng", icon: Award, dividerBefore: true },
  { href: "/admin/staff", label: "Nhân sự & Phân quyền", icon: Users },
  { href: "/admin/settings", label: "Cài đặt", icon: Settings },
];

const CHEF_NAV: NavItem[] = [
  { href: "/admin", label: "Màn hình Bếp", icon: ChefHat },
  {
    href: "/admin/kitchen-alerts",
    label: "Báo hết NL / Hỏng",
    icon: AlertTriangle,
    badgeKey: "ALERTS",
  },
];

const CHEF_ALLOWED_PATHS = new Set(["/admin", "/admin/kitchen-alerts"]);

const STAFF_NAV: NavItem[] = [
  { href: "/admin", label: "Đơn phục vụ & Thu tiền", icon: ChefHat },

  { href: "/admin/tables", label: "Sơ đồ bàn & QR", icon: Map },
  {
    href: "/admin/kitchen-alerts",
    label: "Báo sự cố / Hết món",
    icon: AlertTriangle,
    badgeKey: "ALERTS",
  },
];

const STAFF_ALLOWED_PATHS = new Set([
  "/admin",
  "/admin/kitchen-alerts",
  "/admin/reservations",
  "/admin/tables",
]);

export function AdminShell({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState<SessionUser | null>(null);
  const [checking, setChecking] = useState(true);
  const [openAlertsCount, setOpenAlertsCount] = useState(0);

  useEffect(() => {
    fetch("/api/auth/me")
      .then((r) => r.json())
      .then((data) => {
        if (!data.user || !ALL_INTERNAL_ROLES.includes(data.user.role)) {
          router.replace("/admin/login");
          return;
        }
        setUser(data.user);
      })
      .finally(() => setChecking(false));
  }, [router]);

  useEffect(() => {
    if (!user) return;
    let active = true;
    const loadAlertsCount = () => {
      fetch("/api/admin/kitchen-reports?status=OPEN")
        .then((r) => (r.ok ? r.json() : { openCount: 0 }))
        .then((d) => {
          if (active) setOpenAlertsCount(d.openCount ?? 0);
        })
        .catch(() => {});
    };
    loadAlertsCount();
    const timer = window.setInterval(loadAlertsCount, 20000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [user, pathname]);

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.replace("/admin/login");
  };

  if (checking || !user) {
    return (
      <div className="min-h-screen bg-[#F7F8FA] flex items-center justify-center text-sm text-[#64748B]">
        Đang tải trang quản trị...
      </div>
    );
  }

  const isChef = user.role === "CHEF";
  const isStaff = user.role === "STAFF";
  const isAdmin = user.role === "ADMIN";
  const isManager = user.role === "MANAGER";
  const isReception = user.role === "RECEPTION";
  const isCashier = user.role === "CASHIER";
  const isWarehouse = user.role === "WAREHOUSE";

  const MANAGER_ALLOWED_PATHS = new Set([
    "/admin",
    "/admin/kitchen-alerts",
    "/admin/reservations",
    "/admin/tables",
    "/admin/menu",
    "/admin/staff",
  ]);
  const navItems = isChef
    ? CHEF_NAV
    : isStaff
    ? STAFF_NAV
    : isManager
    ? ADMIN_NAV.filter((n) => MANAGER_ALLOWED_PATHS.has(n.href))
    : ADMIN_NAV;
  const roleBlocked =
    (isChef && !CHEF_ALLOWED_PATHS.has(pathname)) ||
    (isStaff && !STAFF_ALLOWED_PATHS.has(pathname)) ||
    (isManager && !MANAGER_ALLOWED_PATHS.has(pathname)) ||
    isReception ||
    isCashier ||
    isWarehouse;
  const homeHref = getDefaultHomeForRole(user.role);
  const roleSubtitle = isChef
    ? "Trạm Bếp"
    : isStaff
    ? "Phục vụ"
    : isManager
    ? "Quản lý Chi nhánh"
    : isReception
    ? "Lễ tân"
    : isCashier
    ? "Thu ngân"
    : isWarehouse
    ? "Thủ kho"
    : "Admin Chuỗi";
  const roleBadgeLabel = isChef
    ? "Đầu bếp / Bar"
    : isStaff
    ? "Nhân viên phục vụ"
    : isManager
    ? "Quản lý chi nhánh"
    : isReception
    ? "Lễ tân"
    : isCashier
    ? "Thu ngân POS"
    : isWarehouse
    ? "Nhân viên kho"
    : "Admin chuỗi";

  return (
    <div className="min-h-screen bg-[#F7F8FA] text-[#1E293B] flex flex-col lg:flex-row">
      {/* Clean Light Minimal Sidebar — All features directly visible, no hidden tabs */}
      <aside className="w-full lg:w-[236px] shrink-0 bg-pure-white border-b lg:border-b-0 lg:border-r border-[#E8ECF0] flex flex-col justify-between p-3.5">
        <div className="space-y-4">
          <div className="flex items-center justify-between lg:block">
            <Link href={homeHref} className="flex items-center gap-2.5 px-1">
              <span className="w-9 h-9 rounded-xl bg-foodgo-red text-pure-white flex items-center justify-center shrink-0">
                <UtensilsCrossed className="w-4 h-4" />
              </span>
              <div className="leading-tight">
                <p className="font-bold text-sm text-[#0F172A]">SmartDine</p>
                <p className="text-[11px] text-[#64748B]">{roleSubtitle}</p>
              </div>
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              className="lg:hidden px-3 py-1.5 rounded-lg border border-[#E2E8F0] text-xs font-semibold text-[#475569]"
            >
              Đăng xuất
            </button>
          </div>

          <nav aria-label="Điều hướng quản trị" className="flex lg:flex-col gap-0.5 overflow-x-auto no-scrollbar">
            {navItems.map((item) => {
              const active = pathname === item.href;
              const Icon = item.icon;
              return (
                <React.Fragment key={item.href}>
                  {item.dividerBefore && (
                    <div className="hidden lg:block my-2 border-t border-[#F1F5F9]" />
                  )}
                  <Link
                    href={item.href}
                    className={`flex items-center justify-between gap-2 min-h-[38px] px-3 rounded-xl text-[13px] font-semibold whitespace-nowrap transition-colors ${
                      active
                        ? "bg-[#FFF1F2] text-foodgo-red"
                        : "text-[#475569] hover:bg-[#F1F5F9] hover:text-[#0F172A]"
                    }`}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <Icon className="w-4 h-4 shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </span>
                    {item.badgeKey === "ALERTS" && openAlertsCount > 0 && (
                      <span className="px-1.5 py-0.5 rounded-full bg-foodgo-red text-pure-white text-[10px] font-bold tabular-nums">
                        {openAlertsCount}
                      </span>
                    )}
                  </Link>
                </React.Fragment>
              );
            })}
          </nav>
        </div>

        <div className="hidden lg:flex flex-col gap-1 pt-3 border-t border-[#E8ECF0] mt-4">
          <div className="px-3 py-1.5 mb-0.5 rounded-xl bg-[#F8FAFC]">
            <p className="text-xs font-bold text-[#0F172A] truncate">{user.fullName}</p>
            <p className="text-[11px] text-[#64748B]">{roleBadgeLabel}</p>
          </div>
          {(isAdmin || isManager) && (
            <Link
              href="/manager"
              className="flex items-center gap-2 min-h-[32px] px-3 rounded-xl text-xs font-bold text-[#4338CA] bg-[#EEF2FF] hover:bg-[#E0E7FF]"
            >
              <Briefcase className="w-3.5 h-3.5" />
              <span>Quản lý Chi nhánh</span>
            </Link>
          )}
          {(isAdmin || isManager || isReception) && (
            <Link
              href="/reception"
              className="flex items-center gap-2 min-h-[32px] px-3 rounded-xl text-xs font-bold text-[#0369A1] bg-[#F0F9FF] hover:bg-[#E0F2FE]"
            >
              <CalendarCheck className="w-3.5 h-3.5" />
              <span>Quầy Lễ tân Tablet</span>
            </Link>
          )}
          {(isAdmin || isManager || isStaff) && (
            <Link
              href="/staff"
              className="flex items-center gap-2 min-h-[32px] px-3 rounded-xl text-xs font-bold text-foodgo-red bg-[#FFF5F6] hover:bg-[#FFE4E8]"
            >
              <Smartphone className="w-3.5 h-3.5" />
              <span>App Mobile Phục vụ</span>
            </Link>
          )}
          {(isAdmin || isManager || isChef) && (
            <Link
              href="/kitchen"
              className="flex items-center gap-2 min-h-[32px] px-3 rounded-xl text-xs font-bold text-[#B45309] bg-[#FFFBEB] hover:bg-[#FEF3C7]"
            >
              <Flame className="w-3.5 h-3.5" />
              <span>Màn hình Bếp KDS</span>
            </Link>
          )}
          {(isAdmin || isManager || isCashier) && (
            <Link
              href="/cashier"
              className="flex items-center gap-2 min-h-[32px] px-3 rounded-xl text-xs font-bold text-[#047857] bg-[#ECFDF5] hover:bg-[#D1FAE5]"
            >
              <Receipt className="w-3.5 h-3.5" />
              <span>Thu ngân POS</span>
            </Link>
          )}
          {(isAdmin || isManager || isWarehouse) && (
            <Link
              href="/inventory"
              className="flex items-center gap-2 min-h-[32px] px-3 rounded-xl text-xs font-bold text-[#7C3AED] bg-[#F5F3FF] hover:bg-[#EDE9FE]"
            >
              <Package className="w-3.5 h-3.5" />
              <span>Kho &amp; Định lượng</span>
            </Link>
          )}
          {isAdmin && (
            <Link
              href="/"
              className="flex items-center gap-2 min-h-[32px] px-3 rounded-xl text-xs font-semibold text-[#475569] hover:bg-[#F1F5F9]"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Xem Website</span>
            </Link>
          )}
          <button
            type="button"
            onClick={handleLogout}
            className="flex items-center gap-2 min-h-[32px] px-3 rounded-xl text-xs font-semibold text-[#64748B] hover:bg-[#FEF2F2] hover:text-foodgo-red text-left"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Đăng xuất</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="bg-pure-white border-b border-[#E8ECF0] px-5 lg:px-8 py-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-lg font-bold text-[#0F172A]">{title}</h1>
            {subtitle && <p className="text-xs text-[#64748B] mt-0.5">{subtitle}</p>}
          </div>
          {openAlertsCount > 0 && pathname !== "/admin/kitchen-alerts" && (
            <Link
              href="/admin/kitchen-alerts"
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#FEF2F2] border border-[#FECACA] text-foodgo-red text-xs font-bold hover:bg-[#FEE2E2]"
            >
              <AlertTriangle className="w-3.5 h-3.5" />
              <span>{openAlertsCount} báo bếp cần xử lý</span>
            </Link>
          )}
        </header>

        <main className="flex-1 p-5 lg:p-8 max-w-[1320px] w-full">
          {roleBlocked ? (
            <div className="max-w-md mx-auto mt-10 rounded-2xl bg-pure-white border border-[#E8ECF0] p-7 text-center space-y-4">
              <div className="w-12 h-12 rounded-2xl bg-[#FEF2F2] text-foodgo-red flex items-center justify-center mx-auto">
                <ShieldAlert className="w-6 h-6" />
              </div>
              <h2 className="text-base font-bold text-[#0F172A]">
                Mục này không thuộc phạm vi quyền của bạn
              </h2>
              <p className="text-xs text-[#64748B] leading-relaxed">
                Tài khoản vai trò <strong>{roleBadgeLabel}</strong> có màn hình làm việc chuyên biệt riêng để thao tác nhanh nhất.
              </p>
              <Link
                href={homeHref}
                className="inline-flex items-center gap-2 px-5 h-10 rounded-full bg-foodgo-red text-pure-white text-xs font-bold"
              >
                <ChefHat className="w-4 h-4" />
                <span>Về màn hình {roleSubtitle}</span>
              </Link>
            </div>
          ) : (
            children
          )}
        </main>
      </div>
    </div>
  );
}

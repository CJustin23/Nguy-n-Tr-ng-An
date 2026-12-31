"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeftRight,
  Bell,
  CalendarDays,
  Check,
  CheckCircle2,
  ChefHat,
  CreditCard,
  Flame,
  LayoutGrid,
  LogOut,
  MapPin,
  Minus,
  PackageX,
  Phone,
  Plus,
  QrCode,
  RefreshCw,
  Search,
  Sparkles,
  UtensilsCrossed,
  Wallet,
  X,
} from "lucide-react";
import { formatVnd, normalizeVietnamese } from "@/lib/vn-text";
import { useSiteConfig } from "@/lib/site-config-client";

interface SessionUser {
  userId: number;
  email: string;
  role: string;
  fullName: string;
}

interface OrderItemRow {
  id: number;
  menuItemId: number;
  itemNameSnapshot: string;
  unitPriceSnapshot: number;
  quantity: number;
  itemNote: string;
  itemStatus?: string;
  cancelApprovalStatus?: string;
}

interface ActiveOrderRow {
  id: number;
  branchCode: string;
  orderCode: string;
  status: string;
  billStatus?: string;
  confirmedByStaff?: boolean;
  totalAmount: number;
  paymentMethod?: string;
  allergenNote: string;
  note: string;
  createdAt: string;
  table?: { id: number; tableCode: string; branchCode: string } | null;
  items: OrderItemRow[];
}

interface ReservationRow {
  id: number;
  branchCode: string;
  bookingCode: string;
  customerName: string;
  customerPhone: string;
  guestCount: number;
  startTime: string;
  status: string;
  note: string;
  table: { id: number; tableCode: string; area: string };
}

interface TableRow {
  id: number;
  branchCode: string;
  tableCode: string;
  capacity: number;
  area: string;
  status: "AVAILABLE" | "OCCUPIED" | "CLEANING" | "INACTIVE";
  label: string;
  reservations: ReservationRow[];
  orders: ActiveOrderRow[];
}

interface MenuItemRow {
  id: number;
  name: string;
  price: number;
  categoryName: string;
  categorySlug: string;
  isAvailable: boolean;
}

type StaffTab = "TABLES" | "READY" | "RESERVATIONS" | "STOCK";
type SheetMode = "SUMMARY" | "ORDER" | "TRANSFER" | "SPLIT" | "PAY";
type PaymentMethod = "CASH" | "CARD" | "QR";

const ITEM_STATUS_VI: Record<string, { label: string; cls: string }> = {
  WAIT_CONFIRM: { label: "Chờ PV xác nhận", cls: "bg-[#EFF6FF] text-[#1D4ED8]" },
  QUEUED: { label: "Chờ bếp nấu", cls: "bg-[#FFF1F2] text-foodgo-red" },
  COOKING: { label: "Đang nấu", cls: "bg-[#FFFBEB] text-[#B45309]" },
  READY: { label: "Bếp XONG", cls: "bg-[#DBEAFE] text-[#1D4ED8]" },
  DELIVERED: { label: "Đã bưng ra", cls: "bg-[#ECFDF5] text-[#059669]" },
  CANCELLED: { label: "Đã hủy", cls: "bg-[#F1F5F9] text-[#64748B] line-through" },
};

const QUICK_NOTES = ["Không hành", "Ít cay", "Không cay", "Ít đá", "Lên sau", "Không rau thơm"];

const AREA_LABELS: Record<string, string> = {
  INDOOR: "Trong nhà",
  OUTDOOR: "Sân vườn",
  VIP: "VIP",
};

export default function StaffMobileAppPage() {
  const router = useRouter();
  const { config: siteConfig } = useSiteConfig();

  const [user, setUser] = useState<SessionUser | null>(null);
  const [checking, setChecking] = useState(true);

  const [branchCode, setBranchCode] = useState("CS1");
  const [tab, setTab] = useState<StaffTab>("TABLES");
  const [areaFilter, setAreaFilter] = useState<string>("ALL");

  const [tables, setTables] = useState<TableRow[]>([]);
  const [orders, setOrders] = useState<ActiveOrderRow[]>([]);
  const [reservations, setReservations] = useState<ReservationRow[]>([]);
  const [menuItems, setMenuItems] = useState<MenuItemRow[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [toast, setToast] = useState<{ ok: boolean; text: string } | null>(null);

  // Selected Table Bottom Sheet State
  const [selectedTableId, setSelectedTableId] = useState<number | null>(null);
  const [sheetMode, setSheetMode] = useState<SheetMode>("SUMMARY");
  const [draftCart, setDraftCart] = useState<
    Record<number, { item: MenuItemRow; qty: number; note: string }>
  >({});
  const [menuQuery, setMenuQuery] = useState("");
  const [menuCat, setMenuCat] = useState("ALL");
  const [orderAllergenNote, setOrderAllergenNote] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("CASH");
  const [splitItemIds, setSplitItemIds] = useState<number[]>([]);
  const [busyAction, setBusyAction] = useState(false);
  const [stockQuery, setStockQuery] = useState("");

  const flash = useCallback((text: string, ok = true) => {
    setToast({ ok, text });
    window.setTimeout(() => setToast(null), 3200);
  }, []);

  useEffect(() => {
    fetch("/api/auth/me")
      .then((r) => r.json())
      .then((d) => {
        if (!d.user || !["STAFF", "MANAGER", "ADMIN"].includes(d.user.role)) {
          if (d.user?.role === "CHEF") {
            router.replace("/kitchen");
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
      const [tRes, oRes, rRes, mRes] = await Promise.all([
        fetch(`/api/admin/tables${qs}`),
        fetch(`/api/orders${qs}`),
        fetch(`/api/reservations${qs}`),
        fetch("/api/admin/menu"),
      ]);
      if (tRes.ok) setTables((await tRes.json()).tables ?? []);
      if (oRes.ok) setOrders((await oRes.json()).orders ?? []);
      if (rRes.ok) setReservations((await rRes.json()).reservations ?? []);
      if (mRes.ok) {
        const raw = (await mRes.json()).items ?? [];
        setMenuItems(
          raw.map(
            (m: {
              id: number;
              name: string;
              price: number;
              isAvailable: boolean;
              category?: { name: string; slug: string };
              categoryName?: string;
              categorySlug?: string;
            }) => ({
              id: m.id,
              name: m.name,
              price: m.price,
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
    const timer = window.setInterval(loadAll, 6000);
    return () => window.clearInterval(timer);
  }, [loadAll]);

  const selectedTable = useMemo(
    () => tables.find((t) => t.id === selectedTableId) ?? null,
    [tables, selectedTableId]
  );

  const waitingConfirmOrders = useMemo(
    () =>
      orders.filter(
        (o) =>
          ["PENDING", "PREPARING"].includes(o.status) &&
          (o.confirmedByStaff === false || o.items.some((i) => i.itemStatus === "WAIT_CONFIRM"))
      ),
    [orders]
  );

  const readyToDeliverItems = useMemo(() => {
    const list: { order: ActiveOrderRow; item: OrderItemRow }[] = [];
    for (const o of orders) {
      if (["CANCELLED", "COMPLETED"].includes(o.status)) continue;
      for (const it of o.items) {
        if (it.itemStatus === "READY") list.push({ order: o, item: it });
      }
    }
    return list;
  }, [orders]);

  const readyOrders = useMemo(
    () => orders.filter((o) => o.status === "SERVED"),
    [orders]
  );

  const serviceCalls = useMemo(
    () =>
      orders.filter(
        (o) =>
          ["PENDING", "PREPARING", "SERVED"].includes(o.status) &&
          o.note.includes("Phục vụ bàn")
      ),
    [orders]
  );

  const pendingReservations = useMemo(
    () =>
      reservations.filter((r) => ["PENDING", "CONFIRMED", "CHECKED_IN"].includes(r.status)),
    [reservations]
  );

  const tableCounts = useMemo(() => {
    let free = 0;
    let occupied = 0;
    let reserved = 0;
    let cleaning = 0;
    for (const t of tables) {
      if (t.status === "CLEANING") cleaning++;
      else if (t.status === "OCCUPIED" || t.orders.length > 0) occupied++;
      else if (t.reservations.length > 0) reserved++;
      else if (t.status === "AVAILABLE") free++;
    }
    return { free, occupied, reserved, cleaning };
  }, [tables]);

  const filteredTables = useMemo(() => {
    return tables.filter((t) => {
      if (areaFilter === "CLEANING") return t.status === "CLEANING";
      if (areaFilter === "OCCUPIED") return t.status === "OCCUPIED" || t.orders.length > 0;
      if (areaFilter !== "ALL" && t.area !== areaFilter) return false;
      return true;
    });
  }, [tables, areaFilter]);

  const menuCategories = useMemo(() => {
    const map = new Map<string, string>();
    for (const m of menuItems) map.set(m.categorySlug, m.categoryName);
    return [...map.entries()];
  }, [menuItems]);

  const filteredMenu = useMemo(() => {
    const q = normalizeVietnamese(menuQuery);
    return menuItems.filter((m) => {
      if (!m.isAvailable) return false;
      if (menuCat !== "ALL" && m.categorySlug !== menuCat) return false;
      if (q && !normalizeVietnamese(m.name).includes(q)) return false;
      return true;
    });
  }, [menuItems, menuCat, menuQuery]);

  const draftList = Object.values(draftCart);
  const draftTotal = draftList.reduce((s, d) => s + d.item.price * d.qty, 0);
  const draftQtyCount = draftList.reduce((s, d) => s + d.qty, 0);

  const openTableSheet = (table: TableRow) => {
    setSelectedTableId(table.id);
    setSheetMode("SUMMARY");
    setDraftCart({});
    setMenuQuery("");
    setMenuCat("ALL");
    setOrderAllergenNote("");
    setPaymentMethod("CASH");
  };

  const adjustDraft = (item: MenuItemRow, delta: number) => {
    setDraftCart((prev) => {
      const cur = prev[item.id];
      const nextQty = (cur?.qty ?? 0) + delta;
      if (nextQty <= 0) {
        const copy = { ...prev };
        delete copy[item.id];
        return copy;
      }
      return {
        ...prev,
        [item.id]: { item, qty: nextQty, note: cur?.note ?? "" },
      };
    });
  };

  const toggleDraftNote = (itemId: number, tag: string) => {
    setDraftCart((prev) => {
      const cur = prev[itemId];
      if (!cur) return prev;
      const parts = cur.note
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
      const exists = parts.includes(tag);
      const next = exists ? parts.filter((p) => p !== tag) : [...parts, tag];
      return {
        ...prev,
        [itemId]: { ...cur, note: next.join(", ") },
      };
    });
  };

  const submitStaffOrder = async () => {
    if (!selectedTable || draftList.length === 0) return;
    setBusyAction(true);
    try {
      const res = await fetch("/api/staff/orders/append", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tableId: selectedTable.id,
          allergenNote: orderAllergenNote,
          items: draftList.map((d) => ({
            menuItemId: d.item.id,
            quantity: d.qty,
            itemNote: d.note,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        flash(data.error || "Không thể gửi món xuống bếp.", false);
        return;
      }
      flash(
        data.appended
          ? `Đã gọi thêm ${draftQtyCount} món cho ${selectedTable.tableCode} → chuyển xuống bếp!`
          : `Đã mở ${selectedTable.tableCode} & gửi ${draftQtyCount} món xuống bếp!`
      );
      setDraftCart({});
      setSheetMode("SUMMARY");
      await loadAll();
    } finally {
      setBusyAction(false);
    }
  };

  const handleTransferTable = async (toTableId: number) => {
    if (!selectedTable) return;
    setBusyAction(true);
    try {
      const res = await fetch("/api/staff/tables/transfer", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fromTableId: selectedTable.id,
          toTableId,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        flash(data.error || "Không thể chuyển/gộp bàn.", false);
        return;
      }
      flash(
        data.mode === "MERGED"
          ? `Đã gộp ${data.fromTableCode} vào ${data.toTableCode}!`
          : `Đã chuyển khách từ ${data.fromTableCode} sang ${data.toTableCode}!`
      );
      setSelectedTableId(toTableId);
      setSheetMode("SUMMARY");
      await loadAll();
    } finally {
      setBusyAction(false);
    }
  };

  const handleCheckoutOrder = async (orderId: number, method: PaymentMethod) => {
    setBusyAction(true);
    try {
      const res = await fetch(`/api/admin/orders/${orderId}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: "COMPLETED",
          paymentMethod: method,
          markTableCleaning: true,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        flash(data.error || "Chỉ chốt thu tiền khi Bếp đã báo xong món.", false);
        return;
      }
      const methodVi = method === "CASH" ? "Tiền mặt" : method === "CARD" ? "Thẻ" : "QR";
      flash(`Đã thu tiền (${methodVi}) xong — bàn chuyển sang Chờ dọn!`);
      setSelectedTableId(null);
      await loadAll();
    } finally {
      setBusyAction(false);
    }
  };

  const handleTableStatus = async (
    tableId: number,
    status: "AVAILABLE" | "OCCUPIED" | "CLEANING"
  ) => {
    setBusyAction(true);
    try {
      const res = await fetch(`/api/admin/tables/${tableId}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      if (!res.ok) {
        flash("Không thể cập nhật trạng thái bàn.", false);
        return;
      }
      flash(
        status === "AVAILABLE"
          ? "Bàn đã dọn sạch — sẵn sàng đón khách!"
          : status === "CLEANING"
            ? "Đã chuyển bàn sang Chờ dọn."
            : "Đã mở bàn."
      );
      setSelectedTableId(null);
      await loadAll();
    } finally {
      setBusyAction(false);
    }
  };

  const handleReservationStatus = async (id: number, status: string) => {
    setBusyAction(true);
    try {
      const res = await fetch(`/api/admin/reservations/${id}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      if (!res.ok) {
        flash("Không thể cập nhật lịch đặt bàn.", false);
        return;
      }
      flash(
        status === "CHECKED_IN"
          ? "Đã xếp khách vào bàn (Check-in)!"
          : status === "CONFIRMED"
            ? "Đã xác nhận lịch đặt bàn."
            : "Đã hủy lịch đặt bàn."
      );
      await loadAll();
    } finally {
      setBusyAction(false);
    }
  };

  const handleConfirmStep4Order = async (orderId: number) => {
    setBusyAction(true);
    try {
      const res = await fetch(`/api/staff/orders/${orderId}/confirm`, {
        method: "POST",
      });
      const data = await res.json();
      if (!res.ok) {
        flash(data.error || "Không thể xác nhận gửi bếp.", false);
        return;
      }
      flash("Đã xác nhận đơn (Bước 4) — món đã đẩy thẳng xuống Bếp & Quầy Bar!");
      await loadAll();
    } finally {
      setBusyAction(false);
    }
  };

  const handleUpdateDishItem = async (
    itemId: number,
    itemStatus: "DELIVERED" | "CANCELLED",
    cancelReason?: string
  ) => {
    setBusyAction(true);
    try {
      const res = await fetch(`/api/orders/items/${itemId}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ itemStatus, cancelReason }),
      });
      const data = await res.json();
      if (!res.ok) {
        flash(data.error || "Không thể cập nhật món.", false);
        return;
      }
      if (data.requiresManagerApproval) {
        flash("Món đã nấu — đã gửi yêu cầu sang Quản lý chi nhánh duyệt hủy!");
      } else if (itemStatus === "DELIVERED") {
        flash("Đã xác nhận mang món ra bàn!");
      } else {
        flash("Đã hủy món chưa nấu và trừ khỏi hóa đơn bàn.");
      }
      await loadAll();
    } finally {
      setBusyAction(false);
    }
  };

  const handleSplitTable = async (toTableId: number) => {
    if (!selectedTable || splitItemIds.length === 0) return;
    setBusyAction(true);
    try {
      const res = await fetch("/api/staff/tables/split", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fromTableId: selectedTable.id,
          toTableId,
          itemIds: splitItemIds,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        flash(data.error || "Không thể tách món sang bàn mới.", false);
        return;
      }
      flash(`Đã tách ${splitItemIds.length} món sang bàn mới thành công!`);
      setSplitItemIds([]);
      setSheetMode("SUMMARY");
      await loadAll();
    } finally {
      setBusyAction(false);
    }
  };

  const handleToggleStock = async (item: MenuItemRow) => {
    const res = await fetch(`/api/admin/menu/${item.id}/availability`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isAvailable: !item.isAvailable }),
    });
    if (res.ok) {
      flash(
        !item.isAvailable
          ? `Đã mở bán lại "${item.name}".`
          : `Đã khóa tạm hết "${item.name}" trên toàn hệ thống.`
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
      <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center text-sm font-bold text-[#64748B]">
        Đang mở App Phục vụ SmartDine...
      </div>
    );
  }

  const readyBadgeCount =
    waitingConfirmOrders.length + readyToDeliverItems.length + serviceCalls.length;
  const activeOrderOnSelected = selectedTable?.orders[0] ?? null;

  return (
    <div className="min-h-screen bg-[#EEF2F6] flex justify-center">
      <div className="w-full max-w-[540px] min-h-screen bg-[#F8FAFC] shadow-xl flex flex-col relative pb-20">
        {/* Sticky Mobile App Top Header */}
        <header className="sticky top-0 z-30 bg-foodgo-gradient text-pure-white px-4 py-3 shadow-md">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-pure-white/20 flex items-center justify-center shrink-0">
                <UtensilsCrossed className="w-4 h-4" />
              </div>
              <div className="min-w-0 leading-tight">
                <p className="font-extrabold text-sm truncate">SmartDine Phục vụ</p>
                <p className="text-[11px] text-pure-white/85 truncate">{user.fullName}</p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {user.role === "ADMIN" ? (
                <select
                  value={branchCode}
                  onChange={(e) => setBranchCode(e.target.value)}
                  aria-label="Chọn chi nhánh làm việc"
                  className="h-8 px-2 rounded-lg bg-pure-white text-[#0F172A] text-xs font-extrabold focus:outline-none"
                >
                  {siteConfig.branches.map((b) => (
                    <option key={b.code} value={b.code}>
                      {b.code}
                    </option>
                  ))}
                </select>
              ) : (
                <span className="h-8 px-2.5 rounded-lg bg-pure-white/20 text-pure-white text-xs font-extrabold inline-flex items-center">
                  {branchCode}
                </span>
              )}

              <button
                type="button"
                onClick={loadAll}
                aria-label="Làm mới"
                className="w-8 h-8 rounded-lg bg-pure-white/20 flex items-center justify-center"
              >
                <RefreshCw className={`w-4 h-4 ${refreshing ? "animate-spin" : ""}`} />
              </button>

              {user.role === "ADMIN" && (
                <Link
                  href="/admin"
                  className="px-2.5 h-8 rounded-lg bg-pure-white/20 text-[11px] font-bold inline-flex items-center"
                >
                  Admin
                </Link>
              )}

              <button
                type="button"
                onClick={handleLogout}
                aria-label="Đăng xuất"
                className="w-8 h-8 rounded-lg bg-pure-white/20 flex items-center justify-center"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          </div>
        </header>

        {/* Live Toast */}
        {toast && (
          <div className="px-3 pt-2.5">
            <div
              className={`rounded-xl px-3.5 py-2.5 text-xs font-bold flex items-center gap-2 shadow-sm ${
                toast.ok
                  ? "bg-[#ECFDF5] border border-[#A7F3D0] text-[#065F46]"
                  : "bg-[#FEF2F2] border border-[#FECACA] text-foodgo-red"
              }`}
            >
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{toast.text}</span>
            </div>
          </div>
        )}

        {/* MAIN CONTENT */}
        <main className="flex-1 p-3.5 space-y-3.5">
          {/* ===============================================================
              TAB 1: SƠ ĐỒ BÀN 4 TRẠNG THÁI (TRỐNG / ĐANG DÙNG / ĐÃ ĐẶT / CHỜ DỌN)
          =============================================================== */}
          {tab === "TABLES" && (
            <>
              {/* 4-Status Live Counters */}
              <div className="grid grid-cols-4 gap-2 text-center">
                <div className="rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] py-2 px-1">
                  <p className="text-base font-black text-[#059669] tabular-nums">{tableCounts.free}</p>
                  <p className="text-[10px] font-bold text-[#065F46]">Trống</p>
                </div>
                <div className="rounded-xl bg-[#FFF1F2] border border-[#FECDD3] py-2 px-1">
                  <p className="text-base font-black text-foodgo-red tabular-nums">{tableCounts.occupied}</p>
                  <p className="text-[10px] font-bold text-[#9F1239]">Đang dùng</p>
                </div>
                <div className="rounded-xl bg-[#FFFBEB] border border-[#FDE68A] py-2 px-1">
                  <p className="text-base font-black text-[#D97706] tabular-nums">{tableCounts.reserved}</p>
                  <p className="text-[10px] font-bold text-[#92400E]">Đã đặt</p>
                </div>
                <div className="rounded-xl bg-[#F5F3FF] border border-[#DDD6FE] py-2 px-1">
                  <p className="text-base font-black text-[#7C3AED] tabular-nums">{tableCounts.cleaning}</p>
                  <p className="text-[10px] font-bold text-[#5B21B6]">Chờ dọn</p>
                </div>
              </div>

              {/* Area Filter Pills */}
              <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                {[
                  { k: "ALL", l: "Tất cả" },
                  { k: "INDOOR", l: "Trong nhà" },
                  { k: "OUTDOOR", l: "Sân vườn" },
                  { k: "VIP", l: "VIP" },
                  { k: "OCCUPIED", l: "Đang dùng" },
                  { k: "CLEANING", l: "Chờ dọn" },
                ].map((f) => (
                  <button
                    key={f.k}
                    type="button"
                    onClick={() => setAreaFilter(f.k)}
                    className={`px-3.5 h-8 rounded-full text-xs font-bold whitespace-nowrap transition-colors ${
                      areaFilter === f.k
                        ? "bg-[#0F172A] text-pure-white"
                        : "bg-pure-white border border-[#E2E8F0] text-[#475569]"
                    }`}
                  >
                    {f.l}
                  </button>
                ))}
              </div>

              {/* Big Thumb-Friendly Table Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {filteredTables.map((tb) => {
                  const ord = tb.orders[0];
                  const upcomingRes = tb.reservations[0];
                  const isCleaning = tb.status === "CLEANING";
                  const isOccupied = !isCleaning && (tb.status === "OCCUPIED" || Boolean(ord));
                  const isReserved = !isCleaning && !isOccupied && Boolean(upcomingRes);
                  const isServedReady = Boolean(ord?.items.some((i) => i.itemStatus === "READY"));

                  const cardTone = isCleaning
                    ? "bg-[#F5F3FF] border-[#C4B5FD]"
                    : isOccupied
                      ? isServedReady
                        ? "bg-[#EFF6FF] border-[#60A5FA]"
                        : "bg-[#FFF1F2] border-[#FDA4AF]"
                      : isReserved
                        ? "bg-[#FFFBEB] border-[#FCD34D]"
                        : "bg-pure-white border-[#D1FAE5]";

                  const badgeTone = isCleaning
                    ? "bg-[#7C3AED] text-pure-white"
                    : isOccupied
                      ? isServedReady
                        ? "bg-[#2563EB] text-pure-white"
                        : "bg-foodgo-red text-pure-white"
                      : isReserved
                        ? "bg-[#D97706] text-pure-white"
                        : "bg-[#10B981] text-pure-white";

                  const badgeLabel = isCleaning
                    ? "Chờ dọn"
                    : isOccupied
                      ? isServedReady
                        ? "Món xong!"
                        : ord?.status === "PREPARING"
                          ? "Đang nấu"
                          : "Đang dùng"
                      : isReserved
                        ? "Đã đặt"
                        : "Trống";

                  return (
                    <button
                      key={tb.id}
                      type="button"
                      onClick={() => openTableSheet(tb)}
                      className={`rounded-2xl border-2 p-3 text-left transition-transform active:scale-95 flex flex-col justify-between min-h-[108px] shadow-sm ${cardTone}`}
                    >
                      <div className="flex items-start justify-between gap-1">
                        <span className="text-base font-black text-[#0F172A] leading-none">
                          {tb.tableCode}
                        </span>
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${badgeTone}`}>
                          {badgeLabel}
                        </span>
                      </div>

                      <div className="mt-2 space-y-0.5">
                        <p className="text-[11px] font-semibold text-[#475569] truncate">
                          {tb.capacity} ghế · {AREA_LABELS[tb.area] ?? tb.area}
                        </p>
                        {ord ? (
                          <p className="text-xs font-black text-foodgo-red tabular-nums">
                            {formatVnd(ord.totalAmount)} ({ord.items.filter((i) => i.itemStatus !== "CANCELLED").reduce((s, i) => s + i.quantity, 0)} món)
                          </p>
                        ) : upcomingRes ? (
                          <p className="text-[11px] font-bold text-[#92400E] truncate">
                            {new Date(upcomingRes.startTime).toLocaleTimeString("vi-VN", {
                              hour: "2-digit",
                              minute: "2-digit",
                            })}{" "}
                            · {upcomingRes.customerName}
                          </p>
                        ) : isOccupied ? (
                          <p className="text-[11px] font-bold text-foodgo-red">Đang dùng (Chưa gọi món)</p>
                        ) : isCleaning ? (
                          <p className="text-[11px] font-bold text-[#6D28D9]">Chạm báo đã dọn</p>
                        ) : (
                          <p className="text-[11px] font-semibold text-[#059669]">Chạm mở bàn</p>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </>
          )}

          {/* ===============================================================
              TAB 2: BƯỚC 4 XÁC NHẬN ĐƠN KHÁCH & MÓN BẾP XONG CẦN BƯNG RA
          =============================================================== */}
          {tab === "READY" && (
            <div className="space-y-3.5">
              {/* STEP 4 GATE: CUSTOMER ORDERS WAITING STAFF CONFIRMATION */}
              {waitingConfirmOrders.length > 0 && (
                <div className="rounded-2xl bg-[#EFF6FF] border-2 border-[#3B82F6] p-3.5 space-y-2.5">
                  <p className="text-xs font-black text-[#1D4ED8] flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4" /> Bước 4: Đơn khách mới — Chờ Phục vụ xác nhận ({waitingConfirmOrders.length})
                  </p>
                  <p className="text-[11px] font-semibold text-[#1E40AF]">
                    Món CHỈ xuống bếp sau khi bạn đối chiếu với khách tại bàn rồi bấm Xác nhận (chống đơn phá).
                  </p>
                  {waitingConfirmOrders.map((ord) => (
                    <div
                      key={ord.id}
                      className="rounded-xl bg-pure-white border border-[#BFDBFE] p-3 space-y-2 text-xs"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-black text-[#0F172A]">
                          {ord.table ? `Bàn ${ord.table.tableCode}` : "Mang về"} · {ord.orderCode}
                        </span>
                        <span className="font-extrabold text-foodgo-red tabular-nums">
                          {formatVnd(ord.totalAmount)}
                        </span>
                      </div>
                      <ul className="space-y-0.5 text-[#334155]">
                        {ord.items
                          .filter((i) => i.itemStatus !== "CANCELLED")
                          .map((it) => (
                            <li key={it.id}>
                              <strong>{it.quantity}×</strong> {it.itemNameSnapshot}
                              {it.itemNote ? ` (${it.itemNote})` : ""}
                            </li>
                          ))}
                      </ul>
                      <div className="grid grid-cols-3 gap-1.5 pt-1">
                        <button
                          type="button"
                          disabled={busyAction}
                          onClick={() => handleConfirmStep4Order(ord.id)}
                          className="col-span-2 h-10 rounded-xl bg-[#2563EB] text-pure-white font-extrabold"
                        >
                          ✓ Xác nhận — Gửi bếp ngay
                        </button>
                        <button
                          type="button"
                          disabled={busyAction}
                          onClick={async () => {
                            setBusyAction(true);
                            try {
                              const r = await fetch(`/api/admin/orders/${ord.id}/status`, {
                                method: "PATCH",
                                headers: { "Content-Type": "application/json" },
                                body: JSON.stringify({
                                  status: "CANCELLED",
                                  cancelReason: "Phục vụ từ chối đơn chưa xác nhận",
                                }),
                              });
                              if (r.ok) {
                                flash("Đã hủy đơn chưa xác nhận.");
                                await loadAll();
                              }
                            } finally {
                              setBusyAction(false);
                            }
                          }}
                          className="h-10 rounded-xl border border-[#FECACA] text-foodgo-red font-bold"
                        >
                          Từ chối
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* PER-DISH READY TO DELIVER FROM KITCHEN / BAR */}
              {readyToDeliverItems.length > 0 && (
                <div className="space-y-2">
                  <h2 className="text-sm font-black text-[#0F172A] flex items-center gap-1.5">
                    <ChefHat className="w-4 h-4 text-[#059669]" /> Từng món Bếp/Bar vừa XONG — Mang ra bàn ({readyToDeliverItems.length})
                  </h2>
                  {readyToDeliverItems.map(({ order: ord, item: it }) => (
                    <div
                      key={it.id}
                      className="rounded-2xl bg-pure-white border-2 border-[#A7F3D0] p-3 flex items-center justify-between gap-3 shadow-sm"
                    >
                      <div className="min-w-0">
                        <span className="inline-block px-2 py-0.5 rounded-full bg-[#059669] text-pure-white text-[10px] font-black">
                          {ord.table ? `Bàn ${ord.table.tableCode}` : "Mang về"}
                        </span>
                        <p className="text-sm font-black text-[#0F172A] mt-1">
                          {it.quantity}× {it.itemNameSnapshot}
                        </p>
                        {it.itemNote && (
                          <p className="text-[11px] font-bold text-[#B45309]">Ghi chú: {it.itemNote}</p>
                        )}
                      </div>
                      <button
                        type="button"
                        disabled={busyAction}
                        onClick={() => handleUpdateDishItem(it.id, "DELIVERED")}
                        className="shrink-0 px-3.5 h-10 rounded-xl bg-[#059669] text-pure-white text-xs font-extrabold"
                      >
                        ✓ Đã phục vụ
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {serviceCalls.length > 0 && (
                <div className="rounded-2xl bg-[#FFFBEB] border border-[#FCD34D] p-3.5 space-y-2">
                  <p className="text-xs font-black text-[#B45309] flex items-center gap-1.5">
                    <Bell className="w-4 h-4" /> Khách đang gọi phục vụ ({serviceCalls.length})
                  </p>
                  {serviceCalls.map((o) => (
                    <div
                      key={o.id}
                      className="rounded-xl bg-pure-white p-2.5 border border-[#FDE68A] text-xs"
                    >
                      <p className="font-extrabold text-[#0F172A]">
                        Bàn {o.table?.tableCode ?? "Mang về"} · {o.orderCode}
                      </p>
                      <p className="text-[#92400E] mt-0.5">{o.note}</p>
                    </div>
                  ))}
                </div>
              )}

              <h2 className="text-sm font-black text-[#0F172A] flex items-center gap-1.5">
                <ChefHat className="w-4 h-4 text-[#2563EB]" /> Món Bếp báo XONG — Bưng ra &amp; Thu tiền ({readyOrders.length})
              </h2>

              {readyOrders.length === 0 ? (
                <div className="rounded-2xl bg-pure-white border border-[#E2E8F0] p-8 text-center text-xs text-[#64748B]">
                  Hiện chưa có đơn nào bếp vừa báo xong.
                </div>
              ) : (
                readyOrders.map((ord) => (
                  <div
                    key={ord.id}
                    className="rounded-2xl bg-pure-white border-2 border-[#BFDBFE] p-4 space-y-3 shadow-sm"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <span className="inline-block px-2.5 py-0.5 rounded-full bg-[#2563EB] text-pure-white text-xs font-black">
                          {ord.table ? `Bàn ${ord.table.tableCode}` : "Mang về"}
                        </span>
                        <span className="ml-2 text-xs font-bold text-[#64748B]">{ord.orderCode}</span>
                      </div>
                      <span className="text-base font-black text-foodgo-red tabular-nums">
                        {formatVnd(ord.totalAmount)}
                      </span>
                    </div>

                    <ul className="space-y-1 text-xs bg-[#F8FAFC] rounded-xl p-2.5">
                      {ord.items.map((it) => (
                        <li key={it.id} className="flex justify-between gap-2">
                          <span className="font-bold text-[#0F172A]">
                            {it.quantity} × {it.itemNameSnapshot}
                            {it.itemNote ? (
                              <span className="text-[#D97706] font-semibold"> ({it.itemNote})</span>
                            ) : null}
                          </span>
                          <span className="text-[#64748B] tabular-nums">
                            {formatVnd(it.unitPriceSnapshot * it.quantity)}
                          </span>
                        </li>
                      ))}
                    </ul>

                    <div className="grid grid-cols-3 gap-1.5">
                      {(
                        [
                          { k: "CASH", l: "Tiền mặt", icon: Wallet },
                          { k: "QR", l: "Chuyển QR", icon: QrCode },
                          { k: "CARD", l: "Thẻ", icon: CreditCard },
                        ] as const
                      ).map((pm) => {
                        const Icon = pm.icon;
                        return (
                          <button
                            key={pm.k}
                            type="button"
                            disabled={busyAction}
                            onClick={() => handleCheckoutOrder(ord.id, pm.k)}
                            className="h-10 rounded-xl bg-[#059669] hover:bg-[#047857] text-pure-white text-xs font-extrabold inline-flex items-center justify-center gap-1 active:scale-95"
                          >
                            <Icon className="w-3.5 h-3.5" />
                            <span>{pm.l}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {/* ===============================================================
              TAB 3: LỊCH ĐẶT BÀN — LỄ TÂN 1 CHẠM XẾP BÀN (CHECK-IN)
          =============================================================== */}
          {tab === "RESERVATIONS" && (
            <div className="space-y-2.5">
              <h2 className="text-sm font-black text-[#0F172A]">
                Lịch đặt bàn chi nhánh {branchCode} ({pendingReservations.length})
              </h2>
              {pendingReservations.length === 0 ? (
                <div className="rounded-2xl bg-pure-white border border-[#E2E8F0] p-8 text-center text-xs text-[#64748B]">
                  Chưa có khách đặt bàn sắp tới tại {branchCode}.
                </div>
              ) : (
                pendingReservations.map((r) => (
                  <div
                    key={r.id}
                    className="rounded-2xl bg-pure-white border border-[#E2E8F0] p-3.5 space-y-2.5 shadow-sm text-xs"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-black text-[#0F172A] text-sm">
                          {r.table.tableCode} · {r.guestCount} khách
                        </p>
                        <p className="text-[#475569] font-semibold">
                          {new Date(r.startTime).toLocaleDateString("vi-VN")}{" "}
                          {new Date(r.startTime).toLocaleTimeString("vi-VN", {
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </p>
                      </div>
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold ${
                          r.status === "CHECKED_IN"
                            ? "bg-[#ECFDF5] text-[#059669]"
                            : r.status === "CONFIRMED"
                              ? "bg-[#FFFBEB] text-[#B45309]"
                              : "bg-[#FFF1F2] text-foodgo-red"
                        }`}
                      >
                        {r.status === "CHECKED_IN"
                          ? "Đã vào bàn"
                          : r.status === "CONFIRMED"
                            ? "Đã xác nhận"
                            : "Chờ xác nhận"}
                      </span>
                    </div>

                    <div className="flex items-center justify-between text-[#334155]">
                      <span className="font-bold">{r.customerName}</span>
                      <a
                        href={`tel:${r.customerPhone}`}
                        className="inline-flex items-center gap-1 font-extrabold text-foodgo-red"
                      >
                        <Phone className="w-3.5 h-3.5" /> {r.customerPhone}
                      </a>
                    </div>
                    {r.note && <p className="text-[11px] text-[#64748B]">{r.note}</p>}

                    {r.status !== "CHECKED_IN" && (
                      <div className="grid grid-cols-3 gap-1.5 pt-1">
                        {r.status === "PENDING" && (
                          <button
                            type="button"
                            disabled={busyAction}
                            onClick={() => handleReservationStatus(r.id, "CONFIRMED")}
                            className="h-9 rounded-xl bg-[#0F172A] text-pure-white font-bold"
                          >
                            Xác nhận
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={busyAction}
                          onClick={() => handleReservationStatus(r.id, "CHECKED_IN")}
                          className={`h-9 rounded-xl bg-[#059669] text-pure-white font-extrabold ${
                            r.status === "CONFIRMED" ? "col-span-2" : ""
                          }`}
                        >
                          Xếp vào bàn
                        </button>
                        <button
                          type="button"
                          disabled={busyAction}
                          onClick={() => handleReservationStatus(r.id, "CANCELLED")}
                          className="h-9 rounded-xl border border-[#E2E8F0] text-[#64748B] font-bold"
                        >
                          Hủy
                        </button>
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          )}

          {/* ===============================================================
              TAB 4: BÁO HẾT MÓN 1 CHẠM
          =============================================================== */}
          {tab === "STOCK" && (
            <div className="space-y-3">
              <div className="relative">
                <Search className="w-4 h-4 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  value={stockQuery}
                  onChange={(e) => setStockQuery(e.target.value)}
                  placeholder="Tìm nhanh tên món để bật/tắt..."
                  className="w-full h-10 pl-9 pr-3 rounded-xl bg-pure-white border border-[#E2E8F0] text-xs font-semibold"
                />
              </div>
              <div className="space-y-2">
                {menuItems
                  .filter(
                    (m) =>
                      !stockQuery.trim() ||
                      normalizeVietnamese(m.name).includes(normalizeVietnamese(stockQuery))
                  )
                  .map((m) => (
                    <div
                      key={m.id}
                      className="rounded-xl bg-pure-white border border-[#E2E8F0] p-3 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-extrabold text-[#0F172A] truncate">{m.name}</p>
                        <p className="text-[11px] text-[#64748B]">
                          {m.categoryName} · {formatVnd(m.price)}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleToggleStock(m)}
                        className={`px-3.5 h-8 rounded-full text-xs font-extrabold shrink-0 ${
                          m.isAvailable
                            ? "bg-[#ECFDF5] text-[#059669] border border-[#A7F3D0]"
                            : "bg-[#FEF2F2] text-foodgo-red border border-[#FECACA]"
                        }`}
                      >
                        {m.isAvailable ? "Đang bán" : "Tạm hết"}
                      </button>
                    </div>
                  ))}
              </div>
            </div>
          )}
        </main>

        {/* =================================================================
            FIXED 4-TAB BOTTOM NAVIGATION BAR (1-HAND MOBILE POS)
        ================================================================= */}
        <nav
          aria-label="Điều hướng App Phục vụ"
          className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-[540px] z-30 bg-pure-white border-t border-[#E2E8F0] px-2 py-1.5 grid grid-cols-4 gap-1 shadow-[0_-6px_20px_rgba(15,23,42,0.08)]"
        >
          {[
            { k: "TABLES" as const, l: "Sơ đồ bàn", icon: LayoutGrid, badge: 0 },
            { k: "READY" as const, l: "Xác nhận/Bưng", icon: Bell, badge: readyBadgeCount },
            { k: "RESERVATIONS" as const, l: "Đặt bàn", icon: CalendarDays, badge: pendingReservations.length },
            { k: "STOCK" as const, l: "Hết món", icon: PackageX, badge: 0 },
          ].map((item) => {
            const Icon = item.icon;
            const active = tab === item.k;
            return (
              <button
                key={item.k}
                type="button"
                onClick={() => setTab(item.k)}
                className={`relative flex flex-col items-center justify-center py-1.5 rounded-xl transition-colors ${
                  active ? "text-foodgo-red bg-[#FFF5F6]" : "text-[#64748B]"
                }`}
              >
                <Icon className="w-5 h-5" />
                <span className="text-[10px] font-extrabold mt-0.5">{item.l}</span>
                {item.badge > 0 && (
                  <span className="absolute top-1 right-3 min-w-[18px] h-[18px] px-1 rounded-full bg-foodgo-red text-pure-white text-[10px] font-black flex items-center justify-center">
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* =================================================================
            TABLE ACTION BOTTOM SHEET (OPEN / APPEND / TRANSFER / PAY / CLEAN)
        ================================================================= */}
        {selectedTable && (
          <div className="fixed inset-0 z-50 bg-black/50 flex items-end justify-center">
            <div className="w-full max-w-[540px] max-h-[90vh] bg-pure-white rounded-t-[26px] flex flex-col overflow-hidden shadow-2xl">
              {/* Sheet Header */}
              <div className="px-4 py-3.5 border-b border-[#E8ECF0] flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-base font-black text-[#0F172A] flex items-center gap-2">
                    <MapPin className="w-4 h-4 text-foodgo-red" />
                    <span>
                      Bàn {selectedTable.tableCode} ({selectedTable.capacity} ghế)
                    </span>
                  </h3>
                  <p className="text-[11px] text-[#64748B]">
                    {selectedTable.label} · Chi nhánh {selectedTable.branchCode}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedTableId(null)}
                  className="w-8 h-8 rounded-full bg-[#F1F5F9] flex items-center justify-center text-[#475569]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Sheet Body */}
              <div className="flex-1 overflow-y-auto p-4 space-y-3.5 text-xs">
                {sheetMode === "SUMMARY" && (
                  <>
                    {selectedTable.status === "CLEANING" ? (
                      <div className="rounded-2xl bg-[#F5F3FF] border border-[#DDD6FE] p-5 text-center space-y-3">
                        <Sparkles className="w-8 h-8 text-[#7C3AED] mx-auto" />
                        <p className="text-sm font-black text-[#5B21B6]">
                          Bàn {selectedTable.tableCode} đang chờ dọn sau khi khách thanh toán
                        </p>
                        <button
                          type="button"
                          disabled={busyAction}
                          onClick={() => handleTableStatus(selectedTable.id, "AVAILABLE")}
                          className="w-full h-12 rounded-2xl bg-[#059669] text-pure-white text-sm font-extrabold inline-flex items-center justify-center gap-2"
                        >
                          <Check className="w-5 h-5" /> Đã dọn sạch — Mở đón khách mới
                        </button>
                      </div>
                    ) : activeOrderOnSelected ? (
                      <div className="space-y-3">
                        <div className="rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] p-3.5 space-y-2">
                          <div className="flex items-center justify-between">
                            <span className="font-black text-[#0F172A]">
                              Phiếu {activeOrderOnSelected.orderCode}
                            </span>
                            <span className="px-2.5 py-0.5 rounded-full bg-[#FFF1F2] text-foodgo-red font-extrabold text-[10px]">
                              {activeOrderOnSelected.status === "SERVED"
                                ? "Bếp đã ra món"
                                : activeOrderOnSelected.status === "PREPARING"
                                  ? "Bếp đang nấu"
                                  : "Chờ bếp nhận"}
                            </span>
                          </div>
                          {activeOrderOnSelected.allergenNote && (
                            <p className="rounded-lg bg-[#FEF2F2] text-foodgo-red font-bold px-2.5 py-1 text-[11px]">
                              Lưu ý dị ứng: {activeOrderOnSelected.allergenNote}
                            </p>
                          )}
                          <ul className="divide-y divide-[#E2E8F0]">
                            {activeOrderOnSelected.items.map((it) => {
                              const st = ITEM_STATUS_VI[it.itemStatus ?? "QUEUED"] ?? ITEM_STATUS_VI.QUEUED;
                              const isCancelled = it.itemStatus === "CANCELLED";
                              const pendingMgr = it.cancelApprovalStatus === "PENDING_APPROVAL";
                              return (
                                <li key={it.id} className="py-2 flex items-center justify-between gap-2">
                                  <div className="min-w-0">
                                    <div className="flex flex-wrap items-center gap-1.5">
                                      <span className={isCancelled ? "line-through text-[#94A3B8]" : ""}>
                                        <strong>{it.quantity}×</strong> {it.itemNameSnapshot}
                                      </span>
                                      <span className={`px-1.5 py-0.5 rounded text-[9px] font-extrabold ${st.cls}`}>
                                        {pendingMgr ? "Chờ QL duyệt hủy" : st.label}
                                      </span>
                                    </div>
                                    {it.itemNote && (
                                      <p className="text-[10px] text-[#D97706] font-semibold">
                                        ({it.itemNote})
                                      </p>
                                    )}
                                  </div>
                                  <div className="flex items-center gap-1.5 shrink-0">
                                    <span className="font-bold tabular-nums">
                                      {isCancelled ? "0đ" : formatVnd(it.unitPriceSnapshot * it.quantity)}
                                    </span>
                                    {it.itemStatus === "READY" && (
                                      <button
                                        type="button"
                                        disabled={busyAction}
                                        onClick={() => handleUpdateDishItem(it.id, "DELIVERED")}
                                        className="px-2 py-1 rounded-lg bg-[#059669] text-pure-white text-[10px] font-extrabold"
                                      >
                                        Bưng ra
                                      </button>
                                    )}
                                    {!isCancelled && it.itemStatus !== "DELIVERED" && !pendingMgr && (
                                      <button
                                        type="button"
                                        disabled={busyAction}
                                        onClick={() =>
                                          handleUpdateDishItem(
                                            it.id,
                                            "CANCELLED",
                                            "Khách đổi ý / Hết món"
                                          )
                                        }
                                        className="px-2 py-1 rounded-lg border border-[#FECACA] text-foodgo-red text-[10px] font-bold"
                                      >
                                        Hủy
                                      </button>
                                    )}
                                  </div>
                                </li>
                              );
                            })}
                          </ul>
                          <div className="pt-2 border-t border-dashed border-[#CBD5E1] flex justify-between text-sm font-black">
                            <span>Tạm tính</span>
                            <span className="text-foodgo-red tabular-nums">
                              {formatVnd(activeOrderOnSelected.totalAmount)}
                            </span>
                          </div>
                        </div>

                        {(activeOrderOnSelected.confirmedByStaff === false ||
                          activeOrderOnSelected.items.some((i) => i.itemStatus === "WAIT_CONFIRM")) && (
                          <button
                            type="button"
                            disabled={busyAction}
                            onClick={() => handleConfirmStep4Order(activeOrderOnSelected.id)}
                            className="w-full h-12 rounded-2xl bg-[#2563EB] text-pure-white text-sm font-extrabold"
                          >
                            ✓ Bước 4: Xác nhận đơn khách — Đẩy xuống Bếp
                          </button>
                        )}

                        <div className="grid grid-cols-3 gap-1.5">
                          <button
                            type="button"
                            onClick={() => setSheetMode("ORDER")}
                            className="h-11 rounded-2xl bg-foodgo-red text-pure-white font-extrabold inline-flex items-center justify-center gap-1 text-[11px]"
                          >
                            <Plus className="w-3.5 h-3.5" /> Gọi thêm
                          </button>
                          <button
                            type="button"
                            onClick={() => setSheetMode("TRANSFER")}
                            className="h-11 rounded-2xl bg-[#0F172A] text-pure-white font-extrabold inline-flex items-center justify-center gap-1 text-[11px]"
                          >
                            <ArrowLeftRight className="w-3.5 h-3.5" /> Chuyển/Gộp
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setSplitItemIds([]);
                              setSheetMode("SPLIT");
                            }}
                            className="h-11 rounded-2xl border border-[#CBD5E1] bg-pure-white text-[#0F172A] font-extrabold text-[11px]"
                          >
                            Tách bàn
                          </button>
                        </div>

                        <button
                          type="button"
                          onClick={() => setSheetMode("PAY")}
                          className="w-full h-12 rounded-2xl bg-[#059669] text-pure-white text-sm font-extrabold inline-flex items-center justify-center gap-2"
                        >
                          <Wallet className="w-4 h-4" /> Tạm tính &amp; Thanh toán (
                          {formatVnd(activeOrderOnSelected.totalAmount)})
                        </button>
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {selectedTable.reservations[0] && (
                          <div className="rounded-2xl bg-[#FFFBEB] border border-[#FCD34D] p-3.5 space-y-2">
                            <p className="font-black text-[#92400E]">
                              Khách đã đặt: {selectedTable.reservations[0].customerName} (
                              {selectedTable.reservations[0].guestCount} khách)
                            </p>
                            <button
                              type="button"
                              disabled={busyAction}
                              onClick={() =>
                                handleReservationStatus(
                                  selectedTable.reservations[0].id,
                                  "CHECKED_IN"
                                )
                              }
                              className="w-full h-10 rounded-xl bg-[#D97706] text-pure-white font-extrabold"
                            >
                              Xác nhận khách đã tới (Check-in)
                            </button>
                          </div>
                        )}

                        <button
                          type="button"
                          onClick={() => setSheetMode("ORDER")}
                          className="w-full h-13 py-3.5 rounded-2xl bg-foodgo-red text-pure-white text-sm font-extrabold inline-flex items-center justify-center gap-2 shadow-foodgo-red"
                        >
                          <Flame className="w-5 h-5" /> Mở bàn &amp; Gọi món ngay
                        </button>

                        {selectedTable.status === "OCCUPIED" && (
                          <button
                            type="button"
                            disabled={busyAction}
                            onClick={() => handleTableStatus(selectedTable.id, "CLEANING")}
                            className="w-full h-10 rounded-xl border border-[#CBD5E1] text-[#475569] font-bold"
                          >
                            Khách đã rời — Chuyển sang Chờ dọn
                          </button>
                        )}
                      </div>
                    )}
                  </>
                )}

                {/* FAST TOUCH MENU PICKER (OPEN TABLE OR APPEND ROUND 2/3) */}
                {sheetMode === "ORDER" && (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <button
                        type="button"
                        onClick={() => setSheetMode("SUMMARY")}
                        className="font-bold text-[#64748B]"
                      >
                        ← Quay lại
                      </button>
                      <span className="font-black text-[#0F172A]">
                        {activeOrderOnSelected ? "Gọi thêm món" : "Chọn món mở bàn"}
                      </span>
                    </div>

                    <div className="relative">
                      <Search className="w-4 h-4 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        value={menuQuery}
                        onChange={(e) => setMenuQuery(e.target.value)}
                        placeholder="Tìm nhanh phở, bún, lẩu, trà đào..."
                        className="w-full h-10 pl-9 pr-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC]"
                      />
                    </div>

                    <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
                      <button
                        type="button"
                        onClick={() => setMenuCat("ALL")}
                        className={`px-3 h-7 rounded-full text-[11px] font-bold whitespace-nowrap ${
                          menuCat === "ALL"
                            ? "bg-[#0F172A] text-pure-white"
                            : "bg-[#F1F5F9] text-[#475569]"
                        }`}
                      >
                        Tất cả
                      </button>
                      {menuCategories.map(([slug, name]) => (
                        <button
                          key={slug}
                          type="button"
                          onClick={() => setMenuCat(slug)}
                          className={`px-3 h-7 rounded-full text-[11px] font-bold whitespace-nowrap ${
                            menuCat === slug
                              ? "bg-[#0F172A] text-pure-white"
                              : "bg-[#F1F5F9] text-[#475569]"
                          }`}
                        >
                          {name}
                        </button>
                      ))}
                    </div>

                    <input
                      value={orderAllergenNote}
                      onChange={(e) => setOrderAllergenNote(e.target.value)}
                      placeholder="Ghi chú dị ứng cả bàn (nếu có): VD Dị ứng đậu phộng..."
                      className="w-full h-9 px-3 rounded-xl border border-[#FECACA] bg-[#FFF5F6] text-xs"
                    />

                    <div className="space-y-2">
                      {filteredMenu.map((item) => {
                        const picked = draftCart[item.id];
                        return (
                          <div
                            key={item.id}
                            className={`rounded-xl border p-2.5 space-y-2 ${
                              picked
                                ? "border-foodgo-red bg-[#FFF5F6]"
                                : "border-[#E2E8F0] bg-pure-white"
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <div className="min-w-0">
                                <p className="font-extrabold text-[#0F172A] truncate">{item.name}</p>
                                <p className="text-[11px] font-bold text-foodgo-red tabular-nums">
                                  {formatVnd(item.price)}
                                </p>
                              </div>
                              <div className="flex items-center gap-1.5 shrink-0">
                                {picked ? (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() => adjustDraft(item, -1)}
                                      className="w-8 h-8 rounded-lg bg-[#0F172A] text-pure-white flex items-center justify-center"
                                    >
                                      <Minus className="w-3.5 h-3.5" />
                                    </button>
                                    <span className="w-6 text-center font-black tabular-nums">
                                      {picked.qty}
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() => adjustDraft(item, 1)}
                                      className="w-8 h-8 rounded-lg bg-foodgo-red text-pure-white flex items-center justify-center"
                                    >
                                      <Plus className="w-3.5 h-3.5" />
                                    </button>
                                  </>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => adjustDraft(item, 1)}
                                    className="px-3 h-8 rounded-lg bg-[#F1F5F9] hover:bg-foodgo-red hover:text-pure-white font-extrabold"
                                  >
                                    + Chọn
                                  </button>
                                )}
                              </div>
                            </div>

                            {picked && (
                              <div className="flex flex-wrap gap-1 pt-1">
                                {QUICK_NOTES.map((tag) => {
                                  const on = picked.note.includes(tag);
                                  return (
                                    <button
                                      key={tag}
                                      type="button"
                                      onClick={() => toggleDraftNote(item.id, tag)}
                                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                                        on
                                          ? "bg-foodgo-red text-pure-white border-foodgo-red"
                                          : "bg-pure-white text-[#475569] border-[#CBD5E1]"
                                      }`}
                                    >
                                      {tag}
                                    </button>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* TRANSFER / MERGE TABLE PICKER */}
                {sheetMode === "TRANSFER" && (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <button
                        type="button"
                        onClick={() => setSheetMode("SUMMARY")}
                        className="font-bold text-[#64748B]"
                      >
                        ← Quay lại
                      </button>
                      <span className="font-black text-[#0F172A]">
                        Chọn bàn đích để chuyển / gộp
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      {tables
                        .filter((t) => t.id !== selectedTable.id && t.status !== "INACTIVE")
                        .map((target) => {
                          const willMerge = target.orders.length > 0;
                          return (
                            <button
                              key={target.id}
                              type="button"
                              disabled={busyAction}
                              onClick={() => handleTransferTable(target.id)}
                              className={`rounded-xl border p-3 text-left ${
                                willMerge
                                  ? "border-[#FCA5A5] bg-[#FFF1F2]"
                                  : "border-[#A7F3D0] bg-[#ECFDF5]"
                              }`}
                            >
                              <p className="font-black text-[#0F172A]">{target.tableCode}</p>
                              <p className="text-[11px] font-bold text-[#475569]">
                                {willMerge ? "Gộp vào bàn đang ăn" : `Chuyển sang (${target.capacity} ghế)`}
                              </p>
                            </button>
                          );
                        })}
                    </div>
                  </div>
                )}

                {/* SPLIT ITEMS TO ANOTHER TABLE */}
                {sheetMode === "SPLIT" && activeOrderOnSelected && (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <button
                        type="button"
                        onClick={() => setSheetMode("SUMMARY")}
                        className="font-bold text-[#64748B]"
                      >
                        ← Quay lại
                      </button>
                      <span className="font-black text-[#0F172A]">Tách món sang bàn mới</span>
                    </div>
                    <p className="text-[11px] text-[#64748B]">
                      Bước 1: Tick chọn các món muốn tách ({splitItemIds.length} món đã chọn):
                    </p>
                    <div className="space-y-1.5">
                      {activeOrderOnSelected.items
                        .filter((i) => i.itemStatus !== "CANCELLED")
                        .map((it) => {
                          const checked = splitItemIds.includes(it.id);
                          return (
                            <label
                              key={it.id}
                              className={`flex items-center justify-between gap-2 p-2.5 rounded-xl border cursor-pointer ${
                                checked ? "border-foodgo-red bg-[#FFF5F6]" : "border-[#E2E8F0]"
                              }`}
                            >
                              <span className="flex items-center gap-2 font-bold">
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={(e) =>
                                    setSplitItemIds((prev) =>
                                      e.target.checked
                                        ? [...prev, it.id]
                                        : prev.filter((id) => id !== it.id)
                                    )
                                  }
                                />
                                {it.quantity}× {it.itemNameSnapshot}
                              </span>
                              <span className="font-bold tabular-nums">
                                {formatVnd(it.unitPriceSnapshot * it.quantity)}
                              </span>
                            </label>
                          );
                        })}
                    </div>
                    {splitItemIds.length > 0 && (
                      <>
                        <p className="text-[11px] text-[#64748B]">
                          Bước 2: Chọn bàn trống để tách sang:
                        </p>
                        <div className="grid grid-cols-2 gap-2">
                          {tables
                            .filter((t) => t.id !== selectedTable.id && t.status === "AVAILABLE")
                            .map((target) => (
                              <button
                                key={target.id}
                                type="button"
                                disabled={busyAction}
                                onClick={() => handleSplitTable(target.id)}
                                className="rounded-xl border border-[#A7F3D0] bg-[#ECFDF5] p-3 text-left"
                              >
                                <p className="font-black text-[#0F172A]">{target.tableCode}</p>
                                <p className="text-[11px] text-[#059669] font-bold">
                                  Tách {splitItemIds.length} món sang đây
                                </p>
                              </button>
                            ))}
                        </div>
                      </>
                    )}
                  </div>
                )}

                {/* CHECKOUT / RECEIPT SHEET */}
                {sheetMode === "PAY" && activeOrderOnSelected && (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <button
                        type="button"
                        onClick={() => setSheetMode("SUMMARY")}
                        className="font-bold text-[#64748B]"
                      >
                        ← Quay lại
                      </button>
                      <span className="font-black text-[#0F172A]">Phiếu tạm tính &amp; Thu tiền</span>
                    </div>

                    <div className="rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] p-4 space-y-2">
                      <p className="font-black text-sm text-[#0F172A]">
                        Bàn {selectedTable.tableCode} · {activeOrderOnSelected.orderCode}
                      </p>
                      <ul className="divide-y divide-[#E2E8F0]">
                        {activeOrderOnSelected.items.map((it) => (
                          <li key={it.id} className="py-1.5 flex justify-between">
                            <span>
                              {it.quantity} × {it.itemNameSnapshot}
                            </span>
                            <span className="font-bold tabular-nums">
                              {formatVnd(it.unitPriceSnapshot * it.quantity)}
                            </span>
                          </li>
                        ))}
                      </ul>
                      <div className="pt-2 border-t border-dashed border-[#CBD5E1] flex justify-between text-base font-black">
                        <span>Tổng khách cần trả</span>
                        <span className="text-foodgo-red tabular-nums">
                          {formatVnd(activeOrderOnSelected.totalAmount)}
                        </span>
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-2">
                      {(
                        [
                          { k: "CASH", l: "Tiền mặt", icon: Wallet },
                          { k: "QR", l: "Chuyển QR", icon: QrCode },
                          { k: "CARD", l: "Quẹt thẻ", icon: CreditCard },
                        ] as const
                      ).map((pm) => {
                        const Icon = pm.icon;
                        const active = paymentMethod === pm.k;
                        return (
                          <button
                            key={pm.k}
                            type="button"
                            onClick={() => setPaymentMethod(pm.k)}
                            className={`h-11 rounded-xl border font-extrabold inline-flex items-center justify-center gap-1.5 ${
                              active
                                ? "bg-[#0F172A] text-pure-white border-[#0F172A]"
                                : "bg-pure-white text-[#334155] border-[#CBD5E1]"
                            }`}
                          >
                            <Icon className="w-4 h-4" />
                            <span>{pm.l}</span>
                          </button>
                        );
                      })}
                    </div>

                    {activeOrderOnSelected.status !== "SERVED" && (
                      <p className="rounded-xl bg-[#FFFBEB] border border-[#FDE68A] p-2.5 text-[11px] font-bold text-[#92400E]">
                        Lưu ý: Bếp chưa bấm &ldquo;Xong&rdquo; cho đơn này. Nếu bạn là Quản lý có thể chốt ngay; nếu là Phục vụ vui lòng chờ Bếp báo ra món xong.
                      </p>
                    )}

                    <button
                      type="button"
                      disabled={busyAction}
                      onClick={() => handleCheckoutOrder(activeOrderOnSelected.id, paymentMethod)}
                      className="w-full h-12 rounded-2xl bg-[#059669] text-pure-white text-sm font-extrabold"
                    >
                      {busyAction
                        ? "Đang chốt hóa đơn..."
                        : `Xác nhận đã thu ${formatVnd(activeOrderOnSelected.totalAmount)} → Chờ dọn`}
                    </button>
                  </div>
                )}
              </div>

              {/* Sticky Footer for Fast Order Mode */}
              {sheetMode === "ORDER" && (
                <div className="p-3.5 border-t border-[#E8ECF0] bg-pure-white">
                  <button
                    type="button"
                    disabled={busyAction || draftList.length === 0}
                    onClick={submitStaffOrder}
                    className="w-full h-12 rounded-2xl bg-foodgo-red text-pure-white text-sm font-extrabold disabled:opacity-40"
                  >
                    {busyAction
                      ? "Đang gửi bếp..."
                      : `Gửi ${draftQtyCount} món xuống bếp · ${formatVnd(draftTotal)}`}
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

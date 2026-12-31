import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import type {
  BranchOption,
  CartItem,
  HistoryOrder,
  LoyaltyInfo,
  MenuItem,
  ReservationPolicy,
  TableOption,
} from "../types";
import { COLORS, SHADOWS } from "../theme";
import { apiRequest, resolveAssetUrl } from "../services/api";
import { formatVnd } from "../utils/vn";
import { computeClientMemberDiscount } from "../utils/loyalty";
import {
  computeOrderTrackerView,
  estimateOrderPrepMinutes,
  formatClockHHMM,
  formatCountdownMmSs,
} from "../utils/order-progress";
import { KitchenNoteBox } from "../components/KitchenNoteBox";
import { StoreNegotiationCard } from "../components/StoreNegotiationCard";

const TIME_SLOTS = ["11:30", "12:00", "17:30", "18:00", "19:00", "20:00"];
const GUEST_OPTIONS = [2, 4, 6, 8, 10, 12];

export function CartScreen({
  cart,
  cartCount,
  cartTotal,
  allMenuItems,
  orderSource,
  kitchenNote,
  customerName,
  setCustomerName,
  customerPhone,
  setCustomerPhone,
  tableCode,
  bookingCode,
  loyalty,
  activeOrder,
  orders,
  reservationPolicy,
  branches,
  serviceFeedback,
  onBack,
  onGoHome,
  onUpdateQty,
  onRemoveItem,
  onAddPairing,
  onRefreshOrder,
  onRefreshHistory,
  onServiceCall,
  onReorder,
  onOrderSuccess,
}: {
  cart: CartItem[];
  cartCount: number;
  cartTotal: number;
  allMenuItems: MenuItem[];
  orderSource: "MANUAL" | "AI_ORDER";
  kitchenNote: string;
  customerName: string;
  setCustomerName: (v: string) => void;
  customerPhone: string;
  setCustomerPhone: (v: string) => void;
  tableCode: string;
  bookingCode: string;
  loyalty?: LoyaltyInfo;
  activeOrder: HistoryOrder | null;
  orders: HistoryOrder[];
  reservationPolicy: ReservationPolicy;
  branches: BranchOption[];
  serviceFeedback: string | null;
  onBack: () => void;
  onGoHome: () => void;
  onUpdateQty: (menuItemId: number, delta: number) => void;
  onRemoveItem: (menuItemId: number) => void;
  onAddPairing: (item: MenuItem) => void;
  onRefreshOrder: () => void;
  onRefreshHistory: () => void;
  onServiceCall: (text: string) => void;
  onReorder: (order: HistoryOrder) => void;
  onOrderSuccess: (info: {
    orderCode: string;
    tableCode: string;
    bookingCode?: string;
    totalAmount: number;
    servingMode: "DINE_IN" | "TAKEAWAY";
    dishIds: number[];
  }) => void;
}) {
  const [servingMode, setServingMode] = useState<"DINE_IN" | "TAKEAWAY">("DINE_IN");
  const [step, setStep] = useState<"ITEMS" | "TABLE">("ITEMS");
  const [tablePickMode, setTablePickMode] = useState<"NEW" | "EXISTING">("NEW");
  const [orderNote, setOrderNote] = useState(kitchenNote);

  const [resDate, setResDate] = useState("2026-12-20");
  const [resTime, setResTime] = useState("19:00");
  const [resTableCount, setResTableCount] = useState(1);
  const [resGuests, setResGuests] = useState(4);
  const [resArea, setResArea] = useState("ALL");
  const [tables, setTables] = useState<TableOption[]>([]);
  const [selectedTableIds, setSelectedTableIds] = useState<number[]>([]);
  const [serverRequiresNegotiation, setServerRequiresNegotiation] = useState(false);
  const [loadingTables, setLoadingTables] = useState(false);

  const maxTables = reservationPolicy.maxOnlineTables;
  const maxGuests = reservationPolicy.maxOnlineGuests;
  const needsNegotiation =
    resTableCount > maxTables || resGuests > maxGuests || serverRequiresNegotiation;
  const tableCountChoices = [
    ...Array.from({ length: maxTables }, (_, i) => i + 1),
    maxTables + 1,
  ];

  const [submitting, setSubmitting] = useState(false);
  const [errMsg, setErrMsg] = useState<string | null>(null);
  const [promos, setPromos] = useState<
    { id: number; code: string; title: string; discountType: string; discountValue: number }[]
  >([]);
  const [promoCodeInput, setPromoCodeInput] = useState("");
  const [appliedPromo, setAppliedPromo] = useState<{
    code: string;
    title: string;
    discountAmount: number;
  } | null>(null);
  const [promoErr, setPromoErr] = useState<string | null>(null);
  const [checkingPromo, setCheckingPromo] = useState(false);
  const [serviceBellOpen, setServiceBellOpen] = useState(false);
  const [cancellingCode, setCancellingCode] = useState<string | null>(null);
  const [orderFeedback, setOrderFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [orderTab, setOrderTab] = useState<"ACTIVE" | "COMPLETED" | "CANCELLED">("ACTIVE");
  const [selectedOrderCode, setSelectedOrderCode] = useState<string | null>(null);
  const [showTimeline, setShowTimeline] = useState(true);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const activeOrdersList = orders.filter((o) =>
    ["PENDING", "PREPARING", "SERVED"].includes(o.status)
  );
  const completedOrdersList = orders.filter((o) => o.status === "COMPLETED");
  const cancelledOrdersList = orders.filter((o) => o.status === "CANCELLED");

  const liveTrackerOrder =
    (selectedOrderCode
      ? activeOrdersList.find((o) => o.orderCode === selectedOrderCode)
      : null) ??
    (activeOrder && ["PENDING", "PREPARING", "SERVED"].includes(activeOrder.status)
      ? activeOrder
      : activeOrdersList[0] ?? null);

  // Tick live timer every second while an active order is PENDING (cancel window) or PREPARING (cooking timer)
  useEffect(() => {
    if (!liveTrackerOrder || !["PENDING", "PREPARING"].includes(liveTrackerOrder.status)) return;
    setNowMs(Date.now());
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, [liveTrackerOrder]);

  const handleCancelPendingOrder = async (orderCode: string) => {
    setCancellingCode(orderCode);
    setOrderFeedback(null);
    try {
      const { ok, data } = await apiRequest<{ error?: string }>(
        `/api/orders/${encodeURIComponent(orderCode)}/cancel`,
        {
          method: "PATCH",
          body: JSON.stringify({ customerPhone }),
        }
      );
      if (!ok) {
        setOrderFeedback({ ok: false, text: data.error || "Không thể hủy đơn hàng." });
        return;
      }
      setOrderFeedback({ ok: true, text: `Đã hủy đơn ${orderCode} thành công.` });
      onRefreshHistory();
      onRefreshOrder();
    } finally {
      setCancellingCode(null);
    }
  };

  const trackerView = liveTrackerOrder ? computeOrderTrackerView(liveTrackerOrder, nowMs) : null;
  const visibleTabOrders =
    orderTab === "ACTIVE"
      ? activeOrdersList
      : orderTab === "COMPLETED"
        ? completedOrdersList
        : cancelledOrdersList;

  useEffect(() => {
    apiRequest<{
      promos?: {
        id: number;
        code: string;
        title: string;
        discountType: string;
        discountValue: number;
      }[];
    }>("/api/promos")
      .then(({ ok, data }) => {
        if (ok && data.promos) setPromos(data.promos);
      })
      .catch(() => {});
  }, []);

  const memberPrice = computeClientMemberDiscount(cartTotal, loyalty);
  const promoDiscountAmount = appliedPromo?.discountAmount ?? 0;
  const grandTotal = Math.max(0, memberPrice.finalTotal - promoDiscountAmount);

  const handleApplyPromo = async (rawCode: string) => {
    const clean = rawCode.trim().toUpperCase();
    if (!clean) {
      setAppliedPromo(null);
      setPromoErr(null);
      return;
    }
    setCheckingPromo(true);
    setPromoErr(null);
    try {
      const { ok, data } = await apiRequest<{
        error?: string;
        promo?: { code: string; title: string; discountAmount: number };
      }>("/api/promos", {
        method: "POST",
        body: JSON.stringify({
          code: clean,
          subtotal: cartTotal,
          memberDiscountPercent: memberPrice.discountPercent,
        }),
      });
      if (!ok || !data.promo) {
        setAppliedPromo(null);
        setPromoErr(data.error || "Mã giảm giá không hợp lệ.");
        return;
      }
      setPromoCodeInput(data.promo.code);
      setAppliedPromo(data.promo);
    } finally {
      setCheckingPromo(false);
    }
  };

  useEffect(() => {
    setOrderNote(kitchenNote);
  }, [kitchenNote]);

  const loadTables = useCallback(async () => {
    if (resTableCount > maxTables || resGuests > maxGuests) {
      setTables([]);
      setSelectedTableIds([]);
      return;
    }
    setLoadingTables(true);
    try {
      const qs = new URLSearchParams({
        date: resDate,
        time: resTime,
        guestCount: String(resGuests),
        tableCount: String(resTableCount),
        area: resArea,
      }).toString();
      const { ok, data } = await apiRequest<{
        allTables?: TableOption[];
        requiresStoreNegotiation?: boolean;
      }>(`/api/tables/availability?${qs}`);
      if (!ok) return;
      if (data.requiresStoreNegotiation) {
        setServerRequiresNegotiation(true);
        setTables([]);
        setSelectedTableIds([]);
        return;
      }
      const list = data.allTables ?? [];
      setTables(list);
      const freeIds = list.filter((t) => t.isAvailableForSlot).map((t) => t.id);
      setSelectedTableIds((prev) => {
        const kept = prev.filter((id) => freeIds.includes(id)).slice(0, resTableCount);
        if (kept.length === resTableCount) return kept;
        const filled = [...kept];
        for (const fid of freeIds) {
          if (filled.length >= resTableCount) break;
          if (!filled.includes(fid)) filled.push(fid);
        }
        return filled;
      });
    } finally {
      setLoadingTables(false);
    }
  }, [resDate, resTime, resGuests, resTableCount, resArea, maxTables, maxGuests]);

  useEffect(() => {
    if (step === "TABLE") loadTables();
  }, [step, loadTables]);

  const toggleCartTable = (tbId: number) => {
    setErrMsg(null);
    setServerRequiresNegotiation(false);
    if (resTableCount === 1) {
      setSelectedTableIds([tbId]);
      return;
    }
    setSelectedTableIds((prev) => {
      if (prev.includes(tbId)) return prev.filter((id) => id !== tbId);
      if (prev.length >= resTableCount) return [...prev.slice(1), tbId];
      return [...prev, tbId];
    });
  };

  const selectedTables = tables.filter((t) => selectedTableIds.includes(t.id));
  const selectedTotalCapacity = selectedTables.reduce((s, t) => s + t.capacity, 0);

  const handleCheckout = async () => {
    if (cart.length === 0) return;
    if (servingMode === "DINE_IN" && tablePickMode === "NEW") {
      if (needsNegotiation) {
        setErrMsg(
          `Đặt trên ${maxTables} bàn hoặc trên ${maxGuests} khách cần liên hệ trực tiếp cửa hàng đàm phán.`
        );
        return;
      }
      if (selectedTableIds.length < resTableCount) {
        setErrMsg(`Vui lòng chọn đủ ${resTableCount} bàn trống trước khi xác nhận đơn.`);
        return;
      }
      if (selectedTotalCapacity < resGuests) {
        setErrMsg(
          `Tổng sức chứa các bàn đã chọn (${selectedTotalCapacity} ghế) chưa đủ cho ${resGuests} khách.`
        );
        return;
      }
    }

    setSubmitting(true);
    setErrMsg(null);
    try {
      const trimmedNote = orderNote.trim();
      const payload: Record<string, unknown> = {
        source: orderSource,
        requireStaffConfirm: servingMode === "DINE_IN",
        allergenNote: [trimmedNote, servingMode === "TAKEAWAY" ? "Mang về" : ""]
          .filter(Boolean)
          .join(" · "),
        promoCode: appliedPromo?.code,
        items: cart.map((c) => ({
          menuItemId: c.menuItemId,
          quantity: c.quantity,
          itemNote: c.itemNote,
        })),
      };

      if (servingMode === "DINE_IN") {
        if (tablePickMode === "NEW" && selectedTableIds.length > 0) {
          payload.reservation = {
            tableIds: selectedTableIds,
            date: resDate,
            time: resTime,
            guestCount: resGuests,
            customerName,
            customerPhone,
            note: trimmedNote
              ? `Đặt kèm món · Ghi chú bếp: ${trimmedNote}`
              : "Đặt bàn kèm đơn gọi món",
          };
        } else {
          payload.tableCode = tableCode;
          if (bookingCode) payload.bookingCode = bookingCode;
        }
      }

      const { ok, data } = await apiRequest<{
        error?: string;
        requiresStoreNegotiation?: boolean;
        order?: {
          orderCode: string;
          totalAmount: number;
          table?: { tableCode: string } | null;
          reservation?: { bookingCode: string } | null;
        };
      }>("/api/orders", {
        method: "POST",
        body: JSON.stringify(payload),
      });

      if (!ok || !data.order) {
        if (data.requiresStoreNegotiation) {
          setServerRequiresNegotiation(true);
        }
        setErrMsg(data.error || "Không thể gửi đơn gọi món.");
        return;
      }

      const bookedTable =
        selectedTables.length > 1
          ? selectedTables.map((t) => t.tableCode).join(" + ")
          : data.order.table?.tableCode ?? selectedTables[0]?.tableCode ?? tableCode;

      onOrderSuccess({
        orderCode: data.order.orderCode,
        tableCode: bookedTable,
        bookingCode: data.order.reservation?.bookingCode,
        totalAmount: data.order.totalAmount,
        servingMode,
        dishIds: cart.map((c) => c.menuItemId),
      });
      setAppliedPromo(null);
      setPromoCodeInput("");
      setStep("ITEMS");
    } finally {
      setSubmitting(false);
    }
  };

  const cartIds = new Set(cart.map((c) => c.menuItemId));
  const pairings = allMenuItems
    .filter(
      (m) =>
        m.isAvailable &&
        (m.categorySlug === "do-uong" || m.categorySlug === "trang-mieng") &&
        !cartIds.has(m.id)
    )
    .slice(0, 4);

  return (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.topRow}>
        <Pressable
          onPress={step === "TABLE" ? () => setStep("ITEMS") : onBack}
          style={styles.roundBtn}
        >
          <Ionicons name="arrow-back" size={20} color={COLORS.dark} />
        </Pressable>
        <Text style={styles.title}>
          {step === "TABLE" ? "Bước 2: Chọn bàn" : "Đơn món của bạn"}
        </Text>
        <View style={styles.spacer} />
      </View>

      {cart.length === 0 ? (
        liveTrackerOrder || orders.length > 0 ? (
          <View style={styles.emptyCompact}>
            <View style={styles.emptyCompactLeft}>
              <MaterialCommunityIcons name="silverware-fork-knife" size={18} color={COLORS.red} />
              <Text style={styles.emptyCompactTxt}>Giỏ hàng trống — muốn gọi thêm món?</Text>
            </View>
            <Pressable onPress={onGoHome} style={styles.emptyCompactBtn}>
              <Text style={styles.emptyCompactBtnTxt}>Chọn món</Text>
            </Pressable>
          </View>
        ) : (
          <View style={[styles.emptyCard, SHADOWS.card]}>
            <MaterialCommunityIcons name="silverware-fork-knife" size={32} color={COLORS.red} />
            <Text style={styles.emptyTxt}>
              Chưa có món nào trong giỏ. Chọn món trước rồi chọn bàn bạn nhé!
            </Text>
            <Pressable onPress={onGoHome} style={[styles.goHomeBtn, SHADOWS.red]}>
              <Text style={styles.goHomeTxt}>Chọn món ngay</Text>
            </Pressable>
          </View>
        )
      ) : (
        <View style={styles.body}>
          {servingMode === "DINE_IN" && (
            <View style={styles.stepBar}>
              <Pressable
                onPress={() => setStep("ITEMS")}
                style={[styles.stepTab, step === "ITEMS" && styles.stepTabWhite]}
              >
                <Text style={[styles.stepTxt, step === "ITEMS" && styles.stepTxtDark]}>
                  1. Món ({cartCount})
                </Text>
              </Pressable>
              <Pressable
                onPress={() => setStep("TABLE")}
                style={[styles.stepTab, step === "TABLE" && [styles.stepTabRed, SHADOWS.red]]}
              >
                <Text style={[styles.stepTxt, step === "TABLE" && styles.stepTxtWhite]}>
                  2. Chọn bàn
                </Text>
              </Pressable>
            </View>
          )}

          {step === "ITEMS" ? (
            <View style={styles.listGap}>
              {cart.map((c) => (
                <View key={c.menuItemId} style={[styles.cartRow, SHADOWS.card]}>
                  <Image
                    source={{ uri: resolveAssetUrl(c.imageUrl) }}
                    style={styles.cartImg}
                    resizeMode="contain"
                  />
                  <View style={styles.cartMeta}>
                    <Text style={styles.cartName} numberOfLines={1}>
                      {c.name}
                    </Text>
                    <Text style={styles.cartSub} numberOfLines={2}>
                      {formatVnd(c.price)}
                      {c.itemNote ? ` · ${c.itemNote}` : ""}
                    </Text>
                  </View>
                  <View style={styles.qtyControls}>
                    <Pressable onPress={() => onUpdateQty(c.menuItemId, -1)} style={styles.qtyBtn}>
                      <Ionicons name="remove" size={14} color={COLORS.white} />
                    </Pressable>
                    <Text style={styles.qtyVal}>{c.quantity}</Text>
                    <Pressable onPress={() => onUpdateQty(c.menuItemId, 1)} style={styles.qtyBtn}>
                      <Ionicons name="add" size={14} color={COLORS.white} />
                    </Pressable>
                    <Pressable onPress={() => onRemoveItem(c.menuItemId)} hitSlop={6}>
                      <Ionicons name="trash-outline" size={16} color={COLORS.muted} />
                    </Pressable>
                  </View>
                </View>
              ))}

              <View style={styles.promoBox}>
                <View style={styles.summaryRow}>
                  <Text style={styles.promoHeading}>Mã khuyến mãi</Text>
                  {appliedPromo && (
                    <Pressable
                      onPress={() => {
                        setAppliedPromo(null);
                        setPromoCodeInput("");
                        setPromoErr(null);
                      }}
                    >
                      <Text style={styles.promoClear}>Bỏ mã</Text>
                    </Pressable>
                  )}
                </View>
                {promos.length > 0 && (
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.areaScroll}>
                    {promos.map((p) => {
                      const active = appliedPromo?.code === p.code;
                      return (
                        <Pressable
                          key={p.id}
                          onPress={() => handleApplyPromo(p.code)}
                          style={[styles.promoChip, active && styles.promoChipActive]}
                        >
                          <Text style={[styles.promoChipTxt, active && styles.stepTxtWhite]}>
                            {p.code} ({p.discountType === "PERCENT" ? `-${p.discountValue}%` : `-${formatVnd(p.discountValue)}`})
                          </Text>
                        </Pressable>
                      );
                    })}
                  </ScrollView>
                )}
                <View style={styles.row2}>
                  <TextInput
                    value={promoCodeInput}
                    onChangeText={(t) => setPromoCodeInput(t.toUpperCase())}
                    placeholder="Nhập mã voucher..."
                    style={[styles.inputFull, { flex: 1, backgroundColor: COLORS.white }]}
                    autoCapitalize="characters"
                  />
                  <Pressable
                    disabled={checkingPromo || !promoCodeInput.trim()}
                    onPress={() => handleApplyPromo(promoCodeInput)}
                    style={[styles.promoApplyBtn, (checkingPromo || !promoCodeInput.trim()) && { opacity: 0.5 }]}
                  >
                    <Text style={styles.promoApplyTxt}>{checkingPromo ? "..." : "Áp dụng"}</Text>
                  </Pressable>
                </View>
                {appliedPromo && (
                  <Text style={styles.discountLbl}>
                    Đã giảm {formatVnd(appliedPromo.discountAmount)} ({appliedPromo.code})
                  </Text>
                )}
                {promoErr && <Text style={styles.errTxt}>{promoErr}</Text>}
              </View>

              <View style={styles.summaryBox}>
                <View style={styles.summaryRow}>
                  <Text style={styles.sumLbl}>Tạm tính</Text>
                  <Text style={styles.sumVal}>{formatVnd(cartTotal)}</Text>
                </View>
                {memberPrice.discountAmount > 0 ? (
                  <View style={styles.summaryRow}>
                    <Text style={styles.discountLbl}>
                      Ưu đãi {memberPrice.tierLabel} (-{memberPrice.discountPercent}%)
                    </Text>
                    <Text style={styles.discountVal}>
                      -{formatVnd(memberPrice.discountAmount)}
                    </Text>
                  </View>
                ) : (
                  <View style={styles.loyaltyHintBanner}>
                    <Ionicons name="sparkles" size={12} color={COLORS.dark} />
                    <Text style={styles.loyaltyHintTxt}>
                      {memberPrice.tierLabel}: Tích thêm {memberPrice.pointsToNextTier} điểm để
                      được giảm 5% ({memberPrice.nextTierLabel ?? "Hạng Vàng"})
                    </Text>
                  </View>
                )}
                {promoDiscountAmount > 0 && appliedPromo && (
                  <View style={styles.summaryRow}>
                    <Text style={[styles.discountLbl, { color: COLORS.red }]}>
                      Mã {appliedPromo.code}
                    </Text>
                    <Text style={[styles.discountVal, { color: COLORS.red }]}>
                      -{formatVnd(promoDiscountAmount)}
                    </Text>
                  </View>
                )}
                <View style={styles.summaryRow}>
                  <Text style={styles.sumLbl}>Phí phục vụ</Text>
                  <Text style={styles.sumVal}>0đ</Text>
                </View>
                <View style={[styles.summaryRow, styles.totalRow]}>
                  <Text style={styles.totalLbl}>Tổng cộng</Text>
                  <View style={styles.totalPriceWrap}>
                    {(memberPrice.discountAmount > 0 || promoDiscountAmount > 0) && (
                      <Text style={styles.strikePrice}>{formatVnd(cartTotal)}</Text>
                    )}
                    <Text style={styles.totalVal}>{formatVnd(grandTotal)}</Text>
                  </View>
                </View>
                <Text style={styles.earnNote}>
                  Tích +{memberPrice.estimatedEarnPoints} điểm Yum (x{memberPrice.earnMultiplier})
                  khi Bếp hoàn tất đơn
                </Text>
              </View>

              {pairings.length > 0 && (
                <View style={styles.pairingWrap}>
                  <Text style={styles.pairingTitle}>Gọi thêm cho trọn vị</Text>
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.pairingScroll}
                  >
                    {pairings.map((p) => (
                      <View key={p.id} style={[styles.pairCard, SHADOWS.card]}>
                        <Image
                          source={{ uri: resolveAssetUrl(p.imageUrl) }}
                          style={styles.pairImg}
                          resizeMode="contain"
                        />
                        <View style={styles.pairMeta}>
                          <Text style={styles.pairName} numberOfLines={1}>
                            {p.name}
                          </Text>
                          <Text style={styles.pairPrice}>{formatVnd(p.price)}</Text>
                        </View>
                        <Pressable onPress={() => onAddPairing(p)} style={styles.pairAdd}>
                          <Ionicons name="add" size={14} color={COLORS.white} />
                        </Pressable>
                      </View>
                    ))}
                  </ScrollView>
                </View>
              )}

              <KitchenNoteBox
                label="Ghi chú với nhà bếp (Dị ứng / Lưu ý riêng)"
                helper="Lời nhắn này sẽ chuyển thẳng xuống bếp SmartDine kèm đơn."
                value={orderNote}
                onChange={setOrderNote}
                placeholder="VD: Dị ứng đậu phộng, không bỏ hành ngò, làm không cay..."
              />

              {/* Serving Mode */}
              <Pressable
                onPress={() => setServingMode("DINE_IN")}
                style={[
                  styles.modeCard,
                  servingMode === "DINE_IN" ? [styles.modeDark, SHADOWS.dark] : [styles.modeWhite, SHADOWS.card],
                ]}
              >
                <View style={styles.modeLeft}>
                  <MaterialCommunityIcons
                    name="silverware-fork-knife"
                    size={18}
                    color={servingMode === "DINE_IN" ? COLORS.pink : COLORS.red}
                  />
                  <View>
                    <Text style={[styles.modeTitle, servingMode === "DINE_IN" && styles.txtWhite]}>
                      Dùng tại bàn · Thanh toán tại quầy
                    </Text>
                    <Text style={[styles.modeSub, servingMode === "DINE_IN" && styles.txtMutedWhite]}>
                      Bước 2: Chọn giờ &amp; bàn trống
                    </Text>
                  </View>
                </View>
              </Pressable>

              <Pressable
                onPress={() => setServingMode("TAKEAWAY")}
                style={[
                  styles.modeCard,
                  servingMode === "TAKEAWAY" ? [styles.modeDark, SHADOWS.dark] : [styles.modeWhite, SHADOWS.card],
                ]}
              >
                <View style={styles.modeLeft}>
                  <Ionicons
                    name="bag-handle"
                    size={18}
                    color={servingMode === "TAKEAWAY" ? COLORS.pink : COLORS.red}
                  />
                  <View>
                    <Text style={[styles.modeTitle, servingMode === "TAKEAWAY" && styles.txtWhite]}>
                      Mang về · Thanh toán tại quầy
                    </Text>
                    <Text style={[styles.modeSub, servingMode === "TAKEAWAY" && styles.txtMutedWhite]}>
                      Đóng hộp mang đi, không cần chọn bàn
                    </Text>
                  </View>
                </View>
              </Pressable>

              <Text style={styles.policyFootnote}>
                Thanh toán tại quầy · Hủy bàn miễn phí trước 60 phút · Tự hủy đơn món trong 5 phút
                đầu nếu bếp chưa nhận.
              </Text>

              {errMsg ? <Text style={styles.errTxt}>{errMsg}</Text> : null}

              {servingMode === "DINE_IN" ? (
                <Pressable onPress={() => setStep("TABLE")} style={[styles.ctaRed, SHADOWS.red]}>
                  <Text style={styles.ctaTxt}>Tiếp tục: Chọn bàn →</Text>
                </Pressable>
              ) : (
                <Pressable
                  disabled={submitting}
                  onPress={handleCheckout}
                  style={[styles.ctaDark, SHADOWS.dark]}
                >
                  <Text style={styles.ctaTxt}>
                    {submitting
                      ? "Đang gửi bếp..."
                      : `Đặt mang về ngay · ${formatVnd(grandTotal)}`}
                  </Text>
                </Pressable>
              )}
            </View>
          ) : (
            <View style={styles.listGap}>
              <View style={styles.modeToggle}>
                <Pressable
                  onPress={() => setTablePickMode("NEW")}
                  style={[styles.modeTab, tablePickMode === "NEW" && styles.modeTabActive]}
                >
                  <Text style={[styles.modeTabTxt, tablePickMode === "NEW" && styles.txtWhite]}>
                    Chọn bàn mới
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => setTablePickMode("EXISTING")}
                  style={[styles.modeTab, tablePickMode === "EXISTING" && styles.modeTabActive]}
                >
                  <Text
                    style={[styles.modeTabTxt, tablePickMode === "EXISTING" && styles.txtWhite]}
                  >
                    Bàn đang ngồi
                  </Text>
                </Pressable>
              </View>

              {tablePickMode === "NEW" ? (
                <View style={styles.listGap}>
                  <View style={styles.summaryRow}>
                    <Text style={styles.promoHeading}>Số bàn muốn đặt</Text>
                    <Text style={styles.promoClear}>Tối đa {maxTables} bàn online</Text>
                  </View>
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.areaScroll}
                  >
                    {tableCountChoices.map((cnt) => {
                      const isOver = cnt > maxTables;
                      const active = resTableCount === cnt;
                      return (
                        <Pressable
                          key={cnt}
                          onPress={() => {
                            setResTableCount(cnt);
                            setServerRequiresNegotiation(false);
                            setErrMsg(null);
                            if (isOver && resGuests <= maxGuests) {
                              setResGuests(maxGuests + 4);
                            }
                          }}
                          style={[
                            styles.areaPill,
                            active && (isOver ? styles.slotActive : styles.areaActive),
                          ]}
                        >
                          <Text style={[styles.areaTxt, active && styles.txtWhite]}>
                            {isOver ? `${cnt}+ bàn (Gọi lễ tân)` : `${cnt} bàn`}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </ScrollView>

                  <TextInput value={resDate} onChangeText={setResDate} style={styles.inputFull} />

                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.areaScroll}
                  >
                    {GUEST_OPTIONS.filter((g) => g <= maxGuests).map((g) => (
                      <Pressable
                        key={g}
                        onPress={() => {
                          setResGuests(g);
                          setServerRequiresNegotiation(false);
                          setErrMsg(null);
                        }}
                        style={[styles.gBtn, resGuests === g && styles.gBtnActive]}
                      >
                        <Text style={[styles.gTxt, resGuests === g && styles.txtWhite]}>
                          {g} khách
                        </Text>
                      </Pressable>
                    ))}
                    <Pressable
                      onPress={() => {
                        setResGuests(maxGuests + 4);
                        setServerRequiresNegotiation(false);
                        setErrMsg(null);
                      }}
                      style={[styles.gBtn, resGuests > maxGuests && styles.slotActive]}
                    >
                      <Text style={[styles.gTxt, resGuests > maxGuests && styles.txtWhite]}>
                        &gt;{maxGuests} khách
                      </Text>
                    </Pressable>
                  </ScrollView>

                  <View style={styles.slotGrid}>
                    {TIME_SLOTS.map((slot) => (
                      <Pressable
                        key={slot}
                        onPress={() => setResTime(slot)}
                        style={[styles.slotChip, resTime === slot && styles.slotActive]}
                      >
                        <Text style={[styles.slotTxt, resTime === slot && styles.txtWhite]}>
                          {slot}
                        </Text>
                      </Pressable>
                    ))}
                  </View>

                  {needsNegotiation ? (
                    <StoreNegotiationCard
                      policy={reservationPolicy}
                      branches={branches}
                      date={resDate}
                      time={resTime}
                      initialTables={resTableCount}
                      initialGuests={resGuests}
                      customerName={customerName}
                      setCustomerName={setCustomerName}
                      customerPhone={customerPhone}
                      setCustomerPhone={setCustomerPhone}
                      defaultNote={orderNote}
                    />
                  ) : (
                    <>
                      <ScrollView
                        horizontal
                        showsHorizontalScrollIndicator={false}
                        contentContainerStyle={styles.areaScroll}
                      >
                        {[
                          { key: "ALL", label: "Tất cả" },
                          { key: "INDOOR", label: "Trong nhà" },
                          { key: "OUTDOOR", label: "Sân vườn" },
                          { key: "VIP", label: "VIP" },
                        ].map((a) => (
                          <Pressable
                            key={a.key}
                            onPress={() => setResArea(a.key)}
                            style={[styles.areaPill, resArea === a.key && styles.areaActive]}
                          >
                            <Text style={[styles.areaTxt, resArea === a.key && styles.txtWhite]}>
                              {a.label}
                            </Text>
                          </Pressable>
                        ))}
                      </ScrollView>

                      {resTableCount > 1 && (
                        <Text style={styles.promoClear}>
                          Đã chọn {selectedTableIds.length}/{resTableCount} bàn · Tổng{" "}
                          {selectedTotalCapacity}/{resGuests} ghế
                        </Text>
                      )}

                      {loadingTables ? (
                        <ActivityIndicator size="small" color={COLORS.red} />
                      ) : (
                        <View style={styles.tableGrid}>
                          {tables.map((tb) => {
                            const sel = selectedTableIds.includes(tb.id);
                            return (
                              <Pressable
                                key={tb.id}
                                disabled={!tb.isAvailableForSlot}
                                onPress={() => toggleCartTable(tb.id)}
                                style={[
                                  styles.tbCard,
                                  !tb.isAvailableForSlot
                                    ? styles.tbBusy
                                    : sel
                                      ? [styles.tbSel, SHADOWS.dark]
                                      : [styles.tbFree, SHADOWS.card],
                                ]}
                              >
                                <View style={styles.tbRow}>
                                  <Text style={[styles.tbCode, sel && styles.txtWhite]}>
                                    {tb.tableCode}
                                  </Text>
                                  <Text style={sel ? styles.txtPink : styles.txtGreen}>
                                    {!tb.isAvailableForSlot ? "Kín" : sel ? "Chọn" : "Trống"}
                                  </Text>
                                </View>
                                <Text style={[styles.tbSub, sel && styles.txtWhite]} numberOfLines={1}>
                                  {tb.capacity} ghế · {tb.label}
                                </Text>
                              </Pressable>
                            );
                          })}
                        </View>
                      )}

                      <TextInput
                        value={customerName}
                        onChangeText={setCustomerName}
                        placeholder="Họ tên"
                        style={styles.inputFull}
                      />
                      <TextInput
                        value={customerPhone}
                        onChangeText={setCustomerPhone}
                        placeholder="Số điện thoại"
                        keyboardType="phone-pad"
                        style={styles.inputFull}
                      />
                    </>
                  )}
                </View>
              ) : (
                <View style={styles.existingInfo}>
                  <Text style={styles.existingTxt}>
                    Gắn đơn vào Bàn {tableCode}
                    {bookingCode ? ` (${bookingCode})` : ""}. Bếp sẽ chế biến ngay sau khi xác nhận!
                  </Text>
                </View>
              )}

              <Text style={styles.policyFootnote}>
                Thanh toán tại quầy · Hủy bàn miễn phí trước 60 phút · Tự hủy đơn món trong 5 phút
                đầu nếu bếp chưa nhận.
              </Text>

              {errMsg ? <Text style={styles.errTxt}>{errMsg}</Text> : null}

              {!(tablePickMode === "NEW" && needsNegotiation) && (
                <Pressable
                  disabled={submitting}
                  onPress={handleCheckout}
                  style={[styles.ctaRed, SHADOWS.red]}
                >
                  <Text style={styles.ctaTxt}>
                    {submitting
                      ? "Đang giữ bàn & gửi bếp..."
                      : `Xác nhận bàn & Đặt món · ${formatVnd(grandTotal)}`}
                  </Text>
                </Pressable>
              )}
            </View>
          )}
        </View>
      )}

      {/* ShopeeFood-Style Live Order Waiting & Tracking Card */}
      {liveTrackerOrder && trackerView && (
        <View style={[styles.trackerCard, SHADOWS.card]}>
          {/* Top ETA Banner (ShopeeFood signature) */}
          <View style={styles.sfTopBanner}>
            <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
              <View style={styles.sfMetaRow}>
                <View style={styles.sfModePill}>
                  <Text style={styles.sfModeTxt}>
                    {trackerView.isTakeaway
                      ? "Mang về"
                      : `Bàn ${liveTrackerOrder.table?.tableCode}`}
                  </Text>
                </View>
                <Text style={styles.trackerCode} numberOfLines={1}>
                  {liveTrackerOrder.orderCode}
                </Text>
              </View>
              <Text style={styles.sfHeadline}>{trackerView.headline}</Text>
              <Text style={styles.sfEtaSub}>{trackerView.etaSubtitle}</Text>
            </View>
            <View style={styles.sfRightCol}>
              <View
                style={[
                  styles.sfCountdownPill,
                  liveTrackerOrder.status === "SERVED" && { backgroundColor: COLORS.safeGreen },
                  liveTrackerOrder.status === "PENDING" && { backgroundColor: COLORS.dark },
                ]}
              >
                <Ionicons name="time-outline" size={11} color={COLORS.white} />
                <Text style={styles.sfCountdownTxt}>{trackerView.countdownBadge}</Text>
              </View>
              <Pressable
                onPress={() => {
                  onRefreshOrder();
                  onRefreshHistory();
                }}
                style={styles.iconCircle}
                accessibilityLabel="Làm mới tiến độ đơn"
              >
                <Ionicons name="refresh" size={13} color={COLORS.muted} />
              </Pressable>
            </View>
          </View>

          {/* 4-Node Circular Stepper with Connecting Progress Line */}
          <View style={styles.sfStepperWrap}>
            <View style={styles.sfConnectorBg}>
              <View
                style={[
                  styles.sfConnectorFill,
                  { width: `${trackerView.overallProgressPct}%` },
                ]}
              />
            </View>
            <View style={styles.sfNodesRow}>
              {trackerView.steps.map((node) => {
                const isDone = node.state === "done";
                const isActive = node.state === "active";
                return (
                  <View key={node.key} style={styles.sfNodeCol}>
                    <View
                      style={[
                        styles.sfNodeCircle,
                        isDone && styles.sfNodeDone,
                        isActive && styles.sfNodeActive,
                      ]}
                    >
                      <Ionicons
                        name={isDone ? "checkmark" : node.icon}
                        size={13}
                        color={isDone || isActive ? COLORS.white : COLORS.muted}
                      />
                    </View>
                    <Text
                      style={[
                        styles.sfNodeLabel,
                        (isDone || isActive) && styles.sfNodeLabelActive,
                      ]}
                      numberOfLines={1}
                    >
                      {node.label}
                    </Text>
                  </View>
                );
              })}
            </View>
          </View>

          <Text style={styles.trackerSub}>{trackerView.subline}</Text>

          {/* Per-Dish Live Countdown Breakdown */}
          {trackerView.dishProgress.length > 0 && (
            <View style={styles.dishTimerBox}>
              <Text style={styles.dishTimerHeading}>
                Tiến độ từng món ({trackerView.dishProgress.length} món · tự tính khi Bếp bắt đầu):
              </Text>
              {trackerView.dishProgress.map((dp) => (
                <View key={dp.id} style={styles.dishTimerRow}>
                  <View style={styles.dishTimerTop}>
                    <Text style={styles.dishTimerName} numberOfLines={1}>
                      {dp.quantity}× {dp.name}
                    </Text>
                    <Text
                      style={[
                        styles.dishTimerStage,
                        dp.isReady && { color: COLORS.safeGreen },
                      ]}
                    >
                      {dp.stageLabel}
                    </Text>
                  </View>
                  <View style={styles.dishMiniTrack}>
                    <View
                      style={[
                        styles.dishMiniFill,
                        {
                          width: `${dp.progressPct}%`,
                          backgroundColor: dp.isReady ? COLORS.safeGreen : COLORS.red,
                        },
                      ]}
                    />
                  </View>
                </View>
              ))}
            </View>
          )}

          {/* Shopee-Style Order Activity Timeline */}
          <View style={styles.sfTimelineWrap}>
            <Pressable
              onPress={() => setShowTimeline((v) => !v)}
              style={styles.sfTimelineHeader}
            >
              <Text style={styles.sfTimelineHeading}>Hành trình đơn hàng</Text>
              <Ionicons
                name={showTimeline ? "chevron-up" : "chevron-down"}
                size={14}
                color={COLORS.muted}
              />
            </Pressable>
            {showTimeline && (
              <View style={styles.sfTimelineList}>
                {trackerView.timeline.map((ev, idx) => (
                  <View key={ev.id} style={styles.sfTimelineRow}>
                    <View style={styles.sfTimelineLeft}>
                      <View
                        style={[
                          styles.sfTimelineDot,
                          ev.isLatest && styles.sfTimelineDotActive,
                        ]}
                      />
                      {idx < trackerView.timeline.length - 1 && (
                        <View style={styles.sfTimelineLine} />
                      )}
                    </View>
                    <View style={styles.sfTimelineBody}>
                      <View style={styles.sfTimelineTitleRow}>
                        <Text
                          style={[
                            styles.sfTimelineTitle,
                            ev.isLatest && { color: COLORS.red },
                          ]}
                        >
                          {ev.title}
                        </Text>
                        <Text style={styles.sfTimelineTime}>{ev.time}</Text>
                      </View>
                      <Text style={styles.sfTimelineDetail}>{ev.detail}</Text>
                    </View>
                  </View>
                ))}
              </View>
            )}
          </View>

          {/* Bottom Action Strip (Cancel countdown / Service Bell / Counter Pickup) */}
          <View style={styles.sfActionStrip}>
            {liveTrackerOrder.status === "PENDING" ? (
              trackerView.cancelRemainingSec > 0 ? (
                <Pressable
                  disabled={cancellingCode === liveTrackerOrder.orderCode}
                  onPress={() => handleCancelPendingOrder(liveTrackerOrder.orderCode)}
                  style={styles.sfCancelWideBtn}
                >
                  <Ionicons name="close-circle-outline" size={14} color="#B91C1C" />
                  <Text style={styles.sfCancelWideTxt}>
                    {cancellingCode === liveTrackerOrder.orderCode
                      ? "Đang hủy..."
                      : `Hủy đơn (còn ${formatCountdownMmSs(trackerView.cancelRemainingSec)})`}
                  </Text>
                </Pressable>
              ) : (
                <View style={styles.sfInfoBadge}>
                  <Text style={styles.sfInfoBadgeTxt}>Hết 5 phút tự hủy · Đang chờ Bếp nhận</Text>
                </View>
              )
            ) : null}

            {!trackerView.isTakeaway ? (
              <Pressable
                onPress={() => setServiceBellOpen((v) => !v)}
                style={[styles.bellBtn, SHADOWS.red, { flex: 1, justifyContent: "center", height: 34 }]}
              >
                <Ionicons name="notifications" size={12} color={COLORS.white} />
                <Text style={styles.bellText}>Gọi phục vụ tại bàn</Text>
              </Pressable>
            ) : (
              <View style={styles.sfInfoBadge}>
                <Ionicons name="storefront-outline" size={13} color={COLORS.dark} />
                <Text style={styles.sfInfoBadgeTxt}>Nhận &amp; thanh toán tại quầy · 1900 6868</Text>
              </View>
            )}
          </View>

          {serviceBellOpen && !trackerView.isTakeaway && (
            <View style={styles.serviceDrawer}>
              <Text style={styles.servicePrompt}>Gọi nhanh nhân viên tới bàn (1 chạm):</Text>
              <View style={styles.serviceChips}>
                {["Xin thêm trà đá", "Thêm giấy ăn / đũa", "Cần hỗ trợ gia vị", "Xin thanh toán"].map(
                  (req) => (
                    <Pressable
                      key={req}
                      onPress={() => {
                        onServiceCall(req);
                        setServiceBellOpen(false);
                      }}
                      style={styles.serviceChip}
                    >
                      <Text style={styles.serviceChipText}>{req}</Text>
                    </Pressable>
                  )
                )}
              </View>
            </View>
          )}

          {serviceFeedback ? <Text style={styles.serviceFeedback}>{serviceFeedback}</Text> : null}
        </View>
      )}

      {/* Shopee-Style Categorized Orders Tabs: Đang xử lý · Hoàn thành · Đã hủy */}
      <View style={styles.historyBox}>
        <View style={styles.historyHeadRow}>
          <View style={styles.historyTitleRow}>
            <MaterialCommunityIcons name="receipt-text-outline" size={16} color={COLORS.red} />
            <Text style={styles.historyTitle}>Đơn hàng của tôi ({orders.length})</Text>
          </View>
          <Pressable onPress={onRefreshHistory} style={styles.historyRefreshBtn}>
            <Ionicons name="refresh" size={12} color={COLORS.muted} />
            <Text style={styles.historyRefreshTxt}>Cập nhật</Text>
          </Pressable>
        </View>

        <View style={styles.sfTabBar}>
          {[
            { key: "ACTIVE" as const, label: `Đang xử lý (${activeOrdersList.length})` },
            { key: "COMPLETED" as const, label: `Hoàn thành (${completedOrdersList.length})` },
            { key: "CANCELLED" as const, label: `Đã hủy (${cancelledOrdersList.length})` },
          ].map((t) => {
            const active = orderTab === t.key;
            return (
              <Pressable
                key={t.key}
                onPress={() => setOrderTab(t.key)}
                style={[styles.sfTabPill, active && styles.sfTabPillActive]}
              >
                <Text style={[styles.sfTabTxt, active && styles.sfTabTxtActive]} numberOfLines={1}>
                  {t.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {orderFeedback && (
          <Text style={orderFeedback.ok ? styles.feedbackOk : styles.feedbackErr}>
            {orderFeedback.text}
          </Text>
        )}

        {visibleTabOrders.length === 0 ? (
          <Text style={styles.historyEmptyTxt}>
            {orderTab === "ACTIVE"
              ? "Hiện không có đơn nào đang chờ chế biến."
              : orderTab === "COMPLETED"
                ? "Chưa có đơn hàng nào hoàn thành."
                : "Không có đơn hàng nào bị hủy."}
          </Text>
        ) : (
          visibleTabOrders.slice(0, 8).map((o) => {
            const isCancelled = o.status === "CANCELLED";
            const isPending = o.status === "PENDING";
            const isCompleted = o.status === "COMPLETED";
            const isActive = ["PENDING", "PREPARING", "SERVED"].includes(o.status);
            const isSelectedTracked = liveTrackerOrder?.orderCode === o.orderCode;
            const ptsEarned = isCancelled ? 0 : Math.floor(o.totalAmount / 10000);
            const prepMins = estimateOrderPrepMinutes(o.items);
            const statusLabels: Record<string, string> = {
              PENDING:
                o.confirmedByStaff === false
                  ? "Chờ PV xác nhận (Bước 4)"
                  : `Chờ Bếp nấu (~${prepMins}p)`,
              PREPARING: `Đang làm món (~${prepMins}p)`,
              SERVED: o.table?.tableCode ? "Đã lên bàn" : "Sẵn sàng lấy",
              COMPLETED: `Hoàn thành ${formatClockHHMM(o.completedAt || o.createdAt)}`,
              CANCELLED: "Đã hủy",
            };
            return (
              <Pressable
                key={o.id}
                onPress={() => {
                  if (isActive) setSelectedOrderCode(o.orderCode);
                }}
                style={[
                  styles.orderItem,
                  isSelectedTracked && styles.orderItemTracked,
                ]}
              >
                <View style={styles.orderMeta}>
                  <Text style={styles.orderCode}>
                    {o.orderCode} · <Text style={styles.orderTotal}>{formatVnd(o.totalAmount)}</Text>
                  </Text>
                  <Text
                    style={[
                      styles.orderStatusLine,
                      isCompleted && { color: COLORS.safeGreen },
                      isCancelled && { color: COLORS.muted },
                    ]}
                  >
                    {o.table?.tableCode ? `Bàn ${o.table.tableCode}` : "Mang về"} ·{" "}
                    {statusLabels[o.status] ?? o.status}
                    {isCancelled ? "" : ` · +${ptsEarned} điểm`}
                  </Text>
                  {(o.items?.length ?? 0) > 0 && (
                    <Text style={styles.orderSub} numberOfLines={2}>
                      {(o.items ?? []).map((it) => `${it.quantity} ${it.itemNameSnapshot}`).join(", ")}
                    </Text>
                  )}
                  {isCancelled && o.cancelReason ? (
                    <Text style={styles.cancelReasonTxt} numberOfLines={1}>
                      Lý do: {o.cancelReason}
                    </Text>
                  ) : null}
                  {isActive && (
                    <Text style={styles.trackHintTxt}>
                      {isSelectedTracked ? "● Đang theo dõi ở khung trên" : "Chạm để theo dõi trực tiếp ↑"}
                    </Text>
                  )}
                </View>
                <View style={styles.orderActions}>
                  {isPending && (
                    <Pressable
                      disabled={cancellingCode === o.orderCode}
                      onPress={() => handleCancelPendingOrder(o.orderCode)}
                      style={styles.cancelOrderBtn}
                    >
                      <Text style={styles.cancelOrderTxt}>
                        {cancellingCode === o.orderCode ? "..." : "Hủy"}
                      </Text>
                    </Pressable>
                  )}
                  {(o.items?.length ?? 0) > 0 && (
                    <Pressable onPress={() => onReorder(o)} style={styles.reorderBtn}>
                      <Ionicons name="refresh" size={11} color={COLORS.red} />
                      <Text style={styles.reorderTxt}>Đặt lại</Text>
                    </Pressable>
                  )}
                </View>
              </Pressable>
            );
          })
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1, backgroundColor: COLORS.white },
  content: { paddingHorizontal: 18, paddingTop: 12, paddingBottom: 120, gap: 14 },
  topRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  roundBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: COLORS.surface,
    alignItems: "center",
    justifyContent: "center",
  },
  title: { fontSize: 18, fontWeight: "900", color: COLORS.dark },
  spacer: { width: 38 },
  emptyCard: {
    borderRadius: 22,
    backgroundColor: COLORS.white,
    padding: 28,
    alignItems: "center",
    gap: 12,
    marginTop: 20,
  },
  emptyTxt: { fontSize: 13, color: COLORS.muted, textAlign: "center" },
  goHomeBtn: { backgroundColor: COLORS.red, paddingHorizontal: 20, paddingVertical: 11, borderRadius: 14 },
  goHomeTxt: { color: COLORS.white, fontSize: 12, fontWeight: "800" },
  emptyCompact: {
    borderRadius: 16,
    backgroundColor: COLORS.surface,
    paddingHorizontal: 12,
    paddingVertical: 10,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  emptyCompactLeft: { flexDirection: "row", alignItems: "center", gap: 8, flex: 1 },
  emptyCompactTxt: { fontSize: 11.5, fontWeight: "700", color: COLORS.dark, flex: 1 },
  emptyCompactBtn: {
    backgroundColor: COLORS.red,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 12,
  },
  emptyCompactBtnTxt: { color: COLORS.white, fontSize: 11, fontWeight: "800" },
  body: { gap: 12 },
  stepBar: { flexDirection: "row", gap: 6, padding: 4, borderRadius: 16, backgroundColor: COLORS.surface },
  stepTab: { flex: 1, height: 36, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  stepTabWhite: { backgroundColor: COLORS.white },
  stepTabRed: { backgroundColor: COLORS.red },
  stepTxt: { fontSize: 12, fontWeight: "800", color: COLORS.muted },
  stepTxtDark: { color: COLORS.dark },
  stepTxtWhite: { color: COLORS.white },
  listGap: { gap: 10 },
  cartRow: {
    borderRadius: 18,
    backgroundColor: COLORS.white,
    padding: 10,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  cartImg: { width: 44, height: 44 },
  cartMeta: { flex: 1 },
  cartName: { fontSize: 12, fontWeight: "800", color: COLORS.dark },
  cartSub: { fontSize: 11, color: COLORS.muted, marginTop: 2 },
  qtyControls: { flexDirection: "row", alignItems: "center", gap: 7 },
  qtyBtn: {
    width: 26,
    height: 26,
    borderRadius: 8,
    backgroundColor: COLORS.red,
    alignItems: "center",
    justifyContent: "center",
  },
  qtyVal: { fontSize: 12, fontWeight: "900", minWidth: 16, textAlign: "center" },
  summaryBox: { paddingTop: 10, borderTopWidth: 1, borderTopColor: COLORS.border, gap: 6 },
  summaryRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  sumLbl: { fontSize: 12, color: COLORS.muted },
  sumVal: { fontSize: 12, color: COLORS.muted, fontWeight: "700" },
  discountLbl: { fontSize: 12, color: "#06C167", fontWeight: "800" },
  discountVal: { fontSize: 12, color: "#06C167", fontWeight: "900" },
  loyaltyHintBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "#FFF7ED",
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
  },
  loyaltyHintTxt: { flex: 1, minWidth: 0, fontSize: 10.5, fontWeight: "700", color: COLORS.dark },
  totalRow: { paddingTop: 6 },
  totalLbl: { fontSize: 14, fontWeight: "900", color: COLORS.dark },
  totalPriceWrap: { flexDirection: "row", alignItems: "center", gap: 6 },
  strikePrice: {
    fontSize: 12,
    color: COLORS.muted,
    textDecorationLine: "line-through",
    fontWeight: "700",
  },
  totalVal: { fontSize: 15, fontWeight: "900", color: COLORS.red },
  earnNote: { fontSize: 10.5, color: COLORS.muted, textAlign: "right", fontWeight: "600" },
  pairingWrap: { gap: 8, paddingTop: 4 },
  pairingTitle: { fontSize: 12, fontWeight: "800", color: COLORS.dark },
  pairingScroll: { gap: 8 },
  pairCard: {
    width: 146,
    borderRadius: 14,
    backgroundColor: COLORS.white,
    padding: 8,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  pairImg: { width: 34, height: 34 },
  pairMeta: { flex: 1 },
  pairName: { fontSize: 10, fontWeight: "800", color: COLORS.dark },
  pairPrice: { fontSize: 10, color: COLORS.muted, fontWeight: "700" },
  pairAdd: {
    width: 24,
    height: 24,
    borderRadius: 8,
    backgroundColor: COLORS.red,
    alignItems: "center",
    justifyContent: "center",
  },
  modeCard: { borderRadius: 18, padding: 14 },
  modeDark: { backgroundColor: COLORS.dark },
  modeWhite: { backgroundColor: COLORS.white },
  modeLeft: { flexDirection: "row", alignItems: "center", gap: 10 },
  modeTitle: { fontSize: 12, fontWeight: "800", color: COLORS.dark },
  modeSub: { fontSize: 10, color: COLORS.muted, marginTop: 2 },
  txtWhite: { color: COLORS.white },
  txtMutedWhite: { color: "rgba(255,255,255,0.75)" },
  errTxt: {
    backgroundColor: COLORS.allergenTint,
    color: COLORS.allergenRed,
    padding: 10,
    borderRadius: 12,
    fontSize: 12,
    fontWeight: "700",
  },
  ctaRed: {
    height: 48,
    borderRadius: 16,
    backgroundColor: COLORS.red,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 4,
  },
  ctaDark: {
    height: 48,
    borderRadius: 16,
    backgroundColor: COLORS.dark,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 4,
  },
  ctaTxt: { color: COLORS.white, fontSize: 13, fontWeight: "900" },
  modeToggle: { flexDirection: "row", gap: 6 },
  modeTab: {
    flex: 1,
    height: 36,
    borderRadius: 12,
    backgroundColor: COLORS.surface,
    alignItems: "center",
    justifyContent: "center",
  },
  modeTabActive: { backgroundColor: COLORS.dark },
  modeTabTxt: { fontSize: 11, fontWeight: "800", color: COLORS.muted },
  row2: { flexDirection: "row", gap: 8 },
  inputHalf: {
    flex: 1,
    minWidth: 0,
    height: 42,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 10,
    fontSize: 12,
    fontWeight: "700",
  },
  guestGroup: { flexDirection: "row", gap: 6 },
  gBtn: {
    minWidth: 64,
    height: 34,
    paddingHorizontal: 12,
    borderRadius: 12,
    backgroundColor: COLORS.surface,
    alignItems: "center",
    justifyContent: "center",
  },
  gBtnActive: { backgroundColor: COLORS.dark },
  gTxt: { fontSize: 12, fontWeight: "800", color: COLORS.dark },
  slotGrid: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  slotChip: {
    width: "31.5%",
    height: 34,
    borderRadius: 10,
    backgroundColor: COLORS.surface,
    alignItems: "center",
    justifyContent: "center",
  },
  slotActive: { backgroundColor: COLORS.red },
  slotTxt: { fontSize: 11, fontWeight: "800", color: COLORS.dark },
  areaScroll: { gap: 6 },
  areaPill: {
    paddingHorizontal: 12,
    height: 32,
    borderRadius: 999,
    backgroundColor: COLORS.surface,
    justifyContent: "center",
  },
  areaActive: { backgroundColor: COLORS.dark },
  areaTxt: { fontSize: 11, fontWeight: "700", color: COLORS.muted },
  tableGrid: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", gap: 8 },
  tbCard: { width: "48%", borderRadius: 16, padding: 10, gap: 4 },
  tbFree: { backgroundColor: COLORS.white },
  tbSel: { backgroundColor: COLORS.dark },
  tbBusy: { backgroundColor: COLORS.surface, opacity: 0.55 },
  tbRow: { flexDirection: "row", justifyContent: "space-between" },
  tbCode: { fontSize: 13, fontWeight: "900", color: COLORS.dark },
  tbSub: { fontSize: 10, color: COLORS.muted },
  txtPink: { fontSize: 10, fontWeight: "800", color: COLORS.pink },
  txtGreen: { fontSize: 10, fontWeight: "800", color: COLORS.safeGreen },
  inputFull: {
    height: 42,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 12,
    fontSize: 12,
    fontWeight: "600",
  },
  existingInfo: { borderRadius: 16, backgroundColor: COLORS.blushBg, padding: 14 },
  existingTxt: { fontSize: 12, fontWeight: "700", color: COLORS.dark, lineHeight: 18 },
  promoBox: {
    borderRadius: 16,
    backgroundColor: COLORS.blushBg,
    borderWidth: 1,
    borderColor: "#FFD6DC",
    padding: 12,
    gap: 8,
  },
  promoHeading: { fontSize: 12, fontWeight: "800", color: COLORS.dark },
  promoClear: { fontSize: 11, fontWeight: "700", color: COLORS.red },
  promoChip: {
    paddingHorizontal: 10,
    height: 28,
    borderRadius: 999,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: "#FFD6DC",
    justifyContent: "center",
  },
  promoChipActive: { backgroundColor: COLORS.red, borderColor: COLORS.red },
  promoChipTxt: { fontSize: 10.5, fontWeight: "800", color: COLORS.red },
  promoApplyBtn: {
    height: 42,
    borderRadius: 12,
    backgroundColor: COLORS.dark,
    paddingHorizontal: 14,
    justifyContent: "center",
    alignItems: "center",
  },
  promoApplyTxt: { color: COLORS.white, fontSize: 12, fontWeight: "800" },
  policyFootnote: { fontSize: 10.5, color: COLORS.muted, textAlign: "center", lineHeight: 15 },
  trackerCard: {
    borderRadius: 20,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.blushBorder,
    padding: 14,
    gap: 10,
  },
  trackerHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", gap: 8 },
  trackerLeft: { flexDirection: "row", alignItems: "flex-start", gap: 10, flex: 1 },
  trackerIcon: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: COLORS.tint,
    alignItems: "center",
    justifyContent: "center",
  },
  trackerMeta: { flex: 1, gap: 2 },
  trackerCode: { fontSize: 10, fontWeight: "800", color: COLORS.red, textTransform: "uppercase" },
  trackerStatus: { fontSize: 12.5, fontWeight: "900", color: COLORS.dark },
  trackerSub: { fontSize: 10.5, fontWeight: "600", color: COLORS.muted },
  trackerActions: { flexDirection: "row", alignItems: "center", gap: 6 },
  iconCircle: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: COLORS.surface,
    alignItems: "center",
    justifyContent: "center",
  },
  bellBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 10,
    height: 30,
    borderRadius: 999,
    backgroundColor: COLORS.red,
  },
  bellText: { color: COLORS.white, fontSize: 10, fontWeight: "800" },
  cancelMiniBtn: {
    paddingHorizontal: 10,
    height: 30,
    borderRadius: 999,
    backgroundColor: "#FEE2E2",
    borderWidth: 1,
    borderColor: "#FCA5A5",
    justifyContent: "center",
  },
  cancelMiniTxt: { fontSize: 10, fontWeight: "800", color: "#B91C1C" },
  stepBarRow: { flexDirection: "row", gap: 6 },
  stepCol: { flex: 1, alignItems: "center", gap: 4 },
  stepTrack: {
    height: 6,
    width: "100%",
    borderRadius: 3,
    backgroundColor: COLORS.surface,
    overflow: "hidden",
  },
  stepFill: { height: "100%", borderRadius: 3, backgroundColor: COLORS.red },
  stepLabel: { fontSize: 9.5, fontWeight: "700", color: COLORS.muted },
  stepLabelActive: { color: COLORS.red },
  dishTimerBox: {
    borderRadius: 14,
    backgroundColor: COLORS.surface,
    padding: 10,
    gap: 8,
  },
  dishTimerHeading: { fontSize: 10, fontWeight: "800", color: COLORS.muted },
  dishTimerRow: { gap: 4 },
  dishTimerTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 8 },
  dishTimerName: { flex: 1, fontSize: 11, fontWeight: "800", color: COLORS.dark },
  dishTimerStage: { fontSize: 10.5, fontWeight: "800", color: COLORS.red },
  dishMiniTrack: {
    height: 4,
    borderRadius: 2,
    backgroundColor: COLORS.white,
    overflow: "hidden",
  },
  dishMiniFill: { height: "100%", borderRadius: 2 },
  serviceDrawer: { paddingTop: 6, borderTopWidth: 1, borderTopColor: COLORS.border, gap: 6 },
  servicePrompt: { fontSize: 10, fontWeight: "700", color: COLORS.muted },
  serviceChips: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  serviceChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: COLORS.blushBg,
    borderWidth: 1,
    borderColor: COLORS.blushBorder,
  },
  serviceChipText: { fontSize: 10, fontWeight: "800", color: COLORS.dark },
  serviceFeedback: { fontSize: 11, fontWeight: "800", color: COLORS.safeGreen },
  historyBox: {
    borderRadius: 20,
    backgroundColor: COLORS.surface,
    padding: 14,
    gap: 8,
    marginTop: 4,
  },
  historyHeadRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  historyTitleRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  historyTitle: { fontSize: 13, fontWeight: "900", color: COLORS.dark },
  historyRefreshBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: COLORS.white,
  },
  historyRefreshTxt: { fontSize: 10, fontWeight: "700", color: COLORS.muted },
  historyEmptyTxt: { fontSize: 11.5, color: COLORS.muted, fontStyle: "italic" },
  policyNote: { fontSize: 10.5, color: COLORS.muted, lineHeight: 15 },
  feedbackOk: {
    fontSize: 11,
    fontWeight: "800",
    color: COLORS.safeGreen,
    backgroundColor: "#ECFDF5",
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
  },
  feedbackErr: {
    fontSize: 11,
    fontWeight: "800",
    color: COLORS.allergenRed,
    backgroundColor: COLORS.allergenTint,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
  },
  orderItem: {
    borderRadius: 14,
    backgroundColor: COLORS.white,
    padding: 10,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  orderMeta: { flex: 1, minWidth: 0, gap: 2 },
  orderCode: { fontSize: 11.5, fontWeight: "900", color: COLORS.dark },
  orderTotal: { color: COLORS.red },
  orderStatusLine: { fontSize: 10.5, fontWeight: "800", color: COLORS.red },
  orderSub: { fontSize: 10.5, color: COLORS.muted },
  orderActions: { flexDirection: "row", alignItems: "center", gap: 6 },
  cancelOrderBtn: {
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderRadius: 10,
    backgroundColor: "#FEE2E2",
    borderWidth: 1,
    borderColor: "#FCA5A5",
  },
  cancelOrderTxt: { fontSize: 10, fontWeight: "800", color: "#B91C1C" },
  reorderBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderRadius: 10,
    backgroundColor: COLORS.tint,
  },
  reorderTxt: { fontSize: 10, fontWeight: "800", color: COLORS.red },
  sfTopBanner: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", gap: 8 },
  sfMetaRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  sfModePill: {
    backgroundColor: COLORS.tint,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  sfModeTxt: { fontSize: 9.5, fontWeight: "900", color: COLORS.red },
  sfHeadline: { fontSize: 14, fontWeight: "900", color: COLORS.dark, marginTop: 2 },
  sfEtaSub: { fontSize: 11, fontWeight: "800", color: COLORS.red },
  sfRightCol: { alignItems: "flex-end", gap: 6 },
  sfCountdownPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: COLORS.red,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 999,
  },
  sfCountdownTxt: { color: COLORS.white, fontSize: 10.5, fontWeight: "900" },
  sfStepperWrap: { position: "relative", paddingTop: 4, paddingBottom: 2 },
  sfConnectorBg: {
    position: "absolute",
    top: 17,
    left: 28,
    right: 28,
    height: 3,
    backgroundColor: COLORS.surface,
    borderRadius: 2,
    overflow: "hidden",
  },
  sfConnectorFill: { height: "100%", backgroundColor: COLORS.red, borderRadius: 2 },
  sfNodesRow: { flexDirection: "row", justifyContent: "space-between" },
  sfNodeCol: { flex: 1, alignItems: "center", gap: 5 },
  sfNodeCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: COLORS.surface,
    borderWidth: 2,
    borderColor: COLORS.white,
    alignItems: "center",
    justifyContent: "center",
  },
  sfNodeDone: { backgroundColor: COLORS.safeGreen },
  sfNodeActive: { backgroundColor: COLORS.red },
  sfNodeLabel: { fontSize: 9.5, fontWeight: "700", color: COLORS.muted, textAlign: "center" },
  sfNodeLabelActive: { color: COLORS.dark, fontWeight: "900" },
  sfTimelineWrap: {
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    paddingTop: 8,
    gap: 6,
  },
  sfTimelineHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  sfTimelineHeading: { fontSize: 11, fontWeight: "900", color: COLORS.dark },
  sfTimelineList: { gap: 0, paddingTop: 2 },
  sfTimelineRow: { flexDirection: "row", gap: 10 },
  sfTimelineLeft: { width: 14, alignItems: "center" },
  sfTimelineDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: "#CBD5E1",
    marginTop: 4,
  },
  sfTimelineDotActive: { width: 10, height: 10, borderRadius: 5, backgroundColor: COLORS.red },
  sfTimelineLine: { width: 2, flex: 1, backgroundColor: "#E2E8F0", marginVertical: 2 },
  sfTimelineBody: { flex: 1, paddingBottom: 10, gap: 2 },
  sfTimelineTitleRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 6 },
  sfTimelineTitle: { flex: 1, fontSize: 11, fontWeight: "800", color: COLORS.dark },
  sfTimelineTime: { fontSize: 10, fontWeight: "700", color: COLORS.muted },
  sfTimelineDetail: { fontSize: 10, color: COLORS.muted, lineHeight: 14 },
  sfActionStrip: { flexDirection: "row", alignItems: "center", gap: 8, paddingTop: 2 },
  sfCancelWideBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 10,
    height: 34,
    borderRadius: 12,
    backgroundColor: "#FEE2E2",
    borderWidth: 1,
    borderColor: "#FCA5A5",
  },
  sfCancelWideTxt: { fontSize: 10.5, fontWeight: "800", color: "#B91C1C" },
  sfInfoBadge: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    height: 34,
    paddingHorizontal: 10,
    borderRadius: 12,
    backgroundColor: COLORS.surface,
  },
  sfInfoBadgeTxt: { fontSize: 10, fontWeight: "700", color: COLORS.dark },
  sfTabBar: {
    flexDirection: "row",
    backgroundColor: COLORS.white,
    borderRadius: 12,
    padding: 3,
    gap: 4,
  },
  sfTabPill: {
    flex: 1,
    height: 32,
    borderRadius: 9,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 4,
  },
  sfTabPillActive: { backgroundColor: COLORS.red },
  sfTabTxt: { fontSize: 10.5, fontWeight: "800", color: COLORS.muted },
  sfTabTxtActive: { color: COLORS.white },
  orderItemTracked: { borderWidth: 1.5, borderColor: COLORS.red },
  cancelReasonTxt: { fontSize: 10, color: COLORS.allergenRed, fontWeight: "600" },
  trackHintTxt: { fontSize: 9.5, color: COLORS.red, fontWeight: "800", marginTop: 2 },
});

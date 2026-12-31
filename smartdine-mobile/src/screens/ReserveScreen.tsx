import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import type {
  BranchOption,
  ReservationHistory,
  ReservationPolicy,
  TableOption,
} from "../types";
import { COLORS, SHADOWS } from "../theme";
import { apiRequest } from "../services/api";
import { StoreNegotiationCard } from "../components/StoreNegotiationCard";

const TIME_SLOTS = ["11:30", "12:00", "17:30", "18:00", "19:00", "20:00"];
const GUEST_OPTIONS = [2, 4, 6, 8, 10, 12];

export function ReserveScreen({
  customerName,
  setCustomerName,
  customerPhone,
  setCustomerPhone,
  kitchenNote,
  reservations,
  reservationPolicy,
  branches,
  onRefreshHistory,
  onBookingSuccess,
}: {
  customerName: string;
  setCustomerName: (v: string) => void;
  customerPhone: string;
  setCustomerPhone: (v: string) => void;
  kitchenNote: string;
  reservations: ReservationHistory[];
  reservationPolicy: ReservationPolicy;
  branches: BranchOption[];
  onRefreshHistory: () => void;
  onBookingSuccess: (info: {
    bookingCode: string;
    tableCode: string;
    guestCount: number;
    time: string;
  }) => void;
}) {
  const [subView, setSubView] = useState<"BOOK" | "MY_BOOKINGS">("BOOK");
  const [date, setDate] = useState("2026-12-20");
  const [time, setTime] = useState("19:00");
  const [tableCount, setTableCount] = useState(1);
  const [guests, setGuests] = useState(4);
  const [area, setArea] = useState("ALL");
  const [tables, setTables] = useState<TableOption[]>([]);
  const [selectedTableIds, setSelectedTableIds] = useState<number[]>([]);
  const [serverRequiresNegotiation, setServerRequiresNegotiation] = useState(false);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [actionMsg, setActionMsg] = useState<string | null>(null);
  const [actionErr, setActionErr] = useState<string | null>(null);

  const maxTables = reservationPolicy.maxOnlineTables;
  const maxGuests = reservationPolicy.maxOnlineGuests;
  const needsNegotiation =
    tableCount > maxTables || guests > maxGuests || serverRequiresNegotiation;

  const tableCountChoices = [
    ...Array.from({ length: maxTables }, (_, i) => i + 1),
    maxTables + 1,
  ];

  const loadTables = useCallback(async () => {
    if (tableCount > maxTables || guests > maxGuests) {
      setTables([]);
      setSelectedTableIds([]);
      return;
    }
    setLoading(true);
    try {
      const qs = new URLSearchParams({
        date,
        time,
        guestCount: String(guests),
        tableCount: String(tableCount),
        area,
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
        const kept = prev.filter((id) => freeIds.includes(id)).slice(0, tableCount);
        if (kept.length === tableCount) return kept;
        const filled = [...kept];
        for (const fid of freeIds) {
          if (filled.length >= tableCount) break;
          if (!filled.includes(fid)) filled.push(fid);
        }
        return filled;
      });
    } finally {
      setLoading(false);
    }
  }, [date, time, guests, tableCount, area, maxTables, maxGuests]);

  useEffect(() => {
    loadTables();
  }, [loadTables]);

  const toggleTable = (tbId: number) => {
    setErrorMsg(null);
    setServerRequiresNegotiation(false);
    if (tableCount === 1) {
      setSelectedTableIds([tbId]);
      return;
    }
    setSelectedTableIds((prev) => {
      if (prev.includes(tbId)) return prev.filter((id) => id !== tbId);
      if (prev.length >= tableCount) return [...prev.slice(1), tbId];
      return [...prev, tbId];
    });
  };

  const selectedTables = tables.filter((t) => selectedTableIds.includes(t.id));
  const selectedTotalCapacity = selectedTables.reduce((s, t) => s + t.capacity, 0);

  const handleBook = async () => {
    if (needsNegotiation) return;
    if (selectedTableIds.length < tableCount) {
      setErrorMsg(`Vui lòng chọn đủ ${tableCount} bàn trống.`);
      return;
    }
    if (selectedTotalCapacity < guests) {
      setErrorMsg(
        `Tổng sức chứa các bàn đã chọn là ${selectedTotalCapacity} ghế, chưa đủ cho ${guests} khách. Vui lòng chọn thêm bàn lớn hơn hoặc tăng số bàn.`
      );
      return;
    }
    setSubmitting(true);
    setErrorMsg(null);
    try {
      const { ok, data } = await apiRequest<{
        error?: string;
        requiresStoreNegotiation?: boolean;
        reservation?: { bookingCode: string; table: { tableCode: string } };
        reservations?: { bookingCode: string; table: { tableCode: string } }[];
      }>("/api/reservations", {
        method: "POST",
        body: JSON.stringify({
          tableIds: selectedTableIds,
          date,
          time,
          guestCount: guests,
          customerName,
          customerPhone,
          note: kitchenNote.trim() ? `Ghi chú bếp: ${kitchenNote.trim()}` : "",
        }),
      });
      if (!ok || !data.reservation) {
        if (data.requiresStoreNegotiation) {
          setServerRequiresNegotiation(true);
        }
        setErrorMsg(data.error || "Không thể đặt bàn.");
        return;
      }
      const allCodes = (data.reservations ?? [data.reservation])
        .map((r) => r.table.tableCode)
        .join(" + ");
      onBookingSuccess({
        bookingCode: data.reservation.bookingCode,
        tableCode: allCodes,
        guestCount: guests,
        time,
      });
      loadTables();
      onRefreshHistory();
    } finally {
      setSubmitting(false);
    }
  };

  const handleCheckIn = async (bookingCode: string) => {
    setActionErr(null);
    setActionMsg(null);
    const { ok, data } = await apiRequest<{
      error?: string;
      reservation?: { table: { tableCode: string } };
    }>(`/api/reservations/${encodeURIComponent(bookingCode)}/checkin`, {
      method: "PATCH",
      body: JSON.stringify({ customerPhone }),
    });
    if (!ok) {
      setActionErr(data.error || "Không thể check-in.");
      return;
    }
    setActionMsg(
      `Đã check-in Bàn ${data.reservation?.table.tableCode ?? ""}! Nhân viên đang đón bạn vào bàn.`
    );
    onRefreshHistory();
  };

  const handleCancel = async (bookingCode: string) => {
    setActionErr(null);
    setActionMsg(null);
    const { ok, data } = await apiRequest<{
      error?: string;
      reservation?: { cancelledLinkedOrderCodes?: string[] };
    }>(
      `/api/reservations/${encodeURIComponent(bookingCode)}/cancel`,
      {
        method: "PATCH",
        body: JSON.stringify({ customerPhone }),
      }
    );
    if (!ok) {
      setActionErr(data.error || "Không thể hủy bàn.");
      return;
    }
    const linked = data.reservation?.cancelledLinkedOrderCodes ?? [];
    setActionMsg(
      linked.length > 0
        ? `Đã hủy giữ chỗ ${bookingCode} và tự hủy kèm đơn chưa nấu (${linked.join(", ")}).`
        : `Đã hủy giữ chỗ ${bookingCode}.`
    );
    onRefreshHistory();
    loadTables();
  };

  return (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.topRow}>
        <Text style={styles.title}>Đặt bàn</Text>
        <View style={styles.badge}>
          <Text style={styles.badgeText}>Giữ 120 phút</Text>
        </View>
      </View>

      <View style={styles.switcher}>
        <Pressable
          onPress={() => setSubView("BOOK")}
          style={[styles.switchBtn, subView === "BOOK" && styles.switchActiveWhite]}
        >
          <Text style={[styles.switchTxt, subView === "BOOK" && styles.switchTxtDark]}>
            Đặt bàn mới
          </Text>
        </Pressable>
        <Pressable
          onPress={() => {
            setSubView("MY_BOOKINGS");
            onRefreshHistory();
          }}
          style={[styles.switchBtn, subView === "MY_BOOKINGS" && [styles.switchActiveRed, SHADOWS.red]]}
        >
          <Text style={[styles.switchTxt, subView === "MY_BOOKINGS" && styles.switchTxtWhite]}>
            Lịch bàn ({reservations.length})
          </Text>
        </Pressable>
      </View>

      {subView === "MY_BOOKINGS" ? (
        <View style={styles.listGap}>
          <View style={styles.policyCard}>
            <Text style={styles.policyTxt}>
              Chính sách hủy: Tự hủy miễn phí trước giờ hẹn ≥ 60 phút khi bếp chưa chế biến.
              Bàn đã Check-in hoặc món đã nấu / đã thanh toán không thể tự hủy.
            </Text>
          </View>
          {actionMsg ? <Text style={styles.msgOk}>{actionMsg}</Text> : null}
          {actionErr ? <Text style={styles.msgErr}>{actionErr}</Text> : null}
          {reservations.length === 0 ? (
            <View style={[styles.emptyCard, SHADOWS.card]}>
              <Text style={styles.emptyTxt}>Bạn chưa có lịch đặt bàn nào.</Text>
            </View>
          ) : (
            reservations.map((r) => {
              const dt = new Date(r.startTime);
              const hm = `${String(dt.getHours()).padStart(2, "0")}:${String(dt.getMinutes()).padStart(2, "0")}`;
              const statusVi: Record<string, string> = {
                PENDING: "Chờ xác nhận",
                CONFIRMED: "Đã xác nhận",
                CHECKED_IN: "Đã Check-in",
                CANCELLED: "Đã hủy",
                NO_SHOW: "Không đến",
                COMPLETED: "Hoàn tất",
              };
              const canAct = r.status === "PENDING" || r.status === "CONFIRMED";
              return (
                <View key={r.id} style={[styles.bookingCard, SHADOWS.card]}>
                  <View style={styles.bookingTop}>
                    <View>
                      <Text style={styles.bookingCode}>
                        {r.bookingCode} · Bàn {r.table.tableCode}
                      </Text>
                      <Text style={styles.bookingSub}>
                        {dt.toLocaleDateString("vi-VN")} lúc {hm} · {r.guestCount} khách
                      </Text>
                    </View>
                    <View style={styles.statusChip}>
                      <Text style={styles.statusChipTxt}>{statusVi[r.status] ?? r.status}</Text>
                    </View>
                  </View>
                  {canAct && (
                    <View style={styles.actionRow}>
                      <Pressable
                        onPress={() => handleCheckIn(r.bookingCode)}
                        style={[styles.btnCheckin, SHADOWS.red]}
                      >
                        <Text style={styles.btnCheckinTxt}>Check-in</Text>
                      </Pressable>
                      <Pressable onPress={() => handleCancel(r.bookingCode)} style={styles.btnCancel}>
                        <Text style={styles.btnCancelTxt}>Hủy bàn</Text>
                      </Pressable>
                    </View>
                  )}
                </View>
              );
            })
          )}
        </View>
      ) : (
        <View style={styles.listGap}>
          {/* Table Count Policy Selector */}
          <View style={styles.sectionBox}>
            <View style={styles.sectionTop}>
              <Text style={styles.sectionLbl}>Số bàn muốn đặt</Text>
              <Text style={styles.sectionHint}>Tối đa {maxTables} bàn online</Text>
            </View>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.areaRow}
            >
              {tableCountChoices.map((cnt) => {
                const isOver = cnt > maxTables;
                const active = tableCount === cnt;
                return (
                  <Pressable
                    key={cnt}
                    onPress={() => {
                      setTableCount(cnt);
                      setServerRequiresNegotiation(false);
                      setErrorMsg(null);
                      if (isOver && guests <= maxGuests) {
                        setGuests(maxGuests + 4);
                      }
                    }}
                    style={[
                      styles.areaPill,
                      active && (isOver ? styles.areaPillWarn : styles.areaPillActive),
                    ]}
                  >
                    <Text style={[styles.areaTxt, active && styles.areaTxtActive]}>
                      {isOver ? `${cnt}+ bàn (Gọi lễ tân)` : `${cnt} bàn`}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>

          {/* Date & Guest Count */}
          <TextInput
            value={date}
            onChangeText={setDate}
            placeholder="YYYY-MM-DD"
            style={styles.inputFull}
          />

          <View style={styles.sectionBox}>
            <View style={styles.sectionTop}>
              <Text style={styles.sectionLbl}>Số lượng khách</Text>
              <Text style={styles.sectionHint}>Online ≤ {maxGuests} khách</Text>
            </View>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.areaRow}
            >
              {GUEST_OPTIONS.filter((g) => g <= maxGuests).map((g) => (
                <Pressable
                  key={g}
                  onPress={() => {
                    setGuests(g);
                    setServerRequiresNegotiation(false);
                    setErrorMsg(null);
                  }}
                  style={[styles.guestBtn, guests === g && styles.guestBtnActive]}
                >
                  <Text style={[styles.guestTxt, guests === g && styles.guestTxtActive]}>{g}</Text>
                </Pressable>
              ))}
              <Pressable
                onPress={() => {
                  setGuests(maxGuests + 4);
                  setServerRequiresNegotiation(false);
                  setErrorMsg(null);
                }}
                style={[
                  styles.guestBtnWide,
                  guests > maxGuests && styles.areaPillWarn,
                ]}
              >
                <Text
                  style={[styles.guestTxt, guests > maxGuests && styles.guestTxtActive]}
                >
                  &gt;{maxGuests} khách
                </Text>
              </Pressable>
            </ScrollView>
          </View>

          <View style={styles.slotRow}>
            {TIME_SLOTS.map((slot) => (
              <Pressable
                key={slot}
                onPress={() => setTime(slot)}
                style={[styles.slotBtn, time === slot && [styles.slotBtnActive, SHADOWS.red]]}
              >
                <Text style={[styles.slotTxt, time === slot && styles.slotTxtActive]}>{slot}</Text>
              </Pressable>
            ))}
          </View>

          {errorMsg ? <Text style={styles.msgErr}>{errorMsg}</Text> : null}

          {needsNegotiation ? (
            <StoreNegotiationCard
              policy={reservationPolicy}
              branches={branches}
              date={date}
              time={time}
              initialTables={tableCount}
              initialGuests={guests}
              customerName={customerName}
              setCustomerName={setCustomerName}
              customerPhone={customerPhone}
              setCustomerPhone={setCustomerPhone}
              defaultNote={kitchenNote}
            />
          ) : (
            <>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.areaRow}
              >
                {[
                  { key: "ALL", label: "Tất cả" },
                  { key: "INDOOR", label: "Trong nhà" },
                  { key: "OUTDOOR", label: "Sân vườn" },
                  { key: "VIP", label: "VIP" },
                ].map((a) => (
                  <Pressable
                    key={a.key}
                    onPress={() => setArea(a.key)}
                    style={[styles.areaPill, area === a.key && styles.areaPillActive]}
                  >
                    <Text style={[styles.areaTxt, area === a.key && styles.areaTxtActive]}>
                      {a.label}
                    </Text>
                  </Pressable>
                ))}
              </ScrollView>

              {tableCount > 1 && (
                <View style={styles.multiHintBar}>
                  <Text style={styles.multiHintTxt}>
                    Đã chọn {selectedTableIds.length}/{tableCount} bàn · Tổng{" "}
                    {selectedTotalCapacity}/{guests} ghế
                  </Text>
                </View>
              )}

              {loading ? (
                <ActivityIndicator size="small" color={COLORS.red} />
              ) : (
                <View style={styles.tableGrid}>
                  {tables.map((tb) => {
                    const picked = selectedTableIds.includes(tb.id);
                    return (
                      <Pressable
                        key={tb.id}
                        disabled={!tb.isAvailableForSlot}
                        onPress={() => toggleTable(tb.id)}
                        style={[
                          styles.tableCard,
                          !tb.isAvailableForSlot
                            ? styles.tableBusy
                            : picked
                              ? [styles.tablePicked, SHADOWS.dark]
                              : [styles.tableFree, SHADOWS.card],
                        ]}
                      >
                        <View style={styles.tableTop}>
                          <Text style={[styles.tableCode, picked && styles.txtWhite]}>
                            {tb.tableCode}
                          </Text>
                          <Text style={picked ? styles.txtPink : styles.txtGreen}>
                            {!tb.isAvailableForSlot ? "Kín" : picked ? "Chọn" : "Trống"}
                          </Text>
                        </View>
                        <Text style={[styles.tableSub, picked && styles.txtWhite]} numberOfLines={1}>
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

              <Pressable
                disabled={submitting || selectedTableIds.length < tableCount}
                onPress={handleBook}
                style={[
                  styles.submitBtn,
                  SHADOWS.dark,
                  (selectedTableIds.length < tableCount || submitting) && styles.disabledBtn,
                ]}
              >
                <Text style={styles.submitTxt}>
                  {submitting
                    ? "Đang giữ bàn..."
                    : tableCount > 1
                      ? `Xác nhận đặt ${tableCount} bàn (${selectedTables.map((t) => t.tableCode).join(" + ")})`
                      : "Xác nhận đặt bàn"}
                </Text>
              </Pressable>
            </>
          )}
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1, backgroundColor: COLORS.white },
  content: { paddingHorizontal: 18, paddingTop: 14, paddingBottom: 120, gap: 14 },
  topRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  title: { fontSize: 22, fontWeight: "900", color: COLORS.dark },
  badge: { backgroundColor: COLORS.tint, paddingHorizontal: 12, paddingVertical: 5, borderRadius: 999 },
  badgeText: { fontSize: 11, fontWeight: "800", color: COLORS.red },
  switcher: {
    flexDirection: "row",
    gap: 6,
    padding: 4,
    borderRadius: 16,
    backgroundColor: COLORS.surface,
  },
  switchBtn: { flex: 1, height: 36, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  switchActiveWhite: { backgroundColor: COLORS.white },
  switchActiveRed: { backgroundColor: COLORS.red },
  switchTxt: { fontSize: 12, fontWeight: "800", color: COLORS.muted },
  switchTxtDark: { color: COLORS.dark },
  switchTxtWhite: { color: COLORS.white },
  listGap: { gap: 12 },
  msgOk: {
    backgroundColor: COLORS.safeTint,
    color: COLORS.safeGreen,
    padding: 12,
    borderRadius: 14,
    fontSize: 12,
    fontWeight: "700",
  },
  msgErr: {
    backgroundColor: COLORS.allergenTint,
    color: COLORS.allergenRed,
    padding: 12,
    borderRadius: 14,
    fontSize: 12,
    fontWeight: "700",
  },
  emptyCard: { borderRadius: 18, backgroundColor: COLORS.white, padding: 20, alignItems: "center" },
  emptyTxt: { fontSize: 12, color: COLORS.muted },
  bookingCard: { borderRadius: 20, backgroundColor: COLORS.white, padding: 14, gap: 10 },
  bookingTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  bookingCode: { fontSize: 13, fontWeight: "800", color: COLORS.dark },
  bookingSub: { fontSize: 11, color: COLORS.muted, marginTop: 2 },
  statusChip: { backgroundColor: COLORS.safeTint, paddingHorizontal: 9, paddingVertical: 4, borderRadius: 999 },
  statusChipTxt: { fontSize: 10, fontWeight: "800", color: COLORS.safeGreen },
  actionRow: { flexDirection: "row", gap: 8 },
  btnCheckin: {
    flex: 1,
    height: 36,
    borderRadius: 12,
    backgroundColor: COLORS.red,
    alignItems: "center",
    justifyContent: "center",
  },
  btnCheckinTxt: { color: COLORS.white, fontSize: 11, fontWeight: "800" },
  btnCancel: {
    paddingHorizontal: 14,
    height: 36,
    borderRadius: 12,
    backgroundColor: COLORS.surface,
    alignItems: "center",
    justifyContent: "center",
  },
  btnCancelTxt: { color: COLORS.dark, fontSize: 11, fontWeight: "800" },
  policyCard: {
    borderRadius: 12,
    backgroundColor: COLORS.blushBg,
    borderWidth: 1,
    borderColor: "#FFD6DC",
    padding: 10,
  },
  policyTxt: { fontSize: 11, fontWeight: "600", color: COLORS.dark, lineHeight: 16 },
  row2: { flexDirection: "row", gap: 10, alignItems: "center" },
  input: {
    flex: 1,
    minWidth: 0,
    height: 44,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 12,
    fontSize: 12,
    fontWeight: "700",
    color: COLORS.dark,
  },
  guestRow: { flexDirection: "row", gap: 6 },
  guestBtn: {
    minWidth: 40,
    height: 36,
    borderRadius: 12,
    backgroundColor: COLORS.surface,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 10,
  },
  guestBtnWide: {
    height: 36,
    borderRadius: 12,
    backgroundColor: COLORS.surface,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 12,
  },
  guestBtnActive: { backgroundColor: COLORS.dark },
  guestTxt: { fontSize: 12, fontWeight: "800", color: COLORS.muted },
  guestTxtActive: { color: COLORS.white },
  sectionBox: { gap: 6 },
  sectionTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  sectionLbl: { fontSize: 12, fontWeight: "800", color: COLORS.dark },
  sectionHint: { fontSize: 11, fontWeight: "700", color: COLORS.red },
  areaPillWarn: { backgroundColor: COLORS.red },
  multiHintBar: {
    borderRadius: 12,
    backgroundColor: COLORS.tint,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  multiHintTxt: { fontSize: 11.5, fontWeight: "800", color: COLORS.red },
  slotRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  slotBtn: {
    width: "31%",
    height: 38,
    borderRadius: 12,
    backgroundColor: COLORS.surface,
    alignItems: "center",
    justifyContent: "center",
  },
  slotBtnActive: { backgroundColor: COLORS.red },
  slotTxt: { fontSize: 12, fontWeight: "800", color: COLORS.dark },
  slotTxtActive: { color: COLORS.white },
  areaRow: { gap: 8 },
  areaPill: {
    paddingHorizontal: 14,
    height: 34,
    borderRadius: 999,
    backgroundColor: COLORS.surface,
    justifyContent: "center",
  },
  areaPillActive: { backgroundColor: COLORS.dark },
  areaTxt: { fontSize: 11, fontWeight: "700", color: COLORS.muted },
  areaTxtActive: { color: COLORS.white },
  tableGrid: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", gap: 10 },
  tableCard: { width: "48%", borderRadius: 18, padding: 12, gap: 4 },
  tableFree: { backgroundColor: COLORS.white },
  tablePicked: { backgroundColor: COLORS.dark },
  tableBusy: { backgroundColor: COLORS.surface, opacity: 0.55 },
  tableTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  tableCode: { fontSize: 14, fontWeight: "900", color: COLORS.dark },
  tableSub: { fontSize: 11, color: COLORS.muted },
  txtWhite: { color: COLORS.white },
  txtPink: { fontSize: 10, fontWeight: "800", color: COLORS.pink },
  txtGreen: { fontSize: 10, fontWeight: "800", color: COLORS.safeGreen },
  inputFull: {
    height: 44,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 14,
    fontSize: 13,
    fontWeight: "600",
    color: COLORS.dark,
  },
  submitBtn: {
    height: 48,
    borderRadius: 16,
    backgroundColor: COLORS.dark,
    alignItems: "center",
    justifyContent: "center",
  },
  disabledBtn: { opacity: 0.5 },
  submitTxt: { color: COLORS.white, fontSize: 13, fontWeight: "800" },
});

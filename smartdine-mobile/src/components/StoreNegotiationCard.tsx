import React from "react";
import { Linking, Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import type { BranchOption, ReservationPolicy } from "../types";
import { COLORS, SHADOWS } from "../theme";

export function StoreNegotiationCard({
  policy,
}: {
  policy: ReservationPolicy;
  branches?: BranchOption[];
  date?: string;
  time?: string;
  initialTables?: number;
  initialGuests?: number;
  customerName?: string;
  setCustomerName?: (v: string) => void;
  customerPhone?: string;
  setCustomerPhone?: (v: string) => void;
  defaultNote?: string;
}) {
  const hotlineDigits = (policy.hotline || "19006868").replace(/\s+/g, "");
  const phoneDigits = (policy.supportPhone || "0912345678").replace(/\s+/g, "");

  const handleCall = (num: string) => {
    Linking.openURL(`tel:${num}`).catch(() => {});
  };

  return (
    <View style={[styles.card, SHADOWS.card]}>
      <View style={styles.headerRow}>
        <View style={styles.iconWrap}>
          <Ionicons name="call" size={17} color={COLORS.white} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>Vui lòng liên hệ lễ tân cửa hàng</Text>
          <Text style={styles.badge}>
            Tự đặt online tối đa {policy.maxOnlineTables} bàn (≤ {policy.maxOnlineGuests} khách)
          </Text>
        </View>
      </View>

      <Text style={styles.desc}>
        Với nhu cầu từ {policy.maxOnlineTables + 1} bàn trở lên hoặc đoàn trên{" "}
        {policy.maxOnlineGuests} khách, hệ thống không thể tự sắp xếp ghép bàn liền kề. Quý khách
        vui lòng gọi trực tiếp lễ tân để được hỗ trợ giữ bàn &amp; sắp xếp chỗ ngồi chu đáo nhất!
      </Text>

      <View style={styles.callRow}>
        <Pressable onPress={() => handleCall(hotlineDigits)} style={[styles.callPrimary, SHADOWS.red]}>
          <Ionicons name="call" size={14} color={COLORS.white} />
          <Text style={styles.callPrimaryTxt}>Gọi Hotline {policy.hotline}</Text>
        </Pressable>
        <Pressable onPress={() => handleCall(phoneDigits)} style={styles.callSecondary}>
          <Ionicons name="call-outline" size={14} color={COLORS.red} />
          <Text style={styles.callSecondaryTxt}>{policy.supportPhone}</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 20,
    backgroundColor: "#FFF7F8",
    borderWidth: 1.5,
    borderColor: "#FFCDD3",
    padding: 14,
    gap: 10,
  },
  headerRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  iconWrap: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: COLORS.red,
    alignItems: "center",
    justifyContent: "center",
  },
  title: { fontSize: 13.5, fontWeight: "900", color: COLORS.dark },
  badge: { fontSize: 11, fontWeight: "800", color: COLORS.red, marginTop: 1 },
  desc: { fontSize: 11.5, color: COLORS.dark, lineHeight: 17 },
  callRow: { flexDirection: "row", gap: 8 },
  callPrimary: {
    flex: 1,
    height: 40,
    borderRadius: 12,
    backgroundColor: COLORS.red,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },
  callPrimaryTxt: { fontSize: 12, fontWeight: "800", color: COLORS.white },
  callSecondary: {
    flex: 1,
    height: 40,
    borderRadius: 12,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.red,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },
  callSecondaryTxt: { fontSize: 12, fontWeight: "800", color: COLORS.red },
});

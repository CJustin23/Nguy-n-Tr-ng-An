import React, { useState } from "react";
import {
  ActivityIndicator,
  Image,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import type { LoyaltyInfo } from "../types";
import { COLORS, GRADIENT_FOODGO, SHADOWS } from "../theme";
import { apiRequest, getApiBaseUrl, resolveAssetUrl } from "../services/api";
import { formatVnd, inferAllergensFromKitchenNote } from "../utils/vn";
import { resolveLoyaltyDisplay } from "../utils/loyalty";
import { KitchenNoteBox } from "../components/KitchenNoteBox";
import { NativeQrBox } from "../components/NativeQrBox";

const TASTE_OPTIONS = ["Thanh đạm", "Không cay", "Ít cay", "Cay nồng", "Chay", "Ít dầu mỡ", "Món nước"];
const DEFAULT_AVATAR_URL = "/images/avatar-an.jpg";

export function ProfileScreen({
  customerName,
  setCustomerName,
  customerPhone,
  setCustomerPhone,
  avatarUrl,
  setAvatarUrl,
  kitchenNote,
  setKitchenNote,
  flavorPreferences,
  setFlavorPreferences,
  favorites,
  loyalty,
  onBack,
  onSyncServerUrl,
  onSavedSuccess,
}: {
  customerName: string;
  setCustomerName: (v: string) => void;
  customerPhone: string;
  setCustomerPhone: (v: string) => void;
  avatarUrl: string;
  setAvatarUrl: (v: string) => void;
  kitchenNote: string;
  setKitchenNote: (v: string) => void;
  flavorPreferences: string[];
  setFlavorPreferences: React.Dispatch<React.SetStateAction<string[]>>;
  favorites: number[];
  loyalty?: LoyaltyInfo;
  onBack: () => void;
  onSyncServerUrl: (url: string) => void;
  onSavedSuccess: () => void;
}) {
  const [tasteOpen, setTasteOpen] = useState(false);
  const [showQr, setShowQr] = useState(false);
  const [showTierGuide, setShowTierGuide] = useState(false);
  const [showServerCfg, setShowServerCfg] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [avatarFeedback, setAvatarFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [serverInput, setServerInput] = useState(getApiBaseUrl());
  const [saving, setSaving] = useState(false);

  const handlePickFromGallery = async () => {
    if (uploadingAvatar) return;
    setAvatarFeedback(null);
    try {
      if (Platform.OS !== "web") {
        const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (!perm.granted) {
          setAvatarFeedback({
            ok: false,
            text: "Vui lòng cấp quyền truy cập Thư viện ảnh trong Cài đặt điện thoại.",
          });
          return;
        }
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.85,
      });

      if (result.canceled || !result.assets?.[0]) return;
      const asset = result.assets[0];

      setUploadingAvatar(true);
      const form = new FormData();
      const rawMime = (asset.mimeType || "").toLowerCase();
      const mimeType =
        rawMime === "image/png" || rawMime === "image/webp" || rawMime === "image/jpeg"
          ? rawMime
          : "image/jpeg";
      const ext = mimeType === "image/png" ? ".png" : mimeType === "image/webp" ? ".webp" : ".jpg";
      const fileName = asset.fileName?.replace(/\.(heic|heif)$/i, ".jpg") || `avatar-${Date.now()}${ext}`;

      if (Platform.OS === "web") {
        const blobRes = await fetch(asset.uri);
        const blob = await blobRes.blob();
        form.append("file", blob, fileName);
      } else {
        form.append(
          "file",
          {
            uri: asset.uri,
            name: fileName,
            type: mimeType,
          } as unknown as Blob
        );
      }

      const res = await fetch(`${getApiBaseUrl()}/api/users/me/avatar`, {
        method: "POST",
        body: form,
      });
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        avatarUrl?: string;
      };
      if (!res.ok || !data.avatarUrl) {
        setAvatarFeedback({
          ok: false,
          text: data.error || "Không thể tải ảnh lên (chỉ nhận JPG, PNG, WEBP ≤ 5MB).",
        });
        return;
      }

      setAvatarUrl(data.avatarUrl);
      setAvatarFeedback({ ok: true, text: "Đã cập nhật ảnh hồ sơ từ thư viện!" });
    } catch {
      setAvatarFeedback({ ok: false, text: "Không thể mở thư viện ảnh hoặc lỗi kết nối máy chủ." });
    } finally {
      setUploadingAvatar(false);
    }
  };

  const summary = resolveLoyaltyDisplay(loyalty);
  const tierIcon =
    summary.tierKey === "KIM_CUONG"
      ? "diamond"
      : summary.tierKey === "VANG"
      ? "trophy"
      : "medal-outline";

  const handleSave = async () => {
    setSaving(true);
    try {
      const { ok } = await apiRequest("/api/users/me/preferences", {
        method: "PUT",
        body: JSON.stringify({
          fullName: customerName,
          phone: customerPhone,
          avatarUrl,
          allergenCodes: inferAllergensFromKitchenNote(kitchenNote),
          flavorPreferences,
          favoriteItemIds: favorites,
        }),
      });
      if (ok) onSavedSuccess();
    } finally {
      setSaving(false);
    }
  };

  return (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      <LinearGradient colors={GRADIENT_FOODGO} style={styles.banner}>
        <View style={styles.bannerTop}>
          <Pressable onPress={onBack} style={styles.iconBtn}>
            <Ionicons name="arrow-back" size={20} color={COLORS.white} />
          </Pressable>
          <Pressable
            onPress={() => setShowServerCfg((v) => !v)}
            style={styles.iconBtn}
            accessibilityLabel="Cấu hình Server API"
          >
            <Ionicons name="settings-outline" size={20} color={COLORS.white} />
          </Pressable>
        </View>
      </LinearGradient>

      <View style={styles.sheet}>
        <Pressable
          disabled={uploadingAvatar}
          onPress={handlePickFromGallery}
          style={[styles.avatarWrap, SHADOWS.red]}
          accessibilityLabel="Chọn ảnh đại diện từ thư viện"
        >
          <Image
            source={{ uri: resolveAssetUrl(avatarUrl || DEFAULT_AVATAR_URL) }}
            style={styles.avatar}
          />
          <View style={styles.avatarCameraBadge}>
            {uploadingAvatar ? (
              <ActivityIndicator size="small" color={COLORS.white} />
            ) : (
              <Ionicons name="images" size={12} color={COLORS.white} />
            )}
          </View>
        </Pressable>

        <Pressable
          disabled={uploadingAvatar}
          onPress={handlePickFromGallery}
          style={[styles.changePhotoTrigger, uploadingAvatar && { opacity: 0.6 }]}
        >
          <Ionicons name="images-outline" size={13} color={COLORS.red} />
          <Text style={styles.changePhotoTxt}>
            {uploadingAvatar ? "Đang tải ảnh lên..." : "Chọn ảnh từ thư viện"}
          </Text>
        </Pressable>

        {avatarFeedback && (
          <Text style={avatarFeedback.ok ? styles.feedbackOk : styles.feedbackErr}>
            {avatarFeedback.text}
          </Text>
        )}

        {showServerCfg && (
          <View style={styles.serverBox}>
            <Text style={styles.serverLabel}>Địa chỉ Server SmartDine API (Wi-Fi LAN):</Text>
            <View style={styles.serverRow}>
              <TextInput
                value={serverInput}
                onChangeText={setServerInput}
                autoCapitalize="none"
                placeholder="http://192.168.1.170:3000"
                style={styles.serverInput}
              />
              <Pressable
                onPress={() => {
                  onSyncServerUrl(serverInput);
                  setShowServerCfg(false);
                }}
                style={styles.serverSave}
              >
                <Text style={styles.serverSaveTxt}>Kết nối</Text>
              </Pressable>
            </View>
          </View>
        )}

        <TextInput
          value={customerName}
          onChangeText={setCustomerName}
          placeholder="Họ tên"
          style={styles.input}
        />
        <TextInput
          value={customerPhone}
          onChangeText={setCustomerPhone}
          placeholder="Số điện thoại"
          keyboardType="phone-pad"
          style={styles.input}
        />

        <KitchenNoteBox
          label="Ghi chú mặc định với nhà bếp (Dị ứng & Lưu ý)"
          helper="Tự động điền sẵn khi bạn đặt món hoặc đặt bàn."
          value={kitchenNote}
          onChange={setKitchenNote}
          placeholder="VD: Mình dị ứng đậu phộng, không bỏ hành ngò, ít dầu mỡ..."
        />

        <Pressable onPress={() => setTasteOpen((v) => !v)} style={styles.accordionBtn}>
          <Text style={styles.accordionTxt} numberOfLines={1}>
            Khẩu vị yêu thích: {flavorPreferences.join(", ") || "Chưa chọn"}
          </Text>
          <Ionicons
            name={tasteOpen ? "chevron-down" : "chevron-forward"}
            size={16}
            color={COLORS.muted}
          />
        </Pressable>

        {tasteOpen && (
          <View style={styles.tasteBox}>
            {TASTE_OPTIONS.map((fl) => {
              const active = flavorPreferences.includes(fl);
              return (
                <Pressable
                  key={fl}
                  onPress={() =>
                    setFlavorPreferences((prev) =>
                      prev.includes(fl) ? prev.filter((x) => x !== fl) : [...prev, fl]
                    )
                  }
                  style={[styles.tasteChip, active ? styles.tasteChipDark : styles.tasteChipWhite]}
                >
                  <Text style={[styles.tasteTxt, active && styles.txtWhite]}>{fl}</Text>
                </Pressable>
              );
            })}
          </View>
        )}

        {/* Yum Rewards Loyalty Card */}
        <View style={[styles.loyaltyCard, SHADOWS.dark, { backgroundColor: summary.cardBgHex }]}>
          <View style={styles.loyaltyTop}>
            <View style={{ flex: 1, minWidth: 0, paddingRight: 8 }}>
              <View style={styles.tierRow}>
                <View style={[styles.tierBadge, { backgroundColor: summary.accentHex }]}>
                  <Ionicons name={tierIcon} size={12} color={summary.badgeTextHex} />
                  <Text style={[styles.tierBadgeTxt, { color: summary.badgeTextHex }]}>
                    {summary.tierLabel}
                  </Text>
                </View>
                <View style={styles.discountBadge}>
                  <Text style={styles.discountBadgeTxt}>
                    Yum Rewards ·{" "}
                    {summary.discountPercent > 0
                      ? `Giảm ${summary.discountPercent}% · x${summary.earnMultiplier}đ`
                      : `Tích điểm x${summary.earnMultiplier}`}
                  </Text>
                </View>
              </View>
              <Text style={styles.pointsText}>
                {summary.points} <Text style={styles.pointsUnit}>điểm đã chốt</Text>
              </Text>
              <Text style={styles.pointsBreakdown}>
                Chờ duyệt (khi Bếp hoàn tất): +{summary.pendingPoints} điểm · Tổng chi:{" "}
                {formatVnd(summary.totalSpent)}
              </Text>
            </View>
            <Pressable onPress={() => setShowQr((v) => !v)} style={styles.qrBtn}>
              <Ionicons name="qr-code" size={14} color={COLORS.white} />
              <Text style={styles.qrBtnTxt}>{showQr ? "Ẩn QR" : "QR quầy"}</Text>
            </Pressable>
          </View>

          <View style={styles.progressTrack}>
            <View
              style={[
                styles.progressFill,
                { width: `${summary.progressPct}%`, backgroundColor: summary.accentHex },
              ]}
            />
          </View>
          <Text style={styles.loyaltyNote}>
            {summary.nextTierName
              ? `Đạt ${summary.progressPct}% chặng · Cần thêm ${summary.pointsToNextTier} điểm đã hoàn tất (≈ ${formatVnd(
                  Math.ceil(((summary.pointsToNextTier * 10000) / Math.max(1, summary.earnMultiplier)) / 1000) * 1000
                )}) để lên Hạng ${summary.nextTierName}`
              : "Bạn đã đạt hạng cao nhất Kim Cương · Giảm tự động 10% & nhân x1.5 điểm!"}
          </Text>

          <View style={styles.perksBox}>
            {summary.currentPerks.map((perk, idx) => (
              <View key={idx} style={styles.perkItem}>
                <Ionicons name="checkmark-circle" size={12} color={summary.accentHex} />
                <Text style={styles.perkTxt}>{perk}</Text>
              </View>
            ))}
          </View>

          <Pressable
            onPress={() => setShowTierGuide((v) => !v)}
            style={styles.tierGuideToggle}
          >
            <Text style={styles.tierGuideToggleTxt}>
              {showTierGuide
                ? "Thu gọn lộ trình Bạc · Vàng · Kim Cương"
                : "Xem quyền lợi Bạc · Vàng · Kim Cương"}
            </Text>
            <Ionicons
              name={showTierGuide ? "chevron-up" : "chevron-down"}
              size={14}
              color={COLORS.white}
            />
          </Pressable>

          {showTierGuide && (
            <View style={styles.tierGuideList}>
              {summary.tiers.map((t) => {
                const isCurrent = t.key === summary.tierKey;
                const isUnlocked = summary.points >= t.minPoints;
                const needPts = Math.max(0, t.minPoints - summary.points);
                return (
                  <View
                    key={t.key}
                    style={[
                      styles.tierGuideCard,
                      isCurrent && { borderColor: t.accentHex, borderWidth: 1.5 },
                    ]}
                  >
                    <View style={styles.tierGuideHead}>
                      <View style={[styles.tierMiniPill, { backgroundColor: t.accentHex }]}>
                        <Text style={[styles.tierMiniTxt, { color: t.badgeTextHex }]}>
                          {t.label}
                        </Text>
                      </View>
                      <Text style={styles.tierRangeTxt}>
                        {t.maxPoints !== null ? `${t.minPoints}–${t.maxPoints} điểm` : `${t.minPoints}+ điểm`}
                      </Text>
                      <Text
                        style={[
                          styles.tierStatusTxt,
                          { color: isCurrent ? t.accentHex : isUnlocked ? "#86EFAC" : "rgba(255,255,255,0.65)" },
                        ]}
                      >
                        {isCurrent ? "Đang ở hạng này" : isUnlocked ? "Đã vượt qua" : `Còn ${needPts} điểm`}
                      </Text>
                    </View>
                    <Text style={styles.tierDiscountLine}>
                      {t.discountPercent > 0
                        ? `Ưu đãi: Giảm ${t.discountPercent}% mọi đơn · Tích điểm x${t.earnMultiplier ?? 1}`
                        : "Ưu đãi: Hạng khởi đầu · 10.000đ = 1 điểm (x1)"}
                    </Text>
                    {t.perks.map((p, i) => (
                      <Text key={i} style={styles.tierPerkBullet}>
                        • {p}
                      </Text>
                    ))}
                  </View>
                );
              })}
            </View>
          )}

          {showQr && (
            <View style={styles.qrReveal}>
              <NativeQrBox
                value={`SMARTDINE-MEMBER:${customerPhone}:${summary.tier}:${summary.points}`}
                size={124}
              />
              <Text style={styles.qrCaption}>Đưa mã này tại quầy để tích điểm Yum Rewards</Text>
            </View>
          )}
        </View>

        <Pressable disabled={saving} onPress={handleSave} style={[styles.saveBtn, SHADOWS.dark]}>
          <Ionicons name="save-outline" size={16} color={COLORS.white} />
          <Text style={styles.saveTxt}>{saving ? "Đang lưu..." : "Lưu hồ sơ"}</Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1, backgroundColor: COLORS.white },
  content: { paddingBottom: 40 },
  banner: { height: 132, paddingHorizontal: 16, paddingTop: 14 },
  bannerTop: { flexDirection: "row", justifyContent: "space-between" },
  iconBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: "rgba(255,255,255,0.22)",
    alignItems: "center",
    justifyContent: "center",
  },
  sheet: {
    marginTop: -28,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    backgroundColor: COLORS.white,
    paddingHorizontal: 18,
    paddingTop: 58,
    gap: 12,
  },
  avatarWrap: {
    position: "absolute",
    top: -46,
    alignSelf: "center",
    width: 92,
    height: 92,
    borderRadius: 24,
    borderWidth: 4,
    borderColor: COLORS.red,
    overflow: "hidden",
    backgroundColor: COLORS.white,
  },
  avatar: { width: "100%", height: "100%" },
  avatarCameraBadge: {
    position: "absolute",
    right: 4,
    bottom: 4,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: COLORS.red,
    borderWidth: 2,
    borderColor: COLORS.white,
    alignItems: "center",
    justifyContent: "center",
  },
  changePhotoTrigger: {
    alignSelf: "center",
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: COLORS.tint,
    marginTop: -4,
  },
  changePhotoTxt: { fontSize: 11, fontWeight: "800", color: COLORS.red },
  serverBox: {
    borderRadius: 16,
    backgroundColor: COLORS.surface,
    padding: 12,
    gap: 8,
  },
  serverLabel: { fontSize: 11, fontWeight: "700", color: COLORS.dark },
  serverRow: { flexDirection: "row", gap: 8 },
  serverInput: {
    flex: 1,
    minWidth: 0,
    height: 38,
    borderRadius: 10,
    backgroundColor: COLORS.white,
    paddingHorizontal: 10,
    fontSize: 11,
    color: COLORS.dark,
  },
  serverSave: {
    paddingHorizontal: 14,
    height: 38,
    borderRadius: 10,
    backgroundColor: COLORS.red,
    alignItems: "center",
    justifyContent: "center",
  },
  serverSaveTxt: { color: COLORS.white, fontSize: 11, fontWeight: "800" },
  input: {
    height: 46,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 14,
    fontSize: 13,
    fontWeight: "700",
    color: COLORS.dark,
  },
  accordionBtn: {
    height: 46,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  accordionTxt: { flex: 1, fontSize: 12, fontWeight: "700", color: COLORS.dark },
  tasteBox: {
    borderRadius: 16,
    backgroundColor: COLORS.surface,
    padding: 12,
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 7,
  },
  tasteChip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999 },
  tasteChipDark: { backgroundColor: COLORS.dark },
  tasteChipWhite: { backgroundColor: COLORS.white },
  tasteTxt: { fontSize: 11, fontWeight: "700", color: COLORS.muted },
  txtWhite: { color: COLORS.white },
  loyaltyCard: { borderRadius: 20, backgroundColor: COLORS.espresso, padding: 16, gap: 10 },
  loyaltyTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" },
  tierRow: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 6 },
  tierBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 999,
  },
  tierBadgeTxt: { fontSize: 10, fontWeight: "900", textTransform: "uppercase" },
  discountBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    backgroundColor: "rgba(255,255,255,0.14)",
  },
  discountBadgeTxt: { fontSize: 10, fontWeight: "700", color: COLORS.white },
  pointsText: { fontSize: 22, fontWeight: "900", color: COLORS.white, marginTop: 4 },
  pointsUnit: { fontSize: 12, fontWeight: "600", color: "rgba(255,255,255,0.75)" },
  pointsBreakdown: { fontSize: 10, color: "rgba(255,255,255,0.72)", marginTop: 2 },
  qrBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: "rgba(255,255,255,0.16)",
  },
  qrBtnTxt: { fontSize: 10, fontWeight: "800", color: COLORS.white },
  progressTrack: {
    height: 7,
    borderRadius: 4,
    backgroundColor: "rgba(255,255,255,0.15)",
    overflow: "hidden",
  },
  progressFill: { height: "100%", borderRadius: 4, backgroundColor: COLORS.yellow },
  loyaltyNote: { fontSize: 10.5, fontWeight: "600", color: "rgba(255,255,255,0.86)", lineHeight: 15 },
  perksBox: {
    borderRadius: 14,
    backgroundColor: "rgba(255,255,255,0.08)",
    padding: 10,
    gap: 5,
  },
  perkItem: { flexDirection: "row", alignItems: "flex-start", gap: 6 },
  perkTxt: { flex: 1, minWidth: 0, fontSize: 10.5, color: "rgba(255,255,255,0.86)", lineHeight: 14 },
  tierGuideToggle: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 12,
    backgroundColor: "rgba(255,255,255,0.12)",
  },
  tierGuideToggleTxt: { fontSize: 11, fontWeight: "800", color: COLORS.white },
  tierGuideList: { gap: 8 },
  tierGuideCard: {
    borderRadius: 14,
    backgroundColor: "rgba(0,0,0,0.22)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
    padding: 10,
    gap: 4,
  },
  tierGuideHead: { flexDirection: "row", alignItems: "center", gap: 8 },
  tierMiniPill: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999 },
  tierMiniTxt: { fontSize: 10, fontWeight: "900" },
  tierRangeTxt: { flex: 1, fontSize: 10, fontWeight: "700", color: "rgba(255,255,255,0.8)" },
  tierStatusTxt: { fontSize: 10, fontWeight: "800" },
  tierDiscountLine: { fontSize: 10.5, fontWeight: "800", color: COLORS.white, marginTop: 2 },
  tierPerkBullet: { fontSize: 10, color: "rgba(255,255,255,0.75)", lineHeight: 14 },
  qrReveal: {
    borderRadius: 16,
    backgroundColor: COLORS.white,
    padding: 14,
    alignItems: "center",
    gap: 8,
  },
  qrCaption: { fontSize: 10, fontWeight: "700", color: COLORS.muted },
  feedbackOk: {
    fontSize: 11,
    fontWeight: "700",
    color: COLORS.safeGreen,
    backgroundColor: COLORS.safeTint,
    padding: 8,
    borderRadius: 10,
  },
  feedbackErr: {
    fontSize: 11,
    fontWeight: "700",
    color: COLORS.allergenRed,
    backgroundColor: COLORS.allergenTint,
    padding: 8,
    borderRadius: 10,
  },
  saveBtn: {
    height: 48,
    borderRadius: 16,
    backgroundColor: COLORS.dark,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  saveTxt: { color: COLORS.white, fontSize: 13, fontWeight: "800" },
});

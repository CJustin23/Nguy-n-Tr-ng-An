import React, { useEffect, useState } from "react";
import {
  Image,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import type { MenuItem } from "../types";
import { COLORS, SHADOWS } from "../theme";
import { resolveAssetUrl } from "../services/api";
import { BEST_SELLER_NAMES, formatVnd, getDishRating } from "../utils/vn";
import { KitchenNoteBox } from "./KitchenNoteBox";

const SPICY_LABELS = ["Không cay", "Ít cay", "Cay vừa", "Cay nồng"];
const SUGAR_LEVELS = ["0% đường", "30% đường", "50% đường", "70% đường", "100% đường"];
const ICE_LEVELS = ["Ít đá", "Đá vừa", "Nhiều đá", "Không đá"];
const DRINK_EXTRAS = ["Trân châu trắng", "Thạch đào", "Thêm lát cam sả", "Ít đá để riêng"];
const DESSERT_EXTRAS = ["Thêm hạnh nhân rang", "Thêm trân châu", "Nước cốt dừa riêng", "Ít ngọt"];
const SAVORY_TOPPINGS = ["Trứng ốp la", "Chả quế", "Bò tái thêm", "Quẩy giòn"];
const SAVORY_SIDES = ["Rau thơm", "Dưa chua", "Nước mắm ớt", "Trà đá"];

export function DishDetailModal({
  dish,
  liked,
  onClose,
  onToggleFavorite,
  onConfirmAdd,
}: {
  dish: MenuItem | null;
  liked: boolean;
  onClose: () => void;
  onToggleFavorite: (id: number) => void;
  onConfirmAdd: (dish: MenuItem, qty: number, note: string) => void;
}) {
  const [qty, setQty] = useState(1);
  const [spicy, setSpicy] = useState(1);
  const [drinkSugar, setDrinkSugar] = useState("70% đường");
  const [drinkIce, setDrinkIce] = useState("Đá vừa");
  const [selectedOptions, setSelectedOptions] = useState<string[]>([]);
  const [dishNote, setDishNote] = useState("");

  useEffect(() => {
    if (!dish) return;
    setQty(1);
    setSpicy(dish.spicyLevel);
    setDrinkSugar("70% đường");
    setDrinkIce("Đá vừa");
    setSelectedOptions([]);
    setDishNote("");
  }, [dish]);

  if (!dish) return null;

  const toggleOption = (opt: string) => {
    setSelectedOptions((prev) =>
      prev.includes(opt) ? prev.filter((x) => x !== opt) : [...prev, opt]
    );
  };

  const handleConfirm = () => {
    if (!dish.isAvailable) return;
    const parts: string[] = [];
    if (dish.categorySlug === "do-uong") {
      parts.push(drinkSugar, drinkIce);
    } else if (dish.categorySlug !== "trang-mieng") {
      if (spicy !== dish.spicyLevel) parts.push(SPICY_LABELS[spicy]);
    }
    if (selectedOptions.length > 0) parts.push(selectedOptions.join(", "));
    if (dishNote.trim()) parts.push(dishNote.trim());
    onConfirmAdd(dish, qty, parts.join(" · "));
  };

  return (
    <Modal visible={Boolean(dish)} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={styles.safeArea}>
        {/* Top Bar */}
        <View style={styles.topBar}>
          <Pressable onPress={onClose} style={styles.roundBtn} accessibilityLabel="Quay lại">
            <Ionicons name="arrow-back" size={20} color={COLORS.dark} />
          </Pressable>
          <Pressable
            onPress={() => onToggleFavorite(dish.id)}
            style={styles.roundBtn}
            accessibilityLabel="Yêu thích"
          >
            <Ionicons
              name={liked ? "heart" : "heart-outline"}
              size={22}
              color={liked ? COLORS.red : COLORS.dark}
            />
          </Pressable>
        </View>

        <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent}>
          <View style={styles.heroImgWrap}>
            <Image
              source={{ uri: resolveAssetUrl(dish.imageUrl) }}
              style={styles.heroImg}
              resizeMode="contain"
            />
          </View>

          <View style={styles.titleSection}>
            <View style={styles.pillRow}>
              <View style={styles.catBadge}>
                <Text style={styles.catBadgeText}>{dish.categoryName}</Text>
              </View>
              {BEST_SELLER_NAMES.has(dish.name) && (
                <View style={styles.bestBadge}>
                  <Text style={styles.bestBadgeText}>Quán khuyên dùng</Text>
                </View>
              )}
            </View>
            <Text style={styles.dishName}>{dish.name}</Text>
            <View style={styles.ratingRow}>
              <Ionicons name="star" size={14} color={COLORS.star} />
              <Text style={styles.ratingText}>{getDishRating(dish.id)} — 15 phút</Text>
            </View>
            <Text style={styles.descText}>{dish.description}</Text>
          </View>

          {/* Informational Allergen Notice */}
          {dish.allergens.length > 0 && (
            <View style={styles.allergenBanner}>
              <Ionicons name="alert-circle" size={17} color={COLORS.allergenRed} />
              <Text style={styles.allergenText}>
                Thành phần có chứa{" "}
                {dish.allergens.map((a) => a.nameVi.split(" (")[0].split(" /")[0]).join(", ")} — hãy
                ghi chú với nhà bếp bên dưới nếu bạn cần tránh nhé!
              </Text>
            </View>
          )}

          {/* Quantity Row */}
          <View style={styles.qtyRow}>
            <Text style={styles.sectionLabel}>
              {dish.categorySlug === "do-uong" ? "Số ly / phần" : "Số phần"}
            </Text>
            <View style={styles.stepper}>
              <Pressable
                onPress={() => setQty((q) => Math.max(1, q - 1))}
                style={[styles.stepBtn, SHADOWS.red]}
              >
                <Ionicons name="remove" size={16} color={COLORS.white} />
              </Pressable>
              <Text style={styles.qtyVal}>{qty}</Text>
              <Pressable onPress={() => setQty((q) => q + 1)} style={[styles.stepBtn, SHADOWS.red]}>
                <Ionicons name="add" size={16} color={COLORS.white} />
              </Pressable>
            </View>
          </View>

          {/* Category-Specific Customizations */}
          {dish.categorySlug === "do-uong" ? (
            <View style={styles.groupStack}>
              <View style={styles.subGroup}>
                <Text style={styles.sectionLabel}>Mức đường (Chuẩn Heytea)</Text>
                <View style={styles.wrapRow}>
                  {SUGAR_LEVELS.map((lv) => {
                    const active = drinkSugar === lv;
                    return (
                      <Pressable
                        key={lv}
                        onPress={() => setDrinkSugar(lv)}
                        style={[styles.optChip, active ? styles.optActiveRed : styles.optIdle]}
                      >
                        <Text style={[styles.optText, active && styles.optTextActive]}>{lv}</Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              <View style={styles.subGroup}>
                <Text style={styles.sectionLabel}>Mức đá</Text>
                <View style={styles.wrapRow}>
                  {ICE_LEVELS.map((ice) => {
                    const active = drinkIce === ice;
                    return (
                      <Pressable
                        key={ice}
                        onPress={() => setDrinkIce(ice)}
                        style={[styles.optChip, active ? styles.optActiveDark : styles.optIdle]}
                      >
                        <Text style={[styles.optText, active && styles.optTextActive]}>{ice}</Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              <View style={styles.subGroup}>
                <Text style={styles.sectionLabel}>Tùy chọn thêm</Text>
                <View style={styles.wrapRow}>
                  {DRINK_EXTRAS.map((opt) => {
                    const picked = selectedOptions.includes(opt);
                    return (
                      <Pressable
                        key={opt}
                        onPress={() => toggleOption(opt)}
                        style={[styles.optChip, picked ? styles.optTint : styles.optIdle]}
                      >
                        <Text style={[styles.optText, picked && styles.optTintText]}>
                          {picked ? "✓ " : "+ "}
                          {opt}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            </View>
          ) : dish.categorySlug === "trang-mieng" ? (
            <View style={styles.subGroup}>
              <Text style={styles.sectionLabel}>Tùy chọn tráng miệng</Text>
              <View style={styles.wrapRow}>
                {DESSERT_EXTRAS.map((opt) => {
                  const picked = selectedOptions.includes(opt);
                  return (
                    <Pressable
                      key={opt}
                      onPress={() => toggleOption(opt)}
                      style={[styles.optChip, picked ? styles.optActiveRed : styles.optIdle]}
                    >
                      <Text style={[styles.optText, picked && styles.optTextActive]}>
                        {picked ? "✓ " : "+ "}
                        {opt}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          ) : (
            <View style={styles.groupStack}>
              <View style={styles.subGroup}>
                <Text style={styles.sectionLabel}>Độ cay ({SPICY_LABELS[spicy]})</Text>
                <View style={styles.wrapRow}>
                  {SPICY_LABELS.map((lbl, idx) => {
                    const active = spicy === idx;
                    return (
                      <Pressable
                        key={lbl}
                        onPress={() => setSpicy(idx)}
                        style={[styles.optChip, active ? styles.optActiveRed : styles.optIdle]}
                      >
                        <Text style={[styles.optText, active && styles.optTextActive]}>{lbl}</Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              <View style={styles.subGroup}>
                <Text style={styles.sectionLabel}>Toppings thêm</Text>
                <View style={styles.wrapRow}>
                  {SAVORY_TOPPINGS.map((opt) => {
                    const picked = selectedOptions.includes(opt);
                    return (
                      <Pressable
                        key={opt}
                        onPress={() => toggleOption(opt)}
                        style={[styles.optChip, picked ? styles.optActiveDark : styles.optIdle]}
                      >
                        <Text style={[styles.optText, picked && styles.optTextActive]}>
                          {picked ? "✓ " : "+ "}
                          {opt}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              <View style={styles.subGroup}>
                <Text style={styles.sectionLabel}>Món ăn kèm</Text>
                <View style={styles.wrapRow}>
                  {SAVORY_SIDES.map((opt) => {
                    const picked = selectedOptions.includes(opt);
                    return (
                      <Pressable
                        key={opt}
                        onPress={() => toggleOption(opt)}
                        style={[styles.optChip, picked ? styles.optTint : styles.optIdle]}
                      >
                        <Text style={[styles.optText, picked && styles.optTintText]}>
                          {picked ? "✓ " : "+ "}
                          {opt}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            </View>
          )}

          {/* Free-text Kitchen Note right inside dish sheet */}
          <KitchenNoteBox
            compact
            label="Ghi chú với nhà bếp cho món này"
            value={dishNote}
            onChange={setDishNote}
            placeholder="VD: Dị ứng đậu phộng, không bỏ hành ngò, ít béo..."
          />
        </ScrollView>

        {/* Sticky Bottom CTA Bar */}
        <View style={styles.bottomBar}>
          <View style={[styles.pricePill, SHADOWS.red]}>
            <Text style={styles.pricePillText}>{formatVnd(dish.price * qty)}</Text>
          </View>
          <Pressable
            onPress={handleConfirm}
            disabled={!dish.isAvailable}
            style={[
              styles.orderBtn,
              SHADOWS.dark,
              !dish.isAvailable && styles.orderBtnDisabled,
            ]}
          >
            <Text style={styles.orderBtnText}>
              {dish.isAvailable ? "ĐẶT NGAY" : "TẠM HẾT MÓN"}
            </Text>
          </Pressable>
        </View>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    width: "100%",
    maxWidth: Platform.OS === "web" ? 430 : undefined,
    alignSelf: "center",
    backgroundColor: COLORS.white,
  },
  topBar: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 4,
  },
  roundBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: COLORS.surface,
    alignItems: "center",
    justifyContent: "center",
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingBottom: 24,
    gap: 16,
  },
  heroImgWrap: {
    height: 190,
    alignItems: "center",
    justifyContent: "center",
  },
  heroImg: {
    width: "100%",
    height: "100%",
  },
  titleSection: {
    gap: 4,
  },
  pillRow: {
    flexDirection: "row",
    gap: 6,
    marginBottom: 4,
  },
  catBadge: {
    backgroundColor: COLORS.tint,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 999,
  },
  catBadgeText: {
    fontSize: 10,
    fontWeight: "800",
    color: COLORS.red,
  },
  bestBadge: {
    backgroundColor: COLORS.goldBg,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 999,
  },
  bestBadgeText: {
    fontSize: 10,
    fontWeight: "800",
    color: COLORS.goldText,
  },
  dishName: {
    fontSize: 22,
    fontWeight: "900",
    color: COLORS.dark,
  },
  ratingRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  ratingText: {
    fontSize: 12,
    fontWeight: "700",
    color: COLORS.muted,
  },
  descText: {
    fontSize: 13,
    color: COLORS.muted,
    lineHeight: 19,
    marginTop: 4,
  },
  allergenBanner: {
    flexDirection: "row",
    gap: 8,
    alignItems: "flex-start",
    backgroundColor: COLORS.allergenTint,
    borderWidth: 1,
    borderColor: COLORS.allergenBorder,
    borderRadius: 14,
    padding: 12,
  },
  allergenText: {
    flex: 1,
    fontSize: 11,
    fontWeight: "700",
    color: COLORS.allergenRed,
    lineHeight: 16,
  },
  qtyRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  sectionLabel: {
    fontSize: 13,
    fontWeight: "800",
    color: COLORS.dark,
  },
  stepper: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  stepBtn: {
    width: 34,
    height: 34,
    borderRadius: 11,
    backgroundColor: COLORS.red,
    alignItems: "center",
    justifyContent: "center",
  },
  qtyVal: {
    fontSize: 16,
    fontWeight: "900",
    color: COLORS.dark,
    minWidth: 20,
    textAlign: "center",
  },
  groupStack: {
    gap: 14,
  },
  subGroup: {
    gap: 8,
  },
  wrapRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  optChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
  },
  optIdle: {
    backgroundColor: COLORS.surface,
  },
  optActiveRed: {
    backgroundColor: COLORS.red,
  },
  optActiveDark: {
    backgroundColor: COLORS.dark,
  },
  optTint: {
    backgroundColor: COLORS.tint,
    borderWidth: 1,
    borderColor: COLORS.red,
  },
  optText: {
    fontSize: 11,
    fontWeight: "700",
    color: COLORS.dark,
  },
  optTextActive: {
    color: COLORS.white,
  },
  optTintText: {
    color: COLORS.red,
  },
  bottomBar: {
    flexDirection: "row",
    gap: 12,
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    backgroundColor: COLORS.white,
  },
  pricePill: {
    paddingHorizontal: 18,
    height: 48,
    borderRadius: 16,
    backgroundColor: COLORS.red,
    alignItems: "center",
    justifyContent: "center",
  },
  pricePillText: {
    color: COLORS.white,
    fontSize: 15,
    fontWeight: "900",
  },
  orderBtn: {
    flex: 1,
    height: 48,
    borderRadius: 16,
    backgroundColor: COLORS.dark,
    alignItems: "center",
    justifyContent: "center",
  },
  orderBtnDisabled: {
    opacity: 0.5,
  },
  orderBtnText: {
    color: COLORS.white,
    fontSize: 13,
    fontWeight: "900",
  },
});

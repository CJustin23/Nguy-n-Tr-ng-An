import React from "react";
import { Image, Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import type { MenuItem } from "../types";
import { COLORS, SHADOWS } from "../theme";
import { resolveAssetUrl } from "../services/api";
import { BEST_SELLER_NAMES, formatVnd, getDishRating } from "../utils/vn";

/** Native 2-Column Foodgo Dish Card matching /app mobile UI. */
export function DishCard({
  item,
  liked,
  onPress,
  onToggleFavorite,
  widthStyle,
}: {
  item: MenuItem;
  liked: boolean;
  onPress: () => void;
  onToggleFavorite: () => void;
  widthStyle?: { width: "48%" } | { width: number };
}) {
  const showVeg =
    item.isVegetarian && item.categorySlug !== "do-uong" && item.categorySlug !== "trang-mieng";
  const isBest = BEST_SELLER_NAMES.has(item.name);

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.card,
        SHADOWS.card,
        widthStyle,
        !item.isAvailable && styles.disabled,
        pressed && styles.pressed,
      ]}
    >
      {(showVeg || isBest || !item.isAvailable) && (
        <View style={styles.badgeRow}>
          {showVeg && (
            <View style={styles.vegBadge}>
              <Ionicons name="leaf" size={9} color={COLORS.safeGreen} />
              <Text style={styles.vegText}>Chay</Text>
            </View>
          )}
          {isBest && item.isAvailable && (
            <View style={styles.bestBadge}>
              <Text style={styles.bestText}>Phải thử</Text>
            </View>
          )}
          {!item.isAvailable && (
            <View style={styles.outBadge}>
              <Text style={styles.outText}>Tạm hết</Text>
            </View>
          )}
        </View>
      )}

      <View style={styles.imageBox}>
        <Image
          source={{ uri: resolveAssetUrl(item.imageUrl) }}
          style={styles.image}
          resizeMode="contain"
        />
      </View>

      <View style={styles.infoBlock}>
        <Text style={styles.catLabel} numberOfLines={1}>
          {item.categoryName}
        </Text>
        <Text style={styles.title} numberOfLines={1}>
          {item.name}
        </Text>
        <Text style={styles.price}>{formatVnd(item.price)}</Text>
      </View>

      <View style={styles.footerRow}>
        <View style={styles.ratingRow}>
          <Ionicons name="star" size={13} color={COLORS.star} />
          <Text style={styles.ratingText}>{getDishRating(item.id)}</Text>
        </View>
        <Pressable
          onPress={(e) => {
            e.stopPropagation();
            onToggleFavorite();
          }}
          hitSlop={8}
          accessibilityLabel="Yêu thích"
        >
          <Ionicons
            name={liked ? "heart" : "heart-outline"}
            size={17}
            color={liked ? COLORS.red : COLORS.dark}
          />
        </Pressable>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 20,
    backgroundColor: COLORS.white,
    padding: 12,
    justifyContent: "space-between",
    position: "relative",
    marginBottom: 12,
  },
  disabled: {
    opacity: 0.6,
  },
  pressed: {
    transform: [{ scale: 0.97 }],
  },
  badgeRow: {
    position: "absolute",
    top: 8,
    left: 8,
    zIndex: 2,
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 4,
  },
  vegBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 2,
    backgroundColor: COLORS.safeTint,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 999,
  },
  vegText: {
    fontSize: 9,
    fontWeight: "800",
    color: COLORS.safeGreen,
  },
  bestBadge: {
    backgroundColor: COLORS.goldBg,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 999,
  },
  bestText: {
    fontSize: 9,
    fontWeight: "800",
    color: COLORS.goldText,
  },
  outBadge: {
    backgroundColor: COLORS.dark,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 999,
  },
  outText: {
    fontSize: 9,
    fontWeight: "800",
    color: COLORS.white,
  },
  imageBox: {
    height: 92,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 6,
  },
  image: {
    width: "100%",
    height: "100%",
  },
  infoBlock: {
    gap: 2,
  },
  catLabel: {
    fontSize: 10,
    fontWeight: "700",
    color: COLORS.red,
  },
  title: {
    fontSize: 13,
    fontWeight: "800",
    color: COLORS.dark,
  },
  price: {
    fontSize: 12,
    fontWeight: "700",
    color: COLORS.muted,
  },
  footerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingTop: 8,
  },
  ratingRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  ratingText: {
    fontSize: 12,
    fontWeight: "800",
    color: COLORS.dark,
  },
});

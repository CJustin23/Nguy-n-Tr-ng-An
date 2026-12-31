import React, { useMemo, useState } from "react";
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
import type { Category, HeroBannerSlide, MenuItem } from "../types";
import { COLORS, SHADOWS } from "../theme";
import { resolveAssetUrl } from "../services/api";
import {
  filterAndAnalyzeMenu,
  formatVnd,
  resolveCategoryAfterSearchChange,
} from "../utils/vn";
import { DishCard } from "../components/DishCard";

export function HomeScreen({
  items,
  categories,
  heroBanners = [],
  loadingMenu,
  favorites,
  avatarUrl,
  kitchenNote,
  cartCount,
  cartTotal,
  noSpicyOnly,
  setNoSpicyOnly,
  vegOnly,
  setVegOnly,
  onSelectDish,
  onToggleFavorite,
  onReplaySplash,
  onOpenCart,
  onOpenProfile,
}: {
  items: MenuItem[];
  categories: Category[];
  heroBanners?: HeroBannerSlide[];
  loadingMenu: boolean;
  favorites: number[];
  avatarUrl: string;
  kitchenNote: string;
  cartCount: number;
  cartTotal: number;
  noSpicyOnly: boolean;
  setNoSpicyOnly: React.Dispatch<React.SetStateAction<boolean>>;
  vegOnly: boolean;
  setVegOnly: React.Dispatch<React.SetStateAction<boolean>>;
  onSelectDish: (item: MenuItem) => void;
  onToggleFavorite: (id: number) => void;
  onReplaySplash: () => void;
  onOpenCart: () => void;
  onOpenProfile: () => void;
}) {
  const [query, setQuery] = useState("");
  const [activeCategory, setActiveCategory] = useState("all");
  const [autoExpandedFrom, setAutoExpandedFrom] = useState<string | null>(null);
  const [filterOpen, setFilterOpen] = useState(false);
  const [favoritesOnly, setFavoritesOnly] = useState(false);

  const menuAnalysis = useMemo(
    () =>
      filterAndAnalyzeMenu({
        items,
        categories,
        query,
        activeCategory,
        favoritesOnly,
        favoriteIds: favorites,
      }),
    [items, categories, query, activeCategory, favoritesOnly, favorites]
  );

  const displayedItems = menuAnalysis.visibleItems;
  const hasQuery = query.trim().length > 0;
  const activeCatName = categories.find((c) => c.slug === activeCategory)?.name ?? activeCategory;
  const autoFromName =
    categories.find((c) => c.slug === autoExpandedFrom)?.name ?? autoExpandedFrom;

  const handleQueryChange = (next: string) => {
    setQuery(next);
    if (!next.trim()) {
      setAutoExpandedFrom(null);
      return;
    }
    const resolved = resolveCategoryAfterSearchChange({
      items,
      nextQuery: next,
      activeCategory,
      favoritesOnly,
      favoriteIds: favorites,
    });
    if (resolved.nextCategory !== activeCategory) {
      setActiveCategory(resolved.nextCategory);
      setAutoExpandedFrom(resolved.autoExpandedFrom);
    }
  };

  const handleSelectCategory = (slug: string) => {
    setAutoExpandedFrom(null);
    setActiveCategory(slug);
  };

  const renderTwoColumnRows = (list: MenuItem[]) => {
    const rows: MenuItem[][] = [];
    for (let i = 0; i < list.length; i += 2) {
      rows.push(list.slice(i, i + 2));
    }
    return rows.map((pair, rIdx) => (
      <View key={rIdx} style={styles.gridRow}>
        {pair.map((it) => (
          <DishCard
            key={it.id}
            item={it}
            liked={favorites.includes(it.id)}
            widthStyle={{ width: "48%" }}
            onPress={() => onSelectDish(it)}
            onToggleFavorite={() => onToggleFavorite(it.id)}
          />
        ))}
        {pair.length === 1 && <View style={styles.emptyCol} />}
      </View>
    ));
  };

  return (
    <View style={styles.container}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Top Foodgo Header */}
        <View style={styles.headerRow}>
          <View style={styles.headerLeft}>
            <Text style={styles.brandTitle}>SmartDine</Text>
            <Text style={styles.brandSub} numberOfLines={1}>
              Chọn món ngon chuẩn vị
            </Text>
          </View>
          <View style={styles.headerRight}>
            <Pressable onPress={onReplaySplash} style={styles.yumReplayBtn}>
              <Ionicons name="play" size={12} color={COLORS.red} />
              <Text style={styles.yumReplayText}>Yum!</Text>
            </Pressable>
            <Pressable onPress={onOpenProfile} style={[styles.avatarWrap, SHADOWS.red]}>
              <Image
                source={{ uri: resolveAssetUrl(avatarUrl || "/images/avatar-an.jpg") }}
                style={styles.avatar}
              />
            </Pressable>
          </View>
        </View>

        {/* Foodgo Search Bar + Red Filter Toggle */}
        <View style={styles.searchRow}>
          <View style={[styles.searchBox, SHADOWS.card]}>
            <Ionicons name="search" size={18} color={COLORS.dark} />
            <TextInput
              value={query}
              onChangeText={handleQueryChange}
              placeholder="Tìm kiếm món ngon..."
              placeholderTextColor={COLORS.muted}
              style={styles.searchInput}
            />
            {query.length > 0 && (
              <Pressable onPress={() => handleQueryChange("")} hitSlop={8}>
                <Ionicons name="close-circle" size={18} color={COLORS.muted} />
              </Pressable>
            )}
          </View>

          <Pressable
            onPress={() => setFilterOpen((v) => !v)}
            style={[styles.filterBtn, SHADOWS.red]}
            accessibilityLabel="Bộ lọc"
          >
            <Ionicons name="options" size={20} color={COLORS.white} />
            {(noSpicyOnly || vegOnly || favoritesOnly) && <View style={styles.filterDot} />}
          </Pressable>
        </View>

        {/* Quick Filter Drawer (No Allergen Checkboxes -> Links to Kitchen Note) */}
        {filterOpen && (
          <View style={[styles.filterCard, SHADOWS.card]}>
            <View style={styles.filterHeader}>
              <Text style={styles.filterTitle}>Lọc nhanh</Text>
              <Pressable onPress={() => setFilterOpen(false)}>
                <Ionicons name="close" size={18} color={COLORS.muted} />
              </Pressable>
            </View>
            <View style={styles.filterChipRow}>
              <Pressable
                onPress={() => setFavoritesOnly((v) => !v)}
                style={[styles.filterChip, favoritesOnly ? styles.chipRed : styles.chipGray]}
              >
                <Ionicons
                  name="heart"
                  size={12}
                  color={favoritesOnly ? COLORS.white : COLORS.muted}
                />
                <Text style={[styles.chipTxt, favoritesOnly && styles.chipTxtWhite]}>
                  Yêu thích ({favorites.length})
                </Text>
              </Pressable>
              <Pressable
                onPress={() => setNoSpicyOnly((v) => !v)}
                style={[styles.filterChip, noSpicyOnly ? styles.chipRed : styles.chipGray]}
              >
                <Ionicons
                  name="flame"
                  size={12}
                  color={noSpicyOnly ? COLORS.white : COLORS.muted}
                />
                <Text style={[styles.chipTxt, noSpicyOnly && styles.chipTxtWhite]}>Không cay</Text>
              </Pressable>
              <Pressable
                onPress={() => setVegOnly((v) => !v)}
                style={[styles.filterChip, vegOnly ? styles.chipGreen : styles.chipGray]}
              >
                <Ionicons name="leaf" size={12} color={vegOnly ? COLORS.white : COLORS.muted} />
                <Text style={[styles.chipTxt, vegOnly && styles.chipTxtWhite]}>Chay</Text>
              </Pressable>
            </View>
            <Pressable
              onPress={() => {
                setFilterOpen(false);
                onOpenProfile();
              }}
              style={styles.kitchenNoteShortcut}
            >
              <View style={styles.shortcutLeft}>
                <MaterialCommunityIcons name="chef-hat" size={15} color={COLORS.red} />
                <Text style={styles.shortcutText} numberOfLines={1}>
                  {kitchenNote.trim()
                    ? `Ghi chú bếp: ${kitchenNote.trim()}`
                    : "Ghi chú dị ứng / lưu ý cho nhà bếp"}
                </Text>
              </View>
              <Text style={styles.shortcutAction}>Sửa →</Text>
            </Pressable>
          </View>
        )}

        {/* Horizontal 6 Culinary Category Pills */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.catScroll}
        >
          <Pressable
            onPress={() => handleSelectCategory("all")}
            style={[
              styles.catPill,
              activeCategory === "all" ? [styles.catPillActive, SHADOWS.red] : styles.catPillIdle,
            ]}
          >
            <Text style={[styles.catText, activeCategory === "all" && styles.catTextActive]}>
              {hasQuery ? `Tất cả (${menuAnalysis.categoryCounts.all})` : "Tất cả"}
            </Text>
          </Pressable>
          {categories.map((c) => {
            const count = menuAnalysis.categoryCounts.bySlug[c.slug] ?? 0;
            const selected = activeCategory === c.slug;
            const zero = hasQuery && count === 0;
            return (
              <Pressable
                key={c.slug}
                onPress={() => handleSelectCategory(c.slug)}
                style={[
                  styles.catPill,
                  selected ? [styles.catPillActive, SHADOWS.red] : styles.catPillIdle,
                  zero && !selected && styles.catZero,
                ]}
              >
                <Text style={[styles.catText, selected && styles.catTextActive]}>
                  {hasQuery ? `${c.name} (${count})` : c.name}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {/* Smart Auto-Expand Banner */}
        {autoExpandedFrom && hasQuery && displayedItems.length > 0 && (
          <View style={styles.amberBanner}>
            <Text style={styles.amberText}>
              Không có &ldquo;{query.trim()}&rdquo; trong {autoFromName} — đang tìm toàn menu (
              {displayedItems.length}).
            </Text>
            <Pressable
              onPress={() => {
                const target = autoExpandedFrom;
                setQuery("");
                setAutoExpandedFrom(null);
                setActiveCategory(target);
              }}
            >
              <Text style={styles.amberBtn}>Về {autoFromName}</Text>
            </Pressable>
          </View>
        )}

        {/* Live Admin Promo Banners (Synced from /admin/cms) */}
        {!hasQuery && heroBanners.length > 0 && (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.promoScroll}
          >
            {heroBanners.map((b) => (
              <View key={b.id} style={[styles.promoCard, SHADOWS.card]}>
                <Image
                  source={{ uri: resolveAssetUrl(b.imageUrl) }}
                  style={styles.promoImg}
                  resizeMode="cover"
                />
                <View style={styles.promoMeta}>
                  <View style={styles.promoBadge}>
                    <Text style={styles.promoBadgeTxt} numberOfLines={1}>
                      {b.badge}
                    </Text>
                  </View>
                  <Text style={styles.promoTitle} numberOfLines={1}>
                    {b.title}
                  </Text>
                  <Text style={styles.promoSub} numberOfLines={1}>
                    {b.subtitle}
                  </Text>
                </View>
              </View>
            ))}
          </ScrollView>
        )}

        {/* Dish Listing */}
        {loadingMenu ? (
          <View style={styles.loadingWrap}>
            <ActivityIndicator size="large" color={COLORS.red} />
            <Text style={styles.loadingText}>Đang tải thực đơn SmartDine...</Text>
          </View>
        ) : activeCategory === "all" && !hasQuery && !noSpicyOnly && !vegOnly && !favoritesOnly ? (
          <View style={styles.groupedWrap}>
            {categories
              .map((cat) => ({
                cat,
                groupItems: displayedItems.filter((it) => it.categorySlug === cat.slug),
              }))
              .filter((g) => g.groupItems.length > 0)
              .map(({ cat, groupItems }) => (
                <View key={cat.slug} style={styles.groupBlock}>
                  <View style={styles.groupHeader}>
                    <View style={styles.groupTitleRow}>
                      <View style={styles.groupBar} />
                      <Text style={styles.groupTitle}>{cat.name}</Text>
                      <View style={styles.countPill}>
                        <Text style={styles.countText}>{groupItems.length}</Text>
                      </View>
                    </View>
                    <Pressable onPress={() => handleSelectCategory(cat.slug)}>
                      <Text style={styles.viewGroupText}>Xem nhóm</Text>
                    </Pressable>
                  </View>
                  {renderTwoColumnRows(groupItems)}
                </View>
              ))}
          </View>
        ) : displayedItems.length === 0 ? (
          hasQuery && activeCategory !== "all" && menuAnalysis.otherCategoryMatches.length > 0 ? (
            <View style={styles.fallbackWrap}>
              <View style={styles.amberBanner}>
                <Text style={styles.amberText}>
                  Không có món chứa &ldquo;{query.trim()}&rdquo; trong {activeCatName}.
                </Text>
                <View style={styles.fallbackBtns}>
                  <Pressable onPress={() => setQuery("")} style={styles.fbBtnRed}>
                    <Text style={styles.fbBtnRedText}>
                      Xem {activeCatName} ({menuAnalysis.categoryOnlyItems.length})
                    </Text>
                  </Pressable>
                  <Pressable onPress={() => handleSelectCategory("all")} style={styles.fbBtnWhite}>
                    <Text style={styles.fbBtnWhiteText}>
                      Tìm ở Tất cả ({menuAnalysis.queryMatchedItems.length})
                    </Text>
                  </Pressable>
                </View>
              </View>
              <Text style={styles.otherTitle}>
                Tìm thấy &ldquo;{query.trim()}&rdquo; ở nhóm khác (
                {menuAnalysis.otherCategoryMatches.length})
              </Text>
              {renderTwoColumnRows(menuAnalysis.otherCategoryMatches)}
            </View>
          ) : (
            <View style={[styles.emptyCard, SHADOWS.card]}>
              <Text style={styles.emptyTitle}>
                {hasQuery
                  ? `Không tìm thấy món khớp "${query.trim()}".`
                  : "Không có món phù hợp bộ lọc hiện tại."}
              </Text>
              <Pressable
                onPress={() => {
                  setQuery("");
                  setActiveCategory("all");
                  setNoSpicyOnly(false);
                  setVegOnly(false);
                  setFavoritesOnly(false);
                  setAutoExpandedFrom(null);
                }}
                style={[styles.emptyBtn, SHADOWS.red]}
              >
                <Text style={styles.emptyBtnText}>Xem toàn bộ thực đơn</Text>
              </Pressable>
            </View>
          )
        ) : (
          renderTwoColumnRows(displayedItems)
        )}
      </ScrollView>

      {/* Floating Cart Bar above Bottom Nav */}
      {cartCount > 0 && (
        <Pressable onPress={onOpenCart} style={[styles.floatingCart, SHADOWS.dark]}>
          <Text style={styles.floatingCartLeft} numberOfLines={1}>
            {cartCount} món đã chọn
          </Text>
          <Text style={styles.floatingCartRight} numberOfLines={1}>
            {formatVnd(cartTotal)} · Chọn bàn →
          </Text>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, width: "100%", backgroundColor: COLORS.white },
  scroll: { flex: 1, width: "100%" },
  scrollContent: { paddingHorizontal: 16, paddingTop: 10, paddingBottom: 140, gap: 14 },
  headerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
  },
  headerLeft: { flex: 1, minWidth: 0 },
  brandTitle: { fontSize: 28, fontWeight: "900", fontStyle: "italic", color: COLORS.dark },
  brandSub: { fontSize: 12, color: COLORS.muted, fontWeight: "600", marginTop: 1 },
  headerRight: { flexDirection: "row", alignItems: "center", gap: 6, flexShrink: 0 },
  yumReplayBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: COLORS.tint,
  },
  yumReplayText: { fontSize: 11, fontWeight: "800", color: COLORS.red },
  avatarWrap: {
    width: 46,
    height: 46,
    borderRadius: 15,
    borderWidth: 2,
    borderColor: COLORS.white,
    overflow: "hidden",
    backgroundColor: COLORS.tint,
  },
  avatar: { width: "100%", height: "100%" },
  searchRow: { flexDirection: "row", gap: 10, alignItems: "center", width: "100%" },
  searchBox: {
    flex: 1,
    minWidth: 0,
    height: 48,
    borderRadius: 18,
    backgroundColor: COLORS.white,
    paddingHorizontal: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  searchInput: { flex: 1, minWidth: 0, fontSize: 13, color: COLORS.dark },
  filterBtn: {
    width: 48,
    height: 48,
    borderRadius: 18,
    backgroundColor: COLORS.red,
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
  },
  filterDot: {
    position: "absolute",
    top: 9,
    right: 9,
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: COLORS.white,
  },
  filterCard: {
    borderRadius: 20,
    backgroundColor: COLORS.white,
    padding: 14,
    gap: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  filterHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  filterTitle: { fontSize: 12, fontWeight: "800", color: COLORS.dark },
  filterChipRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  filterChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
  },
  chipRed: { backgroundColor: COLORS.red },
  chipGreen: { backgroundColor: COLORS.safeGreen },
  chipGray: { backgroundColor: COLORS.surface },
  chipTxt: { fontSize: 11, fontWeight: "700", color: COLORS.muted },
  chipTxtWhite: { color: COLORS.white },
  kitchenNoteShortcut: {
    borderRadius: 12,
    backgroundColor: COLORS.blushBg,
    borderWidth: 1,
    borderColor: COLORS.blushBorder,
    paddingHorizontal: 12,
    paddingVertical: 9,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
  },
  shortcutLeft: { flexDirection: "row", alignItems: "center", gap: 6, flex: 1 },
  shortcutText: { flex: 1, fontSize: 11, fontWeight: "700", color: COLORS.dark },
  shortcutAction: { fontSize: 11, fontWeight: "800", color: COLORS.red },
  catScroll: { gap: 8, paddingVertical: 4 },
  catPill: { paddingHorizontal: 15, height: 38, borderRadius: 15, justifyContent: "center" },
  catPillActive: { backgroundColor: COLORS.red },
  catPillIdle: { backgroundColor: COLORS.surface },
  catZero: { opacity: 0.55 },
  catText: { fontSize: 12, fontWeight: "800", color: COLORS.muted },
  catTextActive: { color: COLORS.white },
  amberBanner: {
    borderRadius: 16,
    backgroundColor: COLORS.amberTint,
    borderWidth: 1,
    borderColor: COLORS.amberBorder,
    padding: 12,
    gap: 8,
  },
  amberText: { fontSize: 11, fontWeight: "700", color: COLORS.amberText },
  amberBtn: { fontSize: 11, fontWeight: "900", color: COLORS.red },
  loadingWrap: { paddingVertical: 48, alignItems: "center", gap: 10 },
  loadingText: { fontSize: 12, color: COLORS.muted, fontWeight: "600" },
  groupedWrap: { gap: 14 },
  groupBlock: { gap: 10 },
  groupHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  groupTitleRow: { flexDirection: "row", alignItems: "center", gap: 7 },
  groupBar: { width: 4, height: 16, borderRadius: 2, backgroundColor: COLORS.red },
  groupTitle: { fontSize: 14, fontWeight: "900", color: COLORS.dark },
  countPill: {
    backgroundColor: COLORS.surface,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
  },
  countText: { fontSize: 10, fontWeight: "800", color: COLORS.muted },
  viewGroupText: { fontSize: 11, fontWeight: "800", color: COLORS.red },
  gridRow: { flexDirection: "row", justifyContent: "space-between" },
  emptyCol: { width: "48%" },
  fallbackWrap: { gap: 12 },
  fallbackBtns: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  fbBtnRed: { backgroundColor: COLORS.red, paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999 },
  fbBtnRedText: { color: COLORS.white, fontSize: 11, fontWeight: "800" },
  fbBtnWhite: {
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
  },
  fbBtnWhiteText: { color: COLORS.dark, fontSize: 11, fontWeight: "800" },
  otherTitle: { fontSize: 11, fontWeight: "800", color: COLORS.muted, textTransform: "uppercase" },
  emptyCard: {
    borderRadius: 20,
    backgroundColor: COLORS.white,
    padding: 20,
    alignItems: "center",
    gap: 12,
  },
  emptyTitle: { fontSize: 12, fontWeight: "800", color: COLORS.dark, textAlign: "center" },
  emptyBtn: {
    backgroundColor: COLORS.red,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 999,
  },
  emptyBtnText: { color: COLORS.white, fontSize: 12, fontWeight: "800" },
  floatingCart: {
    position: "absolute",
    bottom: 84,
    left: 16,
    right: 16,
    height: 46,
    borderRadius: 18,
    backgroundColor: COLORS.dark,
    paddingHorizontal: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  floatingCartLeft: { color: COLORS.white, fontSize: 12, fontWeight: "700", flexShrink: 0 },
  floatingCartRight: { color: COLORS.pink, fontSize: 12, fontWeight: "900", flexShrink: 1 },
  promoScroll: { gap: 10, paddingVertical: 2 },
  promoCard: {
    width: 266,
    borderRadius: 18,
    backgroundColor: "#FFF5F7",
    borderWidth: 1,
    borderColor: "#FFE1E6",
    padding: 10,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  promoImg: { width: 54, height: 54, borderRadius: 12, backgroundColor: COLORS.white },
  promoMeta: { flex: 1, minWidth: 0, gap: 2 },
  promoBadge: {
    alignSelf: "flex-start",
    backgroundColor: COLORS.red,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 999,
  },
  promoBadgeTxt: { fontSize: 9, fontWeight: "800", color: COLORS.white },
  promoTitle: { fontSize: 11.5, fontWeight: "900", color: COLORS.dark },
  promoSub: { fontSize: 10, color: COLORS.muted },
});

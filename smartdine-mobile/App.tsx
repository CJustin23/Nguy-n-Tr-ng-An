import React, { useCallback, useEffect, useRef, useState } from "react";
import { Linking, Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { StatusBar } from "expo-status-bar";
import { Ionicons } from "@expo/vector-icons";
import type {
  AiActionPayload,
  AiParsedResponse,
  AppTab,
  BranchOption,
  CartItem,
  Category,
  HeroBannerSlide,
  HistoryOrder,
  LoyaltyInfo,
  MenuItem,
  ReservationHistory,
  ReservationPolicy,
} from "./src/types";
import { COLORS, SHADOWS } from "./src/theme";
import { apiRequest, setApiBaseUrl } from "./src/services/api";
import { formatVnd } from "./src/utils/vn";
import { FoodgoSplash } from "./src/components/FoodgoSplash";
import { DishDetailModal } from "./src/components/DishDetailModal";
import { ConfettiSuccessModal, type SuccessModalData } from "./src/components/ConfettiSuccessModal";
import { HomeScreen } from "./src/screens/HomeScreen";
import { ReserveScreen } from "./src/screens/ReserveScreen";
import { AiChatScreen } from "./src/screens/AiChatScreen";
import { CartScreen } from "./src/screens/CartScreen";
import { ProfileScreen } from "./src/screens/ProfileScreen";

function SmartDineRoot() {
  const [showSplash, setShowSplash] = useState(true);
  const [activeTab, setActiveTab] = useState<AppTab>("HOME");

  const [items, setItems] = useState<MenuItem[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loadingMenu, setLoadingMenu] = useState(true);
  const [noSpicyOnly, setNoSpicyOnly] = useState(false);
  const [vegOnly, setVegOnly] = useState(false);

  const [cart, setCart] = useState<CartItem[]>([]);
  const [orderSource, setOrderSource] = useState<"MANUAL" | "AI_ORDER">("MANUAL");
  const [kitchenNote, setKitchenNote] = useState("");
  const [customerName, setCustomerName] = useState("Nguyễn Trường An");
  const [customerPhone, setCustomerPhone] = useState("0912345678");
  const [avatarUrl, setAvatarUrl] = useState("/images/avatar-an.jpg");
  const [excludedAllergens, setExcludedAllergens] = useState<string[]>([]);
  const [flavorPreferences, setFlavorPreferences] = useState<string[]>(["Thanh đạm", "Không cay"]);
  const [favorites, setFavorites] = useState<number[]>([]);
  const [recentDishIds, setRecentDishIds] = useState<number[]>([]);

  const [tableCode, setTableCode] = useState("T05");
  const [bookingCode, setBookingCode] = useState("");
  const [recentOrderCode, setRecentOrderCode] = useState("");
  const [activeOrder, setActiveOrder] = useState<HistoryOrder | null>(null);
  const [serviceFeedback, setServiceFeedback] = useState<string | null>(null);
  const trackedActiveRef = useRef<{ orderCode: string; status: string } | null>(null);

  const [orders, setOrders] = useState<HistoryOrder[]>([]);
  const [reservations, setReservations] = useState<ReservationHistory[]>([]);
  const [loyalty, setLoyalty] = useState<LoyaltyInfo | undefined>(undefined);
  const [heroBanners, setHeroBanners] = useState<HeroBannerSlide[]>([]);
  const [branches, setBranches] = useState<BranchOption[]>([
    { code: "CS1", city: "Hà Nội", address: "108 Lý Thường Kiệt, Hoàn Kiếm, Hà Nội" },
    { code: "CS2", city: "Hà Nội", address: "156 Võ Chí Công, Tây Hồ, Hà Nội" },
    { code: "CS3", city: "Hà Nội", address: "Km 0+600 Võ Văn Kiệt, Đông Anh, Hà Nội" },
    { code: "CS4", city: "TP. Hồ Chí Minh", address: "28 Nguyễn Huệ, Quận 1, TP. Hồ Chí Minh" },
  ]);
  const [reservationPolicy, setReservationPolicy] = useState<ReservationPolicy>({
    maxOnlineTables: 3,
    maxOnlineGuests: 12,
    negotiationNotice:
      "Đặt trực tuyến tối đa 3 bàn (≤ 12 khách) mỗi khung giờ. Từ 4 bàn trở lên vui lòng liên hệ trực tiếp cửa hàng để đàm phán sắp xếp ghép bàn.",
    hotline: "1900 6868",
    supportPhone: "0912 345 678",
  });

  const loadSiteConfig = useCallback(async () => {
    try {
      const { ok, data } = await apiRequest<{
        heroBanners?: HeroBannerSlide[];
        branches?: BranchOption[];
        siteProfile?: { hotline?: string; supportPhone?: string };
        reservationPolicy?: {
          maxOnlineTables?: number;
          maxOnlineGuests?: number;
          negotiationNotice?: string;
        };
      }>("/api/site-config");
      if (ok && Array.isArray(data.heroBanners)) {
        setHeroBanners(data.heroBanners);
      }
      if (ok && Array.isArray(data.branches) && data.branches.length > 0) {
        setBranches(data.branches);
      }
      if (ok && (data.reservationPolicy || data.siteProfile)) {
        setReservationPolicy((prev) => ({
          maxOnlineTables: data.reservationPolicy?.maxOnlineTables ?? prev.maxOnlineTables,
          maxOnlineGuests: data.reservationPolicy?.maxOnlineGuests ?? prev.maxOnlineGuests,
          negotiationNotice: data.reservationPolicy?.negotiationNotice ?? prev.negotiationNotice,
          hotline: data.siteProfile?.hotline ?? prev.hotline,
          supportPhone: data.siteProfile?.supportPhone ?? prev.supportPhone,
        }));
      }
    } catch {
      // ignore offline
    }
  }, []);

  const [selectedDish, setSelectedDish] = useState<MenuItem | null>(null);
  const [pendingDishId, setPendingDishId] = useState<number | null>(null);
  const [successInfo, setSuccessInfo] = useState<SuccessModalData | null>(null);
  const [yumToast, setYumToast] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setYumToast(msg);
    setTimeout(() => setYumToast(null), 2200);
  }, []);

  const handleIncomingUrl = useCallback(
    (rawUrl?: string | null) => {
      if (!rawUrl) return;
      const queryPart = rawUrl.split("?")[1];
      if (!queryPart) return;
      const params = new URLSearchParams(queryPart);
      const qrTable = params.get("table")?.trim().toUpperCase();
      const qrBranch = params.get("branch")?.trim().toUpperCase();
      const qrDish = Number(params.get("dish"));

      if (qrBranch) {
        setSelectedBranchCode(qrBranch);
      }
      if (qrTable) {
        setTableCode(qrTable);
        setShowSplash(false);
        showToast(`Đã chọn ${qrBranch ? `${qrBranch} · ` : ""}Bàn ${qrTable} từ mã QR!`);
      }
      if (Number.isInteger(qrDish) && qrDish > 0) {
        setPendingDishId(qrDish);
        setShowSplash(false);
        setActiveTab("HOME");
      }
    },
    [showToast]
  );

  useEffect(() => {
    Linking.getInitialURL()
      .then(handleIncomingUrl)
      .catch(() => {});
    const sub = Linking.addEventListener("url", ({ url }) => handleIncomingUrl(url));
    return () => sub.remove();
  }, [handleIncomingUrl]);

  useEffect(() => {
    if (!pendingDishId || items.length === 0) return;
    const found = items.find((it) => it.id === pendingDishId);
    if (found) {
      setSelectedDish(found);
      setPendingDishId(null);
    }
  }, [pendingDishId, items]);

  const loadMenu = useCallback(async () => {
    setLoadingMenu(true);
    try {
      const qs = new URLSearchParams();
      if (noSpicyOnly) qs.set("maxSpicy", "0");
      if (vegOnly) qs.set("vegetarian", "true");
      const queryStr = qs.toString();
      const { ok, data } = await apiRequest<{ items?: MenuItem[]; categories?: Category[] }>(
        queryStr ? `/api/menu?${queryStr}` : "/api/menu"
      );
      if (ok) {
        setItems(data.items ?? []);
        setCategories(data.categories ?? []);
      }
    } catch {
      // keep existing items cleanly on offline transient errors
    } finally {
      setLoadingMenu(false);
    }
  }, [noSpicyOnly, vegOnly]);

  const loadProfileAndHistory = useCallback(async () => {
    try {
      const { ok, data } = await apiRequest<{
        profile?: {
          fullName?: string;
          phone?: string;
          avatarUrl?: string;
          allergenCodes?: string[];
          flavorPreferences?: string[];
          favoriteItemIds?: number[];
        };
        history?: {
          orders?: HistoryOrder[];
          reservations?: ReservationHistory[];
          loyalty?: LoyaltyInfo;
        };
      }>("/api/users/me/preferences");

      if (ok && data.profile) {
        if (data.profile.fullName) setCustomerName(data.profile.fullName);
        if (data.profile.phone) setCustomerPhone(data.profile.phone);
        if (data.profile.avatarUrl) setAvatarUrl(data.profile.avatarUrl);
        if (Array.isArray(data.profile.allergenCodes)) {
          setExcludedAllergens(data.profile.allergenCodes);
        }
        if (Array.isArray(data.profile.flavorPreferences)) {
          setFlavorPreferences(data.profile.flavorPreferences);
        }
        if (Array.isArray(data.profile.favoriteItemIds)) {
          setFavorites(data.profile.favoriteItemIds);
        }
      }
      if (ok && data.history) {
        const nextOrders = data.history.orders ?? [];
        setOrders(nextOrders);
        setReservations(data.history.reservations ?? []);
        setLoyalty(data.history.loyalty);

        // Detect staff/admin completion of the currently tracked active order -> celebrate!
        const prevTracked = trackedActiveRef.current;
        if (prevTracked) {
          const matchedPrev = nextOrders.find((o) => o.orderCode === prevTracked.orderCode);
          if (
            matchedPrev &&
            matchedPrev.status === "COMPLETED" &&
            prevTracked.status !== "COMPLETED"
          ) {
            setSuccessInfo({
              title: "Đơn hàng hoàn thành thành công!",
              message:
                "Nhân viên SmartDine đã xác nhận hoàn tất đơn hàng của bạn. Điểm thưởng Yum Rewards đã được cộng vào tài khoản!",
              detail: `${matchedPrev.orderCode} · ${formatVnd(matchedPrev.totalAmount)}`,
            });
          }
        }

        // Automatically keep activeOrder synced with the newest in-flight order (survives page reload)
        const latestInFlight =
          nextOrders.find((o) => ["PENDING", "PREPARING", "SERVED"].includes(o.status)) ?? null;
        setActiveOrder(latestInFlight);
        if (latestInFlight) {
          setRecentOrderCode(latestInFlight.orderCode);
          trackedActiveRef.current = {
            orderCode: latestInFlight.orderCode,
            status: latestInFlight.status,
          };
        } else {
          trackedActiveRef.current = null;
        }
      }
    } catch {
      // ignore offline transient error
    }
  }, []);

  const loadActiveOrder = useCallback(async (overrideCode?: string) => {
    const code = overrideCode ?? recentOrderCode;
    if (!code) return;
    try {
      const { ok, data } = await apiRequest<{ order?: HistoryOrder }>(
        `/api/orders/${encodeURIComponent(code)}`
      );
      if (ok && data.order) setActiveOrder(data.order);
    } catch {
      // ignore
    }
  }, [recentOrderCode]);

  useEffect(() => {
    (async () => {
      try {
        const [savedCart, savedNote, savedUrl, savedAvatar] = await Promise.all([
          AsyncStorage.getItem("smartdine_rn_cart"),
          AsyncStorage.getItem("smartdine_rn_kitchen_note"),
          AsyncStorage.getItem("smartdine_rn_api_url"),
          AsyncStorage.getItem("smartdine_rn_avatar_url"),
        ]);
        if (savedUrl) setApiBaseUrl(savedUrl);
        if (savedNote) setKitchenNote(savedNote);
        if (savedAvatar) setAvatarUrl(savedAvatar);
        if (savedCart) {
          const parsed = JSON.parse(savedCart);
          if (Array.isArray(parsed)) setCart(parsed);
        }
      } catch {
        // ignore storage errors
      }
      await Promise.all([loadMenu(), loadProfileAndHistory(), loadSiteConfig()]);
    })();
  }, [loadMenu, loadProfileAndHistory, loadSiteConfig]);

  useEffect(() => {
    loadMenu();
  }, [loadMenu]);

  // Auto-poll live order status every 4s whenever an order is in progress or user is viewing Cart
  useEffect(() => {
    const hasInFlight = Boolean(
      activeOrder && ["PENDING", "PREPARING", "SERVED"].includes(activeOrder.status)
    );
    if (!hasInFlight && activeTab !== "CART") return;
    const timer = setInterval(() => {
      loadProfileAndHistory();
    }, 4000);
    return () => clearInterval(timer);
  }, [activeOrder, activeTab, loadProfileAndHistory]);

  // Reconcile cached cart items against live menu when DB has been re-seeded (IDs shifted)
  useEffect(() => {
    if (noSpicyOnly || vegOnly || items.length === 0) return;
    setCart((prev) => {
      if (prev.length === 0) return prev;
      const byId = new Map(items.map((m) => [m.id, m]));
      const byName = new Map(items.map((m) => [m.name.trim().toLowerCase(), m]));
      let changed = false;
      const merged = new Map<number, CartItem>();

      for (const c of prev) {
        const live = byId.get(c.menuItemId) ?? byName.get(c.name.trim().toLowerCase());
        if (!live) {
          changed = true;
          continue;
        }
        if (live.id !== c.menuItemId || live.price !== c.price || live.imageUrl !== c.imageUrl) {
          changed = true;
        }
        const existing = merged.get(live.id);
        if (existing) {
          changed = true;
          merged.set(live.id, {
            ...existing,
            quantity: existing.quantity + c.quantity,
            itemNote: existing.itemNote || c.itemNote,
          });
        } else {
          merged.set(live.id, {
            ...c,
            menuItemId: live.id,
            name: live.name,
            price: live.price,
            imageUrl: live.imageUrl,
          });
        }
      }

      return changed ? Array.from(merged.values()) : prev;
    });
  }, [items, noSpicyOnly, vegOnly]);

  useEffect(() => {
    AsyncStorage.setItem("smartdine_rn_cart", JSON.stringify(cart)).catch(() => {});
  }, [cart]);

  useEffect(() => {
    AsyncStorage.setItem("smartdine_rn_kitchen_note", kitchenNote).catch(() => {});
  }, [kitchenNote]);

  useEffect(() => {
    if (avatarUrl) {
      AsyncStorage.setItem("smartdine_rn_avatar_url", avatarUrl).catch(() => {});
    }
  }, [avatarUrl]);

  const addToCart = useCallback(
    (
      item: Omit<CartItem, "quantity" | "itemNote">,
      qty = 1,
      note = "",
      fromAi = false
    ) => {
      setOrderSource(fromAi ? "AI_ORDER" : "MANUAL");
      setCart((prev) => {
        const existing = prev.find((c) => c.menuItemId === item.menuItemId);
        if (existing) {
          return prev.map((c) =>
            c.menuItemId === item.menuItemId
              ? { ...c, quantity: c.quantity + qty, itemNote: note || c.itemNote }
              : c
          );
        }
        return [...prev, { ...item, quantity: qty, itemNote: note }];
      });
      showToast(`Yum! Đã thêm ${qty} × ${item.name}`);
    },
    [showToast]
  );

  const updateQty = useCallback((menuItemId: number, delta: number) => {
    setCart((prev) =>
      prev
        .map((c) =>
          c.menuItemId === menuItemId ? { ...c, quantity: Math.max(0, c.quantity + delta) } : c
        )
        .filter((c) => c.quantity > 0)
    );
  }, []);

  const removeItem = useCallback((menuItemId: number) => {
    setCart((prev) => prev.filter((c) => c.menuItemId !== menuItemId));
  }, []);

  const applyAiActions = useCallback((actions: AiActionPayload[]) => {
    setOrderSource("AI_ORDER");
    setCart((prev) => {
      let next = [...prev];
      for (const act of actions) {
        const idx = next.findIndex((c) => c.menuItemId === act.item_id);
        if (act.type === "REMOVE") {
          next = next.filter((c) => c.menuItemId !== act.item_id);
        } else if (act.type === "UPDATE") {
          if (idx >= 0) {
            next[idx] = { ...next[idx], quantity: act.quantity, itemNote: act.note || next[idx].itemNote };
          }
        } else if (act.type === "ADD") {
          if (idx >= 0) {
            next[idx] = {
              ...next[idx],
              quantity: next[idx].quantity + act.quantity,
              itemNote: act.note || next[idx].itemNote,
            };
          } else {
            next.push({
              menuItemId: act.item_id,
              name: act.name,
              price: act.unit_price ?? 0,
              imageUrl: act.image_url ?? "",
              quantity: act.quantity,
              itemNote: act.note,
            });
          }
        }
      }
      return next;
    });
  }, []);

  const toggleFavorite = useCallback(async (menuItemId: number) => {
    setFavorites((prev) =>
      prev.includes(menuItemId) ? prev.filter((id) => id !== menuItemId) : [...prev, menuItemId]
    );
    try {
      const { ok, data } = await apiRequest<{ favoriteItemIds?: number[] }>(
        "/api/users/me/favorites",
        {
          method: "POST",
          body: JSON.stringify({ menuItemId, action: "TOGGLE" }),
        }
      );
      if (ok && Array.isArray(data.favoriteItemIds)) {
        setFavorites(data.favoriteItemIds);
      }
    } catch {
      // ignore
    }
  }, []);

  const syncProfile = useCallback((synced: NonNullable<AiParsedResponse["synced_profile"]>) => {
    if (Array.isArray(synced.favoriteItemIds)) setFavorites(synced.favoriteItemIds);
    if (Array.isArray(synced.allergenCodes)) setExcludedAllergens(synced.allergenCodes);
    if (Array.isArray(synced.flavorPreferences)) setFlavorPreferences(synced.flavorPreferences);
    if (synced.fullName) setCustomerName(synced.fullName);
    if (synced.phone) setCustomerPhone(synced.phone);
  }, []);

  const handleServiceCall = async (reqText: string) => {
    if (!activeOrder) return;
    setServiceFeedback("Đang gửi tới nhân viên...");
    try {
      const { ok, data } = await apiRequest<{ error?: string; order?: HistoryOrder }>(
        `/api/orders/${encodeURIComponent(activeOrder.orderCode)}/service-request`,
        {
          method: "POST",
          body: JSON.stringify({ request: reqText }),
        }
      );
      if (!ok) {
        setServiceFeedback(data.error || "Chưa gửi được yêu cầu.");
        return;
      }
      if (data.order) setActiveOrder(data.order);
      setServiceFeedback(`Đã báo nhân viên: "${reqText}"!`);
      setTimeout(() => setServiceFeedback(null), 3200);
    } catch {
      setServiceFeedback("Lỗi kết nối, vui lòng thử lại.");
    }
  };

  const handleReorder = (order: HistoryOrder) => {
    const orderItems = order.items ?? [];
    if (orderItems.length === 0) return;
    let added = 0;
    for (const row of orderItems) {
      const live = items.find((m) => m.id === row.menuItemId || m.name === row.itemNameSnapshot);
      if (!live || !live.isAvailable) continue;
      addToCart(
        { menuItemId: live.id, name: live.name, price: live.price, imageUrl: live.imageUrl },
        row.quantity,
        row.itemNote ?? "",
        false
      );
      added++;
    }
    if (added > 0) {
      setActiveTab("CART");
      showToast(`Đã thêm lại ${added} món từ đơn ${order.orderCode}!`);
    }
  };

  const cartCount = cart.reduce((s, c) => s + c.quantity, 0);
  const cartTotal = cart.reduce((s, c) => s + c.price * c.quantity, 0);

  return (
    <SafeAreaView style={styles.safeRoot}>
      <View style={styles.phoneWrap}>
      <StatusBar style={showSplash ? "light" : "dark"} />

      <View style={styles.mainBody}>
        {activeTab === "HOME" && (
          <HomeScreen
            items={items}
            categories={categories}
            heroBanners={heroBanners}
            loadingMenu={loadingMenu}
            favorites={favorites}
            avatarUrl={avatarUrl}
            kitchenNote={kitchenNote}
            cartCount={cartCount}
            cartTotal={cartTotal}
            noSpicyOnly={noSpicyOnly}
            setNoSpicyOnly={setNoSpicyOnly}
            vegOnly={vegOnly}
            setVegOnly={setVegOnly}
            onSelectDish={setSelectedDish}
            onToggleFavorite={toggleFavorite}
            onReplaySplash={() => setShowSplash(true)}
            onOpenCart={() => setActiveTab("CART")}
            onOpenProfile={() => setActiveTab("PROFILE")}
          />
        )}

        {activeTab === "RESERVE" && (
          <ReserveScreen
            customerName={customerName}
            setCustomerName={setCustomerName}
            customerPhone={customerPhone}
            setCustomerPhone={setCustomerPhone}
            kitchenNote={kitchenNote}
            reservations={reservations}
            reservationPolicy={reservationPolicy}
            branches={branches}
            onRefreshHistory={loadProfileAndHistory}
            onBookingSuccess={(info) => {
              setBookingCode(info.bookingCode);
              setTableCode(info.tableCode);
              setSuccessInfo({
                title: "Yum Yum! Đặt bàn rồi!",
                message:
                  "Bàn của bạn đã được giữ trong 120 phút. Cùng chọn món trước cho nóng hổi nha!",
                detail: `${info.bookingCode} · Bàn ${info.tableCode} (${info.guestCount} khách) · ${info.time}`,
              });
            }}
          />
        )}

        {activeTab === "AI" && (
          <AiChatScreen
            customerName={customerName}
            avatarUrl={avatarUrl}
            cart={cart}
            kitchenNote={kitchenNote}
            excludedAllergens={excludedAllergens}
            recentDishIds={recentDishIds}
            favorites={favorites}
            onBack={() => setActiveTab("HOME")}
            onToggleFavorite={toggleFavorite}
            onAddToCart={addToCart}
            onApplyActions={applyAiActions}
            onClearCart={() => setCart([])}
            onSyncProfile={syncProfile}
            onOpenCart={() => setActiveTab("CART")}
          />
        )}

        {activeTab === "CART" && (
          <CartScreen
            cart={cart}
            cartCount={cartCount}
            cartTotal={cartTotal}
            allMenuItems={items}
            orderSource={orderSource}
            kitchenNote={kitchenNote}
            customerName={customerName}
            setCustomerName={setCustomerName}
            customerPhone={customerPhone}
            setCustomerPhone={setCustomerPhone}
            tableCode={tableCode}
            bookingCode={bookingCode}
            loyalty={loyalty}
            activeOrder={activeOrder}
            orders={orders}
            reservationPolicy={reservationPolicy}
            branches={branches}
            serviceFeedback={serviceFeedback}
            onBack={() => setActiveTab("HOME")}
            onGoHome={() => setActiveTab("HOME")}
            onUpdateQty={updateQty}
            onRemoveItem={removeItem}
            onAddPairing={(p) =>
              addToCart({
                menuItemId: p.id,
                name: p.name,
                price: p.price,
                imageUrl: p.imageUrl,
              })
            }
            onRefreshOrder={() => loadActiveOrder()}
            onRefreshHistory={loadProfileAndHistory}
            onServiceCall={handleServiceCall}
            onReorder={handleReorder}
            onOrderSuccess={(info) => {
              if (info.bookingCode) setBookingCode(info.bookingCode);
              setTableCode(info.tableCode);
              setRecentDishIds([...new Set(info.dishIds)]);
              setCart([]);
              setRecentOrderCode(info.orderCode);
              trackedActiveRef.current = { orderCode: info.orderCode, status: "PENDING" };
              loadActiveOrder(info.orderCode);
              loadProfileAndHistory();
              setSuccessInfo({
                title:
                  info.servingMode === "DINE_IN"
                    ? "Yum Yum! Đã chọn bàn & Gửi bếp!"
                    : "Đã gửi bếp thành công!",
                message:
                  info.servingMode === "DINE_IN"
                    ? "Bàn của bạn đã được giữ 120 phút và đơn món đã chuyển xuống bếp SmartDine!"
                    : "Đơn mang về của bạn đã chuyển xuống bếp SmartDine. Tiến độ từng món sẽ tự cập nhật ngay khi Đầu bếp bấm Nhận nấu!",
                detail: `${info.orderCode} · ${formatVnd(info.totalAmount)} · ${
                  info.servingMode === "DINE_IN" ? `Bàn ${info.tableCode}` : "Mang về"
                }`,
              });
              setActiveTab("CART");
            }}
          />
        )}

        {activeTab === "PROFILE" && (
          <ProfileScreen
            customerName={customerName}
            setCustomerName={setCustomerName}
            customerPhone={customerPhone}
            setCustomerPhone={setCustomerPhone}
            avatarUrl={avatarUrl}
            setAvatarUrl={setAvatarUrl}
            kitchenNote={kitchenNote}
            setKitchenNote={setKitchenNote}
            flavorPreferences={flavorPreferences}
            setFlavorPreferences={setFlavorPreferences}
            favorites={favorites}
            loyalty={loyalty}
            onBack={() => setActiveTab("HOME")}
            onSyncServerUrl={async (url) => {
              const saved = setApiBaseUrl(url);
              await AsyncStorage.setItem("smartdine_rn_api_url", saved);
              await Promise.all([loadMenu(), loadProfileAndHistory()]);
              showToast(`Đã kết nối tới ${saved}`);
            }}
            onSavedSuccess={() =>
              setSuccessInfo({
                title: "Đã lưu!",
                message: "Hồ sơ cá nhân, ảnh đại diện, ghi chú bếp và khẩu vị đã đồng bộ thành công.",
              })
            }
          />
        )}
      </View>

      {/* Foodgo Toast */}
      {yumToast ? (
        <View style={[styles.toastPill, SHADOWS.dark]}>
          <Text style={styles.toastTxt}>{yumToast}</Text>
        </View>
      ) : null}

      {/* Foodgo Crimson Bottom Navigation Bar with Floating + AI Center FAB */}
      {activeTab !== "AI" && activeTab !== "CART" && activeTab !== "PROFILE" && (
        <View style={[styles.bottomNav, SHADOWS.red]}>
          <Pressable onPress={() => setActiveTab("HOME")} style={styles.navItem}>
            <Ionicons
              name={activeTab === "HOME" ? "home" : "home-outline"}
              size={22}
              color={COLORS.white}
            />
            <Text style={styles.navLabel}>Thực đơn</Text>
          </Pressable>

          <Pressable onPress={() => setActiveTab("RESERVE")} style={styles.navItem}>
            <Ionicons
              name={activeTab === "RESERVE" ? "calendar" : "calendar-outline"}
              size={22}
              color={COLORS.white}
            />
            <Text style={styles.navLabel}>Đặt bàn</Text>
          </Pressable>

          <View style={styles.fabSlot}>
            <Pressable
              onPress={() => setActiveTab("AI")}
              style={[styles.centerFab, SHADOWS.red]}
              accessibilityLabel="Mở Trợ lý AI"
            >
              <Ionicons name="add" size={28} color={COLORS.white} />
            </Pressable>
            <Text style={styles.fabLabel}>AI Chat</Text>
          </View>

          <Pressable onPress={() => setActiveTab("CART")} style={styles.navItem}>
            <View style={styles.iconWrap}>
              <Ionicons name="bag-handle-outline" size={22} color={COLORS.white} />
              {cartCount > 0 ? (
                <View style={styles.badgeCircle}>
                  <Text style={styles.badgeNum}>{cartCount}</Text>
                </View>
              ) : activeOrder ? (
                <View style={styles.badgeCircle}>
                  <Text style={styles.badgeNum}>!</Text>
                </View>
              ) : null}
            </View>
            <Text style={styles.navLabel}>Giỏ hàng</Text>
          </Pressable>

          <Pressable onPress={() => setActiveTab("PROFILE")} style={styles.navItem}>
            <Ionicons name="person-outline" size={22} color={COLORS.white} />
            <Text style={styles.navLabel}>Hồ sơ</Text>
          </Pressable>
        </View>
      )}

      <DishDetailModal
        dish={selectedDish}
        liked={selectedDish ? favorites.includes(selectedDish.id) : false}
        onClose={() => setSelectedDish(null)}
        onToggleFavorite={toggleFavorite}
        onConfirmAdd={(dish, qty, note) => {
          addToCart(
            {
              menuItemId: dish.id,
              name: dish.name,
              price: dish.price,
              imageUrl: dish.imageUrl,
            },
            qty,
            note
          );
          setSelectedDish(null);
        }}
      />

      <ConfettiSuccessModal info={successInfo} onClose={() => setSuccessInfo(null)} />

      <FoodgoSplash visible={showSplash} onDone={() => setShowSplash(false)} />
      </View>
    </SafeAreaView>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <SmartDineRoot />
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  safeRoot: {
    flex: 1,
    backgroundColor: Platform.OS === "web" ? "#FFF1F2" : COLORS.white,
    alignItems: "center",
  },
  phoneWrap: {
    flex: 1,
    width: "100%",
    maxWidth: Platform.OS === "web" ? 430 : undefined,
    backgroundColor: COLORS.white,
    overflow: "hidden",
  },
  mainBody: { flex: 1, width: "100%" },
  bottomNav: {
    height: 68,
    width: "100%",
    backgroundColor: COLORS.red,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 6,
  },
  navItem: { flex: 1, alignItems: "center", justifyContent: "center", gap: 2 },
  navLabel: { fontSize: 10, fontWeight: "700", color: COLORS.white },
  fabSlot: { flex: 1, alignItems: "center", marginTop: -24 },
  centerFab: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: COLORS.red,
    borderWidth: 4,
    borderColor: COLORS.white,
    alignItems: "center",
    justifyContent: "center",
  },
  fabLabel: { fontSize: 10, fontWeight: "800", color: COLORS.white, marginTop: 2 },
  iconWrap: { position: "relative" },
  badgeCircle: {
    position: "absolute",
    top: -4,
    right: -7,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: COLORS.white,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 3,
  },
  badgeNum: { fontSize: 9, fontWeight: "900", color: COLORS.red },
  toastPill: {
    position: "absolute",
    top: 56,
    alignSelf: "center",
    backgroundColor: COLORS.dark,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 999,
    zIndex: 60,
  },
  toastTxt: { color: COLORS.white, fontSize: 12, fontWeight: "800" },
});

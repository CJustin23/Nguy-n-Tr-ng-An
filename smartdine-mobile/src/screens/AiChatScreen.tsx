import React, { useState } from "react";
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import type { AiActionPayload, AiParsedResponse, CartItem, ChatMessage } from "../types";
import { COLORS, SHADOWS } from "../theme";
import { apiRequest, resolveAssetUrl } from "../services/api";
import { formatVnd, inferAllergensFromKitchenNote } from "../utils/vn";

export function AiChatScreen({
  customerName,
  avatarUrl,
  cart,
  kitchenNote,
  excludedAllergens,
  recentDishIds,
  favorites,
  onBack,
  onToggleFavorite,
  onAddToCart,
  onApplyActions,
  onClearCart,
  onSyncProfile,
  onOpenCart,
}: {
  customerName: string;
  avatarUrl: string;
  cart: CartItem[];
  kitchenNote: string;
  excludedAllergens: string[];
  recentDishIds: number[];
  favorites: number[];
  onBack: () => void;
  onToggleFavorite: (id: number) => void;
  onAddToCart: (item: { menuItemId: number; name: string; price: number; imageUrl: string }, qty?: number, note?: string, fromAi?: boolean) => void;
  onApplyActions: (actions: AiActionPayload[]) => void;
  onClearCart: () => void;
  onSyncProfile: (synced: NonNullable<AiParsedResponse["synced_profile"]>) => void;
  onOpenCart: () => void;
}) {
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: "welcome",
      role: "assistant",
      text: `Yum Yum! Chào ${customerName}, mình có thể hỏi món, gọi món tự nhiên, thả tim món vừa gọi hoặc kiểm tra bàn giúp bạn ngay nè!`,
    },
  ]);

  const sendMessage = async (override?: string) => {
    const message = (override ?? input).trim();
    if (!message || sending) return;
    setInput("");
    setMessages((prev) => [...prev, { id: `u-${Date.now()}`, role: "user", text: message }]);
    setSending(true);

    try {
      const effectiveAllergens = [
        ...new Set([...excludedAllergens, ...inferAllergensFromKitchenNote(kitchenNote)]),
      ];
      const { ok, data } = await apiRequest<AiParsedResponse & { error?: string }>(
        "/api/ai/parse-order",
        {
          method: "POST",
          body: JSON.stringify({
            message,
            currentCart: cart.map((c) => ({
              item_id: c.menuItemId,
              name: c.name,
              quantity: c.quantity,
            })),
            excludeAllergens: effectiveAllergens,
            recentDishIds,
            conversationHistory: messages.slice(-6).map((m) => ({
              role: m.role,
              text: m.text.slice(0, 400),
            })),
          }),
        }
      );

      if (!ok) {
        setMessages((prev) => [
          ...prev,
          {
            id: `e-${Date.now()}`,
            role: "assistant",
            text: data.error || "Mình bận chút xíu, bạn thử lại nhé!",
          },
        ]);
        return;
      }

      if (data.synced_profile) onSyncProfile(data.synced_profile);
      if (data.app_effects?.some((ef) => ef.type === "CLEAR_CART" && ef.applied)) {
        onClearCart();
      }

      setMessages((prev) => [
        ...prev,
        { id: `a-${Date.now()}`, role: "assistant", text: data.assistant_reply, parsed: data },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: "assistant",
          text: "Chưa kết nối được máy chủ SmartDine. Hãy kiểm tra lại địa chỉ Server trong Hồ sơ nhé!",
        },
      ]);
    } finally {
      setSending(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.root}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <View style={styles.topBar}>
        <Pressable onPress={onBack} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={20} color={COLORS.dark} />
        </Pressable>
        <View style={styles.titleRow}>
          <Text style={styles.title}>Trợ lý SmartDine AI</Text>
          <View style={styles.liveBadge}>
            <Text style={styles.liveText}>Online</Text>
          </View>
        </View>
        <View style={styles.spacer} />
      </View>

      <ScrollView
        style={styles.chatScroll}
        contentContainerStyle={styles.chatContent}
        showsVerticalScrollIndicator={false}
      >
        {messages.map((m) => (
          <View key={m.id} style={styles.msgGroup}>
            <View style={[styles.bubbleRow, m.role === "user" && styles.bubbleRowUser]}>
              {m.role === "assistant" && (
                <View style={styles.botAvatar}>
                  <MaterialCommunityIcons name="robot-happy" size={16} color={COLORS.white} />
                </View>
              )}
              <View
                style={[
                  styles.bubble,
                  m.role === "user" ? [styles.bubbleUser, SHADOWS.red] : styles.bubbleBot,
                ]}
              >
                <Text style={[styles.bubbleTxt, m.role === "user" && styles.bubbleTxtUser]}>
                  {m.text}
                </Text>
              </View>
              {m.role === "user" && (
                <Image
                  source={{ uri: resolveAssetUrl(avatarUrl || "/images/avatar-an.jpg") }}
                  style={styles.userAvatar}
                />
              )}
            </View>

            {m.parsed?.app_effects
              ?.filter((ef) => ef.applied)
              .map((ef, i) => (
                <View key={i} style={styles.effectChip}>
                  <Ionicons name="shield-checkmark" size={12} color={COLORS.safeGreen} />
                  <Text style={styles.effectTxt}>
                    {ef.type === "FAVORITE_ADD"
                      ? `Đã thả tim: ${ef.name}`
                      : ef.type === "ALLERGEN_ADD"
                        ? `Đã lưu dị ứng: ${ef.label}`
                        : "Đã đồng bộ"}
                  </Text>
                </View>
              ))}

            {m.parsed?.app_effects
              ?.filter((ef) => ef.type === "REQUIRE_STORE_CONTACT")
              .map((ef, i) => {
                const hot = ef.hotline || "1900 6868";
                const sup = ef.support_phone || "0912 345 678";
                return (
                  <View key={`contact-${i}`} style={[styles.contactCard, SHADOWS.card]}>
                    <Text style={styles.contactTitle}>
                      Cần liên hệ cửa hàng để đàm phán sắp xếp bàn
                    </Text>
                    <Text style={styles.contactSub}>
                      Đặt online tối đa {ef.max_online_tables ?? 3} bàn (≤{" "}
                      {ef.max_online_guests ?? 12} khách). Bấm gọi nhanh để quản lý ghép bàn &amp;
                      giữ sảnh cho bạn:
                    </Text>
                    <View style={styles.contactBtnRow}>
                      <Pressable
                        onPress={() => Linking.openURL(`tel:${hot.replace(/\s+/g, "")}`).catch(() => {})}
                        style={styles.contactCallBtn}
                      >
                        <Ionicons name="call" size={13} color={COLORS.white} />
                        <Text style={styles.contactCallTxt}>Gọi {hot}</Text>
                      </Pressable>
                      <Pressable
                        onPress={() => Linking.openURL(`tel:${sup.replace(/\s+/g, "")}`).catch(() => {})}
                        style={styles.contactSubBtn}
                      >
                        <Ionicons name="call-outline" size={13} color={COLORS.red} />
                        <Text style={styles.contactSubTxt}>{sup}</Text>
                      </Pressable>
                    </View>
                  </View>
                );
              })}

            {m.parsed?.referenced_dishes &&
              m.parsed.referenced_dishes.length > 0 &&
              m.parsed.actions.length === 0 && (
                <View style={styles.refStack}>
                  {m.parsed.referenced_dishes.slice(0, 3).map((d) => (
                    <View key={d.item_id} style={[styles.refCard, SHADOWS.card]}>
                      <Image
                        source={{ uri: resolveAssetUrl(d.image_url) }}
                        style={styles.refImg}
                        resizeMode="contain"
                      />
                      <View style={styles.refMeta}>
                        <Text style={styles.refName} numberOfLines={1}>
                          {d.name}
                        </Text>
                        <Text style={styles.refPrice}>{formatVnd(d.price)}</Text>
                      </View>
                      <Pressable onPress={() => onToggleFavorite(d.item_id)} hitSlop={6}>
                        <Ionicons
                          name={favorites.includes(d.item_id) ? "heart" : "heart-outline"}
                          size={16}
                          color={favorites.includes(d.item_id) ? COLORS.red : COLORS.dark}
                        />
                      </Pressable>
                      {d.is_available && (
                        <Pressable
                          onPress={() =>
                            onAddToCart(
                              {
                                menuItemId: d.item_id,
                                name: d.name,
                                price: d.price,
                                imageUrl: d.image_url,
                              },
                              1,
                              "",
                              true
                            )
                          }
                          style={styles.refAddBtn}
                        >
                          <Ionicons name="add" size={16} color={COLORS.white} />
                        </Pressable>
                      )}
                    </View>
                  ))}
                </View>
              )}

            {m.parsed && m.parsed.actions.length > 0 && (
              <View style={[styles.actionCard, SHADOWS.card]}>
                {m.parsed.actions.map((act, idx) => (
                  <View key={idx} style={styles.actRow}>
                    <Text style={styles.actName}>
                      {act.quantity} × {act.name}
                    </Text>
                    <Text style={styles.actPrice}>
                      {formatVnd((act.unit_price ?? 0) * act.quantity)}
                    </Text>
                  </View>
                ))}
                {m.applied ? (
                  <Pressable onPress={onOpenCart}>
                    <Text style={styles.appliedLink}>✓ Đã thêm vào giỏ · Mở giỏ →</Text>
                  </Pressable>
                ) : (
                  <Pressable
                    onPress={() => {
                      onApplyActions(m.parsed!.actions);
                      setMessages((prev) =>
                        prev.map((x) => (x.id === m.id ? { ...x, applied: true } : x))
                      );
                    }}
                    style={styles.confirmActBtn}
                  >
                    <Text style={styles.confirmActTxt}>
                      Xác nhận vào giỏ · {formatVnd(m.parsed.estimated_delta_total ?? 0)}
                    </Text>
                  </Pressable>
                )}
              </View>
            )}
          </View>
        ))}

        {sending && (
          <View style={styles.typingRow}>
            <ActivityIndicator size="small" color={COLORS.red} />
            <Text style={styles.typingTxt}>Trợ lý đang suy nghĩ...</Text>
          </View>
        )}

        {messages.length === 1 && (
          <View style={styles.quickPrompts}>
            {[
              "Nhà hàng có phở bò không?",
              "Cho 2 bún chả, 1 trà đào",
              "Yêu thích món tôi vừa gọi đi",
            ].map((q) => (
              <Pressable key={q} onPress={() => sendMessage(q)} style={styles.promptChip}>
                <Text style={styles.promptTxt}>{q}</Text>
              </Pressable>
            ))}
          </View>
        )}
      </ScrollView>

      <View style={[styles.inputBar, SHADOWS.card]}>
        <TextInput
          value={input}
          onChangeText={setInput}
          onSubmitEditing={() => sendMessage()}
          placeholder="Nhắn AI gọi món hoặc hỏi thực đơn..."
          placeholderTextColor={COLORS.muted}
          style={styles.chatInput}
        />
        <Pressable
          disabled={sending || !input.trim()}
          onPress={() => sendMessage()}
          style={[styles.sendBtn, SHADOWS.red]}
        >
          <Ionicons name="send" size={16} color={COLORS.white} />
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.white },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 6,
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: COLORS.surface,
    alignItems: "center",
    justifyContent: "center",
  },
  titleRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  title: { fontSize: 15, fontWeight: "800", color: COLORS.dark },
  liveBadge: { backgroundColor: COLORS.safeTint, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999 },
  liveText: { fontSize: 10, fontWeight: "800", color: COLORS.safeGreen },
  spacer: { width: 36 },
  chatScroll: { flex: 1 },
  chatContent: { paddingHorizontal: 16, paddingBottom: 16, gap: 12 },
  msgGroup: { gap: 6 },
  bubbleRow: { flexDirection: "row", alignItems: "flex-end", gap: 8 },
  bubbleRowUser: { justifyContent: "flex-end" },
  botAvatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: COLORS.dark,
    alignItems: "center",
    justifyContent: "center",
  },
  userAvatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.red,
  },
  bubble: { maxWidth: "76%", borderRadius: 16, paddingHorizontal: 13, paddingVertical: 10 },
  bubbleBot: { backgroundColor: COLORS.surface },
  bubbleUser: { backgroundColor: COLORS.red },
  bubbleTxt: { fontSize: 12, color: COLORS.dark, lineHeight: 18 },
  bubbleTxtUser: { color: COLORS.white },
  effectChip: {
    marginLeft: 40,
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: COLORS.safeTint,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  effectTxt: { fontSize: 11, fontWeight: "700", color: COLORS.safeGreen },
  contactCard: {
    marginLeft: 40,
    borderRadius: 16,
    backgroundColor: "#FFF6F7",
    borderWidth: 1,
    borderColor: "#FFCDD3",
    padding: 12,
    gap: 8,
  },
  contactTitle: { fontSize: 12, fontWeight: "900", color: COLORS.red },
  contactSub: { fontSize: 11, color: COLORS.dark, lineHeight: 16 },
  contactBtnRow: { flexDirection: "row", gap: 8 },
  contactCallBtn: {
    flex: 1,
    height: 34,
    borderRadius: 10,
    backgroundColor: COLORS.red,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
  },
  contactCallTxt: { fontSize: 11.5, fontWeight: "800", color: COLORS.white },
  contactSubBtn: {
    flex: 1,
    height: 34,
    borderRadius: 10,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.red,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
  },
  contactSubTxt: { fontSize: 11.5, fontWeight: "800", color: COLORS.red },
  refStack: { marginLeft: 40, gap: 6 },
  refCard: {
    borderRadius: 14,
    backgroundColor: COLORS.white,
    padding: 8,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  refImg: { width: 36, height: 36 },
  refMeta: { flex: 1 },
  refName: { fontSize: 11, fontWeight: "800", color: COLORS.dark },
  refPrice: { fontSize: 10, fontWeight: "800", color: COLORS.red },
  refAddBtn: {
    width: 28,
    height: 28,
    borderRadius: 9,
    backgroundColor: COLORS.red,
    alignItems: "center",
    justifyContent: "center",
  },
  actionCard: {
    marginLeft: 40,
    borderRadius: 16,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 12,
    gap: 8,
  },
  actRow: { flexDirection: "row", justifyContent: "space-between" },
  actName: { fontSize: 11, fontWeight: "700", color: COLORS.dark },
  actPrice: { fontSize: 11, fontWeight: "800", color: COLORS.dark },
  appliedLink: { fontSize: 11, fontWeight: "800", color: COLORS.safeGreen },
  confirmActBtn: {
    height: 36,
    borderRadius: 12,
    backgroundColor: COLORS.dark,
    alignItems: "center",
    justifyContent: "center",
  },
  confirmActTxt: { color: COLORS.white, fontSize: 11, fontWeight: "800" },
  typingRow: { flexDirection: "row", alignItems: "center", gap: 8, paddingLeft: 6 },
  typingTxt: { fontSize: 11, color: COLORS.muted, fontWeight: "600" },
  quickPrompts: { paddingLeft: 40, flexDirection: "row", flexWrap: "wrap", gap: 6 },
  promptChip: {
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  promptTxt: { fontSize: 11, color: COLORS.muted, fontWeight: "600" },
  inputBar: {
    marginHorizontal: 14,
    marginBottom: 14,
    borderRadius: 18,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingLeft: 14,
    paddingRight: 6,
    paddingVertical: 6,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  chatInput: { flex: 1, minWidth: 0, fontSize: 12, color: COLORS.dark },
  sendBtn: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: COLORS.red,
    alignItems: "center",
    justifyContent: "center",
  },
});

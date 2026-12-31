import { z } from "zod";

export const recommendRequestSchema = z.object({
  guestCount: z.number().int().min(1).max(20).default(2),
  budget: z.number().int().min(30000).max(20000000).default(300000),
  tasteQuery: z.string().max(500).default(""),
  excludeAllergens: z.array(z.string().max(40)).default([]),
  userId: z.number().int().positive().optional(),
});

export type RecommendRequest = z.input<typeof recommendRequestSchema>;

export const recommendItemSchema = z.object({
  item_id: z.coerce.number().int().positive(),
  name: z.string().min(1),
  suggested_qty: z.coerce.number().int().min(1).max(20).default(1),
  unit_price: z.coerce.number().int().min(0).default(0),
  image_url: z.string().optional(),
  reason: z.preprocess((v) => (v == null || v === "" ? "Phù hợp khẩu vị & an toàn dị ứng." : String(v)), z.string()),
});

export const recommendResponseSchema = z.object({
  summary: z.string().min(1),
  excluded_allergens: z.preprocess((v) => (Array.isArray(v) ? v : []), z.array(z.string())),
  recommendations: z.preprocess((v) => (Array.isArray(v) ? v : []), z.array(recommendItemSchema)),
  estimated_total: z.coerce.number().int().min(0).default(0),
  safety_note: z.preprocess(
    (v) => (v == null || v === "" ? "Đã kiểm tra an toàn dị ứng 2 lớp ở tầng máy chủ." : String(v)),
    z.string()
  ),
  fallback_used: z.boolean().optional(),
});

export type RecommendResponse = z.infer<typeof recommendResponseSchema>;

export const cartSnapshotItemSchema = z.object({
  item_id: z.number().int().positive(),
  name: z.string().min(1),
  quantity: z.number().int().min(1),
});

export const parseOrderRequestSchema = z.object({
  message: z.string().min(1).max(500),
  currentCart: z.array(cartSnapshotItemSchema).default([]),
  excludeAllergens: z.array(z.string().max(40)).default([]),
  recentDishIds: z.array(z.number().int().positive()).optional(),
  conversationHistory: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        text: z.string().max(600),
      })
    )
    .max(12)
    .optional(),
  userId: z.number().int().positive().optional(),
});

export type ParseOrderRequest = z.input<typeof parseOrderRequestSchema>;

export const orderActionSchema = z.object({
  type: z.enum(["ADD", "UPDATE", "REMOVE"]),
  item_id: z.coerce.number().int().positive(),
  name: z.string().min(1),
  quantity: z.coerce.number().int().min(1).max(50).default(1),
  unit_price: z.coerce.number().int().min(0).optional(),
  image_url: z.string().optional(),
  note: z.preprocess((v) => (v == null ? "" : String(v)), z.string()).default(""),
});

export const aiIntentSchema = z.enum([
  "ORDER",
  "MENU_QA",
  "FAVORITE",
  "PROFILE_UPDATE",
  "RECOMMEND",
  "RESERVATION_CHECK",
  "RESERVATION_BOOK",
  "ORDER_STATUS",
  "RESTAURANT_INFO",
  "LOYALTY_INFO",
  "CART_QUERY",
]);

export type AiIntent = z.infer<typeof aiIntentSchema>;

export const aiReferencedDishSchema = z.object({
  item_id: z.number().int().positive(),
  name: z.string(),
  price: z.number().int().min(0),
  image_url: z.string(),
  category_name: z.string(),
  is_available: z.boolean(),
  spicy_level: z.number().int().min(0).max(3),
  allergens: z.array(z.string()),
  description: z.string(),
});

export type AiReferencedDish = z.infer<typeof aiReferencedDishSchema>;

export const aiAppEffectSchema = z.object({
  type: z.enum([
    "FAVORITE_ADD",
    "FAVORITE_REMOVE",
    "ALLERGEN_ADD",
    "ALLERGEN_REMOVE",
    "FLAVOR_ADD",
    "FLAVOR_REMOVE",
    "CLEAR_CART",
    "BOOK_TABLE",
    "REQUIRE_STORE_CONTACT",
    "NAVIGATE",
  ]),
  applied: z.boolean(),
  item_id: z.number().int().positive().optional(),
  name: z.string().optional(),
  allergen_code: z.string().optional(),
  flavor: z.string().optional(),
  table_id: z.number().int().positive().optional(),
  table_code: z.string().optional(),
  area: z.string().optional(),
  capacity: z.number().int().optional(),
  date: z.string().optional(),
  time: z.string().optional(),
  guest_count: z.number().int().optional(),
  requested_tables: z.number().int().optional(),
  requested_guests: z.number().int().optional(),
  max_online_tables: z.number().int().optional(),
  max_online_guests: z.number().int().optional(),
  hotline: z.string().optional(),
  support_phone: z.string().optional(),
  href: z.string().optional(),
  label: z.string().optional(),
});

export type AiAppEffect = z.infer<typeof aiAppEffectSchema>;

export const aiSyncedProfileSchema = z.object({
  favoriteItemIds: z.array(z.number().int().positive()),
  allergenCodes: z.array(z.string()),
  flavorPreferences: z.array(z.string()),
});

export const aiOrderStatusCardSchema = z.object({
  orderCode: z.string(),
  status: z.string(),
  totalAmount: z.number().int(),
  tableCode: z.string().nullable(),
  allergenNote: z.string(),
  items: z.array(
    z.object({
      name: z.string(),
      quantity: z.number().int(),
      unitPrice: z.number().int(),
      itemNote: z.string(),
    })
  ),
});

export const aiAvailableTableSchema = z.object({
  id: z.number().int().positive(),
  tableCode: z.string(),
  capacity: z.number().int(),
  area: z.string(),
  label: z.string(),
});

export const parseOrderResponseSchema = z.object({
  status: z.enum(["READY_TO_CONFIRM", "NEEDS_CLARIFICATION", "ALLERGY_WARNING"]),
  intent: aiIntentSchema.optional(),
  actions: z.array(orderActionSchema),
  warnings: z.array(z.string()),
  clarification_question: z.string().nullable(),
  clarification_options: z
    .array(z.object({ item_id: z.number().int(), name: z.string(), price: z.number().int() }))
    .optional(),
  estimated_delta_total: z.number().int().optional(),
  assistant_reply: z.string().min(1),
  referenced_dishes: z.array(aiReferencedDishSchema).optional(),
  app_effects: z.array(aiAppEffectSchema).optional(),
  synced_profile: aiSyncedProfileSchema.optional(),
  available_tables: z.array(aiAvailableTableSchema).optional(),
  order_status_card: aiOrderStatusCardSchema.optional(),
  fallback_used: z.boolean().optional(),
});

export type ParseOrderResponse = z.infer<typeof parseOrderResponseSchema>;

export const llmMutationSchema = z.object({
  type: z.enum([
    "FAVORITE_ADD",
    "FAVORITE_REMOVE",
    "ALLERGEN_ADD",
    "ALLERGEN_REMOVE",
    "FLAVOR_ADD",
    "FLAVOR_REMOVE",
    "CLEAR_CART",
  ]),
  item_id: z.coerce.number().int().positive().optional(),
  allergen_code: z.string().max(40).optional(),
  flavor: z.string().max(60).optional(),
});

export const llmTableRequestSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  time: z.string().regex(/^\d{2}:\d{2}$/),
  guest_count: z.coerce.number().int().min(1).max(300).default(4),
  table_count: z.coerce.number().int().min(1).max(50).optional(),
  area: z.enum(["ALL", "INDOOR", "OUTDOOR", "VIP"]).catch("ALL"),
  wants_booking: z.boolean().catch(false),
});

export const llmCopilotPlanSchema = z.object({
  intent: aiIntentSchema.catch("ORDER"),
  status: z.enum(["READY_TO_CONFIRM", "NEEDS_CLARIFICATION", "ALLERGY_WARNING"]).catch("READY_TO_CONFIRM"),
  assistant_reply: z.string().min(1),
  actions: z.preprocess((v) => (Array.isArray(v) ? v : []), z.array(orderActionSchema)).default([]),
  warnings: z.preprocess((v) => (Array.isArray(v) ? v : []), z.array(z.string())).default([]),
  clarification_question: z.string().nullable().catch(null),
  clarification_options: z
    .array(
      z.object({
        item_id: z.coerce.number().int(),
        name: z.string(),
        price: z.coerce.number().int(),
      })
    )
    .optional(),
  referenced_item_ids: z
    .preprocess((v) => (Array.isArray(v) ? v : []), z.array(z.coerce.number().int().positive()))
    .default([]),
  mutations: z.preprocess((v) => (Array.isArray(v) ? v : []), z.array(llmMutationSchema)).default([]),
  table_request: llmTableRequestSchema.nullable().catch(null),
  lookup_order_code: z.string().nullable().catch(null),
});

export type LlmCopilotPlan = z.infer<typeof llmCopilotPlanSchema>;

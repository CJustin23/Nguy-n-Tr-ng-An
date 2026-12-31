import { prisma } from "@/lib/db";
import {
  hardFilterSafeCandidates,
  listMenu,
  type MenuItemWithAllergens,
} from "@/lib/services/menu.service";
import {
  checkAvailability,
  getEffectiveReservationPolicy,
} from "@/lib/services/reservation.service";
import { buildStoreNegotiationMessage } from "@/lib/reservation-policy";
import { getOrderByCode } from "@/lib/services/order.service";
import {
  getCustomerProfile,
  getDefaultDemoCustomerProfile,
  getLastOrderedItemsForUser,
  mutateFavoriteItem,
  updateCustomerPreferences,
} from "@/lib/services/profile.service";
import { maskPhoneNumbers, normalizeVietnamese } from "@/lib/vn-text";
import {
  DeterministicVietnameseAiProvider,
  getDefaultLlmProvider,
  type LlmProvider,
} from "./provider";
import { ensureRuntimeAiConfigLoaded } from "./runtime-config";
import {
  llmCopilotPlanSchema,
  parseOrderRequestSchema,
  parseOrderResponseSchema,
  recommendRequestSchema,
  recommendResponseSchema,
  type AiAppEffect,
  type LlmCopilotPlan,
  type ParseOrderRequest,
  type ParseOrderResponse,
  type RecommendRequest,
  type RecommendResponse,
} from "./schemas";
import { extractRequestedTablesAndGuests, tryHandleCopilotIntent } from "./copilot";

interface OrchestratorOptions {
  provider?: LlmProvider;
}

const VALID_ALLERGEN_LABELS: Record<string, string> = {
  peanut: "Đậu phộng / Lạc",
  shellfish: "Hải sản có vỏ",
  dairy: "Sữa & Chế phẩm sữa",
  gluten: "Gluten / Lúa mì",
  egg: "Trứng",
  soy: "Đậu nành",
  sesame: "Mè / Vừng",
  tree_nut: "Hạt cây",
};

/**
 * F05 / UC-06: AI Dish Recommender with Double-Layer Allergen Safety
 */
export async function recommendDishes(
  rawInput: RecommendRequest,
  options: OrchestratorOptions = {}
): Promise<RecommendResponse> {
  const start = Date.now();
  const parsedReq = recommendRequestSchema.parse(rawInput);
  const cleanAllergens = [
    ...new Set(parsedReq.excludeAllergens.map((a) => a.trim().toLowerCase()).filter(Boolean)),
  ];

  // LAYER 1: DB HARD-FILTER (0% allergen leak guarantee)
  const safeCandidates = await hardFilterSafeCandidates(cleanAllergens);
  const safeMap = new Map(safeCandidates.map((item) => [item.id, item]));

  if (!options.provider) await ensureRuntimeAiConfigLoaded();
  const provider = options.provider ?? getDefaultLlmProvider();
  const fallbackProvider = new DeterministicVietnameseAiProvider();

  let rawResult: unknown;
  let fallbackUsed = false;
  let schemaValid = true;

  try {
    rawResult = await provider.recommend({
      guestCount: parsedReq.guestCount,
      budget: parsedReq.budget,
      tasteQuery: parsedReq.tasteQuery,
      excludeAllergens: cleanAllergens,
      safeCandidates,
    });
    recommendResponseSchema.parse(rawResult);
  } catch {
    fallbackUsed = true;
    rawResult = await fallbackProvider.recommend({
      guestCount: parsedReq.guestCount,
      budget: parsedReq.budget,
      tasteQuery: parsedReq.tasteQuery,
      excludeAllergens: cleanAllergens,
      safeCandidates,
    });
  }

  // LAYER 2: POST-VALIDATION & ANTI-HALLUCINATION + DB PRICE OVERRIDE
  const validated = recommendResponseSchema.safeParse(rawResult);
  if (!validated.success) {
    schemaValid = false;
    throw new Error("Phản hồi AI không đúng định dạng JSON Schema.");
  }

  const groundedRecs: RecommendResponse["recommendations"] = [];
  let recalculatedTotal = 0;

  for (const rec of validated.data.recommendations) {
    const dbItem = safeMap.get(rec.item_id);
    if (!dbItem) continue;
    const qty = Math.max(1, Math.min(20, Math.round(rec.suggested_qty)));
    groundedRecs.push({
      item_id: dbItem.id,
      name: dbItem.name,
      suggested_qty: qty,
      unit_price: dbItem.price,
      image_url: dbItem.imageUrl,
      reason: rec.reason,
    });
    recalculatedTotal += dbItem.price * qty;
  }

  const finalOutput: RecommendResponse = {
    summary: validated.data.summary,
    excluded_allergens: cleanAllergens,
    recommendations: groundedRecs,
    estimated_total: recalculatedTotal,
    safety_note:
      cleanAllergens.length > 0
        ? `An toàn dị ứng 2 lớp: Đã lọc cứng 100% thành phần (${cleanAllergens.join(", ")}) ở tầng CSDL & đối chiếu lại đầu ra.`
        : validated.data.safety_note,
    fallback_used: fallbackUsed,
  };

  await prisma.aiInteractionLog.create({
    data: {
      userId: parsedReq.userId ?? null,
      featureType: "RECOMMEND",
      rawInput: maskPhoneNumbers(
        `[${parsedReq.guestCount} khách, ${parsedReq.budget}đ] ${parsedReq.tasteQuery}`
      ),
      structuredOutput: JSON.stringify(finalOutput),
      schemaValid,
      allergenFiltered: JSON.stringify(cleanAllergens),
      latencyMs: Math.max(1, Date.now() - start),
    },
  });

  return finalOutput;
}

/**
 * Server-Side Guardrail & Execution Engine for Live LLM Structured JSON Plans:
 * Validates every LLM action, blocks 100% of allergen violations & tampered prices,
 * executes authorized DB mutations (favorites/allergens/flavors), and runs live DB
 * availability & order-status queries.
 */
async function executeLiveLlmPlan(
  plan: LlmCopilotPlan,
  menuById: Map<number, MenuItemWithAllergens>,
  excludedSet: Set<string>,
  resolvedUserId: number | null,
  rawMessage: string
): Promise<ParseOrderResponse> {
  const verifiedActions: ParseOrderResponse["actions"] = [];
  const warnings = [...plan.warnings];

  // 1. Verify & ground order actions with 0% allergen leak + DB price authority
  //    Also cross-check dish name vs item_id so small open-source LLMs cannot bypass allergen filters
  //    by emitting a wrong item_id paired with an allergen dish name.
  const menuByNormName = new Map<string, MenuItemWithAllergens>();
  for (const item of menuById.values()) {
    menuByNormName.set(normalizeVietnamese(item.name), item);
  }

  for (const act of plan.actions) {
    let dbItem = menuById.get(act.item_id);
    const normActName = normalizeVietnamese(act.name ?? "");
    if (normActName) {
      const dbNormName = dbItem ? normalizeVietnamese(dbItem.name) : "";
      if (!dbItem || dbNormName !== normActName) {
        const byName = menuByNormName.get(normActName);
        if (byName) {
          dbItem = byName;
        } else if (
          dbItem &&
          !dbNormName.includes(normActName) &&
          !normActName.includes(dbNormName)
        ) {
          // Reject mismatched hallucinated item_id/name pair
          continue;
        }
      }
    }
    if (!dbItem) continue;

    if (act.type !== "REMOVE") {
      const violated = dbItem.allergens.filter((a) => excludedSet.has(a.code.toLowerCase()));
      if (violated.length > 0) {
        warnings.push(
          `Cảnh báo dị ứng: "${dbItem.name}" chứa ${violated.map((v) => v.nameVi).join(", ")} — Đã chặn thêm tự động.`
        );
        continue;
      }
      if (!dbItem.isAvailable) {
        warnings.push(`Món "${dbItem.name}" hiện đang tạm hết hàng.`);
        continue;
      }
    }

    verifiedActions.push({
      type: act.type,
      item_id: dbItem.id,
      name: dbItem.name,
      quantity: Math.max(1, Math.min(50, act.quantity)),
      unit_price: dbItem.price,
      image_url: dbItem.imageUrl,
      note: act.note ?? "",
    });
  }

  // 2. Execute authorized DB mutations (favorites, allergens, flavors, clear cart)
  const appEffects: AiAppEffect[] = [];
  let syncedProfile: ParseOrderResponse["synced_profile"];

  if (plan.mutations.length > 0) {
    let profile = resolvedUserId ? await getCustomerProfile(resolvedUserId) : null;
    const nextAllergens = new Set(profile?.allergenCodes ?? []);
    const nextFlavors = new Set(profile?.flavorPreferences ?? []);
    let prefsDirty = false;

    for (const mut of plan.mutations) {
      if (mut.type === "CLEAR_CART") {
        appEffects.push({ type: "CLEAR_CART", applied: true });
      } else if ((mut.type === "FAVORITE_ADD" || mut.type === "FAVORITE_REMOVE") && mut.item_id && profile) {
        const dbItem = menuById.get(mut.item_id);
        if (!dbItem) continue;
        const res = await mutateFavoriteItem(
          profile.id,
          dbItem.id,
          mut.type === "FAVORITE_ADD" ? "ADD" : "REMOVE"
        );
        profile = res.profile;
        appEffects.push({
          type: mut.type,
          applied: true,
          item_id: dbItem.id,
          name: dbItem.name,
        });
      } else if (
        (mut.type === "ALLERGEN_ADD" || mut.type === "ALLERGEN_REMOVE") &&
        mut.allergen_code &&
        profile
      ) {
        const code = mut.allergen_code.trim().toLowerCase();
        if (!VALID_ALLERGEN_LABELS[code]) continue;
        if (mut.type === "ALLERGEN_ADD") nextAllergens.add(code);
        else nextAllergens.delete(code);
        prefsDirty = true;
        appEffects.push({
          type: mut.type,
          applied: true,
          allergen_code: code,
          label: VALID_ALLERGEN_LABELS[code],
        });
      } else if ((mut.type === "FLAVOR_ADD" || mut.type === "FLAVOR_REMOVE") && mut.flavor && profile) {
        const fl = mut.flavor.trim();
        if (!fl) continue;
        if (mut.type === "FLAVOR_ADD") nextFlavors.add(fl);
        else nextFlavors.delete(fl);
        prefsDirty = true;
        appEffects.push({
          type: mut.type,
          applied: true,
          flavor: fl,
        });
      }
    }

    if (prefsDirty && profile) {
      profile = await updateCustomerPreferences(profile.id, {
        allergenCodes: [...nextAllergens],
        flavorPreferences: [...nextFlavors],
      });
    }

    if (profile) {
      syncedProfile = {
        favoriteItemIds: profile.favoriteItemIds,
        allergenCodes: profile.allergenCodes,
        flavorPreferences: profile.flavorPreferences,
      };
    }
  }

  // 3. Live DB Table Availability / Human-in-the-Loop Booking Proposal + Store Negotiation Guardrail
  let availableTables: ParseOrderResponse["available_tables"];
  let assistantReplyOverride: string | null = null;
  const rawCounts = extractRequestedTablesAndGuests(normalizeVietnamese(rawMessage));
  const rawMentionsBooking =
    /\bban\b|dat cho|phong vip|dat tiec|bao phong|ca sanh/.test(normalizeVietnamese(rawMessage));
  const requestedTables = Math.max(
    plan.table_request?.table_count ?? 1,
    rawCounts.explicitTableCount ?? 1
  );
  const requestedGuests = Math.max(
    plan.table_request?.guest_count ?? 1,
    rawCounts.explicitGuestCount ?? 1
  );

  if (plan.table_request || (rawMentionsBooking && (rawCounts.explicitTableCount || rawCounts.asksFullVenue))) {
    try {
      const policy = await getEffectiveReservationPolicy();
      const overLimit =
        requestedTables > policy.maxOnlineTables ||
        requestedGuests > policy.maxOnlineGuests ||
        rawCounts.asksFullVenue;

      if (overLimit) {
        const effTables = rawCounts.asksFullVenue
          ? Math.max(requestedTables, policy.maxOnlineTables + 1)
          : requestedTables;
        availableTables = [];
        warnings.push(
          `Đặt online tối đa ${policy.maxOnlineTables} bàn (≤ ${policy.maxOnlineGuests} khách). Cần liên hệ trực tiếp cửa hàng để đàm phán.`
        );
        appEffects.push({
          type: "REQUIRE_STORE_CONTACT",
          applied: false,
          requested_tables: effTables,
          requested_guests: requestedGuests,
          max_online_tables: policy.maxOnlineTables,
          max_online_guests: policy.maxOnlineGuests,
          hotline: policy.hotline,
          support_phone: policy.supportPhone,
          href: "/lien-he?topic=group",
          label: "Liên hệ cửa hàng đàm phán đặt bàn",
        });
        assistantReplyOverride = buildStoreNegotiationMessage({
          policy,
          requestedTables: effTables,
          requestedGuests,
        });
      } else if (plan.table_request) {
        const avail = await checkAvailability({
          date: plan.table_request.date,
          time: plan.table_request.time,
          guestCount: requestedGuests,
          tableCount: requestedTables,
          area: plan.table_request.area,
        });
        availableTables = avail.availableTables.slice(0, 6).map((t) => ({
          id: t.id,
          tableCode: t.tableCode,
          capacity: t.capacity,
          area: t.area,
          label: t.label,
        }));
        if (plan.table_request.wants_booking && avail.availableTables.length > 0 && requestedTables === 1) {
          const best = avail.availableTables[0];
          appEffects.push({
            type: "BOOK_TABLE",
            applied: false, // Always Human-in-the-Loop confirmation!
            table_id: best.id,
            table_code: best.tableCode,
            area: best.area,
            capacity: best.capacity,
            date: plan.table_request.date,
            time: plan.table_request.time,
            guest_count: requestedGuests,
          });
        }
      }
    } catch {
      // Ignore invalid date/time from LLM without breaking reply
    }
  }

  // 4. Live DB Order Status Lookup
  let orderStatusCard: ParseOrderResponse["order_status_card"];
  if (plan.lookup_order_code) {
    const order =
      plan.lookup_order_code.toUpperCase() === "LATEST"
        ? resolvedUserId
          ? await getLastOrderedItemsForUser(resolvedUserId)
          : null
        : await getOrderByCode(plan.lookup_order_code);
    if (order) {
      orderStatusCard = {
        orderCode: order.orderCode,
        status: order.status,
        totalAmount: order.totalAmount,
        tableCode: order.table?.tableCode ?? null,
        allergenNote: order.allergenNote,
        items: order.items.map((it) => ({
          name: it.itemNameSnapshot,
          quantity: it.quantity,
          unitPrice: it.unitPriceSnapshot,
          itemNote: it.itemNote,
        })),
      };
    }
  }

  // 5. Ground referenced dishes strictly against DB (zero hallucination)
  const referencedDishes = [...new Set(plan.referenced_item_ids)]
    .map((id) => menuById.get(id))
    .filter((x): x is MenuItemWithAllergens => Boolean(x))
    .map((item) => ({
      item_id: item.id,
      name: item.name,
      price: item.price,
      image_url: item.imageUrl,
      category_name: item.categoryName,
      is_available: item.isAvailable,
      spicy_level: item.spicyLevel,
      allergens: item.allergens.map((a) => a.code),
      description: item.description,
    }));

  let status = plan.status;
  if (
    verifiedActions.length === 0 &&
    appEffects.length === 0 &&
    referencedDishes.length === 0 &&
    !orderStatusCard &&
    warnings.length > 0
  ) {
    status = "ALLERGY_WARNING";
  }

  const deltaTotal = verifiedActions.reduce((acc, a) => {
    const p = a.unit_price ?? 0;
    return a.type === "REMOVE" ? acc - p * a.quantity : acc + p * a.quantity;
  }, 0);

  return {
    status,
    intent: plan.intent,
    actions: verifiedActions,
    warnings,
    clarification_question: plan.clarification_question,
    clarification_options: plan.clarification_options,
    estimated_delta_total: Math.max(0, deltaTotal),
    assistant_reply: assistantReplyOverride ?? plan.assistant_reply,
    referenced_dishes: referencedDishes.length > 0 ? referencedDishes : undefined,
    app_effects: appEffects.length > 0 ? appEffects : undefined,
    synced_profile: syncedProfile,
    available_tables: availableTables,
    order_status_card: orderStatusCard,
    fallback_used: false,
  };
}

/**
 * F06 / UC-07 + Omnipotent AI Copilot:
 * - When a Live LLM API Key (Gemini or OpenAI-compatible) is configured, the Live LLM acts
 *   as the natural-language brain over ALL 10 restaurant intents, backed by strict server-side
 *   0% allergen guardrails, DB price authority, and real Prisma execution.
 * - When offline or if Live API fails/times out, seamlessly falls back to Deterministic Copilot.
 */
export async function parseNaturalOrder(
  rawInput: ParseOrderRequest,
  options: OrchestratorOptions = {}
): Promise<ParseOrderResponse> {
  const start = Date.now();
  const parsedReq = parseOrderRequestSchema.parse(rawInput);
  const cleanAllergens = [
    ...new Set(parsedReq.excludeAllergens.map((a) => a.trim().toLowerCase()).filter(Boolean)),
  ];
  const excludedSet = new Set(cleanAllergens);

  const allMenuItems = await listMenu({});
  const menuById = new Map(allMenuItems.map((m) => [m.id, m]));
  if (!options.provider) await ensureRuntimeAiConfigLoaded();
  const provider = options.provider ?? getDefaultLlmProvider();

  // MODE A: LIVE LLM API KEY BRAIN (Gemini / OpenAI / Groq / OpenRouter / Ollama)
  let liveCopilotFailed = false;
  if (provider.isLiveLlm && provider.copilotChat) {
    try {
      const resolvedUserId =
        parsedReq.userId ?? (await getDefaultDemoCustomerProfile())?.id ?? null;
      const [customerProfile, lastOrderRow, tables] = await Promise.all([
        resolvedUserId ? getCustomerProfile(resolvedUserId) : Promise.resolve(null),
        resolvedUserId ? getLastOrderedItemsForUser(resolvedUserId) : Promise.resolve(null),
        prisma.diningTable.findMany({ orderBy: { tableCode: "asc" } }),
      ]);

      const rawPlan = await provider.copilotChat({
        message: parsedReq.message,
        conversationHistory: parsedReq.conversationHistory ?? [],
        currentCart: parsedReq.currentCart,
        excludeAllergens: cleanAllergens,
        customerProfile: customerProfile
          ? {
              fullName: customerProfile.fullName,
              allergenCodes: customerProfile.allergenCodes,
              flavorPreferences: customerProfile.flavorPreferences,
              favoriteItemIds: customerProfile.favoriteItemIds,
            }
          : null,
        lastOrder: lastOrderRow
          ? {
              orderCode: lastOrderRow.orderCode,
              status: lastOrderRow.status,
              tableCode: lastOrderRow.table?.tableCode ?? null,
              totalAmount: lastOrderRow.totalAmount,
              items: lastOrderRow.items.map((it) => ({
                item_id: it.menuItemId,
                name: it.itemNameSnapshot,
                quantity: it.quantity,
              })),
            }
          : null,
        tablesSummary: tables.map((t) => ({
          id: t.id,
          tableCode: t.tableCode,
          capacity: t.capacity,
          area: t.area,
          label: t.label,
        })),
        allMenuItems,
      });

      const parsedPlan = llmCopilotPlanSchema.parse(rawPlan);
      const executed = await executeLiveLlmPlan(
        parsedPlan,
        menuById,
        excludedSet,
        resolvedUserId,
        parsedReq.message
      );

      await prisma.aiInteractionLog.create({
        data: {
          userId: resolvedUserId,
          featureType: "PARSE_ORDER",
          rawInput: maskPhoneNumbers(parsedReq.message),
          structuredOutput: JSON.stringify(executed),
          schemaValid: true,
          allergenFiltered: JSON.stringify(cleanAllergens),
          latencyMs: Math.max(1, Date.now() - start),
        },
      });
      return executed;
    } catch {
      // Graceful fallback to deterministic engine if Live API times out or errors (NFR-04)
      liveCopilotFailed = true;
    }
  }

  // MODE B: DETERMINISTIC OFFLINE COPILOT & FALLBACK ENGINE
  const copilotHandled = await tryHandleCopilotIntent({
    message: parsedReq.message,
    userId: parsedReq.userId,
    currentCart: parsedReq.currentCart,
    excludeAllergens: cleanAllergens,
    recentDishIds: parsedReq.recentDishIds,
    allMenuItems,
    runRecommender: (recReq) => recommendDishes(recReq, options),
  });

  if (copilotHandled) {
    const withFallback = provider.isLiveLlm ? { ...copilotHandled, fallback_used: true } : copilotHandled;
    await prisma.aiInteractionLog.create({
      data: {
        userId: parsedReq.userId ?? null,
        featureType: "PARSE_ORDER",
        rawInput: maskPhoneNumbers(parsedReq.message),
        structuredOutput: JSON.stringify(withFallback),
        schemaValid: true,
        allergenFiltered: JSON.stringify(cleanAllergens),
        latencyMs: Math.max(1, Date.now() - start),
      },
    });
    return withFallback;
  }

  const fallbackProvider = new DeterministicVietnameseAiProvider();
  let rawResult: unknown;
  let fallbackUsed = Boolean(provider.isLiveLlm);

  if (liveCopilotFailed) {
    // Avoid double-waiting on a provider that just timed out / errored in MODE A
    fallbackUsed = true;
    rawResult = await fallbackProvider.parseOrder({
      message: parsedReq.message,
      currentCart: parsedReq.currentCart,
      excludeAllergens: cleanAllergens,
      allMenuItems,
    });
  } else {
    try {
      rawResult = await provider.parseOrder({
        message: parsedReq.message,
        currentCart: parsedReq.currentCart,
        excludeAllergens: cleanAllergens,
        allMenuItems,
      });
      parseOrderResponseSchema.parse(rawResult);
    } catch {
      fallbackUsed = true;
      rawResult = await fallbackProvider.parseOrder({
        message: parsedReq.message,
        currentCart: parsedReq.currentCart,
        excludeAllergens: cleanAllergens,
        allMenuItems,
      });
    }
  }

  const parsed = parseOrderResponseSchema.parse(rawResult);

  const verifiedActions: ParseOrderResponse["actions"] = [];
  const warnings = [...parsed.warnings];

  for (const act of parsed.actions) {
    const dbItem = menuById.get(act.item_id);
    if (!dbItem) continue;

    if (act.type !== "REMOVE") {
      const violated = dbItem.allergens.filter((a) => excludedSet.has(a.code.toLowerCase()));
      if (violated.length > 0) {
        warnings.push(
          `Cảnh báo dị ứng: "${dbItem.name}" chứa ${violated.map((v) => v.nameVi).join(", ")} — Đã chặn thêm tự động.`
        );
        continue;
      }
      if (!dbItem.isAvailable) {
        warnings.push(`Món "${dbItem.name}" hiện đang tạm hết hàng.`);
        continue;
      }
    }

    verifiedActions.push({
      type: act.type,
      item_id: dbItem.id,
      name: dbItem.name,
      quantity: Math.max(1, Math.min(50, act.quantity)),
      unit_price: dbItem.price,
      image_url: dbItem.imageUrl,
      note: act.note ?? "",
    });
  }

  let status = parsed.status;
  if (verifiedActions.length === 0 && warnings.length > 0) {
    status = "ALLERGY_WARNING";
  } else if (verifiedActions.length === 0 && status === "READY_TO_CONFIRM") {
    status = "NEEDS_CLARIFICATION";
  }

  const deltaTotal = verifiedActions.reduce((acc, a) => {
    const p = a.unit_price ?? 0;
    return a.type === "REMOVE" ? acc - p * a.quantity : acc + p * a.quantity;
  }, 0);

  const finalOutput: ParseOrderResponse = {
    status,
    intent: "ORDER",
    actions: verifiedActions,
    warnings,
    clarification_question: parsed.clarification_question,
    clarification_options: parsed.clarification_options,
    estimated_delta_total: Math.max(0, deltaTotal),
    assistant_reply: parsed.assistant_reply,
    fallback_used: fallbackUsed,
  };

  await prisma.aiInteractionLog.create({
    data: {
      userId: parsedReq.userId ?? null,
      featureType: "PARSE_ORDER",
      rawInput: maskPhoneNumbers(parsedReq.message),
      structuredOutput: JSON.stringify(finalOutput),
      schemaValid: true,
      allergenFiltered: JSON.stringify(cleanAllergens),
      latencyMs: Math.max(1, Date.now() - start),
    },
  });

  return finalOutput;
}

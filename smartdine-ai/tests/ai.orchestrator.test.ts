import { describe, it, expect, beforeEach } from "vitest";
import { resetAndSeedTestDb } from "./test-helper";
import { recommendDishes, parseNaturalOrder } from "@/lib/ai/orchestrator";
import type { LlmProvider } from "@/lib/ai/provider";
import { prisma } from "@/lib/db";

describe("Task 6 — AI Orchestrator: 2-Layer Allergen Safety, Anti-Hallucination & Human-in-the-Loop", () => {
  beforeEach(async () => {
    await resetAndSeedTestDb();
  });

  it("enforces 0% allergen leak and overrides hallucinated item_id / tampered price from rogue LLM", async () => {
    const pho = await prisma.menuItem.findFirstOrThrow({ where: { name: "Phở bò tái nạm" } });
    const bunThai = await prisma.menuItem.findFirstOrThrow({ where: { name: "Bún thái hải sản" } });

    const rogueProvider: LlmProvider = {
      name: "rogue-mock",
      async recommend() {
        return {
          summary: "Rogue suggestion",
          excluded_allergens: ["peanut", "shellfish"],
          recommendations: [
            // Hallucinated non-existent item_id -> MUST be stripped by Layer 2
            { item_id: 999999, name: "Món bịa đặt", suggested_qty: 1, unit_price: 1000, reason: "fake" },
            // Allergen-violating shellfish dish -> MUST be stripped by Layer 2
            { item_id: bunThai.id, name: bunThai.name, suggested_qty: 1, unit_price: 75000, reason: "unsafe" },
            // Valid safe dish with tampered price (1 VND) -> price MUST be overridden with DB 65000 VND
            { item_id: pho.id, name: pho.name, suggested_qty: 2, unit_price: 1, reason: "An toàn thanh đạm" },
          ],
          estimated_total: 2,
          safety_note: "test",
        };
      },
      async parseOrder() {
        throw new Error("not used");
      },
    };

    const res = await recommendDishes(
      {
        guestCount: 2,
        budget: 350000,
        tasteQuery: "Thanh đạm, không cay, SĐT 0912345678",
        excludeAllergens: ["peanut", "shellfish"],
      },
      { provider: rogueProvider }
    );

    expect(res.recommendations.length).toBe(1);
    expect(res.recommendations[0].item_id).toBe(pho.id);
    expect(res.recommendations[0].unit_price).toBe(65000);
    expect(res.estimated_total).toBe(130000);

    // Verify PII phone masking in ai_interaction_logs (SEC-10)
    const latestLog = await prisma.aiInteractionLog.findFirst({ orderBy: { id: "desc" } });
    expect(latestLog!.rawInput).not.toContain("0912345678");
    expect(latestLog!.rawInput).toContain("0912***678");
  });

  it("parses Vietnamese compound natural order into ADD/REMOVE JSON without auto-creating DB orders", async () => {
    const ordersBefore = await prisma.order.count();
    const res = await parseNaturalOrder({
      message: "Cho anh 2 bún chả không rau thơm, 1 trà đào ít ngọt, đổi nước suối thành coca nhé",
      currentCart: [{ item_id: 25, name: "Nước suối đóng chai", quantity: 1 }],
      excludeAllergens: ["peanut", "shellfish"],
    });

    expect(res.status).toBe("READY_TO_CONFIRM");
    expect(res.actions.some((a) => a.type === "ADD" && a.name === "Bún chả Hà Nội" && a.quantity === 2)).toBe(true);
    expect(res.actions.some((a) => a.type === "ADD" && a.name === "Trà đào cam sả" && a.quantity === 1)).toBe(true);
    expect(res.actions.some((a) => a.type === "REMOVE" && a.name === "Nước suối đóng chai")).toBe(true);
    expect(res.actions.some((a) => a.type === "ADD" && a.name === "Coca-Cola lon")).toBe(true);

    // Human-in-the-loop invariant: DB order count MUST NOT increase!
    const ordersAfter = await prisma.order.count();
    expect(ordersAfter).toBe(ordersBefore);
  });

  it("returns NEEDS_CLARIFICATION for ambiguous Vietnamese order ('Cho 1 phần phở')", async () => {
    const res = await parseNaturalOrder({
      message: "Cho 1 phần phở",
      currentCart: [],
      excludeAllergens: [],
    });
    expect(res.status).toBe("NEEDS_CLARIFICATION");
    expect(res.clarification_question).toBeTruthy();
    expect(res.clarification_options && res.clarification_options.length).toBeGreaterThanOrEqual(2);
  });

  it("returns ALLERGY_WARNING and blocks auto-adding dish containing declared allergen", async () => {
    const res = await parseNaturalOrder({
      message: "Cho 1 bún thái hải sản",
      currentCart: [],
      excludeAllergens: ["shellfish"],
    });
    expect(res.status).toBe("ALLERGY_WARNING");
    expect(res.warnings.length).toBeGreaterThan(0);
    expect(res.actions.filter((a) => a.type === "ADD")).toHaveLength(0);
  });

  it("falls back gracefully when LLM provider times out or throws (NFR-04)", async () => {
    const failingProvider: LlmProvider = {
      name: "timeout-mock",
      async recommend() {
        throw new Error("LLM timeout after 10000ms");
      },
      async parseOrder() {
        throw new Error("LLM unavailable");
      },
    };
    const res = await recommendDishes(
      { guestCount: 2, budget: 300000, tasteQuery: "ăn nhẹ", excludeAllergens: ["peanut", "shellfish"] },
      { provider: failingProvider }
    );
    expect(res.fallback_used).toBe(true);
    expect(res.recommendations.length).toBeGreaterThan(0);
  });
});

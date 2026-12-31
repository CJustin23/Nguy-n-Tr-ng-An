import { describe, it, expect, beforeEach } from "vitest";
import { resetAndSeedTestDb } from "./test-helper";
import { handleMcpToolCall } from "../mcp-server/tools";

describe("Task 8 — SmartDine MCP Server Tools (Step 9)", () => {
  beforeEach(async () => {
    await resetAndSeedTestDb();
  });

  it("search_safe_menu enforces allergen hard-filter and returns structured JSON", async () => {
    const res = await handleMcpToolCall("search_safe_menu", {
      query: "",
      maxPrice: 70000,
      excludeAllergens: ["peanut", "shellfish"],
    });
    expect(res.items.length).toBeGreaterThan(0);
    for (const item of res.items) {
      expect(item.price).toBeLessThanOrEqual(70000);
      expect(item.allergens).not.toContain("peanut");
      expect(item.allergens).not.toContain("shellfish");
    }
  });

  it("check_table_availability & create_reservation block overlapping bookings via MCP", async () => {
    const avail = await handleMcpToolCall("check_table_availability", {
      date: "2026-12-23",
      time: "19:00",
      guestCount: 4,
      area: "INDOOR",
    });
    expect(avail.availableTables.length).toBeGreaterThan(0);
    const chosen = avail.availableTables[0];

    const created = await handleMcpToolCall("create_reservation", {
      tableId: chosen.id,
      date: "2026-12-23",
      time: "19:00",
      guestCount: 4,
      customerName: "Nguyễn Trường An",
      customerPhone: "0912345678",
    });
    expect(created.bookingCode).toMatch(/^RES-20261223-/);

    await expect(
      handleMcpToolCall("create_reservation", {
        tableId: chosen.id,
        date: "2026-12-23",
        time: "19:30",
        guestCount: 2,
        customerName: "Trùng giờ",
        customerPhone: "0988776655",
      })
    ).rejects.toThrow(/trùng/i);
  });

  it("get_order_status returns live order details and DB-computed total", async () => {
    const order = await handleMcpToolCall("get_order_status", {
      orderCode: "ORD-20261220-015",
    });
    expect(order.orderCode).toBe("ORD-20261220-015");
    expect(order.status).toBe("PREPARING");
    expect(order.totalAmount).toBe(175000);
  });
});

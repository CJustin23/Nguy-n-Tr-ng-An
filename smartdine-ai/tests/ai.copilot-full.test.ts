import { describe, it, expect, beforeEach } from "vitest";
import { seedDatabase } from "../prisma/seed";
import { prisma } from "../src/lib/db";
import { parseNaturalOrder } from "../src/lib/ai/orchestrator";
import { createOrder } from "../src/lib/services/order.service";
import { getCustomerProfile } from "../src/lib/services/profile.service";

describe("Omnipotent SmartDine AI Copilot — Full App Actions & Q&A", () => {
  beforeEach(async () => {
    await seedDatabase(prisma);
  });

  it("favorites the exact dishes the customer just ordered and persists them into DB", async () => {
    const user = await prisma.user.findUniqueOrThrow({ where: { email: "truongan@gmail.com" } });
    const pho = await prisma.menuItem.findFirstOrThrow({ where: { name: "Phở bò tái nạm" } });
    const tea = await prisma.menuItem.findFirstOrThrow({ where: { name: "Trà đào cam sả" } });

    await createOrder({
      userId: user.id,
      tableCode: "T05",
      source: "AI_ORDER",
      items: [
        { menuItemId: pho.id, quantity: 1 },
        { menuItemId: tea.id, quantity: 1 },
      ],
    });

    const res = await parseNaturalOrder({
      message: "Yêu thích món tôi vừa gọi đi",
      userId: user.id,
      currentCart: [],
      excludeAllergens: ["peanut", "shellfish"],
    });

    expect(res.intent).toBe("FAVORITE");
    expect(res.app_effects?.some((e) => e.type === "FAVORITE_ADD" && e.item_id === pho.id && e.applied)).toBe(true);
    expect(res.synced_profile?.favoriteItemIds).toContain(pho.id);
    expect(res.synced_profile?.favoriteItemIds).toContain(tea.id);

    // Verify true DB persistence
    const updated = await getCustomerProfile(user.id);
    expect(updated.favoriteItemIds).toContain(pho.id);
    expect(updated.favoriteItemIds).toContain(tea.id);

    // Unfavorite a specific dish via AI
    const unfav = await parseNaturalOrder({
      message: "Bỏ yêu thích phở bò đi",
      userId: user.id,
      currentCart: [],
      excludeAllergens: ["peanut", "shellfish"],
    });
    expect(unfav.intent).toBe("FAVORITE");
    const afterUnfav = await getCustomerProfile(user.id);
    expect(afterUnfav.favoriteItemIds).not.toContain(pho.id);
    expect(afterUnfav.favoriteItemIds).toContain(tea.id);
  });

  it("answers Menu Q&A accurately for available, out-of-stock, and not-on-menu dishes with safe alternatives", async () => {
    // 1. Available dish on menu
    const availableRes = await parseNaturalOrder({
      message: "Nhà hàng có món phở bò không? Giá bao nhiêu?",
      excludeAllergens: ["peanut", "shellfish"],
    });
    expect(availableRes.intent).toBe("MENU_QA");
    expect(availableRes.assistant_reply).toContain("Phở bò tái nạm");
    expect(availableRes.assistant_reply).toContain("65.000");
    expect(availableRes.referenced_dishes?.some((d) => d.name === "Phở bò tái nạm")).toBe(true);

    // 2. Out-of-stock dish on menu (Gỏi cuốn tôm thịt is seeded isAvailable=false)
    const oosRes = await parseNaturalOrder({
      message: "Quán có gỏi cuốn tôm thịt không?",
      excludeAllergens: ["peanut", "shellfish"],
    });
    expect(oosRes.intent).toBe("MENU_QA");
    expect(oosRes.assistant_reply.toLowerCase()).toContain("tạm hết");
    expect(oosRes.referenced_dishes && oosRes.referenced_dishes.length > 0).toBe(true);

    // 3. Dish NOT on menu (e.g., bún đậu mắm tôm / pizza) -> honest "chưa có" + safe real alternatives
    const missingRes = await parseNaturalOrder({
      message: "Nhà hàng có món bún đậu mắm tôm không?",
      excludeAllergens: ["peanut", "shellfish"],
    });
    expect(missingRes.intent).toBe("MENU_QA");
    expect(missingRes.assistant_reply.toLowerCase()).toMatch(/chưa có|không có/);
    expect((missingRes.referenced_dishes?.length ?? 0) >= 2).toBe(true);
    // Must NEVER suggest allergen-violating alternatives
    for (const alt of missingRes.referenced_dishes ?? []) {
      expect(alt.allergens).not.toContain("peanut");
      expect(alt.allergens).not.toContain("shellfish");
    }

    // 4. Category Q&A with updated 6 culinary categories ("món cơm", "món phở")
    const riceQa = await parseNaturalOrder({
      message: "Quán có món cơm nào không?",
      excludeAllergens: ["peanut", "shellfish"],
    });
    expect(riceQa.intent).toBe("MENU_QA");
    expect(riceQa.referenced_dishes?.some((d) => d.name.includes("Cơm"))).toBe(true);

    const phoQa = await parseNaturalOrder({
      message: "Nhà hàng có món phở nào không?",
      excludeAllergens: ["peanut", "shellfish"],
    });
    expect(phoQa.intent).toBe("MENU_QA");
    expect(phoQa.referenced_dishes?.some((d) => d.name.includes("Phở"))).toBe(true);
  });

  it("updates customer allergen & flavor profile directly in DB when requested in chat", async () => {
    const user = await prisma.user.findUniqueOrThrow({ where: { email: "truongan@gmail.com" } });

    const addMilk = await parseNaturalOrder({
      message: "Mình bị dị ứng sữa nữa, thêm vào hồ sơ giúp mình",
      userId: user.id,
      excludeAllergens: ["peanut", "shellfish"],
    });
    expect(addMilk.intent).toBe("PROFILE_UPDATE");
    expect(addMilk.synced_profile?.allergenCodes).toContain("dairy");
    expect((await getCustomerProfile(user.id)).allergenCodes).toContain("dairy");

    const addFlavor = await parseNaturalOrder({
      message: "Mình thích ăn món chay, lưu khẩu vị giúp mình",
      userId: user.id,
      excludeAllergens: ["peanut", "shellfish", "dairy"],
    });
    expect(addFlavor.intent).toBe("PROFILE_UPDATE");
    expect(addFlavor.synced_profile?.flavorPreferences).toContain("Chay");
  });

  it("checks live table availability, proposes Human-in-the-Loop booking, tracks live orders, and answers restaurant FAQ", async () => {
    const user = await prisma.user.findUniqueOrThrow({ where: { email: "truongan@gmail.com" } });

    // 1. Live table availability
    const avail = await parseNaturalOrder({
      message: "Ngày 2026-12-20 lúc 19:00 còn bàn trống cho 4 người không?",
      userId: user.id,
    });
    expect(avail.intent).toBe("RESERVATION_CHECK");
    expect((avail.available_tables?.length ?? 0) > 0).toBe(true);

    // 2. Booking request -> Human-in-the-loop BOOK_TABLE proposal (never auto-booked)
    const bookProp = await parseNaturalOrder({
      message: "Đặt bàn 4 người lúc 19:00 ngày 2026-12-20 giúp anh",
      userId: user.id,
    });
    expect(bookProp.intent).toBe("RESERVATION_BOOK");
    const bookEffect = bookProp.app_effects?.find((e) => e.type === "BOOK_TABLE");
    expect(bookEffect).toBeDefined();
    expect(bookEffect?.applied).toBe(false);

    // 3. Live order status lookup
    const statusRes = await parseNaturalOrder({
      message: "Đơn hàng gần nhất của tôi đang làm tới đâu rồi?",
      userId: user.id,
    });
    expect(statusRes.intent).toBe("ORDER_STATUS");
    expect(statusRes.order_status_card?.orderCode).toMatch(/^ORD-/);

    // 4. In-chat safe recommendation within budget
    const recChat = await parseNaturalOrder({
      message: "Gợi ý giúp mình bữa tối 2 người dưới 250k không cay",
      userId: user.id,
      excludeAllergens: ["peanut", "shellfish"],
    });
    expect(recChat.intent).toBe("RECOMMEND");
    expect((recChat.referenced_dishes?.length ?? 0) > 0).toBe(true);
    expect(recChat.actions.length > 0).toBe(true);

    // 5. Restaurant FAQ
    const faq = await parseNaturalOrder({
      message: "Nhà hàng mở cửa mấy giờ? Địa chỉ ở đâu? Có thanh toán chuyển khoản không?",
      userId: user.id,
    });
    expect(faq.intent).toBe("RESTAURANT_INFO");
    expect(faq.assistant_reply).toContain("09:00");
    expect(faq.assistant_reply).toContain("108 Lý Thường Kiệt");
    expect(faq.assistant_reply.toLowerCase()).toContain("tại quầy");

    // 6. Membership Loyalty FAQ (Bạc / Vàng / Kim Cương + multipliers)
    const loyaltyRes = await parseNaturalOrder({
      message: "Hạng thành viên của tôi là gì? Lên Vàng hay Kim Cương có giảm giá không?",
      userId: user.id,
    });
    expect(loyaltyRes.intent).toBe("LOYALTY_INFO");
    expect(loyaltyRes.assistant_reply).toContain("Hạng Bạc");
    expect(loyaltyRes.assistant_reply).toContain("5%");
    expect(loyaltyRes.assistant_reply).toContain("10%");
    expect(loyaltyRes.assistant_reply).toContain("x1.5");
  });
});

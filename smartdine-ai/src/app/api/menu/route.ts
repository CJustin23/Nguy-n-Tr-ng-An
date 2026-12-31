import { NextRequest, NextResponse } from "next/server";
import { listAllergens, listCategories, listMenu } from "@/lib/services/menu.service";

export async function GET(request: NextRequest) {
  try {
    const sp = request.nextUrl.searchParams;
    const query = sp.get("q") ?? sp.get("query") ?? undefined;
    const categorySlug = sp.get("category") ?? undefined;
    const maxPriceStr = sp.get("maxPrice");
    const maxSpicyStr = sp.get("maxSpicy");
    const vegetarianOnly = sp.get("vegetarian") === "true";
    const onlyAvailable = sp.get("onlyAvailable") === "true";
    const excludeRaw = sp.get("excludeAllergens") ?? "";
    const excludeAllergens = excludeRaw
      ? excludeRaw.split(",").map((s) => s.trim()).filter(Boolean)
      : [];

    const [items, categories, allergens] = await Promise.all([
      listMenu({
        query,
        categorySlug,
        maxPrice: maxPriceStr ? Number(maxPriceStr) : undefined,
        maxSpicy: maxSpicyStr !== null && maxSpicyStr !== "" ? Number(maxSpicyStr) : undefined,
        vegetarianOnly,
        onlyAvailable,
        excludeAllergens,
      }),
      listCategories(),
      listAllergens(),
    ]);

    return NextResponse.json({ items, categories, allergens });
  } catch (error) {
    console.error("GET /api/menu error:", error);
    return NextResponse.json({ error: "Không thể tải thực đơn" }, { status: 500 });
  }
}

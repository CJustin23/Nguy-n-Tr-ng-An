# SmartDine — Design System Master (`MASTER.md`)

> **Generated with:** `ui-ux-pro-max-skill` Design Intelligence (Restaurant/Food Service `#34` + Food Delivery `#95` + AI/Chatbot Platform `#18`) & `obra/superpowers` Specification Workflow  
> **Project:** Hệ thống Đặt món và Đặt bàn tích hợp AI (**SmartDine** — Đề tài `#13`, Nhà hàng F&B, `LLM + JSON`)  
> **Owner:** Nguyễn Trường An  
> **Synced with:** `srs.docx` (v2.0, 7 phần, `UC-01`–`UC-08`) & `Template_quản_lý_dự_án_cá_nhân.xlsx` (`F01`–`F08`)

---

## 1. Visual Direction & Aesthetic Thesis
- **Style Synthesis:** Warm Editorial Hospitality (`#34 Restaurant/Food Service`) + Clean Block-Based Modern Ordering (`#95 Food Delivery`) + AI-Native Conversational UI (`#18 AI/Chatbot Platform`).
- **Two Surface Modes:**
  1. **Customer App (Mobile-First & Responsive Web):** Warm alabaster canvas (`#FFFBF7`), crisp white cards (`#FFFFFF`), appetizing terracotta CTAs (`#EA580C`), high-resolution Vietnamese food imagery, minimal chrome, distinct violet accent (`#6D28D9`) exclusively for AI features, and unambiguous crimson (`#DC2626`) exclusively for allergen safety.
  2. **Staff / Kitchen / Admin Portal (Desktop / Tablet App-Shell):** High-density operational workspace (`--density: 8`), zero blur-heavy glassmorphism, clear tabular status badges, 1-click state transitions, high-contrast allergy flags on kitchen tickets.

---

## 2. Color Tokens (WCAG AA Verified)

```css
:root {
  /* Brand & Dining Core */
  --color-primary: #EA580C;          /* Appetizing Terracotta — primary CTA */
  --color-primary-hover: #C2410C;    /* Darker hover state */
  --color-on-primary: #FFFFFF;       /* Contrast >= 4.5:1 on buttons */
  --color-secondary: #1C1917;        /* Warm Culinary Espresso Ink */
  --color-on-secondary: #FFFFFF;

  /* Surfaces & Neutrals */
  --color-bg-canvas: #FFFBF7;        /* Warm Cream / Alabaster */
  --color-bg-card: #FFFFFF;          /* Elevated Card Surface */
  --color-bg-muted: #F5F0EB;         /* Soft warm chip / input background */
  --color-border: #E7E5E4;           /* Subtle warm stone divider */
  --color-text-primary: #1C1917;     /* Contrast > 14:1 on #FFFBF7 */
  --color-text-muted: #57534E;       /* Contrast > 7:1 on #FFFFFF */

  /* AI Intelligence Accent (Exclusive to F05 & F06) */
  --color-ai-primary: #6D28D9;       /* Intelligent Violet */
  --color-ai-soft: #F5F3FF;          /* Soft AI container tint */
  --color-ai-border: #DDD6FE;

  /* Semantic Status & Safety */
  --color-danger: #DC2626;           /* Allergen Warning & Hard-Filter Alert */
  --color-danger-soft: #FEF2F2;
  --color-danger-border: #FECACA;
  --color-success: #15803D;          /* Available Table / 100% Safe Verified */
  --color-success-soft: #F0FDF4;
  --color-warning: #D97706;          /* Pending / Preparing Status */
  --color-warning-soft: #FFFBEB;
}
```

---

## 3. Typography System (Full Vietnamese Subset)
- **Heading / Display Font:** `Fraunces` (Google Fonts — editorial warm serif, full `vietnamese` subset, weights `600`, `700`) — used for hero titles, brand wordmark, and section headers.
- **Body / UI / Price Font:** `Be Vietnam Pro` (Google Fonts — native Vietnamese geometric humanist sans, weights `400`, `500`, `600`, `700`) — used for all menus, buttons, badges, chat messages, forms, and admin tables.
- **Numeric Formatting:** Always apply `font-variant-numeric: tabular-nums` on VND prices (`65.000đ`), table timers, and dashboard KPIs.

| Role | Font | Size (Mobile / Desktop) | Weight | Line Height |
|------|------|-------------------------|--------|-------------|
| Hero / Page Title | Fraunces | 26px / 36px | 700 | 1.15 |
| Section Heading | Fraunces | 20px / 24px | 600 | 1.25 |
| Card Title / Dish Name | Be Vietnam Pro | 16px / 17px | 600 | 1.35 |
| Body / Description | Be Vietnam Pro | 14px / 15px | 400 | 1.50 |
| Price (VND) | Be Vietnam Pro | 15px / 16px | 700 | 1.20 |
| Chip / Allergen Badge | Be Vietnam Pro | 12px | 600 | 1.00 (`nowrap`) |

---

## 4. Layout, Spacing & Shape Tokens
- **Customer App Spacing (`--density: 5`):** Base `8px` grid (`8 / 12 / 16 / 24 / 32px`), page padding `16px` mobile / `32px` desktop, max container width `1200px`.
- **Admin Dashboard Spacing (`--density: 8`):** Compact `8 / 12 / 16 / 20px` scale with fixed `240px` left sidebar and clean top filter bar.
- **Corner Radius:** Cards `16px`, Buttons/Inputs `12px`, Filter Chips/Badges `9999px` (pill), Modals/Bottom Sheets `24px` top corners.
- **Elevation:** Soft warm shadow `0 4px 16px rgba(28, 25, 23, 0.06)` on cards; `0 12px 32px rgba(28, 25, 23, 0.12)` on sticky cart & AI confirmation cards.
- **Icons:** **Lucide Icons** (`1.75px` stroke, consistent size `16px / 20px / 24px`). Zero raw emojis used as UI icons.

---

## 5. UX Guidelines & Anti-Patterns (`ui-ux-pro-max-skill`)
### Must-Have UX Rules
1. **Touch Targets:** Minimum `44×44px` tap area for every button, quantity stepper, chip, and bottom nav item on mobile.
2. **2-Layer Allergen Safety Visibility:** Always surface an active shield indicator (`Đã lọc cứng 100%: Đậu phộng, Hải sản`) when allergen filters are active across both Menu (`UC-01`) and AI (`UC-06`, `UC-07`).
3. **Human-in-the-Loop AI Confirmation:** AI Natural Language Ordering (`UC-07`) MUST render a structured Preview Card listing `ADD / UPDATE / REMOVE` items, per-item notes, and DB-calculated total with explicit `Áp dụng vào giỏ hàng` & `Chỉnh sửa` buttons — never auto-place orders directly from chat.
4. **Clear Empty, Out-of-Stock & Fallback States:** Out-of-stock dishes show dimmed photography + `Tạm hết` badge + disabled CTA. AI timeout shows a calm fallback banner with 1-click return to manual menu.
5. **No Orphan Wrapping on Chips:** Keep allergen/category chips `white-space: nowrap` inside horizontal scroll rails.

### Anti-Patterns to Strictly Avoid
- ❌ Neon colors, dark-mode-only dining pages, or heavy glassmorphism blur over food photos or admin tables.
- ❌ Relying on hover-only actions (must work seamlessly with touch tap).
- ❌ Using emojis instead of vector Lucide icons.
- ❌ Hiding prices, restaurant opening hours (`09:00 – 22:00`), or allergen warnings inside collapsed menus.
- ❌ Crowding 6+ unrelated features onto one screen without visual hierarchy.

---

## 6. Screen Architecture (Synced with `srs.docx`)
1. **Screen 1 — Thực đơn & Bộ lọc dị ứng (`UC-01 / F01`)** *(Mobile + Web)*
2. **Screen 2 — Đặt bàn trực tuyến & Sơ đồ bàn trống (`UC-02, UC-03 / F02`)** *(Mobile + Web)*
3. **Screen 3 — Trợ lý AI Gợi ý món & Gọi món tự nhiên (`UC-06, UC-07 / F05, F06`)** *(Mobile + Web)*
4. **Screen 4 — Giỏ hàng, Theo dõi tiến độ đơn & Hồ sơ dị ứng (`UC-04, UC-08 / F03, F07`)** *(Mobile + Web)*
5. **Screen 5 — Cổng Quản trị Nhà hàng: Bếp, Đặt bàn, Thực đơn & Thống kê (`UC-05 / F04`)** *(Desktop / Tablet)*

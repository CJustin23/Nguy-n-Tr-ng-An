# SmartDine Full-Stack + AI Harness + MCP Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use `superpowers:subagent-driven-development` (recommended) or `superpowers:executing-plans` to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking. Every feature follows `superpowers:test-driven-development` (Red → Green → Refactor), `superpowers:systematic-debugging` on any bug, and `superpowers:verification-before-completion` before claiming completion.

**Goal:** Build the complete SmartDine AI-powered restaurant ordering & reservation system (`F01`–`F08`, `UC-01`–`UC-08`, Mobile + Desktop Web Customer UI + 6-Tab Admin Portal) backed by TDD tests, a 30-prompt AI Eval Harness, CI deployment config, and a working SmartDine MCP Server.

**Architecture:** Next.js 15 App Router TypeScript monorepo sharing one domain service layer (`src/lib/services/`) across REST API routes, Vitest TDD suites, the 30-prompt AI Eval Harness (`evals/`), and the standalone stdio MCP Server (`mcp-server/`). Prisma ORM runs on SQLite locally/in tests and switches cleanly to PostgreSQL in production.

**Tech Stack:** Node.js v24, Next.js 15 (App Router), React 19, TypeScript 5 (strict), Tailwind CSS, Prisma ORM (SQLite/PostgreSQL), Zod, bcryptjs, jose (JWT), Google Gemini API (Structured JSON + deterministic Vietnamese fallback), Vitest, Lucide React, `@modelcontextprotocol/sdk`.

**Spec:** `docs/superpowers/specs/2026-12-10-smartdine-design.md` (synced with `../srs.docx` v2.0 & `design-system/smartdine/MASTER.md`)

## Global Constraints
- Runtime: Node.js `v24.22.1` on Windows PowerShell 5.1 (never use bash-only syntax in npm scripts).
- Double-Layer Allergen Safety: `0%` allergen leak rate — SQL hard-filter BEFORE LLM + post-validation of every `item_id` AFTER LLM.
- DB Price Authority: Order totals MUST be computed from `menu_items.price` in DB and persisted as `item_name_snapshot` + `unit_price_snapshot` in `order_items`.
- Human-in-the-Loop: `/api/ai/parse-order` returns structured actions (`ADD`/`UPDATE`/`REMOVE`) and NEVER creates a DB order directly.
- Reservation Conflict Lock: Default hold window `120` minutes; overlapping `[startTime, endTime)` on the same `tableId` with status `PENDING` or `CONFIRMED` MUST return HTTP `409 Conflict`.
- Security (`SEC-01`..`SEC-10`): `bcrypt` cost `>= 10`, JWT `HttpOnly` cookie, 4 RBAC roles (`GUEST`, `CUSTOMER`, `STAFF`, `ADMIN`), `5` failed logins → `15` min lockout, `15 req/min/IP` AI rate limit, guest lookup/cancel requires exact `bookingCode` + `customerPhone`, mask phone numbers in `ai_interaction_logs`.
- Out-of-Scope Guard: Zero real online payment gateways (counter settlement only).
- Design Tokens (`MASTER.md`): `#FFFBF7`, `#EA580C`, `#1C1917`, `#6D28D9` (AI only), `#DC2626` (allergens only), `#15803D` (safe/available), `Fraunces` + `Be Vietnam Pro`, inline Lucide icons, zero raw emojis, zero `backdrop-blur`, `>= 44×44px` touch targets, all natural Vietnamese UI copy (`Nguyễn Trường An` demo owner).

## Review Focus
1. **Vietnamese diacritic-insensitive search & natural language matching** (`"pho bo"` must match `"Phở bò tái nạm"` and `"bun cha khong rau thom"` must match `"Bún chả Hà Nội"`). → Pinned in Task 2 & Task 6 tests.
2. **Boundary-touching reservation slots** (`17:00–19:00` followed immediately by `19:00–21:00` on the same table MUST succeed, while `18:59–20:59` MUST return `409`). → Pinned in Task 3 tests.
3. **Cancel deadline enforcement** (cancelling `< 60` minutes before `startTime` or after `CHECKED_IN` MUST fail with `400`, while `>= 60` minutes succeeds and frees the table). → Pinned in Task 3 tests.
4. **Prompt injection / hallucinated `item_id` / price tampering** (LLM returning fake `item_id: 9999` or modified `unit_price: 1` MUST be rejected/overridden by Layer 2 Post-Validation). → Pinned in Task 6 tests.
5. **Phone number PII leakage in `ai_interaction_logs`** (a user writing `"SĐT tôi là 0912345678, cho 2 phở bò"` MUST have `0912345678` masked to `0912***678` before DB insert). → Pinned in Task 6 tests.

---

## File Structure Map
```text
smartdine-ai/
├── AGENTS.md
├── .agents/rules/review-checklist.md
├── .env.example
├── .mcp.json
├── .github/workflows/ci.yml
├── package.json
├── prisma/
│   ├── schema.prisma           # 10 normalized models matching SRS ERD
│   └── seed.ts                 # 30+ Vietnamese dishes, 8 allergens, 12 tables, demo accounts
├── src/
│   ├── lib/
│   │   ├── db.ts               # Prisma client singleton
│   │   ├── vn-text.ts          # Vietnamese diacritic normalizer & phone masker
│   │   ├── auth.ts             # Bcrypt, JWT (jose), RBAC, login lockout
│   │   ├── rate-limit.ts       # Sliding-window IP rate limiter (15 req/min AI)
│   │   ├── services/
│   │   │   ├── menu.service.ts         # F01 + Layer 1 Hard-Filter
│   │   │   ├── reservation.service.ts  # F02 + 120-min overlap lock + lookup/cancel
│   │   │   ├── order.service.ts        # F03 + DB price snapshot + status workflow
│   │   │   ├── profile.service.ts      # F07 + saved taste & allergens
│   │   │   └── admin.service.ts        # F04 + dashboard stats + quick stock toggle
│   │   └── ai/
│   │       ├── schemas.ts              # Zod schemas for F05 & F06 Structured JSON
│   │       ├── provider.ts             # LlmProvider interface + Gemini + Deterministic fallback
│   │       └── orchestrator.ts         # 2-Layer Allergen Safety + Post-Validation + Logging
│   ├── app/
│   │   ├── layout.tsx                  # Fraunces + Be Vietnam Pro + Cart/Profile context
│   │   ├── page.tsx                    # Customer Smart Menu (Responsive Mobile + Desktop Web)
│   │   ├── reserve/page.tsx            # Customer Table Reservation + 2D Map + Lookup/Cancel
│   │   ├── ai/page.tsx                 # AI Recommender (UC-06) + Natural Order (UC-07) + Voice
│   │   ├── cart/page.tsx               # Cart + Order Status Tracker (UC-04)
│   │   ├── profile/page.tsx            # Customer Allergen/Taste Profile + History (UC-08)
│   │   ├── admin/
│   │   │   ├── layout.tsx              # 240px Espresso Sidebar App-Shell (RBAC guarded)
│   │   │   ├── login/page.tsx          # Split Secure Login (SEC-01/03)
│   │   │   ├── page.tsx                # Kitchen Order Board + Quick Ops (UC-05)
│   │   │   ├── overview/page.tsx       # Dashboard KPIs + Charts
│   │   │   ├── reservations/page.tsx   # Today's Reservation Timeline
│   │   │   ├── tables/page.tsx         # 2D Floor Map + QR Code Generator
│   │   │   ├── menu/page.tsx           # Menu & Allergen CRUD + Edit Drawer
│   │   │   └── ai-logs/page.tsx        # AI Interaction Logs + JSON Inspector
│   │   └── api/                        # 17 REST endpoints matching SRS Section 6.2
│   └── components/                     # Shared Customer & Admin UI components (MASTER.md)
├── tests/                              # Vitest TDD unit + integration suites
├── evals/
│   ├── dataset-30.json                 # 30 Vietnamese AI test prompts (F05 + F06)
│   └── run-evals.ts                    # AI Eval Harness -> evals/latest-report.json
└── mcp-server/
    └── index.ts                        # SmartDine MCP Server (4 tools via stdio)
```

---

### Task 1: Project Scaffold, Prisma 10-Table Schema, Seed Data & Harness Scripts

**Files:**
- Create: `package.json`, `tsconfig.json`, `next.config.ts`, `tailwind.config.ts`, `vitest.config.ts`, `.env.example`, `.gitignore`
- Create: `prisma/schema.prisma`, `prisma/seed.ts`, `src/lib/db.ts`, `src/lib/vn-text.ts`
- Test: `tests/vn-text.test.ts`

**Interfaces:**
- Produces: `prisma` client (`src/lib/db.ts`), `normalizeVietnamese(input: string): string`, `maskPhoneNumbers(input: string): string`, seeded SQLite DB with 30 dishes, 8 allergens (`peanut`, `shellfish`, `dairy`, `gluten`, `egg`, `soy`, `sesame`, `tree_nut`), 12 tables (`T01`–`T06`, `O01`–`O04`, `VIP1`–`VIP2`), and 3 accounts (`Admin: an.nguyen@smartdine.vn`, `Staff: bep@smartdine.vn`, `Customer: truongan@gmail.com`).

- [ ] **Step 1:** Initialize `git` repo (`main` branch), create `package.json` with scripts `dev`, `build`, `lint`, `typecheck`, `test`, `eval:ai`, `harness`, `mcp`, `db:push`, `db:seed`, and install dependencies.
- [ ] **Step 2:** Write `prisma/schema.prisma` defining all 10 tables from SRS ERD (`User`, `Category`, `MenuItem`, `Allergen`, `MenuItemAllergen`, `DiningTable`, `Reservation`, `Order`, `OrderItem`, `AiInteractionLog`) and run `npx prisma db push`.
- [ ] **Step 3:** Write `prisma/seed.ts` with 30 realistic Vietnamese F&B dishes (including exact SRS dishes: `Phở bò tái nạm 65.000đ`, `Bún chả Hà Nội 60.000đ`, `Gỏi cuốn tôm thịt 45.000đ` [`shellfish`, `peanut`, `isAvailable: false`], `Bún thái hải sản 75.000đ` [`shellfish`], `Đậu hũ sốt nấm chay 55.000đ` [`soy`], `Salad ức gà áp chảo 85.000đ`, `Trà đào cam sả 35.000đ`, `Nước suối đóng chai 15.000đ`, `Coca-Cola lon 20.000đ`) and run `npm run db:seed`.
- [ ] **Step 4 (TDD Red → Green):** Write failing `tests/vn-text.test.ts` testing diacritic normalization (`"Phở bò tái"` → `"pho bo tai"`) and phone masking (`"SĐT 0912345678"` → `"SĐT 0912***678"`), verify FAIL, implement `src/lib/vn-text.ts`, verify PASS.
- [ ] **Step 5:** Commit `chore: scaffold smartdine-ai with 10-table prisma schema and seed data`.

---

### Task 2: Menu & Allergen Hard-Filter Engine (`F01 / UC-01`)

**Files:**
- Create: `src/lib/services/menu.service.ts`
- Create: `src/app/api/menu/route.ts`, `src/app/api/menu/[id]/route.ts`
- Test: `tests/menu.service.test.ts`

**Interfaces:**
- Consumes: `prisma` (`src/lib/db.ts`), `normalizeVietnamese` (`src/lib/vn-text.ts`).
- Produces:
  - `listMenu(filters: { query?: string; categorySlug?: string; maxPrice?: number; maxSpicy?: number; vegetarianOnly?: boolean; excludeAllergens?: string[]; onlyAvailable?: boolean }): Promise<MenuItemWithAllergens[]>`
  - `getMenuItemById(id: number): Promise<MenuItemWithAllergens | null>`
  - `hardFilterSafeCandidates(excludeAllergens: string[]): Promise<MenuItemWithAllergens[]>`

- [ ] **Step 1 (RED):** Write `tests/menu.service.test.ts` verifying:
  - Vietnamese diacritic-insensitive search (`query: "pho bo"` finds `"Phở bò tái nạm"`).
  - Multi-criteria filtering (`maxSpicy: 0`, `maxPrice: 70000`, `excludeAllergens: ["peanut", "shellfish"]`) returns `0` dishes containing `peanut` or `shellfish`.
  - `hardFilterSafeCandidates(["peanut", "shellfish"])` excludes `100%` of out-of-stock dishes AND `100%` of peanut/shellfish dishes.
- [ ] **Step 2:** Run `npx vitest run tests/menu.service.test.ts` — verify FAIL.
- [ ] **Step 3 (GREEN):** Implement `src/lib/services/menu.service.ts` and `GET /api/menu`, `GET /api/menu/[id]`.
- [ ] **Step 4:** Run `npx vitest run tests/menu.service.test.ts` — verify PASS; refactor cleanly.
- [ ] **Step 5:** Commit `feat(menu): add menu search, filtering and SQL allergen hard-filter`.

---

### Task 3: Online Table Reservation, 120-Min Conflict Lock & Lookup/Cancel (`F02 / UC-02, UC-03`)

**Files:**
- Create: `src/lib/services/reservation.service.ts`
- Create: `src/app/api/tables/availability/route.ts`, `src/app/api/reservations/route.ts`, `src/app/api/reservations/lookup/route.ts`, `src/app/api/reservations/[code]/cancel/route.ts`
- Test: `tests/reservation.service.test.ts`

**Interfaces:**
- Consumes: `prisma` (`src/lib/db.ts`).
- Produces:
  - `checkAvailability(params: { date: string; time: string; guestCount: number; area?: string }): Promise<{ availableTables: TableSummary[]; suggestedSlots: string[] }>`
  - `createReservation(input: CreateReservationInput): Promise<ReservationRecord>` (throws `ConflictError(409)` on overlap)
  - `lookupReservation(bookingCode: string, customerPhone: string): Promise<ReservationRecord | null>`
  - `cancelReservation(bookingCode: string, customerPhone: string, now?: Date): Promise<ReservationRecord>`

- [ ] **Step 1 (RED):** Write `tests/reservation.service.test.ts` covering:
  - Creating reservation on `T05` at `19:00` succeeds and sets `endTime = 21:00` (`120` min) with unique code `RES-...`.
  - Overlapping booking on `T05` at `19:30` (or `18:59`) throws `ConflictError` (`409`).
  - Boundary-touching booking on `T05` at `21:00` (right when `19:00–21:00` ends) SUCCEEDS.
  - Lookup with right code + wrong phone returns `null` (`SEC-05`).
  - Cancel `< 60` min before `startTime` or when `CHECKED_IN` fails (`400`); cancel `>= 60` min before succeeds and frees `T05`.
- [ ] **Step 2:** Run `npx vitest run tests/reservation.service.test.ts` — verify FAIL.
- [ ] **Step 3 (GREEN):** Implement `src/lib/services/reservation.service.ts` using Prisma `$transaction` overlap checks and wire API routes.
- [ ] **Step 4:** Run `npx vitest run tests/reservation.service.test.ts` — verify PASS.
- [ ] **Step 5:** Commit `feat(booking): add 120-min conflict-locked reservations and lookup/cancel`.

---

### Task 4: Orders (DB Price Snapshot), Status Lifecycle & Customer Profile (`F03, F07 / UC-04, UC-08`)

**Files:**
- Create: `src/lib/services/order.service.ts`, `src/lib/services/profile.service.ts`
- Create: `src/app/api/orders/route.ts`, `src/app/api/orders/[code]/route.ts`, `src/app/api/users/me/preferences/route.ts`
- Test: `tests/order.service.test.ts`

**Interfaces:**
- Consumes: `prisma` (`src/lib/db.ts`).
- Produces:
  - `createOrder(input: { tableCode?: string; bookingCode?: string; userId?: number; source: "MANUAL" | "AI_ORDER"; note?: string; items: { menuItemId: number; quantity: number; itemNote?: string }[] }): Promise<OrderWithItems>`
  - `getOrderByCode(orderCode: string): Promise<OrderWithItems | null>`
  - `updateOrderStatus(orderId: number, status: OrderStatus): Promise<OrderWithItems>`
  - `updateCustomerPreferences(userId: number, prefs: { flavorPreferences: string[]; allergenCodes: string[] }): Promise<UserProfile>`

- [ ] **Step 1 (RED):** Write `tests/order.service.test.ts` verifying:
  - `totalAmount` is computed strictly from DB `menu_items.price` (ignoring any client-supplied price) and snapshots survive a subsequent price update on `menu_items`.
  - Ordering an unavailable dish (`isAvailable = false`) is rejected with `400`.
  - Status lifecycle transitions `PENDING → PREPARING → SERVED → COMPLETED` persist cleanly.
  - Customer profile saves `allergenCodes` and `flavorPreferences` and persists across reads.
- [ ] **Step 2:** Run `npx vitest run tests/order.service.test.ts` — verify FAIL.
- [ ] **Step 3 (GREEN):** Implement services + API routes.
- [ ] **Step 4:** Run `npx vitest run tests/order.service.test.ts` — verify PASS.
- [ ] **Step 5:** Commit `feat(order): add DB-priced orders with snapshots and customer allergen profiles`.

---

### Task 5: Auth (JWT + Bcrypt + Lockout), RBAC & Admin Operations (`F04 / UC-05, SEC-01..05`)

**Files:**
- Create: `src/lib/auth.ts`, `src/lib/rate-limit.ts`, `src/lib/services/admin.service.ts`
- Create: `src/app/api/auth/login/route.ts`, `src/app/api/auth/register/route.ts`, `src/app/api/auth/logout/route.ts`, `src/app/api/auth/me/route.ts`
- Create: `src/app/api/admin/menu/route.ts`, `src/app/api/admin/menu/[id]/route.ts`, `src/app/api/admin/menu/[id]/availability/route.ts`, `src/app/api/admin/reservations/[id]/status/route.ts`, `src/app/api/admin/orders/[id]/status/route.ts`, `src/app/api/admin/stats/route.ts`, `src/app/api/admin/ai-logs/route.ts`
- Test: `tests/auth-admin.test.ts`

**Interfaces:**
- Produces: `hashPassword`, `verifyPassword`, `signSessionToken`, `verifySessionToken`, `requireRole(req, roles)`, `checkRateLimit(key, maxPerMin)`, `getAdminDashboardStats()`, `toggleDishAvailability(id, isAvailable)`.

- [ ] **Step 1 (RED):** Write `tests/auth-admin.test.ts` testing:
  - Password hashed with bcrypt (`!== plaintext`), valid login issues JWT, 5 consecutive wrong passwords trigger 15-min lockout (`429`).
  - RBAC: `STAFF` can toggle dish availability & update order/reservation status, but receives `403 Forbidden` on Admin-only menu CRUD/delete.
  - Rate limiter allows `15` requests/min and rejects the `16th` with `429`.
- [ ] **Step 2:** Run `npx vitest run tests/auth-admin.test.ts` — verify FAIL.
- [ ] **Step 3 (GREEN):** Implement auth, RBAC middleware, rate limiter, and Admin service + routes.
- [ ] **Step 4:** Run `npx vitest run tests/auth-admin.test.ts` — verify PASS.
- [ ] **Step 5:** Commit `feat(security): add JWT auth, lockout, RBAC and admin operational APIs`.

---

### Task 6: AI Orchestrator (`F05`, `F06`) + 30-Prompt AI Eval Harness & Loop

**Files:**
- Create: `src/lib/ai/schemas.ts`, `src/lib/ai/provider.ts`, `src/lib/ai/orchestrator.ts`
- Create: `src/app/api/ai/recommend/route.ts`, `src/app/api/ai/parse-order/route.ts`
- Create: `evals/dataset-30.json`, `evals/run-evals.ts`
- Test: `tests/ai.orchestrator.test.ts`

**Interfaces:**
- Consumes: `hardFilterSafeCandidates` (`menu.service.ts`), `maskPhoneNumbers` (`vn-text.ts`), `prisma.aiInteractionLog`.
- Produces:
  - `recommendDishes(input: RecommendRequest): Promise<RecommendResponse>`
  - `parseNaturalOrder(input: ParseOrderRequest): Promise<ParseOrderResponse>`
  - `npm run eval:ai` printing KPI table & writing `evals/latest-report.json`.

- [ ] **Step 1 (RED):** Write `tests/ai.orchestrator.test.ts` verifying:
  - `recommendDishes` with `excludeAllergens: ["peanut", "shellfish"]` has `0%` allergen leaks AND overrides any tampered/hallucinated `item_id` or `unit_price` from a mock rogue LLM provider.
  - `parseNaturalOrder` parses `"Cho anh 2 bún chả không rau thơm, 1 trà đào ít ngọt, đổi nước suối thành coca"` into exact `ADD`/`REMOVE` actions (`READY_TO_CONFIRM`), NEVER creates a DB order directly.
  - Ambiguous `"Cho 1 phần phở"` returns `status: "NEEDS_CLARIFICATION"`.
  - Allergy conflict (`"Cho 1 gỏi cuốn"` with `excludeAllergens: ["peanut"]`) returns `status: "ALLERGY_WARNING"`.
  - Phone number in input (`"0912345678"`) is masked before saving to `ai_interaction_logs`.
  - Provider timeout/error gracefully returns fallback instead of throwing `500`.
- [ ] **Step 2:** Run `npx vitest run tests/ai.orchestrator.test.ts` — verify FAIL.
- [ ] **Step 3 (GREEN):** Implement Zod schemas, `GeminiProvider` (real Structured JSON with 10s timeout) + `DeterministicVietnameseAiProvider` (for offline TDD/fallback), 2-Layer `orchestrator.ts`, and API routes.
- [ ] **Step 4 (AI Eval Harness + Loop):** Build `evals/dataset-30.json` (30 diverse Vietnamese cases across `F05` + `F06`, including compound orders, slang, diacriticless input, multi-allergen traps, ambiguity, out-of-stock, and prompt injection) and `evals/run-evals.ts`. Run `npm run eval:ai` and iterate prompt/parser rules until `allergen_leak_rate === 0%`, `json_valid_rate >= 95%`, and `grounding_rate === 100%`.
- [ ] **Step 5:** Commit `feat(ai): implement 2-layer safe AI orchestrator and 30-prompt eval harness`.

---

### Task 7: Responsive Customer UI (Mobile + Desktop Web) & 6-Tab Admin Portal

**Files:**
- Create: `src/components/CustomerShell.tsx`, `src/components/DishCard.tsx`, `src/components/DishDetailDrawer.tsx`, `src/components/AdminSidebar.tsx`
- Create: `src/app/page.tsx`, `src/app/reserve/page.tsx`, `src/app/ai/page.tsx`, `src/app/cart/page.tsx`, `src/app/profile/page.tsx`
- Create: `src/app/admin/layout.tsx`, `src/app/admin/login/page.tsx`, `src/app/admin/page.tsx`, `src/app/admin/overview/page.tsx`, `src/app/admin/reservations/page.tsx`, `src/app/admin/tables/page.tsx`, `src/app/admin/menu/page.tsx`, `src/app/admin/ai-logs/page.tsx`

- [ ] **Step 1:** Configure exact Stitch/`MASTER.md` tokens in `tailwind.config.ts` and load `Fraunces` + `Be Vietnam Pro` in `src/app/layout.tsx`.
- [ ] **Step 2:** Build Responsive Customer Portal (Mobile bottom nav + Desktop sticky header + 2-column Menu/Cart layout) wired to real `/api/*` endpoints (`UC-01`, `UC-02`, `UC-03`, `UC-04`, `UC-06`, `UC-07` with Web Speech API mic + Human-in-the-loop confirmation card, `UC-08` profile `Nguyễn Trường An`).
- [ ] **Step 3:** Build 6-Tab Admin Portal (`/admin/login`, `/admin` Kitchen Kanban with red allergy banners, `/admin/overview`, `/admin/reservations`, `/admin/tables` 2D floor map + QR preview, `/admin/menu` CRUD + allergen checkboxes, `/admin/ai-logs` JSON inspector).
- [ ] **Step 4:** Verify `npm run typecheck`, `npm run lint`, and `npm run build` exit `0`, and verify live flows in browser at both `390px` and `1440px`.
- [ ] **Step 5:** Commit `feat(ui): build responsive customer web/mobile UI and 6-tab admin portal`.

---

### Task 8: SmartDine MCP Server (`Step 9`), Review/Refactor Gate & CI/Deployment (`Step 8`)

**Files:**
- Create: `mcp-server/index.ts`, `.mcp.json`
- Create: `.github/workflows/ci.yml`, `README.md`
- Test: `tests/mcp-server.test.ts`

**Interfaces:**
- Produces: Stdio MCP Server exposing 4 verified tools: `search_safe_menu`, `check_table_availability`, `create_reservation`, `get_order_status`.

- [ ] **Step 1 (RED):** Write `tests/mcp-server.test.ts` invoking MCP tool handlers and asserting `search_safe_menu` enforces allergen hard-filter, `check_table_availability` returns free tables, `create_reservation` blocks overlapping slots, and `get_order_status` returns live order status.
- [ ] **Step 2:** Run `npx vitest run tests/mcp-server.test.ts` — verify FAIL.
- [ ] **Step 3 (GREEN):** Implement `mcp-server/index.ts` using `@modelcontextprotocol/sdk` and create `.mcp.json`.
- [ ] **Step 4 (CI, Review & Full Verification Gate):** Create `.github/workflows/ci.yml` running `npm run harness` on push/PR, write `README.md` (documenting all 9 teacher workflow pillars + Vercel/Render deployment steps), perform `.agents/rules/review-checklist.md` audit, and run fresh `npm run harness` (expecting exit `0`, 100% pass, `0%` allergen leak, `>= 95%` JSON accuracy).
- [ ] **Step 5:** Commit `feat(mcp,ci): add SmartDine MCP server, CI pipeline and final verification`.

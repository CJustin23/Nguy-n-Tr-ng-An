# SmartDine — Spec-Driven Design Document

> **Date:** 2026-12-10  
> **Owner:** Nguyễn Trường An  
> **Project:** Đề tài #13 — Hệ thống Đặt món và Đặt bàn tích hợp AI (**SmartDine**, Nhà hàng F&B, `LLM + JSON`)  
> **Reference SRS:** `../srs.docx` (v2.0 — 7 sections, `UC-01`..`UC-08`, `SEC-01`..`SEC-10`)  
> **Methodology:** 9-Step Agentic Engineering (`Agent → Context → Spec-Driven → TDD → Review/Refactor → Harness → AI Loop → Plan/Code/Review/Test/Fixbug/Deploy → MCP`)

---

## 1. Intent & Why
Small and medium restaurants in Vietnam suffer from three operational friction points:
1. Double-booked tables during peak hours due to manual reservation tracking.
2. Slow, error-prone ordering on mobile screens—especially for guests with food allergies (`peanut`, `shellfish`, `dairy`, `gluten`, `soy`, `egg`) or specific dish notes.
3. Disconnected communication between guest dietary constraints and kitchen tickets.

**SmartDine** solves both core restaurant operations (Menu, Table Reservation, Ordering, Staff/Admin Portal) and AI-assisted dining (`LLM + Structured JSON` recommendations and natural-language ordering) inside one cohesive, verifiable, full-stack web application built through strict Agentic Engineering practices.

---

## 2. Goals, Non-Goals, and Anti-Goals

### Goals
- Deliver 100% of `F01`–`F08` / `UC-01`–`UC-08` from `srs.docx`, responsive across **Mobile (`390px`)** and **Desktop Web (`1440px`)** for both Customers and Staff/Admin.
- Enforce **Double-Layer Allergen Safety (`0%` leak rate)** via SQL Hard-Filter + Zod Post-Validation.
- Enforce **Human-in-the-Loop** confirmation for natural-language ordering (`UC-07`) and **DB Price Authority** for all orders (`UC-04`).
- Provide reproducible engineering proof for all 9 course requirements: `AGENTS.md`, structured Context, Spec-Driven docs, TDD suite (`Vitest`), Review checklist, Test & AI Eval Harness (30 Vietnamese test prompts), Eval Improvement Loop, CI/Deployment config, and a working **SmartDine MCP Server** (`@modelcontextprotocol/sdk`).

### Non-Goals (Out-of-Scope — strictly aligned with `srs.docx` 1.2)
- Real payment gateways (VietQR/MoMo/VNPay/Credit Card) — payment is modeled as counter settlement (`Thanh toán trực tiếp tại quầy`).
- Ingredient inventory / supplier accounting / e-invoicing.
- Multi-branch delivery / courier dispatch.

### Anti-Goals (What constitutes failure even if code compiles)
- **Allergen Leak:** Recommending any dish containing a declared allergen (even once).
- **LLM Price or Item Hallucination:** Allowing LLM to invent non-existent `item_id`s or dictate order prices.
- **Auto-ordering from Chat:** Creating a kitchen order from an AI message without explicit user confirmation.
- **Double Booking:** Allowing overlapping `[start_time, end_time)` reservations on the same table (`PENDING` / `CONFIRMED`).
- **Silent AI Failures:** Crashing the app when `GEMINI_API_KEY` is missing, rate-limited, or times out.

---

## 3. Architectural Approaches Considered

| Approach | Trade-offs | Decision |
|---|---|---|
| **A. Next.js Full-Stack Monorepo (App Router + TypeScript + Prisma + SQLite/PostgreSQL + Vitest + MCP Server)** | Single TypeScript language across UI, API, Zod schemas, TDD tests, AI Eval Harness, and MCP Server; zero CORS friction; instant local run with SQLite and 1-line switch to PostgreSQL/Supabase for deployment; 100% compatible with Stitch Tailwind tokens. | **Selected (Recommended)** |
| **B. Separate React Frontend + Python FastAPI Backend** | Two toolchains & type systems to maintain; Python is not currently installed on the user's Windows environment (only Node.js v24 is available). | Rejected |
| **C. Static Frontend Prototype with localStorage** | Cannot satisfy real DB transaction booking lock (`409`), `bcrypt`/JWT security (`SEC-01..10`), real `ai_interaction_logs`, or MCP Server integration. | Rejected |

---

## 4. Technical Architecture & Constraints
- **Runtime:** Node.js v24 + TypeScript 5 (`strict: true`)
- **Framework:** Next.js 15 (App Router) + Tailwind CSS (exact tokens from `design-system/smartdine/MASTER.md` & `design-system/stitch_design_system.md`)
- **Database:** Prisma ORM + SQLite (`file:./dev.db` for local dev & isolated TDD test DB) with PostgreSQL-compatible schema (10 normalized tables: `users`, `categories`, `menu_items`, `allergens`, `menu_item_allergens`, `tables`, `reservations`, `orders`, `order_items`, `ai_interaction_logs`)
- **Validation & Security (`SEC-01`..`SEC-10`):**
  - `zod` for every API payload and LLM JSON output
  - `bcryptjs` (cost `>= 10`) for passwords; `jose` JWT HS256 in `HttpOnly` cookie
  - RBAC roles: `GUEST`, `CUSTOMER`, `STAFF`, `ADMIN`
  - Account login lockout: `5` consecutive failures → `15` min lock
  - AI Rate limiter: `15 req/min/IP`
  - Phone masking (`0912***678`) before writing `ai_interaction_logs.raw_input`
- **AI Orchestrator (`src/lib/ai/`):**
  - Adapter interface `LlmProvider` with:
    1. `GeminiProvider` (real Google Gemini API with `responseMimeType: "application/json"` + `responseSchema`, `10s` hard timeout)
    2. `DeterministicVietnameseAiProvider` (local rule-based structured JSON provider used automatically in TDD/Eval when `GEMINI_API_KEY` is absent or as graceful fallback!)
  - Double-Layer Safety:
    - **Layer 1 (`hardFilterSafeMenu`):** Prisma query excluding `isAvailable = false` and any dish linked to `excludedAllergens`.
    - **Layer 2 (`validateAiOutput`):** Zod schema check + set membership verification of every `item_id` against Layer 1 candidates + DB price computation.
- **Harness (`evals/` + `tests/`):**
  - `npm test` — Vitest TDD suite (unit + service + API route tests)
  - `npm run eval:ai` — 30 Vietnamese prompt benchmark testing `F05` + `F06` (`allergen_leak_rate === 0%`, `json_valid_rate >= 95%`, `grounding_rate === 100%`) writing `evals/latest-report.json`
  - `npm run harness` — Single quality gate (`typecheck` + `lint` + `test` + `eval:ai` + `build`)
- **MCP Server (`mcp-server/`):**
  - Standalone stdio MCP server using `@modelcontextprotocol/sdk` reading/writing the exact same Prisma service layer (`src/lib/services/`), exposing 4 tools:
    1. `search_safe_menu(query?, category?, maxPrice?, maxSpicy?, excludeAllergens[])`
    2. `check_table_availability(date, time, guestCount, area?)`
    3. `create_reservation(tableId, date, time, guestCount, customerName, customerPhone, note?)`
    4. `get_order_status(orderCode)`
  - Configured via `.mcp.json` at repo root.

---

## 5. UI/UX Design Specification (`ui-ux-pro-max-skill` + Stitch)
- **Customer Portal (Responsive Mobile `390px` & Desktop `1440px`):**
  - `/` — Smart Menu + 1-tap Allergen Hard-Filter + Dish Detail Drawer (`UC-01`)
  - `/reserve` — Online Table Booking + 2D Floor Map + Lookup/Cancel Modal (`UC-02`, `UC-03`)
  - `/ai` — AI Dining Assistant with Mode Switch (`Gợi ý món UC-06` | `Gọi món tự nhiên UC-07`), Voice Mic (Web Speech API), Human-in-the-Loop Confirmation Card, and Allergy Warnings
  - `/cart` — Cart, Per-item Kitchen Notes, Counter Payment Notice, Live Order Progress Tracker (`UC-04`)
  - `/profile` — Customer Account, Saved Taste & Allergen Profile (`Nguyễn Trường An`) + History (`UC-08`)
- **Admin / Staff Portal (`/admin` — Desktop `1440px` App-Shell with `#1C1917` Sidebar):**
  - `/admin/login` — Split Secure Login (`SEC-01`, `SEC-03`)
  - `/admin` — Kitchen Order Kanban Board + Red Allergy Banners + Quick Check-in & Quick Stock Toggle (`UC-05`)
  - `/admin/overview` — Analytics Dashboard (KPIs, Manual vs AI Orders Chart, Top 5 Dishes)
  - `/admin/reservations` — Today's Reservation Timeline + 1-click Confirm / Check-in / No-show
  - `/admin/tables` — 2D Visual Floor Map + QR Code Generator (`?table=T05`)
  - `/admin/menu` — Menu & Allergen CRUD Table + Edit Drawer
  - `/admin/ai-logs` — `ai_interaction_logs` Table + Monospace JSON Inspector + Eval KPIs

---

## 6. Traceability to Teacher's 9 Pillars
1. **Agent:** `AGENTS.md` + `.agents/rules/review-checklist.md`
2. **Context:** `design-system/`, `docs/superpowers/specs/`, `../srs.docx`
3. **Spec-Driven:** This design spec + `docs/superpowers/plans/2026-12-10-smartdine-implementation.md`
4. **TDD with Agent:** Failing tests before implementation across Tasks 2–6 (`tests/**/*.test.ts`)
5. **Review & Refactor:** `.agents/rules/review-checklist.md` executed per task + clean git history
6. **Harness:** `npm run harness` + `evals/run-evals.ts` (30-prompt AI benchmark)
7. **Loop & AI Features:** `F05` + `F06` + `ai_interaction_logs` + eval-driven prompt refinement loop
8. **Lifecycle:** Plan → TDD Code → Review → Test/Harness → Systematic Debugging Fixbug → CI/Deploy
9. **MCP:** `mcp-server/index.ts` + `.mcp.json` + MCP tool verification test

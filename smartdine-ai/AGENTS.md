# AGENTS.md — SmartDine Superpowers Engineering Constitution

> **Project:** SmartDine — Hệ thống Đặt món và Đặt bàn tích hợp AI (Đề tài #13 · Nhà hàng, F&B · `LLM + JSON`)  
> **Author:** Nguyễn Trường An  
> **Methodology:** `obra/superpowers` (Brainstorming → Spec-Driven Design → Bite-Sized Plan → Strict TDD → Two-Stage Review → Verification Before Completion) + Test/AI Eval Harness + MCP

---

## 1. Agent Roles (Phân vai Agent theo Superpowers)
Every change in this workspace follows explicit role separation:
1. **Brainstorm & Spec Agent:** Clarifies intent, constraints, and edge cases with the user; writes/updates `docs/superpowers/specs/` before any code is written.
2. **Planning Agent:** Breaks approved specs into verifiable tasks in `docs/superpowers/plans/` with exact files, tests, and verification commands.
3. **TDD Coder Agent:** Follows `Red → Green → Refactor` strictly — writes a failing test first, verifies the expected failure, writes minimal code to pass, then refactors.
4. **Code Reviewer Agent:** Performs two-stage review (1. Spec Compliance, 2. Code Quality & Security) against `.agents/rules/review-checklist.md`, `../srs.docx`, and `SEC-01`..`SEC-10`.
5. **Harness & Eval Agent:** Runs full verification (`npm run harness` in `smartdine-ai` + `npm run typecheck` in `../smartdine-mobile`) before any completion claim.

---

## 2. Single Source of Truth (Context Map)
Always read relevant context files before editing — never guess requirements, roles, or tokens:
- **Software Requirements Specification:** `../srs.docx` (v2.0, 7 sections, `UC-01`..`UC-08`, `SEC-01`..`SEC-10`)
- **Project Management Tracker:** `../Template_quản_lý_dự_án_cá_nhân.xlsx` (`M01`–`M03`, `F01`–`F08`)
- **Design Specs (Superpowers):**
  - Core v1: `docs/superpowers/specs/2026-12-10-smartdine-design.md`
  - Architecture & 3-Role RBAC v2: `docs/superpowers/specs/2026-12-15-smartdine-v2-architecture-and-rbac-design.md`
- **Implementation Plans (Superpowers):**
  - Core v1: `docs/superpowers/plans/2026-12-10-smartdine-implementation.md`
  - Architecture & 3-Role RBAC v2: `docs/superpowers/plans/2026-12-15-smartdine-v2-implementation.md`
- **Mobile Client (React Native Expo):** `../smartdine-mobile/`
- **UI Design Tokens:** `design-system/smartdine/MASTER.md`

---

## 3. Non-Negotiable Iron Laws (`obra/superpowers` + SmartDine Safety)
1. **Spec First (Brainstorming → Spec → Plan):** No feature, role change, or API endpoint may be implemented without a spec in `docs/superpowers/specs/` and a task plan in `docs/superpowers/plans/`.
2. **TDD Iron Law:** `NO PRODUCTION CODE WITHOUT A FAILING TEST FIRST.` Write the test, run Vitest to watch it fail for the expected reason, write minimal passing code, then refactor.
3. **Systematic Debugging Iron Law:** `NO FIXES WITHOUT ROOT CAUSE INVESTIGATION FIRST.` Reproduce the bug with a failing regression test before applying any fix.
4. **Verification Before Completion:** `NO COMPLETION CLAIMS WITHOUT FRESH VERIFICATION EVIDENCE.` Always run `npm run harness` (and `npm run typecheck` for `smartdine-mobile` when mobile code changes) and cite actual exit codes and test counts.
5. **Double-Layer Allergen Safety (`0%` Leak):**
   - Layer 1: SQL Hard-Filter excludes 100% of dishes containing declared allergens BEFORE building the LLM prompt.
   - Layer 2: Post-validation verifies every `item_id` returned by LLM belongs to the safe candidate set from the database.
6. **Human-in-the-Loop & DB Price Authority:**
   - AI natural language ordering (`UC-07`) MUST return a confirmation preview (`ADD / UPDATE / REMOVE`) and NEVER auto-submit orders to the kitchen.
   - Backend MUST compute all VND totals, member tier discounts, and promo discounts strictly from database records and store price snapshots in `order_items`.
7. **Strict 3-Role Internal RBAC (`ADMIN` / `CHEF` / `STAFF`):**
   - `CHEF`: Kitchen Alerts + Kitchen Order Display (`PENDING → PREPARING → SERVED`, cancel before served, dish availability toggle). Blocked (`403`) on `COMPLETED` checkout, reservations/tables, revenue metrics, customers, staff, CMS, settings.
   - `STAFF`: Service & Cashier Orders (`SERVED → COMPLETED`, cancel only while `PENDING`), Reservations, Tables/QR, Kitchen Alerts. Blocked (`403`) on cooking states (`PREPARING`/`SERVED`), revenue totals, customers, staff, CMS, settings.
   - `ADMIN`: Full operational, CMS, loyalty, staff, and AI configuration control. Setting a `StaffMember` to `INACTIVE` automatically locks their linked non-`ADMIN` login account.
8. **Clean Platform Split & Cancellation Rules:**
   - Web (`smartdine-ai`) serves the **7-page Restaurant PR Website** + **Admin/Kitchen/Staff Portal** + **REST API** + **MCP Server**; customer ordering/booking/AI runs in the **React Native Expo App** (`../smartdine-mobile`) linked via dynamic LAN QR (`exp://...`).
   - Reservations require `>= 60 min` notice to cancel (auto-cancelling linked `PENDING` orders and blocking cancellation once kitchen is `PREPARING`/`SERVED`/`COMPLETED`); customers may self-cancel `PENDING` orders within `5 min`.

---

## 4. Superpowers Workflow Loop
```text
Brainstorm & Clarify -> Spec (docs/superpowers/specs/) -> Plan (docs/superpowers/plans/)
  -> TDD (Red -> Green -> Refactor) -> Two-Stage Review -> Verification Harness -> Clean Commit
```

---

## 5. Verification Harness Commands
- `npm run lint` — ESLint (`--max-warnings=0`) across `src`, `tests`, `evals`, `mcp-server`
- `npm run typecheck` — TypeScript strict check (`tsc --noEmit`)
- `npm test` — Vitest unit & integration TDD suite
- `npm run eval:ai` — 30-case Vietnamese AI Eval Harness (`0%` allergen leak, `>= 95%` valid JSON, `100%` grounded `item_id`)
- `npm run mcp` — SmartDine stdio MCP server (`@modelcontextprotocol/sdk`)
- `npm run harness` — Full verification gate (`lint && typecheck && test && eval:ai && build`)
- `cd ../smartdine-mobile && npm run typecheck` — React Native Expo TypeScript verification

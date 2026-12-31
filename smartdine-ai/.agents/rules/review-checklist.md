# SmartDine Two-Stage Code Review & Refactor Checklist (`obra/superpowers`)

Run both review stages after each task before committing or reporting completion:

## Stage 1 — Spec Compliance Review
- [ ] Matches `docs/superpowers/specs/` (v1 Core & v2 Architecture/RBAC) and `../srs.docx` (`UC-01`..`UC-08`).
- [ ] Respects clean platform split: Web PR (7 pages) + Internal Portal (`/admin/*`) + Backend API/MCP in `smartdine-ai`, Customer Mobile App in `../smartdine-mobile`.
- [ ] Respects cancellation policy (`>= 60 min` reservation cancel, `<= 5 min` customer `PENDING` order self-cancel, blocked once `PREPARING`/`SERVED`/`COMPLETED`).
- [ ] No out-of-scope features added (no real online payment gateway, no courier delivery dispatch, no accounting/e-invoicing).

## Stage 2 — Code Quality, TDD & Security Review

### 1. TDD & Verification Proof
- [ ] Behavior has unit/integration tests in `tests/*.test.ts` covering both happy paths and negative/security cases.
- [ ] Every bug fix includes a failing regression test proving root cause before fix.
- [ ] `npm run harness` exits `0` with fresh output (`0` lint warnings/errors, `0` TS errors, all Vitest suites passing, `30/30` AI evals passing, Next.js production build clean).
- [ ] If `../smartdine-mobile` changed, `npm run typecheck` in `smartdine-mobile` exits `0`.

### 2. AI & Allergen Safety (`NFR-02`, `SEC-09`)
- [ ] SQL Hard-Filter excludes 100% of declared allergens before LLM invocation.
- [ ] Post-validation checks Zod schema and verifies every `item_id` exists in safe DB candidates.
- [ ] LLM API key is server-side only (encrypted/masked in Admin settings, never leaked in `/api/site-config`); timeout `<= 10s` with graceful fallback.
- [ ] `npm run eval:ai` reports `allergen_leak_rate === 0%`, `json_valid_rate >= 95%`, `grounding_rate === 100%`.

### 3. Security & 3-Role RBAC (`SEC-01`..`SEC-10`)
- [ ] Passwords hashed with `bcrypt` (`>= 10` rounds); auth uses signed HS256 JWT + `HttpOnly` cookie; 5 failed logins trigger 15-min lock.
- [ ] Strict backend RBAC across `GUEST`, `CUSTOMER`, `CHEF`, `STAFF`, `ADMIN`:
  - Revenue metrics stripped in `/api/admin/stats` for non-`ADMIN`.
  - `/api/admin/customers`, `/api/admin/staff`, `/api/admin/ai-logs`, `/api/admin/categories`, `/api/admin/upload`, `/api/admin/settings`, `/api/admin/promos` restricted to `ADMIN`.
  - `updateOrderStatus` enforces state machine & role boundaries (`CHEF` cannot `COMPLETED`; `STAFF` cannot `PREPARING`/`SERVED`; finalized orders immutable).
  - `StaffMember` set to `INACTIVE` automatically locks linked non-`ADMIN` login account.
- [ ] Guest reservation lookup/cancel/check-in requires BOTH `bookingCode` AND matching `customerPhone`.
- [ ] Order totals, loyalty tier discounts, and promo discounts computed strictly from DB prices with `OrderItem` snapshots.
- [ ] Phone numbers masked before persisting raw text to `ai_interaction_logs`.

### 4. UI/UX Consistency
- [ ] Admin portal uses clean light-mode vertical sidebar (`AdminShell.tsx`) with flat role-scoped navigation (10 items for `ADMIN`, 4 for `STAFF`, 2 for `CHEF` — zero hidden sub-tabs).
- [ ] Natural Vietnamese copy throughout; `tabular-nums` on VND prices; Lucide SVG icons; no broken image URLs.

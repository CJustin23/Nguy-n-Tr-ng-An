# SmartDine v2.1 — One-Tap Kitchen & Staff UX Implementation Plan

> **Date:** 2026-12-15  
> **Spec:** `docs/superpowers/specs/2026-12-15-one-tap-kitchen-staff-ux-design.md`

---

## Task 1 — TDD Pure Workflow Helper (`src/lib/ops-workflow.ts`)
- **Step 1 (Red):** Create `tests/ops-workflow.test.ts` testing:
  - `getDefaultHomeForRole` returns `"/admin"` for `ADMIN`, `CHEF`, `STAFF`.
  - `partitionOrdersForOps` separates `pending`, `preparing`, `served`, `serviceCalls`, and `history` with FIFO ordering (oldest first) for kitchen queues (`pending`, `preparing`) and newest-first for `history`.
  - `getDefaultStaffBucket` prioritizes `"SERVED"` when ready-to-pay bills exist and falls back to `"KITCHEN"` when none are waiting.
- **Step 2 (Red Verify):** Run `npx vitest run tests/ops-workflow.test.ts` and observe import/failure error.
- **Step 3 (Green):** Implement minimal `src/lib/ops-workflow.ts`.
- **Step 4 (Green Verify):** Run `npx vitest run tests/ops-workflow.test.ts` and verify all tests pass.

## Task 2 — One-Tap Login & Sidebar Navigation Priority
- **Files:** `src/app/admin/login/page.tsx`, `src/components/AdminShell.tsx`
- **Changes:**
  - Make role quick-pick buttons (`Quản lý`, `Đầu bếp`, `Phục vụ`) execute login directly in 1 tap via shared `submitLogin(email, password)` handler, redirecting all 3 internal roles directly to `getDefaultHomeForRole(role)` (`"/admin"`).
  - Reorder `CHEF_NAV` so `Màn hình Bếp` (`/admin`) is #1 and `Báo hết NL / Hỏng` (`/admin/kitchen-alerts`) is #2; unify `homeHref = "/admin"`.

## Task 3 — One-Tap Kitchen 2-Column KDS & Staff Checkout Dashboard (`/admin`)
- **File:** `src/app/admin/page.tsx`
- **Changes:**
  - Use `partitionOrdersForOps` and `getDefaultStaffBucket`.
  - Add collapsible inline **Tắt món hết (1 chạm)** quick stock switcher panel for `CHEF`/`STAFF`/`ADMIN` right inside `/admin`.
  - Render 2-column FIFO KDS (`Chờ nhận nấu` | `Đang nấu`) for `CHEF`, priority `Chờ thu tiền` / `Bếp đang làm` tabs + pinned service-call banner for `STAFF`, and full controls for `ADMIN`.
  - Replace 3-click cancel dropdown with 1-tap cancel reason chips.

## Task 4 — Streamlined 1-Tap Kitchen Alerts Station (`/admin/kitchen-alerts`)
- **File:** `src/app/admin/kitchen-alerts/page.tsx`
- **Changes:**
  - Place searchable 1-tap dish stock toggle grid prominently at the top/left.
  - Simplify incident submission form to 2 steps with optional collapsible detail fields (`số lượng`, `đơn vị`, `ghi chú`).

## Task 5 — Two-Stage Review, Full Harness & Commit
- Run `npm run harness` (`lint`, `typecheck`, `vitest`, `eval:ai`, `next build`) — verify exit `0`.
- Commit cleanly on `main` and restart local Next.js server (`http://localhost:3000`) for live user walkthrough.

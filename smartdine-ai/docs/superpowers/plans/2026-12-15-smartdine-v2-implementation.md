# SmartDine v2 — Superpowers Implementation Plan & Traceability Log

> **Date:** 2026-12-15  
> **Design Spec:** `docs/superpowers/specs/2026-12-15-smartdine-v2-architecture-and-rbac-design.md`  
> **Status:** Implemented & Verified via `npm run harness`

---

## Task 1 — 2-App Platform Split (Web PR + React Native Expo Mobile)
- **Scope:** Remove redundant web-app simulator pages (`/app`, `/cart`, `/reserve`, `/ai`, `/profile`) and keep 7 dedicated restaurant PR pages (`/`, `/gioi-thieu`, `/thuc-don`, `/hinh-anh`, `/tin-tuc`, `/dat-mon`, `/lien-he`) in `smartdine-ai` plus native Expo client in `../smartdine-mobile`.
- **Key Files:**
  - `src/app/api/mobile-link/route.ts`, `src/lib/mobile-link-client.ts`, `src/components/AppOrderQrModal.tsx`
  - `src/components/WebPrShell.tsx`, `src/app/(page|gioi-thieu|thuc-don|hinh-anh|tin-tuc|dat-mon|lien-he)/page.tsx`
  - `../smartdine-mobile/App.tsx`, `../smartdine-mobile/src/lib/api.ts`
- **Verification:** `next build` cleanly generates 7 public Web PR routes; `smartdine-mobile` `npm run typecheck` exits `0`.

## Task 2 — Loyalty Tier Engine, Promo Stacking & Cancellation Policies
- **Scope:**
  - Lifetime tier calculation (`Bạc`, `Vàng -5% ×1.2`, `Kim Cương -10% ×1.5`) counting only `SERVED`/`COMPLETED` orders.
  - Promo code validation + atomic usage increment (`src/lib/services/promo.service.ts`).
  - Reservation cancel (`>= 60 min`, auto-cancels linked `PENDING` orders, blocks if `PREPARING`/`SERVED`/`COMPLETED`) & Customer order self-cancel (`PATCH /api/orders/[code]/cancel`, `<= 5 min` while `PENDING`).
- **Key Files:**
  - `src/lib/loyalty.ts`, `src/lib/services/promo.service.ts`, `src/lib/services/order.service.ts`, `src/lib/services/reservation.service.ts`
  - `src/app/api/orders/[code]/cancel/route.ts`, `src/app/api/promos/route.ts`
- **Tests:** `tests/order.service.test.ts`, `tests/reservation.service.test.ts`, `tests/admin-cms.test.ts`.

## Task 3 — Super-Admin CMS, Kitchen Alerts & Minimal Vertical Sidebar
- **Scope:**
  - Full CMS controls for banners, profile, branches, gallery, news, menu/categories, promos, customer points/locks, staff roster, and masked Gemini API key.
  - Kitchen Incident Station (`/admin/kitchen-alerts`) with auto-hide/restore dishes and `[Họ tên · HH:MM]` resolution audit stamp.
  - Clean light-mode vertical sidebar (`AdminShell.tsx`) surfacing all 10 top-level Admin pages directly with zero hidden nested tabs.
- **Key Files:**
  - `prisma/schema.prisma` (14 models), `src/lib/services/site-config.service.ts`, `src/lib/services/kitchen-report.service.ts`
  - `src/components/AdminShell.tsx`, `src/app/admin/(cms|customers|discounts|kitchen-alerts|menu|reservations|settings|staff|tables)/page.tsx`
- **Tests:** `tests/admin-cms.test.ts`.

## Task 4 — Strict 3-Role Internal RBAC (`ADMIN` / `CHEF` / `STAFF`) & Auto-Lock
- **Scope:**
  - Split `CHEF` (`bep@smartdine.vn`) and `STAFF` (`phucvu@smartdine.vn`) from `ADMIN` (`an.nguyen@smartdine.vn`) in `src/lib/auth.ts` and `prisma/seed.ts`.
  - Enforce Order State Machine & role boundaries in `updateOrderStatus` (`src/lib/services/order.service.ts` + `src/app/api/admin/orders/[id]/status/route.ts`).
  - Strip revenue metrics in `src/app/api/admin/stats/route.ts` for non-`ADMIN` and restrict owner-only endpoints (`customers`, `staff`, `ai-logs`, `categories`, `upload`) to `["ADMIN"]`.
  - Auto-link `StaffMember.email` to `User` and auto-lock/unlock login on `INACTIVE`/`ACTIVE` in `src/lib/services/staff.service.ts`.
  - Role-tailored UI in `AdminShell.tsx`, `src/app/admin/login/page.tsx`, `src/app/admin/page.tsx`, and `src/components/admin/StaffPanel.tsx`.
- **Tests:** `tests/auth-admin.test.ts`.

## Task 5 — Verification Gate & Superpowers Git Hygiene
- **Commands:**
  1. `cd smartdine-ai && npm run harness` (`lint` + `typecheck` + `test` + `eval:ai` + `build`)
  2. `cd smartdine-ai && npm run db:seed`
  3. `cd smartdine-mobile && npm run typecheck`
  4. Stage and commit cleanly inside `smartdine-ai` with clear Conventional Commits messages.

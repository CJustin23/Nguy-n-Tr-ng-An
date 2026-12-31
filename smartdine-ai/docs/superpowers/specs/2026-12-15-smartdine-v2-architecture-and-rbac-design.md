# SmartDine v2 — Architecture Split, Loyalty/CMS, Cancellation Policy & 3-Role RBAC Design

> **Date:** 2026-12-15  
> **Owner:** Nguyễn Trường An  
> **Supersedes / Extends:** `docs/superpowers/specs/2026-12-10-smartdine-design.md`  
> **Methodology:** `obra/superpowers` (Brainstorming → Spec → Plan → TDD → Two-Stage Review → Verification Harness)

---

## 1. Context & Problem Statement
After delivering v1 (`UC-01`..`UC-08`, AI 2-layer safety, MCP server), real restaurant operations revealed five major gaps that needed clean architectural design:
1. **Channel separation:** Mixing PR marketing pages with an in-browser mobile simulator caused confusion. Guests expect a dedicated multi-page restaurant website for discovery and a native mobile app (`React Native / Expo`) for ordering, table selection, and AI copilot.
2. **Owner self-service (Super-Admin CMS):** Restaurant owners must edit banners, photos, news, menu items, categories, promo codes, loyalty tiers, staff profiles, and Gemini API keys directly inside `/admin` without developer intervention.
3. **Loyalty anti-abuse & promo stacking:** Points and lifetime tier upgrades must count only `SERVED`/`COMPLETED` orders (blocking fake `PENDING` order farming) while stacking member tier discounts with validated promo codes atomically in DB transactions.
4. **Clear cancellation rules:** Guests and staff need unambiguous cancellation windows for both table reservations and food orders without stranding tables or wasting already-cooked food.
5. **Internal RBAC & kitchen accountability:** A single `STAFF` role previously gave chefs and servers identical access—including viewing revenue, editing tables/reservations, checking out bills, and accessing customer/staff lists—and firing an employee did not lock their login.

---

## 2. Goals & Anti-Goals

### Goals
- **2-App Architecture:**
  - `smartdine-ai/` (Next.js 15): 7-page Restaurant PR Website (`/`, `/gioi-thieu`, `/thuc-don`, `/hinh-anh`, `/tin-tuc`, `/dat-mon`, `/lien-he`) + Light Minimal Admin/Ops Portal (`/admin/*`, flat vertical sidebar with zero hidden nested tabs) + Backend REST API (14 Prisma models) + AI Copilot + MCP Server.
  - `../smartdine-mobile/` (React Native + Expo): Full customer ordering, table booking, cancellation, loyalty profile, and AI Copilot app connected via dynamic LAN QR (`GET /api/mobile-link` → `exp://<LAN_IP>:8081`).
- **Super-Admin CMS & Kitchen Alerts:** Persist site settings (`SiteSetting`), promo codes (`PromoCode`), staff profiles (`StaffMember`), and kitchen incident reports (`KitchenReport`) with auto-hide/restore dish availability and resolved-by audit stamps (`[Họ tên · HH:MM]`).
- **Cancellation Policy:**
  - Table reservations: cancellable only `>= 60 minutes` before scheduled time with matching `bookingCode` + `customerPhone`; automatically cancels linked `PENDING` orders and frees the table if unused; blocked once any linked order reaches `PREPARING`, `SERVED`, or `COMPLETED`.
  - Customer orders (`PATCH /api/orders/[code]/cancel`): self-cancellable only while `PENDING` and within `5 minutes` of creation; blocked once `PREPARING`, `SERVED`, `COMPLETED`, or `CANCELLED`.
- **Strict 3-Role Internal RBAC (`ADMIN` / `CHEF` / `STAFF`) & Order State Machine:**
  - Separate `CHEF` (`bep@smartdine.vn`), `STAFF` (`phucvu@smartdine.vn`), and `ADMIN` (`an.nguyen@smartdine.vn`).
  - Enforce permissions in BOTH backend APIs and UI.
  - Auto-link `StaffMember.email` to internal `User` and auto-lock (`lockedUntil = 2099-01-01`, `403` on login) whenever a non-`ADMIN` staff record is marked `INACTIVE` (auto-unlocking on `ACTIVE`).

### Anti-Goals (Failure Conditions)
- Leaking `totalRevenue`, `confirmedRevenue`, or `pendingRevenue` in `/api/admin/stats` JSON or UI to `CHEF` or `STAFF`.
- Allowing `CHEF` to call `COMPLETED` checkout (`403`) or access reservations/tables/customers/staff/CMS (`403`).
- Allowing `STAFF` to change cooking states `PREPARING`/`SERVED` (`403`), cancel mid-cook orders, or access customers/staff/CMS/AI logs (`403`).
- Allowing anyone (including `ADMIN`) to mutate finalized (`COMPLETED` / `CANCELLED`) orders.
- Leaking raw `GEMINI_API_KEY` through `/api/site-config` or Admin settings responses.

---

## 3. Role Permission Matrix (3-Role RBAC)

| Capability / Resource | `ADMIN` (Quản lý) | `CHEF` (Đầu bếp) | `STAFF` (Phục vụ / Lễ tân) |
|---|---|---|---|
| Default Login Redirect | `/admin` | `/admin/kitchen-alerts` | `/admin` |
| Sidebar Navigation Items | 10 flat items | 2 items (`Báo hết NL / Hỏng`, `Màn hình Bếp`) | 4 items (`Đơn phục vụ & Thu tiền`, `Lịch đặt bàn`, `Sơ đồ bàn & QR`, `Báo sự cố / Hết món`) |
| Order `PENDING → PREPARING → SERVED` | Allowed | Allowed (no skipping `PENDING → SERVED`) | **Blocked (`403`)** |
| Order `SERVED → COMPLETED` (Checkout) | Allowed | **Blocked (`403`)** | Allowed (only from `SERVED`) |
| Order Cancel (`→ CANCELLED`) | `PENDING` / `PREPARING` | `PENDING` / `PREPARING` | `PENDING` only (before cooking) |
| Finalized Order (`COMPLETED`/`CANCELLED`) | Immutable | Immutable | Immutable |
| Revenue KPIs (`/api/admin/stats`) | Full payload | **Stripped from JSON + hidden in UI** | **Stripped from JSON + hidden in UI** |
| Kitchen Alerts & Dish Stock Toggle | Full (`GET/POST/PATCH`) | Full (`GET/POST/PATCH`) | Full (`GET/POST/PATCH`) |
| Reservations & Tables (`/admin/reservations`, `/admin/tables`) | Full | **Blocked (`403`)** | Full |
| Customers, Staff, Menu CRUD, Categories, Promos, CMS, Settings, Upload, AI Logs | Full | **Blocked (`403`)** | **Blocked (`403`)** |

---

## 4. Data Model Additions (14 Prisma Models Total)
On top of the 10 core v1 tables (`User`, `Category`, `MenuItem`, `Allergen`, `MenuItemAllergen`, `DiningTable`, `Reservation`, `Order`, `OrderItem`, `AiInteractionLog`), v2 adds 4 normalized models in `prisma/schema.prisma`:
1. `SiteSetting` (`key`, `value`, `updatedAt`) — CMS banners, brand profile, branches, gallery, news, loyalty config, and encrypted/masked runtime AI config.
2. `StaffMember` (`id`, `fullName`, `roleTitle`, `department`, `email`, `shift`, `status`, `showOnWeb`, `userId? @unique`) — Public chef showcase + HR status synced to `User.lockedUntil`.
3. `PromoCode` (`id`, `code @unique`, `discountType`, `discountValue`, `minOrderAmount`, `maxDiscountAmount`, `usageCount`, `usageLimit`, `isActive`, `expiresAt`).
4. `KitchenReport` (`id`, `reportType`, `title`, `ingredientName`, `affectedMenuIds`, `quantityDamaged`, `note`, `reportedById`, `reportedByName`, `status`, `resolutionNote`).

---

## 5. Verification Strategy (`Verification Before Completion`)
All v2 invariants are enforced by automated tests and quality gates:
- `tests/auth-admin.test.ts`: 3-role JWT/RBAC, order state machine (all legal & illegal transitions for `CHEF`/`STAFF`/`ADMIN`), immutability of finalized orders, and `StaffMember INACTIVE → 403` auto-lock / `ACTIVE` unlock.
- `tests/order.service.test.ts`: Lifetime loyalty tiers (`Bạc`/`Vàng`/`Kim Cương`), `PENDING` exploit prevention, table release safety, and 5-minute customer self-cancel policy.
- `tests/reservation.service.test.ts`: 120-min conflict lock (`409`), 60-min cancel rule, linked order cascade, and self check-in.
- `tests/admin-cms.test.ts`: API key masking, CMS public sync, image upload traversal guard, promo + member stacking, kitchen alerts auto-disable/restore, and customer bonus points/lock.
- `npm run harness`: `eslint --max-warnings=0 && tsc --noEmit && vitest run && eval:ai && next build`.
- `../smartdine-mobile`: `npm run typecheck`.

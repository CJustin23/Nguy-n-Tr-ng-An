# SmartDine v2.1 — One-Tap Kitchen (Chef) & Front-of-House (Staff) UX Redesign

> **Date:** 2026-12-15  
> **Owner:** Nguyễn Trường An  
> **Trigger:** Live user testing feedback — Chef & Staff workflows required too many clicks, page switches, and form fields ("thao tác lòng vòng").  
> **Methodology:** `obra/superpowers` (Spec First → Plan → TDD Red/Green/Refactor → Two-Stage Review → Verification Before Completion).

---

## 1. Problems Observed in Live Use
1. **Login requires 2 clicks + manual logout cycle:** Role quick-pick buttons on `/admin/login` only pre-filled inputs instead of logging in immediately.
2. **Chef lands on incident form instead of active orders:** Logging in as `CHEF` redirected to `/admin/kitchen-alerts` instead of the Kitchen Display (`/admin`), and turning off a single out-of-stock dish while cooking required leaving `/admin` and scrolling to the bottom of `/admin/kitchen-alerts`.
3. **Mixed order grid slows down both Chef and Staff:** `PENDING`, `PREPARING`, and `SERVED` orders were mixed in one flat grid, forcing Chefs to scan for new tickets and Servers to hunt for ready-to-checkout (`SERVED`) bills.
4. **3-click order cancellation:** Clicking `Hủy` revealed a `<select>` dropdown plus a separate `Xác nhận hủy` button.
5. **Heavy kitchen incident form:** Reporting an out-of-stock ingredient forced scanning 6+ fields (`reportType`, `ingredientName`, `quantity`, `unit`, `note`, `dishSearch`, dish chips, checkbox) before submitting.

---

## 2. Target One-Tap Design (Preserving 100% of 3-Role RBAC)
All backend RBAC boundaries (`ADMIN` / `CHEF` / `STAFF`), revenue hiding, order state machine rules, and auto-lock rules remain **unchanged and strictly enforced**.

### A. One-Tap Login (`/admin/login`)
- Clicking **Quản lý**, **Đầu bếp**, or **Phục vụ** submits `/api/auth/login` immediately in 1 tap (while preserving the standard email/password form above for custom accounts).
- All 3 roles redirect straight to `/admin` (their primary live work screen).

### B. Pure Workflow Helper (`src/lib/ops-workflow.ts` — TDD Tested)
- `getDefaultHomeForRole(role)`: returns `"/admin"` for `ADMIN`, `CHEF`, and `STAFF`.
- `partitionOrdersForOps(orders)`: splits orders deterministically into:
  - `pending` (`PENDING`, oldest first so Chef cooks FIFO!)
  - `preparing` (`PREPARING`, oldest first)
  - `served` (`SERVED`, newest/ready first for Staff checkout)
  - `serviceCalls` (active orders whose `note` includes `"Phục vụ bàn"`)
  - `history` (`COMPLETED` / `CANCELLED`, newest first)
- `getDefaultStaffBucket(partition)`: returns `"SERVED"` when there are orders waiting for checkout, otherwise `"KITCHEN"` (`PENDING` + `PREPARING`) so Staff immediately sees actionable work without extra clicks.

### C. Chef Screen (`/admin` when `role === "CHEF"`)
- **2-Column KDS Layout** (FIFO order — oldest ticket on top!):
  - Column 1: **Chờ nhận nấu** (`PENDING`) — large 1-tap **`Nhận nấu`** button.
  - Column 2: **Đang nấu** (`PREPARING`) — large 1-tap **`Đã ra món`** button.
- **Inline 1-Tap Quick Stock Drawer** right in the header (`Bật/Tắt món hết`) so Chef toggles dish availability without leaving the Kitchen Display.
- **1-Tap Cancel Chips:** clicking `Hủy` shows 3 direct reason buttons (`Tạm hết nguyên liệu`, `Khách yêu cầu hủy`, `Đặt nhầm món`) — 1 tap executes cancellation immediately.
- Secondary tab (`Đã ra món / Lịch sử`) keeps completed/handed-off tickets out of the way.

### D. Staff Screen (`/admin` when `role === "STAFF"`)
- **Pinned Service-Call Alert Banner** at top whenever any table requests service (`Phục vụ bàn`).
- **Priority Bucket Tabs:** **`Chờ thu tiền (N)`** (selected automatically if `N > 0`) | **`Bếp đang làm (M)`** | **`Đã xong`**.
- **Large 1-Tap Checkout CTA** on `SERVED` cards: **`Thu tiền · XXX.XXXđ`** (transitions `SERVED → COMPLETED` and releases table).
- **1-Tap Quick Shortcuts** in header for `Check-in đặt bàn` (`/admin/reservations`) and `Sơ đồ bàn & QR` (`/admin/tables`).

### E. Streamlined Kitchen Alerts (`/admin/kitchen-alerts`)
- **1-Tap Dish Stock Grid** moved to the top/primary panel with instant search filter (tap any dish to flip `Còn món` ↔ `Hết hàng` immediately).
- **2-Step Quick Incident Form:** (1) pick incident type + short title/affected dishes, (2) click **`Gửi báo bếp ngay`**. Optional quantity/unit/detailed note fields are collapsed behind a `+ Thêm số lượng / ghi chú` toggle.

---

## 3. Verification Criteria
1. New TDD suite `tests/ops-workflow.test.ts` written BEFORE `src/lib/ops-workflow.ts` (`Red → Green`).
2. Existing 47 tests + new workflow tests all pass (`vitest run`).
3. Full `npm run harness` exits `0` (`eslint --max-warnings=0`, `tsc --noEmit`, `vitest`, `eval:ai`, `next build`).

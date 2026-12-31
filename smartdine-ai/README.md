# SmartDine — Hệ thống Đặt món và Đặt bàn tích hợp AI (Đề tài #13)

> **Sinh viên thực hiện:** Nguyễn Trường An  
> **Lĩnh vực:** Nhà hàng, F&B · **Kỹ thuật AI:** `LLM + Structured JSON`  
> **Quy trình phát triển:** `obra/superpowers` (Spec-Driven Development → Bite-Sized Planning → Strict TDD → Two-Stage Review → Verification Harness) + 9 bước Agentic Engineering + MCP.

---

## 1. Kiến trúc 2 ứng dụng thực tế

1. **`smartdine-ai/` (Next.js 15 + Prisma + SQLite/PostgreSQL + MCP Server):**
   - **Website PR Nhà hàng (7 trang riêng biệt):** `/`, `/gioi-thieu`, `/thuc-don`, `/hinh-anh`, `/tin-tuc`, `/dat-mon` (mã QR mở App), `/lien-he`
   - **Cổng Vận hành & Quản trị 3 vai trò (`/admin/*`):**
     - `ADMIN` (Quản lý): đủ 10 mục thanh điều hướng dọc (Đơn hàng & Bếp, Báo hết NL / Hỏng, Lịch đặt bàn, Sơ đồ bàn & QR, Thực đơn, Mã giảm giá, Nội dung Website CMS, Khách hàng App, Đầu bếp & Nhân viên, Cài đặt AI/Hệ thống)
     - `CHEF` (Đầu bếp): 2 mục (Trạm Báo hết NL / Hỏng + Màn hình Bếp — ẩn doanh thu/giá tiền, chỉ thao tác `Nhận nấu` / `Đã ra món` / tắt-mở món)
     - `STAFF` (Nhân viên phục vụ / Lễ tân / Thu ngân): 4 mục (Đơn phục vụ & Thu tiền, Lịch đặt bàn, Sơ đồ bàn & QR, Báo sự cố — ẩn doanh thu tổng, chỉ `Chốt thanh toán` khi Bếp đã ra món)
   - **Backend REST API + AI Copilot + MCP Server:** 14 bảng Prisma, lọc cứng dị ứng 2 lớp (`0%` rò rỉ), chính sách hủy bàn (`>= 60 phút`) & hủy đơn (`<= 5 phút` khi `PENDING`), động cơ tích điểm thành viên (`Bạc → Vàng -5% ×1.2 → Kim Cương -10% ×1.5`) + mã giảm giá.
2. **`../smartdine-mobile/` (React Native + Expo Go):**
   - Ứng dụng di động dành cho khách hàng (Thực đơn, Giỏ hàng, Chọn bàn sau khi đặt món, Đặt bàn & Hủy bàn/đơn, Trợ lý AI Copilot, Tài khoản & Hạng thành viên), kết nối trực tiếp tới Backend LAN API qua mã QR động trên Website & từng bàn ăn.

---

## 2. Ánh xạ quy trình Superpowers & 9 bước vào mã nguồn

| # | Quy trình | Thành phần trong Repository |
|---|---|---|
| 1 | **Agent & Superpowers Constitution** | `AGENTS.md`, `.agents/rules/review-checklist.md` |
| 2 | **Context** | `../srs.docx`, `design-system/smartdine/MASTER.md`, `prisma/schema.prisma` (14 bảng) |
| 3 | **Spec-Driven Development** | `docs/superpowers/specs/2026-12-10-smartdine-design.md`, `docs/superpowers/specs/2026-12-15-smartdine-v2-architecture-and-rbac-design.md` |
| 4 | **Bite-Sized Plans** | `docs/superpowers/plans/2026-12-10-smartdine-implementation.md`, `docs/superpowers/plans/2026-12-15-smartdine-v2-implementation.md` |
| 5 | **TDD (`Red → Green → Refactor`)** | `tests/*.test.ts` (10 bộ test, 47 test cases: Menu, Đặt bàn `409` & hủy 60 phút, Đơn hàng & Loyalty & hủy 5 phút, RBAC 3 vai trò & State Machine & tự khóa tài khoản, CMS/Promo/Báo bếp, AI 2 lớp, MCP) |
| 6 | **Two-Stage Review & Refactor** | `.agents/rules/review-checklist.md` + lịch sử Git commit rõ ràng theo tính năng |
| 7 | **Harness & AI Eval Loop** | `npm run harness` (`lint` + `typecheck` + `vitest` + `eval:ai` 30 kịch bản tiếng Việt + `next build`) |
| 8 | **CI & Deployment** | `.github/workflows/ci.yml` + cấu hình triển khai Vercel / Render / Supabase |
| 9 | **MCP (Model Context Protocol)** | `mcp-server/index.ts`, `mcp-server/tools.ts`, `.mcp.json` (4 tool chuẩn MCP) |

---

## 3. Chạy dự án cục bộ

```bash
# 1. Cài đặt và khởi tạo CSDL 14 bảng (30 món Việt, 8 nhóm dị ứng, 12 bàn, 3 vai trò nội bộ)
cd smartdine-ai
npm install
npm run db:setup

# 2. Chạy Web PR + Cổng Quản trị + API (http://localhost:3000)
npm run dev

# 3. (Tùy chọn) Chạy App di động React Native Expo Go ở terminal thứ 2
cd ../smartdine-mobile
npm install
npx expo start --lan --port 8081
```

### Tài khoản demo sẵn có sau khi seed
- **Quản lý (`ADMIN`):** `an.nguyen@smartdine.vn` / `Admin1234!` (vào `/admin/login`)
- **Đầu bếp (`CHEF`):** `bep@smartdine.vn` / `Staff1234!`
- **Nhân viên phục vụ (`STAFF`):** `phucvu@smartdine.vn` / `Staff1234!`
- **Khách hàng App (`CUSTOMER`):** `truongan@gmail.com` / `Khach1234!` (Hồ sơ mặc định: **Nguyễn Trường An**)

### Bật Google Gemini API thật (tùy chọn)
Cấu hình `GEMINI_API_KEY` trong `.env` hoặc nhập trực tiếp tại **Quản trị → Cài đặt** (`/admin/settings`, được mã hóa/ẩn key an toàn). Khi không có key hoặc API lỗi/timeout, hệ thống tự chuyển mượt sang `DeterministicVietnameseAiProvider` theo `NFR-04`.

---

## 4. Chạy bộ kiểm chứng Harness & MCP Server

```bash
# Chạy toàn bộ test TDD (Vitest)
npm test

# Chạy AI Eval Harness trên 30 kịch bản tiếng Việt (KPI: 0% rò rỉ dị ứng, >=95% JSON hợp lệ)
npm run eval:ai

# Chạy cổng kiểm chứng tổng trước khi hoàn thành (Verification Before Completion)
npm run harness

# Chạy SmartDine MCP Server (stdio, khai báo sẵn trong .mcp.json)
npm run mcp
```

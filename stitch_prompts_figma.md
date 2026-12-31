# Bộ Prompt Google Stitch → Figma cho SmartDine (Đề tài #13)

> **Tác giả:** Nguyễn Trường An  
> **Chuẩn thiết kế:** Tổng hợp từ `ui-ux-pro-max-skill` (`design-system/smartdine/MASTER.md`) + `obra/superpowers` (Spec → Verification)  
> **Đồng bộ:** `srs.docx` (`UC-01`–`UC-08`) & `Template_quản_lý_dự_án_cá_nhân.xlsx` (`T03` — Wireframe & Mockup Figma)

---

## Cách dùng nhanh trong Google Stitch (`stitch.withgoogle.com`)

1. **Bước 1 — Tạo màn đầu tiên (Mobile Mode):** Mở Google Stitch → chọn chế độ **App / Mobile** → dán **Prompt 1 (Master Prompt)** bên dưới để tạo màn hình Thực đơn chuẩn Design System SmartDine.
2. **Bước 2 — Gen tiếp 3 màn Mobile còn lại trong CÙNG project Stitch:** Dán lần lượt **Prompt 2, Prompt 3, Prompt 4** vào ô follow-up của cùng project để Stitch tự giữ nguyên bảng màu, font chữ và component style.
3. **Bước 3 — Gen màn Quản trị (Web Mode):** Chọn chế độ **Web / Desktop** → dán **Prompt 5** để gen màn hình Staff / Kitchen / Admin Dashboard.
4. **Bước 4 — Xuất sang Figma:** Trên từng màn hình đã ưng ý, bấm **Copy to Figma** (hoặc Export) và dán (`Ctrl + V`) vào file Figma của bạn rồi cập nhật link Figma vào sheet `Tài nguyên` trong `Template_quản_lý_dự_án_cá_nhân.xlsx`.

---

## PROMPT 1 (MASTER PROMPT) — Màn hình Thực đơn thông minh & Bộ lọc dị ứng (`UC-01 / F01`)
*(Chọn chế độ **Mobile App** trong Stitch và dán nguyên khối này)*

```text
Design a modern, high-craft Vietnamese restaurant ordering and table reservation mobile web app called "SmartDine" (Đề tài #13: Hệ thống Đặt món và Đặt bàn tích hợp AI). All visible UI text MUST be in natural Vietnamese.

DESIGN SYSTEM (strictly follow):
- Aesthetic: Warm Editorial Hospitality + Clean Modern Food Ordering + AI-Native Conversational UI. Bright, appetizing, spacious, zero dark-mode clutter, zero neon, zero heavy glassmorphism.
- Color Palette:
  * Background Canvas: Warm Cream #FFFBF7
  * Card Surface: Pure White #FFFFFF with subtle border #E7E5E4 and soft shadow
  * Primary CTA: Appetizing Terracotta #EA580C (white text #FFFFFF)
  * Secondary Ink / Primary Text: Warm Espresso #1C1917; Muted Text: #57534E
  * AI Accent (used ONLY for AI buttons/badges): Intelligent Violet #6D28D9 with soft tint #F5F3FF
  * Allergen Safety Red: #DC2626 with soft tint #FEF2F2 and border #FECACA
  * Safe / Verified Green: #15803D with soft tint #F0FDF4
- Typography: "Fraunces" bold serif for brand wordmark and section headings; "Be Vietnam Pro" clean geometric sans-serif for all body text, chips, and tabular VND prices.
- Icons: Clean minimal outline vector icons (Lucide style, 1.75px stroke). Never use raw emojis as icons.
- Layout & Accessibility: Mobile-first 390px frame, 16px horizontal padding, 16px card corner radius, pill-shaped chips, minimum 44x44px touch targets, WCAG AA contrast.

SCREEN 1 — SMART MENU & ALLERGEN HARD-FILTER (UC-01):
1. Top App Bar: "SmartDine" serif wordmark on left, active dining context pill "Bàn T05 · 09:00–22:00", and user profile avatar icon on right.
2. AI Assistant Quick-Entry Banner (soft violet #F5F3FF card with #6D28D9 accent border): sparkle icon, title "Trợ lý AI gợi ý & gọi món", subtitle "Gợi ý theo khẩu vị, loại trừ 100% dị ứng hoặc nói để đặt món", CTA pill button "Hỏi AI ngay".
3. Search Bar: Rounded input with search icon and placeholder "Tìm món ăn, nguyên liệu..." + filter icon button.
4. Allergen Safety Hard-Filter Rail (highlighted safety bar): green shield badge "Đã lọc cứng 100% dị ứng", horizontal scrollable pill chips with active states: "Tránh Đậu phộng (active red)", "Tránh Hải sản (active red)", "Không cay", "Món chay", "Dưới 100k".
5. Category Tabs (horizontal scroll): "Tất cả" (active terracotta underline), "Khai vị", "Món chính", "Đồ uống", "Tráng miệng".
6. Menu Dish Cards (clean 1-column horizontal cards or 2-column grid with appetizing Vietnamese food photography):
   - Card 1: "Phở bò tái nạm" — 65.000đ, taste tag "Thanh đạm · Không cay", green badge "An toàn dị ứng", "+" terracotta add button.
   - Card 2: "Bún chả Hà Nội" — 60.000đ, taste tag "Đậm đà", green badge "An toàn dị ứng", quantity stepper "- 2 +" active state.
   - Card 3: "Salad ức gà áp chảo" — 85.000đ, taste tag "Ít dầu mỡ", "+" add button.
   - Card 4 (Out of stock state): "Gỏi cuốn tôm thịt" — 45.000đ, dimmed image with pill overlay "Tạm hết", red allergen pills "Hải sản", "Đậu phộng", disabled button.
7. Floating Sticky Cart Bar above bottom navigation: warm espresso #1C1917 pill bar showing "2 món · 120.000đ" on left and "Xem giỏ hàng →" in terracotta on right.
8. Bottom Navigation Bar (4 tabs, clean outline icons): "Thực đơn" (active), "Đặt bàn", "Trợ lý AI" (violet highlight), "Giỏ hàng".
```

---

## PROMPT 2 — Màn hình Đặt bàn trực tuyến & Sơ đồ bàn trống (`UC-02 & UC-03 / F02`)
*(Dán nối tiếp vào cùng project Mobile trong Stitch)*

```text
Using the exact same SmartDine design system (#FFFBF7 warm cream, #EA580C terracotta primary, #1C1917 ink, #15803D available green, #DC2626 conflict red, Fraunces + Be Vietnam Pro, Lucide icons, all Vietnamese UI text), design Screen 2: Online Table Reservation & Live Table Availability (UC-02 & UC-03).

LAYOUT SECTIONS:
1. Top Header: Title "Đặt bàn trực tuyến" on left, secondary outline button "Tra cứu / Hủy mã" on right.
2. Booking Filter Card (white card, 16px radius):
   - Date selector chips: "Hôm nay 19/12", "CN 20/12 (active terracotta)", "T2 21/12".
   - Guest count stepper: "Số lượng khách: 4 người" (- / + buttons).
   - Area segmented tabs: "Trong nhà (active)", "Ngoài trời", "Phòng riêng VIP".
   - Time slot chips (30-min intervals, 120-min hold rule note "Giữ bàn 120 phút · Chống trùng lịch"): "18:00", "18:30", "19:00 (active)", "19:30 (disabled - Đã kín)", "20:00".
3. Interactive Floor Table Map Card: Visual clean 2D grid of restaurant tables with legend ("Trống" green, "Đã đặt" gray, "Đang chọn" terracotta):
   - T01 (2 ghế - Đã đặt), T02 (4 ghế - Trống), T05 (4 ghế - Đang chọn, terracotta highlight with checkmark), T06 (6 ghế - Trống), VIP1 (8 ghế - Trống).
4. Customer Info Form:
   - Input "Họ và tên" (pre-filled "Nguyễn Trường An")
   - Input "Số điện thoại" (placeholder "09xx xxx xxx", 10-digit validation hint)
   - Input "Ghi chú đặc biệt" (placeholder "Ghế trẻ em, sinh nhật, dị ứng của nhóm...")
5. Bottom Sticky Primary CTA Button: full-width terracotta button "Xác nhận đặt bàn T05 · 19:00" + subtle secondary card preview showing confirmation code format "RES-20261220-8F2A" and option "Đặt món trước cho bàn này".
6. Keep the same 4-tab Bottom Navigation Bar with "Đặt bàn" active.
```

---

## PROMPT 3 — Màn hình Trợ lý AI Gợi ý món & Gọi món tự nhiên (`UC-06 & UC-07 / F05, F06`)
*(Dán nối tiếp vào cùng project Mobile trong Stitch)*

```text
Using the exact same SmartDine design system (#FFFBF7 warm cream, #6D28D9 violet AI accent with #F5F3FF soft surface, #EA580C terracotta confirm CTA, #DC2626 allergen red, #15803D safety green, Fraunces + Be Vietnam Pro, Lucide icons, all Vietnamese UI text), design Screen 3: AI Dining Assistant — Meal Recommender & Natural Language Ordering (UC-06 & UC-07).

LAYOUT SECTIONS:
1. Top Header: Title "Trợ lý AI SmartDine" with violet sparkle icon, segmented mode switch below: "Gợi ý theo khẩu vị" | "Gọi món tự nhiên (active)".
2. Persistent Safety Shield Banner (green #F0FDF4 bar): shield-check icon + "An toàn dị ứng 2 lớp: Đang loại trừ 100% Đậu phộng, Hải sản (từ hồ sơ)".
3. Conversational Thread (clean, minimal chrome):
   - User Bubble (right-aligned warm espresso #1C1917): "Cho anh 2 bún chả không rau thơm, 1 trà đào ít ngọt, à đổi nước suối thành coca nhé"
   - AI Response Card (left-aligned white card with soft violet border #DDD6FE):
     * Assistant text: "Mình đã phân tích đơn của bạn. Vui lòng kiểm tra trước khi áp dụng vào giỏ hàng:"
     * Human-in-the-Loop Confirmation Table / List (structured actions):
       - Green badge "+ THÊM": "2 × Bún chả Hà Nội" — 120.000đ, muted note pill "Ghi chú: Không rau thơm"
       - Green badge "+ THÊM": "1 × Trà đào cam sả" — 35.000đ, muted note pill "Ghi chú: Ít ngọt"
       - Red badge "− BỚT": "1 × Nước suối đóng chai" (strikethrough)
       - Green badge "+ THÊM": "1 × Coca-Cola lon" — 20.000đ
     * Summary footer inside card: "Tổng cộng tính từ thực đơn: 175.000đ" + 2 explicit buttons: Terracotta "Áp dụng vào giỏ hàng" and Outline "Chỉnh sửa".
   - Compact Allergy Warning Mini-Card Example below (soft red #FEF2F2 border): alert icon + "Cảnh báo dị ứng: Gỏi cuốn chứa Đậu phộng & Hải sản — Đã không tự động thêm."
4. Quick Prompt Chips above composer (horizontal scroll): "2 người dưới 300k, không cay", "Gợi ý món chay thanh đạm", "Thêm 1 phở bò ít hành".
5. Bottom Chat Input Bar: Rounded input "Nhập hoặc nhấn micro để gọi món..." + prominent violet Microphone button (Web Speech API voice input) + Send button.
6. Keep the same 4-tab Bottom Navigation Bar with "Trợ lý AI" active.
```

---

## PROMPT 4 — Màn hình Giỏ hàng, Theo dõi đơn & Hồ sơ dị ứng (`UC-04 & UC-08 / F03, F07`)
*(Dán nối tiếp vào cùng project Mobile trong Stitch)*

```text
Using the exact same SmartDine design system (#FFFBF7 warm cream, #EA580C terracotta, #1C1917 ink, #15803D green, #DC2626 allergen red, Fraunces + Be Vietnam Pro, Lucide icons, all Vietnamese UI text), design Screen 4: Order Cart, Live Kitchen Order Tracker & Customer Allergen Profile (UC-04 & UC-08).

LAYOUT SECTIONS:
1. Top Header: "Giỏ hàng & Đơn của tôi" with Dining Context Pill "Bàn T05 · Mã đặt RES-20261220-8F2A".
2. Live Order Progress Stepper Card (white card, elevated):
   - Header: "Đơn #ORD-20261220-015" + violet badge "Đặt qua AI" + timestamp "19:12".
   - 4-step horizontal progress stepper: "Chờ xác nhận (done)" → "Đang nấu (active terracotta pulse)" → "Đã phục vụ" → "Hoàn tất".
   - Compact item list: "2 × Bún chả Hà Nội (Không rau thơm)", "1 × Trà đào cam sả (Ít ngọt)" — Total "175.000đ".
   - Secondary button "Gọi thêm món bổ sung".
3. Active Cart Items Section (before sending new order):
   - Cart item row with thumbnail, dish name "Phở bò tái nạm", price "65.000đ", quantity stepper "- 1 +", and inline editable note input "Ghi chú bếp: Ít hành, không ớt".
   - Cost Breakdown: Tạm tính, Tổng thanh toán (bold tabular VND), clear notice "Giá đã niêm yết VND · Thanh toán tại quầy".
   - Full-width Terracotta CTA: "Gửi đơn xuống bếp · 65.000đ".
4. Customer Taste & Allergen Profile Card (UC-08):
   - Header: "Hồ sơ khẩu vị & Dị ứng — Nguyễn Trường An" + "Chỉnh sửa" link.
   - Toggleable allergen chips: "Đậu phộng (active red)", "Hải sản (active red)", "Sữa", "Gluten", "Trứng".
   - Taste preference pills: "Ít cay", "Thanh đạm".
   - Subtle disclaimer footer: "Lưu ý: Vui lòng báo trực tiếp nhân viên nếu bạn có tiền sử dị ứng nặng."
5. Keep the same 4-tab Bottom Navigation Bar with "Giỏ hàng" active.
```

---

## PROMPT 5 (WEB DESKTOP MASTER) — Cổng Quản trị Nhà hàng: Điều hành Bếp & Tổng quan (`UC-05 / F04`)
*(Tạo project mới chế độ **Web / Desktop 1440px** trong Stitch và dán khối này làm màn chính Admin)*

```text
Design a modern, high-density Desktop Web Operations & Admin Portal (1440x900) for "SmartDine Admin" (Đề tài #13: Hệ thống Đặt món và Đặt bàn tích hợp AI). All visible UI text MUST be in natural Vietnamese.

DESIGN SYSTEM (match SmartDine Customer App):
- Aesthetic: Clean Operational App-Shell (high clarity, fast kitchen & reception scanning, zero blur glassmorphism).
- Color Palette:
  * Left Sidebar: Deep Espresso #1C1917 (active nav pill Terracotta #EA580C, white text)
  * Main Canvas: Clean Cool Alabaster #F8FAFC; Cards: Pure White #FFFFFF with crisp 1px border #E2E8F0
  * Primary CTA: Terracotta #EA580C (hover #C2410C)
  * AI Accent: Intelligent Violet #6D28D9 (tint #F5F3FF) for AI Order badges & AI KPIs
  * Allergy Alert Red: High-contrast #DC2626 (tint #FEF2F2, border #FECACA) for kitchen allergy banners
  * Status Colors: Success Green #15803D (Đã phục vụ / Trống / Còn món), Warning Amber #D97706 (Đang nấu / Chờ duyệt)
- Typography: "Fraunces" serif for brand logo & page titles; "Be Vietnam Pro" sans-serif with tabular numbers for all tables, timers, and VND amounts.
- Icons: Minimal Lucide outline icons (1.75px stroke). No raw emojis.

SCREEN ADMIN-1 — LIVE KITCHEN ORDER BOARD & QUICK OPS (UC-05):
1. Left Fixed Sidebar (240px, #1C1917):
   - Logo "SmartDine Admin" + role pill "Quản lý · Nguyễn Trường An"
   - Navigation: "Tổng quan (Dashboard)", "Đơn gọi món / Bếp (active terracotta, badge 4)", "Lịch đặt bàn hôm nay (badge 6)", "Quản lý thực đơn", "Sơ đồ bàn", "Nhật ký AI Logs"
   - Bottom: "Ca tối · 18:00–22:00" + "Đăng xuất"
2. Top Header Bar: Title "Điều hành Đơn gọi món & Bếp — CN, 20/12/2026", search input "Tìm mã đơn, số bàn...", status filter pills ("Tất cả (4)", "Chờ xác nhận (1)", "Đang nấu (2)", "Đã phục vụ (1)"), live green dot "Đồng bộ thời gian thực".
3. Top KPI Strip (4 compact cards):
   - "Đơn hôm nay": "42 đơn" (+14%)
   - "Bàn đặt tối nay": "16 / 20 bàn"
   - "Đơn qua Trợ lý AI": "38%" (violet badge)
   - "Món bán chạy": "Phở bò tái nạm (19 phần)"
4. Main 2-Column Workspace:
   - Left (66% width) — Kitchen Order Kanban / Ticket Grid (3 columns: "Chờ xác nhận", "Đang nấu", "Đã phục vụ"):
     * Ticket #ORD-20261220-015 | "Bàn T05" | violet pill "Đặt qua AI" | timer "8 phút" | HIGH-CONTRAST RED ALLERGY BANNER "CẢNH BÁO DỊ ỨNG: ĐẬU PHỘNG, HẢI SẢN" | Items: "2× Bún chả Hà Nội (Ghi chú: Không rau thơm)", "1× Trà đào cam sả (Ít ngọt)" | 1-click green button "Đánh dấu Đã phục vụ".
     * Ticket #ORD-20261220-016 | "Bàn T08" | pill "Thủ công" | timer "2 phút" | Items: "2× Phở bò tái nạm (1 tô không hành)", "1× Salad ức gà áp chảo" | 1-click terracotta button "Nhận nấu ngay" + subtle "Hủy đơn".
     * Ticket #ORD-20261220-014 | "Bàn VIP1" | timer "19 phút" | green badge "Đã phục vụ" | Total "485.000đ" | outline button "Hoàn tất & Giải phóng bàn".
   - Right (34% width) — 2 Stacked Quick-Action Panels:
     * Panel A "Đặt bàn sắp tới (19:00)": Row "RES-20261220-8F2A · Bàn T05 · 4 khách · Nguyễn Trường An" with 1-click green "Check-in" & outline "No-show"; Row "RES-20261220-9B1C · Bàn T06 · 6 khách · Trần Minh" with "Xác nhận".
     * Panel B "Bật/tắt nhanh trạng thái món": Compact toggle rows: "Phở bò tái nạm — Còn món (ON green)", "Bún chả Hà Nội — Còn món (ON green)", "Gỏi cuốn tôm thịt — Tạm hết (OFF red)".
```

### PROMPT 5B — Màn Quản lý Đặt bàn & Sơ đồ bàn (`UC-05 / F02` — dán nối tiếp trong project Web)

```text
Using the exact same SmartDine Admin Desktop design system (left dark espresso sidebar #1C1917, #F8FAFC canvas, #EA580C terracotta, #15803D available green, #D97706 pending amber, #DC2626 conflict red, Fraunces + Be Vietnam Pro, Vietnamese UI text), design Screen Admin-2: Reservation Management & Live 2D Floor Map with "Lịch đặt bàn hôm nay" active in the sidebar.

LAYOUT (1440x900):
1. Header: "Quản lý Đặt bàn & Sơ đồ bàn", date picker "CN, 20/12/2026", area filter tabs ("Tất cả", "Trong nhà", "Ngoài trời", "Phòng VIP"), primary button "+ Tạo đặt bàn tại quầy".
2. Left (58% width) — Interactive 2D Restaurant Floor Map Card:
   - Legend bar: "Trống" (green), "Đã đặt sắp tới" (amber), "Đang phục vụ" (terracotta), "Tạm khóa" (gray).
   - Clean visual table cards grouped by zone:
     * Trong nhà: T01 (2 ghế · Đang ngồi · #ORD-012), T02 (4 ghế · Trống), T05 (4 ghế · Đã đặt 19:00 · 4 khách · Nguyễn Trường An), T06 (6 ghế · Trống).
     * Ngoài trời: O01 (4 ghế · Trống), O02 (4 ghế · Đã đặt 19:30).
     * Phòng riêng: VIP1 (8 ghế · Đang ngồi · #ORD-014), VIP2 (10 ghế · Trống).
3. Right (42% width) — Today's Reservation Timeline Table:
   - Rule badge: "Khung giữ bàn 120 phút · Chống trùng lịch tự động".
   - Reservation rows with booking code, time range, table, guest count, customer phone, special note (allergy/birthday), status badge, and 1-click actions ("Xác nhận", "Check-in", "Đổi bàn", "No-show"):
     * RES-20261220-8F2A | 19:00–21:00 | Bàn T05 | 4 khách | Nguyễn Trường An (0912 345 678) | Tag "Dị ứng: Đậu phộng" | Status "Đã xác nhận" | Green CTA "Check-in".
     * RES-20261220-9B1C | 19:30–21:30 | Bàn O02 | 4 khách | Lê Thu Hà (0988 112 233) | Status "Chờ xác nhận" | Terracotta CTA "Duyệt".
```

### PROMPT 5C — Màn Quản lý Thực đơn & Thẻ dị ứng (`UC-05 / F01` — dán nối tiếp trong project Web)

```text
Using the exact same SmartDine Admin Desktop design system (#1C1917 sidebar, #F8FAFC canvas, #EA580C terracotta, #DC2626 allergen red, #15803D active green, Fraunces + Be Vietnam Pro, Vietnamese UI text), design Screen Admin-3: Menu & Allergen Management (CRUD) with "Quản lý thực đơn" active in the sidebar.

LAYOUT (1440x900):
1. Header: "Quản lý Thực đơn & Thẻ dị ứng (Allergens)", search input "Tìm tên món...", category dropdown "Tất cả danh mục", allergen filter dropdown, primary terracotta button "+ Thêm món mới".
2. Left (65% width) — Clean Data Table of Menu Items:
   - Columns: Món ăn (thumbnail + name), Danh mục, Giá (VND tabular), Khẩu vị & Độ cay (0–3), Chất gây dị ứng (red allergen pills), Trạng thái (1-click toggle switch), Thao tác (Edit / Hide icons).
   - Rows:
     * "Phở bò tái nạm" | Món chính | 65.000đ | Thanh đạm · Cay 0 | Green pill "An toàn" | Toggle ON ("Còn món")
     * "Bún chả Hà Nội" | Món chính | 60.000đ | Đậm đà · Cay 0 | Green pill "An toàn" | Toggle ON ("Còn món")
     * "Gỏi cuốn tôm thịt" | Khai vị | 45.000đ | Thanh mát · Cay 0 | Red pills "shellfish · Hải sản", "peanut · Đậu phộng" | Toggle OFF ("Tạm hết")
     * "Bún thái hải sản" | Món chính | 75.000đ | Chua cay · Cay 2 | Red pill "shellfish · Hải sản" | Toggle ON ("Còn món")
     * "Đậu hũ sốt nấm chay" | Món chính | 55.000đ | Chay · Cay 0 | Red pill "soy · Đậu nành" | Toggle ON ("Còn món")
3. Right (35% width) — Slide-in Edit Dish Inspector Panel ("Chỉnh sửa món: Gỏi cuốn tôm thịt"):
   - Dish photo preview + upload button, Name input, Category select, Price VND input ("45000"), Spicy level selector (0 / 1 / 2 / 3), Taste tags multi-select ("Thanh mát", "Chay", "Ít dầu mỡ").
   - Highlighted Red-Bordered Section "Gắn thẻ chất gây dị ứng (phục vụ AI Hard-Filter)": checkboxes for "Đậu phộng (peanut) [checked]", "Hải sản (shellfish) [checked]", "Sữa (dairy)", "Gluten (gluten)", "Trứng (egg)", "Đậu nành (soy)".
   - Save button "Lưu thay đổi" (terracotta) & Cancel button.
```

### PROMPT 5D — Màn Dashboard Thống kê & Nhật ký AI Logs (`UC-05 / NFR-02` — dán nối tiếp trong project Web)

```text
Using the exact same SmartDine Admin Desktop design system (#1C1917 sidebar, #F8FAFC canvas, #EA580C terracotta, #6D28D9 violet AI accent, #15803D safe green, Fraunces + Be Vietnam Pro, Vietnamese UI text), design Screen Admin-4: Analytics Dashboard & AI Interaction Logs with "Tổng quan (Dashboard)" active in the sidebar.

LAYOUT (1440x900):
1. Header: "Tổng quan Kinh doanh & Hiệu quả Trợ lý AI", date range pills ("Hôm nay", "7 ngày qua (active)", "Tháng này"), export report outline button.
2. Top 4 KPI Cards (tabular numbers):
   - "Doanh thu ước tính (7 ngày)": "38.450.000đ" (+18%)
   - "Tổng đơn hàng": "284 đơn" (108 đơn từ AI — 38%)
   - "Độ chính xác JSON AI": "97.6%" (green badge "Đạt chuẩn >= 95%")
   - "Rò rỉ dị ứng qua AI": "0%" (green shield "Hard-filter 2 lớp 100%")
3. Middle Row (2 Clean Charts — flat modern vector style, zero 3D):
   - Left (60%): Grouped Bar / Line Chart "Số đơn hàng theo ngày (Thủ công vs Trợ lý AI)" — Espresso bars for Thủ công, Violet bars for Trợ lý AI across T2–CN.
   - Right (40%): Horizontal Bar Chart "Top 5 món gọi nhiều nhất" (Phở bò tái nạm, Bún chả Hà Nội, Trà đào cam sả, Salad ức gà, Bún thái hải sản).
4. Bottom Full-Width Table — "Nhật ký tương tác AI gần đây (ai_interaction_logs)":
   - Columns: Thời gian, Loại AI (pill "Gợi ý món" / "Gọi món tự nhiên"), Đầu vào khách hàng (đã ẩn SĐT), Trạng thái JSON, Độ trễ (ms), Chi tiết.
   - Row 1: "19:11" | Violet "Gọi món tự nhiên" | "Cho anh 2 bún chả không rau thơm, đổi nước suối sang coca" | Green "JSON Hợp lệ" | "1.820 ms" | Link "Xem JSON"
   - Row 2: "18:55" | Violet "Gợi ý món" | "2 người dưới 350k, dị ứng đậu phộng & hải sản" | Green "JSON Hợp lệ · Lọc 2 dị ứng" | "2.140 ms" | Link "Xem JSON"
   - Row 3: "18:40" | Violet "Gọi món tự nhiên" | "Cho 1 phần phở" | Amber "Hỏi lại (Mơ hồ)" | "1.540 ms" | Link "Xem JSON"
```

### PROMPT 5E — Màn Đăng nhập Quản trị (`SEC-01 / SEC-03` — tùy chọn dán nối tiếp)

```text
Using the exact same SmartDine Admin design system (#1C1917 dark espresso split panel on left, #FFFBF7 warm cream form panel on right, #EA580C terracotta CTA, Fraunces + Be Vietnam Pro, Lucide icons, Vietnamese UI text), design Screen Admin-5: Staff & Admin Secure Login (1440x900).
- Left Split Panel (45%, #1C1917): SmartDine serif wordmark, warm subtle culinary illustration/photo, heading "Cổng điều hành Nhà hàng SmartDine", 3 concise security badges: "Phân quyền RBAC (Staff / Admin)", "Xác thực JWT · Tự khóa phiên sau 30 phút", "Bảo vệ dữ liệu dị ứng chuẩn SRS".
- Right Panel (55%): Centered crisp white login card with title "Đăng nhập nội bộ", role quick-info pill ("Dành cho Lễ tân, Bếp & Quản lý"), Email input ("an.nguyen@smartdine.vn"), Password input with eye toggle, security note "Khóa tạm 15 phút nếu nhập sai quá 5 lần", full-width terracotta button "Đăng nhập vào hệ thống", and link "← Quay lại trang Khách hàng".
```

---

## Checklist Nghiệm thu Figma (`superpowers:verification-before-completion`)

Sau khi bấm **Copy to Figma** đủ 5 màn hình, kiểm tra nhanh 6 tiêu chí trước khi chốt Task `T03`:
- [ ] **Đồng bộ thương hiệu:** Toàn bộ 5 màn dùng đúng bộ màu `#EA580C`, `#FFFBF7`, `#1C1917`, `#6D28D9` (chỉ dành cho AI) và `#DC2626` (cảnh báo dị ứng).
- [ ] **Font tiếng Việt chuẩn:** Không lỗi dấu tiếng Việt (`Fraunces` + `Be Vietnam Pro`).
- [ ] **Đủ 8 Use Case trong `srs.docx`:** Thực đơn + lọc dị ứng (`UC-01`), Đặt bàn + tra cứu/hủy (`UC-02`, `UC-03`), Giỏ hàng + tiến độ (`UC-04`), Quản trị Bếp/Admin (`UC-05`), AI Gợi ý + AI Gọi món có thẻ xác nhận (`UC-06`, `UC-07`), Hồ sơ dị ứng (`UC-08`).
- [ ] **An toàn dị ứng rõ ràng:** Thấy rõ nhãn `Đã lọc cứng 100% dị ứng` ở màn Khách hàng và banner đỏ cảnh báo dị ứng trên phiếu Bếp.
- [ ] **Human-in-the-loop:** Màn AI có thẻ xác nhận món + nút `Áp dụng vào giỏ hàng` (không tự động đặt đơn).
- [ ] **Cập nhật link Figma:** Dán link file Figma hoàn chỉnh vào sheet `Tài nguyên` (dòng 5) của `Template_quản_lý_dự_án_cá_nhân.xlsx`.

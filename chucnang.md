# Phân Quyền & Chức Năng Từng Vai Trò — Hệ Thống SmartDine

Tài liệu này mô tả chi tiết chức năng của **8 vai trò** trong hệ thống chuỗi nhà hàng SmartDine, được tách bạch hoàn toàn theo nghiệp vụ thực tế (không chồng chéo).

---

## 1. Khách hàng (`CUSTOMER`)
- **Giao diện:** Website công khai (`/`, `/thuc-don`, `/gioi-thieu`, `/hinh-anh`, `/tin-tuc`, `/lien-he`) & App di động (`smartdine-mobile`).
- **Chức năng được làm:**
  - Xem thực đơn, tìm kiếm/lọc món theo danh mục, xem giá, mức độ cay và nhãn dị ứng.
  - Xem hệ thống chi nhánh trên bản đồ tương tác, lọc theo Tỉnh/Thành – Quận/Huyện, lấy chỉ đường Google Maps.
  - Đặt bàn trước, quét QR tại bàn để gọi món (kèm ghi chú dị ứng/khẩu vị), theo dõi trạng thái món.
  - Thanh toán hóa đơn qua **payOS QR** / tiền mặt / thẻ.
- **Không được làm:** Truy cập bất kỳ trang quản trị hoặc vận hành nội bộ nào.

---

## 2. Lễ tân (`RECEPTION`)
- **Giao diện:** `/reception` (cố định theo cơ sở được phân công, không chuyển cơ sở).
- **Chức năng được làm:**
  - Xem lịch đặt bàn của cơ sở.
  - Xác nhận hoặc từ chối yêu cầu đặt bàn.
  - Đón khách, chọn bàn trống và bấm **Xếp bàn** (Check-in).
  - Quản lý **Hàng chờ** (thêm khách vào hàng chờ khi hết bàn, gọi khách vào bàn khi có bàn trống).
- **Không được làm:** Gọi món, thu tiền, mở/đóng ca thu ngân, sửa thực đơn hoặc cấu hình hệ thống.

---

## 3. Phục vụ (`STAFF`)
- **Giao diện:** `/staff` (cố định theo cơ sở được phân công).
- **Chức năng được làm:**
  - Xem sơ đồ bàn trực quan (Trống, Đang dùng, Đã đặt, Món xong!, Chờ dọn).
  - Mở bàn trực tiếp và chọn món giúp khách.
  - Xác nhận đơn khách gửi qua QR trước khi đẩy xuống bếp.
  - Gọi thêm món, hủy món (khi bếp chưa nấu), chuyển bàn, gộp bàn, tách bàn.
  - Nhận thông báo món bếp đã làm xong (`Món xong!`) và bấm **Đã phục vụ** khi bưng ra bàn.
  - Dọn bàn và bấm **Đã dọn** để trả bàn về trạng thái Trống.
- **Không được làm:** Xác nhận đặt bàn trước, thu tiền, báo hết nguyên liệu, nhập kho.

---

## 4. Bếp & Bar (`CHEF`)
- **Giao diện:** `/kitchen` (cố định theo cơ sở được phân công).
- **Chức năng được làm:**
  - Nhận phiếu gọi món theo thời gian thực, xem nổi bật **ghi chú dị ứng / lưu ý món**.
  - Bấm **Bắt đầu** chế biến (hệ thống tự động trừ tồn kho nguyên liệu theo định lượng).
  - Bấm **Xong món** để báo cho Phục vụ mang ra bàn.
  - Bấm **Báo hết** món khi nguyên liệu cạn (món lập tức ẩn/báo tạm hết trên máy Phục vụ và Khách hàng).
- **Không được làm:** Vào `/inventory` nhập/chuyển kho, thao tác bàn, thu tiền.

---

## 5. Thu ngân (`CASHIER`)
- **Giao diện:** `/cashier` (cố định theo cơ sở được phân công).
- **Chức năng được làm:**
  - Mở ca đầu ngày (nhập quỹ đầu ca) và Đóng ca cuối ngày (đối soát tiền thực tế & chênh lệch).
  - Xem danh sách bàn đang mở & chờ thanh toán.
  - Tính hóa đơn chi tiết: VAT, phí phục vụ, giảm giá, trừ tiền đặt cọc.
  - Thực hiện thanh toán qua **Tiền mặt**, **Quẹt thẻ**, hoặc **payOS QR** (tạo mã VietQR động, kiểm tra trạng thái & tự động chốt hóa đơn qua webhook).
  - Xuất/in hóa đơn.
- **Không được làm:** Đặt/xếp bàn, gọi món, duyệt hoàn tiền hoặc duyệt hủy món đã nấu.

---

## 6. Kho (`WAREHOUSE`)
- **Giao diện:** `/inventory` (cố định theo cơ sở được phân công).
- **Chức năng được làm:**
  - Theo dõi tồn kho nguyên liệu, cảnh báo sắp hết/hết hạn, xem lịch sử tự động trừ kho từ Bếp.
  - Nhập hàng vào kho, kiểm kê, chuyển kho giữa các chi nhánh.
  - Lập **Đề nghị mua hàng** (nhập số lượng cần mua gửi lên Quản lý chi nhánh duyệt).
- **Không được làm:** Tự duyệt đề nghị mua, thao tác bếp/bàn/thu ngân.

---

## 7. Quản lý chi nhánh (`MANAGER`)
- **Giao diện:** `/manager` (cố định theo cơ sở được phân công).
- **Chức năng được làm:**
  - Xem báo cáo doanh thu, món bán chạy và công suất bàn của chi nhánh.
  - Duyệt yêu cầu **Hủy món** / **Hoàn tiền**.
  - Duyệt **Đề nghị mua hàng** do Kho gửi lên.
  - Xếp ca làm việc và quản lý nhân sự trong phạm vi chi nhánh.
- **Không được làm:** Tạo/khóa chi nhánh mới, sửa thực đơn chung toàn chuỗi, xem/sửa cấu hình AI/hệ thống toàn chuỗi.

---

## 8. Admin chuỗi (`ADMIN`)
- **Giao diện:** `/admin`, `/admin/tables`, `/admin/menu`, `/admin/discounts`, `/admin/cms`, `/admin/customers`, `/admin/staff`, `/admin/settings`.
- **Chức năng được làm:**
  - **Tổng quan chuỗi (`/admin`):** Xem KPI tổng hợp toàn chuỗi và lối tắt quản trị.
  - **Chi nhánh & Bàn (`/admin/tables`):** Chọn từng cơ sở (`CS1`–`CS4`) để xem sơ đồ bàn, **thêm bàn mới**, **xóa bàn**, khóa/mở bàn và xuất mã QR tại bàn.
  - **Thực đơn chung (`/admin/menu`):** Thêm/sửa/xóa món ăn, danh mục, giá bán, mức độ cay và nhóm chất gây dị ứng.
  - **Nhân sự & Phân quyền (`/admin/staff`):** Tạo tài khoản nhân viên, gán vai trò và phân công cố định vào từng cơ sở.
  - **Khuyến mãi (`/admin/discounts`) & Nội dung Website (`/admin/cms`):** Quản lý mã giảm giá và nội dung hiển thị trên website.
  - **Khách hàng (`/admin/customers`):** Xem danh sách tài khoản khách hàng (chỉ xem: hạng thành viên Bạc/Vàng/..., điểm Yum, tổng chi tiêu — không sửa thông tin cá nhân/điểm và không xem đơn lẻ).
  - **Cài đặt (`/admin/settings`):** Cấu hình AI, thông số chuỗi và hệ thống.
- **Không được làm:** Can thiệp trực tiếp vào từng đơn phục vụ lẻ, lịch đặt bàn lẻ, báo hết món của bếp hay thu tiền tại quầy.

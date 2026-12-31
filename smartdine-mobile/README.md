# SmartDine Mobile (React Native · Expo)

Ứng dụng di động React Native chính thức của **SmartDine Việt Nam**, dùng chung hệ thống API, SQLite DB, Trợ lý AI Copilot và Bếp Admin tại `../smartdine-ai`.

## Tính năng chính
- **Splash & Kawaii Mascot (`FoodgoSplash` / `KawaiiYumMascot`):** Chạm để kích hoạt hoạt ảnh *Yum Yum!* bằng SVG + Animated API thuần React Native.
- **Thực đơn 30 món & Tìm kiếm thông minh:** Lọc 6 danh mục Việt, tìm không phân biệt dấu, tự mở rộng danh mục khi tìm chéo nhóm, thẻ yêu thích & theo dõi tiến độ bếp trực tiếp (`1 chạm gọi phục vụ`).
- **Tùy chỉnh món + Ghi chú với nhà bếp (`KitchenNoteBox`):** Độ cay, Topping, Mức đường/đá đồ uống và ô ghi chú tự do gửi thẳng xuống Bếp.
- **Giỏ hàng 2 bước (`CartScreen`):** Bước 1 chọn món + ghi chú nhà bếp + hình thức Dùng tại bàn / Mang về; Bước 2 chọn bàn trống 120 phút trực tiếp.
- **Trợ lý SmartDine AI (`AiChatScreen`):** Gọi món bằng ngôn ngữ tự nhiên, hỏi thực đơn và tự động lọc dị ứng qua `POST /api/ai/parse-order`.
- **Đặt bàn & Check-in (`ReserveScreen`):** Xem bàn trống theo khu vực Trong nhà / Sân vườn / VIP, tự check-in hoặc hủy bàn.
- **Hồ sơ & Thẻ Yum Rewards (`ProfileScreen`):** Thẻ điểm thành viên kèm mã QR quét tại quầy (`NativeQrBox`), đặt lại đơn cũ 1 chạm và mục cấu hình IP Server LAN ngay trong app.

## Cách chạy trên điện thoại thật (Expo Go)
1. Bật backend `smartdine-ai` trên cổng `3000`:
   ```powershell
   cd ..\smartdine-ai
   npm run start
   ```
2. Khởi chạy Expo tại `smartdine-mobile`:
   ```powershell
   cd ..\smartdine-mobile
   npx expo start --lan
   ```
3. Mở **Expo Go** trên Android / iOS (cùng Wi-Fi với máy tính) và quét mã QR hiển thị ở terminal (mặc định app trỏ tới `http://192.168.1.170:3000`; có thể đổi IP bất kỳ lúc nào ở nút **Cài đặt** góc phải trên tab **Hồ sơ**).

## Cách đóng gói file `.apk` cài thẳng lên Android
1. Cài EAS CLI và đăng nhập tài khoản Expo:
   ```powershell
   npm install -g eas-cli
   eas login
   ```
2. Chạy lệnh build `.apk` (đã cấu hình sẵn trong `eas.json`):
   ```powershell
   eas build -p android --profile preview
   ```

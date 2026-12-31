import type { Metadata } from "next";
import { Lobster, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";

const lobster = Lobster({
  subsets: ["latin", "vietnamese"],
  weight: ["400"],
  variable: "--font-lobster",
});

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ["latin", "vietnamese"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-jakarta",
});

export const metadata: Metadata = {
  title: "SmartDine — Đặt món ngon & Đặt bàn thông minh tích hợp AI",
  description:
    "Đề tài #13 (Nhà hàng, F&B · LLM + JSON) — Nguyễn Trường An. Giao diện Foodgo hiện đại, lọc cứng dị ứng 2 lớp, đặt bàn chống trùng khung giờ và gọi món AI tự nhiên.",
  manifest: "/manifest.json",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="vi" className={`${lobster.variable} ${plusJakartaSans.variable}`}>
      <body className="font-sans bg-pure-white text-foodgo-dark antialiased min-h-screen">
        {children}
      </body>
    </html>
  );
}

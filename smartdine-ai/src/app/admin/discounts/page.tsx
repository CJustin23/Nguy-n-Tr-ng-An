"use client";

import React from "react";
import { AdminShell } from "@/components/AdminShell";
import { DiscountsPanel } from "@/components/admin/DiscountsPanel";

export default function AdminDiscountsPage() {
  return (
    <AdminShell
      title="Mã giảm giá (Discount)"
      subtitle="Tạo, bật/tắt và quản lý các mã khuyến mãi áp dụng trực tiếp trên Giỏ hàng App."
    >
      <DiscountsPanel />
    </AdminShell>
  );
}

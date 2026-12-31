"use client";

import React from "react";
import { AdminShell } from "@/components/AdminShell";
import { TablesQrPanel } from "@/components/admin/TablesQrPanel";

export default function AdminTablesPage() {
  return (
    <AdminShell
      title="Sơ đồ bàn & Mã QR"
      subtitle="Xem trạng thái từng bàn theo khu vực và xuất mã QR Expo Go đặt món tại bàn."
    >
      <TablesQrPanel />
    </AdminShell>
  );
}

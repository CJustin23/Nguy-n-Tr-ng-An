"use client";

import React from "react";
import { AdminShell } from "@/components/AdminShell";
import { StaffPanel } from "@/components/admin/StaffPanel";

export default function AdminStaffPage() {
  return (
    <AdminShell
      title="Đầu bếp & Nhân viên"
      subtitle="Quản lý đội ngũ đầu bếp hiển thị trên Website và tài khoản đăng nhập hệ thống."
    >
      <StaffPanel />
    </AdminShell>
  );
}

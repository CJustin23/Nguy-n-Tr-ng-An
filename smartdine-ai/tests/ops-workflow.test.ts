import { describe, it, expect } from "vitest";
import {
  getDefaultHomeForRole,
  getDefaultStaffBucket,
  partitionOrdersForOps,
  type OpsOrderSummary,
} from "@/lib/ops-workflow";

describe("One-Tap Kitchen & Staff Operations Workflow (Superpowers v2.1)", () => {
  it("routes all 7 internal roles directly to their dedicated workstation app", () => {
    expect(getDefaultHomeForRole("ADMIN")).toBe("/admin");
    expect(getDefaultHomeForRole("MANAGER")).toBe("/manager");
    expect(getDefaultHomeForRole("RECEPTION")).toBe("/reception");
    expect(getDefaultHomeForRole("STAFF")).toBe("/staff");
    expect(getDefaultHomeForRole("CHEF")).toBe("/kitchen");
    expect(getDefaultHomeForRole("CASHIER")).toBe("/cashier");
    expect(getDefaultHomeForRole("WAREHOUSE")).toBe("/inventory");
    expect(getDefaultHomeForRole("CUSTOMER")).toBe("/admin/login");
  });

  it("partitions orders into FIFO kitchen queues, ready-to-checkout bills, service calls, and newest-first history", () => {
    const sample: OpsOrderSummary[] = [
      { id: 1, status: "PENDING", note: "", createdAt: "2026-12-15T10:15:00.000Z" },
      { id: 2, status: "PENDING", note: "[10:06 Phục vụ bàn] Xin thêm đá", createdAt: "2026-12-15T10:05:00.000Z" },
      { id: 3, status: "PREPARING", note: "", createdAt: "2026-12-15T10:12:00.000Z" },
      { id: 4, status: "PREPARING", note: "", createdAt: "2026-12-15T10:02:00.000Z" },
      { id: 5, status: "SERVED", note: "[10:20 Phục vụ bàn] Gọi thanh toán", createdAt: "2026-12-15T10:00:00.000Z" },
      { id: 6, status: "COMPLETED", note: "[09:30 Phục vụ bàn] Đã xử lý", createdAt: "2026-12-15T09:10:00.000Z" },
      { id: 7, status: "CANCELLED", note: "", createdAt: "2026-12-15T09:50:00.000Z" },
    ];

    const grouped = partitionOrdersForOps(sample);

    // Kitchen queues are FIFO (oldest first so earliest guest is cooked first)
    expect(grouped.pending.map((o) => o.id)).toEqual([2, 1]);
    expect(grouped.preparing.map((o) => o.id)).toEqual([4, 3]);
    expect(grouped.served.map((o) => o.id)).toEqual([5]);

    // Service calls include ONLY active orders sorted FIFO (oldest waiting table first)
    expect(grouped.serviceCalls.map((o) => o.id)).toEqual([5, 2]);

    // History is newest first
    expect(grouped.history.map((o) => o.id)).toEqual([7, 6]);
  });

  it("prioritizes SERVED (ready to collect payment) for Staff when bills exist, otherwise KITCHEN", () => {
    const withServed = partitionOrdersForOps([
      { id: 1, status: "PENDING", note: "", createdAt: "2026-12-15T10:00:00.000Z" },
      { id: 2, status: "SERVED", note: "", createdAt: "2026-12-15T10:01:00.000Z" },
    ]);
    expect(getDefaultStaffBucket(withServed)).toBe("SERVED");

    const onlyCooking = partitionOrdersForOps([
      { id: 1, status: "PREPARING", note: "", createdAt: "2026-12-15T10:00:00.000Z" },
    ]);
    expect(getDefaultStaffBucket(onlyCooking)).toBe("KITCHEN");
  });
});

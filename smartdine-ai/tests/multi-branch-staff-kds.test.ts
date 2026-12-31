import { describe, it, expect, beforeEach } from "vitest";
import { resetAndSeedTestDb } from "./test-helper";
import { prisma } from "@/lib/db";
import { updateAdminSettings } from "@/lib/services/site-config.service";
import {
  staffAppendOrOpenTableOrder,
  staffTransferOrMergeTable,
} from "@/lib/services/branch-ops.service";
import { updateOrderStatus } from "@/lib/services/order.service";
import { getAdminDashboardStats, updateTableStatus } from "@/lib/services/admin.service";
import { BRANCHES } from "@/lib/web-pr-data";

describe("Multi-Branch Provisioning & Staff Mobile POS / Kitchen KDS Workflow", () => {
  beforeEach(async () => {
    await resetAndSeedTestDb();
  });

  it("auto-provisions 12 isolated tables when Admin adds a new Vietnam branch (CS5 Đà Nẵng)", async () => {
    await updateAdminSettings({
      branches: [
        ...BRANCHES,
        {
          code: "CS5",
          city: "Đà Nẵng",
          district: "Quận Hải Châu",
          address: "68 Bạch Đằng, Quận Hải Châu, Đà Nẵng",
          hours: "09:00 – 22:00",
          note: "Chi nhánh sông Hàn",
          lat: 16.0678,
          lng: 108.2248,
        },
      ],
    });

    const cs5Tables = await prisma.diningTable.findMany({
      where: { branchCode: "CS5" },
      orderBy: { tableCode: "asc" },
    });
    expect(cs5Tables).toHaveLength(12);
    expect(cs5Tables.some((t) => t.tableCode === "CS5-T01")).toBe(true);
    expect(cs5Tables.some((t) => t.tableCode === "CS5-VIP2")).toBe(true);
  });

  it("supports full table-service lifecycle: Open table -> Append round 2 -> Kitchen serve -> Pay QR -> Cleaning -> Available", async () => {
    await updateAdminSettings({
      branches: [
        ...BRANCHES,
        {
          code: "CS5",
          city: "Đà Nẵng",
          district: "Quận Hải Châu",
          address: "68 Bạch Đằng, Quận Hải Châu, Đà Nẵng",
          hours: "09:00 – 22:00",
          note: "Sông Hàn",
          lat: 16.0678,
          lng: 108.2248,
        },
      ],
    });

    const table = await prisma.diningTable.findUniqueOrThrow({ where: { tableCode: "CS5-T01" } });
    const dishes = await prisma.menuItem.findMany({
      where: { isAvailable: true },
      take: 2,
      orderBy: { id: "asc" },
    });
    const [d1, d2] = dishes;

    // 1. Staff opens CS5-T01 with Round 1
    const round1 = await staffAppendOrOpenTableOrder({
      tableId: table.id,
      items: [{ menuItemId: d1.id, quantity: 2, itemNote: "Không hành" }],
    });
    expect(round1.appended).toBe(false);
    expect(round1.order.branchCode).toBe("CS5");
    expect(round1.order.totalAmount).toBe(d1.price * 2);

    // 2. Chef cooks & serves Round 1
    await updateOrderStatus(round1.order.id, "PREPARING", undefined, "CHEF");
    await updateOrderStatus(round1.order.id, "SERVED", undefined, "CHEF");

    // 3. Guest orders Round 2 on the same table -> appends to same bill & re-queues to PENDING for Kitchen KDS!
    const round2 = await staffAppendOrOpenTableOrder({
      tableId: table.id,
      items: [{ menuItemId: d2.id, quantity: 1, itemNote: "Lên sau" }],
    });
    expect(round2.appended).toBe(true);
    expect(round2.order.id).toBe(round1.order.id);
    expect(round2.order.status).toBe("PENDING");
    expect(round2.order.totalAmount).toBe(d1.price * 2 + d2.price);
    expect(round2.order.items).toHaveLength(2);

    // 4. Chef serves Round 2 -> Staff settles with QR and sets table to CLEANING
    await updateOrderStatus(round2.order.id, "PREPARING", undefined, "CHEF");
    await updateOrderStatus(round2.order.id, "SERVED", undefined, "CHEF");
    const paid = await updateOrderStatus(round2.order.id, "COMPLETED", undefined, "STAFF", {
      paymentMethod: "QR",
      markTableCleaning: true,
    });
    expect(paid.status).toBe("COMPLETED");
    expect(paid.paymentMethod).toBe("QR");

    const tableAfterPay = await prisma.diningTable.findUniqueOrThrow({ where: { id: table.id } });
    expect(tableAfterPay.status).toBe("CLEANING");

    // 5. Staff marks table cleaned -> AVAILABLE
    const cleaned = await updateTableStatus(table.id, "AVAILABLE");
    expect(cleaned.status).toBe("AVAILABLE");

    // 6. Chain Admin stats include CS5 branch revenue breakdown
    const stats = await getAdminDashboardStats("ALL");
    const cs5Stat = stats.branchStats.find((b) => b.branchCode === "CS5");
    expect(cs5Stat).toBeDefined();
    expect(cs5Stat?.confirmedRevenue).toBe(d1.price * 2 + d2.price);
  });

  it("transfers and merges active table orders atomically within the same branch", async () => {
    const [t02, t03, t04] = await Promise.all([
      prisma.diningTable.findUniqueOrThrow({ where: { tableCode: "T02" } }),
      prisma.diningTable.findUniqueOrThrow({ where: { tableCode: "T03" } }),
      prisma.diningTable.findUniqueOrThrow({ where: { tableCode: "T04" } }),
    ]);
    const dish = await prisma.menuItem.findFirstOrThrow({ where: { isAvailable: true } });

    const o1 = await staffAppendOrOpenTableOrder({
      tableId: t03.id,
      items: [{ menuItemId: dish.id, quantity: 2 }],
    });

    // Transfer T03 -> empty T04
    const transferred = await staffTransferOrMergeTable({
      fromTableId: t03.id,
      toTableId: t04.id,
    });
    expect(transferred.mode).toBe("TRANSFERRED");
    const t03After = await prisma.diningTable.findUniqueOrThrow({ where: { id: t03.id } });
    const t04After = await prisma.diningTable.findUniqueOrThrow({ where: { id: t04.id } });
    expect(t03After.status).toBe("CLEANING");
    expect(t04After.status).toBe("OCCUPIED");

    // Merge T04 into occupied T02 (which already has demo order ORD-20261220-016)
    const beforeT02Order = await prisma.order.findFirstOrThrow({
      where: { tableId: t02.id, status: { in: ["PENDING", "PREPARING", "SERVED"] } },
    });
    const merged = await staffTransferOrMergeTable({
      fromTableId: t04.id,
      toTableId: t02.id,
    });
    expect(merged.mode).toBe("MERGED");

    const afterT02Order = await prisma.order.findUniqueOrThrow({ where: { id: beforeT02Order.id } });
    expect(afterT02Order.totalAmount).toBe(beforeT02Order.totalAmount + o1.order.totalAmount);
  });
});

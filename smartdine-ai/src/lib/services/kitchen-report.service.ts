import { prisma } from "@/lib/db";

export type KitchenReportType =
  | "OUT_OF_INGREDIENT"
  | "SPOILED_DISH"
  | "EQUIPMENT"
  | "OTHER";

export type KitchenReportStatus = "OPEN" | "ACKNOWLEDGED" | "RESOLVED";

function parseIdArray(raw: string): number[] {
  try {
    const arr = JSON.parse(raw);
    if (!Array.isArray(arr)) return [];
    return [...new Set(arr.map(Number).filter((n) => Number.isInteger(n) && n > 0))];
  } catch {
    return [];
  }
}

export async function listKitchenReports(statusFilter?: "OPEN" | "RESOLVED" | "ALL") {
  const reports = await prisma.kitchenReport.findMany({
    where:
      statusFilter === "OPEN"
        ? { status: { in: ["OPEN", "ACKNOWLEDGED"] } }
        : statusFilter === "RESOLVED"
        ? { status: "RESOLVED" }
        : undefined,
    orderBy: [{ status: "asc" }, { createdAt: "desc" }],
    take: 80,
  });

  const allMenuIds = [
    ...new Set(reports.flatMap((r) => parseIdArray(r.affectedMenuIds))),
  ];
  const menus =
    allMenuIds.length > 0
      ? await prisma.menuItem.findMany({
          where: { id: { in: allMenuIds } },
          select: { id: true, name: true, isAvailable: true, price: true },
        })
      : [];
  const menuMap = new Map(menus.map((m) => [m.id, m]));

  return reports.map((r) => {
    const ids = parseIdArray(r.affectedMenuIds);
    return {
      ...r,
      reporterName: r.reportedByName,
      quantity: r.quantityDamaged,
      resolvedNote: r.resolutionNote,
      affectedMenuIdsList: ids,
      affectedMenus: ids
        .map((id) => menuMap.get(id))
        .filter((m): m is NonNullable<typeof m> => Boolean(m)),
    };
  });
}

export async function createKitchenReport(input: {
  reporterId?: number;
  reporterName: string;
  reporterRole?: string;
  reportType: KitchenReportType;
  title?: string;
  ingredientName?: string;
  dishName?: string;
  quantity?: number;
  unit?: string;
  note?: string;
  affectedMenuIds?: number[];
  autoDisableDishes?: boolean;
}) {
  const cleanIds = [
    ...new Set(
      (input.affectedMenuIds ?? [])
        .map(Number)
        .filter((n) => Number.isInteger(n) && n > 0)
    ),
  ];

  const ingredientName = (input.ingredientName ?? "").trim();
  const dishName = (input.dishName ?? "").trim();
  const rawNote = (input.note ?? "").trim();
  const unit = (input.unit ?? "").trim();
  const qty = Math.max(0, Math.round(input.quantity ?? 0));

  if (!input.title?.trim() && !ingredientName && !dishName && !rawNote) {
    throw new Error("Vui lòng nhập tên nguyên liệu, món hỏng hoặc ghi chú sự cố.");
  }

  const resolvedTitle =
    (input.title ?? "").trim() ||
    ingredientName ||
    dishName ||
    "Báo cáo sự cố trong bếp";
  const mergedNote = [
    unit && qty > 0 ? `Số lượng: ${qty} ${unit}` : "",
    dishName && dishName !== resolvedTitle ? `Món: ${dishName}` : "",
    rawNote,
  ]
    .filter(Boolean)
    .join(" · ");

  return prisma.$transaction(async (tx) => {
    const created = await tx.kitchenReport.create({
      data: {
        reportedById: input.reporterId ?? null,
        reportedByName: input.reporterName.trim() || "Nhân viên bếp",
        reportType: input.reportType,
        title: resolvedTitle,
        ingredientName,
        quantityDamaged: qty,
        note: mergedNote,
        affectedMenuIds: JSON.stringify(cleanIds),
        status: "OPEN",
      },
    });

    if (input.autoDisableDishes !== false && cleanIds.length > 0) {
      await tx.menuItem.updateMany({
        where: { id: { in: cleanIds } },
        data: { isAvailable: false },
      });
    }

    return {
      ...created,
      reporterName: created.reportedByName,
      quantity: created.quantityDamaged,
      resolvedNote: created.resolutionNote,
      affectedMenuIdsList: cleanIds,
    };
  });
}

export async function updateKitchenReportStatus(
  id: number,
  input: {
    status: KitchenReportStatus;
    resolvedNote?: string;
    restoreDishes?: boolean;
  }
) {
  return prisma.$transaction(async (tx) => {
    const existing = await tx.kitchenReport.findUnique({ where: { id } });
    if (!existing) {
      throw new Error("Không tìm thấy phiếu báo bếp này.");
    }

    const updated = await tx.kitchenReport.update({
      where: { id },
      data: {
        status: input.status,
        resolutionNote: (input.resolvedNote ?? existing.resolutionNote).trim(),
      },
    });

    const affectedIds = parseIdArray(existing.affectedMenuIds);
    if (input.status === "RESOLVED" && input.restoreDishes && affectedIds.length > 0) {
      await tx.menuItem.updateMany({
        where: { id: { in: affectedIds } },
        data: { isAvailable: true },
      });
    }

    return {
      ...updated,
      reporterName: updated.reportedByName,
      quantity: updated.quantityDamaged,
      resolvedNote: updated.resolutionNote,
      affectedMenuIdsList: affectedIds,
    };
  });
}

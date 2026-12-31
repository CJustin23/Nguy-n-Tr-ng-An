import { NextRequest, NextResponse } from "next/server";
import { AuthError, requireSessionRole } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { ensureBranchTables } from "@/lib/services/branch-ops.service";

export async function GET(request: NextRequest) {
  try {
    await requireSessionRole(["RECEPTION", "STAFF", "CASHIER", "MANAGER", "ADMIN"]);
    const rawBranch = (request.nextUrl.searchParams.get("branchCode") ?? "").trim().toUpperCase();
    const branchCode = rawBranch || "CS1";
    if (branchCode !== "ALL") {
      await ensureBranchTables(branchCode);
    }

    const tables = await prisma.diningTable.findMany({
      where: branchCode !== "ALL" ? { branchCode } : {},
      include: {
        reservations: {
          where: { status: { in: ["PENDING", "CONFIRMED", "CHECKED_IN"] } },
          orderBy: { startTime: "asc" },
          take: 3,
        },
        orders: {
          where: { status: { in: ["PENDING", "PREPARING", "SERVED"] } },
          include: { items: true },
          orderBy: { createdAt: "desc" },
          take: 2,
        },
      },
      orderBy: [{ branchCode: "asc" }, { area: "asc" }, { tableCode: "asc" }],
    });
    return NextResponse.json({ tables, branchCode });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    return NextResponse.json({ error: "Không thể tải sơ đồ bàn" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    await requireSessionRole(["ADMIN", "MANAGER"]);
    const body = (await request.json()) as {
      branchCode?: string;
      tableCode?: string;
      capacity?: number;
      area?: string;
    };
    const branchCode = (body.branchCode ?? "CS1").trim().toUpperCase();
    const tableCode = (body.tableCode ?? "").trim().toUpperCase();
    const capacity = Number(body.capacity) || 4;
    const area = (body.area ?? "INDOOR").trim().toUpperCase();

    if (!tableCode) {
      return NextResponse.json({ error: "Vui lòng nhập mã bàn (ví dụ T11)." }, { status: 400 });
    }

    const exists = await prisma.diningTable.findFirst({
      where: { branchCode, tableCode },
    });
    if (exists) {
      return NextResponse.json(
        { error: `Bàn ${tableCode} đã tồn tại ở ${branchCode}.` },
        { status: 409 }
      );
    }

    const table = await prisma.diningTable.create({
      data: {
        branchCode,
        tableCode,
        capacity: Math.max(1, Math.min(20, capacity)),
        area: ["INDOOR", "OUTDOOR", "VIP"].includes(area) ? area : "INDOOR",
        status: "AVAILABLE",
      },
    });
    return NextResponse.json({ table }, { status: 201 });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    return NextResponse.json({ error: "Không thể tạo bàn mới." }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    await requireSessionRole(["ADMIN", "MANAGER"]);
    const id = Number(request.nextUrl.searchParams.get("id"));
    if (!Number.isFinite(id) || id <= 0) {
      return NextResponse.json({ error: "Thiếu ID bàn cần xóa." }, { status: 400 });
    }

    const activeOrders = await prisma.order.count({
      where: { tableId: id, status: { in: ["PENDING", "PREPARING", "SERVED"] } },
    });
    if (activeOrders > 0) {
      return NextResponse.json(
        { error: "Không thể xóa bàn đang có đơn hàng hoạt động." },
        { status: 400 }
      );
    }

    await prisma.diningTable.delete({ where: { id } });
    return NextResponse.json({ deleted: true });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    return NextResponse.json({ error: "Không thể xóa bàn." }, { status: 500 });
  }
}

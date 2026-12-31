import { listMenu } from "@/lib/services/menu.service";
import { checkAvailability, createReservation } from "@/lib/services/reservation.service";
import { getOrderByCode } from "@/lib/services/order.service";

export const MCP_TOOL_DEFINITIONS = [
  {
    name: "search_safe_menu",
    description:
      "Tìm kiếm thực đơn SmartDine với bộ lọc cứng an toàn dị ứng ở tầng SQL (0% rò rỉ dị ứng).",
    inputSchema: {
      type: "object",
      properties: {
        query: { type: "string", description: "Từ khóa tên món hoặc khẩu vị (hỗ trợ không dấu)" },
        categorySlug: { type: "string", description: "pho-bun | com-mi | lau-nuong | khai-vi | do-uong | trang-mieng" },
        maxPrice: { type: "number", description: "Giá tối đa (VND)" },
        maxSpicy: { type: "number", description: "Mức cay tối đa (0..3)" },
        excludeAllergens: {
          type: "array",
          items: { type: "string" },
          description: "Danh sách mã dị ứng cần loại trừ 100% (peanut, shellfish, dairy, gluten, egg, soy, sesame, tree_nut)",
        },
      },
    },
  },
  {
    name: "check_table_availability",
    description:
      "Kiểm tra danh sách bàn trống SmartDine theo ngày, khung giờ (giữ bàn 120 phút chống trùng) và số lượng khách.",
    inputSchema: {
      type: "object",
      required: ["date", "time", "guestCount"],
      properties: {
        date: { type: "string", description: "YYYY-MM-DD" },
        time: { type: "string", description: "HH:mm (09:00..22:00)" },
        guestCount: { type: "number", description: "Số lượng khách (1..20)" },
        area: { type: "string", description: "ALL | INDOOR | OUTDOOR | VIP" },
      },
    },
  },
  {
    name: "create_reservation",
    description:
      "Đặt bàn trực tuyến SmartDine với khóa giao dịch chống trùng lịch 120 phút và cấp mã xác nhận RES-...",
    inputSchema: {
      type: "object",
      required: ["tableId", "date", "time", "guestCount", "customerName", "customerPhone"],
      properties: {
        tableId: { type: "number" },
        date: { type: "string" },
        time: { type: "string" },
        guestCount: { type: "number" },
        customerName: { type: "string" },
        customerPhone: { type: "string" },
        note: { type: "string" },
      },
    },
  },
  {
    name: "get_order_status",
    description:
      "Tra cứu tiến độ xử lý đơn gọi món (PENDING -> PREPARING -> SERVED -> COMPLETED) và tổng tiền snapshot từ CSDL.",
    inputSchema: {
      type: "object",
      required: ["orderCode"],
      properties: {
        orderCode: { type: "string", description: "Mã đơn hàng (VD: ORD-20261220-015)" },
      },
    },
  },
] as const;

export type McpToolName = (typeof MCP_TOOL_DEFINITIONS)[number]["name"];

export async function handleMcpToolCall(name: "search_safe_menu", args: {
  query?: string;
  categorySlug?: string;
  maxPrice?: number;
  maxSpicy?: number;
  excludeAllergens?: string[];
}): Promise<{
  count: number;
  items: { id: number; name: string; price: number; category: string; allergens: string[] }[];
}>;
export async function handleMcpToolCall(name: "check_table_availability", args: {
  date: string;
  time: string;
  guestCount: number;
  area?: string;
}): Promise<{
  date: string;
  time: string;
  holdMinutes: number;
  availableTables: { id: number; tableCode: string; capacity: number; area: string }[];
  suggestedSlots: string[];
}>;
export async function handleMcpToolCall(name: "create_reservation", args: {
  tableId: number;
  date: string;
  time: string;
  guestCount: number;
  customerName: string;
  customerPhone: string;
  note?: string;
}): Promise<{
  bookingCode: string;
  tableCode: string;
  status: string;
  startTime: string;
  endTime: string;
}>;
export async function handleMcpToolCall(name: "get_order_status", args: {
  orderCode: string;
}): Promise<{
  orderCode: string;
  status: string;
  totalAmount: number;
  source: string;
  items: { name: string; quantity: number; unitPrice: number; note: string }[];
}>;
export async function handleMcpToolCall(name: string, args: Record<string, unknown>): Promise<unknown>;

export async function handleMcpToolCall(name: string, args: Record<string, unknown>) {
  switch (name) {
    case "search_safe_menu": {
      const items = await listMenu({
        query: typeof args.query === "string" ? args.query : undefined,
        categorySlug: typeof args.categorySlug === "string" ? args.categorySlug : undefined,
        maxPrice: typeof args.maxPrice === "number" ? args.maxPrice : undefined,
        maxSpicy: typeof args.maxSpicy === "number" ? args.maxSpicy : undefined,
        excludeAllergens: Array.isArray(args.excludeAllergens)
          ? args.excludeAllergens.map(String)
          : [],
        onlyAvailable: true,
      });
      return {
        count: items.length,
        items: items.map((i) => ({
          id: i.id,
          name: i.name,
          price: i.price,
          category: i.categoryName,
          allergens: i.allergens.map((a) => a.code),
        })),
      };
    }

    case "check_table_availability": {
      const res = await checkAvailability({
        date: String(args.date),
        time: String(args.time),
        guestCount: Number(args.guestCount),
        area: typeof args.area === "string" ? args.area : "ALL",
      });
      return {
        date: res.date,
        time: res.time,
        holdMinutes: res.holdMinutes,
        availableTables: res.availableTables.map((t) => ({
          id: t.id,
          tableCode: t.tableCode,
          capacity: t.capacity,
          area: t.area,
        })),
        suggestedSlots: res.suggestedSlots,
      };
    }

    case "create_reservation": {
      const created = await createReservation({
        tableId: Number(args.tableId),
        date: String(args.date),
        time: String(args.time),
        guestCount: Number(args.guestCount),
        customerName: String(args.customerName),
        customerPhone: String(args.customerPhone),
        note: typeof args.note === "string" ? args.note : "",
      });
      return {
        bookingCode: created.bookingCode,
        tableCode: created.table.tableCode,
        status: created.status,
        startTime: created.startTime.toISOString(),
        endTime: created.endTime.toISOString(),
      };
    }

    case "get_order_status": {
      const order = await getOrderByCode(String(args.orderCode));
      if (!order) {
        throw new Error(`Không tìm thấy đơn hàng ${args.orderCode}`);
      }
      return {
        orderCode: order.orderCode,
        status: order.status,
        totalAmount: order.totalAmount,
        source: order.source,
        items: order.items.map((it) => ({
          name: it.itemNameSnapshot,
          quantity: it.quantity,
          unitPrice: it.unitPriceSnapshot,
          note: it.itemNote,
        })),
      };
    }

    default:
      throw new Error(`Unknown SmartDine MCP tool: ${name}`);
  }
}

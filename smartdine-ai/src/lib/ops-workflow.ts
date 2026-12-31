export type InternalRole =
  | "ADMIN"
  | "MANAGER"
  | "RECEPTION"
  | "STAFF"
  | "CHEF"
  | "CASHIER"
  | "WAREHOUSE";

export const ALL_INTERNAL_ROLES: readonly InternalRole[] = [
  "ADMIN",
  "MANAGER",
  "RECEPTION",
  "STAFF",
  "CHEF",
  "CASHIER",
  "WAREHOUSE",
];

export interface OpsOrderSummary {
  id: number;
  status: string;
  note: string;
  createdAt: string;
}

export interface PartitionedOpsOrders<T extends OpsOrderSummary> {
  pending: T[];
  preparing: T[];
  served: T[];
  serviceCalls: T[];
  history: T[];
}

export function getDefaultHomeForRole(role: string): string {
  switch (role) {
    case "ADMIN":
      return "/admin";
    case "MANAGER":
      return "/manager";
    case "RECEPTION":
      return "/reception";
    case "STAFF":
      return "/staff";
    case "CHEF":
      return "/kitchen";
    case "CASHIER":
      return "/cashier";
    case "WAREHOUSE":
      return "/inventory";
    default:
      return "/admin/login";
  }
}

function toTimestamp(iso: string): number {
  const ts = Date.parse(iso);
  return Number.isNaN(ts) ? 0 : ts;
}

export function partitionOrdersForOps<T extends OpsOrderSummary>(
  orders: T[]
): PartitionedOpsOrders<T> {
  const pending: T[] = [];
  const preparing: T[] = [];
  const served: T[] = [];
  const serviceCalls: T[] = [];
  const history: T[] = [];

  for (const order of orders) {
    if (order.status === "PENDING") {
      pending.push(order);
    } else if (order.status === "PREPARING") {
      preparing.push(order);
    } else if (order.status === "SERVED") {
      served.push(order);
    } else if (order.status === "COMPLETED" || order.status === "CANCELLED") {
      history.push(order);
      continue;
    }

    if (
      (order.status === "PENDING" ||
        order.status === "PREPARING" ||
        order.status === "SERVED") &&
      order.note.includes("Phục vụ bàn")
    ) {
      serviceCalls.push(order);
    }
  }

  pending.sort((a, b) => toTimestamp(a.createdAt) - toTimestamp(b.createdAt));
  preparing.sort((a, b) => toTimestamp(a.createdAt) - toTimestamp(b.createdAt));
  served.sort((a, b) => toTimestamp(a.createdAt) - toTimestamp(b.createdAt));
  serviceCalls.sort((a, b) => toTimestamp(a.createdAt) - toTimestamp(b.createdAt));
  history.sort((a, b) => toTimestamp(b.createdAt) - toTimestamp(a.createdAt));

  return { pending, preparing, served, serviceCalls, history };
}

export function getDefaultStaffBucket<T extends OpsOrderSummary>(
  grouped: PartitionedOpsOrders<T>
): "SERVED" | "KITCHEN" {
  return grouped.served.length > 0 ? "SERVED" : "KITCHEN";
}

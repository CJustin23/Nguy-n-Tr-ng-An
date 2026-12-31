import type { HistoryOrder } from "../types";
import { normalizeVietnamese } from "./vn";

export const SELF_CANCEL_WINDOW_SECONDS = 5 * 60;

export function estimateDishPrepMinutes(dishName: string): number {
  const n = normalizeVietnamese(dishName);
  if (/nuoc suoi|coca|pepsi|bia\b|dong chai|\blon\b/.test(n)) return 2;
  if (/tra dao|tra tac|nuoc ep|ca phe|sinh to|\btra\b/.test(n)) return 5;
  if (/che |banh flan|flan|trai cay|trang mieng|kem\b/.test(n)) return 6;
  if (/goi cuon|salad|cha gio|goi ngo sen|sup |nom |khai vi/.test(n)) return 9;
  if (/\blau\b/.test(n)) return 20;
  if (/nuong/.test(n)) return 18;
  if (/\bpho\b|\bbun\b/.test(n)) return 15;
  if (/\bcom\b|\bmi\b|dau hu|ga xao|xao/.test(n)) return 12;
  return 12;
}

export function estimateOrderPrepMinutes(
  items?: { itemNameSnapshot: string; quantity: number }[]
): number {
  if (!items || items.length === 0) return 12;
  let maxDish = 5;
  let totalQty = 0;
  for (const it of items) {
    const mins = estimateDishPrepMinutes(it.itemNameSnapshot);
    if (mins > maxDish) maxDish = mins;
    totalQty += Math.max(1, it.quantity);
  }
  const batchExtra = totalQty > 2 ? Math.min(5, totalQty - 2) : 0;
  return maxDish + batchExtra;
}

export function formatClockHHMM(msOrIso?: number | string | null): string {
  if (msOrIso === undefined || msOrIso === null) return "--:--";
  const d = typeof msOrIso === "number" ? new Date(msOrIso) : new Date(msOrIso);
  if (Number.isNaN(d.getTime())) return "--:--";
  const hh = String(d.getHours()).padStart(2, "0");
  const mm = String(d.getMinutes()).padStart(2, "0");
  return `${hh}:${mm}`;
}

export function formatCountdownMmSs(totalSeconds: number): string {
  const clamped = Math.max(0, Math.floor(totalSeconds));
  const m = Math.floor(clamped / 60);
  const s = clamped % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export interface DishProgressItem {
  id: number;
  name: string;
  quantity: number;
  prepMinutes: number;
  stageLabel: string;
  progressPct: number;
  isReady: boolean;
}

export interface ShopeeStepperNode {
  key: string;
  label: string;
  icon: "receipt-outline" | "flame-outline" | "bag-check-outline" | "restaurant-outline" | "checkmark-circle-outline";
  state: "done" | "active" | "idle";
}

export interface OrderTimelineEvent {
  id: string;
  time: string;
  title: string;
  detail: string;
  isLatest: boolean;
}

export interface OrderTrackerView {
  isTakeaway: boolean;
  totalPrepMinutes: number;
  etaClockText: string;
  etaSubtitle: string;
  countdownBadge: string;
  headline: string;
  subline: string;
  overallProgressPct: number;
  cancelRemainingSec: number;
  steps: ShopeeStepperNode[];
  dishProgress: DishProgressItem[];
  timeline: OrderTimelineEvent[];
}

export function computeOrderTrackerView(order: HistoryOrder, nowMs: number): OrderTrackerView {
  const isTakeaway = !order.table?.tableCode;
  const totalPrepMinutes = estimateOrderPrepMinutes(order.items);
  const totalPrepSec = totalPrepMinutes * 60;

  const createdMs = order.createdAt ? new Date(order.createdAt).getTime() : nowMs;
  const cookStartMs = order.cookingStartedAt
    ? new Date(order.cookingStartedAt).getTime()
    : createdMs;
  const elapsedCookSec = Math.max(0, (nowMs - cookStartMs) / 1000);
  const elapsedCookMin = elapsedCookSec / 60;
  const remainingCookSec = Math.max(0, totalPrepSec - elapsedCookSec);

  const elapsedSinceCreateSec = Math.max(0, (nowMs - createdMs) / 1000);
  const cancelRemainingSec =
    order.status === "PENDING"
      ? Math.max(0, Math.floor(SELF_CANCEL_WINDOW_SECONDS - elapsedSinceCreateSec))
      : 0;

  // Per-dish live progress (combines real per-dish itemStatus from Kitchen/Staff + countdown timer)
  const rawItems = order.items ?? [];
  const waitingStaffConfirm =
    order.status === "PENDING" &&
    (order.confirmedByStaff === false ||
      rawItems.some((it) => it.itemStatus === "WAIT_CONFIRM"));

  const dishProgress: DishProgressItem[] = rawItems.map((it) => {
    const prepMinutes = estimateDishPrepMinutes(it.itemNameSnapshot);
    const prepSec = prepMinutes * 60;

    if (it.itemStatus === "CANCELLED") {
      return {
        id: it.id,
        name: it.itemNameSnapshot,
        quantity: it.quantity,
        prepMinutes,
        stageLabel: "Đã hủy",
        progressPct: 0,
        isReady: false,
      };
    }
    if (order.status === "COMPLETED") {
      return {
        id: it.id,
        name: it.itemNameSnapshot,
        quantity: it.quantity,
        prepMinutes,
        stageLabel: "Hoàn thành ✓",
        progressPct: 100,
        isReady: true,
      };
    }
    if (it.itemStatus === "DELIVERED" || order.status === "SERVED") {
      return {
        id: it.id,
        name: it.itemNameSnapshot,
        quantity: it.quantity,
        prepMinutes,
        stageLabel: isTakeaway ? "Đã đóng gói ✓" : "Đã mang ra bàn ✓",
        progressPct: 100,
        isReady: true,
      };
    }
    if (it.itemStatus === "READY") {
      return {
        id: it.id,
        name: it.itemNameSnapshot,
        quantity: it.quantity,
        prepMinutes,
        stageLabel: isTakeaway ? "Bếp xong · Chờ đóng gói ✓" : "Bếp đã xong · Chờ mang ra ✓",
        progressPct: 95,
        isReady: true,
      };
    }
    if (it.itemStatus === "WAIT_CONFIRM" || waitingStaffConfirm) {
      return {
        id: it.id,
        name: it.itemNameSnapshot,
        quantity: it.quantity,
        prepMinutes,
        stageLabel: "Chờ Phục vụ xác nhận",
        progressPct: 8,
        isReady: false,
      };
    }
    if (it.itemStatus === "QUEUED" || (order.status === "PENDING" && !it.itemStatus)) {
      return {
        id: it.id,
        name: it.itemNameSnapshot,
        quantity: it.quantity,
        prepMinutes,
        stageLabel: `Chờ Bếp nấu (~${prepMinutes}p)`,
        progressPct: 18,
        isReady: false,
      };
    }

    // COOKING / PREPARING: automatic 3-stage progression per dish from item.startedAt (or order cookStartMs)
    const itemStartMs = it.startedAt ? new Date(it.startedAt).getTime() : cookStartMs;
    const itemElapsedSec = Math.max(0, (nowMs - itemStartMs) / 1000);
    const ratio = prepSec > 0 ? itemElapsedSec / prepSec : 1;
    const dishRemainSec = Math.max(0, prepSec - itemElapsedSec);
    const remainTxt = formatCountdownMmSs(dishRemainSec);

    if (ratio < 1 / 3) {
      return {
        id: it.id,
        name: it.itemNameSnapshot,
        quantity: it.quantity,
        prepMinutes,
        stageLabel: `Bếp đã nhận · Sơ chế (${remainTxt})`,
        progressPct: Math.max(22, Math.round(ratio * 100)),
        isReady: false,
      };
    }
    if (ratio < 2 / 3) {
      return {
        id: it.id,
        name: it.itemNameSnapshot,
        quantity: it.quantity,
        prepMinutes,
        stageLabel: `Đang nấu (${remainTxt})`,
        progressPct: Math.round(ratio * 100),
        isReady: false,
      };
    }
    if (ratio < 1) {
      return {
        id: it.id,
        name: it.itemNameSnapshot,
        quantity: it.quantity,
        prepMinutes,
        stageLabel: `Sắp xong (${remainTxt})`,
        progressPct: Math.min(92, Math.round(ratio * 100)),
        isReady: false,
      };
    }
    return {
      id: it.id,
      name: it.itemNameSnapshot,
      quantity: it.quantity,
      prepMinutes,
      stageLabel: "Sắp ra món · Đang kiểm tra",
      progressPct: 94,
      isReady: false,
    };
  });

  // Build Shopee-style Activity Timeline (chronological, then reversed so latest is on top)
  const rawEvents: Omit<OrderTimelineEvent, "isLatest">[] = [
    {
      id: "placed",
      time: formatClockHHMM(order.createdAt),
      title: "Đặt đơn thành công",
      detail: waitingStaffConfirm
        ? `Đã gửi đơn ${order.orderCode} (${rawItems.length} món). Phục vụ sẽ kiểm tra lại với bạn rồi chuyển thẳng xuống bếp.`
        : `Đã gửi đơn ${order.orderCode} (${rawItems.length} loại món · dự kiến ~${totalPrepMinutes} phút) tới bếp SmartDine.`,
    },
  ];

  if (!waitingStaffConfirm && order.confirmedByStaff) {
    rawEvents.push({
      id: "staff_confirmed",
      time: formatClockHHMM(order.createdAt),
      title: "Phục vụ đã xác nhận & chuyển xuống Bếp",
      detail: "Phiếu gọi món đã được đẩy trực tiếp lên màn hình Bếp & Bar theo từng khu.",
    });
  }

  if (order.status === "PREPARING" || order.status === "SERVED" || order.status === "COMPLETED") {
    rawEvents.push({
      id: "accepted",
      time: formatClockHHMM(order.cookingStartedAt || order.createdAt),
      title: "Quán đã xác nhận & bắt đầu chuẩn bị",
      detail: "Đầu bếp đã tiếp nhận phiếu đơn và sơ chế nguyên liệu tươi.",
    });

    if (order.status === "PREPARING" && elapsedCookMin >= totalPrepMinutes / 3) {
      rawEvents.push({
        id: "cooking",
        time: formatClockHHMM(cookStartMs + (totalPrepSec / 3) * 1000),
        title:
          elapsedCookMin >= (totalPrepMinutes * 2) / 3
            ? "Đang hoàn thiện & trình bày món"
            : "Đầu bếp đang chế biến nóng hổi",
        detail:
          remainingCookSec > 0
            ? `Dự kiến hoàn tất lúc ${formatClockHHMM(cookStartMs + totalPrepSec * 1000)} (còn ${formatCountdownMmSs(remainingCookSec)}).`
            : "Đã đạt thời gian dự kiến — đầu bếp đang chuẩn bị ra món.",
      });
    }
  }

  if (order.status === "SERVED" || order.status === "COMPLETED") {
    rawEvents.push({
      id: "served",
      time: formatClockHHMM(order.servedAt || order.cookingStartedAt || order.createdAt),
      title: isTakeaway ? "Món đã đóng gói — sẵn sàng lấy tại quầy" : "Món đã lên bàn phục vụ",
      detail: isTakeaway
        ? "Mời bạn ghé quầy SmartDine nhận đơn và thanh toán."
        : `Đơn đã được mang ra Bàn ${order.table?.tableCode ?? ""}. Chúc bạn ngon miệng!`,
    });
  }

  if (order.status === "COMPLETED") {
    rawEvents.push({
      id: "completed",
      time: formatClockHHMM(order.completedAt || order.servedAt || order.createdAt),
      title: "Đơn hàng hoàn thành thành công",
      detail: "Nhân viên đã xác nhận thanh toán & cộng điểm Yum Rewards cho bạn.",
    });
  }

  const timeline: OrderTimelineEvent[] = rawEvents
    .reverse()
    .map((ev, idx) => ({ ...ev, isLatest: idx === 0 }));

  // Build 4-node ShopeeFood stepper
  const activeNodeIdx =
    order.status === "PENDING"
      ? 0
      : order.status === "PREPARING"
        ? 1
        : order.status === "SERVED"
          ? 2
          : 3;

  const baseNodes: { key: string; label: string; icon: ShopeeStepperNode["icon"] }[] = [
    { key: "PLACED", label: "Đã đặt", icon: "receipt-outline" },
    { key: "COOKING", label: "Đang làm món", icon: "flame-outline" },
    {
      key: "SERVED",
      label: isTakeaway ? "Sẵn sàng" : "Đã lên bàn",
      icon: isTakeaway ? "bag-check-outline" : "restaurant-outline",
    },
    { key: "COMPLETED", label: "Hoàn thành", icon: "checkmark-circle-outline" },
  ];

  const steps: ShopeeStepperNode[] = baseNodes.map((n, idx) => ({
    ...n,
    state:
      order.status === "COMPLETED" || idx < activeNodeIdx
        ? "done"
        : idx === activeNodeIdx
          ? "active"
          : "idle",
  }));

  if (order.status === "PENDING") {
    const estEnd = formatClockHHMM(createdMs + totalPrepSec * 1000);
    if (waitingStaffConfirm) {
      return {
        isTakeaway,
        totalPrepMinutes,
        etaClockText: estEnd,
        etaSubtitle: `Dự kiến xong khoảng ${estEnd} (~${totalPrepMinutes} phút sau khi xác nhận)`,
        countdownBadge: "Chờ PV xác nhận",
        headline: "Chờ Phục vụ xác nhận tại bàn",
        subline: "Phục vụ sẽ kiểm tra lại món với bạn (Bước 4), sau đó phiếu mới chuyển xuống Bếp.",
        overallProgressPct: 10,
        cancelRemainingSec,
        steps,
        dishProgress,
        timeline,
      };
    }
    return {
      isTakeaway,
      totalPrepMinutes,
      etaClockText: estEnd,
      etaSubtitle: `Dự kiến xong khoảng ${estEnd} (~${totalPrepMinutes} phút)`,
      countdownBadge: "Chờ Bếp nhận",
      headline: "Phục vụ đã xác nhận — Chờ Bếp nấu",
      subline: "Ngay khi Đầu bếp bấm Bắt đầu từng món, đồng hồ sẽ tự động đếm ngược.",
      overallProgressPct: 22,
      cancelRemainingSec,
      steps,
      dishProgress,
      timeline,
    };
  }

  if (order.status === "PREPARING") {
    const etaMs = cookStartMs + totalPrepSec * 1000;
    const etaClockText = formatClockHHMM(etaMs);
    const ratio = totalPrepSec > 0 ? Math.min(1, elapsedCookSec / totalPrepSec) : 1;
    const overallProgressPct = Math.round(33 + ratio * 33);

    const headline =
      ratio < 1 / 3
        ? "Quán đã nhận đơn — đang sơ chế"
        : ratio < 2 / 3
          ? "Quán đang nấu món nóng hổi"
          : ratio < 1
            ? "Sắp xong rồi — đang trình bày món!"
            : "Đang ra món — chờ Bếp hoàn tất";

    return {
      isTakeaway,
      totalPrepMinutes,
      etaClockText,
      etaSubtitle:
        remainingCookSec > 0
          ? `Dự kiến xong lúc ${etaClockText}`
          : "Đã đến giờ dự kiến — sắp ra món",
      countdownBadge:
        remainingCookSec > 0 ? `Còn ${formatCountdownMmSs(remainingCookSec)}` : "Sắp ra món",
      headline,
      subline: `Bắt đầu nấu lúc ${formatClockHHMM(cookStartMs)} · Tổng thời gian dự kiến ${totalPrepMinutes} phút`,
      overallProgressPct,
      cancelRemainingSec: 0,
      steps,
      dishProgress,
      timeline,
    };
  }

  if (order.status === "SERVED") {
    const servedTime = formatClockHHMM(order.servedAt || nowMs);
    return {
      isTakeaway,
      totalPrepMinutes,
      etaClockText: servedTime,
      etaSubtitle: isTakeaway ? `Sẵn sàng tại quầy lúc ${servedTime}` : `Đã lên bàn lúc ${servedTime}`,
      countdownBadge: isTakeaway ? "Sẵn sàng lấy" : "Đã lên bàn",
      headline: isTakeaway
        ? "Đơn mang về đã sẵn sàng tại quầy!"
        : "Món đã lên bàn — chúc bạn ngon miệng!",
      subline: "Chờ nhân viên xác nhận thanh toán để hoàn thành đơn hàng.",
      overallProgressPct: 82,
      cancelRemainingSec: 0,
      steps,
      dishProgress,
      timeline,
    };
  }

  const doneTime = formatClockHHMM(order.completedAt || nowMs);
  return {
    isTakeaway,
    totalPrepMinutes,
    etaClockText: doneTime,
    etaSubtitle: `Hoàn tất lúc ${doneTime}`,
    countdownBadge: "Hoàn thành ✓",
    headline: "Đơn hàng đã hoàn thành thành công!",
    subline: "Cảm ơn bạn đã thưởng thức tại SmartDine!",
    overallProgressPct: 100,
    cancelRemainingSec: 0,
    steps,
    dishProgress,
    timeline,
  };
}

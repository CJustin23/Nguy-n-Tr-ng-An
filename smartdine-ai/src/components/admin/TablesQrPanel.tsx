"use client";

import React, { useEffect, useState, useCallback } from "react";
import { ExternalLink, Copy, Check, RefreshCw } from "lucide-react";
import { QrCodeBox } from "@/components/AppOrderQrModal";
import { formatVnd } from "@/lib/vn-text";
import { buildExpoDeepLink, useMobileLink } from "@/lib/mobile-link-client";

interface TableRow {
  id: number;
  tableCode: string;
  capacity: number;
  area: string;
  status: string;
  label: string;
  orders: { id: number; orderCode: string; status: string; totalAmount: number }[];
}

export function TablesQrPanel() {
  const mobile = useMobileLink();
  const [branchCode, setBranchCode] = useState("CS1");
  const [tables, setTables] = useState<TableRow[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [newCode, setNewCode] = useState("");
  const [newCap, setNewCap] = useState("4");
  const [newArea, setNewArea] = useState<"INDOOR" | "OUTDOOR" | "VIP">("INDOOR");
  const [tableMsg, setTableMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [copied, setCopied] = useState(false);

  const loadTables = useCallback(async () => {
    const res = await fetch(`/api/admin/tables?branchCode=${encodeURIComponent(branchCode)}`);
    if (!res.ok) return;
    const d = await res.json();
    const list: TableRow[] = d.tables ?? [];
    setTables(list);
    setSelectedId((prev) =>
      list.some((t) => t.id === prev)
        ? prev
        : list.find((t) => t.tableCode === "T05")?.id ?? list[0]?.id ?? null
    );
  }, [branchCode]);

  useEffect(() => {
    loadTables();
  }, [loadTables]);

  const changeTableStatus = async (
    tableId: number,
    status: "AVAILABLE" | "OCCUPIED" | "INACTIVE"
  ) => {
    const res = await fetch(`/api/admin/tables/${tableId}/status`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    if (res.ok) loadTables();
  };

  const selected = tables.find((t) => t.id === selectedId) ?? null;
  const qrUrl = selected
    ? buildExpoDeepLink(mobile.expoUrl, { table: selected.tableCode, branch: branchCode })
    : "";

  const copyLink = async () => {
    if (!qrUrl) return;
    try {
      await navigator.clipboard.writeText(qrUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore
    }
  };

  const zones = [
    { key: "INDOOR", title: "Trong nhà" },
    { key: "OUTDOOR", title: "Ngoài trời" },
    { key: "VIP", title: "Phòng VIP" },
  ];

  const handleAddTable = async (e: React.FormEvent) => {
    e.preventDefault();
    setTableMsg(null);
    const res = await fetch("/api/admin/tables", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        branchCode,
        tableCode: newCode.trim().toUpperCase(),
        capacity: Number(newCap) || 4,
        area: newArea,
      }),
    });
    const d = await res.json();
    if (!res.ok) {
      setTableMsg({ ok: false, text: d.error || "Không thể thêm bàn." });
      return;
    }
    setNewCode("");
    setTableMsg({ ok: true, text: `Đã thêm bàn ${d.table.tableCode}!` });
    await loadTables();
  };

  const handleDeleteTable = async (id: number, code: string) => {
    setTableMsg(null);
    const res = await fetch(`/api/admin/tables?id=${id}`, { method: "DELETE" });
    const d = await res.json();
    if (!res.ok) {
      setTableMsg({ ok: false, text: d.error || "Không thể xóa bàn." });
      return;
    }
    setTableMsg({ ok: true, text: `Đã xóa bàn ${code}.` });
    await loadTables();
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={branchCode}
            onChange={(e) => setBranchCode(e.target.value)}
            aria-label="Chọn cơ sở"
            className="h-9 px-3 rounded-xl border border-[#CBD5E1] bg-pure-white text-xs font-extrabold text-[#0F172A]"
          >
            <option value="CS1">CS1 — Hoàn Kiếm (HN)</option>
            <option value="CS2">CS2 — Tây Hồ (HN)</option>
            <option value="CS3">CS3 — Đông Anh (HN)</option>
            <option value="CS4">CS4 — Quận 1 (HCM)</option>
          </select>

          <form onSubmit={handleAddTable} className="flex flex-wrap items-center gap-2">
          <input
            type="text"
            value={newCode}
            onChange={(e) => setNewCode(e.target.value)}
            placeholder="Mã bàn (vd: T11)"
            className="h-9 w-36 px-3 rounded-xl border border-[#CBD5E1] bg-pure-white text-xs font-bold"
          />
          <input
            type="number"
            min={1}
            max={20}
            value={newCap}
            onChange={(e) => setNewCap(e.target.value)}
            className="h-9 w-20 px-2.5 rounded-xl border border-[#CBD5E1] bg-pure-white text-xs font-bold"
          />
          <select
            value={newArea}
            onChange={(e) => setNewArea(e.target.value as "INDOOR" | "OUTDOOR" | "VIP")}
            className="h-9 px-2.5 rounded-xl border border-[#CBD5E1] bg-pure-white text-xs font-bold"
          >
            <option value="INDOOR">Trong nhà</option>
            <option value="OUTDOOR">Sân vườn</option>
            <option value="VIP">Phòng VIP</option>
          </select>
          <button
            type="submit"
            className="h-9 px-4 rounded-xl bg-foodgo-red text-pure-white text-xs font-extrabold hover:opacity-90"
          >
            + Thêm bàn
          </button>
        </form>
        </div>

        <button
          type="button"
          onClick={loadTables}
          className="inline-flex items-center gap-1.5 px-3.5 h-9 rounded-xl bg-pure-white border border-[#E2E8F0] text-xs font-semibold text-[#334155] hover:bg-[#F8FAFC]"
        >
          <RefreshCw className="w-3.5 h-3.5" /> Làm mới
        </button>
      </div>

      {tableMsg && (
        <div
          className={`px-3 py-2 rounded-xl text-xs font-bold ${
            tableMsg.ok ? "bg-[#ECFDF5] text-[#059669]" : "bg-[#FEF2F2] text-foodgo-red"
          }`}
        >
          {tableMsg.text}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-8 space-y-4">
          {zones.map((z) => {
            const zoneTables = tables.filter((t) => t.area === z.key);
            if (zoneTables.length === 0) return null;
            return (
              <section
                key={z.key}
                className="rounded-2xl bg-pure-white border border-[#E8ECF0] p-4 space-y-3"
              >
                <h2 className="text-sm font-bold text-[#0F172A]">{z.title}</h2>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  {zoneTables.map((tb) => {
                    const isSel = tb.id === selectedId;
                    const badge =
                      tb.status === "OCCUPIED"
                        ? { text: "Đang ăn", cls: "bg-[#FEF2F2] text-foodgo-red" }
                        : tb.status === "INACTIVE"
                        ? { text: "Khóa", cls: "bg-[#F1F5F9] text-[#64748B]" }
                        : { text: "Trống", cls: "bg-[#ECFDF5] text-[#059669]" };
                    return (
                      <button
                        key={tb.id}
                        type="button"
                        onClick={() => setSelectedId(tb.id)}
                        className={`rounded-xl border p-3 text-left transition-all ${
                          isSel
                            ? "border-foodgo-red bg-[#FFF5F5] ring-1 ring-foodgo-red/30"
                            : "border-[#E8ECF0] bg-pure-white hover:border-[#CBD5E1]"
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-sm font-bold text-[#0F172A]">{tb.tableCode}</span>
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${badge.cls}`}>
                            {badge.text}
                          </span>
                        </div>
                        <p className="text-[11px] text-[#64748B] mt-1">
                          {tb.capacity} ghế · {tb.label}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>

        <aside className="lg:col-span-4 rounded-2xl bg-pure-white border border-[#E8ECF0] p-5 space-y-4 sticky top-6">
          {!selected ? (
            <p className="text-xs text-[#64748B]">Chọn 1 bàn để xem mã QR và đổi trạng thái.</p>
          ) : (
            <>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-base font-bold text-[#0F172A]">Bàn {selected.tableCode}</h3>
                  <p className="text-xs text-[#64748B]">
                    {selected.capacity} ghế · {selected.label}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleDeleteTable(selected.id, selected.tableCode)}
                  className="px-2.5 py-1 rounded-lg border border-[#FECACA] bg-[#FEF2F2] text-foodgo-red text-[11px] font-bold hover:bg-[#FEE2E2]"
                >
                  Xóa bàn
                </button>
              </div>

              <div className="grid grid-cols-3 gap-1.5">
                {[
                  { k: "AVAILABLE" as const, l: "Trống" },
                  { k: "OCCUPIED" as const, l: "Đang ăn" },
                  { k: "INACTIVE" as const, l: "Tạm khóa" },
                ].map((opt) => (
                  <button
                    key={opt.k}
                    type="button"
                    onClick={() => changeTableStatus(selected.id, opt.k)}
                    className={`py-2 rounded-xl text-xs font-bold border ${
                      selected.status === opt.k
                        ? "bg-[#0F172A] text-pure-white border-[#0F172A]"
                        : "bg-[#F8FAFC] text-[#334155] border-[#E2E8F0]"
                    }`}
                  >
                    {opt.l}
                  </button>
                ))}
              </div>

              <div className="rounded-xl bg-[#F8FAFC] border border-[#E8ECF0] p-4 text-center space-y-2.5">
                <QrCodeBox value={qrUrl} size={148} />
                <p className="text-xs font-bold text-[#0F172A]">Quét mở Expo Go tại bàn</p>
                <code className="block text-[10px] bg-pure-white p-2 rounded-lg border border-[#E2E8F0] break-all text-[#475569]">
                  {qrUrl}
                </code>
                <div className="flex items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={copyLink}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-pure-white border border-[#E2E8F0] text-xs font-semibold"
                  >
                    {copied ? <Check className="w-3.5 h-3.5 text-[#059669]" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copied ? "Đã chép" : "Chép link"}</span>
                  </button>
                  <a
                    href={qrUrl}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-foodgo-red text-pure-white text-xs font-semibold"
                  >
                    Mở Expo <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
              </div>

              {selected.orders.length > 0 && (
                <div className="space-y-1.5 text-xs">
                  <p className="font-bold text-[#0F172A]">Đơn đang mở:</p>
                  {selected.orders.map((o) => (
                    <div
                      key={o.orderCode}
                      className="rounded-xl border border-[#E8ECF0] p-2.5 flex items-center justify-between"
                    >
                      <span className="font-semibold">{o.orderCode}</span>
                      <span className="font-bold text-foodgo-red tabular-nums">
                        {formatVnd(o.totalAmount)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </aside>
      </div>
    </div>
  );
}

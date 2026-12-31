"use client";

import React, { useEffect } from "react";
import Link from "next/link";

function isStaleChunkError(err: Error & { digest?: string }): boolean {
  const msg = `${err?.name ?? ""} ${err?.message ?? ""}`.toLowerCase();
  return (
    msg.includes("chunkloaderror") ||
    msg.includes("loading chunk") ||
    msg.includes("loading css chunk") ||
    msg.includes("failed to fetch dynamically imported module")
  );
}

export default function RouteError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    if (isStaleChunkError(error)) {
      try {
        const key = "smartdine_chunk_reload_at";
        const last = Number(sessionStorage.getItem(key) ?? "0");
        if (Date.now() - last > 8000) {
          sessionStorage.setItem(key, String(Date.now()));
          window.location.reload();
        }
      } catch {
        window.location.reload();
      }
    }
  }, [error]);

  return (
    <div className="min-h-screen bg-[#FAF8F6] flex items-center justify-center p-6">
      <div className="max-w-md w-full rounded-[28px] bg-pure-white shadow-foodgo-card p-8 text-center space-y-4 border border-subtle-border/60">
        <p className="font-brand text-4xl text-foodgo-red">SmartDine</p>
        <h1 className="text-xl font-extrabold text-foodgo-dark">
          Trang vừa được cập nhật mới
        </h1>
        <p className="text-sm text-foodgo-muted leading-relaxed">
          Phiên bản ứng dụng vừa được làm mới trên máy chủ. Bạn bấm nút bên dưới để tải lại ngay
          nhé!
        </p>
        <div className="flex items-center justify-center gap-3 pt-2">
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="px-6 min-h-[44px] rounded-full bg-foodgo-red text-pure-white text-sm font-bold shadow-foodgo-red hover:bg-foodgo-red-dark transition-colors"
          >
            Tải lại trang
          </button>
          <button
            type="button"
            onClick={() => reset()}
            className="px-5 min-h-[44px] rounded-full bg-foodgo-surface text-foodgo-dark text-sm font-bold hover:bg-subtle-border/60 transition-colors"
          >
            Thử lại
          </button>
        </div>
        <div className="pt-1">
          <Link href="/" className="text-xs font-bold text-foodgo-red hover:underline">
            ← Về trang chủ SmartDine
          </Link>
        </div>
      </div>
    </div>
  );
}

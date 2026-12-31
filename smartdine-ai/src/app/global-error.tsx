"use client";

import React, { useEffect } from "react";

export default function GlobalError({
  error,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    const msg = `${error?.name ?? ""} ${error?.message ?? ""}`.toLowerCase();
    if (
      msg.includes("chunkloaderror") ||
      msg.includes("loading chunk") ||
      msg.includes("failed to fetch dynamically imported module")
    ) {
      try {
        const key = "smartdine_global_reload_at";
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
    <html lang="vi">
      <body
        style={{
          margin: 0,
          minHeight: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#FAF8F6",
          fontFamily: "system-ui, sans-serif",
          color: "#3C2F2F",
          padding: 24,
        }}
      >
        <div
          style={{
            maxWidth: 420,
            width: "100%",
            background: "#FFFFFF",
            borderRadius: 24,
            padding: 32,
            textAlign: "center",
            boxShadow: "0 12px 32px rgba(60,47,47,0.1)",
          }}
        >
          <h1 style={{ color: "#EF2A39", margin: "0 0 8px", fontSize: 28 }}>SmartDine</h1>
          <p style={{ margin: "0 0 20px", fontSize: 14, color: "#6A6A6A", lineHeight: 1.6 }}>
            Ứng dụng vừa có bản cập nhật mới. Bấm tải lại để tiếp tục trải nghiệm mượt mà nhé!
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            style={{
              background: "#EF2A39",
              color: "#FFFFFF",
              border: "none",
              borderRadius: 999,
              padding: "12px 28px",
              fontSize: 14,
              fontWeight: 700,
              cursor: "pointer",
            }}
          >
            Tải lại SmartDine
          </button>
        </div>
      </body>
    </html>
  );
}

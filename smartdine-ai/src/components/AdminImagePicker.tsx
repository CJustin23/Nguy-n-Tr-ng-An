"use client";

import React, { useState } from "react";
import { ImageIcon, Upload, FolderOpen, X } from "lucide-react";

export function AdminImagePicker({
  label = "Ảnh hiển thị",
  value,
  onChange,
}: {
  label?: string;
  value: string;
  onChange: (nextUrl: string) => void;
}) {
  const [uploading, setUploading] = useState(false);
  const [galleryOpen, setGalleryOpen] = useState(false);
  const [gallery, setGallery] = useState<string[]>([]);
  const [err, setErr] = useState<string | null>(null);

  const openGallery = async () => {
    if (galleryOpen) {
      setGalleryOpen(false);
      return;
    }
    setErr(null);
    const res = await fetch("/api/admin/upload");
    if (res.ok) {
      const data = await res.json();
      setGallery(Array.isArray(data.images) ? data.images : []);
    }
    setGalleryOpen(true);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setErr(null);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch("/api/admin/upload", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok || !data.url) {
        setErr(data.error || "Tải ảnh lên thất bại (Chỉ Admin được upload).");
        return;
      }
      onChange(data.url);
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  };

  return (
    <div className="space-y-2 text-xs">
      <label className="block font-semibold">{label}</label>
      <div className="flex items-center gap-2">
        <div className="w-12 h-12 rounded-xl border border-subtle-border bg-ops-canvas overflow-hidden flex items-center justify-center shrink-0">
          {value ? (
            <img src={value} alt={label} className="w-full h-full object-cover" />
          ) : (
            <ImageIcon className="w-5 h-5 text-muted-text" />
          )}
        </div>
        <div className="flex-1 min-w-0 space-y-1.5">
          <input
            type="text"
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder="/images/dish-pho.jpg hoặc URL ảnh..."
            className="w-full min-h-[36px] px-3 rounded-lg border border-subtle-border bg-pure-white text-xs"
          />
          <div className="flex flex-wrap items-center gap-1.5">
            <label className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-terracotta text-pure-white font-bold cursor-pointer hover:bg-terracotta-hover">
              <Upload className="w-3.5 h-3.5" />
              <span>{uploading ? "Đang tải..." : "Tải ảnh từ máy"}</span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                disabled={uploading}
                onChange={handleFileChange}
                className="hidden"
              />
            </label>
            <button
              type="button"
              onClick={openGallery}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-ops-canvas border border-subtle-border text-warm-espresso font-bold hover:border-terracotta"
            >
              <FolderOpen className="w-3.5 h-3.5" />
              <span>{galleryOpen ? "Đóng kho ảnh" : "Chọn từ kho ảnh"}</span>
            </button>
          </div>
        </div>
      </div>

      {err && <p className="text-[11px] font-bold text-allergen-red-text">{err}</p>}

      {galleryOpen && (
        <div className="rounded-xl border border-subtle-border bg-ops-canvas p-2.5 space-y-2">
          <div className="flex items-center justify-between">
            <span className="font-bold text-[11px] text-muted-text">
              Chọn nhanh ảnh ({gallery.length})
            </span>
            <button
              type="button"
              onClick={() => setGalleryOpen(false)}
              className="text-muted-text hover:text-warm-espresso"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="grid grid-cols-4 gap-2 max-h-40 overflow-y-auto">
            {gallery.map((imgUrl) => {
              const selected = value === imgUrl;
              return (
                <button
                  key={imgUrl}
                  type="button"
                  onClick={() => {
                    onChange(imgUrl);
                    setGalleryOpen(false);
                  }}
                  className={`aspect-square rounded-lg overflow-hidden border-2 bg-pure-white ${
                    selected ? "border-terracotta ring-2 ring-terracotta/30" : "border-transparent"
                  }`}
                  title={imgUrl}
                >
                  <img src={imgUrl} alt={imgUrl} className="w-full h-full object-cover" />
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

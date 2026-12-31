"use client";

import React, { useEffect, useState, useCallback } from "react";
import { ShieldAlert, Plus, Check, Search, Trash2, FolderKanban } from "lucide-react";
import { AdminShell } from "@/components/AdminShell";
import { AdminImagePicker } from "@/components/AdminImagePicker";
import { formatVnd, normalizeVietnamese } from "@/lib/vn-text";

interface AllergenDto {
  code: string;
  nameVi: string;
}

interface DishDto {
  id: number;
  categoryId: number;
  categoryName: string;
  name: string;
  description: string;
  price: number;
  imageUrl: string;
  spicyLevel: number;
  tasteTags: string[];
  isVegetarian: boolean;
  isAvailable: boolean;
  allergens: AllergenDto[];
}

interface CatDto {
  id: number;
  name: string;
  slug?: string;
  displayOrder?: number;
  isActive?: boolean;
  _count?: { menuItems: number };
}

export default function AdminMenuPage() {
  const [items, setItems] = useState<DishDto[]>([]);
  const [categories, setCategories] = useState<CatDto[]>([]);
  const [allCategories, setAllCategories] = useState<CatDto[]>([]);
  const [allergens, setAllergens] = useState<AllergenDto[]>([]);
  const [tabMode, setTabMode] = useState<"DISHES" | "CATEGORIES">("DISHES");
  const [catFilter, setCatFilter] = useState<number | "ALL">("ALL");
  const [query, setQuery] = useState("");
  const [editing, setEditing] = useState<{
    id?: number;
    categoryId: number;
    name: string;
    description: string;
    price: number;
    imageUrl: string;
    spicyLevel: number;
    tasteTags: string;
    isVegetarian: boolean;
    isAvailable: boolean;
    allergenCodes: string[];
  } | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [newCatName, setNewCatName] = useState("");
  const [catMsg, setCatMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const load = useCallback(async () => {
    const [menuRes, catRes] = await Promise.all([
      fetch("/api/admin/menu"),
      fetch("/api/admin/categories"),
    ]);
    if (menuRes.ok) {
      const data = await menuRes.json();
      setItems(data.items ?? []);
      setCategories(data.categories ?? []);
      setAllergens(data.allergens ?? []);
    }
    if (catRes.ok) {
      const catData = await catRes.json();
      setAllCategories(catData.categories ?? []);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const startEdit = (d: DishDto) => {
    setMsg(null);
    setEditing({
      id: d.id,
      categoryId: d.categoryId,
      name: d.name,
      description: d.description,
      price: d.price,
      imageUrl: d.imageUrl,
      spicyLevel: d.spicyLevel,
      tasteTags: d.tasteTags.join(", "),
      isVegetarian: d.isVegetarian,
      isAvailable: d.isAvailable,
      allergenCodes: d.allergens.map((a) => a.code),
    });
  };

  const startNew = () => {
    setMsg(null);
    setEditing({
      categoryId: categories[0]?.id ?? 1,
      name: "",
      description: "",
      price: 55000,
      imageUrl: items[0]?.imageUrl ?? "/images/dish-pho.jpg",
      spicyLevel: 0,
      tasteTags: "Thanh đạm",
      isVegetarian: false,
      isAvailable: true,
      allergenCodes: [],
    });
  };

  const saveDish = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setMsg(null);
    const res = await fetch("/api/admin/menu", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: editing.id,
        categoryId: editing.categoryId,
        name: editing.name,
        description: editing.description,
        price: Number(editing.price),
        imageUrl: editing.imageUrl.trim() || "/images/dish-pho.jpg",
        spicyLevel: Number(editing.spicyLevel),
        tasteTags: editing.tasteTags
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
        isVegetarian: editing.isVegetarian,
        isAvailable: editing.isAvailable,
        allergenCodes: editing.allergenCodes,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setMsg({
        ok: false,
        text: data.error || "Chỉ tài khoản Quản lý (ADMIN) mới được thêm/sửa món.",
      });
      return;
    }
    setMsg({ ok: true, text: "Đã lưu món ăn, ảnh và thẻ dị ứng Hard-Filter!" });
    load();
  };

  const handleDelete = async (id: number) => {
    setMsg(null);
    const res = await fetch(`/api/admin/menu/${id}`, { method: "DELETE" });
    const data = await res.json();
    if (!res.ok) {
      setMsg({ ok: false, text: data.error || "Không thể xóa món." });
      return;
    }
    setEditing(null);
    setMsg({ ok: true, text: "Đã xóa món ăn khỏi thực đơn." });
    load();
  };

  const toggleAvail = async (id: number, next: boolean) => {
    const res = await fetch(`/api/admin/menu/${id}/availability`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isAvailable: next }),
    });
    if (res.ok) load();
  };

  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCatName.trim()) return;
    setCatMsg(null);
    const res = await fetch("/api/admin/categories", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: newCatName.trim(),
        displayOrder: allCategories.length + 1,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setCatMsg({ ok: false, text: data.error || "Không thể tạo danh mục." });
      return;
    }
    setNewCatName("");
    setCatMsg({ ok: true, text: "Đã tạo danh mục mới!" });
    load();
  };

  const handleToggleCat = async (c: CatDto) => {
    setCatMsg(null);
    const res = await fetch(`/api/admin/categories/${c.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive: !(c.isActive ?? true) }),
    });
    if (res.ok) load();
  };

  const handleDeleteCat = async (id: number) => {
    setCatMsg(null);
    const res = await fetch(`/api/admin/categories/${id}`, { method: "DELETE" });
    const data = await res.json();
    if (!res.ok) {
      setCatMsg({ ok: false, text: data.error || "Không thể xóa danh mục." });
      return;
    }
    setCatMsg({ ok: true, text: "Đã xóa danh mục." });
    load();
  };

  const filtered = items.filter((d) => {
    if (catFilter !== "ALL" && d.categoryId !== catFilter) return false;
    if (!query.trim()) return true;
    const q = normalizeVietnamese(query);
    return (
      normalizeVietnamese(d.name).includes(q) ||
      normalizeVietnamese(d.categoryName).includes(q)
    );
  });

  return (
    <AdminShell
      title="Thực đơn & Danh mục"
      subtitle="Thêm, sửa ảnh, giá món ăn và bật/tắt trạng thái còn hàng."
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setTabMode("DISHES")}
            className={`px-4 min-h-[38px] rounded-full text-xs font-bold ${
              tabMode === "DISHES"
                ? "bg-terracotta text-pure-white"
                : "bg-pure-white border border-subtle-border text-muted-text"
            }`}
          >
            Danh sách Món ăn ({items.length})
          </button>
          <button
            type="button"
            onClick={() => setTabMode("CATEGORIES")}
            className={`px-4 min-h-[38px] rounded-full text-xs font-bold inline-flex items-center gap-1.5 ${
              tabMode === "CATEGORIES"
                ? "bg-warm-espresso text-pure-white"
                : "bg-pure-white border border-subtle-border text-muted-text"
            }`}
          >
            <FolderKanban className="w-3.5 h-3.5" /> Quản lý Danh mục ({allCategories.length})
          </button>
        </div>

        {tabMode === "DISHES" && (
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-muted-text absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Tìm tên món..."
                className="h-10 pl-8 pr-3 rounded-full bg-pure-white border border-subtle-border text-xs"
              />
            </div>
            <button
              type="button"
              onClick={startNew}
              className="inline-flex items-center gap-1.5 px-4 min-h-[40px] rounded-full bg-terracotta text-pure-white text-xs font-bold hover:bg-terracotta-hover"
            >
              <Plus className="w-4 h-4" /> Thêm món mới
            </button>
          </div>
        )}
      </div>

      {tabMode === "CATEGORIES" ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7 rounded-2xl bg-pure-white border border-subtle-border overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F5F0EB] border-b border-subtle-border font-bold">
                <tr>
                  <th className="p-3.5">Thứ tự</th>
                  <th className="p-3.5">Tên danh mục</th>
                  <th className="p-3.5">Số món</th>
                  <th className="p-3.5">Trạng thái</th>
                  <th className="p-3.5">Xóa</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-subtle-border">
                {allCategories.map((c) => (
                  <tr key={c.id} className="hover:bg-ops-canvas">
                    <td className="p-3.5 tabular-nums font-bold">{c.displayOrder ?? c.id}</td>
                    <td className="p-3.5 font-bold text-warm-espresso">{c.name}</td>
                    <td className="p-3.5 tabular-nums">{c._count?.menuItems ?? 0} món</td>
                    <td className="p-3.5">
                      <button
                        type="button"
                        onClick={() => handleToggleCat(c)}
                        className={`px-2.5 py-1 rounded-full font-bold ${
                          c.isActive !== false
                            ? "bg-safe-tint text-safe-green"
                            : "bg-allergen-tint text-allergen-red-text"
                        }`}
                      >
                        {c.isActive !== false ? "Đang hiển thị" : "Đang ẩn"}
                      </button>
                    </td>
                    <td className="p-3.5">
                      <button
                        type="button"
                        onClick={() => handleDeleteCat(c.id)}
                        className="text-allergen-red-text font-bold hover:underline"
                      >
                        Xóa
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <form
            onSubmit={handleAddCategory}
            className="lg:col-span-5 rounded-2xl bg-pure-white border border-subtle-border p-5 space-y-3 text-xs"
          >
            <h2 className="font-headline text-base font-bold">Thêm danh mục mới (Admin)</h2>
            <div>
              <label className="block font-semibold mb-1">Tên danh mục *</label>
              <input
                required
                value={newCatName}
                onChange={(e) => setNewCatName(e.target.value)}
                placeholder="VD: Đặc sản cuối tuần, Món ăn vặt..."
                className="w-full min-h-[40px] px-3 rounded-xl border border-subtle-border"
              />
            </div>
            {catMsg && (
              <p
                className={`font-bold ${
                  catMsg.ok ? "text-safe-green" : "text-allergen-red-text"
                }`}
              >
                {catMsg.text}
              </p>
            )}
            <button
              type="submit"
              className="w-full min-h-[42px] rounded-full bg-terracotta text-pure-white font-bold inline-flex items-center justify-center gap-1.5"
            >
              <Plus className="w-4 h-4" /> Tạo danh mục
            </button>
          </form>
        </div>
      ) : (
        <>
          <div className="flex flex-wrap gap-1.5 mb-4">
            <button
              type="button"
              onClick={() => setCatFilter("ALL")}
              className={`px-3.5 min-h-[34px] rounded-full text-xs font-bold ${
                catFilter === "ALL"
                  ? "bg-warm-espresso text-pure-white"
                  : "bg-pure-white border border-subtle-border text-muted-text"
              }`}
            >
              Tất cả ({items.length})
            </button>
            {categories.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setCatFilter(c.id)}
                className={`px-3.5 min-h-[34px] rounded-full text-xs font-bold ${
                  catFilter === c.id
                    ? "bg-terracotta text-pure-white"
                    : "bg-pure-white border border-subtle-border text-muted-text"
                }`}
              >
                {c.name}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
            <section className="xl:col-span-8 rounded-2xl bg-pure-white border border-subtle-border overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#F5F0EB] border-b border-subtle-border font-bold">
                  <tr>
                    <th className="p-3">Món ăn</th>
                    <th className="p-3">Danh mục</th>
                    <th className="p-3">Giá (VND)</th>
                    <th className="p-3">Chất gây dị ứng</th>
                    <th className="p-3">Trạng thái</th>
                    <th className="p-3">Sửa</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-subtle-border">
                  {filtered.map((d) => (
                    <tr key={d.id} className="hover:bg-ops-canvas">
                      <td className="p-3">
                        <div className="flex items-center gap-2.5">
                          <img
                            src={d.imageUrl}
                            alt={d.name}
                            className="w-9 h-9 rounded-lg object-cover bg-ops-canvas shrink-0"
                          />
                          <div>
                            <p className="font-semibold">{d.name}</p>
                            <p className="text-[10px] text-muted-text">
                              {d.isVegetarian ? "Chay · " : ""}
                              {d.spicyLevel === 0 ? "Không cay" : `Cay mức ${d.spicyLevel}/3`}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="p-3 text-muted-text">{d.categoryName}</td>
                      <td className="p-3 font-bold tabular-nums">{formatVnd(d.price)}</td>
                      <td className="p-3">
                        {d.allergens.length === 0 ? (
                          <span className="px-2 py-0.5 rounded-full bg-safe-tint text-safe-green font-semibold">
                            An toàn
                          </span>
                        ) : (
                          <div className="flex flex-wrap gap-1">
                            {d.allergens.map((a) => (
                              <span
                                key={a.code}
                                className="px-2 py-0.5 rounded-full bg-allergen-tint text-allergen-red-text font-semibold"
                              >
                                {a.nameVi || a.code}
                              </span>
                            ))}
                          </div>
                        )}
                      </td>
                      <td className="p-3">
                        <button
                          type="button"
                          onClick={() => toggleAvail(d.id, !d.isAvailable)}
                          className={`px-2.5 py-1 rounded-full font-bold ${
                            d.isAvailable
                              ? "bg-safe-tint text-safe-green"
                              : "bg-allergen-tint text-allergen-red-text"
                          }`}
                        >
                          {d.isAvailable ? "Còn món" : "Tạm hết"}
                        </button>
                      </td>
                      <td className="p-3">
                        <button
                          type="button"
                          onClick={() => startEdit(d)}
                          className="text-terracotta font-bold hover:underline"
                        >
                          Sửa
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>

            <aside className="xl:col-span-4 rounded-2xl bg-pure-white border border-subtle-border p-5 sticky top-6">
              {!editing ? (
                <p className="text-xs text-muted-text">
                  Chọn <strong>Sửa</strong> một món ăn bên trái hoặc bấm{" "}
                  <strong>Thêm món mới</strong> để tải ảnh mới, sửa giá, độ cay, khẩu vị và gắn thẻ
                  dị ứng.
                </p>
              ) : (
                <form onSubmit={saveDish} className="space-y-3 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-headline text-base font-bold truncate">
                      {editing.id ? `Sửa: ${editing.name}` : "Thêm món ăn mới"}
                    </h3>
                    {editing.id && (
                      <button
                        type="button"
                        onClick={() => handleDelete(editing.id!)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-allergen-tint text-allergen-red-text font-bold hover:opacity-85 shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" /> Xóa
                      </button>
                    )}
                  </div>

                  <div>
                    <label className="block font-semibold mb-1">Tên món *</label>
                    <input
                      required
                      value={editing.name}
                      onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                      className="w-full min-h-[38px] px-3 rounded-lg border border-subtle-border"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block font-semibold mb-1">Danh mục</label>
                      <select
                        value={editing.categoryId}
                        onChange={(e) =>
                          setEditing({ ...editing, categoryId: Number(e.target.value) })
                        }
                        className="w-full min-h-[38px] px-2 rounded-lg border border-subtle-border bg-pure-white"
                      >
                        {categories.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block font-semibold mb-1">Giá (VND)</label>
                      <input
                        type="number"
                        min={1000}
                        step={1000}
                        value={editing.price}
                        onChange={(e) => setEditing({ ...editing, price: Number(e.target.value) })}
                        className="w-full min-h-[38px] px-3 rounded-lg border border-subtle-border tabular-nums"
                      />
                    </div>
                  </div>

                  <AdminImagePicker
                    label="Ảnh món ăn (Tải lên hoặc chọn từ kho)"
                    value={editing.imageUrl}
                    onChange={(nextUrl) => setEditing({ ...editing, imageUrl: nextUrl })}
                  />

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block font-semibold mb-1">Độ cay (0–3)</label>
                      <select
                        value={editing.spicyLevel}
                        onChange={(e) =>
                          setEditing({ ...editing, spicyLevel: Number(e.target.value) })
                        }
                        className="w-full min-h-[38px] px-2 rounded-lg border border-subtle-border bg-pure-white"
                      >
                        <option value={0}>0 · Không cay</option>
                        <option value={1}>1 · Cay nhẹ</option>
                        <option value={2}>2 · Cay vừa</option>
                        <option value={3}>3 · Cay nồng</option>
                      </select>
                    </div>
                    <div className="flex flex-col justify-end gap-1.5 pb-1">
                      <label className="flex items-center gap-1.5 cursor-pointer font-semibold">
                        <input
                          type="checkbox"
                          checked={editing.isVegetarian}
                          onChange={(e) =>
                            setEditing({ ...editing, isVegetarian: e.target.checked })
                          }
                        />
                        <span>Món chay</span>
                      </label>
                      <label className="flex items-center gap-1.5 cursor-pointer font-semibold">
                        <input
                          type="checkbox"
                          checked={editing.isAvailable}
                          onChange={(e) =>
                            setEditing({ ...editing, isAvailable: e.target.checked })
                          }
                        />
                        <span>Đang bán (Còn món)</span>
                      </label>
                    </div>
                  </div>

                  <div>
                    <label className="block font-semibold mb-1">
                      Thẻ khẩu vị (ngăn bởi dấu phẩy)
                    </label>
                    <input
                      value={editing.tasteTags}
                      onChange={(e) => setEditing({ ...editing, tasteTags: e.target.value })}
                      placeholder="Thanh đạm, Ít dầu mỡ, Món nước"
                      className="w-full min-h-[38px] px-3 rounded-lg border border-subtle-border"
                    />
                  </div>

                  <div>
                    <label className="block font-semibold mb-1">Mô tả nguyên liệu</label>
                    <textarea
                      rows={2}
                      required
                      value={editing.description}
                      onChange={(e) => setEditing({ ...editing, description: e.target.value })}
                      className="w-full p-2.5 rounded-lg border border-subtle-border"
                    />
                  </div>

                  <div className="rounded-xl bg-allergen-tint border border-allergen-border p-3 space-y-2">
                    <p className="font-bold text-allergen-red-text flex items-center gap-1.5">
                      <ShieldAlert className="w-4 h-4" /> Gắn thẻ dị ứng (AI Hard-Filter)
                    </p>
                    <div className="grid grid-cols-2 gap-1.5">
                      {allergens.map((a) => {
                        const checked = editing.allergenCodes.includes(a.code);
                        return (
                          <label key={a.code} className="flex items-center gap-1.5 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() =>
                                setEditing({
                                  ...editing,
                                  allergenCodes: checked
                                    ? editing.allergenCodes.filter((c) => c !== a.code)
                                    : [...editing.allergenCodes, a.code],
                                })
                              }
                            />
                            <span>{a.nameVi.split(" (")[0].split(" /")[0]}</span>
                          </label>
                        );
                      })}
                    </div>
                  </div>

                  {msg && (
                    <p
                      className={`font-bold ${
                        msg.ok ? "text-safe-green" : "text-allergen-red-text"
                      }`}
                    >
                      {msg.text}
                    </p>
                  )}

                  <button
                    type="submit"
                    className="w-full min-h-[42px] rounded-full bg-terracotta text-pure-white font-bold inline-flex items-center justify-center gap-1.5"
                  >
                    <Check className="w-4 h-4" /> Lưu thay đổi
                  </button>
                </form>
              )}
            </aside>
          </div>
        </>
      )}
    </AdminShell>
  );
}

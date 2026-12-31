"use client";

import React, { useEffect, useState, useCallback } from "react";
import { Plus, Trash2, Unlock, KeyRound, Check } from "lucide-react";
import { AdminImagePicker } from "@/components/AdminImagePicker";

type AccountRole =
  | "ADMIN"
  | "MANAGER"
  | "RECEPTION"
  | "STAFF"
  | "CHEF"
  | "CASHIER"
  | "WAREHOUSE";

interface StaffMemberDto {
  id: number;
  fullName: string;
  roleTitle: string;
  department: "CHEF" | "SERVICE" | "MANAGER";
  specialty: string;
  experienceYears: number;
  phone: string;
  email: string;
  avatarUrl: string;
  bio: string;
  shift: string;
  status: "ACTIVE" | "ON_LEAVE" | "INACTIVE";
  showOnWeb: boolean;
  displayOrder: number;
}

interface InternalAccountDto {
  id: number;
  fullName: string;
  email: string;
  phone: string;
  role: AccountRole;
  failedLoginAttempts: number;
  lockedUntil: string | null;
}

const DEPT_LABELS: Record<string, string> = {
  CHEF: "Đầu bếp",
  MANAGER: "Quản lý",
  SERVICE: "Phục vụ",
};

const ROLE_LABELS: Record<AccountRole, { label: string; cls: string }> = {
  ADMIN: { label: "Admin chuỗi", cls: "bg-[#FFF1F2] text-foodgo-red" },
  MANAGER: { label: "QL Chi nhánh", cls: "bg-[#EEF2FF] text-[#4338CA]" },
  RECEPTION: { label: "Lễ tân", cls: "bg-[#F0F9FF] text-[#0369A1]" },
  STAFF: { label: "Phục vụ", cls: "bg-[#EFF6FF] text-[#1D4ED8]" },
  CHEF: { label: "Đầu bếp / Bar", cls: "bg-[#FFFBEB] text-[#B45309]" },
  CASHIER: { label: "Thu ngân", cls: "bg-[#ECFDF5] text-[#047857]" },
  WAREHOUSE: { label: "Thủ kho", cls: "bg-[#F5F3FF] text-[#7C3AED]" },
};

const STATUS_BADGES: Record<StaffMemberDto["status"], { label: string; cls: string }> = {
  ACTIVE: { label: "Đang làm", cls: "bg-[#ECFDF5] text-[#059669]" },
  ON_LEAVE: { label: "Nghỉ phép", cls: "bg-[#FFFBEB] text-[#B45309]" },
  INACTIVE: { label: "Đã nghỉ", cls: "bg-[#F1F5F9] text-[#64748B]" },
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_RE = /^0\d{8,11}$/;

interface AccountFormErrors {
  fullName?: string;
  email?: string;
  phone?: string;
  password?: string;
}

interface StaffFormErrors {
  fullName?: string;
  roleTitle?: string;
  email?: string;
}

export function StaffPanel() {
  const [sub, setSub] = useState<"ROSTER" | "ACCOUNTS">("ROSTER");
  const [staffMembers, setStaffMembers] = useState<StaffMemberDto[]>([]);
  const [accounts, setAccounts] = useState<InternalAccountDto[]>([]);
  const [editing, setEditing] = useState<Partial<StaffMemberDto> | null>(null);
  const [staffErrors, setStaffErrors] = useState<StaffFormErrors>({});

  const [newAcc, setNewAcc] = useState({
    fullName: "",
    email: "",
    phone: "",
    password: "",
    role: "STAFF" as AccountRole,
  });
  const [accErrors, setAccErrors] = useState<AccountFormErrors>({});

  const [resetPwId, setResetPwId] = useState<number | null>(null);
  const [resetPwVal, setResetPwVal] = useState("");
  const [resetPwErr, setResetPwErr] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const load = useCallback(async () => {
    const res = await fetch("/api/admin/staff");
    if (!res.ok) return;
    const data = await res.json();
    setStaffMembers(data.staffMembers ?? []);
    setAccounts(data.internalUsers ?? []);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const startNewStaff = () => {
    setMsg(null);
    setStaffErrors({});
    setEditing({
      fullName: "",
      roleTitle: "Đầu bếp chính",
      department: "CHEF",
      specialty: "",
      experienceYears: 5,
      phone: "",
      email: "",
      avatarUrl: "/images/avatar-an.jpg",
      bio: "",
      shift: "09:00 – 21:00",
      status: "ACTIVE",
      showOnWeb: true,
      displayOrder: staffMembers.length + 1,
    });
  };

  const saveStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    const errs: StaffFormErrors = {};
    if (!editing.fullName?.trim() || editing.fullName.trim().length < 2) {
      errs.fullName = "Vui lòng nhập họ tên (ít nhất 2 ký tự).";
    }
    if (!editing.roleTitle?.trim() || editing.roleTitle.trim().length < 2) {
      errs.roleTitle = "Vui lòng nhập chức danh.";
    }
    if (editing.email?.trim() && !EMAIL_RE.test(editing.email.trim())) {
      errs.email = "Email liên kết chưa đúng định dạng.";
    }
    if (Object.keys(errs).length > 0) {
      setStaffErrors(errs);
      return;
    }
    setStaffErrors({});

    const res = await fetch("/api/admin/staff", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind: "CHEF_STAFF", ...editing }),
    });
    const d = await res.json();
    if (!res.ok) {
      setMsg({ ok: false, text: d.error || "Lưu thất bại." });
      return;
    }
    setMsg({ ok: true, text: "Đã lưu hồ sơ nhân sự." });
    setEditing(null);
    await load();
  };

  const deleteStaff = async (id: number) => {
    const res = await fetch(`/api/admin/staff/${id}?kind=CHEF_STAFF`, { method: "DELETE" });
    if (res.ok) {
      setMsg({ ok: true, text: "Đã xóa hồ sơ nhân sự." });
      await load();
    }
  };

  const createAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    const errs: AccountFormErrors = {};
    const cleanName = newAcc.fullName.trim();
    const cleanEmail = newAcc.email.trim();
    const cleanPhone = newAcc.phone.replace(/\s+/g, "");

    if (!cleanName) {
      errs.fullName = "Vui lòng nhập họ và tên nhân viên.";
    } else if (cleanName.length < 2) {
      errs.fullName = "Họ và tên cần ít nhất 2 ký tự.";
    }
    if (!cleanEmail) {
      errs.email = "Vui lòng nhập email đăng nhập.";
    } else if (!EMAIL_RE.test(cleanEmail)) {
      errs.email = "Email chưa đúng định dạng (ví dụ: nv@smartdine.vn).";
    }
    if (!cleanPhone) {
      errs.phone = "Vui lòng nhập số điện thoại.";
    } else if (!PHONE_RE.test(cleanPhone)) {
      errs.phone = "Số điện thoại chưa hợp lệ (bắt đầu bằng 0, từ 9–12 số).";
    }
    if (!newAcc.password) {
      errs.password = "Vui lòng nhập mật khẩu cấp cho tài khoản.";
    } else if (newAcc.password.length < 6) {
      errs.password = "Mật khẩu cần tối thiểu 6 ký tự.";
    }

    if (Object.keys(errs).length > 0) {
      setAccErrors(errs);
      return;
    }
    setAccErrors({});

    const res = await fetch("/api/admin/staff", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        kind: "ACCOUNT",
        ...newAcc,
        fullName: cleanName,
        email: cleanEmail,
        phone: cleanPhone,
      }),
    });
    const d = await res.json();
    if (!res.ok) {
      const errText: string = d.error || "Không tạo được tài khoản.";
      if (errText.toLowerCase().includes("email")) {
        setAccErrors({ email: errText });
      } else {
        setMsg({ ok: false, text: errText });
      }
      return;
    }
    setMsg({ ok: true, text: `Đã tạo tài khoản ${cleanEmail} (${ROLE_LABELS[newAcc.role].label}).` });
    setNewAcc({ fullName: "", email: "", phone: "", password: "", role: "STAFF" });
    setAccErrors({});
    await load();
  };

  const patchAccount = async (id: number, body: Record<string, unknown>, text: string) => {
    const res = await fetch(`/api/admin/staff/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (res.ok) {
      setMsg({ ok: true, text });
      setResetPwId(null);
      setResetPwVal("");
      setResetPwErr(null);
      await load();
    }
  };

  const deleteAccount = async (id: number) => {
    const res = await fetch(`/api/admin/staff/${id}?kind=ACCOUNT`, { method: "DELETE" });
    const d = await res.json();
    if (!res.ok) {
      setMsg({ ok: false, text: d.error || "Không thể xóa tài khoản." });
      return;
    }
    setMsg({ ok: true, text: "Đã xóa tài khoản." });
    await load();
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex gap-1.5 bg-[#F1F5F9] p-1 rounded-xl">
          <button
            type="button"
            onClick={() => setSub("ROSTER")}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-bold ${
              sub === "ROSTER" ? "bg-pure-white text-[#0F172A] shadow-sm" : "text-[#64748B]"
            }`}
          >
            Đội ngũ Đầu bếp &amp; NV ({staffMembers.length})
          </button>
          <button
            type="button"
            onClick={() => setSub("ACCOUNTS")}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-bold ${
              sub === "ACCOUNTS" ? "bg-pure-white text-[#0F172A] shadow-sm" : "text-[#64748B]"
            }`}
          >
            Tài khoản đăng nhập ({accounts.length})
          </button>
        </div>
        {sub === "ROSTER" && (
          <button
            type="button"
            onClick={startNewStaff}
            className="inline-flex items-center gap-1.5 px-4 h-9 rounded-xl bg-foodgo-red text-pure-white text-xs font-bold"
          >
            <Plus className="w-3.5 h-3.5" /> Thêm nhân sự
          </button>
        )}
      </div>

      {msg && (
        <div
          className={`rounded-xl border px-4 py-2.5 text-xs font-semibold ${
            msg.ok
              ? "bg-[#ECFDF5] border-[#A7F3D0] text-[#065F46]"
              : "bg-[#FEF2F2] border-[#FECACA] text-foodgo-red"
          }`}
        >
          {msg.text}
        </div>
      )}

      {sub === "ROSTER" && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
          <div className={`${editing ? "xl:col-span-7" : "xl:col-span-12"} grid grid-cols-1 md:grid-cols-2 gap-3`}>
            {staffMembers.map((s) => (
              <div
                key={s.id}
                className="rounded-2xl bg-pure-white border border-[#E8ECF0] p-4 flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <img
                    src={s.avatarUrl || "/images/avatar-an.jpg"}
                    alt={s.fullName}
                    className="w-12 h-12 rounded-xl object-cover shrink-0 border border-[#E8ECF0]"
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <p className="text-sm font-bold text-[#0F172A] truncate">{s.fullName}</p>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                          (STATUS_BADGES[s.status] ?? STATUS_BADGES.ACTIVE).cls
                        }`}
                      >
                        {(STATUS_BADGES[s.status] ?? STATUS_BADGES.ACTIVE).label}
                      </span>
                    </div>
                    <p className="text-xs text-[#64748B] truncate">
                      {s.roleTitle} · {DEPT_LABELS[s.department] ?? s.department}
                    </p>
                    <p className="text-[11px] text-[#94A3B8] truncate">
                      Ca: {s.shift} {s.email ? `· ${s.email}` : ""}{" "}
                      {s.showOnWeb ? "· Hiện trên Web" : ""}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setStaffErrors({});
                      setEditing(s);
                    }}
                    className="px-2.5 py-1.5 rounded-lg border border-[#E2E8F0] text-xs font-semibold hover:bg-[#F8FAFC]"
                  >
                    Sửa
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteStaff(s.id)}
                    aria-label="Xóa"
                    className="p-1.5 rounded-lg text-[#64748B] hover:text-foodgo-red hover:bg-[#FEF2F2]"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          {editing && (
            <form
              noValidate
              onSubmit={saveStaff}
              className="xl:col-span-5 rounded-2xl bg-pure-white border border-[#E8ECF0] p-5 space-y-3 text-xs sticky top-6"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-[#0F172A]">
                  {editing.id ? "Sửa hồ sơ nhân sự" : "Thêm đầu bếp / nhân viên"}
                </h3>
                <button
                  type="button"
                  onClick={() => setEditing(null)}
                  className="text-xs font-semibold text-[#64748B]"
                >
                  Đóng
                </button>
              </div>
              <AdminImagePicker
                label="Ảnh đại diện"
                value={editing.avatarUrl || "/images/avatar-an.jpg"}
                onChange={(url) => setEditing({ ...editing, avatarUrl: url })}
              />
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <input
                    value={editing.fullName ?? ""}
                    onChange={(e) => {
                      setEditing({ ...editing, fullName: e.target.value });
                      if (staffErrors.fullName) setStaffErrors((p) => ({ ...p, fullName: undefined }));
                    }}
                    placeholder="Họ và tên"
                    className={`w-full h-9 px-3 rounded-xl border ${
                      staffErrors.fullName ? "border-foodgo-red bg-[#FFF8F8]" : "border-[#E2E8F0]"
                    }`}
                  />
                  {staffErrors.fullName && (
                    <p role="alert" className="mt-1 text-[11px] font-semibold text-foodgo-red">
                      {staffErrors.fullName}
                    </p>
                  )}
                </div>
                <div>
                  <input
                    value={editing.roleTitle ?? ""}
                    onChange={(e) => {
                      setEditing({ ...editing, roleTitle: e.target.value });
                      if (staffErrors.roleTitle) setStaffErrors((p) => ({ ...p, roleTitle: undefined }));
                    }}
                    placeholder="Chức danh"
                    className={`w-full h-9 px-3 rounded-xl border ${
                      staffErrors.roleTitle ? "border-foodgo-red bg-[#FFF8F8]" : "border-[#E2E8F0]"
                    }`}
                  />
                  {staffErrors.roleTitle && (
                    <p role="alert" className="mt-1 text-[11px] font-semibold text-foodgo-red">
                      {staffErrors.roleTitle}
                    </p>
                  )}
                </div>
                <select
                  value={editing.department ?? "CHEF"}
                  onChange={(e) =>
                    setEditing({
                      ...editing,
                      department: e.target.value as StaffMemberDto["department"],
                    })
                  }
                  className="h-9 px-3 rounded-xl border border-[#E2E8F0] bg-pure-white"
                >
                  <option value="CHEF">Đầu bếp</option>
                  <option value="SERVICE">Phục vụ / Lễ tân</option>
                  <option value="MANAGER">Quản lý</option>
                </select>
                <input
                  value={editing.shift ?? ""}
                  onChange={(e) => setEditing({ ...editing, shift: e.target.value })}
                  placeholder="Ca làm việc"
                  className="h-9 px-3 rounded-xl border border-[#E2E8F0]"
                />
                <div>
                  <input
                    type="email"
                    value={editing.email ?? ""}
                    onChange={(e) => {
                      setEditing({ ...editing, email: e.target.value });
                      if (staffErrors.email) setStaffErrors((p) => ({ ...p, email: undefined }));
                    }}
                    placeholder="Email liên kết tài khoản"
                    className={`w-full h-9 px-3 rounded-xl border ${
                      staffErrors.email ? "border-foodgo-red bg-[#FFF8F8]" : "border-[#E2E8F0]"
                    }`}
                  />
                  {staffErrors.email && (
                    <p role="alert" className="mt-1 text-[11px] font-semibold text-foodgo-red">
                      {staffErrors.email}
                    </p>
                  )}
                </div>
                <select
                  value={editing.status ?? "ACTIVE"}
                  onChange={(e) =>
                    setEditing({
                      ...editing,
                      status: e.target.value as StaffMemberDto["status"],
                    })
                  }
                  className="h-9 px-3 rounded-xl border border-[#E2E8F0] bg-pure-white"
                >
                  <option value="ACTIVE">Đang làm việc</option>
                  <option value="ON_LEAVE">Đang nghỉ phép</option>
                  <option value="INACTIVE">Đã nghỉ (tự khóa TK)</option>
                </select>
              </div>
              <input
                value={editing.specialty ?? ""}
                onChange={(e) => setEditing({ ...editing, specialty: e.target.value })}
                placeholder="Sở trường / Món phụ trách"
                className="w-full h-9 px-3 rounded-xl border border-[#E2E8F0]"
              />
              <p className="text-[11px] text-[#64748B]">
                Lưu ý: Khi chuyển sang &ldquo;Đã nghỉ&rdquo;, tài khoản trùng email sẽ tự động bị khóa đăng nhập (không xóa để giữ lịch sử).
              </p>
              <label className="flex items-center gap-2 font-semibold text-[#334155]">
                <input
                  type="checkbox"
                  checked={editing.showOnWeb ?? true}
                  onChange={(e) => setEditing({ ...editing, showOnWeb: e.target.checked })}
                  className="w-4 h-4 accent-foodgo-red"
                />
                Hiển thị trên trang Giới thiệu Website
              </label>
              <button
                type="submit"
                className="w-full h-10 rounded-xl bg-foodgo-red text-pure-white font-bold inline-flex items-center justify-center gap-1.5"
              >
                <Check className="w-4 h-4" /> Lưu hồ sơ
              </button>
            </form>
          )}
        </div>
      )}

      {sub === "ACCOUNTS" && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
          <div className="xl:col-span-7 space-y-2.5">
            {accounts.map((acc) => {
              const locked = Boolean(acc.lockedUntil && new Date(acc.lockedUntil) > new Date());
              const roleMeta = ROLE_LABELS[acc.role] ?? ROLE_LABELS.STAFF;
              return (
                <div
                  key={acc.id}
                  className="rounded-2xl bg-pure-white border border-[#E8ECF0] p-4 flex flex-wrap items-center justify-between gap-3 text-xs"
                >
                  <div>
                    <p className="font-bold text-[#0F172A]">
                      {acc.fullName}{" "}
                      <span
                        className={`ml-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${roleMeta.cls}`}
                      >
                        {roleMeta.label}
                      </span>
                      {locked && (
                        <span className="ml-1 px-2 py-0.5 rounded-full bg-[#FEF2F2] text-foodgo-red text-[10px] font-bold">
                          Đang khóa
                        </span>
                      )}
                    </p>
                    <p className="text-[#64748B]">
                      {acc.email} · {acc.phone}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {locked && (
                      <button
                        type="button"
                        onClick={() => patchAccount(acc.id, { unlock: true }, `Đã mở khóa ${acc.email}.`)}
                        className="px-2.5 py-1.5 rounded-lg bg-[#ECFDF5] text-[#059669] font-semibold inline-flex items-center gap-1"
                      >
                        <Unlock className="w-3.5 h-3.5" /> Mở khóa
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setResetPwId(resetPwId === acc.id ? null : acc.id);
                        setResetPwVal("");
                        setResetPwErr(null);
                      }}
                      className="px-2.5 py-1.5 rounded-lg border border-[#E2E8F0] font-semibold inline-flex items-center gap-1"
                    >
                      <KeyRound className="w-3.5 h-3.5" /> Đổi MK
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteAccount(acc.id)}
                      aria-label="Xóa tài khoản"
                      className="p-1.5 rounded-lg text-[#64748B] hover:text-foodgo-red"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                  {resetPwId === acc.id && (
                    <div className="w-full space-y-1 pt-2 border-t border-[#F1F5F9]">
                      <div className="flex gap-2">
                        <input
                          type="password"
                          value={resetPwVal}
                          onChange={(e) => {
                            setResetPwVal(e.target.value);
                            if (resetPwErr) setResetPwErr(null);
                          }}
                          placeholder="Mật khẩu mới (>= 6 ký tự)"
                          className={`flex-1 h-9 px-3 rounded-xl border ${
                            resetPwErr ? "border-foodgo-red bg-[#FFF8F8]" : "border-[#E2E8F0]"
                          }`}
                        />
                        <button
                          type="button"
                          onClick={() => {
                            if (resetPwVal.trim().length < 6) {
                              setResetPwErr("Mật khẩu mới cần tối thiểu 6 ký tự.");
                              return;
                            }
                            void patchAccount(
                              acc.id,
                              { newPassword: resetPwVal.trim() },
                              `Đã đổi mật khẩu cho ${acc.email}.`
                            );
                          }}
                          className="px-4 h-9 rounded-xl bg-[#0F172A] text-pure-white font-bold"
                        >
                          Lưu
                        </button>
                      </div>
                      {resetPwErr && (
                        <p role="alert" className="text-[11px] font-semibold text-foodgo-red">
                          {resetPwErr}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <form
            noValidate
            onSubmit={createAccount}
            className="xl:col-span-5 rounded-2xl bg-pure-white border border-[#E8ECF0] p-5 space-y-3 text-xs sticky top-6"
          >
            <div>
              <h3 className="text-sm font-bold text-[#0F172A]">Cấp tài khoản nội bộ (Chỉ Admin)</h3>
              <p className="text-[11px] text-[#64748B] mt-0.5">
                Hệ thống tắt tự đăng ký — mọi tài khoản mới đều do Admin cấp trực tiếp tại đây.
              </p>
            </div>

            <div>
              <label className="block font-semibold text-[#334155] mb-1">Họ và tên *</label>
              <input
                value={newAcc.fullName}
                onChange={(e) => {
                  setNewAcc({ ...newAcc, fullName: e.target.value });
                  if (accErrors.fullName) setAccErrors((p) => ({ ...p, fullName: undefined }));
                }}
                placeholder="VD: Trần Minh Khoa"
                className={`w-full h-9 px-3 rounded-xl border focus:outline-none ${
                  accErrors.fullName
                    ? "border-foodgo-red bg-[#FFF8F8]"
                    : "border-[#E2E8F0] focus:border-foodgo-red"
                }`}
              />
              {accErrors.fullName && (
                <p role="alert" className="mt-1 text-[11px] font-semibold text-foodgo-red">
                  {accErrors.fullName}
                </p>
              )}
            </div>

            <div>
              <label className="block font-semibold text-[#334155] mb-1">Email đăng nhập *</label>
              <input
                type="email"
                value={newAcc.email}
                onChange={(e) => {
                  setNewAcc({ ...newAcc, email: e.target.value });
                  if (accErrors.email) setAccErrors((p) => ({ ...p, email: undefined }));
                }}
                placeholder="VD: kho.cs2@smartdine.vn"
                className={`w-full h-9 px-3 rounded-xl border focus:outline-none ${
                  accErrors.email
                    ? "border-foodgo-red bg-[#FFF8F8]"
                    : "border-[#E2E8F0] focus:border-foodgo-red"
                }`}
              />
              {accErrors.email && (
                <p role="alert" className="mt-1 text-[11px] font-semibold text-foodgo-red">
                  {accErrors.email}
                </p>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block font-semibold text-[#334155] mb-1">Số điện thoại *</label>
                <input
                  value={newAcc.phone}
                  onChange={(e) => {
                    setNewAcc({ ...newAcc, phone: e.target.value });
                    if (accErrors.phone) setAccErrors((p) => ({ ...p, phone: undefined }));
                  }}
                  placeholder="0912345678"
                  className={`w-full h-9 px-3 rounded-xl border focus:outline-none ${
                    accErrors.phone
                      ? "border-foodgo-red bg-[#FFF8F8]"
                      : "border-[#E2E8F0] focus:border-foodgo-red"
                  }`}
                />
                {accErrors.phone && (
                  <p role="alert" className="mt-1 text-[11px] font-semibold text-foodgo-red">
                    {accErrors.phone}
                  </p>
                )}
              </div>

              <div>
                <label className="block font-semibold text-[#334155] mb-1">Vai trò *</label>
                <select
                  value={newAcc.role}
                  onChange={(e) => setNewAcc({ ...newAcc, role: e.target.value as AccountRole })}
                  className="w-full h-9 px-3 rounded-xl border border-[#E2E8F0] bg-pure-white"
                >
                  <option value="STAFF">Phục vụ (STAFF)</option>
                  <option value="CHEF">Đầu bếp / Bar (CHEF)</option>
                  <option value="RECEPTION">Lễ tân (RECEPTION)</option>
                  <option value="CASHIER">Thu ngân (CASHIER)</option>
                  <option value="WAREHOUSE">Thủ kho (WAREHOUSE)</option>
                  <option value="MANAGER">QL Chi nhánh (MANAGER)</option>
                  <option value="ADMIN">Admin chuỗi (ADMIN)</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block font-semibold text-[#334155] mb-1">Mật khẩu *</label>
              <input
                type="password"
                value={newAcc.password}
                onChange={(e) => {
                  setNewAcc({ ...newAcc, password: e.target.value });
                  if (accErrors.password) setAccErrors((p) => ({ ...p, password: undefined }));
                }}
                placeholder="Tối thiểu 6 ký tự"
                className={`w-full h-9 px-3 rounded-xl border focus:outline-none ${
                  accErrors.password
                    ? "border-foodgo-red bg-[#FFF8F8]"
                    : "border-[#E2E8F0] focus:border-foodgo-red"
                }`}
              />
              {accErrors.password && (
                <p role="alert" className="mt-1 text-[11px] font-semibold text-foodgo-red">
                  {accErrors.password}
                </p>
              )}
            </div>

            <button
              type="submit"
              className="w-full h-10 rounded-xl bg-foodgo-red text-pure-white font-bold hover:opacity-95"
            >
              Cấp tài khoản mới
            </button>
          </form>
        </div>
      )}
    </div>
  );
}

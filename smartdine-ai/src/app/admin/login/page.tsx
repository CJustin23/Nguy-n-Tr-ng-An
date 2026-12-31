"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { UtensilsCrossed, Eye, EyeOff, ArrowLeft } from "lucide-react";
import { ALL_INTERNAL_ROLES, getDefaultHomeForRole } from "@/lib/ops-workflow";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

interface LoginFieldErrors {
  email?: string;
  password?: string;
}

function validateLoginFields(emailVal: string, passwordVal: string): LoginFieldErrors {
  const errs: LoginFieldErrors = {};
  const cleanEmail = emailVal.trim();
  if (!cleanEmail) {
    errs.email = "Vui lòng nhập email đăng nhập.";
  } else if (!EMAIL_RE.test(cleanEmail)) {
    errs.email = "Email chưa đúng định dạng (ví dụ: ten@smartdine.vn).";
  }
  if (!passwordVal) {
    errs.password = "Vui lòng nhập mật khẩu.";
  } else if (passwordVal.length < 6) {
    errs.password = "Mật khẩu cần tối thiểu 6 ký tự.";
  }
  return errs;
}

export default function AdminLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<LoginFieldErrors>({});
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const clientErrs = validateLoginFields(email, password);
    if (Object.keys(clientErrs).length > 0) {
      setFieldErrors(clientErrs);
      return;
    }
    setFieldErrors({});
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), password }),
      });
      const data = await res.json();
      if (!res.ok) {
        const msg: string = data.error || "Email hoặc mật khẩu chưa chính xác.";
        if (
          msg.toLowerCase().includes("email hoặc mật khẩu") ||
          msg.toLowerCase().includes("mật khẩu")
        ) {
          setFieldErrors({ password: msg });
        } else {
          setError(msg);
        }
        return;
      }
      if (!ALL_INTERNAL_ROLES.includes(data.user.role)) {
        setFieldErrors({ email: "Tài khoản này không có quyền vào hệ thống nội bộ." });
        return;
      }
      router.push(getDefaultHomeForRole(data.user.role));
    } catch {
      setError("Không thể kết nối máy chủ. Vui lòng thử lại.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F7F8FA] flex items-center justify-center p-4">
      <div className="w-full max-w-[420px] rounded-3xl bg-pure-white border border-[#E8ECF0] shadow-sm p-6 sm:p-7 space-y-5">
        <div className="text-center space-y-2">
          <div className="w-12 h-12 rounded-2xl bg-foodgo-red text-pure-white flex items-center justify-center mx-auto">
            <UtensilsCrossed className="w-6 h-6" />
          </div>
          <h1 className="text-xl font-bold text-[#0F172A]">Đăng nhập SmartDine</h1>
          <p className="text-xs text-[#64748B]">
            Hệ thống tự động chuyển vào đúng màn hình làm việc theo vai trò của bạn
          </p>
        </div>

        <form noValidate onSubmit={handleSubmit} className="space-y-3.5 text-xs">
          <div>
            <label htmlFor="login-email" className="block font-semibold text-[#334155] mb-1">
              Email
            </label>
            <input
              id="login-email"
              type="email"
              autoComplete="email"
              value={email}
              aria-invalid={Boolean(fieldErrors.email)}
              onChange={(e) => {
                setEmail(e.target.value);
                if (fieldErrors.email) {
                  setFieldErrors((prev) => ({ ...prev, email: undefined }));
                }
                if (error) setError(null);
              }}
              placeholder="Nhập email được cấp"
              className={`w-full h-11 px-3.5 rounded-xl border focus:outline-none transition-colors ${
                fieldErrors.email
                  ? "border-foodgo-red bg-[#FFF8F8] focus:border-foodgo-red"
                  : "border-[#E2E8F0] focus:border-foodgo-red"
              }`}
            />
            {fieldErrors.email && (
              <p role="alert" className="mt-1 text-[11px] font-semibold text-foodgo-red">
                {fieldErrors.email}
              </p>
            )}
          </div>

          <div>
            <label htmlFor="login-password" className="block font-semibold text-[#334155] mb-1">
              Mật khẩu
            </label>
            <div className="relative">
              <input
                id="login-password"
                type={showPass ? "text" : "password"}
                autoComplete="current-password"
                value={password}
                aria-invalid={Boolean(fieldErrors.password)}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (fieldErrors.password) {
                    setFieldErrors((prev) => ({ ...prev, password: undefined }));
                  }
                  if (error) setError(null);
                }}
                placeholder="Nhập mật khẩu"
                className={`w-full h-11 pl-3.5 pr-10 rounded-xl border focus:outline-none transition-colors ${
                  fieldErrors.password
                    ? "border-foodgo-red bg-[#FFF8F8] focus:border-foodgo-red"
                    : "border-[#E2E8F0] focus:border-foodgo-red"
                }`}
              />
              <button
                type="button"
                aria-label={showPass ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                onClick={() => setShowPass((v) => !v)}
                className="absolute right-2 top-1/2 -translate-y-1/2 p-2 text-[#64748B]"
              >
                {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            {fieldErrors.password && (
              <p role="alert" className="mt-1 text-[11px] font-semibold text-foodgo-red">
                {fieldErrors.password}
              </p>
            )}
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-xl bg-[#FEF2F2] border border-[#FECACA] p-3 text-xs font-semibold text-foodgo-red"
            >
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full h-11 rounded-xl bg-foodgo-red text-pure-white text-sm font-bold hover:opacity-95 disabled:opacity-50"
          >
            {loading ? "Đang đăng nhập..." : "Đăng nhập"}
          </button>

          <p className="text-center text-[11px] text-[#64748B]">
            Tài khoản nội bộ chỉ do <strong>Admin</strong> cấp mới trong mục Nhân sự.
          </p>
        </form>

        <div className="text-center">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#64748B] hover:text-[#0F172A]"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Quay lại Website
          </Link>
        </div>
      </div>
    </div>
  );
}

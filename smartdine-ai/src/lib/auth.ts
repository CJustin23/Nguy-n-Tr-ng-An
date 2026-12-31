import bcrypt from "bcryptjs";
import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { prisma } from "@/lib/db";

export type UserRole =
  | "GUEST"
  | "CUSTOMER"
  | "RECEPTION"
  | "STAFF"
  | "CHEF"
  | "CASHIER"
  | "WAREHOUSE"
  | "MANAGER"
  | "ADMIN";

export const INTERNAL_ROLES: UserRole[] = [
  "ADMIN",
  "MANAGER",
  "RECEPTION",
  "STAFF",
  "CHEF",
  "CASHIER",
  "WAREHOUSE",
];

const DEMO_INTERNAL_ACCOUNTS: {
  email: string;
  fullName: string;
  phone: string;
  role: UserRole;
  defaultPass: string;
}[] = [
  {
    email: "quanly@smartdine.vn",
    fullName: "Quản lý Chi nhánh CS1",
    phone: "0909555111",
    role: "MANAGER",
    defaultPass: "Staff1234!",
  },
  {
    email: "letan@smartdine.vn",
    fullName: "Lễ tân Sảnh CS1",
    phone: "0909555222",
    role: "RECEPTION",
    defaultPass: "Staff1234!",
  },
  {
    email: "thungan@smartdine.vn",
    fullName: "Thu ngân Quầy POS",
    phone: "0909555333",
    role: "CASHIER",
    defaultPass: "Staff1234!",
  },
  {
    email: "kho@smartdine.vn",
    fullName: "Thủ kho Chi nhánh",
    phone: "0909555444",
    role: "WAREHOUSE",
    defaultPass: "Staff1234!",
  },
];

export async function ensureDemoRoleAccountIfNeeded(email: string) {
  const clean = email.trim().toLowerCase();
  const spec = DEMO_INTERNAL_ACCOUNTS.find((a) => a.email === clean);
  if (!spec) return;
  const existing = await prisma.user.findUnique({ where: { email: clean } });
  if (existing) return;
  const passwordHash = await bcrypt.hash(spec.defaultPass, 10);
  await prisma.user.create({
    data: {
      email: spec.email,
      fullName: spec.fullName,
      phone: spec.phone,
      role: spec.role,
      passwordHash,
    },
  });
}

export interface SessionPayload {
  userId: number;
  email: string;
  role: UserRole;
  fullName: string;
  branchCode: string;
}

export const SESSION_COOKIE_NAME = "smartdine_session";
const MAX_FAILED_ATTEMPTS = 5;
const LOCK_DURATION_MS = 15 * 60 * 1000;

export class AuthError extends Error {
  statusCode: number;
  constructor(message: string, statusCode = 401) {
    super(message);
    this.name = "AuthError";
    this.statusCode = statusCode;
  }
}

function getJwtSecret(): Uint8Array {
  const secret = process.env.JWT_SECRET?.trim();
  if (!secret) {
    throw new Error("Thiếu biến môi trường JWT_SECRET.");
  }
  return new TextEncoder().encode(secret);
}

export async function hashPassword(plain: string): Promise<string> {
  return bcrypt.hash(plain, 10);
}

export async function verifyPassword(plain: string, hash: string): Promise<boolean> {
  return bcrypt.compare(plain, hash);
}

export async function signSessionToken(payload: SessionPayload): Promise<string> {
  const ttl = INTERNAL_ROLES.includes(payload.role) ? "30m" : "2h";
  return new SignJWT({ ...payload })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(ttl)
    .sign(getJwtSecret());
}

export async function verifySessionToken(token: string): Promise<SessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getJwtSecret());
    return {
      userId: Number(payload.userId),
      email: String(payload.email),
      role: String(payload.role) as UserRole,
      fullName: String(payload.fullName),
      branchCode: String(payload.branchCode || "CS1"),
    };
  } catch {
    return null;
  }
}

export function hasRequiredRole(userRole: string | undefined, allowed: UserRole[]): boolean {
  if (!userRole) return false;
  return allowed.includes(userRole as UserRole);
}

export async function authenticateUser(email: string, password: string) {
  const cleanEmail = email.trim().toLowerCase();
  await ensureDemoRoleAccountIfNeeded(cleanEmail);
  const user = await prisma.user.findUnique({ where: { email: cleanEmail } });
  if (!user) {
    throw new AuthError("Email hoặc mật khẩu không chính xác.", 401);
  }

  const now = new Date();
  if (user.lockedUntil && user.lockedUntil > now) {
    if (user.lockedUntil.getFullYear() >= 2090) {
      throw new AuthError(
        "Tài khoản đã bị khóa hoặc nhân sự đã ngưng hoạt động. Vui lòng liên hệ Quản lý.",
        403
      );
    }
    const minsLeft = Math.ceil((user.lockedUntil.getTime() - now.getTime()) / 60000);
    throw new AuthError(
      `Tài khoản đang bị tạm khóa do nhập sai quá 5 lần. Vui lòng thử lại sau ${minsLeft} phút.`,
      429
    );
  }

  const ok = await verifyPassword(password, user.passwordHash);
  if (!ok) {
    const attempts = user.failedLoginAttempts + 1;
    const lockedUntil =
      attempts >= MAX_FAILED_ATTEMPTS ? new Date(now.getTime() + LOCK_DURATION_MS) : null;
    await prisma.user.update({
      where: { id: user.id },
      data: {
        failedLoginAttempts: attempts,
        lockedUntil,
      },
    });
    if (lockedUntil) {
      throw new AuthError(
        "Bạn đã nhập sai mật khẩu 5 lần liên tiếp. Tài khoản bị khóa tạm thời 15 phút.",
        429
      );
    }
    throw new AuthError("Email hoặc mật khẩu không chính xác.", 401);
  }

  if (user.failedLoginAttempts > 0 || user.lockedUntil) {
    await prisma.user.update({
      where: { id: user.id },
      data: { failedLoginAttempts: 0, lockedUntil: null },
    });
  }

  return {
    id: user.id,
    email: user.email,
    fullName: user.fullName,
    phone: user.phone,
    role: user.role as UserRole,
  };
}

export async function getCurrentSession(): Promise<SessionPayload | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;
  return verifySessionToken(token);
}

export async function requireSessionRole(allowed: UserRole[]): Promise<SessionPayload> {
  const session = await getCurrentSession();
  if (!session) {
    throw new AuthError("Vui lòng đăng nhập để thực hiện thao tác này.", 401);
  }
  if (!hasRequiredRole(session.role, allowed)) {
    throw new AuthError("Bạn không có quyền thực hiện chức năng này.", 403);
  }
  return session;
}

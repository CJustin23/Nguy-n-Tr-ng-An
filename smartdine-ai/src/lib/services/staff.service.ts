import { prisma } from "@/lib/db";
import { hashPassword, INTERNAL_ROLES } from "@/lib/auth";
import { ensureInitialCmsData } from "@/lib/services/site-config.service";

export type ManagedAccountRole =
  | "ADMIN"
  | "MANAGER"
  | "RECEPTION"
  | "STAFF"
  | "CHEF"
  | "CASHIER"
  | "WAREHOUSE";

export async function listStaffAndAccounts() {
  await ensureInitialCmsData();
  const [staffMembers, internalUsers] = await Promise.all([
    prisma.staffMember.findMany({
      orderBy: [{ displayOrder: "asc" }, { id: "asc" }],
      include: {
        user: { select: { id: true, email: true, role: true } },
      },
    }),
    prisma.user.findMany({
      where: { role: { in: [...INTERNAL_ROLES] } },
      orderBy: [{ role: "asc" }, { id: "asc" }],
      select: {
        id: true,
        fullName: true,
        email: true,
        phone: true,
        role: true,
        failedLoginAttempts: true,
        lockedUntil: true,
        createdAt: true,
      },
    }),
  ]);

  return { staffMembers, internalUsers };
}

const INACTIVE_LOCK_DATE = new Date("2099-01-01T00:00:00.000Z");

export async function upsertStaffMember(data: {
  id?: number;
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
}) {
  const cleanEmail = data.email.trim().toLowerCase();
  const payload = {
    fullName: data.fullName.trim(),
    roleTitle: data.roleTitle.trim(),
    department: data.department,
    specialty: data.specialty.trim(),
    experienceYears: data.experienceYears,
    phone: data.phone.trim(),
    email: cleanEmail,
    avatarUrl: data.avatarUrl.trim() || "/images/avatar-an.jpg",
    bio: data.bio.trim(),
    shift: data.shift.trim() || "09:00 – 22:00",
    status: data.status,
    showOnWeb: data.showOnWeb,
    displayOrder: data.displayOrder,
  };

  return prisma.$transaction(async (tx) => {
    const existingStaff = data.id
      ? await tx.staffMember.findUnique({ where: { id: data.id } })
      : null;

    let targetUser = cleanEmail
      ? await tx.user.findUnique({ where: { email: cleanEmail } })
      : null;
    if (!targetUser && existingStaff?.userId) {
      targetUser = await tx.user.findUnique({ where: { id: existingStaff.userId } });
    }

    let linkedUserId: number | undefined;
    if (targetUser) {
      const owner = await tx.staffMember.findUnique({ where: { userId: targetUser.id } });
      if (!owner || (data.id && owner.id === data.id)) {
        linkedUserId = targetUser.id;
      }
    }

    const saved = data.id
      ? await tx.staffMember.update({
          where: { id: data.id },
          data: {
            ...payload,
            ...(linkedUserId !== undefined ? { userId: linkedUserId } : {}),
          },
        })
      : await tx.staffMember.create({
          data: {
            ...payload,
            ...(linkedUserId !== undefined ? { userId: linkedUserId } : {}),
          },
        });

    if (targetUser && targetUser.role !== "ADMIN") {
      if (data.status === "INACTIVE") {
        await tx.user.update({
          where: { id: targetUser.id },
          data: { lockedUntil: INACTIVE_LOCK_DATE },
        });
      } else if (
        data.status === "ACTIVE" &&
        targetUser.lockedUntil &&
        targetUser.lockedUntil.getFullYear() >= 2090
      ) {
        await tx.user.update({
          where: { id: targetUser.id },
          data: { lockedUntil: null, failedLoginAttempts: 0 },
        });
      }
    }

    return saved;
  });
}

export async function deleteStaffMember(id: number) {
  return prisma.staffMember.delete({ where: { id } });
}

export async function createInternalAccount(input: {
  fullName: string;
  email: string;
  phone: string;
  password: string;
  role: ManagedAccountRole;
}) {
  const cleanEmail = input.email.trim().toLowerCase();
  const existing = await prisma.user.findUnique({ where: { email: cleanEmail } });
  if (existing) {
    throw new Error("Email này đã tồn tại trong hệ thống.");
  }
  if (input.password.length < 6) {
    throw new Error("Mật khẩu phải có ít nhất 6 ký tự.");
  }

  const passwordHash = await hashPassword(input.password);
  const created = await prisma.user.create({
    data: {
      fullName: input.fullName.trim(),
      email: cleanEmail,
      phone: input.phone.trim(),
      passwordHash,
      role: input.role,
    },
    select: {
      id: true,
      fullName: true,
      email: true,
      phone: true,
      role: true,
      failedLoginAttempts: true,
      lockedUntil: true,
      createdAt: true,
    },
  });

  const matchingStaff = await prisma.staffMember.findFirst({
    where: { email: cleanEmail, userId: null },
  });
  if (matchingStaff) {
    await prisma.staffMember.update({
      where: { id: matchingStaff.id },
      data: { userId: created.id },
    });
  }

  return created;
}

export async function updateInternalAccount(
  userId: number,
  actorUserId: number,
  input: {
    fullName?: string;
    phone?: string;
    role?: ManagedAccountRole;
    newPassword?: string;
    unlock?: boolean;
  }
) {
  const target = await prisma.user.findUnique({ where: { id: userId } });
  if (!target || !INTERNAL_ROLES.includes(target.role as ManagedAccountRole)) {
    throw new Error("Không tìm thấy tài khoản nhân viên.");
  }

  if (input.role && input.role !== "ADMIN" && target.role === "ADMIN") {
    if (userId === actorUserId) {
      throw new Error("Không thể tự hạ quyền Quản lý của chính mình.");
    }
    const adminCount = await prisma.user.count({ where: { role: "ADMIN" } });
    if (adminCount <= 1) {
      throw new Error("Hệ thống phải có ít nhất 1 tài khoản Quản lý (ADMIN).");
    }
  }

  const data: Record<string, unknown> = {};
  if (input.fullName?.trim()) data.fullName = input.fullName.trim();
  if (input.phone?.trim()) data.phone = input.phone.trim();
  if (input.role) data.role = input.role;
  if (input.unlock) {
    data.failedLoginAttempts = 0;
    data.lockedUntil = null;
  }
  if (input.newPassword && input.newPassword.trim().length > 0) {
    if (input.newPassword.trim().length < 6) {
      throw new Error("Mật khẩu mới phải có ít nhất 6 ký tự.");
    }
    data.passwordHash = await hashPassword(input.newPassword.trim());
  }

  return prisma.user.update({
    where: { id: userId },
    data,
    select: {
      id: true,
      fullName: true,
      email: true,
      phone: true,
      role: true,
      failedLoginAttempts: true,
      lockedUntil: true,
      createdAt: true,
    },
  });
}

export async function deleteInternalAccount(userId: number, actorUserId: number) {
  if (userId === actorUserId) {
    throw new Error("Không thể tự xóa tài khoản Quản trị đang đăng nhập.");
  }
  const target = await prisma.user.findUnique({ where: { id: userId } });
  if (!target || !INTERNAL_ROLES.includes(target.role as ManagedAccountRole)) {
    throw new Error("Không tìm thấy tài khoản nhân viên.");
  }
  if (target.role === "ADMIN") {
    const adminCount = await prisma.user.count({ where: { role: "ADMIN" } });
    if (adminCount <= 1) {
      throw new Error("Không thể xóa tài khoản ADMIN duy nhất còn lại.");
    }
  }
  await prisma.user.delete({ where: { id: userId } });
  return { ok: true };
}

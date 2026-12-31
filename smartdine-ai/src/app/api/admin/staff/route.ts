import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { AuthError, requireSessionRole } from "@/lib/auth";
import {
  createInternalAccount,
  listStaffAndAccounts,
  upsertStaffMember,
} from "@/lib/services/staff.service";

const chefStaffSchema = z.object({
  kind: z.literal("CHEF_STAFF"),
  id: z.number().int().positive().optional(),
  fullName: z.string().min(2).max(120),
  roleTitle: z.string().min(2).max(120),
  department: z.enum(["CHEF", "SERVICE", "MANAGER"]),
  specialty: z.string().max(240).default(""),
  experienceYears: z.number().int().min(0).max(60).default(3),
  phone: z.string().max(30).default(""),
  email: z.string().max(120).default(""),
  avatarUrl: z.string().max(400).default("/images/avatar-an.jpg"),
  bio: z.string().max(1000).default(""),
  shift: z.string().max(80).default("09:00 – 22:00"),
  status: z.enum(["ACTIVE", "ON_LEAVE", "INACTIVE"]).default("ACTIVE"),
  showOnWeb: z.boolean().default(true),
  displayOrder: z.number().int().min(0).max(999).default(10),
});

const accountSchema = z.object({
  kind: z.literal("ACCOUNT"),
  fullName: z.string().min(2).max(120),
  email: z.string().email(),
  phone: z.string().min(9).max(20),
  password: z.string().min(6).max(100),
  role: z.enum(["ADMIN", "MANAGER", "RECEPTION", "STAFF", "CHEF", "CASHIER", "WAREHOUSE"]),
});

const postSchema = z.discriminatedUnion("kind", [chefStaffSchema, accountSchema]);

export async function GET() {
  try {
    await requireSessionRole(["ADMIN"]);
    const data = await listStaffAndAccounts();
    return NextResponse.json({
      staffMembers: data.staffMembers,
      internalUsers: data.internalUsers,
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    return NextResponse.json({ error: "Không thể tải danh sách nhân sự" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    await requireSessionRole(["ADMIN"]);
    const body = await request.json();
    const parsed = postSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Dữ liệu nhân sự chưa hợp lệ.", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    if (parsed.data.kind === "CHEF_STAFF") {
      const { kind: _k, ...rest } = parsed.data;
      void _k;
      const member = await upsertStaffMember(rest);
      return NextResponse.json({ member }, { status: 201 });
    }

    const account = await createInternalAccount({
      fullName: parsed.data.fullName,
      email: parsed.data.email,
      phone: parsed.data.phone,
      password: parsed.data.password,
      role: parsed.data.role,
    });
    return NextResponse.json({ account }, { status: 201 });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Không thể lưu nhân sự" },
      { status: 400 }
    );
  }
}

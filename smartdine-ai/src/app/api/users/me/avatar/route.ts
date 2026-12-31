import { NextRequest, NextResponse } from "next/server";
import { getCurrentSession } from "@/lib/auth";
import { checkRateLimit } from "@/lib/rate-limit";
import { saveUploadedImage } from "@/lib/upload";
import {
  getDefaultDemoCustomerProfile,
  updateCustomerPreferences,
} from "@/lib/services/profile.service";

export async function POST(request: NextRequest) {
  const ip = request.headers.get("x-forwarded-for") ?? "local";
  const rl = checkRateLimit(`avatar:upload:${ip}`, 10, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: `Bạn đổi ảnh quá nhanh. Vui lòng thử lại sau ${rl.retryAfterSec} giây.` },
      { status: 429 }
    );
  }

  try {
    const session = await getCurrentSession();
    const targetUserId =
      session?.role === "CUSTOMER"
        ? session.userId
        : (await getDefaultDemoCustomerProfile())?.id;

    if (!targetUserId) {
      return NextResponse.json({ error: "Không tìm thấy hồ sơ khách hàng." }, { status: 404 });
    }

    const form = await request.formData();
    const file = form.get("file");
    if (!file || typeof file === "string") {
      return NextResponse.json({ error: "Vui lòng chọn tệp ảnh đại diện." }, { status: 400 });
    }

    const saved = await saveUploadedImage(file);
    const profile = await updateCustomerPreferences(targetUserId, { avatarUrl: saved.url });
    return NextResponse.json({ avatarUrl: saved.url, profile }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Không thể tải ảnh đại diện lên máy chủ." },
      { status: 400 }
    );
  }
}

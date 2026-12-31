import { NextRequest, NextResponse } from "next/server";
import { getCurrentSession } from "@/lib/auth";
import { checkRateLimit } from "@/lib/rate-limit";
import { parseNaturalOrder } from "@/lib/ai/orchestrator";
import { getDefaultDemoCustomerProfile } from "@/lib/services/profile.service";

export async function POST(request: NextRequest) {
  const ip = request.headers.get("x-forwarded-for") ?? "local";
  const rl = checkRateLimit(`ai:parse:${ip}`, 15, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: `Bạn đang gửi yêu cầu AI quá nhanh. Vui lòng thử lại sau ${rl.retryAfterSec} giây.` },
      { status: 429 }
    );
  }

  try {
    const body = await request.json();
    const session = await getCurrentSession();
    // Prevent IDOR: never trust an arbitrary client-supplied userId from the request body.
    // Bind authenticated CUSTOMER sessions to their own userId; otherwise use the demo customer profile.
    let resolvedUserId: number | undefined;
    if (session?.role === "CUSTOMER") {
      resolvedUserId = session.userId;
    } else {
      const demo = await getDefaultDemoCustomerProfile();
      resolvedUserId = demo?.id;
    }
    const result = await parseNaturalOrder({ ...body, userId: resolvedUserId });
    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Trợ lý AI đang bận, vui lòng chọn món thủ công." },
      { status: 400 }
    );
  }
}

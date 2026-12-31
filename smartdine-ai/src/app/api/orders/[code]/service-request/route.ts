import { NextRequest, NextResponse } from "next/server";
import { addTableServiceRequest } from "@/lib/services/order.service";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ code: string }> }
) {
  try {
    const { code } = await context.params;
    const body = await request.json();
    const requestText = String(body?.request ?? "").trim();
    const order = await addTableServiceRequest(code, requestText);
    return NextResponse.json({ order });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Không thể gửi yêu cầu phục vụ" },
      { status: 400 }
    );
  }
}

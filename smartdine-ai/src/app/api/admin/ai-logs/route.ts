import { NextRequest, NextResponse } from "next/server";
import { AuthError, requireSessionRole } from "@/lib/auth";
import { listAiLogs } from "@/lib/services/admin.service";

export async function GET(request: NextRequest) {
  try {
    await requireSessionRole(["ADMIN"]);
    const featureType = request.nextUrl.searchParams.get("type") ?? undefined;
    const logs = await listAiLogs(featureType);
    return NextResponse.json({ logs });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    return NextResponse.json({ error: "Không thể tải nhật ký AI" }, { status: 500 });
  }
}

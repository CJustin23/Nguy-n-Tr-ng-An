import { NextRequest, NextResponse } from "next/server";
import { AuthError, requireSessionRole } from "@/lib/auth";
import { listAvailableMediaImages, saveUploadedImage } from "@/lib/upload";

export async function GET() {
  try {
    await requireSessionRole(["ADMIN"]);
    const images = await listAvailableMediaImages();
    return NextResponse.json({ images });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    return NextResponse.json({ error: "Không thể tải thư viện ảnh" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    await requireSessionRole(["ADMIN"]);
    const formData = await request.formData();
    const file = formData.get("file");
    if (!file || typeof file === "string") {
      return NextResponse.json({ error: "Thiếu tệp ảnh tải lên." }, { status: 400 });
    }
    const saved = await saveUploadedImage(file);
    return NextResponse.json(saved, { status: 201 });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Tải ảnh thất bại" },
      { status: 400 }
    );
  }
}

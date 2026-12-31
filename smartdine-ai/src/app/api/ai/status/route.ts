import { NextResponse } from "next/server";
import { getAiProviderStatus } from "@/lib/ai/provider";
import { ensureRuntimeAiConfigLoaded } from "@/lib/ai/runtime-config";

export async function GET() {
  await ensureRuntimeAiConfigLoaded();
  return NextResponse.json(getAiProviderStatus());
}

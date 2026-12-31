import { NextResponse } from "next/server";
import { getPublicSiteConfig } from "@/lib/services/site-config.service";

export const dynamic = "force-dynamic";

export async function GET() {
  const config = await getPublicSiteConfig();
  return NextResponse.json(config);
}

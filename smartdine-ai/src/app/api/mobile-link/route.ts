import os from "os";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const VIRTUAL_NAME_RE = /(vethernet|vmware|virtualbox|vbox|wsl|hyper-v|loopback|tailscale|docker|hamachi)/i;
const PREFERRED_NAME_RE = /(wi-?fi|wlan|ethernet|en0|eth0)/i;

function isPrivateIpv4(addr: string): boolean {
  return (
    addr.startsWith("192.168.") ||
    addr.startsWith("10.") ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(addr)
  );
}

function detectLanIp(): string {
  const override = process.env.MOBILE_LAN_IP?.trim();
  if (override) return override;

  const nets = os.networkInterfaces();
  const candidates: { name: string; address: string; score: number }[] = [];

  for (const [name, entries] of Object.entries(nets)) {
    if (!entries) continue;
    for (const net of entries) {
      if (net.family !== "IPv4" || net.internal) continue;
      if (net.address.startsWith("169.254.")) continue;

      let score = 0;
      if (isPrivateIpv4(net.address)) score += 10;
      if (PREFERRED_NAME_RE.test(name)) score += 20;
      if (VIRTUAL_NAME_RE.test(name)) score -= 25;
      if (net.address.startsWith("192.168.")) score += 5;

      candidates.push({ name, address: net.address, score });
    }
  }

  candidates.sort((a, b) => b.score - a.score);
  return candidates[0]?.address ?? "127.0.0.1";
}

export async function GET() {
  const expoPort = Number(process.env.MOBILE_EXPO_PORT ?? 8081) || 8081;
  const apiPort = Number(process.env.PORT ?? 3000) || 3000;
  const lanIp = detectLanIp();
  const expoUrl = process.env.MOBILE_EXPO_URL?.trim() || `exp://${lanIp}:${expoPort}`;
  const apiBaseUrl = `http://${lanIp}:${apiPort}`;

  return NextResponse.json({
    lanIp,
    expoPort,
    apiPort,
    expoUrl,
    apiBaseUrl,
  });
}

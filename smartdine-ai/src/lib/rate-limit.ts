// Sliding-window in-memory rate limiter (SEC-04: 15 req/min/IP for AI endpoints)

const buckets = new Map<string, number[]>();

export function checkRateLimit(
  key: string,
  maxRequests = 15,
  windowMs = 60_000,
  now = Date.now()
): { allowed: boolean; remaining: number; retryAfterSec: number } {
  const cutoff = now - windowMs;
  const timestamps = (buckets.get(key) ?? []).filter((t) => t > cutoff);

  if (timestamps.length >= maxRequests) {
    const oldest = timestamps[0];
    const retryAfterSec = Math.max(1, Math.ceil((oldest + windowMs - now) / 1000));
    buckets.set(key, timestamps);
    return { allowed: false, remaining: 0, retryAfterSec };
  }

  timestamps.push(now);
  buckets.set(key, timestamps);
  return { allowed: true, remaining: maxRequests - timestamps.length, retryAfterSec: 0 };
}

export function resetRateLimits() {
  buckets.clear();
}

import { Ratelimit } from "@upstash/ratelimit";
import { getRedis, reportRedisFailure } from "./redis";

function getClientIP(headers: Headers): string {
  const forwarded = headers.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0]?.trim() ?? "anonymous";
  }
  const realIp = headers.get("x-real-ip");
  return realIp ?? "anonymous";
}

const limits = { recommend: 10, refine: 20 };
type Route = keyof typeof limits;
const limiters: Partial<Record<Route, Ratelimit>> = {};
const WINDOW_MS = 60_000;
const MAX_BUCKETS = 10_000;
const buckets = new Map<string, number[]>();

// Per-process sliding window. Keep buckets ordered by last accepted request
// so expired entries can be reclaimed without scanning every IP.
function allowLocally(id: string, limit: number): boolean {
  const now = Date.now();
  const cutoff = now - WINDOW_MS;
  for (const [key, times] of buckets) {
    if (times[times.length - 1] > cutoff) break;
    buckets.delete(key);
  }
  const recent = (buckets.get(id) ?? []).filter((time) => time > cutoff);
  if (recent.length >= limit) return false;
  buckets.delete(id);
  if (buckets.size >= MAX_BUCKETS) return false;
  recent.push(now);
  buckets.set(id, recent);
  return true;
}

async function checkLimit(route: Route, headers: Headers) {
  const id = `${route}:${getClientIP(headers)}`;
  const redis = getRedis("limit");
  if (redis) {
    try {
      const limiter = limiters[route] ??= new Ratelimit({
        redis,
        limiter: Ratelimit.slidingWindow(limits[route], "1 m"),
        analytics: true,
        // Use the Redis request deadline instead of the SDK's allow-on-timeout.
        timeout: 0,
      });
      const result = await limiter.limit(id);
      return result.success ? { success: true } : { success: false, status: 429 };
    } catch (error) {
      reportRedisFailure(error, "limit");
    }
  }
  return allowLocally(id, limits[route])
    ? { success: true }
    : { success: false, status: 429 };
}

export function checkRecommendRateLimit(headers: Headers) {
  return checkLimit("recommend", headers);
}

export function checkRefineRateLimit(headers: Headers) {
  return checkLimit("refine", headers);
}

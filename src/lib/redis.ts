import { Redis } from "@upstash/redis";

type Purpose = "cache" | "limit";
const clients: Partial<Record<Purpose, Redis>> = {};
const retryAfter = { cache: 0, limit: 0 };
const BACKOFF_MS = 30_000;

// Avoid logging credentials, request bodies or cache keys from SDK errors.
export function reportRedisFailure(error: unknown, purpose: Purpose = "cache") {
  const now = Date.now();
  if (now < retryAfter[purpose]) return;
  retryAfter[purpose] = now + BACKOFF_MS;
  // A failed limiter runs before cache access. Skip further network calls,
  // but never let a cache error disable the distributed limiter.
  if (purpose === "limit") retryAfter.cache = retryAfter.limit;
  const cause = error instanceof Error ? error.cause : null;
  const reason = cause && typeof cause === "object" && "code" in cause
    ? cause.code
    : error instanceof Error ? error.name : "unknown";
  console.warn(`[Redis] ${purpose} unavailable (${reason}). Retrying in 30s.`);
}

export function getRedis(purpose: Purpose = "cache"): Redis | null {
  if (Date.now() < retryAfter[purpose]) return null;
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) return null;
  try {
    return clients[purpose] ??= new Redis({
      url,
      token,
      retry: { retries: 0 },
      signal: () => AbortSignal.timeout(1500),
      // Cache readers parse JSON themselves. The limiter needs decoded results.
      automaticDeserialization: purpose === "limit",
    });
  } catch (error) {
    reportRedisFailure(error, purpose);
    return null;
  }
}

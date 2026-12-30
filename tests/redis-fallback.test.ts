// pnpm exec tsc tests/redis-fallback.test.ts --outDir node_modules/.cache/redis-tests --target es2022 --module commonjs --skipLibCheck && node node_modules/.cache/redis-tests/tests/redis-fallback.test.js
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { checkRecommendRateLimit, checkRefineRateLimit } from "../src/lib/ratelimit";
import { getRedis, reportRedisFailure } from "../src/lib/redis";

test("Redis outage, per-IP limits, expiration and recovery", async (t) => {
  process.env.UPSTASH_REDIS_REST_URL = "https://test.invalid";
  process.env.UPSTASH_REDIS_REST_TOKEN = "test";
  let now = Date.now();
  t.mock.method(Date, "now", () => now);
  const request = t.mock.method(globalThis, "fetch", async () => {
    throw new Error("offline");
  });
  const ip = new Headers({ "x-real-ip": "192.0.2.1" });
  for (const [check, count] of [
    [checkRecommendRateLimit, 10],
    [checkRefineRateLimit, 20],
  ] as const) {
    for (let i = 0; i < count; i++) assert.ok((await check(ip)).success);
    assert.deepEqual(await check(ip), { success: false, status: 429 });
    assert.ok((await check(new Headers({ "x-real-ip": "192.0.2.2" }))).success);
  }
  assert.equal(request.mock.callCount(), 1);
  assert.equal(getRedis(), null);
  now += 30_001;
  assert.ok(getRedis());
  assert.equal((await checkRecommendRateLimit(ip)).success, false);
  assert.equal(request.mock.callCount(), 2);
  now += 30_001;
  assert.ok((await checkRecommendRateLimit(ip)).success);

  now += 30_001;
  reportRedisFailure(new Error("cache only"));
  assert.equal(getRedis(), null);
  assert.ok(getRedis("limit"));
  request.mock.mockImplementation(async () =>
    Response.json([{ result: 0 }])
  );
  now += 30_001;
  assert.equal(await getRedis()?.get("test"), 0);

  // A healthy Redis denial must never be retried against a fresh local bucket.
  request.mock.mockImplementation(async () =>
    Response.json([{ result: [-1, 10] }])
  );
  const fresh = new Headers({ "x-real-ip": "192.0.2.3" });
  assert.deepEqual(await checkRecommendRateLimit(fresh), { success: false, status: 429 });
});

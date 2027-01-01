import { test } from "node:test";
import { strict as assert } from "node:assert";
import {
  allocate,
  blank,
  summarize,
  uniqueRows,
} from "../src/lib/personalization";
import { type Activity } from "../src/lib/tracking";
function activity(id: string, changes: Partial<Activity> = {}): Activity {
  return {
    id,
    media_id: id,
    kind: "completed",
    media_type: "movie",
    recorded_at: "2027-01-01T01:00:00Z",
    experienced_on: "2027-01-01",
    source: "quick_log",
    request_id: id,
    title: id,
    poster: null,
    runtime_minutes: null,
    season: null,
    episode: null,
    rating: null,
    note: null,
    ...changes,
  };
}
test("monthly counts follow local experience dates, excluding bulk, future and undated history", () => {
  const data = summarize(
    [
      activity("a", { rating: 1 }),
      activity("b", { kind: "rewatch" }),
      activity("c", {
        kind: "caught_up",
        episode: 2,
        season: 1,
        media_type: "tv",
        experienced_on: null,
      }),
      activity("d", { experienced_on: null }),
      activity("e", { experienced_on: "2026-12-31" }),
      activity("f", { experienced_on: "2027-01-02" }),
      activity("g", { media_type: "book" }),
      activity("h", {
        kind: "episode",
        media_type: "tv",
        episode: 1,
        season: 1,
      }),
    ],
    "2027-01-01",
  );
  assert.deepEqual(data.month, {
    movies: 2,
    books: 1,
    episodes: 1,
    days: 1,
    total: 4,
    other: 0,
  });
  assert.equal(data.seed?.externalId, "b");
  assert.equal(data.ongoing.length, 2);
});
test("only unstarted saves at least 30 days old resurface", () => {
  const old = {
    kind: "saved",
    recorded_at: "2026-12-02T00:00:00Z",
    experienced_on: null,
  } as const;
  const data = summarize(
    [
      activity("a", { kind: "started" }),
      activity("a", old),
      activity("b", old),
      activity("c", { ...old, recorded_at: "2026-12-15T00:00:00Z" }),
    ],
    "2027-01-01",
  );
  assert.deepEqual(
    data.forgotten.map((i) => i.title),
    ["b"],
  );
  assert.equal(data.seed, null);
});
test("recommendations reserve each format and provider ID once and releases stay in date order", () => {
  const t = (id: string, release?: string) => ({
    title: id,
    type: "movie" as const,
    externalId: id,
    release,
  });
  const pool = {
    ...blank,
    gems: [t("1"), t("2"), t("3")],
    upcoming: [
      t("4", "2027-01-05"),
      t("5", "2027-01-03"),
      t("6", "2026-12-31"),
    ],
    popular: [t("7")],
  };
  const result = allocate(
    pool,
    [t("1"), t("2"), t("2"), { ...t("1"), type: "tv" }],
    ["movie:1"],
    "2027-01-01",
  );
  assert.deepEqual(
    result.matches.map((i) => i.title),
    ["2", "1"],
  );
  assert.deepEqual(
    result.gems.map((i) => i.title),
    ["3"],
  );
  assert.deepEqual(
    result.upcoming.map((i) => i.title),
    ["5", "4"],
  );
  assert.equal(result.popular.length, 0);
  assert.equal(allocate(pool, [], [], "2027-01-01").popular.length, 1);
  assert.deepEqual(
    uniqueRows([
      [{ type: "tv", id: "1" }],
      [
        { type: "tv", id: "1" },
        { type: "movie", id: "1" },
      ],
    ])[1],
    [{ type: "movie", id: "1" }],
  );
});
test("the release calendar balances formats without leaving empty slots", () => {
  const shows = Array.from({ length: 12 }, (_, n) => ({
    type: "tv" as const,
    title: String(n),
    externalId: String(n),
    release: "2027-01-02",
  }));
  const movies = shows
    .slice(0, 3)
    .map((i) => ({ ...i, type: "movie" as const, release: "2027-01-07" }));
  const { upcoming } = allocate(
    { ...blank, upcoming: [...shows, ...movies] },
    [],
    ["movie:0"],
    "2027-01-01",
  );
  assert.equal(upcoming.length, 10);
  assert.deepEqual(
    upcoming.slice(8).map((i) => i.type),
    ["movie", "movie"],
  );
});

test("activity strip includes leap day once and skips future, saved and undated entries", () => {
  const data = summarize(
    [
      activity("a", { experienced_on: "2028-02-29" }),
      activity("b", { experienced_on: "2028-02-29" }),
      activity("c", { experienced_on: "2028-02-10", kind: "saved" }),
      activity("d", { experienced_on: null }),
    ],
    "2028-02-29",
  );
  assert.equal(data.activeDays.length, 29);
  assert.equal(data.activeDays[28], true);
  assert.equal(data.activeDays.filter(Boolean).length, 1);
  assert.equal(
    summarize([activity("a", { experienced_on: "2028-02-29" })], "2028-02-28")
      .activeDays[28],
    false,
  );
});

import { test } from "node:test";
import { strict as assert } from "node:assert";
import { defaults, settings, summarize, unpack } from "../src/lib/identity";
import type { Activity } from "../src/lib/tracking";
test("Diary preserves dates, counts unique works, distinguishes rewatches from catch-up", () => {
  const base = {
    media_type: "movie",
    media_id: "7",
    kind: "completed",
    experienced_on: "2026-12-31",
  } as Activity;
  const summary = summarize(
    [
      base,
      { ...base, kind: "rewatch", experienced_on: "2027-01-01" },
      { ...base, media_type: "book", experienced_on: null },
      { ...base, media_type: "tv", kind: "caught_up", episode: 1 },
      { ...base, media_type: "tv", kind: "episode", episode: 2 },
      { ...base, kind: "saved", media_id: "9" },
      { ...base, kind: "started", media_id: "10" },
    ],
    { "movie:7": ["Drama", "Drama"], "tv:7": ["Drama"] },
  );
  assert.deepEqual(summary.totals, {
    titles: 3,
    books: 1,
    episodes: 2,
    days: 2,
  });
  assert.equal(summary.undated, 2);
  assert.deepEqual(summary.genres, [["Drama", 2]]);
  assert.equal(summary.days.get("2026-12-31")?.length, 2);
});
test("Profile payloads exclude notes, duplicate pins and unsafe covers", () => {
  const pin = {
    key: "book:7",
    title: "Book",
    poster: "https://unknown.test/image",
    note: "private",
  };
  assert.deepEqual(unpack([]), defaults);
  assert.deepEqual(settings.parse({ ...defaults, pins: [pin] }).pins, [
    { key: "book:7", title: "Book", poster: null },
  ]);
  assert(!settings.safeParse({ ...defaults, pins: [pin, pin] }).success);
  assert(
    !settings.safeParse({
      ...defaults,
      pins: Array.from({ length: 5 }, (_, i) => ({ ...pin, key: String(i) })),
    }).success,
  );
});
import { cleanGenres, missingGenres, genreKey } from "../src/lib/diary-genres";
test("Only enrich missing completed works once per provider and format", () => {
  const episode = {
    media_type: "tv",
    media_id: "12",
    kind: "episode",
  } as const;
  assert.deepEqual(
    missingGenres(
      [
        episode,
        episode,
        { ...episode, kind: "caught_up" },
        { ...episode, media_type: "movie", kind: "completed" },
        { ...episode, media_id: "7", kind: "saved" },
        { ...episode, media_id: "9", kind: "started" },
        { ...episode, media_id: "bad" },
        { ...episode, media_id: "99", kind: "rewatch" },
      ],
      { "movie:12": ["Drama"] },
    ),
    ["tv:12", "tv:99"],
  );
  assert.deepEqual(
    cleanGenres([
      " Sci-Fi ",
      "Science Fiction",
      "Drama",
      "drama",
      null,
      1,
      " ",
    ]),
    ["Science Fiction", "Drama"],
  );
  assert(genreKey("book:/works/OL123W"));
  assert(!genreKey("book:book-fallback-1"));
  assert(!genreKey("movie:../bad"));
});

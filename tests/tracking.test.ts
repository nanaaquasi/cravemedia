import { test } from "node:test";
import { strict as assert } from "node:assert";
import {
  day,
  selectEpisodes,
  progress,
  highlight,
  type Activity,
} from "../src/lib/tracking";
const episode = (season: number, episode: number) => ({
  season,
  episode,
  minutes: 45,
});
const index = [
  episode(1, 1),
  episode(1, 2),
  episode(2, 1),
  episode(2, 2),
  episode(2, 3),
];
const watched: Activity = {
  id: "one",
  title: "Example",
  poster: null,
  experienced_on: null,
  recorded_at: "2026-12-31T00:00:00Z",
  runtime_minutes: 45,
  rating: null,
  note: null,
  source: "quick_log",
  request_id: "request",
  ...episode(1, 2),
  media_id: "42",
  media_type: "tv",
  kind: "episode",
};
test("a range preserves earlier progress and only selects unwatched episodes", () => {
  assert.deepEqual(selectEpisodes(index, [watched], 1, 1, 2, false), [
    index[0],
  ]);
  assert.deepEqual(
    selectEpisodes(index, [watched], 2, 2, 3, false),
    index.slice(3),
  );
});
test("catch-up includes earlier seasons and stops at the selected episode", () => {
  assert.deepEqual(selectEpisodes(index, [watched], 2, 2, 2, true), [
    index[0],
    index[2],
    index[3],
  ]);
});
test("local dates across year and daylight saving boundaries", () => {
  assert.equal(day(-1, new Date(2027, 0, 1, 0, 5)), "2026-12-31");
  assert.equal(day(-1, new Date(2026, 2, 9, 0, 5)), "2026-03-08");
  assert.equal(day(0, new Date(2026, 11, 31, 23, 55)), "2026-12-31");
});
test("saving never erases progress and unrelated providers stay separate", () => {
  const rows = progress([
    { ...watched, kind: "saved" },
    watched,
    {
      ...watched,
      media_type: "movie",
      kind: "completed",
      episode: null,
      season: null,
    },
  ]);
  assert.equal(rows.size, 2);
  assert.equal(highlight(rows.get("tv:42")), "watching");
  assert.equal(highlight(rows.get("movie:42")), "watched");
});

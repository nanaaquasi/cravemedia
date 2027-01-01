import { test } from "node:test";
import { strict as assert } from "node:assert";
import { groupPicks } from "../src/lib/ask-picks";

const movie = {
  title: "Film",
  type: "movie" as const,
  externalId: "5",
  posterUrl: null,
};
const show = { title: "Series", type: "tv" as const, externalId: "5" };

test("empty results and a lone pick without a cover", () => {
  assert.deepEqual(groupPicks([movie], "book"), { first: undefined, rest: [] });
  assert.deepEqual(groupPicks([movie], "all"), { first: movie, rest: [] });
});
test("format selection respects ranking and preserves the original save list", () => {
  const items = [
    movie,
    show,
    ...Array.from({ length: 20 }, (_, i) => ({
      ...movie,
      externalId: String(100 + i),
    })),
  ];
  assert.deepEqual(groupPicks(items, "tv"), { first: show, rest: [] });
  const { first, rest } = groupPicks(items, "all");
  assert.equal(first, movie);
  assert.equal(rest.length, 21);
  assert.equal(items.length, 22);
  assert.equal(rest[0], show);
});
test("a matching provider title leads without dropping unlinked alternatives", () => {
  const missing = { ...movie, externalId: "movie-fallback-1" };
  assert.deepEqual(groupPicks([missing, show, movie], "all"), {
    first: show,
    rest: [missing, movie],
  });
});

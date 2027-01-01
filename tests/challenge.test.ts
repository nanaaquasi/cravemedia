import { strict as assert } from "node:assert";
import {
  fromHistory,
  normalizeItems,
  makeLink,
  publicScore,
  validSelection,
} from "../src/lib/challenge";
const row = {
  id: "1",
  media_type: "movie",
  media_id: "42",
  title: "Test",
  image_url: "https://example.org/x.jpg",
};
const items = normalizeItems([
  row,
  { ...row, id: "2" },
  { ...row, id: "3", media_type: "tv" },
  { ...row, id: "4", media_id: "movie-fallback-42" },
]);
assert.deepEqual(
  items.map((i) => i.key),
  ["movie:42", "tv:42", "row:4"],
);
assert.equal(items[0].poster, null);
assert.equal(items[2].id, null);
assert.deepEqual(validSelection(items, ["movie:42", "unknown", "movie:42"]), [
  "movie:42",
]);
assert.deepEqual(
  fromHistory(items, [
    { media_type: "tv", media_id: "42", kind: "episode" },
    { media_type: "movie", media_id: "42", kind: "completed" },
  ]),
  ["movie:42"],
);
assert.equal(
  makeLink("https://craveo.app", "anime", 2, 11),
  "https://craveo.app/challenge/anime?beat=2&of=11",
);
assert.equal(publicScore("2", "11", 11), 2);
assert.equal(publicScore("12", "11", 11), null);
assert.equal(publicScore("2", "10", 11), null);

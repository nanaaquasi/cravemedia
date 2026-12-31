import { test } from "node:test";
import { strict as assert } from "node:assert";
import { parseCompactList } from "../src/lib/compact-list";

const movie = ["WALL·E", "Andrew Stanton", 2008, "movie", "A tender robot romance.", ["Animation"], 8.4, 91];
test("compact and named picks retain metadata and order", () => {
  const named = { title: "Arrival", creator: "Denis Villeneuve", year: 2016, type: "movie",
    description: "An emotional puzzle.", genres: ["Drama"], ratingScore: 8, popularityScore: 90 };
  const result = parseCompactList(JSON.stringify({collectionTitle:"Space", items:[movie, named]}));
  assert.equal(result.collectionTitle, "Space");
  assert.deepEqual(Object.values(result.items[0]), movie);
  assert.deepEqual(result.items[1], named);
});

test("skip incomplete rows and reject entirely malformed output", () => {
  assert.equal(parseCompactList(JSON.stringify({items:[movie, movie.slice(1)]})).items.length, 1);
  assert.throws(() => parseCompactList('{"items":[["Title"]]}'));
});

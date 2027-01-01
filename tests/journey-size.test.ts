import { test } from "node:test";
import { strict as assert } from "node:assert";
import { journeyLimit, sequenceStops } from "../src/lib/journey-size";
const entries = Array.from({ length: 12 }, (_, index) => ({
  position: index + 1,
  transitionToNext: "Next",
  type: "movie" as const,
  runtime: "1h 30m",
}));
test("standard journeys, exclusions and similar-to searches stay short", () => {
  for (const q of [
    "Warm romantic films",
    "Give me 20 recommendations",
    "Movies like Star Wars",
    "All movies similar to Marvel",
    "A journey without the MCU",
  ])
    assert.equal(journeyLimit(q), 5);
});
test("named franchise guides can take extra stops", () => {
  for (const q of [
    "Marvel movies leading to Doomsday",
    "Getting into Starwars",
    "MCU in chronological order",
    "Star Wars",
    "Harry Potter reading order",
  ])
    assert.equal(journeyLimit(q), 10);
});
test("normalize the returned journey without mutating the source", () => {
  const result = sequenceStops(entries, 5);
  assert.equal(result.itemCount, 5);
  assert.equal(result.totalRuntimeMinutes, 450);
  assert.equal(result.items[4].transitionToNext, null);
  assert.equal(entries[4].transitionToNext, "Next");
  assert.equal(entries.length, 12);
  assert.equal(sequenceStops(entries, 10).itemCount, 10);
});
test("filtered stops have consecutive positions and no stale transitions", () => {
  const result = sequenceStops([entries[1], entries[3], entries[4]], 5);
  assert.deepEqual(
    result.items.map((i) => i.position),
    [1, 2, 3],
  );
  assert.deepEqual(
    result.items.map((i) => i.transitionToNext),
    [null, "Next", null],
  );
  assert.equal(
    sequenceStops([{ ...entries[0], type: "book", runtime: "300 pages" }], 5)
      .totalRuntimeMinutes,
    undefined,
  );
});

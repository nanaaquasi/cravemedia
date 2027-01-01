import { test } from "node:test";
import { strict as assert } from "node:assert";
import { releaseInRange } from "../src/lib/calendar";
const inFebruary = (date?: string) =>
  releaseInRange(date, "2028-02-01", "2028-02-29");
test("confirmed dates include both month boundaries", () => {
  assert.ok(inFebruary("2028-02-01"));
  assert.ok(inFebruary("2028-02-29"));
});
test("missing or out-of-month episodes stay off the day grid", () => {
  for (const date of [undefined, "", "2028-01-31", "2028-03-01", "2028-02-1"])
    assert.equal(inFebruary(date), false);
});

import { test } from "node:test";
import { strict as assert } from "node:assert";
import { isNewYear } from "../src/lib/new-year";

test("the 2027 theme covers New Year's Eve through the last millisecond of January 7 UTC", () => {
  for (const date of ["2026-12-31T00:00Z", "2027-01-01T00:00Z", "2027-01-07T23:59:59.999Z"]) {
    assert.equal(isNewYear(Date.parse(date)), true);
  }
});
test("the seasonal window expires once and never recurs", () => {
  for (const date of ["2026-12-01", "2027-01-08", "2027-12-31", "2028-01-01"]) {
    assert.equal(isNewYear(Date.parse(date)), false);
  }
});

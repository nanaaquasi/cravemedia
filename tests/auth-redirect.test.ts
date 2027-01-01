import { test } from "node:test";
import { strict as assert } from "node:assert";
import { sanitizeRedirectPath } from "../src/lib/auth-utils";

test("sign-in returns to a local page and preserves tracking filters", () => {
  const target = "/library?tab=history";
  assert.equal(sanitizeRedirectPath(target), target);
  for (const invalid of [
    "//example.invalid",
    "/\\example.invalid",
    "/\t/example.invalid",
    "https://example.invalid",
  ]) {
    assert.equal(sanitizeRedirectPath(invalid), "/profile");
  }
});

import { execFileSync } from "node:child_process";
import { readdirSync } from "node:fs";
import { join } from "node:path";
const out = "node_modules/.cache/craveo-tests";
const specs = readdirSync("tests").filter((name) => name.endsWith(".test.ts"));
const options = { stdio: "inherit" };
execFileSync(
  process.execPath,
  [
    "node_modules/typescript/bin/tsc",
    ...specs.map((name) => join("tests", name)),
    "--outDir",
    out,
    "--target",
    "es2022",
    "--module",
    "commonjs",
    "--skipLibCheck",
  ],
  options,
);
for (const name of specs)
  execFileSync(
    process.execPath,
    [join(out, "tests", name.replace(/\.ts$/, ".js"))],
    options,
  );
execFileSync(
  process.execPath,
  [
    "--test",
    "tests/tracking/migration.test.mjs",
    "tests/tracking/actions.test.mjs",
    "tests/tracking/identity.test.mjs",
  ],
  options,
);

import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fixture, owner, stranger } from "./fixture.mjs";
test("profile publication is section-specific, reversible and owner-only", async (t) => {
  const { db, rows, as } = await fixture();
  t.after(() => db.close());
  await db.exec(
    readFileSync(
      "supabase/migrations/20270102034646_entertainment_identity.sql",
      "utf8",
    ),
  );
  await db.exec(
    readFileSync(
      "supabase/migrations/20270102034730_profile_section_reads.sql",
      "utf8",
    ),
  );
  const read = () => rows("select section from profile_sections");
  await as(owner);
  await db.exec(
    `insert into profile_sections(user_id,section,payload) values ('${owner}','banner','"Aurora"'),('${owner}','pins','[]')`,
  );
  assert.equal((await read()).length, 2);
  await as(stranger);
  assert.deepEqual(await read(), []);
  await assert.rejects(
    db.exec(
      `insert into profile_sections(user_id,section,payload) values ('${owner}','totals','{}')`,
    ),
  );
  await as(owner);
  await db.exec(
    "update profile_sections set published=true where section='pins'",
  );
  await db.exec("set role anon");
  assert.deepEqual(await read(), [{ section: "pins" }]);
  await as(stranger);
  assert.deepEqual(await read(), [{ section: "pins" }]);
  assert.deepEqual(
    await rows("update profile_sections set published=false returning section"),
    [],
  );
  await as(owner);
  await db.exec("update profile_sections set published=false");
  await db.exec("set role anon");
  assert.deepEqual(await read(), []);
});

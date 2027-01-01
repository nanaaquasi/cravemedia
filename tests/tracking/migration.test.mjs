import { test } from "node:test";
import assert from "node:assert/strict";
import { fixture, owner, stranger } from "./fixture.mjs";
test("isolated migration, ownership and atomic diary commands", async (t) => {
  const { db, rows, as, command, read } = await fixture();
  t.after(() => db.close());
  const [report] = await rows("select * from tracking_private.reconciliation");
  console.log(report);
  assert.deepEqual(report, { identifiable: 5, duplicates: 3, unresolved: 2 });
  await as(owner);
  await command({ op: "refresh" });
  const history = await read();
  assert.equal(history.length, 5);
  assert.equal(history.filter((x) => x.experienced_on).length, 1);
  const log = {
    op: "log",
    type: "movie",
    mediaId: "42",
    request: crypto.randomUUID(),
    title: "Test",
    note: "private",
    date: "2026-12-31",
    entries: [{ kind: "completed", minutes: 99 }],
  };
  await command(log);
  await command(log);
  await command({ ...log, request: crypto.randomUUID() });
  assert.equal((await read()).length, 6);
  const [item] = await rows(
    "select * from media_activity_events where media_id='42'",
  );
  const edit = {
    op: "edit",
    id: item.id,
    date: "2026-12-30",
    rating: 4,
    note: "edited",
  };
  await as(stranger);
  assert.deepEqual(await read(), []);
  await command({ op: "undo", request: log.request });
  await assert.rejects(command(edit));
  await assert.rejects(rows("delete from media_activity_events"));
  await as(owner);
  await command(edit);
  assert.equal((await read()).find((x) => x.id === item.id).note, "edited");
  await command({
    ...log,
    request: crypto.randomUUID(),
    entries: [{ kind: "rewatch" }],
  });
  await command({ op: "undo", request: log.request });
  await command(log);
  assert.equal((await read()).length, 6);
  const batch = {
    ...log,
    type: "tv",
    mediaId: "95396",
    request: crypto.randomUUID(),
    entries: [2, 3, 4].map((episode) => ({
      kind: "episode",
      season: 1,
      episode,
      minutes: 45,
    })),
  };
  await assert.rejects(
    command({ ...batch, entries: [...batch.entries, { kind: "invalid" }] }),
  );
  assert.equal((await read()).length, 6);
  await command(batch);
  assert.equal((await read()).length, 8);
  await command({ op: "undo", request: batch.request });
  assert.equal((await read()).length, 6);
  await db.exec("reset role; set role anon");
  await assert.rejects(read());
  await assert.rejects(command(log));
});

test("private catch-up, correction and removal leave original records intact", async (t) => {
  const { db, rows, command, read, as } = await fixture();
  t.after(() => db.close());
  const baseline = await rows("select * from collection_items order by id");
  await as(owner);
  const request = crypto.randomUUID();
  const cmd = {
    op: "log",
    request,
    type: "tv",
    mediaId: "95396",
    title: "Severance",
    date: null,
    entries: [1, 2, 3].map((episode) => ({
      kind: "caught_up",
      season: 1,
      episode,
      minutes: 43,
    })),
  };
  await command(cmd);
  const episodes = (await read()).filter((a) => a.episode);
  assert.equal(episodes.length, 3);
  assert.equal(episodes.find((a) => a.episode === 1).runtime_minutes, 57);
  assert.ok(episodes.every((a) => a.experienced_on === null));
  const imported = episodes.find((a) => a.episode === 1);
  await command({ op: "edit", id: imported.id, date: "2026-12-28" });
  await command({ op: "refresh" });
  const corrected = (await read()).find((a) => a.id === imported.id);
  assert.equal(corrected.kind, "episode");
  assert.ok(corrected.experienced_on);
  assert.equal(corrected.runtime_minutes, 57);
  const added = episodes.find((a) => a.episode === 3);
  await command({
    op: "edit",
    id: added.id,
    date: "2026-12-29",
    rating: 5,
    note: "Private",
  });
  await command({ op: "refresh" });
  assert.equal((await read()).find((a) => a.id === added.id).kind, "episode");
  await command({ op: "remove", id: added.id });
  await command(cmd);
  assert.equal((await read()).length, 5);
  await assert.rejects(rows("select * from tracking_private.weekly_retention"));
  await db.exec("reset role");
  assert.deepEqual(
    await rows("select * from collection_items order by id"),
    baseline,
  );
  assert.equal((await rows("select * from episode_progress")).length, 2);
  assert.equal((await rows("select * from journey_progress")).length, 3);
});

test("challenge scores are private, revocable, and independent of activity", async (t) => {
  const { db, as, read, rows } = await fixture();
  t.after(() => db.close());
  const scores = () => rows("select selected from challenge_progress");
  const save = async (mode = "score", challenge = "1") =>
    (
      await rows("select save_challenge($1::jsonb) added", [
        JSON.stringify({
          challenge,
          mode,
          selected: ["movie:42", "movie:42"],
          items: [
            { id: "42", type: "movie", title: "Test" },
            { id: "157336", type: "movie", title: "Interstellar" },
          ],
        }),
      ])
    )[0].added;
  await db.exec("set role anon");
  await assert.rejects(scores);
  await assert.rejects(save());
  await as(owner);
  await assert.rejects(save(), /Unavailable/);
  await db.exec(
    "reset role;update collections set is_public=true where id='1'",
  );
  await as(owner);
  const before = await read();
  assert.equal(await save(), 0);
  assert.deepEqual(await read(), before);
  assert.deepEqual(await scores(), [{ selected: ["movie:42"] }]);
  await as(stranger);
  assert.deepEqual(await scores(), []);
  await as(owner);
  assert.equal(await save("remaining"), 1);
  assert.equal(await save("remaining"), 0);
  assert.equal(await save("history"), 1);
  assert.equal(await save("history"), 0);
  const imported = (await read()).filter((x) => x.source === "challenge");
  assert.equal(imported.length, 2);
  assert.ok(
    imported.every((x) => x.experienced_on === null && x.media_id === "42"),
  );
  for (const sql of [
    "update collections set is_public=false",
    "update collections set is_public=true; delete from collection_items",
    "delete from collections",
  ]) {
    await db.exec("reset role;" + sql);
    await as(owner);
    assert.deepEqual(await scores(), []);
    await assert.rejects(save(), /Unavailable/);
  }
});

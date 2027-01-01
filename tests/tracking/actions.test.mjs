import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import ts from "typescript";
import { createClient } from "@supabase/supabase-js";

// Run the actual server actions against an in-memory PostgREST transport.
// No network, provider credentials or real session data are used.
function harness() {
  const tables = {
    collections: [],
    collection_items: [],
    journeys: [],
    journey_progress: [],
  };
  let user = { id: "owner" };
  const client = createClient("https://test.invalid", "test", {
    auth: { persistSession: false },
    global: {
      async fetch(url, init) {
        const { pathname, searchParams } = new URL(url);
        const rows = tables[pathname.split("/").at(-1)];
        const payload = init.body && JSON.parse(init.body);
        let data = rows.filter((row) =>
          [...searchParams].every(([key, filter]) => {
            if (key === "select" || key === "order") return true;
            const [op, value] = filter.split(".");
            assert.ok(["eq", "neq"].includes(op));
            return (String(row[key]) === value) === (op === "eq");
          }),
        );
        if (init.method === "POST") {
          data = [payload]
            .flat()
            .map((row) => ({ id: crypto.randomUUID(), ...row }));
          rows.push(...data);
        } else if (init.method === "PATCH") {
          data.forEach((row) => Object.assign(row, payload));
        } else assert.equal(init.method, "GET");
        if (searchParams.has("order"))
          data.sort((a, b) => a.item_position - b.item_position);
        const single = new Headers(init.headers)
          .get("accept")
          ?.includes("object+json");
        if (single && data.length !== 1)
          return Response.json({ message: "Missing row" }, { status: 406 });
        return Response.json(single ? data[0] : data);
      },
    },
  });
  client.auth.getUser = async () => ({ data: { user } });
  function load(file) {
    const source = readFileSync("src/" + file + ".ts", "utf8");
    const { outputText } = ts.transpileModule(source, {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
      },
    });
    const exports = {};
    const modules = {
      "@/lib/supabase/server": { createClient: async () => client },
      "next/cache": { revalidatePath() {} },
      "@/lib/runtime": file === "lib/runtime" ? {} : load("lib/runtime"),
    };
    new Function("exports", "require", outputText)(
      exports,
      (id) => modules[id] ?? {},
    );
    return exports;
  }
  return {
    tables,
    load,
    signIn(id) {
      user = id ? { id } : null;
    },
  };
}

test("Cravelist create, edit, add, visibility and ownership", async () => {
  const { tables, load, signIn } = harness();
  const a = load("app/actions/collection");
  const item = { title: "Test", type: "movie", externalId: "1" };
  const { collectionId: id } = await a.createCollectionWithItems(
    " Shelf ",
    "",
    [item],
  );
  assert.ok(id);
  const list = tables.collections[0];
  assert.equal(list.is_public, false);
  await a.updateCollection(id, {
    name: "Edited",
    description: " Description ",
  });
  assert.equal(list.name, "Edited");
  await a.addItemToCollection(id, { ...item, externalId: "2" });
  assert.equal(tables.collection_items.length, 2);
  await a.toggleCollectionVisibility(id, true);
  assert.equal(list.is_public, true);
  signIn("visitor");
  assert.ok((await a.addItemToCollection(id, item)).error);
  await a.toggleCollectionVisibility(id, false);
  assert.equal(list.is_public, true);
  signIn(null);
  assert.ok((await a.createCollectionWithItems("Test", "", [])).error);
});

test("Journey remains active through the penultimate chapter and preserves start time", async () => {
  const { tables, load, signIn } = harness();
  const a = load("app/actions/journey");
  const items = [1, 2, 3].map((position) => ({
    position,
    type: "movie",
    title: "Test " + position,
    runtime: "90 min",
  }));
  const { journeyId: id } = await a.saveJourneyData({
    title: "Test",
    query: "test",
    results: { items },
  });
  assert.ok(id);
  const journey = tables.journeys[0];
  assert.equal(journey.is_public, false);
  await a.beginJourney(id);
  assert.equal(journey.status, "in_progress");
  const start = journey.started_at;
  signIn("visitor");
  assert.ok((await a.markJourneyItemWatched(id, 1)).error);
  signIn("owner");
  for (const pos of [1, 2, 3]) {
    assert.equal((await a.markJourneyItemWatched(id, pos)).error, undefined);
    assert.equal(journey.status, pos === 3 ? "completed" : "in_progress");
    assert.equal(journey.current_position, pos + 1);
    assert.equal(journey.started_at, start);
    assert.equal(
      tables.journey_progress.filter((r) => r.status === "completed").length,
      pos,
    );
    if (pos < 3) assert.equal(tables.journey_progress[pos].status, "current");
  }
});

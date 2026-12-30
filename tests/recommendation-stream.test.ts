import { test } from "node:test";
import { strict as assert } from "node:assert";
import { readRecommendations, recommendationResponse, STREAM_TYPE } from "../src/lib/recommendation-stream";
import type { EnrichedRecommendation } from "../src/lib/types";

function movie(title: string, id: string | null): EnrichedRecommendation {
  return {
    title, externalId: id, year: 2020, type: "movie", creator: "", genres: [],
    description: "", runtime: null, posterUrl: null, rating: null, ratingSource: null,
  };
}

function finish(items: EnrichedRecommendation[]) {
  return { collectionTitle: "Picks", collectionDescription: "", items, itemCount: items.length };
}
const request = new Request("https://example.org", { headers: { Accept: STREAM_TYPE } });

test("previews precede completion, preserve final order and skip duplicates and exclusions", async () => {
  let resolve!: (item: EnrichedRecommendation) => void;
  const slow = new Promise<EnrichedRecommendation>((done) => { resolve = done; });
  const quick = [movie("Missing", null), movie("Excluded", "x"), movie("B", "b"), movie("Dup", "b"), movie("C", "c"), movie("D", "d"), movie("E", "e")];
  const response = await recommendationResponse(
    request, [slow, ...quick.map(item => Promise.resolve(item))],
    item => item.externalId !== "x", finish,
  );
  const seen: string[] = [];
  const result = await readRecommendations(response, (pick) => {
    seen.push(pick.title);
    resolve(movie("A", "a"));
  });
  assert.deepEqual(seen, ["B", "C", "D"]);
  assert.equal(result.items[0].title, "A");
  assert.equal(result.itemCount, quick.length + 1);
});

test("clients can receive complete JSON without previews", async () => {
  const response = await recommendationResponse(new Request("https://example.org"),
    [Promise.resolve(movie("A", "a"))], () => true, finish);
  assert.deepEqual(await readRecommendations(response, () => assert.fail()), finish([movie("A", "a")]));
});

test("split UTF-8 and merged lines are parsed without corrupting titles", async () => {
  const title = "Amélie";
  const bytes = new TextEncoder().encode(
    JSON.stringify({ kind: "pick", pick: movie(title, "a") }) + "\n" +
    JSON.stringify({ kind: "result", result: finish([]) }) + "\n"
  );
  const split = bytes.indexOf(0xc3) + 1;
  const response = new Response(new ReadableStream({
    start(c) { c.enqueue(bytes.slice(0, split)); c.enqueue(bytes.slice(split)); c.close(); },
  }), { headers: { "Content-Type": STREAM_TYPE } });
  const seen: string[] = [];
  await readRecommendations(response, pick => seen.push(pick.title));
  assert.deepEqual(seen, [title]);
});

test("truncated streams never become saved results", async () => {
  const response = new Response('{"kind":"pick","pick":{"title":"A"}}\n', {
    headers: { "Content-Type": STREAM_TYPE },
  });
  await assert.rejects(readRecommendations(response, () => {}), /Could not finish/);
});

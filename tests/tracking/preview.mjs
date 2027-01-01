// Loopback-only disposable PostgreSQL instance for the local preview.
import { createServer } from "node:http";
import { fixture, owner } from "./fixture.mjs";
const { db, as, command, read, rows } = await fixture();
await db.exec("grant insert on collections to authenticated");
await as(owner);
for (const [type, mediaId, title, kind, poster] of [
  ["movie", "438631", "Dune", "saved", "d5NXSklXo0qyIYkgV94XAgMIckC.jpg"],
  ["movie", "329865", "Arrival", "started", "x2FJsf1ElAgr63Y3PNPtJrcmpoe.jpg"],
  ["book", "OL45804W", "The Hobbit", "started", null],
]) {
  await command({
    op: "log",
    type,
    mediaId,
    title,
    request: crypto.randomUUID(),
    entries: [{ kind }],
    poster: poster
      ? "https://image.tmdb.org/t/p/w342/" + poster
      : "https://covers.openlibrary.org/b/id/6979861-M.jpg",
  });
}
createServer(async (req, res) => {
  if (
    !process.env.TRACKING_SANDBOX ||
    req.headers.authorization !== process.env.TRACKING_SANDBOX
  ) {
    res.writeHead(403);
    return res.end();
  }
  try {
    let body = "";
    for await (const c of req) body += c;
    const payload = JSON.parse(body);
    if (payload.op === "readScore") {
      const [result] = await rows(
        "select selected from challenge_progress where challenge_id=$1",
        [payload.challenge],
      );
      return res.end(JSON.stringify({ selected: result?.selected ?? null }));
    }
    if (payload.op === "writeScore") {
      // The server action already verified this public list. Mirror only its
      // ID in the disposable database so community lists also work in demo.
      if (payload.cmd.challenge.length === 36) {
        await rows(
          "insert into collections(id,user_id,is_public) values($1,$2,true) on conflict do nothing",
          [payload.cmd.challenge, owner],
        );
      }
      const [result] = await rows("select save_challenge($1::jsonb) added", [
        JSON.stringify(payload.cmd),
      ]);
      return res.end(JSON.stringify(result));
    }
    await command(payload);
    res.end(
      JSON.stringify(
        (await read()).map((a) => ({
          ...a,
          experienced_on: a.experienced_on?.toISOString().slice(0, 10) ?? null,
        })),
      ),
    );
  } catch {
    res.writeHead(400);
    res.end();
  }
}).listen(Number(process.env.TRACKING_PREVIEW_PORT || 3391), "127.0.0.1", () =>
  console.log("Isolated diary ready"),
);

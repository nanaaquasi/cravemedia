// Loopback-only disposable PostgreSQL instance for the local preview.
import { createServer } from "node:http";
import { fixture, owner } from "./fixture.mjs";
const { db, as, command, read, rows } = await fixture();
await db.exec("grant insert on collections to authenticated");
await as(owner);
for (const [type, mediaId, title, kind, poster] of [
  ["movie", "438631", "Dune", "saved", "v1tRXZ4JtD2Iv6fjkPvT4GiwslV.jpg"],
  ["movie", "329865", "Arrival", "started", "pEzNVQfdzYDzVK0XqxERIw2x2se.jpg"],
  ["book", "OL27482W", "The Hobbit", "started", null],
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
      : "https://covers.openlibrary.org/b/id/14627509-M.jpg",
  });
}
if (process.env.NEXT_PUBLIC_MADE_FOR_YOU === "1") {
  await db.exec(`reset role;
 update media_activity_events set recorded_at=now()-interval '44 days' where kind='saved';
 update media_activity_events set title='Severance',poster='https://image.tmdb.org/t/p/w342/lFf6LLrQjYldcZItzOkGmMMigP7.jpg' where media_id='95396';`);
  await as(owner);
  const date = new Date().toISOString().slice(0, 10);
  await command({
    op: "log",
    request: crypto.randomUUID(),
    date,
    type: "movie",
    mediaId: "603",
    title: "The Matrix",
    poster: "https://image.tmdb.org/t/p/w342/dXNAPwY7VrqMAo51EKhhCJfaGb5.jpg",
    entries: [{ kind: "completed", minutes: 136 }],
  });
  await command({
    op: "log",
    request: crypto.randomUUID(),
    date,
    type: "tv",
    mediaId: "95396",
    title: "Severance",
    poster: "https://image.tmdb.org/t/p/w342/lFf6LLrQjYldcZItzOkGmMMigP7.jpg",
    entries: [{ kind: "episode", season: 1, episode: 3, minutes: 56 }],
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

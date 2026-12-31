// Loopback-only disposable PostgreSQL instance for the local preview.
import { createServer } from "node:http";
import { fixture, owner } from "./fixture.mjs";
const { as, command, read } = await fixture();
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
    await command(JSON.parse(body));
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
}).listen(3391, "127.0.0.1", () => console.log("Isolated diary ready"));

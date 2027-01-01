import type { Activity, Format } from "./tracking";
export const challengesEnabled = process.env.NEXT_PUBLIC_CHALLENGES === "1";
export type PickItem = {
  key: string;
  id: string | null;
  type: Format;
  title: string;
  poster: string | null;
};
export type Challenge = {
  id: string;
  name: string;
  creator: string;
  items: PickItem[];
};
type Source = {
  id: string;
  media_type: string;
  media_id: string;
  title: string | null;
  image_url: string | null;
  metadata?: { externalId?: string; title?: string; posterUrl?: string } | null;
};
export function posterUrl(raw?: string | null) {
  if (!raw) return null;
  try {
    const url = new URL(raw);
    if (url.protocol !== "https:" || url.port || url.username || url.password)
      return null;
    if (
      ![
        "image.tmdb.org",
        "s4.anilist.co",
        "covers.openlibrary.org",
        "books.google.com",
      ].includes(url.hostname)
    )
      return null;
    if (
      (url.hostname === "image.tmdb.org" &&
        !url.pathname.startsWith("/t/p/")) ||
      (url.hostname === "books.google.com" &&
        !url.pathname.startsWith("/books/"))
    )
      return null;
    return url.href;
  } catch {
    return null;
  }
}
export function normalizeItems(rows: Source[]): PickItem[] {
  const unique = new Map<string, PickItem>();
  for (const r of rows) {
    if (!["tv", "movie", "anime", "book"].includes(r.media_type)) continue;
    const type = r.media_type as Format;
    const raw = String(r.metadata?.externalId || r.media_id || "").trim();
    const id =
      raw &&
      !raw.includes("-fallback-") &&
      (type === "book" || /^\d+$/.test(raw))
        ? raw
        : null;
    const key = id ? type + ":" + id : "row:" + r.id;
    if (!unique.has(key))
      unique.set(key, {
        key,
        id,
        type,
        title: r.title || r.metadata?.title || "Untitled",
        poster: posterUrl(r.image_url || r.metadata?.posterUrl),
      });
  }
  return [...unique.values()];
}
export function validSelection(items: PickItem[], keys: unknown) {
  const selected = new Set(Array.isArray(keys) ? keys : []);
  return items.filter((i) => selected.has(i.key)).map((i) => i.key);
}
export function fromHistory(
  items: PickItem[],
  rows: Pick<Activity, "media_type" | "media_id" | "kind">[],
) {
  return validSelection(
    items,
    rows
      .filter((a) => a.kind === "completed" || a.kind === "rewatch")
      .map((a) => a.media_type + ":" + a.media_id),
  );
}
export function publicScore(
  raw: string | null,
  total: string | null,
  count: number,
) {
  if (
    raw == null ||
    !/^\d+$/.test(raw) ||
    String(count) !== total ||
    Number(raw) > count
  )
    return null;
  return Number(raw);
}
export function makeLink(
  origin: string,
  id: string,
  score: number,
  total: number,
) {
  return new URL(
    "/challenge/" + encodeURIComponent(id) + "?beat=" + score + "&of=" + total,
    origin,
  ).href;
}

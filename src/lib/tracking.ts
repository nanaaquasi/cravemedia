export const preview = process.env.NEXT_PUBLIC_TRACKING === "preview";
export const enabled = preview || process.env.NEXT_PUBLIC_TRACKING === "1";
export const formats = {
  movie: "Movies",
  tv: "TV",
  anime: "Anime",
  book: "Books",
};
export type Format = keyof typeof formats;
export type Title = {
  type: Format;
  externalId: string | null;
  title: string;
  posterUrl?: string | null;
  runtime?: string | null;
};
export type Kind =
  "started" | "completed" | "rewatch" | "episode" | "caught_up" | "saved";
export type Episode = {
  season: number;
  episode: number;
  minutes: number | null;
};
export type Activity = {
  id: string;
  media_type: Format;
  media_id: string;
  title: string | null;
  poster: string | null;
  kind: Kind;
  experienced_on: string | null;
  recorded_at: string;
  season: number | null;
  episode: number | null;
  runtime_minutes: number | null;
  rating: number | null;
  note: string | null;
  source: string;
  request_id: string;
};
type Extras = {
  date: string | null;
  rating?: number | null;
  note?: string | null;
};
export type Command =
  | ({
      op: "log";
      request: string;
      type: Format;
      mediaId: string;
      title: string;
      poster?: string | null;
      entries: {
        kind: Kind;
        minutes?: number | null;
        season?: number;
        episode?: number;
      }[];
    } & Extras)
  | ({ op: "edit"; id: string } & Extras)
  | { op: "remove"; id: string }
  | { op: "undo"; request: string }
  | { op: "refresh" };
export function day(offset = 0, now = new Date()) {
  const d = new Date(now);
  d.setDate(d.getDate() + offset);
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0"),
  ].join("-");
}
export const keyOf = (item: Title) => item.type + ":" + item.externalId;
export const asTitle = (a: Activity): Title => ({
  type: a.media_type,
  externalId: a.media_id,
  title: a.title || formats[a.media_type] + " #" + a.media_id,
  posterUrl: a.poster,
});
export const episodeKey = (e: Episode) => e.season + ":" + e.episode;
export function highlight(a?: Activity) {
  if (a?.kind === "started" || a?.episode) return "watching" as const;
  if (a?.kind === "completed" || a?.kind === "rewatch")
    return "watched" as const;
}
export function progress(rows: Activity[]) {
  const map = new Map<string, Activity>();
  for (const a of rows) {
    const key = a.media_type + ":" + a.media_id;
    const prev = map.get(key);
    if (
      !prev ||
      (prev.kind === "saved" && a.kind !== "saved") ||
      (prev.source !== "quick_log" &&
        a.source !== "quick_log" &&
        a.kind === "completed") ||
      (prev.kind === "started" &&
        prev.source !== "quick_log" &&
        a.episode !== null)
    )
      map.set(key, a);
  }
  return map;
}
export function selectEpisodes(
  all: Episode[],
  rows: Activity[],
  season: number,
  start: number,
  end: number,
  catchUp: boolean,
) {
  const done = new Set(rows.map((a) => a.season + ":" + a.episode));
  return all.filter(
    (e) =>
      !done.has(episodeKey(e)) &&
      ((catchUp && e.season < season) ||
        (e.season === season &&
          e.episode <= (end || start) &&
          (catchUp || e.episode >= start))),
  );
}

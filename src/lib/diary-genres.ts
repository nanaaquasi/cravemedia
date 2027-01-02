import type { Activity } from "./tracking";
import type { Genres } from "./identity";

export const genreBatchSize = 30;
export function genreKey(key: string) {
  return (
    /^(movie|tv|anime):[1-9]\d{0,8}$/.test(key) ||
    (/^book:(?:\/works\/OL\d+W|[\w-]{1,100})$/.test(key) &&
      !key.includes("-fallback-"))
  );
}

export function cleanGenres(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const labels = new Map<string, string>();
  for (const raw of value) {
    const name = typeof raw === "string" ? raw.trim().replace(/\s+/g, " ") : "";
    if (!name || name.length > 80) continue;
    const label = /^(sci[- ]?fi|science fiction)$/i.test(name)
      ? "Science Fiction"
      : name;
    if (!labels.has(label.toLowerCase()))
      labels.set(label.toLowerCase(), label);
  }
  return [...labels.values()];
}

export function missingGenres(
  rows: Pick<Activity, "media_type" | "media_id" | "kind">[],
  known: Genres,
) {
  const missing = new Set<string>();
  for (const row of rows) {
    if (row.kind === "started" || row.kind === "saved") continue;
    const key = row.media_type + ":" + row.media_id;
    if (!known[key]?.length && genreKey(key)) missing.add(key);
  }
  return [...missing];
}

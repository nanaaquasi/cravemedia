import {
  asTitle,
  day,
  highlight,
  keyOf,
  progress,
  type Activity,
  type Title,
} from "./tracking";
export const madeForYou = process.env.NEXT_PUBLIC_MADE_FOR_YOU === "1";
export type PickTitle = Title & { release?: string };
export type Shelves = {
  gems: PickTitle[];
  upcoming: PickTitle[];
  books: PickTitle[];
  popular: PickTitle[];
};
export const blank: Shelves = {
  gems: [],
  upcoming: [],
  books: [],
  popular: [],
};
export function summarize(rows: Activity[], today: string) {
  const latest = progress(rows);
  const ongoing = [...latest.values()].filter(
    (a) => highlight(a) === "watching",
  );
  const cutoff = day(-30, new Date(today + "T12:00:00"));
  const forgotten = [...latest.values()]
    .filter((a) => a.kind === "saved" && a.recorded_at.slice(0, 10) <= cutoff)
    .sort((a, b) => a.recorded_at.localeCompare(b.recorded_at))
    .map(asTitle);
  const month = rows.filter(
    (a) =>
      a.experienced_on?.startsWith(today.slice(0, 7)) &&
      a.experienced_on <= today &&
      ["completed", "rewatch", "episode"].includes(a.kind),
  );
  const activeDates = new Set(month.map((a) => a.experienced_on));
  const days = activeDates.size;
  const monthLength = new Date(
    Date.UTC(Number(today.slice(0, 4)), Number(today.slice(5, 7)), 0),
  ).getUTCDate();
  const movies = month.filter((a) => a.media_type === "movie").length;
  const books = month.filter((a) => a.media_type === "book").length;
  const episodes = month.filter((a) => a.kind === "episode").length;
  const seed = rows.find(
    (a) =>
      (a.kind === "completed" || a.kind === "rewatch") &&
      (a.rating == null || a.rating >= 3) &&
      a.title,
  );
  return {
    latest,
    ongoing,
    forgotten,
    seed: seed ? asTitle(seed) : null,
    activeDays: Array.from({ length: monthLength }, (_, i) =>
      activeDates.has(today.slice(0, 8) + String(i + 1).padStart(2, "0")),
    ),
    month: {
      days,
      movies,
      books,
      episodes,
      total: month.length,
      other: month.length - movies - books - episodes,
    },
  };
}
// Reserve IDs only when a card actually gets a place in a row.
export function allocate(
  s: Shelves,
  related: PickTitle[],
  hidden: Iterable<string>,
  today: string,
) {
  const seen = new Set(hidden);
  function take(items: PickTitle[], limit = 10) {
    const chosen: PickTitle[] = [];
    for (const item of items) {
      const key = keyOf(item);
      if (!item.externalId || seen.has(key)) continue;
      seen.add(key);
      chosen.push(item);
      if (chosen.length === limit) break;
    }
    return chosen;
  }
  const byDate = (a: PickTitle, b: PickTitle) =>
    a.release!.localeCompare(b.release!);
  const future = s.upcoming
    .filter((i) => i.release && i.release > today)
    .sort(byDate);
  const balanced = [
    ...take(
      future.filter((i) => i.type === "movie"),
      5,
    ),
    ...take(
      future.filter((i) => i.type === "tv"),
      5,
    ),
  ];
  const upcoming = (
    balanced.length === 10
      ? balanced
      : [...balanced, ...take(future, 10 - balanced.length)]
  ).sort(byDate);
  const matches = take(related.filter((i) => !i.release || i.release <= today));
  const books = take(s.books);
  const gems = take(s.gems);
  return {
    matches,
    upcoming,
    books,
    gems,
    popular: matches.length
      ? []
      : take(s.popular.filter((i) => !i.release || i.release <= today)),
  };
}
export function uniqueRows<T extends { id: string; type: string }>(
  rows: T[][],
) {
  const seen = new Set<string>();
  return rows.map((row) =>
    row.filter((item) => {
      const key = item.type + ":" + item.id;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    }),
  );
}

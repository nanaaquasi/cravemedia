import type { Activity } from "./tracking";
import { posterUrl } from "./challenge";
import { z } from "zod";
export const identityEnabled = process.env.NEXT_PUBLIC_IDENTITY === "1";
export const themes = {
  Ember: "#b45522",
  Aurora: "#166866",
  Orchid: "#704597",
  Ocean: "#254fb3",
};
export function background(theme: keyof typeof themes) {
  return (
    "radial-gradient(ellipse at 90% 0%, " +
    themes[theme] +
    ", transparent 72%),linear-gradient(135deg,#211e2b,#0c0b12)"
  );
}
const pin = z.object({
  key: z.string().min(1).max(220),
  title: z.string().min(1).max(512),
  poster: z.string().nullable().transform(posterUrl),
});
const count = z.number().int().nonnegative();
export const fields = {
  banner: z.enum(["Ember", "Aurora", "Orchid", "Ocean"]),
  pins: z
    .array(pin)
    .max(4)
    .refine((p) => new Set(p.map((i) => i.key)).size === p.length),
  totals: z.object({
    titles: count,
    episodes: count,
    books: count,
    days: count,
  }),
};
export const settings = z.object({
  ...fields,
  visible: z.object({
    banner: z.boolean(),
    pins: z.boolean(),
    totals: z.boolean(),
  }),
});
export type Identity = z.infer<typeof settings>;
export type Pin = Identity["pins"][number];
export const defaults: Identity = {
  banner: "Ember",
  pins: [],
  totals: { titles: 0, episodes: 0, books: 0, days: 0 },
  visible: { banner: false, pins: false, totals: false },
};
export function unpack(
  rows: { section: string; published: boolean; payload: unknown }[],
) {
  const result = { ...defaults, visible: { ...defaults.visible } };
  for (const { section, payload, published } of rows) {
    if (section !== "banner" && section !== "pins" && section !== "totals")
      continue;
    const value = fields[section].safeParse(payload);
    if (value.success) {
      Object.assign(result, { [section]: value.data });
      result.visible[section] = published;
    }
  }
  return result;
}
export type Genres = Record<string, string[]>;
export function summarize(events: Activity[], tags: Genres) {
  const days = new Map<string, Activity[]>(),
    titles = new Set<string>(),
    books = new Set<string>(),
    genres = new Map<string, number>();
  let episodes = 0,
    undated = 0,
    tagged = 0;
  for (const a of events) {
    if (a.kind === "saved" || a.kind === "started") continue;
    const key = a.media_type + ":" + a.media_id;
    if (a.episode != null) episodes++;
    if (a.media_type === "book") books.add(key);
    if (!titles.has(key)) {
      titles.add(key);
      if (tags[key]?.length) tagged++;
      for (const name of new Set(tags[key]))
        genres.set(name, (genres.get(name) || 0) + 1);
    }
    if (!a.experienced_on || a.kind === "caught_up") {
      undated++;
      continue;
    }
    const date = a.experienced_on;
    if (!days.has(date)) days.set(date, []);
    days.get(date)!.push(a);
  }
  return {
    days,
    undated,
    tagged,
    genres: [...genres].sort((a, b) => b[1] - a[1]),
    totals: {
      titles: titles.size,
      episodes,
      books: books.size,
      days: days.size,
    },
  };
}

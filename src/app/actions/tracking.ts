"use server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { enabled, preview, type Activity, type Command } from "@/lib/tracking";
import {
  airedEpisodes,
  getMovieDetails,
  getTVDetails,
  getPosterUrl,
} from "@/lib/tmdb";
import { getAnimeDetails } from "@/lib/anilist";
import { getBookDetails } from "@/lib/books";
const extras = {
  date: z.iso.date().nullable(),
  rating: z.number().min(0).max(5).nullish(),
  note: z.string().max(2000).nullish(),
};
const schema = z.discriminatedUnion("op", [
  z.object({ op: z.literal("refresh") }),
  z.object({ op: z.literal("undo"), request: z.uuid() }),
  z.object({ op: z.literal("remove"), id: z.uuid() }),
  z.object({ op: z.literal("edit"), id: z.uuid(), ...extras }),
  z.object({
    op: z.literal("log"),
    request: z.uuid(),
    type: z.enum(["movie", "tv", "book", "anime"]),
    mediaId: z.string().min(1).max(200),
    title: z.string().trim().min(1).max(512),
    poster: z
      .url({ protocol: /^https$/ })
      .max(2048)
      .nullish(),
    entries: z
      .array(
        z.object({
          kind: z.enum([
            "started",
            "completed",
            "rewatch",
            "episode",
            "caught_up",
            "saved",
          ]),
          minutes: z.number().int().positive().nullish(),
          season: z.number().int().nonnegative().optional(),
          episode: z.number().int().positive().optional(),
        }),
      )
      .min(1)
      .max(5000),
    ...extras,
  }),
]);
async function identity() {
  if (!enabled) throw Error();
  if (preview) {
    if (process.env.VERCEL || !process.env.TRACKING_SANDBOX) throw Error();
    return null;
  }
  const client = await createClient();
  const {
    data: { user },
  } = await client.auth.getUser();
  if (!user) throw Error("Sign in again");
  return client;
}
export async function getEpisodes(mediaId: string) {
  await identity();
  if (!/^\d+$/.test(mediaId)) throw Error();
  return airedEpisodes(Number(mediaId));
}
async function resolveTitle(a: Activity) {
  if (a.media_type === "book") return getBookDetails(a.media_id);
  if (a.media_type === "anime") return getAnimeDetails(Number(a.media_id));
  const d = await (a.media_type === "movie" ? getMovieDetails : getTVDetails)(
    Number(a.media_id),
  );
  return { title: d.title || d.name, posterUrl: getPosterUrl(d.poster_path) };
}
export async function tracking(
  input: Command,
): Promise<{ rows: Activity[]; error?: string }> {
  try {
    const client = await identity();
    const cmd = schema.parse(input);
    if (
      cmd.op === "log" &&
      cmd.type === "movie" &&
      ["completed", "rewatch"].includes(cmd.entries[0].kind) &&
      !cmd.entries[0].minutes &&
      /^\d+$/.test(cmd.mediaId)
    ) {
      const details = await Promise.race([
        getMovieDetails(Number(cmd.mediaId)).catch(() => null),
        new Promise<null>((r) => setTimeout(() => r(null), 800)),
      ]);
      cmd.entries[0].minutes = details?.runtime || null;
    }
    if (!client) {
      const res = await fetch("http://127.0.0.1:"+(process.env.TRACKING_PREVIEW_PORT||"3391"), {
        method: "POST",
        headers: { authorization: process.env.TRACKING_SANDBOX! },
        body: JSON.stringify(cmd),
        cache: "no-store",
      });
      if (!res.ok) throw Error();
      return { rows: await res.json() };
    }
    const { error } = await client.rpc("tracking_command", { cmd });
    if (error) throw error;
    const rows: Activity[] = [];
    for (let page = 0; ; page++) {
      const result = await client
        .from("media_activity_events")
        .select(
          "id,media_type,media_id,title,poster,kind,experienced_on,recorded_at,season,episode,runtime_minutes,rating,note,source,request_id",
        )
        .order("recorded_at", { ascending: false })
        .order("season", { ascending: false, nullsFirst: false })
        .order("episode", { ascending: false, nullsFirst: false })
        .order("id")
        .range(page * 500, page * 500 + 499);
      if (result.error) throw result.error;
      rows.push(...result.data);
      if (result.data.length < 500) break;
    }
    // Resolve only historical rows lacking metadata, once per distinct provider ID.
    const missing = new Map(
      rows
        .filter((a) => !a.title)
        .map((a) => [a.media_type + ":" + a.media_id, a]),
    );
    await Promise.allSettled(
      [...missing].slice(0, 8).map(async ([key, a]) => {
        const info = await Promise.race([
          resolveTitle(a),
          new Promise<null>((resolve) => setTimeout(() => resolve(null), 900)),
        ]);
        if (info?.title)
          for (const r of rows)
            if (r.media_type + ":" + r.media_id === key) {
              r.title = info.title;
              r.poster = info.posterUrl;
            }
      }),
    );
    return { rows };
  } catch (e) {
    return {
      rows: [],
      error:
        e instanceof Error && e.message === "Sign in again"
          ? e.message
          : "Could not sync your Library. Try again.",
    };
  }
}

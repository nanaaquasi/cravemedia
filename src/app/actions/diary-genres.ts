"use server";
import { createClient } from "@/lib/supabase/server";
import { identityEnabled, type Genres } from "@/lib/identity";
import { cleanGenres, genreBatchSize, genreKey } from "@/lib/diary-genres";
import { getRedis, reportRedisFailure } from "@/lib/redis";
import { mapPool } from "@/lib/async-pool";
import { animeGenres } from "@/lib/anilist";
import { tmdbGenres } from "@/lib/tmdb";
import { bookGenres } from "@/lib/books";

const cacheKey = (key: string) => "genre:v1:" + key;

export async function diaryGenres(requested: string[]): Promise<Genres> {
  if (
    !identityEnabled ||
    !Array.isArray(requested) ||
    !requested.length ||
    requested.length > genreBatchSize ||
    requested.some((k) => typeof k !== "string" || !genreKey(k))
  )
    return {};
  const db = await createClient();
  const {
    data: { user },
  } = await db.auth.getUser();
  if (!user) return {};
  // Authorize exact format + provider ID pairs before looking up any catalog data.
  const wanted = new Set(requested);
  const keys = new Set<string>();
  for (let start = 0; start === 0 || keys.size < wanted.size; start += 500) {
    const { data, error } = await db
      .from("media_activity_events")
      .select("media_type,media_id")
      .eq("user_id", user.id)
      .eq("removed", false)
      .in("kind", ["episode", "completed", "rewatch", "caught_up"])
      .in(
        "media_id",
        requested.map((k) => k.split(":")[1]),
      )
      .order("id")
      .range(start, start + 499);
    if (error) return {};
    for (const row of data) {
      const key = row.media_type + ":" + row.media_id;
      if (wanted.has(key)) keys.add(key);
    }
    if (data.length < 500) break;
  }
  if (!keys.size) return {};
  const tags: Genres = {};
  const redis = getRedis();
  if (redis)
    try {
      const ids = [...keys];
      const cached = await redis.mget<(string | null)[]>(...ids.map(cacheKey));
      cached.forEach((raw, i) => {
        if (!raw) return;
        try {
          const labels = cleanGenres(JSON.parse(raw));
          if (labels.length) tags[ids[i]] = labels;
        } catch {
          /* Treat stale cache data as a miss. */
        }
      });
    } catch (error) {
      reportRedisFailure(error);
    }
  const missing = [...keys].filter((key) => !tags[key]);
  if (!missing.length) return tags;
  const anime = missing
    .filter((k) => k.startsWith("anime:"))
    .map((k) => Number(k.slice(6)));
  const loaded: Genres = {};
  await Promise.all([
    anime.length &&
      animeGenres(anime)
        .then((items) => {
          for (const item of items)
            if (anime.includes(item.id))
              loaded["anime:" + item.id] = cleanGenres(item.genres);
        })
        .catch(() => {}),
    mapPool(
      missing.filter((k) => !k.startsWith("anime:")),
      5,
      async (key) => {
        const [type, id] = key.split(":");
        try {
          const values =
            type === "movie" || type === "tv"
              ? await tmdbGenres(type, Number(id))
              : await bookGenres(id);
          loaded[key] = cleanGenres(values);
        } catch {
          /* Keep the rest of the batch usable. */
        }
      },
    ),
  ]);
  // Only catalog IDs and labels enter the shared cache. Never cache account data or failures.
  const writes = redis?.pipeline();
  for (const [key, labels] of Object.entries(loaded)) {
    if (!labels.length) continue;
    tags[key] = labels;
    writes?.set(cacheKey(key), JSON.stringify(labels), { ex: 30 * 86400 });
  }
  if (writes && Object.values(loaded).some((v) => v.length))
    try {
      await writes.exec();
    } catch (error) {
      reportRedisFailure(error);
    }
  return tags;
}

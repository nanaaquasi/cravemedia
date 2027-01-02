import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { identityEnabled, defaults, type Genres } from "@/lib/identity";
import { catalog } from "@/lib/challenge-catalog";
import { day, type Activity } from "@/lib/tracking";
import { loadIdentity } from "../actions/identity";
import Studio from "./Studio";
export const metadata = {
  title: "My diary",
  robots: { index: false },
};
export default async function Page() {
  if (!identityEnabled) notFound();
  if (
    process.env.IDENTITY_DEMO === "1" &&
    !process.env.VERCEL &&
    process.env.NODE_ENV === "development"
  ) {
    const picks = [
      catalog[0].items[4],
      catalog[1].items[0],
      catalog[0].items[1],
      catalog[3].items[0],
      catalog[2].items[0],
      ...catalog[0].items.slice(5),
    ];
    const tags: Genres = {};
    const demo = picks.map((p, i): Activity => {
      tags[p.key] = [
        p.type === "book"
          ? "Fantasy"
          : p.type === "tv"
            ? "Mystery"
            : i % 3
              ? "Science fiction"
              : "Drama",
        i % 2 ? "Adventure" : "Drama",
      ];
      return {
        id: p.key,
        media_type: p.type,
        media_id: p.id!,
        title: p.title,
        poster: p.poster,
        kind: p.type === "tv" ? "episode" : "completed",
        episode: p.type === "tv" ? 3 : null,
        season: p.type === "tv" ? 1 : null,
        experienced_on: day(-[0, 1, 1, 4, 6, 10, 11, 15, 21, 32, 34, 41][i]),
        recorded_at: new Date().toISOString(),
        note: null,
        rating: i % 2 ? null : 4,
        runtime_minutes: null,
        source: "demo",
        request_id: p.key,
      };
    });
    return (
      <Studio
        demo={demo}
        tags={tags}
        name="alex"
        initial={{
          ...defaults,
          pins: picks
            .slice(0, 4)
            .map(({ key, title, poster }) => ({ key, title, poster })),
        }}
      />
    );
  }
  const client = await createClient();
  const {
    data: { user },
  } = await client.auth.getUser();
  if (!user) redirect("/login?next=%2Fdiary");
  const [initial, { data: profile }] = await Promise.all([
    loadIdentity(user.id, false),
    client.from("profiles").select("username").eq("id", user.id).single(),
  ]);
  if (!initial)
    return (
      <p role="alert">
        Profile settings unavailable. Please reload to try again.
      </p>
    );
  const tags: Genres = {};
  let failed = false;
  for (let start = 0; ; start += 500) {
    const { data, error } = await client
      .from("collection_items")
      .select(
        "media_id,media_type,metadata->genres,metadata->>externalId,collections!inner(user_id)",
      )
      .eq("collections.user_id", user.id)
      .order("id")
      .range(start, start + 499);
    if (error) {
      failed = true;
      break;
    }
    for (const row of data) {
      const key = row.media_type + ":" + (row.externalId || row.media_id);
      if (Array.isArray(row.genres))
        tags[key] = [
          ...new Set([
            ...(tags[key] || []),
            ...row.genres.filter(
              (s): s is string => typeof s === "string" && !!s.trim(),
            ),
          ]),
        ];
    }
    if (data.length < 500) break;
  }
  return (
    <Studio
      key={user.id}
      ownerId={user.id}
      initial={initial}
      tags={tags}
      genreError={failed}
      name={profile?.username || ""}
    />
  );
}

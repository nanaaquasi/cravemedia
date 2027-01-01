import { cache } from "react";
import { createClient } from "@supabase/supabase-js";
import { catalog } from "./challenge-catalog";
import { challengesEnabled, normalizeItems, type Challenge } from "./challenge";

// Use the anonymous role even when the viewer owns the list. Never pass through
// review text, watch status, ratings, or raw metadata to the challenge client.
export const publicChallenge = cache(
  async (id: string): Promise<Challenge | null> => {
    if (!challengesEnabled) return null;
    const starter = catalog.find((c) => c.id === id);
    if (starter) return starter;
    if (!/^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/i.test(id)) return null;
    const client = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
      {
        auth: { persistSession: false, autoRefreshToken: false },
        global: {
          fetch: (url, init) => fetch(url, { ...init, cache: "no-store" }),
        },
      },
    );
    const { data: list } = await client
      .from("collections")
      .select("name,user_id")
      .eq("id", id)
      .eq("is_public", true)
      .maybeSingle();
    if (!list) return null;
    const { data: profile } = await client
      .from("profiles")
      .select("username")
      .eq("id", list.user_id)
      .maybeSingle();
    const rows = [];
    for (let start = 0; ; start += 500) {
      const { data, error } = await client
        .from("collection_items")
        .select("id,media_type,media_id,title,image_url,metadata")
        .eq("collection_id", id)
        .order("position")
        .order("created_at")
        .order("id")
        .range(start, start + 499);
      if (error) return null;
      rows.push(...data);
      if (data.length < 500) break;
    }
    const items = normalizeItems(rows);
    return items.length
      ? {
          id,
          name: list.name,
          creator: profile?.username || "Community",
          items,
        }
      : null;
  },
);

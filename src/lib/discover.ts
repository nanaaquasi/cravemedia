import { discoveryEdit } from "./theme";
import { createClient } from "@/lib/supabase/server";

export async function getDiscoverCollections(limit = 12) {
  const supabase = await createClient();
  const { data: collections, error } = await supabase
    .from("collections")
    .select("id, name, created_at, collection_items(image_url), profiles:user_id(username, full_name)")
    .eq("is_public", true)
    .order("updated_at", { ascending: false })
    .limit(limit);

  if (error) {
    console.error("Discover collections error:", error);
    return [];
  }

  const collectionList = collections ?? [];
  // Featured cards do not display engagement stats. Avoid a second database round trip.
  return collectionList.map((c: Record<string, unknown>) => {
    const profile = c.profiles as {
      username?: string | null;
      full_name?: string | null;
    } | null;
    const fullName = profile?.full_name?.trim();
    const username = profile?.username?.trim();
    const firstName = fullName
      ? fullName.split(/\s+/)[0]
      : username ?? null;
    const items = (c.collection_items as { image_url: string | null }[]) ?? [];
    return {
      id: c.id,
      name: c.name,
      created_at: c.created_at,
      curator_first_name: firstName,
      items: items.filter((i) => i.image_url).slice(0, 6),
      item_count: items.length,
    };
  });
}

export async function getDiscoverJourneys(limit = 12) {
  const supabase = await createClient();
  const { data: journeys, error } = await supabase
    .from("journeys")
    .select(
      "id, title, description, content_type, items, total_items, total_runtime_minutes, overall_rating, status, current_position, created_at, completed_at"
    )
    .eq("is_public", true)
    .order("forked_count", { ascending: false })
    .order("overall_rating", { ascending: false, nullsFirst: false })
    .order("updated_at", { ascending: false })
    .limit(limit);

  if (error) {
    console.error("Discover journeys error:", error);
    return [];
  }

  // Send artwork only. The public shelf does not need chapter notes.
  return (journeys ?? []).map(({ items, ...journey }) => {
    const steps = Array.isArray(items) ? items : [];
    const step = steps.find((item) => item?.position === (journey.current_position || 1)) ?? steps[0];
    return {
      ...journey,
      items: discoveryEdit ? steps.filter(i => typeof i?.posterUrl === "string").slice(0,3).map(i => ({posterUrl: i.posterUrl})) : step ? [{ position: step.position, posterUrl: step.posterUrl }] : [],
    };
  });
}

"use server";
import { createClient } from "@/lib/supabase/server";
import {
  identityEnabled,
  settings,
  unpack,
  type Identity,
} from "@/lib/identity";
export async function loadIdentity(id: string, publicOnly: boolean) {
  if (!identityEnabled) return null;
  const db = await createClient();
  const query = db
    .from("profile_sections")
    .select("section,published,payload")
    .eq("user_id", id);
  const { data, error } = await (publicOnly
    ? query.eq("published", true)
    : query);
  return error ? null : unpack(data);
}
export async function saveIdentity(input: Identity, ownerId?: string) {
  if (!identityEnabled || process.env.IDENTITY_DEMO === "1") return false;
  const db = await createClient();
  const {
    data: { user },
  } = await db.auth.getUser();
  const parsed = settings.safeParse(input);
  if (!user || user.id !== ownerId || !parsed.success) return false;
  const value = parsed.data;
  const { error } = await db.from("profile_sections").upsert(
    (["banner", "pins", "totals"] as const).map((section) => ({
      section,
      user_id: user.id,
      published: value.visible[section],
      payload: value[section],
    })),
  );
  return !error;
}

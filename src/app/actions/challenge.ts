"use server";
import { createClient } from "@/lib/supabase/server";
import { publicChallenge } from "@/lib/public-challenge";
import { validSelection } from "@/lib/challenge";
import { preview, enabled } from "@/lib/tracking";
import { z } from "zod";
const request = z.object({
  challenge: z.string().max(80),
  mode: z.enum(["score", "remaining", "history"]),
  selected: z.array(z.string().max(500)),
  version: z.string(),
});
async function sandbox(command: object) {
  if (process.env.VERCEL || !process.env.TRACKING_SANDBOX) throw Error();
  const res = await fetch(
    "http://127.0.0.1:" + (process.env.TRACKING_PREVIEW_PORT || "3391"),
    {
      method: "POST",
      headers: { authorization: process.env.TRACKING_SANDBOX },
      cache: "no-store",
      body: JSON.stringify(command),
    },
  );
  if (!res.ok) throw Error();
  return res.json();
}
export async function savedScore(id: string) {
  if (!(await publicChallenge(id))) throw Error("Unavailable");
  if (preview)
    return (await sandbox({ op: "readScore", challenge: id })).selected as
      string[] | null;
  const client = await createClient();
  const {
    data: { user },
  } = await client.auth.getUser();
  if (!user) return null;
  const { data, error } = await client
    .from("challenge_progress")
    .select("selected")
    .eq("user_id", user.id)
    .eq("challenge_id", id)
    .maybeSingle();
  if (error) throw Error("Unavailable");
  return (data?.selected ?? null) as string[] | null;
}
export async function saveScore(input: z.input<typeof request>) {
  const { challenge, mode, selected, version } = request.parse(input);
  const list = await publicChallenge(challenge);
  if (!list || version !== JSON.stringify(list.items.map((i) => i.key)))
    return { error: "This list changed. Reload to check the latest titles." };
  if (mode !== "score" && !enabled)
    return { error: "Library tracking is unavailable." };
  const keys = validSelection(list.items, selected);
  const checked = new Set(keys);
  const items =
    mode === "score"
      ? []
      : list.items.filter(
          (i) => i.id && checked.has(i.key) === (mode === "history"),
        );
  const cmd = { challenge, mode, selected: keys, items };
  if (preview)
    return (await sandbox({ op: "writeScore", cmd })) as { added: number };
  const client = await createClient();
  const {
    data: { user },
  } = await client.auth.getUser();
  if (!user) return { error: "Sign in again to save your progress." };
  const { data, error } = await client.rpc("save_challenge", { cmd });
  return error
    ? { error: "Could not save. Please try again." }
    : { added: Number(data) };
}

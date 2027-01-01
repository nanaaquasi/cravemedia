import { shelfEdit } from "@/lib/theme";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { getSessionUser } from "@/lib/auth/get-session-user";
import { getDiscoverCollections, getDiscoverJourneys } from "@/lib/discover";
import type { CollectionSummary } from "./CollectionTile";
import { enabled, preview } from "@/lib/tracking";
import Library from "./Library";
export const metadata = {
  title: shelfEdit ? "CraveShelf · Craveo" : "Library · Craveo",
  robots: { index: false },
};
export default async function Page() {
  if (!enabled) notFound();
  // Preview examples are public and never enter the owner's lists or private diary.
  let examples: CollectionSummary[] = [];
  if (preview && !(await getSessionUser())) {
    const [lists, journeys] = await Promise.all([
      getDiscoverCollections(2).catch(() => []),
      getDiscoverJourneys(2).catch(() => []),
    ]);
    examples = [
      ...lists.map((l) => ({
        id: String(l.id),
        name: String(l.name),
        count: l.item_count,
        journey: false,
        visible: true,
        covers: l.items.map((i) => i.image_url),
      })),
      ...journeys.map((j) => ({
        id: j.id,
        name: j.title,
        count: j.total_items ?? j.items.length,
        journey: true,
        visible: true,
        covers: j.items.map((i) => i.posterUrl ?? null),
      })),
    ];
  }
  return (
    <Suspense fallback={<p>Loading Library…</p>}>
      <Library examples={examples} />
    </Suspense>
  );
}

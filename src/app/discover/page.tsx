import { discoveryEdit } from "@/lib/theme";
import { madeForYou, uniqueRows } from "@/lib/personalization";
import { DiscoverPicks } from "@/components/discover/DiscoverPicks";
import { challengesEnabled } from "@/lib/challenge";
import ChallengeShelf from "@/components/challenge/ChallengeShelf";
import { Suspense, type ComponentProps } from "react";
import { getDiscoverCollections, getDiscoverJourneys } from "@/lib/discover";
import { getTrendingMedia } from "@/lib/discover-trending";
import { getDiscoverWatchStatusesForItems } from "@/lib/discover-watched";
import { getSessionUser } from "@/lib/auth/get-session-user";
import { createClient } from "@/lib/supabase/server";
import { DiscoverHeader } from "@/components/discover/DiscoverHeader";
import { TrendingMedia } from "@/components/discover/TrendingMedia";
import { TrendingSection } from "@/components/discover/TrendingSection";
import { BrowseByMood } from "@/components/discover/BrowseByMood";
import { JoinCraveo } from "@/components/discover/JoinCraveo";
import { JourneyShowcase } from "@/components/account/JourneyShowcase";
import { SiteFooter } from "@/components/SiteFooter";
import type { Journey } from "@/components/account/queries";

async function Trending() {
  // Only the public catalog is shared. Reuse the layout's request-scoped user.
  const [raw, user] = await Promise.all([
    getTrendingMedia().catch(() => ({
      trending: [],
      popular: [],
      trendingAnime: [],
      popularAnime: [],
    })),
    getSessionUser(),
  ]);
  const [trending, popular, trendingAnime, popularAnime] = uniqueRows([
    raw.trending,
    raw.popular,
    raw.trendingAnime,
    raw.popularAnime,
  ]);
  const media = madeForYou
    ? { trending, popular, trendingAnime, popularAnime }
    : raw;
  // Only signed-in Quick Add needs a synopsis. Keep the shared catalog intact.
  const forCards = (rows: typeof media.trending) =>
    user ? rows : rows.map((row) => ({ ...row, overview: null }));
  const items = Object.values(media)
    .flat()
    .map(({ type, id }) => ({ type, id }));
  const status =
    user && items.length
      ? await getDiscoverWatchStatusesForItems(
          await createClient(),
          user.id,
          items,
        )
      : null;

  return (
    <>
      <TrendingMedia
        trending={forCards(media.trending)}
        popular={forCards(media.popular)}
        trendingAnime={forCards(media.trendingAnime)}
        popularAnime={forCards(media.popularAnime)}
        initialWatchedKeys={status?.watchedKeys ?? []}
        initialWatchingKeys={status?.watchingKeys ?? []}
      />
      {challengesEnabled && <ChallengeShelf compact />}
      {madeForYou && (
        <DiscoverPicks exclude={items.map((i) => i.type + ":" + i.id)} />
      )}
    </>
  );
}

async function Collections() {
  const collections = await getDiscoverCollections(12).catch(() => []);
  return (
    <TrendingSection
      collections={
        collections as unknown as ComponentProps<
          typeof TrendingSection
        >["collections"]
      }
    />
  );
}

async function Journeys() {
  const journeys = await getDiscoverJourneys(12).catch(() => []);
  return (
    <section className="mb-12">
      <JourneyShowcase
        journeys={journeys as unknown as Journey[]}
        title="Featured Journeys"
        featured={discoveryEdit}
        description={
          discoveryEdit
            ? undefined
            : "Curated sequences where each pick leads to the next—follow a path through movies, shows, or music with smooth transitions and a clear narrative arc."
        }
      />
    </section>
  );
}

function RowPlaceholder({ posters = false }: { posters?: boolean }) {
  return (
    <div
      aria-hidden
      className="mb-12 overflow-hidden motion-safe:animate-pulse"
    >
      <div className="mb-4 h-14 w-48 rounded-xl bg-white/5" />
      <div className="flex gap-4">
        {Array.from({ length: posters ? 9 : 5 }, (_, i) => (
          <div
            key={i}
            className={`shrink-0 rounded-2xl bg-white/5 ${posters ? "h-64 w-36" : "h-80 w-72"}`}
          />
        ))}
      </div>
    </div>
  );
}

export default function DiscoverPage() {
  return (
    <main className="discover-page flex-1 flex flex-col pb-16">
      <DiscoverHeader />
      {(madeForYou || discoveryEdit) && <BrowseByMood compact />}
      {discoveryEdit && (
        <Suspense fallback={<RowPlaceholder />}>
          <Journeys />
        </Suspense>
      )}
      <Suspense
        fallback={
          <>
            <RowPlaceholder posters />
            <RowPlaceholder posters />
          </>
        }
      >
        <Trending />
      </Suspense>
      <Suspense fallback={<RowPlaceholder />}>
        <Collections />
      </Suspense>
      {!discoveryEdit && (
        <Suspense fallback={<RowPlaceholder />}>
          <Journeys />
        </Suspense>
      )}
      {!discoveryEdit && !madeForYou && <BrowseByMood />}
      <JoinCraveo />
      <SiteFooter />
    </main>
  );
}

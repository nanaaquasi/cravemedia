import { identityEnabled } from "@/lib/identity";
import Link from "next/link";
import {
  ArrowRight,
  ChevronRight,
  Plus,
  Route,
  BookMarked,
  Activity as Pulse,
} from "lucide-react";
import { useDiary } from "@/components/tracking/Diary";
import CoverStrip from "@/components/CoverStrip";
import { useLists } from "@/hooks/useLists";
import { useSession } from "@/context/SessionContext";
import { preview, type Activity } from "@/lib/tracking";
import {
  CollectionTile,
  createHref,
  summarizeCollection,
  type CollectionSummary,
} from "./CollectionTile";

function ShelfRow({
  journey,
  examples,
}: {
  journey: boolean;
  examples: CollectionSummary[];
}) {
  const { user, isLoading } = useSession();
  const { lists, isLoading: loading, loadFailed, refreshLists } = useLists();
  const name = journey ? "Journey" : "Cravelist";
  const href = journey ? "/library?tab=journeys" : "/library?tab=cravelists";
  const own = lists.filter((l) => !!l.isJourney === journey);
  const example = preview && !user && !own.length;
  const cards = example
    ? examples.filter((l) => l.journey === journey)
    : own.slice(0, 4).map(summarizeCollection);
  const Icon = journey ? Route : BookMarked;
  return (
    <section aria-label={"My " + name + "s"}>
      <div className="shelf-heading">
        <h2>
          <Link href={href}>
            <Icon size={19} /> My {name}s <ChevronRight size={17} />
          </Link>
        </h2>
        <Link
          className="shelf-new"
          href={createHref(journey, !!user)}
          aria-label={"New " + name}
        >
          <Plus size={17} />
          New
        </Link>
      </div>
      {isLoading || loading ? (
        <div
          className="h-44 rounded-2xl bg-white/5 motion-safe:animate-pulse"
          role="status"
          aria-label="Loading collections"
        />
      ) : loadFailed ? (
        <button className="shelf-empty" onClick={() => void refreshLists()}>
          Couldn’t load {name}s. Retry
        </button>
      ) : cards.length ? (
        <div className="shelf-rail">
          {cards.map((item) => (
            <CollectionTile item={item} key={item.id} example={example} />
          ))}
          {own.length > cards.length && (
            <Link className="shelf-all" href={href}>
              All {own.length} {name}s <ArrowRight size={17} />
            </Link>
          )}
        </div>
      ) : (
        <Link className="shelf-empty" href={href}>
          {journey
            ? "Build a Journey or find one to follow"
            : "Start a Cravelist to share with friends"}
          <ArrowRight size={18} />
        </Link>
      )}
    </section>
  );
}

export default function CraveShelf({
  examples,
  progress,
  finished,
}: {
  examples: CollectionSummary[];
  progress: Activity[];
  finished: number;
}) {
  const { ready, latest, error } = useDiary();
  const covers = [...progress, ...latest.values()].map((a) => a.poster);
  return (
    <main className="crave-shelf mx-auto w-full max-w-4xl pb-28 pt-3 sm:pt-8">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-3xl sm:text-5xl font-bold tracking-tight">
          Crave<span className="text-purple-400">Shelf</span>
        </h1>
        {identityEnabled && (
          <Link
            href="/diary"
            className="text-sm text-purple-400 inline-flex items-center gap-1 min-h-11"
          >
            My diary <ArrowRight size={16} />
          </Link>
        )}
      </header>
      <Link className="shelf-tracker" href="/library?tab=progress">
        <div>
          <h2>
            <Pulse size={20} /> My tracking
          </h2>
          {preview && (
            <span className="text-xs text-purple-200">Sample history</span>
          )}
          <p>
            {error
              ? "Retry loading activity"
              : !ready
                ? "Loading activity…"
                : !latest.size
                  ? "Keep track of what you watch and read."
                  : progress.length +
                    " in progress · " +
                    finished +
                    " completed"}
          </p>
          <strong>
            View tracking <ArrowRight size={16} />
          </strong>
        </div>
        <CoverStrip lead={false} images={covers} />
      </Link>
      <ShelfRow journey={false} examples={examples} />
      <ShelfRow journey examples={examples} />
    </main>
  );
}

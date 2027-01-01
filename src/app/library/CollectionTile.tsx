import { shelfEdit } from "@/lib/theme";
import type { SavedList } from "@/lib/types";
import Link from "next/link";
import {
  Globe,
  LockKeyhole,
  Plus,
  Share2,
  ArrowUpRight,
  LibraryBig,
} from "lucide-react";
import CoverStrip from "@/components/CoverStrip";

export type CollectionSummary = {
  id: string;
  name: string;
  journey: boolean;
  covers: (string | null)[];
  count: number;
  visible: boolean;
};

export function summarizeCollection(list: SavedList): CollectionSummary {
  return {
    id: list.id,
    name: list.name,
    journey: !!list.isJourney,
    visible: !!list.isPublic,
    count: list.items.length,
    covers: list.items.map((item) => item.posterUrl),
  };
}

export function createHref(journey: boolean, signedIn: boolean) {
  const path = journey ? "/collections/new?journey=1" : "/collections/new";
  return signedIn ? path : "/login?next=" + encodeURIComponent(path);
}

export function CollectionTile({
  item,
  example = false,
}: {
  item: CollectionSummary;
  example?: boolean;
}) {
  const { journey, id, name, covers, count, visible } = item;
  const path = (journey ? "/journey/" : "/collections/") + id;
  const unit = journey ? "chapter" : "title";
  return (
    <article className={shelfEdit ? "shelf-tile" : "library-tile"}>
      {shelfEdit ? (
        <Link
          href={path}
          prefetch={false}
          className={
            "community-card " + (journey ? "featured-journey" : "curated")
          }
        >
          <CoverStrip lead={false} images={covers} />
          <span className="flex items-center gap-1.5 text-xs text-purple-200">
            {visible ? <Globe size={14} /> : <LockKeyhole size={14} />}
            {example ? "Public example" : visible ? "Public" : "Private"}
          </span>
          <h3>{name}</h3>
          <small>
            {count} {unit}
            {count === 1 ? "" : "s"}
          </small>
        </Link>
      ) : (
        <Link href={path} prefetch={false} className="tile-main">
          <div className="tile-art">
            <LibraryBig aria-hidden size={26} />
            <CoverStrip lead={false} images={covers} />
          </div>
          <div className="min-w-0">
            <p className="flex items-center gap-1.5 text-xs text-zinc-400">
              {visible ? <Globe size={13} /> : <LockKeyhole size={13} />}
              {visible ? "Public" : "Private"} · {count} {unit}
              {count === 1 ? "" : "s"}
            </p>
            <h3 className="font-bold text-lg leading-tight mt-2 line-clamp-3 break-words">
              {name}
            </h3>
          </div>
        </Link>
      )}
      <div className="tile-actions">
        {!example && !journey ? (
          <Link
            href={path + "?action=add"}
            prefetch={false}
            aria-label={"Add titles to " + name}
          >
            <Plus size={16} /> Add titles
          </Link>
        ) : (
          <Link href={path} prefetch={false}>
            {journey ? "Open Journey" : "View Cravelist"}
            <ArrowUpRight size={15} />
          </Link>
        )}
        <Link
          href={path + "?action=share"}
          prefetch={false}
          aria-label={"Share " + name}
        >
          <Share2 size={15} /> Share
        </Link>
      </div>
    </article>
  );
}

"use client";
import { useState, useEffect } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  CollectionTile,
  createHref,
  summarizeCollection,
  type CollectionSummary,
} from "./CollectionTile";
import {
  Search,
  ChevronLeft,
  ArrowUpDown,
  Plus,
  Ellipsis,
  LockKeyhole,
  LibraryBig,
} from "lucide-react";
import {
  useDiary,
  OpenLog,
  measure,
  LogButton,
} from "@/components/tracking/Diary";
import CraveShelf from "./CraveShelf";
import { trackingEdit, shelfEdit } from "@/lib/theme";
import Row from "@/components/tracking/Row";
import {
  preview,
  keyOf,
  asTitle,
  formats,
  type Title,
  type Activity,
} from "@/lib/tracking";
import { useLists } from "@/hooks/useLists";
import { useSession } from "@/context/SessionContext";
const sections = [
  "In Progress",
  "Saved",
  "Completed",
  "Cravelists",
  "Journeys",
  "History",
];
const labels = {
  started: "Started",
  completed: "Finished",
  rewatch: "Revisited",
  saved: "Saved",
  episode: "Watched",
  caught_up: "Caught up",
};
const ongoing = (a: Activity) =>
  ["started", "episode", "caught_up"].includes(a.kind);
function detail(a: Activity) {
  return [
    a.episode ? "S" + a.season + " · E" + a.episode : formats[a.media_type],
    labels[a.kind],
    a.experienced_on || (a.episode ? "Earlier" : ""),
    a.rating ? "★ " + a.rating : "",
  ]
    .filter(Boolean)
    .join("  ·  ");
}
const tabs = [
  "progress",
  "saved",
  "completed",
  "cravelists",
  "journeys",
  "history",
];
export default function Library({
  examples,
}: {
  examples: CollectionSummary[];
}) {
  const { active, rows, latest, open, ready, error, retry } = useDiary();
  const { isLoading, user } = useSession();
  const {
    lists,
    isLoading: loadingLists,
    loadFailed,
    refreshLists,
  } = useLists();
  const params = useSearchParams();
  const requested = tabs.indexOf(params.get("tab") ?? "");
  const section = Math.max(0, requested);
  const personal = section === 3 || section === 4;
  const journey = section === 4;
  const [q, search] = useState(""),
    [filter, setFilter] = useState(""),
    [asc, sort] = useState(false),
    [limit, more] = useState(30);
  useEffect(() => {
    if (active) measure("Library opened");
  }, [active]);
  if (!active)
    return isLoading ? null : (
      <Link className="text-purple-300" href="/login?next=/library">
        Sign in to open your Library
      </Link>
    );
  const titles = [...latest.values()];
  const finished = titles.filter((a) =>
    ["completed", "rewatch"].includes(a.kind),
  ).length;
  if (shelfEdit && requested < 0)
    return (
      <CraveShelf
        examples={examples}
        progress={titles.filter(ongoing)}
        finished={finished}
      />
    );
  const matches = (i: Title) =>
    (!filter || i.type === filter) &&
    i.title.toLowerCase().includes(q.toLowerCase().trim());
  const entries = personal
    ? []
    : (section === 5
        ? rows.filter((a) => a.kind !== "saved")
        : titles.filter((a) =>
            section === 0
              ? ongoing(a)
              : section === 1
                ? a.kind === "saved"
                : ["completed", "rewatch"].includes(a.kind),
          )
      ).filter((a) => matches(asTitle(a)));
  if (section === 5)
    entries.sort(
      (a, b) =>
        (b.experienced_on || "").localeCompare(a.experienced_on || "") ||
        (b.season || 0) - (a.season || 0) ||
        (b.episode || 0) - (a.episode || 0),
    );
  const saved =
    section === 1
      ? [
          ...new Map(
            lists
              .filter((l) => !l.isJourney)
              .flatMap((l) => l.items)
              .filter(
                (i) => i.externalId && matches(i) && !latest.has(keyOf(i)),
              )
              .map((i) => [keyOf(i), i]),
          ).values(),
        ]
      : [];
  const collections =
    section === 3 || section === 4
      ? lists.filter(
          (l) =>
            !!l.isJourney === (section === 4) &&
            l.name.toLowerCase().includes(q.trim().toLowerCase()) &&
            (!filter || l.items.some((i) => i.type === filter)),
        )
      : [];
  if (asc) {
    entries.reverse();
    saved.reverse();
    collections.reverse();
  }
  const total = entries.length + saved.length + collections.length;
  let summary =
    titles.filter(ongoing).length + " in progress · " + finished + " completed";
  if (personal || (trackingEdit && ready)) {
    if (shelfEdit && section === 1 && !q && !filter) summary = total + " saved";
    else if (q || filter)
      summary = total + (total === 1 ? " match" : " matches");
    else if (section === 3 || section === 4)
      summary = total + " in your collection";
    else if (section === 5)
      summary = total + (total === 1 ? " entry" : " entries");
  }
  const viewButtons = (
    <div
      role="group"
      aria-label={shelfEdit ? "Tracking view" : "Library view"}
      className={
        "segment-control grid gap-1 p-1 bg-white/[.04] rounded-2xl border border-white/10 " +
        (shelfEdit
          ? "grid-cols-2 min-[380px]:grid-cols-[1.25fr_0.85fr_1.25fr_0.9fr]"
          : "grid-cols-3 xl:flex xl:justify-between xl:gap-2")
      }
    >
      {sections.map((s, n) =>
        shelfEdit && (n === 3 || n === 4) ? null : (
          <button
            type="button"
            key={s}
            aria-pressed={n === section}
            onClick={() => {
              const url = new URL(window.location.href);
              url.searchParams.set("tab", tabs[n]);
              window.history.replaceState(null, "", url);
              if (personal !== (n === 3 || n === 4)) {
                search("");
                setFilter("");
              }
              more(30);
            }}
            className={
              "py-2.5 px-1 xl:px-3 cursor-pointer text-xs sm:text-sm font-semibold rounded-xl border " +
              (n === section
                ? "text-purple-200 border-purple-400/30 bg-purple-500/20"
                : "text-zinc-300 border-transparent hover:bg-white/5")
            }
          >
            {s}
          </button>
        ),
      )}
    </div>
  );
  return (
    <div className="personal-library mx-auto w-full max-w-4xl pt-3 sm:pt-8 pb-28 space-y-6">
      {shelfEdit ? (
        <header className="space-y-3">
          <Link
            className="inline-flex items-center gap-1 min-h-11 text-sm text-zinc-400"
            href="/library"
          >
            <ChevronLeft size={16} /> CraveShelf
          </Link>
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <h1 className="font-bold text-2xl sm:text-4xl">
              {personal ? "My " + sections[section] : "My tracking"}
            </h1>
            {personal ? (
              <Link
                className="primary-action px-4 py-3 rounded-full inline-flex gap-1 items-center text-sm font-semibold"
                href={createHref(journey, !!user)}
              >
                <Plus size={16} />
                {journey ? "New Journey" : "New Cravelist"}
              </Link>
            ) : (
              <OpenLog />
            )}
          </div>
          {!personal && viewButtons}
          <div className="flex items-center justify-between gap-2 flex-wrap text-zinc-400">
            <p aria-live="polite" className="text-sm">
              {personal && !user ? null : summary}
            </p>
            {!personal && (
              <span className="flex items-center gap-1.5 text-xs">
                <LockKeyhole size={13} />
                {preview ? "Sample history" : "Private"}
              </span>
            )}
          </div>
        </header>
      ) : (
        <>
          <header className="space-y-4">
            <div className="meta-label flex items-center gap-1.5 text-xs font-medium text-purple-300">
              {trackingEdit && (section === 3 || section === 4) ? (
                <>
                  <LibraryBig size={14} /> Your collections
                </>
              ) : (
                <>
                  <LockKeyhole size={13} />{" "}
                  {preview ? "Preview · Sample history" : "Private tracking"}
                </>
              )}
            </div>
            <div className="flex justify-between items-center gap-2">
              <h1 className="text-3xl sm:text-5xl font-bold tracking-tight">
                Library
              </h1>
              <OpenLog />
            </div>
            <p className="text-sm text-zinc-400" aria-live="polite">
              {summary}
            </p>
          </header>
          {viewButtons}
          {personal && (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-xl font-bold">
                {journey ? "My Journeys" : "My Cravelists"}
              </h2>
              <Link
                className="primary-action inline-flex items-center justify-center gap-1.5 px-4 py-3 rounded-full text-sm font-semibold"
                href={createHref(journey, !!user)}
              >
                <Plus size={16} />
                {journey ? "New Journey" : "New Cravelist"}
              </Link>
            </div>
          )}
        </>
      )}
      <div className="library-tools flex items-center gap-2 text-sm">
        <label className="flex gap-2 items-center rounded-full focus-within:border-purple-400 border border-white/10 px-3 py-2.5 min-w-0 flex-1 bg-white/5">
          <Search size={17} className="text-zinc-400 shrink-0" />
          <input
            className="w-full min-w-0 outline-none"
            placeholder={
              shelfEdit
                ? personal
                  ? "Search " + sections[section]
                  : "Search titles"
                : "Search Library"
            }
            aria-label={
              shelfEdit
                ? personal
                  ? "Search " + sections[section]
                  : "Search titles"
                : "Search Library"
            }
            value={q}
            onChange={(e) => search(e.target.value)}
          />
        </label>
        <select
          aria-label="Format"
          className="bg-zinc-900 border border-white/10 rounded-full p-2"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
        >
          <option value="">All</option>
          {Object.entries(formats).map(([v, name]) => (
            <option key={v} value={v}>
              {name}
            </option>
          ))}
        </select>
        <button
          aria-label={asc ? "Oldest first" : "Newest first"}
          onClick={() => sort(!asc)}
          className="size-10 shrink-0 rounded-full border border-white/10 grid place-items-center"
        >
          <ArrowUpDown size={17} className={asc ? "text-purple-300" : ""} />
        </button>
      </div>
      {personal && (loadingLists || isLoading) ? (
        <p role="status">Loading collections…</p>
      ) : personal && loadFailed ? (
        <button className="shelf-empty" onClick={() => void refreshLists()}>
          Couldn’t load your collections. Retry
        </button>
      ) : personal && !total && !q && !filter ? (
        <>
          <p className="text-sm text-zinc-400">
            {!user ? (
              <Link
                className="text-purple-300"
                href={
                  "/login?next=" +
                  encodeURIComponent("/library?tab=" + tabs[section])
                }
              >
                Sign in to see your own {sections[section]}.
              </Link>
            ) : journey ? (
              "Build a Journey from a Cravelist or save one from Discover."
            ) : (
              "Create your first Cravelist, then add titles and share it with friends."
            )}
          </p>
          {journey && (
            <Link
              className="inline-block text-sm text-purple-300"
              href="/discover#featured-journeys"
            >
              Explore Journeys ↗
            </Link>
          )}
          {!user && examples.some((e) => e.journey === journey) && (
            <section className="space-y-3">
              <h3 className="text-sm font-semibold">
                Preview · Public examples
              </h3>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                {examples
                  .filter((e) => e.journey === journey)
                  .map((item) => (
                    <CollectionTile key={item.id} item={item} example />
                  ))}
              </div>
            </section>
          )}
        </>
      ) : !personal && !ready ? (
        error ? (
          <button onClick={retry}>Retry loading Library</button>
        ) : (
          <p>Loading your Library…</p>
        )
      ) : !total ? (
        <div className="text-center py-12 space-y-3 rounded-3xl border border-white/10 bg-linear-to-b from-purple-900/15 to-transparent">
          <LibraryBig className="mx-auto text-purple-300" size={36} />
          <p>{q || filter ? "No matching titles" : "Nothing here yet"}</p>
          {personal ? (
            <button
              className="text-purple-300"
              onClick={() => {
                search("");
                setFilter("");
              }}
            >
              Clear filters
            </button>
          ) : (
            <button onClick={() => open()} className="text-purple-300">
              Log a title
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
          {entries.slice(0, limit).map((a) => {
            const item = asTitle(a);
            return (
              <Row
                key={a.id}
                item={item}
                subtitle={detail(a)}
                onClick={() =>
                  open({ item, edit: section === 5 ? a : undefined })
                }
              >
                {section !== 5 && <LogButton item={item} />}
                <button
                  className="p-2 cursor-pointer text-zinc-300"
                  aria-label={"Edit " + item.title}
                  onClick={() => open({ item, edit: a })}
                >
                  <Ellipsis size={18} />
                </button>
              </Row>
            );
          })}
          {saved.slice(0, Math.max(0, limit - entries.length)).map((i) => (
            <Row
              subtitle={
                trackingEdit ? formats[i.type] + " · In a Cravelist" : undefined
              }
              key={keyOf(i)}
              item={i}
              onClick={() => open({ item: i })}
            >
              <LogButton item={i} />
            </Row>
          ))}
          {collections.slice(0, limit).map((l) => (
            <CollectionTile key={l.id} item={summarizeCollection(l)} />
          ))}
        </div>
      )}
      {total > limit && (
        <button onClick={() => more(limit + 30)}>Show more</button>
      )}
    </div>
  );
}

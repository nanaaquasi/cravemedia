"use client";
import { useState, useEffect } from "react";
import Link from "next/link";
import {
  Search,
  ArrowUpDown,
  ChevronRight,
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
import { trackingEdit } from "@/lib/theme";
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
export default function Library() {
  const { active, rows, latest, open, ready, error, retry } = useDiary();
  const { isLoading } = useSession();
  const { lists } = useLists();
  const [section, select] = useState(0),
    [q, search] = useState(""),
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
  const matches = (i: Title) =>
    (!filter || i.type === filter) &&
    i.title.toLowerCase().includes(q.toLowerCase().trim());
  const entries = (
    section === 5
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
  const finished = titles.filter((a) =>
    ["completed", "rewatch"].includes(a.kind),
  ).length;
  let summary =
    titles.filter(ongoing).length + " in progress · " + finished + " completed";
  if (trackingEdit && ready) {
    if (q || filter) summary = total + (total === 1 ? " match" : " matches");
    else if (section === 3 || section === 4)
      summary = total + " in your collection";
    else if (section === 5)
      summary = total + (total === 1 ? " entry" : " entries");
  }
  return (
    <div className="personal-library mx-auto w-full max-w-4xl pt-3 sm:pt-8 pb-28 space-y-6">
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
      <div className="segment-control grid grid-cols-3 gap-1 p-1 xl:flex xl:justify-between xl:gap-2 bg-white/[.04] rounded-2xl border border-white/10">
        {sections.map((s, n) => (
          <button
            key={s}
            aria-pressed={n === section}
            onClick={() => {
              select(n);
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
        ))}
      </div>
      <div className="library-tools flex items-center gap-2 text-sm">
        <label className="flex gap-2 items-center rounded-full focus-within:border-purple-400 border border-white/10 px-3 py-2.5 min-w-0 flex-1 bg-white/5">
          <Search size={17} className="text-zinc-400 shrink-0" />
          <input
            className="w-full min-w-0 outline-none"
            placeholder="Search Library"
            aria-label="Search Library"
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
      {!ready ? (
        error ? (
          <button onClick={retry}>Retry loading Library</button>
        ) : (
          <p>Loading your Library…</p>
        )
      ) : !total ? (
        <div className="text-center py-12 space-y-3 rounded-3xl border border-white/10 bg-linear-to-b from-purple-900/15 to-transparent">
          <LibraryBig className="mx-auto text-purple-300" size={36} />
          <p>{q || filter ? "No matching titles" : "Nothing here yet"}</p>
          {section === 3 ? (
            <Link className="text-purple-300" href="/collections/new">
              Create a Cravelist
            </Link>
          ) : section === 4 ? (
            <Link href="/discover" className="text-purple-300">
              Explore Journeys
            </Link>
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
            <Link
              key={l.id}
              className="p-4 flex gap-2 items-center rounded-2xl bg-white/5 border border-white/10"
              href={(l.isJourney ? "/journey/" : "/collections/") + l.id}
            >
              <span className="flex-1 min-w-0 break-words">
                {l.name}
                <span className="block text-zinc-400 text-sm">
                  {l.items.length} {l.items.length === 1 ? "title" : "titles"}
                  {trackingEdit &&
                    typeof l.isPublic === "boolean" &&
                    (l.isPublic ? " · Public" : " · Private")}
                </span>
              </span>
              <ChevronRight size={18} />
            </Link>
          ))}
        </div>
      )}
      {total > limit && (
        <button onClick={() => more(limit + 30)}>Show more</button>
      )}
    </div>
  );
}

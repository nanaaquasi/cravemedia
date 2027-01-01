"use client";
import { useEffect, useState, useRef } from "react";
import {
  ArrowLeft,
  ChevronRight,
  LockKeyhole,
  Search,
  Star,
  X,
} from "lucide-react";
import {
  day,
  keyOf,
  asTitle,
  selectEpisodes,
  formats,
  preview,
  type Title,
  type Episode,
  type Kind,
} from "@/lib/tracking";
import { getEpisodes } from "@/app/actions/tracking";
import { parseRuntimeMinutes } from "@/lib/runtime";
import { useDiary, measure, LogButton, type Selection } from "./Diary";
import { trackingEdit } from "@/lib/theme";
import Row from "./Row";
const pill = (on: boolean) =>
  "choice-chip shrink-0 rounded-full px-3 py-2 text-xs font-medium cursor-pointer border " +
  (on
    ? "is-selected bg-purple-500/20 border-purple-400/50 text-purple-200"
    : "bg-white/5 border-white/10 text-zinc-300 hover:bg-white/10");
const input =
  "rounded-xl border border-white/10 bg-zinc-900 text-sm px-3 py-2.5 min-w-0 w-full [color-scheme:dark]";
function Picker({ choose }: { choose: (s: Title) => void }) {
  const { rows, latest, recent } = useDiary();
  const [q, setQ] = useState(""),
    [type, setType] = useState("all"),
    [results, setResults] = useState<Title[]>([]),
    [status, setStatus] = useState(""),
    [attempt, retry] = useState(0);
  const term = q.trim();
  useEffect(() => {
    if (term.length < 2) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setStatus("Searching…");
      try {
        const res = await fetch(
          "/api/search/media?mode=quick&type=" +
            type +
            "&q=" +
            encodeURIComponent(term),
          { signal: controller.signal },
        );
        if (!res.ok) throw Error();
        const { items } = await res.json();
        if (!controller.signal.aborted) {
          setResults(items);
          setStatus(items.length ? "" : "No matches. Try another title.");
        }
      } catch {
        if (!controller.signal.aborted) setStatus("Search unavailable.");
      }
    }, 250);
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [term, type, attempt]);
  function subtitle(item: Title) {
    const activity = latest.get(keyOf(item));
    const year = "year" in item && item.year ? " · " + item.year : "";
    if (trackingEdit && activity?.episode)
      return (
        "TV · " +
        (activity.kind === "caught_up" ? "Caught up to " : "Watched ") +
        "S" +
        activity.season +
        " E" +
        activity.episode
      );
    return formats[item.type] + year;
  }
  const filter = (i: Title) => type === "all" || type === i.type;
  const ongoing = [...latest.values()]
    .filter((a) => ["started", "episode", "caught_up"].includes(a.kind))
    .map(asTitle)
    .filter(filter);
  const groups: [string, Title[]][] =
    term.length >= 2
      ? [[status || "Results", status ? [] : results]]
      : [
          ["Continue tracking", ongoing],
          ["Recently viewed", recent.filter(filter)],
          [
            "Saved for later",
            [...latest.values()]
              .filter((a) => a.kind === "saved")
              .map(asTitle)
              .filter(filter),
          ],
        ];
  return (
    <>
      <h2 className="font-bold text-2xl tracking-tight">
        What did you watch or read?
      </h2>
      <div className="relative">
        <Search size={18} className="absolute top-3.5 left-4 text-zinc-400" />
        <input
          aria-label="Search titles"
          placeholder="Search movies, shows, books…"
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            if (e.target.value.trim() !== term) setStatus("Searching…");
          }}
          className={input + " pl-11! py-3! rounded-full!"}
        />
      </div>
      <div className="format-choices flex gap-1.5 flex-wrap">
        {Object.entries({ all: "All", ...formats }).map(([v, name]) => (
          <button
            className={pill(type === v)}
            aria-pressed={type === v}
            key={v}
            onClick={() => {
              if (v === type) return;
              setType(v);
              setStatus("Searching…");
            }}
          >
            {name}
          </button>
        ))}
      </div>
      {!rows.length && !recent.length && term.length < 2 && (
        <p className="text-zinc-400 text-sm">
          Search for your first title to start your private history.
        </p>
      )}
      {groups.map(([label, items]) =>
        !items.length && term.length < 2 ? null : (
          <section className="space-y-2" key={label}>
            <h3 className="text-sm font-semibold" aria-live="polite">
              {label}
            </h3>
            {label === "Search unavailable." && (
              <button
                className={pill(false)}
                onClick={() => retry(attempt + 1)}
              >
                Retry
              </button>
            )}
            {items.map((i, n) => (
              <Row
                key={keyOf(i) + n}
                item={i}
                subtitle={subtitle(i)}
                onClick={() => {
                  measure("Search result selected");
                  choose(i);
                }}
              >
                <LogButton item={i} />
                <button
                  aria-label={"Details for " + i.title}
                  onClick={() => choose(i)}
                >
                  <ChevronRight size={17} />
                </button>
              </Row>
            ))}
          </section>
        ),
      )}
    </>
  );
}
function Form({ selection, back }: { selection: Selection; back: () => void }) {
  const { rows, send, busy, latest } = useDiary();
  const { edit } = selection;
  const item = selection.item || asTitle(edit!);
  const id = item.externalId!;
  const tv = item.type === "tv",
    book = item.type === "book";
  const prev = latest.get(keyOf(item));
  const again = rows.some(
    (a) =>
      a.media_id === id &&
      a.media_type === item.type &&
      ["completed", "rewatch"].includes(a.kind),
  );
  const [kind, setKind] = useState<Kind>(
    edit?.kind ||
      (selection.saveLater && !prev
        ? "saved"
        : tv
          ? "episode"
          : again
            ? "rewatch"
            : "completed"),
  );
  const [date, setDate] = useState(edit ? edit.experienced_on || "" : day()),
    [rating, setRating] = useState(Number(edit?.rating || 0)),
    [note, setNote] = useState(edit?.note || "");
  const [index, setIndex] = useState<Episode[] | null>(null),
    [failed, setFailed] = useState(false),
    [attempt, retry] = useState(0);
  const [season, setSeason] = useState(selection.season || 0),
    [start, setStart] = useState(selection.episode || 0),
    [end, setEnd] = useState(0);
  const [mode, setMode] = useState(selection.wholeSeason ? "Season" : "One");
  const [confirm, setConfirm] = useState(false);
  const [request] = useState(() => crypto.randomUUID());
  const history = rows.filter(
    (a) => a.media_type === item.type && a.media_id === id,
  );
  const needsEpisodes = tv && !edit && kind === "episode" && !index;
  useEffect(() => {
    if (!needsEpisodes) return;
    let live = true;
    getEpisodes(id)
      .then((data) => {
        if (live) setIndex(data);
      })
      .catch(() => {
        if (live) setFailed(true);
      });
    return () => {
      live = false;
    };
  }, [id, needsEpisodes, attempt]);
  const seen = new Set(history.map((a) => a.season + ":" + a.episode));
  const remaining = (index || []).filter(
    (e) => !seen.has(e.season + ":" + e.episode),
  );
  const s = remaining.some((e) => e.season === season)
    ? season
    : remaining[0]?.season || 1;
  const options = remaining.filter((e) => e.season === s);
  const first =
    mode === "Season" || !options.some((e) => e.episode === start)
      ? options[0]?.episode
      : start;
  const last =
    mode === "Season" ? options.at(-1)?.episode : mode === "Range" ? end : 0;
  const catchup = mode === "Catch up";
  const episodes = kind === "episode" && !edit;
  const chosen = first
    ? selectEpisodes(remaining, [], s, first, last || first, catchup)
    : [];
  const choices: [Kind, string][] = [
    [
      tv ? "episode" : again ? "rewatch" : "completed",
      tv
        ? "Episodes"
        : again
          ? book
            ? "Read again"
            : "Rewatch"
          : book
            ? "Finished"
            : "Watched",
    ],
    ["started", book ? "Reading" : "Watching"],
    ["saved", "Save for later"],
  ];
  if (tv && index?.length && !remaining.length && !again)
    choices.push(["completed", "Finish series"]);
  function submit() {
    const extras = {
      date: episodes && catchup ? null : date || null,
      note: note.trim() || null,
      rating: rating || null,
    };
    if (edit) return send({ op: "edit", id: edit.id, ...extras });
    return send({
      op: "log",
      request,
      type: item.type,
      mediaId: id,
      title: item.title,
      poster: item.posterUrl,
      ...extras,
      entries: episodes
        ? chosen.map((e) => ({
            ...e,
            kind: extras.date ? "episode" : "caught_up",
          }))
        : [
            {
              kind,
              minutes:
                item.type === "movie" && ["completed", "rewatch"].includes(kind)
                  ? parseRuntimeMinutes(item.runtime)
                  : null,
            },
          ],
    });
  }
  return (
    <>
      <Row
        item={item}
        onClick={back}
        subtitle={
          edit?.episode
            ? "Season " + edit.season + " · Episode " + edit.episode
            : prev
              ? "In your Library · " + formats[item.type]
              : formats[item.type]
        }
      />
      {!edit && (
        <div className="flex gap-2 flex-wrap">
          {choices.map(([v, name]) => (
            <button
              key={v}
              onClick={() => setKind(v)}
              aria-pressed={kind === v}
              className={pill(kind === v)}
            >
              {name}
            </button>
          ))}
        </div>
      )}
      {episodes &&
        (failed ? (
          <button
            onClick={() => {
              setFailed(false);
              retry(attempt + 1);
            }}
          >
            Episodes unavailable. Retry
          </button>
        ) : !index ? (
          <p>Finding aired episodes…</p>
        ) : !remaining.length ? (
          <p>You’re up to date with aired episodes.</p>
        ) : (
          <>
            <p className="text-sm text-purple-200">
              Up next · S{remaining[0].season} E{remaining[0].episode}
            </p>
            <div className="flex flex-wrap gap-1">
              {["One", "Range", "Season", "Catch up"].map((v) => (
                <button
                  key={v}
                  aria-pressed={v === mode}
                  className={pill(v === mode)}
                  onClick={() => {
                    setMode(v);
                    setEnd(0);
                  }}
                >
                  {v}
                </button>
              ))}
            </div>
            {trackingEdit && (
              <p role="status" className="episode-selection">
                {catchup
                  ? "Historical catch-up · No viewing date"
                  : mode === "Range"
                    ? "Choose the first and last episodes"
                    : mode === "Season"
                      ? "Remaining aired episodes in this season"
                      : "Choose an aired episode"}
              </p>
            )}
            <div className="flex gap-2">
              <select
                className={input}
                aria-label="Season"
                value={s}
                onChange={(e) => {
                  setSeason(+e.target.value);
                  setStart(0);
                  setEnd(0);
                }}
              >
                {[...new Set(remaining.map((e) => e.season))].map((n) => (
                  <option value={n} key={n}>
                    S{n}
                  </option>
                ))}
              </select>
              {mode !== "Season" && (
                <select
                  aria-label="Episode"
                  className={input}
                  value={first}
                  onChange={(e) => {
                    setStart(+e.target.value);
                    setEnd(0);
                  }}
                >
                  {options.map((e) => (
                    <option key={e.episode} value={e.episode}>
                      E{e.episode}
                    </option>
                  ))}
                </select>
              )}
              {mode === "Range" && (
                <select
                  className={input}
                  aria-label="Through episode"
                  value={end || first}
                  onChange={(e) => setEnd(+e.target.value)}
                >
                  {options
                    .filter((e) => e.episode >= first)
                    .map((e) => (
                      <option key={e.episode} value={e.episode}>
                        to E{e.episode}
                      </option>
                    ))}
                </select>
              )}
            </div>
            {catchup && (
              <p className="text-xs text-zinc-400">
                Include all unwatched episodes through this point without adding
                them to today’s recap.
              </p>
            )}
          </>
        ))}
      {kind !== "saved" && !(episodes && catchup) && (
        <>
          <div className="space-y-2">
            <label htmlFor="logdate" className="text-sm font-semibold">
              Date
            </label>
            <div className="flex flex-wrap gap-1.5">
              {[
                ["Today", day()],
                ["Yesterday", day(-1)],
                ["Unknown", ""],
              ].map(([v, d]) => (
                <button
                  aria-pressed={date === d}
                  className={pill(date === d)}
                  key={v}
                  onClick={() => setDate(d)}
                >
                  {v}
                </button>
              ))}
            </div>
            <input
              id="logdate"
              className={input}
              type="date"
              max={day()}
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </div>
          <div className="log-rating flex items-center gap-1">
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                aria-label={n + " stars"}
                aria-pressed={rating === n}
                className="p-1.5"
                key={n}
                onClick={() => setRating(n === rating ? 0 : n)}
              >
                <Star
                  size={23}
                  className={
                    rating >= n
                      ? "fill-amber-300 text-amber-300"
                      : "text-zinc-500"
                  }
                />
              </button>
            ))}
            <span className="text-xs text-zinc-400">
              {trackingEdit && rating ? rating + "/5" : "Optional"}
            </span>
          </div>
          <textarea
            className={input}
            aria-label="Private note"
            maxLength={2000}
            rows={2}
            placeholder="A private thought…"
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
        </>
      )}
      <button
        onClick={submit}
        disabled={busy || (episodes && !chosen.length) || date > day()}
        className="log-submit primary-action w-full font-semibold cursor-pointer rounded-full bg-linear-to-r from-purple-600 to-pink-600 p-3 disabled:opacity-40"
      >
        {busy
          ? "Saving…"
          : edit
            ? "Save changes"
            : episodes
              ? "Log " +
                chosen.length +
                " episode" +
                (chosen.length === 1 ? "" : "s")
              : kind === "saved"
                ? "Save to Library"
                : "Log privately"}
      </button>
      {edit && (
        <button
          className="w-full text-pink-300 text-sm"
          disabled={busy}
          onClick={() =>
            confirm ? send({ op: "remove", id: edit.id }) : setConfirm(true)
          }
        >
          {confirm ? "Confirm removal from private history" : "Remove entry"}
        </button>
      )}
    </>
  );
}
export default function QuickLog({
  selection,
  close,
}: {
  selection: Selection;
  close: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [sel, setSel] = useState(selection);
  const { error, retry, busy } = useDiary();
  const detail = !!(sel.item || sel.edit);
  useEffect(() => {
    const d = ref.current!;
    const trigger = document.activeElement;
    d.showModal();
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      d.close();
      document.body.style.overflow = prev;
      if (
        trigger instanceof HTMLElement &&
        trigger.isConnected &&
        document.activeElement === document.body
      ) {
        trigger.focus({ preventScroll: true });
      }
    };
  }, []);
  const back = () => setSel({});
  return (
    <dialog
      ref={ref}
      aria-label="Quick Log"
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
      className="log-sheet fixed m-auto mb-0 md:mb-auto w-full max-w-lg max-h-[92dvh] rounded-t-3xl md:rounded-3xl text-white bg-[#14131c] border border-white/10 backdrop:bg-black/75 backdrop:backdrop-blur-sm"
    >
      <div className="p-5 sm:p-6 space-y-4 pb-[max(24px,env(safe-area-inset-bottom))] bg-linear-to-b from-purple-500/10 to-transparent">
        <div className="meta-label flex items-center gap-2 text-purple-200 text-xs font-medium">
          {detail && (
            <button aria-label="Back to search" onClick={back}>
              <ArrowLeft size={19} />
              {trackingEdit && <span>Back</span>}
            </button>
          )}
          <LockKeyhole size={14} />
          {preview
            ? trackingEdit
              ? "Preview"
              : "Isolated preview"
            : "Private"}{" "}
          · {sel.edit ? "Edit entry" : "Quick Log"}
          <button
            className="ml-auto rounded-full bg-white/10 p-2"
            aria-label="Close"
            onClick={close}
          >
            <X size={17} />
          </button>
        </div>
        {detail ? (
          <Form selection={sel} back={back} />
        ) : (
          <Picker choose={(item) => setSel({ item })} />
        )}
        {error && (
          <button role="alert" disabled={busy} onClick={retry}>
            {error} Retry
          </button>
        )}
      </div>
    </dialog>
  );
}

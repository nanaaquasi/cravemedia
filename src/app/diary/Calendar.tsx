import { diaryGenres } from "@/app/actions/diary-genres";
import { missingGenres, genreBatchSize } from "@/lib/diary-genres";
import { useMemo, useState, useEffect } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { day, formats, asTitle, type Activity } from "@/lib/tracking";
import { summarize, type Genres } from "@/lib/identity";
import { Totals } from "@/components/profile/Showcase";
const label = (date: Date) =>
  date.toLocaleDateString("en-US", { month: "long", year: "numeric" });
export default function Calendar({
  rows,
  tags,
  genreError,
}: {
  rows: Activity[];
  tags: Genres;
  genreError?: boolean;
}) {
  const [extra, setExtra] = useState<Genres>({});
  const [attempt, retry] = useState(0);
  const [finished, setFinished] = useState("");
  const missing = useMemo(() => missingGenres(rows, tags), [rows, tags]);
  const batchId = JSON.stringify([attempt, missing]);
  const loading = missing.length > 0 && finished !== batchId;
  useEffect(() => {
    if (!missing.length) return;
    let cancelled = false;
    async function enrich() {
      for (let offset = 0; offset < missing.length; offset += genreBatchSize) {
        const labels = await diaryGenres(
          missing.slice(offset, offset + genreBatchSize),
        ).catch(() => null);
        if (cancelled) return;
        if (!labels) break;
        setExtra((previous) => ({ ...previous, ...labels }));
      }
      setFinished(batchId);
    }
    void enrich();
    return () => {
      cancelled = true;
    };
  }, [missing, batchId]);
  const [filter, filterBy] = useState("All");
  const { days, genres, totals, undated, tagged } = useMemo(
    () =>
      summarize(
        rows.filter(
          (a) =>
            filter === "All" ||
            (a.media_type === "book") === (filter === "Reading"),
        ),
        { ...tags, ...extra },
      ),
    [rows, tags, extra, filter],
  );
  const [period, setPeriod] = useState(() => day().slice(0, 7));
  const [selection, select] = useState("");
  const start = new Date(period + "-01T12:00:00");
  const move = (n: number) => {
    const date = new Date(start);
    date.setMonth(date.getMonth() + n);
    setPeriod(day(0, date).slice(0, 7));
    select("");
  };
  const last = new Date(start.getFullYear(), start.getMonth() + 1, 0).getDate();
  const dates = Array.from({ length: last }, (_, i) => day(i, start));
  const active = dates.filter((d) => days.has(d));
  const chosen = selection || active.at(-1) || "";
  const recent = Array.from({ length: 84 }, (_, i) => day(i - 83));
  const activeDays = recent.filter((d) => days.has(d)).length;
  const entries = recent.reduce(
    (sum, d) => sum + (days.get(d)?.length || 0),
    0,
  );
  const events = days.get(chosen) || [];
  return (
    <>
      <div className="id-row" aria-label="Diary filter" role="group">
        {["All", "Watching", "Reading"].map((f) => (
          <button
            className="id-btn"
            key={f}
            aria-pressed={f === filter}
            onClick={() => {
              filterBy(f);
              select("");
            }}
          >
            {f}
          </button>
        ))}
      </div>
      <div className="id-columns">
        <section className="id-panel">
          <div className="id-row">
            <button
              className="id-btn"
              aria-label="Previous month"
              onClick={() => move(-1)}
            >
              <ChevronLeft size={17} />
            </button>
            <h2 aria-live="polite">{label(start)}</h2>
            <button
              className="id-btn"
              aria-label="Next month"
              disabled={period >= day().slice(0, 7)}
              onClick={() => move(1)}
            >
              <ChevronRight size={17} />
            </button>
          </div>
          <div className="id-grid">
            {"MTWTFSS".split("").map((s, i) => (
              <span key={i}>{s}</span>
            ))}
            {dates.map((d, i) => {
              const n = days.get(d)?.length || 0;
              return (
                <button
                  key={d}
                  disabled={d > day()}
                  style={
                    i === 0
                      ? { gridColumnStart: ((start.getDay() + 6) % 7) + 1 }
                      : undefined
                  }
                  data-level={Math.min(3, n)}
                  aria-pressed={d === chosen}
                  aria-label={d + ", " + n + (n === 1 ? " entry" : " entries")}
                  onClick={() => select(d)}
                >
                  {i + 1}
                </button>
              );
            })}
          </div>
          <small>
            {active.length} active {active.length === 1 ? "day" : "days"} ·
            Brighter gold means more entries.
          </small>
          <div className="id-log" aria-live="polite">
            {chosen && (
              <h3>
                {new Date(chosen + "T12:00:00").toLocaleDateString("en-US", {
                  weekday: "long",
                  month: "short",
                  day: "numeric",
                })}
              </h3>
            )}
            {events.map((a) => (
              <div key={a.id}>
                <strong>{asTitle(a).title}</strong>
                <small>
                  {formats[a.media_type]} ·{" "}
                  {a.episode
                    ? "S" + a.season + " E" + a.episode
                    : a.kind === "rewatch"
                      ? "Rewatched"
                      : "Finished"}
                  {a.rating != null ? " · ★ " + a.rating : ""}
                </small>
                {a.note && <p>{a.note}</p>}
              </div>
            ))}
            {!events.length && (
              <p>No dated entries this {chosen ? "day" : "month"}.</p>
            )}
          </div>
        </section>
        <div className="id-stack">
          <section className="id-panel">
            <h2>Lifetime</h2>
            <Totals value={totals} />
            <small>
              Unique titles include completed works and shows with logged
              episodes.{" "}
              {undated > 0 &&
                undated +
                  (undated === 1
                    ? " undated or catch-up entry counts here only."
                    : " undated or catch-up entries count here only.")}
            </small>
          </section>
          <section className="id-panel">
            <h2>Last 12 weeks</h2>
            <div className="id-heat" aria-hidden="true">
              {recent.map((d) => (
                <span
                  key={d}
                  title={d + " · " + (days.get(d)?.length || 0)}
                  data-level={Math.min(3, days.get(d)?.length || 0)}
                />
              ))}
            </div>
            <small>
              {activeDays} active {activeDays === 1 ? "day" : "days"} ·{" "}
              {entries} {entries === 1 ? "entry" : "entries"}
            </small>
          </section>
          <section className="id-panel">
            <h2>Genre mix</h2>
            {genres.slice(0, 6).map(([g, n]) => (
              <div key={g} className="id-genre">
                <span>{g}</span>
                <b>{n}</b>
                <meter min="0" max={tagged} value={n} aria-label={g} />
              </div>
            ))}
            <small role="status">
              {totals.titles === 0
                ? "No finished titles or episodes yet."
                : (loading ? "Loading genres… " : "") +
                  "Based on " +
                  tagged +
                  " of " +
                  totals.titles +
                  " titles."}
            </small>
            {!loading && tagged < totals.titles && (
              <>
                <small>
                  {genreError ? "Some Cravelist data could not load. " : ""}
                  Titles without verified genres are excluded.
                </small>
                <button className="id-btn" onClick={() => retry((n) => n + 1)}>
                  Retry missing genres
                </button>
              </>
            )}
          </section>
        </div>
      </div>
    </>
  );
}

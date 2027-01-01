"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { CalendarGrid } from "@/components/calendar/CalendarGrid";
import { DayDetail } from "@/components/calendar/DayDetail";

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

function localDateKey(d: Date): string {
  const y = d.getFullYear();
  const m = d.getMonth() + 1;
  const day = d.getDate();
  return `${y}-${String(m).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function dateInVisibleMonth(
  dateStr: string,
  y: number,
  month: number,
): boolean {
  const prefix = `${y}-${String(month).padStart(2, "0")}-`;
  return dateStr.startsWith(prefix);
}

export default function CalendarPage() {
  const today = new Date();
  const [year, setYear] = useState(today.getFullYear());
  const [month, setMonth] = useState(today.getMonth() + 1);
  const [byDate, setByDate] = useState<
    Record<
      string,
      {
        id: string;
        type: string;
        title: string;
        posterUrl: string | null;
        releaseDate: string;
        seasonNumber?: number;
        episodeNumber?: number;
        episodeName?: string;
      }[]
    >
  >({});
  const [undated, setUndated] = useState<{ id: string; title: string }[]>([]);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [attempt, retry] = useState(0);
  const dayDetailRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const abort = new AbortController();
    fetch(`/api/calendar/releases?year=${year}&month=${month}`, {
      signal: abort.signal,
    })
      .then((r) => {
        if (!r.ok) throw new Error("Calendar unavailable");
        return r.json();
      })
      .then((data) => {
        if (abort.signal.aborted) return;
        const days = data.byDate ?? {};
        setByDate(days);
        setUndated(data.undated ?? []);
        const todayStr = localDateKey(new Date());
        if (
          days[todayStr]?.length &&
          dateInVisibleMonth(todayStr, year, month)
        ) {
          setSelectedDate((prev) =>
            prev && dateInVisibleMonth(prev, year, month) ? prev : todayStr,
          );
        }
        setLoading(false);
      })
      .catch(() => {
        if (!abort.signal.aborted) {
          setFailed(true);
          setByDate({});
          setLoading(false);
        }
      });
    return () => abort.abort();
  }, [year, month, attempt]);

  const goPrev = () => {
    setSelectedDate(null);
    setFailed(false);
    setLoading(true);
    if (month === 1) {
      setYear((y) => y - 1);
      setMonth(12);
    } else {
      setMonth((m) => m - 1);
    }
  };

  const goNext = () => {
    setSelectedDate(null);
    setFailed(false);
    setLoading(true);
    if (month === 12) {
      setYear((y) => y + 1);
      setMonth(1);
    } else {
      setMonth((m) => m + 1);
    }
  };

  const goToday = () => {
    const t = new Date();
    if (failed) retry((x) => x + 1);
    if (failed || year !== t.getFullYear() || month !== t.getMonth() + 1)
      setLoading(true);
    setFailed(false);
    setSelectedDate(localDateKey(t));
    setYear(t.getFullYear());
    setMonth(t.getMonth() + 1);
  };

  const selectedReleases = selectedDate ? (byDate[selectedDate] ?? []) : [];

  const handleSelectDate = (date: string) => {
    setSelectedDate(date);
    if (byDate[date]?.length)
      requestAnimationFrame(() =>
        dayDetailRef.current?.scrollIntoView({
          behavior: window.matchMedia("(prefers-reduced-motion: reduce)")
            .matches
            ? "instant"
            : "smooth",
          block: "nearest",
        }),
      );
  };
  return (
    <main className="release-calendar flex-1 flex flex-col pb-16">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-white mb-2">Calendar</h1>
        <p className="text-zinc-400">Browse upcoming releases by date</p>
      </div>

      <div className="month-picker flex items-center justify-between mb-6">
        <div className="flex items-center gap-2">
          <button
            type="button"
            aria-label="Previous month"
            onClick={goPrev}
            className="p-2 rounded-lg hover:bg-white/5 transition-colors cursor-pointer"
          >
            <ChevronLeft className="w-5 h-5 text-white" />
          </button>
          <h2
            aria-live="polite"
            className="text-xl font-bold text-white min-w-[200px] text-center"
          >
            {MONTHS[month - 1]} {year}
          </h2>
          <button
            type="button"
            aria-label="Next month"
            onClick={goNext}
            className="p-2 rounded-lg hover:bg-white/5 transition-colors cursor-pointer"
          >
            <ChevronRight className="w-5 h-5 text-white" />
          </button>
        </div>
        <button
          type="button"
          onClick={goToday}
          className="px-4 py-2 rounded-lg bg-white/5 hover:bg-white/10 text-sm font-medium transition-colors cursor-pointer"
        >
          Today
        </button>
      </div>

      {failed ? (
        <div role="alert">
          Couldn’t load releases.{" "}
          <button
            className="primary-action px-4"
            onClick={() => {
              setFailed(false);
              setLoading(true);
              retry((x) => x + 1);
            }}
          >
            Retry
          </button>
        </div>
      ) : loading ? (
        <div role="status" className="flex items-center justify-center py-20">
          <span className="sr-only">Loading releases</span>
          <div className="w-8 h-8 border-2 border-purple-500/30 border-t-purple-500 rounded-full animate-spin" />
        </div>
      ) : (
        <>
          <CalendarGrid
            year={year}
            month={month}
            byDate={byDate}
            selectedDate={selectedDate}
            onSelectDate={handleSelectDate}
          />

          {selectedDate && (
            <div aria-live="polite" ref={dayDetailRef} className="mt-6">
              <DayDetail
                date={selectedDate}
                releases={selectedReleases}
                onClose={() => setSelectedDate(null)}
              />
            </div>
          )}
          {undated.length > 0 && (
            <details
              className="mt-5 rounded-xl border border-white/10 p-4"
              key={month}
            >
              <summary className="cursor-pointer text-sm">
                More TV this month · {undated.length}
              </summary>
              <p className="my-3 text-sm text-zinc-400">
                Episode dates unavailable
              </p>
              {undated.map((show) => (
                <Link
                  className="flex items-center min-h-11 border-t border-white/10 text-sm"
                  key={show.id}
                  href={`/media/tv/${show.id}`}
                >
                  {show.title}
                </Link>
              ))}
            </details>
          )}
        </>
      )}
    </main>
  );
}

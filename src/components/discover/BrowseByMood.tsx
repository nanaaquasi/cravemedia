"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { discoveryEdit } from "@/lib/theme";
import {
  Sparkles,
  Coffee,
  Shuffle,
  History,
  Orbit,
  CloudRain,
  Moon,
  Heart,
  Smile,
  Flame,
  Sunrise,
  Ghost,
  Sun,
  Mountain,
  Compass,
} from "lucide-react";
import { MOOD_CARDS, SURPRISE_QUERIES } from "@/config/home-sections";

const moods = [
  Coffee,
  Shuffle,
  History,
  Orbit,
  CloudRain,
  Moon,
  Heart,
  Smile,
  Flame,
  Sunrise,
  Ghost,
  Sun,
  Mountain,
  Compass,
];

export function BrowseByMood({ compact = false }: { compact?: boolean }) {
  const router = useRouter();

  const handleSearch = (query: string) => {
    router.push(`/?q=${encodeURIComponent(query)}`);
  };

  const [expanded, expand] = useState(false);
  if (compact && discoveryEdit)
    return (
      <section className="mood-panel" aria-label="Browse by mood">
        <div className="flex justify-between items-center gap-2">
          <h2>Browse by mood</h2>
          <button
            onClick={() =>
              handleSearch(
                SURPRISE_QUERIES[
                  Math.floor(Math.random() * SURPRISE_QUERIES.length)
                ],
              )
            }
          >
            <Sparkles size={15} /> Surprise me
          </button>
        </div>
        <div id="mood-grid">
          {MOOD_CARDS.slice(0, expanded ? undefined : 6).map((m, i) => {
            const Icon = moods[i] || Sparkles;
            return (
              <button
                key={m.label}
                onClick={() => handleSearch(m.query)}
                style={{ background: m.gradient }}
              >
                <Icon size={17} />
                {m.label}
              </button>
            );
          })}
        </div>
        <button
          aria-controls="mood-grid"
          aria-expanded={expanded}
          onClick={() => expand((v) => !v)}
        >
          {expanded
            ? "Show fewer moods"
            : "All " + MOOD_CARDS.length + " moods"}
        </button>
      </section>
    );
  if (compact)
    return (
      <section className="mb-7">
        <h2 className="text-xl font-bold mb-3">Browse by mood</h2>
        <div className="flex gap-2 overflow-x-auto scrollbar-hide pb-2">
          <button
            className="inline-flex items-center shrink-0 gap-2 bg-linear-to-r from-purple-600 to-pink-600 text-sm font-semibold px-4 py-3 rounded-full"
            onClick={() =>
              handleSearch(
                SURPRISE_QUERIES[
                  Math.floor(Math.random() * SURPRISE_QUERIES.length)
                ],
              )
            }
          >
            <Sparkles size={16} />
            Surprise me
          </button>
          {MOOD_CARDS.map((m) => (
            <button
              key={m.label}
              onClick={() => handleSearch(m.query)}
              className="rounded-full border border-white/15 shrink-0 px-5 py-3 text-sm hover:brightness-150"
              style={{ background: m.gradient }}
            >
              {m.label}
            </button>
          ))}
        </div>
      </section>
    );
  return (
    <section className="mb-12">
      <h2 className="text-2xl font-bold text-white mb-2">Browse by Mood</h2>
      <p className="text-zinc-400 text-sm mb-6">
        No doomscrolling. Recommendations that actually match your vibe.
      </p>
      <div className="flex flex-wrap gap-2 sm:gap-3 mb-6">
        {MOOD_CARDS.map((mood) => (
          <div key={mood.label} className="group/mood relative">
            <div
              className="absolute -inset-[6px] rounded-full opacity-0 group-hover/mood:opacity-100 transition-opacity duration-500 pointer-events-none"
              style={{
                background: mood.gradient,
                filter: "blur(24px)",
              }}
              aria-hidden
            />
            <button
              type="button"
              onClick={() => handleSearch(mood.query)}
              className="relative z-10 rounded-full liquid-glass-strong overflow-visible border border-white/10 group-hover/mood:border-white/20 group-hover/mood:bg-white/5 text-white text-base sm:text-lg font-medium transition-all group-hover/mood:scale-[1.02] group-hover/mood:translate-y-[-2px] px-6 py-3.5 sm:px-8 sm:py-4 cursor-pointer"
            >
              {mood.label}
            </button>
          </div>
        ))}
      </div>
      <button
        type="button"
        onClick={() =>
          handleSearch(
            SURPRISE_QUERIES[
              Math.floor(Math.random() * SURPRISE_QUERIES.length)
            ],
          )
        }
        className="flex items-center gap-3 px-8 py-4 rounded-full bg-gradient-to-r from-purple-500 to-pink-500 hover:from-purple-400 hover:to-pink-400 text-white text-lg font-medium transition-all shadow-lg shadow-purple-500/25"
      >
        <Sparkles className="w-6 h-6" />
        Surprise me
      </button>
    </section>
  );
}

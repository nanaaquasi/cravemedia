import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, Trophy } from "lucide-react";
import { catalog } from "@/lib/challenge-catalog";
import { formats } from "@/lib/tracking";
const colors = [
  "from-fuchsia-900/60 via-violet-950/80",
  "from-blue-900/70 via-indigo-950/80",
  "from-rose-900/60 via-red-950/60",
  "from-emerald-900/70 via-teal-950/60",
];
export default function ChallengeShelf({
  compact = false,
}: {
  compact?: boolean;
}) {
  return (
    <section className="challenge-shelf mb-12">
      {compact && (
        <Link
          href="/challenge"
          prefetch={false}
          className="inline-flex items-center gap-2 text-xl sm:text-2xl font-bold mb-4"
        >
          <Trophy className="text-amber-300" size={20} />
          Cravelist challenges <ArrowUpRight size={18} />
        </Link>
      )}
      <div
        className={
          compact
            ? "flex gap-3 overflow-x-auto pb-3 snap-x"
            : "grid gap-4 lg:grid-cols-2"
        }
      >
        {catalog.map((c, n) => (
          <Link
            key={c.id}
            href={"/challenge/" + c.id}
            prefetch={false}
            className={
              "group snap-start relative isolate flex flex-col justify-between border border-white/10 overflow-hidden rounded-3xl bg-linear-to-br to-zinc-950 " +
              colors[n] +
              " " +
              (compact ? "w-72 shrink-0 h-40 p-4" : "h-52 p-6")
            }
          >
            <span className="uppercase text-[10px] tracking-[.16em] font-bold text-white/75">
              {formats[c.items[0].type]} · {c.items.length} titles
            </span>
            <div className="absolute -z-10 top-[18%] left-[65%] w-[28%] aspect-[2/3] motion-safe:transition-transform group-hover:scale-105">
              {(compact ? [0] : [2, 1, 0]).map((i) => (
                <Image
                  key={i}
                  src={c.items[i].poster!}
                  fill
                  sizes={compact ? "82px" : "144px"}
                  preload={!compact && n === 0 && i === 0}
                  fetchPriority={compact ? "low" : n === 0 && i === 0 ? "high" : "auto"}
                  alt=""
                  className="rounded-xl object-cover border border-white/20 shadow-xl"
                  style={{
                    transform: compact
                      ? "rotate(9deg)"
                      : [
                          "rotate(-10deg) translate(-16%, 8%)",
                          "rotate(5deg) translate(20%,-6%)",
                          "rotate(16deg) translate(51%,-12%)",
                        ][i],
                  }}
                />
              ))}
            </div>
            <span
              className={
                "w-[55%] text-balance leading-[1.08] font-bold " +
                (compact ? "text-lg" : "text-2xl")
              }
            >
              {c.name}
            </span>
            <span className="inline-flex items-center gap-1 text-sm font-semibold">
              Play now <ArrowUpRight size={16} />
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
}

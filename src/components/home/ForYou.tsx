"use client";
import { discoveryEdit, shelfEdit } from "@/lib/theme";
import Link from "next/link";
import Image from "next/image";
import { useRouter, useSearchParams } from "next/navigation";
import { usePromptTyping } from "@/hooks/usePromptTyping";
import { useEffect, useMemo, useState, useRef, type ReactNode } from "react";
import {
  BookMarked, Route, ArrowRight,
  ArrowUpRight,
  BookOpen,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Clapperboard,
  Plus,
  Sparkles,
  ChartNoAxesColumn,
  Bookmark,
} from "lucide-react";
import { useSession } from "@/context/SessionContext";
import { useDiary, LogButton, measure } from "@/components/tracking/Diary";
import { asTitle, keyOf, day, preview, type Title } from "@/lib/tracking";
import {
  summarize,
  allocate,
  blank,
  type Shelves,
  type PickTitle,
} from "@/lib/personalization";
import { relatedTitles } from "@/app/actions/personalization";
import { posterUrl } from "@/lib/challenge";
import { MOOD_CARDS } from "@/config/home-sections";
const labels = { movie: "Movie", tv: "TV", book: "Book", anime: "Anime" };
const heading = "text-xl sm:text-2xl font-bold tracking-tight text-balance";
function useToday() {
  const [today, setToday] = useState("");
  useEffect(() => {
    const tick = () => setToday(day());
    tick();
    const timer = setInterval(tick, 60000);
    window.addEventListener("focus", tick);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", tick);
    };
  }, []);
  return today;
}
function Cover({ item, wide = false }: { item: Title; wide?: boolean }) {
  const [failed, setFailed] = useState(false);
  // Native lazy loading fetches multiple carousels on a narrow viewport.
  const placeholder = useRef<HTMLSpanElement>(null);
  const [visible, show] = useState(wide);
  useEffect(() => {
    const el = placeholder.current;
    if (!el || visible) return;
    if (!window.IntersectionObserver) {
      const frame = requestAnimationFrame(() => show(true));
      return () => cancelAnimationFrame(frame);
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          show(true);
          observer.disconnect();
        }
      },
      { rootMargin: "180px" },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [visible]);
  if (!visible)
    return (
      <span
        ref={placeholder}
        aria-hidden
        className="absolute inset-0 bg-white/5"
      />
    );
  const src = posterUrl(item.posterUrl);
  const Icon = item.type === "book" ? BookOpen : Clapperboard;
  return src && !failed ? (
    <Image
      fill
      src={src}
      sizes={wide ? "92px" : "(max-width: 640px) 33vw, 156px"}
      alt=""
      onError={() => setFailed(true)}
      className="object-cover motion-safe:transition-transform group-hover:scale-105"
    />
  ) : (
    <span className="absolute inset-0 grid place-items-center bg-linear-to-br from-violet-900 to-zinc-900 text-purple-200">
      <Icon />
    </span>
  );
}
function Rail({
  title,
  caption,
  children,
  calendar = false,
}: {
  title: string;
  caption?: string;
  children: ReactNode;
  calendar?: boolean;
}) {
  const rail = useRef<HTMLDivElement>(null);
  const [arrows, setArrows] = useState([false, false]);
  useEffect(() => {
    const el = rail.current!;
    const update = () =>
      setArrows([
        el.scrollLeft > 2,
        el.scrollLeft + el.clientWidth + 2 < el.scrollWidth,
      ]);
    const obs = new ResizeObserver(update);
    obs.observe(el);
    el.addEventListener("scroll", update);
    return () => {
      obs.disconnect();
      el.removeEventListener("scroll", update);
    };
  }, [children]);
  return (
    <section className="min-w-0" aria-label={title}>
      <div className="flex justify-between items-center gap-3 mb-4">
        <div className="min-w-0">
          <h2 className={heading + " break-words"}>{title}</h2>
          {caption && <p className="text-sm mt-1 text-zinc-400">{caption}</p>}
        </div>
        <div className="flex gap-2 items-center shrink-0">
          {calendar && (
            <Link
              aria-label="Release calendar"
              href="/calendar"
              className="rounded-full p-2 border border-white/15"
            >
              <CalendarDays size={17} />
            </Link>
          )}
          {arrows.some(Boolean) &&
            [ChevronLeft, ChevronRight].map((Icon, i) => (
              <button
                key={i}
                aria-label={(i ? "Next" : "Previous") + " in " + title}
                disabled={!arrows[i]}
                className="hidden md:block rounded-full border border-white/15 p-2 hover:bg-white/10 disabled:opacity-30"
                onClick={() =>
                  rail.current?.scrollBy({
                    left: (i ? 1 : -1) * rail.current.clientWidth * 0.86,
                    behavior: matchMedia("(prefers-reduced-motion: reduce)")
                      .matches
                      ? "instant"
                      : "smooth",
                  })
                }
              >
                <Icon size={17} />
              </button>
            ))}
        </div>
      </div>
      <div
        ref={rail}
        className="flex gap-3 sm:gap-4 overflow-x-auto overscroll-x-contain snap-x scrollbar-hide pb-2 px-0.5"
      >
        {children}
      </div>
    </section>
  );
}
function Shelf({
  title,
  caption,
  items,
  calendar = false,
}: {
  title: string;
  caption?: string;
  items: PickTitle[];
  calendar?: boolean;
}) {
  const diary = useDiary();
  if (!items.length) return null;
  return (
    <Rail title={title} caption={caption} calendar={calendar}>
      {items.map((item) => {
        const saved = diary.latest.has(keyOf(item));
        return (
          <article
            key={keyOf(item)}
            className="group snap-start relative shrink-0 w-[34%] sm:w-[143px] xl:w-[156px]"
          >
            <Link
              prefetch={false}
              href={
                "/media/" +
                item.type +
                "/" +
                encodeURIComponent(item.externalId!)
              }
              className="block"
              onClick={() => measure("Feed title opened")}
            >
              <span className="relative block aspect-[2/3] rounded-xl overflow-hidden ring-1 ring-white/10">
                <Cover item={item} />
              </span>
              <span className="mt-2 block text-sm font-semibold truncate group-hover:text-purple-200">
                {item.title}
              </span>
              <span className="text-xs text-zinc-400">
                {labels[item.type]}
                {item.release &&
                  " · " +
                    (calendar
                      ? new Date(item.release + "T12:00:00").toLocaleDateString(
                          "en-US",
                          { month: "short", day: "numeric" },
                        )
                      : item.release.slice(0, 4))}
              </span>
            </Link>
            <div className="absolute top-1.5 right-1.5 flex items-center gap-1">
              {diary.active && (
                <button
                  disabled={saved || diary.busy}
                  aria-label={(saved ? "Saved " : "Save ") + item.title}
                  onClick={() => diary.quick(item, "saved")}
                  className="rounded-full size-8 bg-black/80 grid place-items-center border border-white/20 hover:bg-purple-800"
                >
                  {saved ? (
                    <Bookmark fill="currentColor" size={15} />
                  ) : (
                    <Bookmark size={15} />
                  )}
                </button>
              )}
              {!calendar && <LogButton item={item} />}
            </div>
          </article>
        );
      })}
    </Rail>
  );
}
function Continue({ data }: { data: ReturnType<typeof summarize> }) {
  const { open } = useDiary();
  if (!data.ongoing.length)
    return (
      <button
        onClick={() => open()}
        className="w-full flex items-center text-left gap-4 p-5 bg-white/5 border border-white/10 rounded-2xl"
      >
        <Plus className="shrink-0 text-pink-300" />
        <span>
          <strong>Start tracking</strong>
          <span className="block text-sm text-zinc-300 mt-1">
            Log a show, movie or book to pick it up here next time.
          </span>
        </span>
      </button>
    );
  return (
    <Rail
      title={
        data.ongoing.every((a) => a.media_type === "book")
          ? "Continue reading"
          : "Continue watching" +
            (data.ongoing.some((a) => a.media_type === "book")
              ? " & reading"
              : "")
      }
    >
      {data.ongoing.slice(0, 12).map((a) => {
        const item = asTitle(a);
        const tv = item.type === "tv",
          book = item.type === "book";
        return (
          <button
            key={keyOf(item)}
            onClick={() => {
              measure("Continue tracking opened");
              open({ item });
            }}
            className="resume-title surface-card group snap-start flex shrink-0 text-left items-center gap-4 rounded-2xl bg-linear-to-r from-purple-950/65 to-white/5 hover:bg-white/10 border border-white/10 overflow-hidden w-[85%] sm:w-76 xl:w-[calc((100%-2rem)/3)] p-2.5 pr-4"
          >
            <span className="relative shrink-0 w-[76px] aspect-[2/3] rounded-lg overflow-hidden">
              <Cover item={item} wide />
            </span>
            <span className="min-w-0">
              <span className="text-xs text-zinc-300">
                {a.episode
                  ? "Last logged · S" + a.season + " E" + a.episode
                  : book
                    ? "Reading"
                    : "Watching"}
              </span>
              <strong className="block leading-snug line-clamp-2 my-1.5 break-words">
                {item.title}
              </strong>
              <span className="inline-flex items-center gap-1 text-sm text-fuchsia-200">
                {tv ? "Log episode" : "Update progress"}
                <ArrowRight size={15} />
              </span>
            </span>
          </button>
        );
      })}
    </Rail>
  );
}
const compactPrompts = [
  "A cozy whodunit",
  "TV like The Bear",
  "A short sci-fi film",
  "A feel-good anime",
  "A book for a flight",
  "Date night movies",
];

function Welcome({
  activeDays,
  month,
  today,
}: {
  activeDays: boolean[];
  month: ReturnType<typeof summarize>["month"] | null;
  today: string;
}) {
  const { user } = useSession();
  const sampleGuest = preview && !user;
  const name = sampleGuest ? "Alex" : user?.full_name?.trim().split(/\s+/)[0];
  const router = useRouter();
  const [q, setQ] = useState("");
  const [focused, setFocused] = useState(false);
  const prompt = usePromptTyping(compactPrompts, discoveryEdit && !focused && !q);
  const date = today
    ? new Date(today + "T12:00:00").toLocaleDateString("en-US", {
        month: "long",
      })
    : "This month";
  return (
    <header className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-2xl min-[365px]:text-3xl sm:text-4xl font-bold tracking-tight break-words min-w-0">
          For{" "}
          <span className="bg-linear-to-r from-purple-400 to-pink-400 bg-clip-text text-transparent">
            you{name ? ", " + name : ""}
          </span>
        </h1>
        <Link
          href={sampleGuest ? "/?guest=1" : "/library"}
          className="flex items-center gap-1 text-sm text-purple-200 shrink-0"
        >
          {sampleGuest ? "Guest view" : shelfEdit ? "CraveShelf" : "Library"}
          <ArrowUpRight size={16} />
        </Link>
      </div>
      <div className="grid gap-3 lg:grid-cols-[1.7fr_1fr]">
        <div className="surface-card ask-panel p-4 sm:p-6 rounded-3xl border border-purple-300/20 bg-[radial-gradient(ellipse_at_95%_10%,#8924686b,transparent_70%),linear-gradient(110deg,#311953,#1b0e24)]">
          <div className="flex gap-2 items-center mb-4">
            <Sparkles className="text-pink-300" size={20} />
            <h2 className={heading}>Ask Craveo</h2>
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (q.trim()) router.push("/?q=" + encodeURIComponent(q.trim()));
            }}
            className="flex items-center gap-2 bg-black/35 border border-white/20 rounded-full pl-4 pr-1.5 py-1.5 focus-within:ring-2 ring-pink-300"
          >
            <input
              aria-label="What are you craving?"
              className="min-w-0 flex-1 outline-none text-base placeholder:text-zinc-300"
              placeholder={prompt || "What are you craving?"}
              onFocus={() => setFocused(true)}
              onBlur={() => setFocused(false)}
              value={q}
              onChange={(e) => setQ(e.target.value)}
              maxLength={200}
            />
            <button
              aria-label="Ask Craveo"
              disabled={!q.trim()}
              className="primary-action rounded-full bg-linear-to-r from-purple-600 to-pink-600 p-2.5"
            >
              <ArrowRight size={19} />
            </button>
          </form>
          <div className="mt-3 flex gap-2 flex-wrap text-xs">
            {MOOD_CARDS.slice(0, 3).map((m) => (
              <Link
                className="rounded-full px-3 py-2 bg-white/10 hover:bg-white/15 max-[365px]:[&:nth-child(3)]:hidden"
                key={m.label}
                href={"/?q=" + encodeURIComponent(m.query)}
                prefetch={false}
              >
                {m.label}
              </Link>
            ))}
            <Link className="text-purple-200 py-2 ml-auto" href="/?ask=1">
              More options
            </Link>
          </div>
        </div>
        <Link
          href={shelfEdit?"/library?tab=history":"/library"}
          className="surface-card month-panel p-4 sm:p-6 rounded-3xl border border-white/10 bg-linear-to-br from-[#282044] to-[#191122] flex flex-col justify-between gap-3"
        >
          <div className="flex items-center gap-2 text-sm font-semibold text-purple-200">
            <ChartNoAxesColumn size={20} />
            {date} so far
            <ArrowUpRight size={16} className="ml-auto" />
          </div>
          {month ? (
            <>
              <div className="grid grid-cols-3">
                {[
                  [month.movies, "Movies"],
                  [month.episodes, "Episodes"],
                  [month.books, "Books"],
                ].map(([value, label]) => (
                  <div key={label}>
                    <strong className="block text-2xl sm:text-3xl">
                      {value}
                    </strong>
                    <span className="text-sm text-zinc-300">{label}</span>
                  </div>
                ))}
              </div>
              {discoveryEdit && (
                <div className="month-days" aria-hidden>
                  {activeDays.map((active, i) => (
                    <span
                      key={i}
                      data-active={active}
                      data-today={i + 1 === Number(today.slice(-2))}
                    />
                  ))}
                </div>
              )}
              <p className="text-xs text-zinc-300">
                {month.days
                  ? month.days +
                    " active day" +
                    (month.days === 1 ? "" : "s") +
                    (month.other
                      ? " · " + month.other + " series or anime finished"
                      : "")
                  : "Log a watch or read with a date to start."}
              </p>
            </>
          ) : (
            <>
              <span aria-hidden className="block h-14 bg-white/5 rounded-lg" />
              <span className="text-xs text-zinc-400">{shelfEdit?"View tracking history":"View your Library"}</span>
            </>
          )}
        </Link>
      </div>
    </header>
  );
}
export function Feed({
  discover = false,
  exclude = [],
}: {
  discover?: boolean;
  exclude?: string[];
}) {
  const diary = useDiary();
  const today = useToday();
  const data = useMemo(
    () => summarize(diary.rows, today || "1970-01-01"),
    [diary.rows, today],
  );
  const [pool, setPool] = useState<Shelves | null>(null);
  const [matches, setMatches] = useState<{
    key: string;
    items: PickTitle[];
  } | null>(null);
  const [attempt, retry] = useState(0);
  const [failed, fail] = useState(false);
  const seed = data.seed;
  const type = seed?.type,
    id = seed?.externalId;
  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/discover/shelves", { signal: controller.signal })
      .then((r) => {
        if (!r.ok) throw Error();
        return r.json();
      })
      .then((value) => {
        setPool(value);
        fail(false);
      })
      .catch(() => {
        if (!controller.signal.aborted) fail(true);
      });
    return () => controller.abort();
  }, [attempt]);
  useEffect(() => {
    let live = true;
    if (type && id)
      relatedTitles(type, id)
        .catch(() => [])
        .then((items) => {
          if (live) setMatches({ key: type + ":" + id, items });
        });
    return () => {
      live = false;
    };
  }, [type, id, attempt]);
  const ready = !!today && (!diary.active || diary.ready);
  const pending = seed && matches?.key !== keyOf(seed);
  const matchTitle = seed
    ? "Because you " +
      (seed.type === "book" ? "read " : "watched ") +
      seed.title
    : "";
  const rows = allocate(
    discover && pool ? { ...pool, upcoming: [] } : (pool ?? blank),
    seed && !pending && matches ? matches.items : [],
    [...exclude, ...data.latest.keys()],
    today,
  );
  return (
    <div className="personal-shelves space-y-7 sm:space-y-9 min-w-0 mb-12">
      {!discover && (
        <Welcome
          activeDays={data.activeDays}
          month={ready ? data.month : null}
          today={today}
        />
      )}
      {!discover && discoveryEdit && (
        <nav aria-label="My collections" className="grid grid-cols-2 gap-3">
          <Link href="/library?tab=cravelists" className="surface-card rounded-2xl flex items-center justify-center gap-2 py-3 text-xs sm:text-sm font-medium">
            <BookMarked size={17} className="text-purple-400"/> My Cravelists
          </Link>
          <Link href="/library?tab=journeys" className="surface-card rounded-2xl flex items-center justify-center gap-2 py-3 text-xs sm:text-sm font-medium">
            <Route size={17} className="text-purple-400"/> My Journeys
          </Link>
        </nav>
      )}
      {diary.error && (
        <p role="alert">
          {diary.error}{" "}
          <button className="underline" onClick={diary.retry}>
            Retry
          </button>
        </p>
      )}
      {!discover &&
        (ready ? (
          <Continue data={data} />
        ) : (
          !diary.error && (
            <div
              aria-hidden
              className="h-47 rounded-2xl bg-white/5 motion-safe:animate-pulse"
            />
          )
        ))}
      {discoveryEdit && ready && pending && !failed && !diary.error && (
        <h2 className={heading + " break-words"}>{matchTitle}</h2>
      )}
      {(!ready || (!pool && !rows.matches.length) || pending) &&
        !failed &&
        !diary.error && (
          <div
            role="status"
            className="h-44 rounded-2xl bg-white/5 motion-safe:animate-pulse grid place-items-center text-zinc-400 text-sm"
          >
            Finding picks…
          </div>
        )}
      {ready && !pending && (
        <>
          {seed && <Shelf title={matchTitle} items={rows.matches} />}
          <Shelf
            title={discover ? "More to explore" : "Picks for you"}
            items={rows.popular}
          />
          <Shelf
            title="Remember these?"
            caption="Saved at least 30 days ago."
            items={data.forgotten
              .filter((i) => !exclude.includes(keyOf(i)))
              .slice(0, 12)}
          />
          {!discover && (
            <Shelf title="Coming soon" calendar items={rows.upcoming} />
          )}
          <Shelf
            title="Hidden gems"
            caption="Highly rated films with up to 1,000 votes on TMDB."
            items={rows.gems}
          />
          <Shelf
            title="From page to screen"
            caption="Read the book behind the adaptation."
            items={rows.books}
          />
        </>
      )}
      {discoveryEdit &&
        ready &&
        pool &&
        !failed &&
        !pending &&
        ![
          rows.popular,
          rows.gems,
          rows.matches,
          rows.books,
          rows.upcoming,
        ].some((row) => row.length) && (
          <p role="status">
            No new recommendations yet.{" "}
            <button className="underline" onClick={() => retry(attempt + 1)}>
              Try again
            </button>
          </p>
        )}
      {failed && (
        <button
          className="text-purple-200 underline"
          onClick={() => retry(attempt + 1)}
        >
          Reload recommendations
        </button>
      )}
    </div>
  );
}
export default function Home({ children }: { children: ReactNode }) {
  const params = useSearchParams();
  const { active } = useDiary();
  if (
    !active ||
    params.has("q") ||
    params.has("ask") ||
    (preview && params.has("guest"))
  )
    return children;
  return (
    <main className="personal-home pb-24">
      <Feed />
    </main>
  );
}

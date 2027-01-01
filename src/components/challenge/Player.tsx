"use client";
import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import Image from "next/image";
import dynamic from "next/dynamic";
import {
  ArrowLeft,
  Check,
  ChevronRight,
  RotateCcw,
  Share2,
  Trophy,
  Bookmark,
  History,
  LockKeyhole,
} from "lucide-react";
import {
  type Challenge,
  type PickItem,
  validSelection,
  fromHistory,
} from "@/lib/challenge";
import { useDiary, measure } from "@/components/tracking/Diary";
import { useSession } from "@/context/SessionContext";
import { preview, enabled } from "@/lib/tracking";
import { saveScore, savedScore } from "@/app/actions/challenge";
const Results = dynamic(() => import("./Results"), { ssr: false });
function Tile({
  item,
  checked,
  toggle,
  index,
}: {
  item: PickItem;
  checked: boolean;
  toggle: () => void;
  index: number;
}) {
  const [broken, setBroken] = useState(false);
  return (
    <button
      type="button"
      aria-pressed={checked}
      aria-label={item.title}
      onClick={toggle}
      className="group min-w-0 text-left cursor-pointer rounded-xl focus-visible:outline-purple-300"
    >
      <span
        className={
          "relative isolate block aspect-[2/3] rounded-xl overflow-hidden bg-linear-to-br from-purple-900/50 to-zinc-900 transition-shadow " +
          (checked
            ? "ring-[3px] ring-fuchsia-400 shadow-[0_0_18px_#cc51ff2b]"
            : "ring-1 ring-white/15 hover:ring-purple-300")
        }
      >
        {item.poster && !broken ? (
          <Image
            src={item.poster}
            alt=""
            fill
            loading={index < 3 ? "eager" : "lazy"}
            fetchPriority={index < 3 ? "high" : "auto"}
            sizes="(max-width:640px) 31vw,(max-width:1024px) 22vw,155px"
            className="object-cover motion-safe:group-hover:scale-105 transition-transform"
            onError={() => setBroken(true)}
          />
        ) : (
          <span className="flex h-full items-center justify-center p-2 text-center text-sm font-semibold break-words">
            {item.title}
          </span>
        )}
        <span
          className={
            "absolute inset-0 " +
            (checked
              ? "bg-purple-800/25"
              : "bg-linear-to-b from-black/35 via-transparent to-transparent")
          }
        />
        <span
          className={
            "absolute right-1.5 top-1.5 size-6 sm:size-7 flex items-center justify-center rounded-full border-2 shadow-lg " +
            (checked
              ? "bg-fuchsia-500 border-white"
              : "border-white/85 bg-black/50")
          }
        >
          {checked && <Check size={16} strokeWidth={3} />}
        </span>
      </span>
      <span
        className={
          "block truncate mt-2.5 text-xs sm:text-sm font-semibold " +
          (checked ? "text-fuchsia-200" : "text-zinc-200")
        }
      >
        {item.title}
      </span>
    </button>
  );
}
function readDraft(key: string) {
  try {
    const raw = localStorage.getItem(key);
    if (raw !== null) {
      const draft = JSON.parse(raw);
      if (Array.isArray(draft)) return draft;
    }
  } catch {}
  return null;
}
const small =
  "text-sm rounded-full px-4 py-2.5 bg-white/[.065] border border-white/10 inline-flex items-center justify-center gap-2 cursor-pointer hover:bg-white/10 disabled:opacity-50";
const action =
  "rounded-full text-sm font-semibold text-white inline-flex items-center justify-center gap-2 px-5 py-3 bg-linear-to-r from-purple-600 to-pink-600 hover:brightness-110 cursor-pointer disabled:opacity-50";
type Mode = "score" | "history" | "remaining";
export default function Player(props: {
  list: Challenge;
  beat: number | null;
}) {
  const { user } = useSession();
  return <Game key={user?.id || "guest"} {...props} />;
}
function Game({ list, beat }: { list: Challenge; beat: number | null }) {
  const { user, isLoading } = useSession();
  const diary = useDiary();
  const [demo, setDemo] = useState(false);
  const member = preview ? demo : !!user;
  const [chosen, choose] = useState<string[]>([]);
  const [ready, setReady] = useState(false);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(false);
  const [confirm, setConfirm] = useState<Mode | "clear" | null>(null);
  const [onlyLeft, filter] = useState(false);
  const [attempt, retry] = useState(0);
  const [failed, setFailed] = useState(false);
  const participated = useRef(false),
    completed = useRef(false);
  const feedback = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (confirm || (message && ready && participated.current))
      feedback.current?.focus();
  }, [confirm, message, ready]);
  const storage = "craveo.challenge." + list.id;
  const diaryRows = diary.rows;
  const total = list.items.length;
  const selected = new Set(chosen);
  const picks = list.items.filter((i) => selected.has(i.key));
  const score = picks.length;
  const percent = Math.round((score * 100) / total);
  const books = list.items.every((i) => i.type === "book");
  const mixed = !books && list.items.some((i) => i.type === "book");
  const question = books
    ? "How many have you read?"
    : mixed
      ? "How many have you watched or read?"
      : "How many have you seen?";
  const path = "/challenge/" + list.id;
  const login =
    "/login?next=" +
    encodeURIComponent(
      path +
        "?resume=1" +
        (beat !== null ? "&beat=" + beat + "&of=" + total : ""),
    );
  const candidates = list.items.filter(
    (i) => i.id && selected.has(i.key) === (confirm === "history"),
  );
  useEffect(() => {
    if (isLoading || (member && enabled && !diary.ready && !diary.error))
      return;
    let live = true;
    async function restore() {
      const guest = readDraft(storage);
      const returning = new URLSearchParams(location.search).has("resume");
      const loadGuest = !member || returning || demo;
      const saved = member ? await savedScore(list.id) : null;
      if (!live) return;
      const keys =
        loadGuest && guest !== null
          ? guest
          : (saved ?? (member ? fromHistory(list.items, diaryRows) : []));
      choose(validSelection(list.items, keys));
      if (member && loadGuest && guest !== null)
        setMessage(
          "Your guest picks are here. Save progress to keep them on your account.",
        );
      else if (member && saved !== null)
        setMessage("Your saved score is back.");
      else if (member && keys.length)
        setMessage("Checked off from your Library. Adjust any pick.");
      if (returning && member) {
        measure("Challenge sign-in completed");
        const u = new URL(location.href);
        if (u.searchParams.has("joined")) measure("Challenge signup completed");
        u.searchParams.delete("joined");
        u.searchParams.delete("resume");
        history.replaceState(history.state, "", u);
      }
      setReady(true);
      setFailed(false);
    }
    if (!ready)
      restore().catch(() => {
        if (live) {
          setFailed(true);
          setMessage("Could not load your saved score.");
        }
      });
    return () => {
      live = false;
    };
  }, [
    attempt,
    storage,
    list,
    member,
    demo,
    isLoading,
    diary.ready,
    diary.error,
    diaryRows,
    ready,
  ]);
  function update(next: string[]) {
    choose(next);
    setConfirm(null);
    setMessage("");
    if (!member) {
      try {
        localStorage.setItem(storage, JSON.stringify(next));
      } catch {
        setMessage(
          "Storage unavailable. Your picks will only last until you leave.",
        );
      }
    }
  }
  function toggle(key: string) {
    if (!participated.current) {
      participated.current = true;
      measure("Challenge started");
    }
    update(
      selected.has(key) ? chosen.filter((k) => k !== key) : [...chosen, key],
    );
  }
  function finish() {
    if (!completed.current) {
      completed.current = true;
      measure("Challenge completed", { percent });
    }
    setResult(true);
  }
  async function save(mode: Mode) {
    if (busy || !member) return;
    participated.current = true;
    setBusy(true);
    setMessage("");
    try {
      const response = await saveScore({
        challenge: list.id,
        mode,
        selected: chosen,
        version: JSON.stringify(list.items.map((i) => i.key)),
      });
      if ("error" in response) {
        setMessage(response.error);
        return;
      }
      try {
        localStorage.removeItem(storage);
      } catch {}
      setConfirm(null);
      if (mode !== "score") await diary.send({ op: "refresh" });
      measure("Challenge progress saved");
      setMessage(
        mode === "score"
          ? "Progress saved privately."
          : response.added
            ? response.added +
              " added to " +
              (mode === "history" ? "your history." : "Saved.")
            : "Progress saved. No new titles to add.",
      );
    } catch {
      setMessage("Could not save your progress. Try again.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="challenge-player max-w-5xl w-full mx-auto pb-44 pt-1">
      <div className="flex justify-between items-center mb-5 gap-2">
        <Link
          href="/challenge"
          className="inline-flex gap-2 items-center text-sm text-zinc-300"
        >
          <ArrowLeft size={16} />
          All challenges
        </Link>
        {preview && (
          <button
            className="text-xs text-purple-300 border border-purple-300/25 px-3 py-2 rounded-full"
            disabled={busy}
            onClick={() => {
              setReady(false);
              setMessage("");
              setConfirm(null);
              setDemo(!demo);
              choose([]);
            }}
          >
            {demo ? "Play as guest" : "Try sample account"}
          </button>
        )}
      </div>
      <header className="relative isolate overflow-hidden rounded-3xl border border-purple-300/20 p-5 sm:p-8 bg-linear-to-br from-[#3b1a57] via-[#27162f] to-[#170f25]">
        <div
          aria-hidden
          className="absolute -z-10 right-[-10%] top-[-40%] size-80 rounded-full bg-fuchsia-500/15 blur-3xl"
        />
        <div className="flex items-center gap-2 mb-4 text-[10px] sm:text-xs font-bold tracking-[.16em] uppercase text-purple-200">
          <Trophy size={16} className="text-amber-300" />
          Cravelist challenge
        </div>
        <h1 className="text-3xl sm:text-5xl font-bold tracking-tight leading-[1.07] text-balance break-words">
          {list.name}
        </h1>
        <p className="text-sm mt-3 text-purple-200">
          by @{list.creator} · {total} {total === 1 ? "title" : "titles"}
        </p>
        <div
          aria-live="polite"
          className="mt-5 pt-4 border-t border-dashed border-white/20 flex items-end justify-between gap-2"
        >
          <span className="text-white/70 text-base font-medium">
            <strong className="text-white font-bold text-4xl sm:text-5xl">
              {score}
            </strong>{" "}
            / {total}
          </span>
          <strong className="text-fuchsia-200 text-2xl font-bold">
            {percent}%
          </strong>
        </div>
        <div className="rounded-full h-2 overflow-hidden bg-black/35 mt-3">
          <div
            className="score-fill h-full rounded-full bg-linear-to-r from-purple-500 via-fuchsia-500 to-pink-400 motion-safe:transition-[width]"
            style={{ width: (score / total) * 100 + "%" }}
          />
        </div>
        {beat !== null && (
          <p className="mt-3 text-sm text-pink-200">
            {score > beat
              ? "You beat their score!"
              : score === beat
                ? "You’re tied!"
                : "Score to beat"}{" "}
            · {beat}/{total}
          </p>
        )}
      </header>
      <div className="flex items-center gap-2 flex-wrap justify-between my-5">
        <h2 className="text-lg sm:text-2xl font-bold">{question}</h2>
        <div className="flex items-center gap-3">
          <button
            className="text-sm text-purple-200"
            onClick={() => filter(!onlyLeft)}
          >
            {onlyLeft ? "Show all" : total - score + " left"}
          </button>
          <button
            aria-label="Clear picks"
            title="Clear picks"
            className="p-2 rounded-full bg-white/5"
            disabled={!ready || !score || busy}
            onClick={() => setConfirm("clear")}
          >
            <RotateCcw size={15} />
          </button>
        </div>
      </div>
      <div
        ref={feedback}
        tabIndex={-1}
        className="scroll-mt-24 scroll-mb-52 outline-none"
      >
        {message && (
          <p className="mb-4 text-sm text-purple-200" role="status">
            {message}{" "}
            {failed && (
              <button className="underline" onClick={() => retry(attempt + 1)}>
                Retry
              </button>
            )}
          </p>
        )}
        {confirm && (
          <div
            className="mb-5 rounded-2xl p-4 space-y-3 bg-white/5 border border-white/10"
            role="group"
            aria-label="Confirm change"
          >
            <p className="text-sm">
              {confirm === "clear"
                ? "Clear your current picks? This leaves your Library unchanged."
                : confirm === "history"
                  ? "Add " +
                    candidates.length +
                    " checked titles as finished without a date? Existing entries stay intact."
                  : "Save up to " +
                    candidates.length +
                    " remaining titles for later? Titles already in your Library will be skipped."}
            </p>
            {confirm !== "clear" && (
              <p className="text-xs text-zinc-400">
                This also saves your score. Only titles with catalog IDs can be
                added.
              </p>
            )}
            <div className="flex items-center gap-2">
              <button
                disabled={busy || (confirm !== "clear" && !candidates.length)}
                className={action}
                onClick={() => {
                  if (confirm === "clear") {
                    update([]);
                    filter(false);
                    if (!member)
                      try {
                        localStorage.removeItem(storage);
                      } catch {}
                  } else void save(confirm);
                }}
              >
                {confirm === "clear"
                  ? "Clear picks"
                  : confirm === "history"
                    ? "Add to history"
                    : "Save for later"}
              </button>
              <button
                className={small}
                disabled={busy}
                onClick={() => setConfirm(null)}
              >
                Cancel
              </button>
            </div>
          </div>
        )}
      </div>
      <p className="text-zinc-400 text-sm mb-4 min-h-5">
        {ready
          ? "Tap a cover to check it off. Tap again to undo."
          : failed
            ? ""
            : "Loading picks…"}
      </p>
      <fieldset
        disabled={busy || !ready}
        className="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-x-3 gap-y-5 sm:gap-5"
      >
        {list.items
          .filter((i) => !onlyLeft || !selected.has(i.key))
          .map((item, index) => (
            <Tile
              key={item.key}
              item={item}
              index={index}
              checked={selected.has(item.key)}
              toggle={() => toggle(item.key)}
            />
          ))}
      </fieldset>
      {onlyLeft && score === total && <p>All checked off!</p>}
      {ready && (
        <>
          {" "}
          <div className="mt-7 flex gap-2 flex-wrap">
            {member ? (
              <>
                <button
                  disabled={busy}
                  className={small}
                  onClick={() => save("score")}
                >
                  <LockKeyhole size={15} />
                  Save progress
                </button>
                {enabled && (
                  <>
                    <button
                      disabled={busy || score === total}
                      className={small}
                      onClick={() => setConfirm("remaining")}
                    >
                      <Bookmark size={15} />
                      Save remaining {total - score}
                    </button>
                    <button
                      disabled={busy || score === 0}
                      className={small}
                      onClick={() => setConfirm("history")}
                    >
                      <History size={15} />
                      Import checked titles
                    </button>
                  </>
                )}
              </>
            ) : (
              <>
                <Link
                  href={login}
                  onClick={() => measure("Challenge sign-in started")}
                  className={small}
                >
                  Sign in to save progress <ChevronRight size={15} />
                </Link>
                <Link
                  className={small}
                  href={login + "&mode=signup"}
                  onClick={() => measure("Challenge signup started")}
                >
                  Create account
                </Link>
              </>
            )}
          </div>
          <p className="text-zinc-400 text-xs mt-3">
            {member
              ? "Saving your score alone never changes your history."
              : "Your picks stay in this browser until you clear them or save to an account."}
          </p>
        </>
      )}
      <div className="fixed bottom-[calc(4.6rem+env(safe-area-inset-bottom))] md:bottom-5 inset-x-3 md:left-[256px] md:right-4 z-40 pointer-events-none">
        <div className="score-dock max-w-2xl mx-auto flex items-center justify-between gap-2 bg-[#17121f]/95 backdrop-blur-xl p-2.5 pl-4 rounded-3xl border border-white/15 shadow-xl pointer-events-auto">
          <div>
            <strong>
              {score} / {total}
            </strong>
            <p className="text-zinc-400 text-xs">{total - score} left</p>
          </div>
          <button className={action} onClick={finish} disabled={!ready || busy}>
            <Share2 size={16} />
            Share my score
          </button>
        </div>
      </div>
      {result && (
        <Results list={list} picks={picks} close={() => setResult(false)} />
      )}
    </div>
  );
}

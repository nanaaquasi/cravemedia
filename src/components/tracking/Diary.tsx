"use client";
import {
  useCallback,
  useContext,
  useState,
  useEffect,
  useMemo,
  useRef,
  createContext,
  type ReactNode,
} from "react";
import { usePathname, useRouter } from "next/navigation";
import dynamic from "next/dynamic";
import { Check, CheckCircle2, Plus, LoaderCircle, Play } from "lucide-react";
import { track } from "@vercel/analytics";
import { useSession } from "@/context/SessionContext";
import { tracking } from "@/app/actions/tracking";
import {
  progress,
  preview,
  enabled,
  day,
  keyOf,
  type Title,
  type Command,
  type Activity,
} from "@/lib/tracking";
import { parseRuntimeMinutes } from "@/lib/runtime";
const Sheet = dynamic(() => import("./QuickLog"));
export type Selection = {
  saveLater?: boolean;
  wholeSeason?: boolean;
  item?: Title;
  edit?: Activity;
  season?: number;
  episode?: number;
};
type Suggestion = { path: string; reason: string };
type DiaryState = {
  suggestion?: Suggestion;
  explain: (value: Suggestion) => void;
  active: boolean;
  rows: Activity[];
  latest: Map<string, Activity>;
  busy: boolean;
  ready: boolean;
  error: string;
  open: (s?: Selection) => void;
  quick: (item: Title, action?: "saved" | "completed") => void;
  send: (cmd: Command) => Promise<void>;
  retry: () => void;
  remember: (item: Title) => void;
  recent: Title[];
};
const empty: DiaryState = {
  explain: () => {},
  active: false,
  rows: [],
  latest: new Map(),
  busy: false,
  ready: false,
  error: "",
  open: () => {},
  quick: () => {},
  send: async () => {},
  retry: () => {},
  remember: () => {},
  recent: [],
};
const Context = createContext(empty);
export const useDiary = () => useContext(Context);
export function DiaryProvider({ children }: { children: ReactNode }) {
  const { user } = useSession();
  if (!enabled) return children;
  return (
    <Diary key={user?.id || "guest"} active={!!user || preview}>
      {children}
    </Diary>
  );
}
export function measure(name: string, data?: Record<string, number>) {
  if (!preview) track(name, data);
}
function Diary({ active, children }: { active: boolean; children: ReactNode }) {
  const [rows, setRows] = useState<Activity[]>([]);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [selection, setSelection] = useState<Selection | null>(null);
  const [recent, setRecent] = useState<Title[]>([]);
  const [message, setMessage] = useState<{
    text: string;
    request?: string;
    item?: Title;
  } | null>(null);
  const started = useRef(0),
    lock = useRef(false),
    last = useRef<Command | null>(null);
  const latest = useMemo(() => progress(rows), [rows]);
  const router = useRouter(),
    path = usePathname();
  // One navigation only. Never put private recommendation text in URLs or storage.
  const [suggestion, explain] = useState<Suggestion>();
  const [previousPath, setPreviousPath] = useState(path);
  if (previousPath !== path) {
    setPreviousPath(path);
    if (suggestion?.path !== path) explain(undefined);
  }
  const remember = useCallback(
    (item: Title) =>
      setRecent((old) =>
        [item, ...old.filter((i) => keyOf(i) !== keyOf(item))].slice(0, 8),
      ),
    [],
  );
  const open = useCallback(
    (s: Selection = {}) => {
      if (!active) {
        sessionStorage.setItem("pendingLog", JSON.stringify(s));
        router.push("/login?next=" + encodeURIComponent("/library?resume=1"));
        return;
      }
      started.current = Date.now();
      setMessage(null);
      setError("");
      setSelection(s);
      measure("Quick Log opened");
    },
    [active, router],
  );
  const send = useCallback(async (cmd: Command) => {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError("");
    last.current = cmd;
    try {
      if (!navigator.onLine) throw Error("Offline");
      const res = await tracking(cmd);
      if (res.error) throw Error(res.error);
      setReady(true);
      setRows(res.rows);
      if (cmd.op !== "refresh") {
        setSelection(null);
        if (cmd.op === "log") {
          const added = res.rows.some((a) => a.request_id === cmd.request);
          setMessage(
            added
              ? {
                  text:
                    cmd.entries[0].kind === "saved"
                      ? "Saved to Library"
                      : "Logged privately",
                  request: cmd.request,
                  item: {
                    title: cmd.title,
                    type: cmd.type,
                    externalId: cmd.mediaId,
                    posterUrl: cmd.poster,
                  },
                }
              : { text: "Already in your Library" },
          );
          if (added) {
            measure("Log completed", {
              milliseconds: Date.now() - started.current,
            });
            if (cmd.entries[0].episode) measure("Episode progress updated");
          }
        } else {
          setMessage({
            text:
              cmd.op === "undo"
                ? "Log undone"
                : cmd.op === "edit"
                  ? "Changes saved"
                  : "Entry removed",
          });
          if (cmd.op === "undo") measure("Log undone");
        }
      }
    } catch (e) {
      setError(
        e instanceof Error && e.message === "Sign in again"
          ? "Sign in again"
          : "Could not sync your Library.",
      );
      if (cmd.op !== "refresh") measure("Log failed");
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }, []);
  useEffect(() => {
    if (!active) return;
    const timer = setTimeout(() => {
      if (!last.current || path === "/library") void send({ op: "refresh" });
      const pending = sessionStorage.getItem("pendingLog");
      if (pending && path === "/library") {
        sessionStorage.removeItem("pendingLog");
        open(JSON.parse(pending));
      }
    }, 0);
    return () => clearTimeout(timer);
  }, [active, open, path, send]);
  useEffect(() => {
    if (message) {
      const t = setTimeout(() => setMessage(null), 7500);
      return () => clearTimeout(t);
    }
  }, [message]);
  function quick(item: Title, action: "saved" | "completed" = "completed") {
    const a = latest.get(keyOf(item));
    if (
      !active ||
      !item.externalId ||
      (item.type === "tv" && action !== "saved") ||
      a?.kind === "completed" ||
      a?.kind === "rewatch"
    )
      return open({ item });
    setMessage(null);
    started.current = Date.now();
    void send({
      op: "log",
      request: crypto.randomUUID(),
      mediaId: item.externalId,
      type: item.type,
      title: item.title,
      poster: item.posterUrl,
      date: action === "saved" ? null : day(),
      entries: [
        {
          kind: action,
          minutes:
            action === "completed" && item.type === "movie"
              ? parseRuntimeMinutes(item.runtime)
              : null,
        },
      ],
    });
  }
  const retry = () => void send(last.current || { op: "refresh" });
  return (
    <Context.Provider
      value={{
        rows,
        active,
        latest,
        ready,
        error,
        busy,
        send,
        quick,
        open,
        retry,
        recent,
        remember,
        suggestion,
        explain,
      }}
    >
      {children}
      {selection && (
        <Sheet selection={selection} close={() => setSelection(null)} />
      )}
      {!selection && (error || message) && (
        <div
          role="status"
          className="notice fixed z-[150] bottom-24 md:bottom-8 left-1/2 -translate-x-1/2 w-max max-w-[94vw] flex gap-3 items-center rounded-2xl bg-zinc-900 border border-white/15 text-white py-3 px-4 shadow-xl text-sm"
        >
          {error || message?.text}
          {error ? (
            error === "Sign in again" ? (
              <button onClick={() => router.push("/login?next=/library")}>
                Sign in
              </button>
            ) : (
              <button onClick={retry}>Retry</button>
            )
          ) : (
            message?.request && (
              <>
                <button
                  className="text-purple-300"
                  onClick={() => {
                    const edit = rows.find(
                      (a) => a.request_id === message.request,
                    );
                    if (edit) open({ edit, item: message.item });
                  }}
                >
                  Edit
                </button>
                <button
                  className="text-pink-300"
                  onClick={() =>
                    send({ op: "undo", request: message.request! })
                  }
                >
                  Undo
                </button>
              </>
            )
          )}
          <button
            aria-label="Dismiss"
            onClick={() => {
              setError("");
              setMessage(null);
            }}
          >
            ×
          </button>
        </div>
      )}
    </Context.Provider>
  );
}
export function LogButton({
  item,
  label = false,
  tooltip = false,
}: {
  tooltip?: boolean;
  item: Title;
  label?: boolean | string;
}) {
  const d = useDiary();
  if (!enabled || !item.externalId || item.externalId.includes("-fallback-"))
    return null;
  const a = d.latest.get(keyOf(item));
  const done = a && ["completed", "rewatch"].includes(a.kind);
  const Icon = done
    ? CheckCircle2
    : a?.kind === "started" && label
      ? Play
      : Check;
  const text =
    typeof label === "string"
      ? done
        ? "Logged privately"
        : label
      : item.type === "tv"
        ? "Log episode"
        : done
          ? "Logged"
          : item.type === "book"
            ? "Mark read"
            : "Mark watched";
  return (
    <button
      type="button"
      disabled={d.busy}
      title={tooltip ? undefined : text}
      data-tip={tooltip ? (done ? "Open Quick Log" : text) : undefined}
      aria-label={text + " · " + item.title}
      onKeyDown={(e) => e.stopPropagation()}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        d.quick(item);
      }}
      className={
        "log-action relative z-20 inline-flex shrink-0 cursor-pointer items-center justify-center gap-1 rounded-full border border-white/15 shadow-md " +
        (done
          ? "bg-emerald-900 text-emerald-200"
          : "bg-zinc-950/85 text-white hover:bg-purple-700") +
        (label ? " px-3 py-2 text-xs" : " size-8")
      }
    >
      <Icon size={16} />
      {label && text}
    </button>
  );
}
export function OpenLog({ mobile = false }: { mobile?: boolean }) {
  const { open, busy } = useDiary();
  const Icon = busy ? LoaderCircle : Plus;
  return (
    <button
      type="button"
      aria-label="Quick Log"
      onClick={() => open()}
      className={
        mobile
          ? "mobile-log flex flex-col items-center flex-1 text-[11px] gap-0.5"
          : "primary-action inline-flex shrink-0 items-center justify-center gap-2 text-sm font-semibold cursor-pointer rounded-full bg-linear-to-r from-purple-600 to-pink-600 px-4 py-2.5 text-white shadow-md hover:brightness-110"
      }
    >
      <span
        className={
          mobile
            ? "size-10 grid place-items-center -mt-2 rounded-full bg-linear-to-br from-purple-500 to-pink-500 text-white"
            : ""
        }
      >
        <Icon size={mobile ? 24 : 18} />
      </span>
      {mobile ? "Log" : "Quick Log"}
    </button>
  );
}

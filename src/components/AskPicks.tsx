"use client";

import { useState, useRef, useEffect, type ReactNode } from "react";
import { trackingEdit } from "@/lib/theme";
import Image from "next/image";
import Link from "next/link";
import { Bookmark, Ellipsis, FolderPlus, Sparkles, Film } from "lucide-react";
import { LogButton, useDiary } from "./tracking/Diary";
import { hasDetail, groupPicks } from "@/lib/ask-picks";
import { enabled, keyOf, highlight } from "@/lib/tracking";
import type { EnrichedRecommendation as Pick } from "@/lib/types";

type Actions = { add: (item: Pick) => void; similar: (item: Pick) => void };
const formats = { movie: "Movie", book: "Book", anime: "Anime", tv: "TV" };

function PickCard({
  item,
  top,
  add,
  similar,
}: Actions & { item: Pick; top: boolean }) {
  const diary = useDiary();
  const [tip, setTip] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const held = useRef(false);
  useEffect(() => () => clearTimeout(timer.current), []);
  const [failed, setFailed] = useState(false);
  const [open, setOpen] = useState(false);
  const activity = diary.latest.get(keyOf(item));
  const status = highlight(activity);
  const canTrack = enabled && hasDetail(item);
  const href = hasDetail(item)
    ? `/media/${item.type}/${item.externalId}`
    : null;
  const title = <h3>{item.title}</h3>;
  return (
    <article className={top ? "pick pick-top" : "pick"}>
      {top && (
        <div className="pick-label">
          <Sparkles size={15} /> Top pick
        </div>
      )}
      <div className="pick-story">
        <div className="pick-cover">
          {item.posterUrl && !failed ? (
            <Image
              alt=""
              src={item.posterUrl}
              fill
              sizes={top ? "156px" : "96px"}
              priority={top}
              unoptimized={
                !item.posterUrl.startsWith("https://image.tmdb.org/t/p/")
              }
              className="object-cover"
              onError={() => setFailed(true)}
            />
          ) : (
            <Film aria-hidden />
          )}
        </div>
        <div>
          <div className="pick-meta">
            <span>{formats[item.type]}</span>
            {[item.year, item.runtime].filter(Boolean).map((v) => (
              <span key={v}>{v}</span>
            ))}
            {item.rating != null && (
              <span title={item.ratingSource || "Rating"}>★ {item.rating}</span>
            )}
          </div>
          {href ? (
            <Link
              className="pick-link"
              href={href}
              onNavigate={() => {
                if (trackingEdit && item.description)
                  diary.explain({ path: href, reason: item.description });
              }}
            >
              {title}
            </Link>
          ) : (
            title
          )}
          {status && (
            <span className="pick-status">
              {status === "watched"
                ? item.type === "book"
                  ? "Read"
                  : "Watched"
                : item.type === "book"
                  ? "Reading"
                  : "Watching"}
            </span>
          )}
          <p>{item.description || item.creator}</p>
        </div>
      </div>
      <div
        className="pick-actions"
        onPointerDownCapture={(event) => {
          clearTimeout(timer.current);
          held.current = false;
          setTip(null);
          const button = (event.target as Element).closest("button[data-tip]");
          if (event.pointerType === "mouse" || !button) return;
          timer.current = setTimeout(() => {
            held.current = true;
            setTip(button.getAttribute("data-tip"));
          }, 450);
        }}
        onPointerUpCapture={() => {
          clearTimeout(timer.current);
          if (held.current)
            timer.current = setTimeout(() => setTip(null), 1800);
        }}
        onPointerCancel={() => {
          clearTimeout(timer.current);
          setTip(null);
        }}
        onContextMenu={(event) => {
          if (held.current) event.preventDefault();
        }}
        onClickCapture={(event) => {
          if (held.current && event.detail) {
            event.preventDefault();
            event.stopPropagation();
            held.current = false;
          }
        }}
        data-held={tip}
      >
        <button
          className={top ? "primary-action" : "add-pick"}
          onClick={() => add(item)}
          aria-label={"Add to Cravelist · " + item.title}
        >
          <FolderPlus size={16} />
          {top ? "Add to Cravelist" : "Cravelist"}
        </button>
        {canTrack && (
          <button
            data-tip={activity ? "Saved to Library" : "Save for later"}
            aria-label={
              (activity?.kind === "saved"
                ? "Saved to Library · "
                : "Save for later · ") + item.title
            }
            disabled={diary.busy || !!activity}
            onClick={() => diary.quick(item, "saved")}
            hidden={!!status}
          >
            <Bookmark
              size={17}
              fill={activity?.kind === "saved" ? "currentColor" : "none"}
            />
          </button>
        )}
        <LogButton item={item} tooltip />
        <div
          className="pick-more"
          onBlur={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false);
          }}
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              setOpen(false);
              e.currentTarget.querySelector("button")?.focus();
            }
          }}
        >
          <button
            data-tip="More options"
            aria-label={"More options · " + item.title}
            aria-expanded={open}
            onClick={() => setOpen(!open)}
          >
            <Ellipsis size={18} />
          </button>
          {open && (
            <button
              className="similar-pick"
              onClick={() => {
                setOpen(false);
                similar(item);
              }}
            >
              <Sparkles size={15} />
              More like this
            </button>
          )}
        </div>
      </div>
    </article>
  );
}

export default function AskPicks({
  items,
  listAction,
  ...actions
}: Actions & { items: Pick[]; listAction: ReactNode }) {
  const [format, setFormat] = useState("all");
  const types = Array.from(new Set(items.map((item) => item.type)));
  const { first, rest } = groupPicks(items, format);
  return (
    <section className="picks" aria-label="Recommendations">
      {types.length > 1 && (
        <div className="pick-filters">
          {["all", ...types].map((t) => (
            <button
              key={t}
              aria-pressed={format === t}
              onClick={() => setFormat(t)}
            >
              {t === "all" ? "All" : formats[t as keyof typeof formats]}
            </button>
          ))}
        </div>
      )}
      {!first ? (
        <p role="status">
          No matching picks. Try another format or refine your request.
        </p>
      ) : (
        <>
          <PickCard
            key={keyOf(first) + first.title}
            top
            item={first}
            {...actions}
          />
          {!!rest.length && (
            <div className="pick-heading">
              <h2>More to explore</h2>
              <span aria-live="polite">{rest.length} more</span>
            </div>
          )}
          {rest.map((item, i) => (
            <PickCard
              key={keyOf(item) + item.title + i}
              top={false}
              item={item}
              {...actions}
            />
          ))}
          <div className="save-actions save-end">{listAction}</div>
        </>
      )}
    </section>
  );
}

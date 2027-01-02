import { useEffect, useRef, useState } from "react";
import { asTitle, keyOf, type Activity, type Title } from "@/lib/tracking";
import { posterUrl } from "@/lib/challenge";
import type { Pin } from "@/lib/identity";
import { Cover } from "@/components/profile/Showcase";
export default function Picker({
  rows,
  pins,
  index,
  close,
  change,
}: {
  rows: Activity[];
  pins: Pin[];
  index: number;
  close: () => void;
  change: (pins: Pin[]) => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [q, setQ] = useState(""),
    [hits, setHits] = useState<Title[]>([]),
    [status, message] = useState("");
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  const term = q.trim();
  useEffect(() => {
    if (term.length < 2) return;
    const ctrl = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const r = await fetch(
          "/api/search/media?mode=quick&type=all&q=" + encodeURIComponent(term),
          { signal: ctrl.signal },
        );
        if (!r.ok) throw Error();
        const { items } = await r.json();
        if (!ctrl.signal.aborted) {
          setHits(items);
          message(items.length ? "" : "No catalog matches.");
        }
      } catch {
        if (!ctrl.signal.aborted)
          message("Catalog unavailable. Try a title from your shelf.");
      }
    }, 300);
    return () => {
      ctrl.abort();
      clearTimeout(timer);
    };
  }, [term]);
  const choices = new Map<string, Pin>();
  for (const item of [
    ...rows
      .map(asTitle)
      .filter((i) => i.title.toLowerCase().includes(term.toLowerCase())),
    ...hits,
  ]) {
    const key = keyOf(item);
    if (!item.externalId || pins.some((p) => p.key === key) || choices.has(key))
      continue;
    choices.set(key, {
      key,
      title: item.title,
      poster: posterUrl(item.posterUrl),
    });
  }
  return (
    <dialog
      ref={ref}
      className="id-modal"
      aria-label="Choose a favorite"
      onClose={close}
    >
      <div className="id-row">
        <h2>Choose a favorite</h2>
        <button className="id-btn" onClick={close}>
          Close
        </button>
      </div>
      {pins[index] && (
        <div className="id-row">
          <button
            className="id-btn"
            onClick={() => change(pins.filter((_, i) => i !== index))}
          >
            Unpin {pins[index].title}
          </button>
          {index > 0 && (
            <button
              className="id-btn"
              onClick={() =>
                change([pins[index], ...pins.filter((_, i) => i !== index)])
              }
            >
              Move to first
            </button>
          )}
        </div>
      )}
      <input
        aria-label="Search favorites"
        placeholder="Search your shelf or the catalog"
        value={q}
        onChange={(e) => {
          setQ(e.target.value);
          setHits([]);
          message(e.target.value.trim().length >= 2 ? "Searching…" : "");
        }}
      />
      <small role="status">
        {status || (!term ? "From your shelf" : "Matches")}
      </small>
      {[...choices.values()].slice(0, 32).map((pin) => (
        <button
          className="id-choice"
          key={pin.key}
          onClick={() => {
            const copy = [...pins];
            copy.splice(index, 1, pin);
            change(copy);
          }}
        >
          <Cover pin={pin} />
          <span>
            {pin.title}
            <small>{pin.key.split(":")[0]}</small>
          </span>
        </button>
      ))}
    </dialog>
  );
}

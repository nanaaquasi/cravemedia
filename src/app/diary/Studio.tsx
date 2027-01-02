"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronLeft, LockKeyhole, Sparkles } from "lucide-react";
import { useDiary } from "@/components/tracking/Diary";
import {
  type Identity,
  type Genres,
  background,
  settings,
  summarize,
  themes,
} from "@/lib/identity";
import type { Activity } from "@/lib/tracking";
import Showcase from "@/components/profile/Showcase";
import { saveIdentity } from "../actions/identity";
import Calendar from "./Calendar";
import Picker from "./Picker";
import Share from "./Share";
const sampleKey = "craveo-identity-demo";
export default function Studio({
  ownerId,
  initial,
  demo,
  tags,
  name,
  genreError,
}: {
  ownerId?: string;
  initial: Identity;
  demo?: Activity[];
  tags: Genres;
  name: string;
  genreError?: boolean;
}) {
  const diary = useDiary(),
    router = useRouter();
  const [draft, update] = useState(initial),
    [pick, setPick] = useState<number | null>(null),
    [busy, setBusy] = useState(false),
    [status, message] = useState(""),
    [visitor, view] = useState(false);
  useEffect(() => {
    if (!demo) return;
    try {
      const saved = settings.safeParse(
        JSON.parse(localStorage.getItem(sampleKey) || "null"),
      );
      if (saved.success) {
        const frame = requestAnimationFrame(() => update(saved.data));
        return () => cancelAnimationFrame(frame);
      }
    } catch {}
  }, [demo]);
  const rows = demo || diary.rows;
  const ready = !!demo || (diary.active && diary.ready && !diary.error);
  function change(patch: Partial<Identity>) {
    update({ ...draft, ...patch });
    message("Unsaved changes");
  }
  async function save() {
    setBusy(true);
    try {
      if (demo) localStorage.setItem(sampleKey, JSON.stringify(draft));
      else if (!(await saveIdentity(draft, ownerId))) throw Error();
      message(demo ? "Saved on this device for preview." : "Profile updated.");
      if (!demo) router.refresh();
    } catch {
      message("Could not save. Check your connection and sign-in, then retry.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="identity id-studio">
      <div className="id-row">
        <Link href="/library" className="id-link">
          <ChevronLeft size={16} />
          CraveShelf
        </Link>
        <small>
          <LockKeyhole size={14} />{" "}
          {demo ? "Local preview · Sample diary" : "Private diary"}
        </small>
      </div>
      <section
        className="id-banner"
        style={{
          background: background(
            visitor && !draft.visible.banner ? "Ember" : draft.banner,
          ),
        }}
      >
        <div className="id-row">
          <div>
            <small>
              <Sparkles size={15} /> {name ? "@" + name : "Craveo"}
            </small>
            <h1>{visitor ? "Public preview" : "My diary"}</h1>
          </div>
          <button className="id-btn" onClick={() => view(!visitor)}>
            {visitor ? "Back to diary" : "Public preview"}
          </button>
        </div>
        <Showcase
          data={draft}
          owner={!visitor}
          edit={visitor || busy ? undefined : setPick}
        />
        {visitor && !draft.visible.pins && !draft.visible.totals && (
          <p>No pins or lifetime totals are public.</p>
        )}
      </section>
      {pick !== null && (
        <Picker
          rows={rows}
          pins={draft.pins}
          index={pick}
          close={() => setPick(null)}
          change={(pins) => {
            change({ pins });
            setPick(null);
          }}
        />
      )}
      {!visitor && (
        <>
          <details className="id-panel">
            <summary>Banner & privacy</summary>
            <fieldset disabled={busy}>
              <legend>Choose a banner</legend>
              <div className="id-row">
                {(Object.keys(themes) as Identity["banner"][]).map((b) => (
                  <button
                    key={b}
                    style={{ background: background(b) }}
                    className="id-btn"
                    aria-pressed={draft.banner === b}
                    onClick={() => change({ banner: b })}
                  >
                    {b}
                  </button>
                ))}
              </div>
              <h3>Show on my public profile</h3>
              {(["banner", "pins", "totals"] as const).map((k, i) => (
                <label key={k}>
                  <input
                    type="checkbox"
                    checked={draft.visible[k]}
                    disabled={k === "totals" && !ready && !draft.visible.totals}
                    onChange={(e) =>
                      change({
                        visible: { ...draft.visible, [k]: e.target.checked },
                        ...(k === "totals" && e.target.checked
                          ? { totals: summarize(rows, tags).totals }
                          : {}),
                      })
                    }
                  />
                  {["Banner", "Favorite Four", "Lifetime snapshot"][i]}
                </label>
              ))}
              {draft.visible.totals && (
                <button
                  className="id-btn"
                  disabled={!ready}
                  onClick={() =>
                    change({ totals: summarize(rows, tags).totals })
                  }
                >
                  Refresh snapshot
                </button>
              )}
              <p>
                Totals stay fixed until you refresh and save. Your diary, notes
                and genre mix stay private. Existing profile sections are
                unchanged.
              </p>
            </fieldset>
          </details>
          {status && (
            <div className="id-row">
              <span role="status">{status}</span>
              <button
                disabled={
                  busy ||
                  status.startsWith("Saved") ||
                  status === "Profile updated."
                }
                className="id-btn id-save"
                onClick={save}
              >
                {busy ? "Saving…" : "Save profile"}
              </button>
            </div>
          )}
          {ready ? (
            <Calendar rows={rows} tags={tags} genreError={genreError} />
          ) : diary.error ? (
            <button className="id-btn" onClick={diary.retry}>
              Retry diary sync
            </button>
          ) : (
            <p>Loading diary…</p>
          )}
          {!demo && (
            <Link href="/library?tab=history" className="id-link">
              Manage tracking history ↗
            </Link>
          )}
          <Share data={draft} name={name} />
        </>
      )}
    </div>
  );
}

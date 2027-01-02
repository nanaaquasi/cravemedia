import { useState, useEffect, useRef } from "react";
import type { Identity } from "@/lib/identity";
export default function Share({
  data,
  name,
}: {
  data: Identity;
  name: string;
}) {
  const generation = useRef(0);
  const modal = useRef<HTMLDialogElement>(null);
  const [url, setUrl] = useState(""),
    [file, setFile] = useState<File>(),
    [error, setError] = useState("");
  useEffect(
    () => () => {
      if (url) URL.revokeObjectURL(url);
    },
    [url],
  );
  async function prepare(four: boolean) {
    const current = ++generation.current;
    modal.current?.showModal();
    setError("");
    setUrl("");
    setFile(undefined);
    try {
      const { renderCard } = await import("./cards");
      const blob = await renderCard(data, name, four);
      if (current !== generation.current) return;
      setUrl(URL.createObjectURL(blob));
      setFile(
        new File([blob], four ? "favorite-four.png" : "craveo-profile.png", {
          type: "image/png",
        }),
      );
    } catch {
      if (current !== generation.current) return;
      setError("Card unavailable. Close and try again.");
    }
  }
  return (
    <section className="id-panel">
      <h2>Share your taste</h2>
      <p>
        Profile cards use your banner and public picks and totals. The Four card
        includes all four pins, even private ones. Preview before sharing.
      </p>
      <div className="id-row">
        <button className="id-btn" onClick={() => prepare(false)}>
          Profile card
        </button>
        <button
          className="id-btn"
          disabled={data.pins.length !== 4}
          onClick={() => prepare(true)}
        >
          Favorite Four card
        </button>
      </div>
      <dialog className="id-modal" ref={modal} aria-label="Preview card">
        <div className="id-row">
          <h2>Preview card</h2>
          <button className="id-btn" onClick={() => modal.current?.close()}>
            Close
          </button>
        </div>
        {url && file ? (
          <>
            <div
              className="id-preview"
              role="img"
              aria-label="Craveo card"
              style={{ backgroundImage: "url(" + url + ")" }}
            />
            <div className="id-row">
              <a className="id-btn" href={url} download={file.name}>
                Download PNG
              </a>
              {navigator.canShare?.({ files: [file] }) && (
                <button
                  className="id-btn"
                  onClick={() =>
                    navigator.share({ files: [file] }).catch((e) => {
                      if (e.name !== "AbortError")
                        setError("Try downloading the image instead.");
                    })
                  }
                >
                  Share
                </button>
              )}
            </div>
          </>
        ) : (
          !error && <p>Preparing artwork…</p>
        )}
        <p role="status">{error}</p>
      </dialog>
    </section>
  );
}

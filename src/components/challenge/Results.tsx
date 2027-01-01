"use client";
import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { Check, Copy, Download, Share2, X } from "lucide-react";
import { type Challenge, type PickItem, makeLink } from "@/lib/challenge";
import { measure } from "@/components/tracking/Diary";
import { drawCard } from "./card";
export default function Results({
  list,
  picks,
  close,
}: {
  list: Challenge;
  picks: PickItem[];
  close: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [story, setStory] = useState(true);
  const [file, setFile] = useState<File | null>(null);
  const [url, setUrl] = useState("");
  const [message, setMessage] = useState("");
  const [manual, showLink] = useState(false);
  const link = makeLink(
    location.origin,
    list.id,
    picks.length,
    list.items.length,
  );
  const caption =
    "I got " +
    picks.length +
    "/" +
    list.items.length +
    " on " +
    list.name +
    ". Can you beat me?";
  useEffect(() => {
    const modal = dialog.current!;
    modal.showModal();
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      modal.close();
      document.body.style.overflow = prev;
    };
  }, []);
  useEffect(() => {
    let live = true,
      src = "";
    drawCard(list, picks, story)
      .then((blob) => {
        if (!live) return;
        src = URL.createObjectURL(blob);
        setUrl(src);
        setFile(
          new File([blob], "craveo-" + (story ? "story" : "post") + ".png", {
            type: "image/png",
          }),
        );
      })
      .catch(() => {
        if (live)
          setMessage("Could not draw the card. You can still copy the link.");
      });
    return () => {
      live = false;
      if (src) URL.revokeObjectURL(src);
    };
  }, [list, picks, story]);
  async function copy() {
    try {
      await navigator.clipboard.writeText(link);
      measure("Challenge link copied");
      setMessage("Challenge link copied");
    } catch {
      showLink(true);
      setMessage("Select and copy your link below.");
    }
  }
  async function share() {
    if (!navigator.share) return copy();
    try {
      const shareFile = file && navigator.canShare?.({ files: [file] });
      await navigator.share({
        title: list.name,
        text: caption,
        url: link,
        ...(shareFile ? { files: [file] } : {}),
      });
      measure("Challenge shared");
    } catch (e) {
      if (!(e instanceof Error && e.name === "AbortError")) {
        showLink(true);
        setMessage("Sharing unavailable. Copy the link instead.");
      }
    }
  }
  return (
    <dialog
      ref={dialog}
      onCancel={close}
      onClick={(e) => {
        if (e.target === dialog.current) close();
      }}
      aria-label="Your scorecard"
      className="score-sheet m-auto w-[94%] max-w-md max-h-[94dvh] rounded-3xl border border-white/10 bg-[#15111e] text-white backdrop:bg-black/80 backdrop:backdrop-blur-sm"
    >
      <div className="p-4 sm:p-5 space-y-3">
        <div className="flex justify-between items-center">
          <h2 className="text-xl font-bold">Your scorecard</h2>
          <button
            aria-label="Close scorecard"
            onClick={close}
            className="rounded-full bg-white/10 p-2"
          >
            <X size={17} />
          </button>
        </div>
        <div className="flex gap-1 bg-black/30 p-1 rounded-full">
          {[true, false].map((isStory) => (
            <button
              key={String(isStory)}
              aria-pressed={isStory === story}
              className={
                "flex-1 text-sm py-2 rounded-full " +
                (story === isStory ? "bg-white/15" : "text-zinc-400")
              }
              onClick={() => {
                if (story !== isStory) {
                  setUrl("");
                  setFile(null);
                  setStory(isStory);
                  setMessage("");
                }
              }}
            >
              {isStory ? "Story · 9:16" : "Post · 4:5"}
            </button>
          ))}
        </div>
        <div className="h-[43dvh] relative flex justify-center items-center rounded-2xl bg-black/30 overflow-hidden">
          {url ? (
            <Image
              unoptimized
              fill
              alt={caption}
              className="object-contain"
              src={url}
            />
          ) : (
            <span className="text-zinc-400">Creating your card…</span>
          )}
        </div>
        <div className="flex gap-2">
          <button
            className="grow inline-flex items-center gap-2 justify-center bg-linear-to-r from-purple-600 to-pink-600 py-3 rounded-full font-semibold text-sm disabled:opacity-50"
            disabled={
              !file && typeof navigator.share === "function" && !message
            }
            onClick={share}
          >
            <Share2 size={16} />
            {typeof navigator.share === "function"
              ? "Share score"
              : "Challenge a friend"}
          </button>
          <a
            className={
              "flex items-center gap-1.5 text-sm px-3 border border-white/20 rounded-full " +
              (!file ? "opacity-40 pointer-events-none" : "")
            }
            href={url || undefined}
            download={file?.name}
            onClick={() =>
              measure("Challenge card downloaded", { ratio: story ? 916 : 45 })
            }
          >
            <Download size={16} />
            Save
          </a>
        </div>
        <button
          className="w-full flex gap-2 justify-center text-sm py-2 text-purple-200"
          onClick={copy}
        >
          {message === "Challenge link copied" ? (
            <Check size={16} />
          ) : (
            <Copy size={16} />
          )}
          Copy challenge link
        </button>
        <p className="text-center text-xs text-zinc-400" role="status">
          {message ||
            "The link includes your score. Only the card shows your picks."}
        </p>
        {manual && (
          <input
            className="w-full p-2 rounded-lg bg-black/30"
            value={link}
            readOnly
            onFocus={(e) => e.target.select()}
          />
        )}
      </div>
    </dialog>
  );
}

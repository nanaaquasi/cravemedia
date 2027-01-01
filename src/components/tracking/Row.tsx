import { useState } from "react";
import Image from "next/image";
import { BookOpen, Clapperboard } from "lucide-react";
import { formats, type Title } from "@/lib/tracking";
export default function Row({
  item,
  subtitle,
  onClick,
  children,
}: {
  item: Title;
  subtitle?: string;
  onClick: () => void;
  children?: React.ReactNode;
}) {
  const [broken, fail] = useState(false);
  const Icon = item.type === "book" ? BookOpen : Clapperboard;
  return (
    <div className="surface-card tracking-row flex items-center gap-2 p-2 rounded-2xl bg-white/[.045] border border-white/[.07] hover:bg-white/[.075]">
      <button
        type="button"
        className="flex items-center flex-1 min-w-0 text-left gap-3 cursor-pointer"
        onClick={onClick}
      >
        <span className="w-12 h-[70px] shrink-0 rounded-[8px] overflow-hidden bg-linear-to-br from-purple-900 to-zinc-900 grid place-items-center text-purple-300">
          {!broken && item.posterUrl?.startsWith("https://") ? (
            <Image
              width={48}
              height={64}
              unoptimized={
                !/^https:\/\/(image\.tmdb\.org\/t\/p|covers\.openlibrary\.org|s4\.anilist\.co|books\.google\.com\/books)\//.test(
                  item.posterUrl,
                )
              }
              loading="lazy"
              onError={() => fail(true)}
              className="w-full h-full object-cover"
              src={item.posterUrl}
              alt=""
            />
          ) : (
            <Icon size={21} />
          )}
        </span>
        <span className="min-w-0">
          <span className="block truncate text-sm font-semibold">
            {item.title}
          </span>
          <span className="block mt-1 text-xs text-zinc-400">
            {subtitle || formats[item.type]}
          </span>
        </span>
      </button>
      {children}
    </div>
  );
}

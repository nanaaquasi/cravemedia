"use client";
import { posterUrl } from "@/lib/challenge";
import Image from "next/image";
import { Film } from "lucide-react";
import { useState } from "react";

function Artwork({ src, lead }: { src: string; lead: boolean }) {
  const [failed, fail] = useState(false);
  return (
    <span>
      {failed ? (
        <Film size={22} />
      ) : (
        <Image
          preload={lead}
          alt=""
          fill
          sizes="(max-width: 480px) 30vw, 146px"
          src={src}
          onError={() => fail(true)}
        />
      )}
    </span>
  );
}

export default function CoverStrip({
  images,
  lead = true,
}: {
  lead?: boolean;
  images: (string | undefined | null)[];
}) {
  const covers = [
    ...new Set(images.map(posterUrl).filter((url): url is string => !!url)),
  ].slice(0, 3);
  if (!covers.length) return null;
  return (
    <div className="cover-strip" aria-hidden>
      {covers.map((src) => (
        <Artwork lead={lead} key={src} src={src} />
      ))}
    </div>
  );
}

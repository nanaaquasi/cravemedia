"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";

const Picks = dynamic(
  () => import("@/components/home/ForYou").then((m) => m.Feed),
  {
    loading: () => <Placeholder />,
  },
);
function Placeholder() {
  return <div className="h-80 mb-12 rounded-2xl bg-white/5" aria-hidden />;
}

// Leave bandwidth for Trending while the new shelves are below the fold.
export function DiscoverPicks({ exclude }: { exclude: string[] }) {
  const target = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);
  useEffect(() => {
    if (!window.IntersectionObserver) {
      const frame = requestAnimationFrame(() => setNear(true));
      return () => cancelAnimationFrame(frame);
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setNear(true);
          observer.disconnect();
        }
      },
      { rootMargin: "480px" },
    );
    observer.observe(target.current!);
    return () => observer.disconnect();
  }, []);
  return (
    <div ref={target}>
      {near ? <Picks discover exclude={exclude} /> : <Placeholder />}
    </div>
  );
}

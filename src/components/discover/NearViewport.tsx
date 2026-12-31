"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

/** Keep the server-rendered cards and their dimensions, delaying artwork only. */
export function NearViewport({ children }: { children: ReactNode }) {
  const anchor = useRef<HTMLSpanElement>(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    if (!anchor.current) return;
    if (!("IntersectionObserver" in window)) {
      const frame = requestAnimationFrame(() => setVisible(true));
      return () => cancelAnimationFrame(frame);
    }
    const observer = new IntersectionObserver((entries) => {
      if (entries.some(entry => entry.isIntersecting)) {
        setVisible(true);
        observer.disconnect();
      }
    }, { rootMargin: "300px" });
    observer.observe(anchor.current);
    return () => observer.disconnect();
  }, []);
  return visible ? children : <span ref={anchor} className="absolute inset-0 pointer-events-none"><noscript>{children}</noscript></span>;
}

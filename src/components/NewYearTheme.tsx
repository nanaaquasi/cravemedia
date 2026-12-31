"use client";

import { useSyncExternalStore, type ReactNode } from "react";
import { isNewYear, NEW_YEAR_END, NEW_YEAR_START } from "@/lib/new-year";

function subscribe(update: () => void) {
  let timer: number;
  function sync() {
    clearTimeout(timer);
    update();
    const now = Date.now();
    if (now >= NEW_YEAR_END) return;
    const next = now < NEW_YEAR_START ? NEW_YEAR_START : NEW_YEAR_END;
    timer = window.setTimeout(sync, Math.min(next - now, 2_147_483_647));
  }
  sync();
  window.addEventListener("pageshow", sync);
  document.addEventListener("visibilitychange", sync);
  return () => {
    clearTimeout(timer);
    window.removeEventListener("pageshow", sync);
    document.removeEventListener("visibilitychange", sync);
  };
}

const current = () => isNewYear(Date.now());

export default function NewYearTheme({ initial, children }: { initial: boolean; children: ReactNode }) {
  const active = useSyncExternalStore(subscribe, current, () => initial);
  return <div className="contents" data-new-year={active || undefined}>{children}</div>;
}

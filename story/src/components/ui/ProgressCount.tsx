"use client";

import { useEffect, useRef } from "react";
import { useStory } from "@/lib/store";

/** "000"–"100" next to the progress bar; updated without re-rendering. */
export function ProgressCount() {
  const el = useRef<HTMLSpanElement>(null);
  useEffect(
    () =>
      useStory.subscribe((s) => {
        if (el.current) el.current.textContent = String(Math.round(s.progress * 100)).padStart(3, "0");
      }),
    [],
  );
  return (
    <span ref={el} className="coords">
      000
    </span>
  );
}

"use client";

import { useEffect, useRef } from "react";
import { useStory } from "@/lib/store";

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

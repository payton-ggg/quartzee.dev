"use client";

import type { ReactNode } from "react";
import { flyToChapter, flyToEnd, flyToStart } from "@/lib/steps";

/** A button that flies the camera somewhere: the start, the map or a chapter (0-based). */
export function FlyTo({
  to,
  className,
  children,
  ...rest
}: {
  to: "start" | "end" | number;
  className?: string;
  children: ReactNode;
  "data-chapter"?: number;
}) {
  const go = () => (to === "start" ? flyToStart() : to === "end" ? flyToEnd() : flyToChapter(to));
  return (
    <button type="button" className={className} onClick={go} {...rest}>
      {children}
    </button>
  );
}

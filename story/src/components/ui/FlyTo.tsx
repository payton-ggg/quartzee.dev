"use client";

import type { ReactNode } from "react";
import { flyToChapter, flyToOverview, flyToStart } from "@/lib/store";

/** A button that flies the camera somewhere: the start, the map or a chapter (0-based). */
export function FlyTo({
  to,
  className,
  children,
  ...rest
}: {
  to: "start" | "overview" | number;
  className?: string;
  children: ReactNode;
  "data-chapter"?: number;
}) {
  const go = () => (to === "start" ? flyToStart() : to === "overview" ? flyToOverview() : flyToChapter(to));
  return (
    <button type="button" className={className} onClick={go} {...rest}>
      {children}
    </button>
  );
}

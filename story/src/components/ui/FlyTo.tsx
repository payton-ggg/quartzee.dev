"use client";

import type { ReactNode } from "react";
import { flyToChapter, flyToEnd, flyToStart } from "@/lib/steps";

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

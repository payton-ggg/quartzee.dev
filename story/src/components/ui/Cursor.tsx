"use client";

import { useEffect, useRef } from "react";
import { useStory } from "@/lib/store";

const LINKS = "a, button, [role='button'], label";

/**
 * A dot that follows the pointer and a ring that trails it. The ring opens
 * over links and over the places on the final map (where it shows the
 * place's name), and stretches with the speed of the flight. Mouse and
 * trackpad only: touch screens keep their own behaviour.
 *
 * Places in the 3D scene say they're hovered through data-hover and
 * data-hover-label on <html>.
 */
export function Cursor() {
  const dot = useRef<HTMLDivElement>(null);
  const ring = useRef<HTMLDivElement>(null);
  const label = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (!matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    const html = document.documentElement;
    html.toggleAttribute("data-cursor", true);
    let x = innerWidth / 2;
    let y = innerHeight / 2;
    let rx = x;
    let ry = y;
    let open = 0;
    let stretch = 0;
    let lastP = 0;
    let seen = false;
    let overLink = false;
    let down = false;
    let raf = 0;

    const onMove = (e: PointerEvent) => {
      x = e.clientX;
      y = e.clientY;
      overLink = !!(e.target as Element | null)?.closest?.(LINKS);
      if (!seen) {
        seen = true;
        rx = x;
        ry = y;
        html.toggleAttribute("data-cursor-on", true);
      }
    };
    const onLeave = () => html.toggleAttribute("data-cursor-on", false);
    const onEnter = () => seen && html.toggleAttribute("data-cursor-on", true);
    const onDown = () => (down = true);
    const onUp = () => (down = false);

    const frame = () => {
      const place = html.dataset.hover === "place";
      const want = place ? 1 : overLink ? 0.55 : 0;
      open += (want - open) * 0.16;
      rx += (x - rx) * 0.18;
      ry += (y - ry) * 0.18;
      const p = useStory.getState().progress;
      const v = Math.min(Math.abs(p - lastP) * 3000, 1);
      lastP = p;
      stretch += (v - stretch) * 0.12;

      const scale = (1 + open * 1.6) * (down ? 0.82 : 1);
      if (dot.current) {
        dot.current.style.transform = `translate3d(${x}px, ${y}px, 0) scale(${1 - open})`;
      }
      if (ring.current) {
        ring.current.style.transform =
          `translate3d(${rx}px, ${ry}px, 0) scale(${scale * (1 - stretch * 0.25)}, ${scale * (1 + stretch * 0.6)})`;
        ring.current.classList.toggle("is-place", place);
      }
      if (label.current) {
        const text = place ? (html.dataset.hoverLabel ?? "") : "";
        if (label.current.textContent !== text) label.current.textContent = text;
        label.current.style.transform = `translate3d(${rx}px, ${ry}px, 0)`;
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);

    addEventListener("pointermove", onMove, { passive: true });
    addEventListener("pointerdown", onDown);
    addEventListener("pointerup", onUp);
    document.addEventListener("pointerleave", onLeave);
    document.addEventListener("pointerenter", onEnter);
    return () => {
      cancelAnimationFrame(raf);
      removeEventListener("pointermove", onMove);
      removeEventListener("pointerdown", onDown);
      removeEventListener("pointerup", onUp);
      document.removeEventListener("pointerleave", onLeave);
      document.removeEventListener("pointerenter", onEnter);
      html.removeAttribute("data-cursor");
      html.removeAttribute("data-cursor-on");
    };
  }, []);

  return (
    <div className="cursor" aria-hidden>
      <div ref={ring} className="cursor-ring" />
      <div ref={dot} className="cursor-dot" />
      <span ref={label} className="cursor-label" />
    </div>
  );
}

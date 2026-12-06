"use client";

import { useEffect, useRef } from "react";
import { useStory } from "@/lib/store";

/** Particles per pixel of lettering sampled, and the cap. */
const DENSITY = 0.16;
const MAX_DUST = 4000;

interface Mote {
  /** where it drifts as dust */
  x0: number;
  y0: number;
  /** its place in a letter */
  x1: number;
  y1: number;
  /** when it starts to settle, 0..1 of the load */
  at: number;
  size: number;
  seed: number;
}

const ease = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : 1 - Math.pow(1 - t, 3));

/**
 * The intro while the models load: marble dust drifts on a dark ground and
 * gathers, as the load goes on, into the name, exactly where the intro title
 * sits. Once everything is in, the ground lifts off the temple, the dust
 * blows away and the real title rises in its place.
 */
export function Preloader() {
  const root = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const count = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const html = document.documentElement;
    const cv = canvas.current!;
    const ctx = cv.getContext("2d")!;
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const dpr = Math.min(devicePixelRatio || 1, 2);
    let motes: Mote[] = [];
    let raf = 0;
    let shown = 0; // the number on screen, 0..1
    let done = 0; // performance.now() when the load finished
    let gone = false;
    const start = performance.now();

    /** Samples the intro title, letter by letter, where the page lays it out. */
    const sample = () => {
      const w = innerWidth;
      const h = innerHeight;
      cv.width = w * dpr;
      cv.height = h * dpr;
      const letters = [...document.querySelectorAll<HTMLElement>(".intro-title .r")];
      const title = document.querySelector<HTMLElement>(".intro-title");
      if (!title || !letters.length) return;
      const style = getComputedStyle(title);
      const fs = parseFloat(style.fontSize);
      const off = document.createElement("canvas");
      off.width = w;
      off.height = h;
      const o = off.getContext("2d")!;
      o.fillStyle = "#fff";
      o.font = `${style.fontWeight} ${fs}px ${style.fontFamily}`;
      o.textBaseline = "middle";
      for (const el of letters) {
        const r = el.getBoundingClientRect();
        // the hidden letters sit 0.35em low, waiting to rise (see .reveal)
        o.fillText(el.textContent ?? "", r.left, r.top + r.height / 2 - fs * 0.35);
      }
      const data = o.getImageData(0, 0, w, h).data;
      const points: [number, number][] = [];
      for (let y = 0; y < h; y += 2) {
        for (let x = 0; x < w; x += 2) if (data[(y * w + x) * 4 + 3] > 128) points.push([x, y]);
      }
      const n = Math.min(MAX_DUST, Math.round(points.length * 4 * DENSITY));
      const step = points.length / Math.max(n, 1);
      motes = [];
      for (let i = 0; i < n; i++) {
        const [x1, y1] = points[Math.floor(i * step)];
        motes.push({
          x0: Math.random() * w,
          y0: Math.random() * h,
          x1: x1 + (Math.random() - 0.5) * 1.5,
          y1: y1 + (Math.random() - 0.5) * 1.5,
          // left to right, with some scatter, so the word reads as it forms
          at: (x1 / w) * 0.55 + Math.random() * 0.3,
          size: 0.6 + Math.random() * 1.1,
          seed: Math.random() * 100,
        });
      }
    };

    const finish = () => {
      if (gone) return;
      gone = true;
      html.toggleAttribute("data-loaded", true);
      useStory.setState({ enteredAt: performance.now() });
    };

    const frame = (now: number) => {
      const st = useStory.getState();
      const t = (now - start) / 1000;
      // Until the scene reports in, creep forward so the page never looks stuck.
      const target = st.loaded ? 1 : Math.max(st.loadProgress * 0.94, Math.min(0.18, t * 0.06));
      shown += (target - shown) * (st.loaded ? 0.09 : 0.04);
      if (st.loaded && shown > 0.995) shown = 1;
      if (count.current) count.current.textContent = String(Math.round(shown * 100)).padStart(3, "0");
      if (shown === 1 && !done) done = now;
      if (done && !gone && now - done > (still ? 0 : 650)) finish();

      // After the hand-off the dust rises off the title and fades.
      const after = gone ? (now - done) / 1000 - (still ? 0 : 0.65) : 0;
      const fade = Math.max(0, 1 - after / 1.1);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, innerWidth, innerHeight);
      if (fade > 0 && !still) {
        ctx.fillStyle = "#ece4d6";
        for (const m of motes) {
          const k = ease((shown - m.at) / 0.42);
          const drift = (1 - k) * 14;
          const x = m.x0 + (m.x1 - m.x0) * k + Math.sin(t * 0.6 + m.seed) * drift;
          const y =
            m.y0 + (m.y1 - m.y0) * k + Math.cos(t * 0.5 + m.seed * 1.3) * drift - after * after * (40 + m.seed * 0.9);
          ctx.globalAlpha = (0.25 + 0.75 * k) * fade;
          ctx.fillRect(x, y, m.size, m.size);
        }
      }
      if (fade > 0 || !gone) raf = requestAnimationFrame(frame);
      else root.current?.setAttribute("hidden", "");
    };

    let alive = true;
    document.fonts.ready.then(() => {
      if (!alive) return;
      sample();
      raf = requestAnimationFrame(frame);
    });
    const onResize = () => sample();
    addEventListener("resize", onResize);
    return () => {
      alive = false;
      cancelAnimationFrame(raf);
      removeEventListener("resize", onResize);
    };
  }, []);

  return (
    <div ref={root} className="preloader" aria-hidden>
      <canvas ref={canvas} />
      <p className="preloader-meta">
        <span>Gathering the marble</span>
        <span ref={count} className="coords">
          000
        </span>
      </p>
    </div>
  );
}

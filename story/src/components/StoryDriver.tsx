"use client";

import { useEffect } from "react";
import { goToStep, nextStep, prevStep } from "@/lib/steps";
import { STEPS } from "@/lib/path";
import { useStory } from "@/lib/store";

/** A pause in the wheel events this long starts a new gesture (and ends a trackpad's coasting). */
const GESTURE_GAP = 220;
const WHEEL_STEP = 24;
const SWIPE_STEP = 46;

/**
 * Drives the story in steps and mirrors the story state onto <html> so the
 * server-rendered HUD can react with plain CSS:
 *
 * - data-theme="light|dark"   the lit rotunda → the dark colonnade and halls
 * - data-intro / data-bridge / data-outro      which overlay is shown
 * - --progress                0..1, for the progress bar
 * - .is-active on [data-chapter="n"]           the current chapter
 * - .is-on on [data-world-title="n"]           the hall title frame
 * - .is-on on [data-caption="n"]               the rotunda tour caption
 * - data-ready                once the preloader lets go, starts the text reveals
 *
 * One wheel gesture, swipe or key press is one step (lib/steps). While the
 * camera flies, input is let go, and so is the rest of a gesture that set it
 * off (a trackpad's coasting): only a fresh one moves on.
 */
export function StoryDriver() {
  useEffect(() => {
    const root = document.documentElement;
    if (process.env.NODE_ENV === "development") {
      Object.assign(window, { __story: useStory, __goToStep: goToStep, __steps: STEPS });
    }
    const can = () => {
      const st = useStory.getState();
      return st.enteredAt > 0 && !st.flying;
    };
    const go = (dir: number) => (dir > 0 ? nextStep() : prevStep());

    let last = 0;
    let acc = 0;
    let armed = true;
    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey) return; // pinch zoom
      e.preventDefault();
      const now = performance.now();
      if (now - last > GESTURE_GAP) {
        armed = true;
        acc = 0;
      }
      last = now;
      if (!can() || !armed) return;
      acc += e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? innerHeight : 1);
      if (Math.abs(acc) > WHEEL_STEP) {
        armed = false;
        go(Math.sign(acc));
      }
    };

    let touchY = 0;
    let swiped = false;
    const onTouchStart = (e: TouchEvent) => {
      touchY = e.touches[0].clientY;
      swiped = false;
    };
    const onTouchMove = (e: TouchEvent) => {
      if (e.cancelable) e.preventDefault();
      const dy = touchY - e.touches[0].clientY;
      if (swiped || Math.abs(dy) < SWIPE_STEP || !can()) return;
      swiped = true;
      go(Math.sign(dy));
    };

    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || (e.target as Element | null)?.closest?.("input, textarea")) return;
      const fwd = ["ArrowDown", "ArrowRight", "PageDown"].includes(e.key) || (e.key === " " && !e.shiftKey);
      const back = ["ArrowUp", "ArrowLeft", "PageUp"].includes(e.key) || (e.key === " " && e.shiftKey);
      const ends = e.key === "Home" ? 0 : e.key === "End" ? STEPS.length - 1 : -1;
      if (!fwd && !back && ends < 0) return;
      e.preventDefault();
      if (e.repeat || !can()) return;
      if (ends >= 0) goToStep(ends, true);
      else go(fwd ? 1 : -1);
    };

    window.addEventListener("wheel", onWheel, { passive: false });
    window.addEventListener("touchstart", onTouchStart, { passive: true });
    window.addEventListener("touchmove", onTouchMove, { passive: false });
    window.addEventListener("keydown", onKey);

    const sync = (st: ReturnType<typeof useStory.getState>, prev?: ReturnType<typeof useStory.getState>) => {
      if (st.enteredAt && !prev?.enteredAt) root.toggleAttribute("data-ready", true);
      if (st.progress !== prev?.progress) root.style.setProperty("--progress", st.progress.toFixed(4));
      if (st.dark !== prev?.dark) root.dataset.theme = st.dark ? "dark" : "light";
      if (st.intro !== prev?.intro) root.toggleAttribute("data-intro", st.intro);
      if (st.bridge !== prev?.bridge) root.toggleAttribute("data-bridge", st.bridge);
      if (st.outro !== prev?.outro) root.toggleAttribute("data-outro", st.outro);
      if (st.caption !== prev?.caption) {
        root.querySelectorAll<HTMLElement>("[data-caption]").forEach((el) => {
          el.classList.toggle("is-on", Number(el.dataset.caption) === st.caption);
        });
      }
      if (st.worldTitle !== prev?.worldTitle) {
        root.querySelectorAll<HTMLElement>("[data-world-title]").forEach((el) => {
          el.classList.toggle("is-on", Number(el.dataset.worldTitle) === st.worldTitle);
        });
      }
      if (st.active !== prev?.active) {
        root.querySelectorAll<HTMLElement>("[data-chapter]").forEach((el) => {
          el.classList.toggle("is-active", Number(el.dataset.chapter) === st.active);
        });
      }
    };
    sync(useStory.getState());
    const unsub = useStory.subscribe(sync);

    return () => {
      unsub();
      window.removeEventListener("wheel", onWheel);
      window.removeEventListener("touchstart", onTouchStart);
      window.removeEventListener("touchmove", onTouchMove);
      window.removeEventListener("keydown", onKey);
    };
  }, []);

  return null;
}

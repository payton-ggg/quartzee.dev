"use client";

import Lenis from "lenis";
import { useEffect } from "react";
import { snapTarget } from "@/lib/path";
import { useStory } from "@/lib/store";

/**
 * Drives the story from the scroll position and mirrors the story state onto
 * <html> so the server-rendered HUD can react with plain CSS:
 *
 * - data-theme="light|dark"   sunlit temple → dark tunnel and night city
 * - data-intro / data-bridge / data-overview   which overlay is shown
 * - --progress                0..1, for the progress bar
 * - .is-active on [data-chapter="n"]           the current chapter
 * - .is-on on [data-world-title="n"]           the world title frame
 * - .is-on on [data-caption="n"]               the temple tour caption
 * - data-ready                once the preloader lets go, starts the text reveals
 *
 * Also eases the scroll into a camera stop when it comes to rest just short
 * of one (or just past it), so the frame settles where it should.
 *
 * Renders nothing.
 */
export function StoryDriver() {
  useEffect(() => {
    const root = document.documentElement;
    const lenis = new Lenis({ autoRaf: true, lerp: 0.075, wheelMultiplier: 0.9 });
    // No scrolling past the preloader: the story starts once the scene is in.
    if (!useStory.getState().enteredAt) lenis.stop();
    useStory.setState({ lenis });
    if (process.env.NODE_ENV === "development") {
      Object.assign(window, { __story: useStory });
    }
    let idle = 0;
    const settle = () => {
      if (lenis.isScrolling) return;
      const to = snapTarget(lenis.progress || 0);
      if (to >= 0) lenis.scrollTo(to * lenis.limit, { duration: 1.2 });
    };
    const update = () => {
      useStory.setState({ progress: lenis.progress || 0 });
      clearTimeout(idle);
      idle = window.setTimeout(settle, 260);
    };
    lenis.on("scroll", update);

    const sync = (st: ReturnType<typeof useStory.getState>, prev?: ReturnType<typeof useStory.getState>) => {
      if (st.enteredAt && !prev?.enteredAt) {
        lenis.start();
        root.toggleAttribute("data-ready", true);
      }
      if (st.progress !== prev?.progress) root.style.setProperty("--progress", st.progress.toFixed(4));
      if (st.dark !== prev?.dark) root.dataset.theme = st.dark ? "dark" : "light";
      if (st.intro !== prev?.intro) root.toggleAttribute("data-intro", st.intro);
      if (st.bridge !== prev?.bridge) root.toggleAttribute("data-bridge", st.bridge);
      if (st.overview !== prev?.overview) root.toggleAttribute("data-overview", st.overview);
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
    update();

    return () => {
      unsub();
      clearTimeout(idle);
      lenis.destroy();
      useStory.setState({ lenis: null });
    };
  }, []);

  return null;
}

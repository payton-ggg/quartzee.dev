"use client";

import Lenis from "lenis";
import { useEffect } from "react";
import { useStory } from "@/lib/store";

/**
 * Drives the story from the scroll position and mirrors the story state onto
 * <html> so the server-rendered HUD can react with plain CSS:
 *
 * - data-theme="light|dark"   white temple → black cosmos
 * - data-intro / data-bridge / data-overview   which overlay is shown
 * - --progress                0..1, for the progress bar
 * - .is-active on [data-chapter="n"]           the current chapter
 * - .is-on on [data-world-title="n"]           the world title frame
 * - .is-on on [data-caption="n"]               the temple tour caption
 * - data-ready                once the client runs, starts the text reveals
 *
 * Renders nothing.
 */
export function StoryDriver() {
  useEffect(() => {
    const root = document.documentElement;
    const lenis = new Lenis({ autoRaf: true, lerp: 0.075, wheelMultiplier: 0.9 });
    useStory.setState({ lenis });
    if (process.env.NODE_ENV === "development") {
      Object.assign(window, { __story: useStory });
    }
    const update = () => useStory.setState({ progress: lenis.progress || 0 });
    lenis.on("scroll", update);

    const sync = (st: ReturnType<typeof useStory.getState>, prev?: ReturnType<typeof useStory.getState>) => {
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
    requestAnimationFrame(() => root.toggleAttribute("data-ready", true));
    const unsub = useStory.subscribe(sync);
    update();

    return () => {
      unsub();
      lenis.destroy();
      useStory.setState({ lenis: null });
    };
  }, []);

  return null;
}

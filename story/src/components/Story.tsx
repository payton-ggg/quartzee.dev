"use client";

import dynamic from "next/dynamic";
import Lenis from "lenis";
import { useEffect } from "react";
import { TOTAL_WEIGHT } from "@/lib/path";
import { useStory } from "@/lib/store";
import { Hud } from "./ui/Hud";

const Experience = dynamic(() => import("./scene/Experience"), {
  ssr: false,
  loading: () => <div className="boot">initialising cosmos…</div>,
});

/** Scroll length per path segment, in viewport heights. */
const VH_PER_UNIT = 75;

export function Story() {
  useEffect(() => {
    const lenis = new Lenis({ autoRaf: true, lerp: 0.075, wheelMultiplier: 0.9 });
    useStory.setState({ lenis });
    if (process.env.NODE_ENV === "development") {
      Object.assign(window, { __story: useStory });
    }
    const update = () => useStory.setState({ progress: lenis.progress || 0 });
    lenis.on("scroll", update);
    update();
    // The UI follows the story from white marble to black space.
    const unsub = useStory.subscribe((st, prev) => {
      if (st.dark !== prev.dark) document.documentElement.dataset.theme = st.dark ? "dark" : "light";
    });
    return () => {
      unsub();
      lenis.destroy();
      useStory.setState({ lenis: null });
    };
  }, []);

  return (
    <main>
      <Experience />
      <Hud />
      <div aria-hidden style={{ height: `${TOTAL_WEIGHT * VH_PER_UNIT + 100}vh` }} />
    </main>
  );
}

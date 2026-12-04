import { create } from "zustand";
import type Lenis from "lenis";
import { planetStationS, progressFromS, LAST_S } from "./path";

interface StoryState {
  /** Raw scroll progress, 0..1 (written by the scroll driver) */
  progress: number;
  /** Damped camera position on the path, in keyframes (written by the camera rig) */
  s: number;
  /** Sphere whose chapter is on screen, -1 for none */
  active: number;
  overview: boolean;
  intro: boolean;
  sound: boolean;
  lenis: Lenis | null;
}

export const useStory = create<StoryState>(() => ({
  progress: 0,
  s: 0,
  active: -1,
  overview: false,
  intro: true,
  sound: false,
  lenis: null,
}));

function scrollToProgress(p: number, duration = 2.6) {
  const { lenis } = useStory.getState();
  if (lenis) lenis.scrollTo(p * lenis.limit, { duration });
  else window.scrollTo({ top: p * (document.documentElement.scrollHeight - innerHeight) });
}

export function flyToSphere(i: number) {
  scrollToProgress(progressFromS(planetStationS(i)));
}

export function flyToOverview() {
  scrollToProgress(progressFromS(LAST_S));
}

export function flyToStart() {
  scrollToProgress(0);
}

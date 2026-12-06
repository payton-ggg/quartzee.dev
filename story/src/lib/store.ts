import { create } from "zustand";
import type Lenis from "lenis";
import { LAST_S, chapterStationS, progressFromS } from "./path";

interface StoryState {
  /** Raw scroll progress, 0..1 (written by the scroll driver) */
  progress: number;
  /** Damped camera position on the path, in keyframes (written by the camera rig) */
  s: number;
  /** Global index of the chapter on screen, -1 for none */
  active: number;
  intro: boolean;
  bridge: boolean;
  /** Past the ascent: UI switches to the dark theme */
  dark: boolean;
  overview: boolean;
  /** Temple tour caption on screen, -1 for none */
  caption: number;
  /** World whose title frame is shown, -1 for none */
  worldTitle: number;
  sound: boolean;
  lenis: Lenis | null;
  /** Share of the 3D assets loaded, 0..1 (written by the scene) */
  loadProgress: number;
  /** Everything is loaded and the first frames are drawn */
  loaded: boolean;
  /** performance.now() when the preloader let go, for the entrance; 0 before */
  enteredAt: number;
}

export const useStory = create<StoryState>(() => ({
  progress: 0,
  s: 0,
  active: -1,
  intro: true,
  bridge: false,
  dark: false,
  overview: false,
  worldTitle: -1,
  caption: -1,
  sound: false,
  lenis: null,
  loadProgress: 0,
  loaded: false,
  enteredAt: 0,
}));

function scrollToProgress(p: number, duration = 2.8) {
  const { lenis } = useStory.getState();
  if (lenis) lenis.scrollTo(p * lenis.limit, { duration });
  else window.scrollTo({ top: p * (document.documentElement.scrollHeight - innerHeight) });
}

export function flyToChapter(g: number) {
  scrollToProgress(progressFromS(chapterStationS(g)));
}

export function flyToOverview() {
  scrollToProgress(progressFromS(LAST_S));
}

export function flyToStart() {
  scrollToProgress(0);
}

import { create } from "zustand";

interface StoryState {
  /** Story progress, 0..1 (written by the step driver, lib/steps) */
  progress: number;
  /** Damped camera position on the path, in keyframes (written by the camera rig) */
  s: number;
  /** Global index of the chapter on screen, -1 for none */
  active: number;
  intro: boolean;
  bridge: boolean;
  /** Past the ascent: UI switches to the dark theme */
  dark: boolean;
  outro: boolean;
  /** Temple tour caption on screen, -1 for none */
  caption: number;
  /** World whose title frame is shown, -1 for none */
  worldTitle: number;
  sound: boolean;
  /** Index into STEPS of the step flown to */
  step: number;
  /** The camera is on its way between steps */
  flying: boolean;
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
  outro: false,
  worldTitle: -1,
  caption: -1,
  sound: false,
  step: 0,
  flying: false,
  loadProgress: 0,
  loaded: false,
  enteredAt: 0,
}));

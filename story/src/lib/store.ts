import { create } from "zustand";

interface StoryState {
  progress: number;
  s: number;
  active: number;
  intro: boolean;
  bridge: boolean;
  dark: boolean;
  outro: boolean;
  caption: number;
  worldTitle: number;
  sound: boolean;
  step: number;
  flying: boolean;
  loadProgress: number;
  loaded: boolean;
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

import { WORLDS } from "./journey";

export const SITE = {
  url: "https://story.platon.best",
  name: "Platon — Story",
  title: "Platon — from the temple to the stars",
  description:
    "The life of Platon as an interactive 3D journey: from a white marble temple up into the cosmos, where every planet is a part of life — sport, school, code and business.",
  author: "Platon",
  mainSite: "https://platon.best",
  keywords: [
    "Platon",
    "portfolio",
    "personal story",
    "frontend engineer",
    "full stack engineer",
    "3D website",
    "three.js",
    "WebGL",
    "interactive storytelling",
    "Plato",
    ...WORLDS.map((w) => w.name),
  ],
};

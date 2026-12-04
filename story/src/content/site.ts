import { SPHERES } from "./journey";

export const SITE = {
  url: "https://story.platon.best",
  name: "Platon — Story",
  title: "Platon — a journey through the seven spheres",
  description:
    "The life of Platon told as an interactive 3D cosmos: fly through seven spheres, each one a chapter of life, with projects orbiting as moons.",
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
    ...SPHERES.map((s) => s.deity),
  ],
};

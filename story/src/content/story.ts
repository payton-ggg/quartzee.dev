/**
 * EVERYTHING ABOUT YOU LIVES HERE.
 *
 * Names, links, texts on screen, SEO and the chapters of the story are all
 * in this one file; the rest of the app only reads it.
 *
 * Chapter texts are still PLACEHOLDERS. Put photos in /public/photos and set
 * `photo` on a chapter (portrait, 4:5).
 */
import type { StoryContent } from "./types";

export const STORY: StoryContent = {
  person: {
    name: "Platon",
    displayName: "PLATON",
    mainSite: "https://platon.best",
  },

  site: {
    url: "https://story.platon.best",
    name: "Platon — Story",
    title: "Platon — from the temple to the stars",
    description:
      "The life of Platon as an interactive 3D journey: from a white marble temple up into the cosmos, where every planet is a part of life — sport, school, code and business.",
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
    ],
  },

  /** Photos on the walls of the tunnel, bottom to top. Add `src` to each. */
  tunnel: [
    { alt: "Placeholder memory 1" },
    { alt: "Placeholder memory 2" },
    { alt: "Placeholder memory 3" },
    { alt: "Placeholder memory 4" },
    { alt: "Placeholder memory 5" },
    { alt: "Placeholder memory 6" },
    { alt: "Placeholder memory 7" },
    { alt: "Placeholder memory 8" },
    { alt: "Placeholder memory 9" },
    { alt: "Placeholder memory 10" },
    { alt: "Placeholder memory 11" },
    { alt: "Placeholder memory 12" },
  ],

  copy: {
    intro: {
      kicker: "A life, told from the temple to the stars",
      subtitle: "named after the philosopher",
      hint: "Scroll",
    },
    bridge: {
      text: "…and having made it he divided the whole mixture into souls equal in number to the stars, and assigned each soul to a star.",
      cite: "Plato · Timaeus 41d",
    },
    tour: [
      {
        at: "socrates",
        kicker: "The teacher",
        title: "Socrates",
        quote: "The unexamined life is not worth living.",
        cite: "Plato · Apology 38a",
        side: "right",
      },
      {
        at: "academy",
        kicker: "The Academy",
        title: "Let no one ignorant of geometry enter",
        quote: "",
        cite: "Over the door of Plato's Academy, by tradition",
        side: "left",
      },
      {
        at: "aristotle",
        kicker: "The student",
        title: "Aristotle",
        quote: "All men by nature desire to know.",
        cite: "Aristotle · Metaphysics I, 980a",
        side: "left",
      },
    ],
    outro: {
      kicker: "Every soul has its star",
      title: "The map of a life",
      subtitle: "choose a chapter to return to it",
      cta: "Return to Earth — platon.best",
    },
    ogTagline: "From the temple to the stars",
  },

  /**
   * Planet = theme of life, chapter = a stop on it.
   * `lat` / `lon` place the photo on the planet (lon 0 faces the sun, keep
   * within about ±60°). Position / radius / surface shape the planet itself.
   */
  worlds: [
    {
      id: "sport",
      numeral: "I",
      name: "Sport",
      tagline: "discipline, body, will",
      position: [70, 190, -130],
      radius: 26,
      surface: { map: "/planets/moon.webp", seed: 1.7, craters: 0.85, bands: 0, albedo: 0.62 },
      chapters: [
        {
          id: "sport-1",
          title: "First training",
          years: "20XX",
          body: "Placeholder. How sport entered life: the first coach, the first early mornings.",
          lat: 18,
          lon: -35,
        },
        {
          id: "sport-2",
          title: "Competition",
          years: "20XX — 20XX",
          body: "Placeholder. Tournaments, medals, losses, and what they taught.",
          lat: -28,
          lon: 35,
        },
      ],
    },
    {
      id: "school",
      numeral: "II",
      name: "School",
      tagline: "the academy",
      position: [-120, 270, -70],
      radius: 21,
      surface: { map: "/planets/mercury.webp", seed: 4.2, craters: 0.35, bands: 0.15, albedo: 0.78 },
      chapters: [
        {
          id: "school-1",
          title: "Olympiads",
          years: "20XX",
          body: "Placeholder. School achievements, olympiads and the teachers who believed.",
          lat: 25,
          lon: -25,
        },
        {
          id: "school-2",
          title: "Graduation",
          years: "20XX",
          body: "Placeholder. Results, awards and the end of one academy.",
          lat: -12,
          lon: 40,
        },
      ],
    },
    {
      id: "code",
      numeral: "III",
      name: "Code",
      tagline: "learning to speak to machines",
      position: [-30, 380, 130],
      radius: 34,
      surface: { map: "/planets/saturn.webp", seed: 7.9, craters: 0.05, bands: 1, albedo: 0.7 },
      ring: true,
      chapters: [
        {
          id: "code-1",
          title: "Hello, world",
          years: "20XX",
          body: "Placeholder. The first lines of code and the first thing that worked.",
          lat: 38,
          lon: -40,
        },
        {
          id: "code-2",
          title: "Engineer",
          years: "2025 — now",
          body: "Placeholder. Frontend and full-stack engineering, shipping real products.",
          lat: 58,
          lon: 15,
        },
      ],
    },
    {
      id: "business",
      numeral: "IV",
      name: "Business",
      tagline: "trade and risk",
      position: [130, 470, 40],
      radius: 22,
      surface: { map: "/planets/mars.webp", seed: 12.3, craters: 0.6, bands: 0, albedo: 0.5 },
      chapters: [
        {
          id: "business-1",
          title: "First trade",
          years: "20XX",
          body: "Placeholder. Starting a product-reselling business: suppliers, margins, first profit.",
          lat: -18,
          lon: 10,
        },
      ],
    },
  ],
};

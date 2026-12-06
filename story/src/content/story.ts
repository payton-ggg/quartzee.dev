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
    title: "Platon — a night in the museum",
    description:
      "The life of Platon as an interactive 3D journey through a museum at night: from the rotunda of the philosophers, up a colonnade, through four firelit halls — sport, school, code and business — and out into the dawn.",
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
      kicker: "A life, told in a museum at night",
      subtitle: "named after the philosopher",
      hint: "Scroll",
    },
    bridge: {
      text: "The beginning is the most important part of the work.",
      cite: "Plato · Republic II, 377a",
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
      kicker: "Out of the cave",
      title: "Into the light",
      subtitle: "the story goes on today",
      cta: "Back to today — platon.best",
    },
    ogTagline: "A night in the museum",
  },

  /**
   * A part of life = a hall of the museum, chapter = a photo in one of its
   * niches. The halls come in this order: the Gallery (two niches), the
   * Library (two), the Hall of Windows (two), the Treasury (one).
   */
  worlds: [
    {
      id: "sport",
      numeral: "I",
      name: "Sport",
      tagline: "discipline, body, will",
      hall: "sport",
      hallName: "The Gallery",
      chapters: [
        {
          id: "sport-1",
          title: "First training",
          years: "20XX",
          body: "Placeholder. How sport entered life: the first coach, the first early mornings.",
        },
        {
          id: "sport-2",
          title: "Competition",
          years: "20XX — 20XX",
          body: "Placeholder. Tournaments, medals, losses, and what they taught.",
        },
      ],
    },
    {
      id: "school",
      numeral: "II",
      name: "School",
      tagline: "the academy",
      hall: "school",
      hallName: "The Library",
      chapters: [
        {
          id: "school-1",
          title: "Olympiads",
          years: "20XX",
          body: "Placeholder. School achievements, olympiads and the teachers who believed.",
        },
        {
          id: "school-2",
          title: "Graduation",
          years: "20XX",
          body: "Placeholder. Results, awards and the end of one academy.",
        },
      ],
    },
    {
      id: "code",
      numeral: "III",
      name: "Code",
      tagline: "learning to speak to machines",
      hall: "code",
      hallName: "The Hall of Windows",
      chapters: [
        {
          id: "code-1",
          title: "Hello, world",
          years: "20XX",
          body: "Placeholder. The first lines of code and the first thing that worked.",
        },
        {
          id: "code-2",
          title: "Engineer",
          years: "2025 — now",
          body: "Placeholder. Frontend and full-stack engineering, shipping real products.",
        },
      ],
    },
    {
      id: "business",
      numeral: "IV",
      name: "Business",
      tagline: "trade and risk",
      hall: "business",
      hallName: "The Treasury",
      chapters: [
        {
          id: "business-1",
          title: "First trade",
          years: "20XX",
          body: "Placeholder. Starting a product-reselling business: suppliers, margins, first profit.",
        },
      ],
    },
  ],
};

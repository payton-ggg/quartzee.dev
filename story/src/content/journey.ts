/**
 * Story content. The journey starts in a white marble temple and rises into
 * the cosmos, where every planet is a theme of life and every stop on it is
 * a chapter.
 *
 * All chapter texts below are PLACEHOLDERS: replace them with real content
 * and put photos in /public/photos (then set `photo` on the chapter).
 */

export interface Chapter {
  id: string;
  title: string;
  years: string;
  body: string;
  /** Path under /public, e.g. "/photos/sport-1.jpg". Placeholder art if empty. */
  photo?: string;
  /**
   * Where the photo floats on the planet: latitude / longitude in degrees.
   * Longitude 0 faces the sun, so keep it within about ±60° to stay in
   * daylight. The camera finds its own way to it.
   */
  lat: number;
  lon: number;
}

export interface World {
  id: string;
  numeral: string;
  name: string;
  tagline: string;
  /** World-space centre of the planet */
  position: [number, number, number];
  radius: number;
  /** Look of the monochrome surface */
  surface: {
    seed: number;
    /** 0 = smooth, 1 = heavily cratered */
    craters: number;
    /** Gas-giant style latitude bands, 0..1 */
    bands: number;
    /** Overall brightness of the rock, 0..1 */
    albedo: number;
  };
  ring?: boolean;
  chapters: Chapter[];
}

export const BRIDGE_QUOTE = {
  text: "…and having made it he divided the whole mixture into souls equal in number to the stars, and assigned each soul to a star.",
  cite: "Plato · Timaeus 41d",
};

export const WORLDS: World[] = [
  {
    id: "sport",
    numeral: "I",
    name: "Sport",
    tagline: "discipline, body, will",
    position: [70, 190, -130],
    radius: 26,
    surface: { seed: 1.7, craters: 0.85, bands: 0, albedo: 0.62 },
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
    surface: { seed: 4.2, craters: 0.35, bands: 0.15, albedo: 0.78 },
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
    surface: { seed: 7.9, craters: 0.05, bands: 1, albedo: 0.7 },
    ring: true,
    chapters: [
      {
        id: "code-1",
        title: "Hello, world",
        years: "20XX",
        body: "Placeholder. The first lines of code and the first thing that worked.",
        lat: 12,
        lon: -40,
      },
      {
        id: "code-2",
        title: "Engineer",
        years: "2025 — now",
        body: "Placeholder. Frontend and full-stack engineering, shipping real products.",
        lat: 48,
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
    surface: { seed: 12.3, craters: 0.6, bands: 0, albedo: 0.5 },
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
];

/** All chapters in reading order, with their world. */
export const CHAPTERS = WORLDS.flatMap((world, w) =>
  world.chapters.map((chapter, c) => ({ chapter, world, w, c })),
);

export const MAIN_SITE_URL = "https://platon.best";

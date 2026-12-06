/** Shapes of the story content. The content itself lives in ./story.ts. */

export interface Chapter {
  id: string;
  title: string;
  years: string;
  body: string;
  /** Path under /public, e.g. "/photos/sport-1.jpg". Placeholder art if empty. */
  photo?: string;
}

/** The places of the ancient city, in the order the camera visits them. */
export type PlaceId = "agora" | "stoa" | "theatre" | "acropolis";

/** A part of life, told at one place of the city; its chapters stand there. */
export interface World {
  id: string;
  numeral: string;
  name: string;
  tagline: string;
  /** Where in the city it is told (each place once) */
  place: PlaceId;
  /** Name of the place, shown under the title */
  placeName: string;
  chapters: Chapter[];
}

/** A photo on the walls of the tunnel Plato flies through. */
export interface TunnelPhoto {
  /** Path under /public, e.g. "/photos/tunnel-1.jpg" (portrait, 4:5). Placeholder art if empty. */
  src?: string;
  /** What is in it, for the text version of the page */
  alt: string;
}

export interface StoryContent {
  /** Who the site is about, and where it lives */
  person: {
    name: string;
    /** Big title in the intro (usually the name in capitals) */
    displayName: string;
    /** The main site the story leads back to */
    mainSite: string;
  };
  site: {
    url: string;
    /** Name used in metadata and the tab title template */
    name: string;
    title: string;
    description: string;
    keywords: string[];
  };
  /** Photos that flash past on the walls of the tunnel (any number, 12 or so works well) */
  tunnel: TunnelPhoto[];
  /** Words shown over the scene, act by act */
  copy: {
    intro: { kicker: string; subtitle: string; hint: string };
    bridge: { text: string; cite: string };
    /**
     * Captions for the tour of the temple, in camera order. `at` is the
     * sculpture the camera stops at; `side` is where the text sits on screen.
     */
    tour: {
      at: "socrates" | "academy" | "aristotle";
      kicker: string;
      title: string;
      quote: string;
      cite: string;
      side: "left" | "right";
    }[];
    outro: { kicker: string; title: string; subtitle: string; cta: string };
    /** Gold kicker on the social preview image */
    ogTagline: string;
  };
  worlds: World[];
}

/** Shapes of the story content. The content itself lives in ./story.ts. */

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
    /** Surface map in public/planets (an equirectangular photo map, grey) */
    map: string;
    seed: number;
    /** Fine procedural relief added for close-ups: 0 = smooth, 1 = rough */
    craters: number;
    /** Gas-giant style latitude bands, 0..1 */
    bands: number;
    /** Overall brightness of the rock, 0..1 */
    albedo: number;
  };
  ring?: boolean;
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

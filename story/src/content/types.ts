
export interface Chapter {
  id: string;
  title: string;
  years: string;
  body: string;
  /** Path under /public, e.g. "/photos/sport-1.jpg". Placeholder art if empty. */
  photo?: string;
  /** Optional muted loop played over the photo (the photo is its poster). */
  video?: string;
}

export type HallId = "sport" | "school" | "code" | "business";

export interface World {
  id: string;
  numeral: string;
  name: string;
  tagline: string;
  hall: HallId;
  hallName: string;
  chapters: Chapter[];
}

export interface TunnelPhoto {
  /** Path under /public, e.g. "/photos/tunnel-1.jpg" (portrait, 4:5). Placeholder art if empty. */
  src?: string;
  alt: string;
}

export interface StoryContent {
  person: {
    name: string;
    fullName: string;
    nativeName: string;
    aliases: string[];
    displayName: string;
    mainSite: string;
    personId: string;
    email: string;
    locations: string[];
    sameAs: string[];
  };
  site: {
    url: string;
    name: string;
    title: string;
    description: string;
    keywords: string[];
  };
  tunnel: TunnelPhoto[];
  copy: {
    intro: { kicker: string; subtitle: string; hint: string };
    bridge: { text: string; cite: string };
    tour: {
      at: "socrates" | "academy" | "aristotle";
      kicker: string;
      title: string;
      quote: string;
      cite: string;
      side: "left" | "right";
    }[];
    outro: { kicker: string; title: string; subtitle: string; cta: string };
    ogTagline: string;
  };
  worlds: World[];
}

import { STORY } from "./story";

export type { Chapter, PlaceId, TunnelPhoto, World } from "./types";
export { STORY };

export const PERSON = STORY.person;
export const COPY = STORY.copy;
export const WORLDS = STORY.worlds;
export const TUNNEL_PHOTOS = STORY.tunnel;

export const CHAPTERS = WORLDS.flatMap((world, w) =>
  world.chapters.map((chapter, c) => ({ chapter, world, w, c })),
);

export const SITE = {
  ...STORY.site,
  author: PERSON.name,
  mainSite: PERSON.mainSite,
  keywords: [...STORY.site.keywords, ...WORLDS.map((w) => w.name)],
};

/** "https://platon.best" → "platon.best" */
export const hostOf = (url: string) => new URL(url).host;

import { Vector3 } from "three";
import DATA from "./halls.json";
import { TUNNEL } from "./temple";

/**
 * The enfilade above the colonnade, built and baked in Blender like the
 * rotunda (blender/build_halls.py); the numbers come from that bake.
 */
export const ENFILADE = DATA;

export type HallId = "sport" | "school" | "code" | "business";
export const HALL_IDS: HallId[] = ["sport", "school", "code", "business"];

/** The halls' floor, just over the top of the colonnade. */
export const BASE = TUNNEL.top + 0.4;

/** Eye height of a visitor walking the halls. */
export const EYE = 1.75;

const at = (p: number[], up = 0) => new Vector3(p[0], p[1] + BASE + up, p[2]);

export const HALLS = Object.fromEntries(
  HALL_IDS.map((id) => {
    const h = DATA.halls[id];
    return [id, { ...h, z0: h.z0, z1: h.z1, centreZ: (h.z0 + h.z1) / 2 }];
  }),
) as Record<HallId, { z0: number; z1: number; w: number; h: number; centreZ: number }>;

/** A chapter's niche: the photo stands against its back wall, facing the room. */
export interface Niche {
  kind: "niche";
  hall: HallId;
  /** Centre of the photo on the niche's back wall */
  back: Vector3;
  /** Centre of the niche's opening, in the face of the wall */
  face: Vector3;
  /** Out of the niche, into the room */
  normal: Vector3;
  w: number;
  h: number;
}

/** A chapter's book, open on a lectern: the photo on the left page, the text on the right. */
export interface Book {
  kind: "book";
  hall: HallId;
  /** On the pages, at the spine */
  centre: Vector3;
  /** Across the pages, up the slope, and out of them */
  right: Vector3;
  up: Vector3;
  normal: Vector3;
  /** From the lectern towards the reader, level */
  reader: Vector3;
  /** One page */
  w: number;
  h: number;
}

export type Station = Niche | Book;

const vec = (v: number[]) => new Vector3(v[0], v[1], v[2]);

type RawStation = { hall: string; kind?: string; [k: string]: unknown };
export const STATIONS: Station[] = (DATA.chapters as RawStation[]).map((c) => {
  const v = (k: string) => vec(c[k] as number[]);
  return c.kind === "book"
    ? { kind: "book", hall: c.hall as HallId, centre: at(c.centre as number[]), right: v("right"), up: v("up"),
        normal: v("normal"), reader: v("reader"), w: c.w as number, h: c.h as number }
    : { kind: "niche", hall: c.hall as HallId, back: at(c.back as number[]), face: at(c.face as number[]),
        normal: v("normal"), w: c.w as number, h: c.h as number };
});

export function stationsOf(hall: HallId) {
  return STATIONS.filter((n) => n.hall === hall);
}

/** The fires, in the halls' own space (the scene draws the halls at BASE). */
export const HALL_FIRES = DATA.fires.map((f) => new Vector3(f.pos[0], f.pos[1], f.pos[2]));
export const HALL_FIRE_COLOURS = DATA.fires.map((f) => f.color);
export const CANDLES = DATA.candles.map((p) => new Vector3(p[0], p[1], p[2]));

export const BUSINESS = { centre: at(DATA.business.centre), r: DATA.business.r, h: DATA.business.h };
export const EXIT = at(DATA.exit);
export const DOORS = {
  w: DATA.door.w,
  h: DATA.door.h,
  leaves: DATA.door.leaves.map((p) => at(p)),
};

export const WELL = { radius: DATA.well, centre: new Vector3(0, BASE, 0) };

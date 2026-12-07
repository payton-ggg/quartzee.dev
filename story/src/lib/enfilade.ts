import { Vector3 } from "three";
import DATA from "./halls.json";
import { TUNNEL } from "./temple";

export const ENFILADE = DATA;

export type HallId = "sport" | "school" | "code" | "business";
export const HALL_IDS: HallId[] = ["sport", "school", "code", "business"];

export const BASE = TUNNEL.top + 0.4;

export const EYE = 1.75;

const at = (p: number[], up = 0) => new Vector3(p[0], p[1] + BASE + up, p[2]);

export const HALLS = Object.fromEntries(
  HALL_IDS.map((id) => {
    const h = DATA.halls[id];
    return [id, { ...h, z0: h.z0, z1: h.z1, centreZ: (h.z0 + h.z1) / 2 }];
  }),
) as Record<HallId, { z0: number; z1: number; w: number; h: number; centreZ: number }>;

export interface Niche {
  kind: "niche";
  hall: HallId;
  back: Vector3;
  face: Vector3;
  normal: Vector3;
  w: number;
  h: number;
}

export interface Book {
  kind: "book";
  hall: HallId;
  centre: Vector3;
  right: Vector3;
  up: Vector3;
  normal: Vector3;
  reader: Vector3;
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

// the side of a niche (along the viewer's right, looking in) that its fire is not on: the text goes there
export function clearSide(n: Niche): 1 | -1 {
  const right = new Vector3().crossVectors(n.normal.clone().negate(), new Vector3(0, 1, 0)).normalize();
  const clearance = (side: number) => {
    const p = n.face.clone().addScaledVector(right, side * 1.2).addScaledVector(n.normal, 1.7);
    return Math.min(...HALL_FIRES.map((f) => Math.hypot(f.x - p.x, f.z - p.z)));
  };
  return clearance(1) >= clearance(-1) ? 1 : -1;
}

import { Vector3 } from "three";
import DATA from "./halls.json";
import { TUNNEL } from "./temple";

/**
 * The enfilade above the colonnade, built and baked in Blender like the
 * rotunda (blender/build_halls.py); the numbers come from that bake. The
 * colonnade rises into a well in the floor of the first hall; from there the
 * halls run one after another towards -z, through arches, to the doors out
 * into the dawn. Everything here is in world space.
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

export const NICHES: Niche[] = DATA.chapters.map((c) => ({
  hall: c.hall as HallId,
  back: at(c.back),
  face: at(c.face),
  normal: new Vector3(c.normal[0], c.normal[1], c.normal[2]),
  w: c.w,
  h: c.h,
}));

export function nichesOf(hall: HallId) {
  return NICHES.filter((n) => n.hall === hall);
}

/** The fires, in the halls' own space (the scene draws the halls at BASE). */
export const HALL_FIRES = DATA.fires.map((f) => new Vector3(f.pos[0], f.pos[1], f.pos[2]));
export const HALL_FIRE_COLOURS = DATA.fires.map((f) => f.color);

/** The round hall at the end, and the doors out of it. */
export const BUSINESS = { centre: at(DATA.business.centre), r: DATA.business.r, h: DATA.business.h };
export const EXIT = at(DATA.exit);
export const DOORS = {
  w: DATA.door.w,
  h: DATA.door.h,
  leaves: DATA.door.leaves.map((p) => at(p)),
};

/** Where the colonnade opens into the first hall. */
export const WELL = { radius: DATA.well, centre: new Vector3(0, BASE, 0) };

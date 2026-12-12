import { Vector3 } from "three";
import { WORLDS } from "@/content";
import {
  BASE,
  CANDLES,
  HALLS,
  HALL_FIRES,
  type Station,
  clearSide,
  stationsOf,
} from "./enfilade";
import { KEYFRAMES, UP } from "./path";

// The stops in the halls: where the golden dust gathers, and the picture it rings with light.
export type Gesture = "welcome" | "point";

export interface Stop {
  s: number;
  feet: Vector3;
  /** What he faces: the camera's spot at the stop. */
  face: Vector3;
  gesture: Gesture;
  target: Vector3;
  /** Half the width and height of the picture at the target, for the ring of light round it. */
  /** ... and how far in front of it the ring hangs, clear of the niche round it. */
  ring: [number, number, number];
}

const rightOf = (into: Vector3) =>
  new Vector3().crossVectors(into, UP).normalize();
const FIRES = HALL_FIRES.map((f) => f.clone().setY(f.y + BASE));
const LIGHTS = CANDLES.map((c) => c.clone().setY(BASE));

// the picture of a station, and the things already standing in front of it
function exhibit(n: Station, hall: string, cam: Vector3) {
  if (n.kind === "book") {
    const lectern = n.centre.clone().setY(BASE);
    return {
      target: n.centre.clone().addScaledVector(n.right, -0.35),
      keep: [lectern, ...LIGHTS],
      wall: null,
      ring: [0.36, 0.3, 0.05] as [number, number, number],
    };
  }
  const right = rightOf(n.normal.clone().negate());
  if (hall === "sport") {
    const banner = n.back
      .clone()
      .addScaledVector(n.normal, 0.18)
      .setY(BASE + 2.35);
    const stele = n.face
      .clone()
      .addScaledVector(right, clearSide(n) * 1.2)
      .addScaledVector(n.normal, 1.7);
    return { target: banner, keep: [stele], wall: n, ring: [0.78, 0.9, 0.2] as [number, number, number] };
  }
  if (hall === "code") {
    const text = n.face
      .clone()
      .addScaledVector(right, n.w / 2 + 0.3 + 0.75)
      .addScaledVector(n.normal, 0.26);
    return { target: n.back.clone(), keep: [text], wall: n, ring: [1.0, 1.25, 0.8] as [number, number, number] };
  }
  const look = cam.clone().sub(n.face).setY(0).normalize();
  const r = rightOf(look.clone().negate());
  const easel = n.face
    .clone()
    .addScaledVector(n.normal, 1.3)
    .addScaledVector(r, 0.55);
  const plate = easel
    .clone()
    .addScaledVector(r, -1.6)
    .addScaledVector(look, 0.2);
  return {
    target: easel.clone().setY(BASE + 1.6),
    keep: [easel, plate],
    wall: n,
    ring: [0.6, 0.72, 0.12] as [number, number, number],
  };
}

// a spot beside the picture, in the camera's view, clear of fires and furniture and not in the line of sight
function standBeside(
  target: Vector3,
  cam: Vector3,
  look: Vector3,
  keep: Vector3[],
  wall: Station | null,
) {
  const flat = (v: Vector3) => v.clone().setY(0);
  const t = flat(target);
  const c = flat(cam);
  const dir = flat(look).sub(c).normalize();
  const side = rightOf(dir);
  let best = t.clone();
  let bestScore = Infinity;
  // in a tight room the rules give a little, rather than leave him standing on the picture
  for (const r of [1, 0.8, 0.6]) {
    for (let u = -2.6; u <= 2.6; u += 0.1) {
      for (let v = -0.4; v <= 3.0; v += 0.1) {
        const p = t.clone().addScaledVector(side, u).addScaledVector(dir, -v);
        const toP = p.clone().sub(c);
        const dist = toP.length();
        if (dist < 2.4 * r) continue;
        const ang = Math.acos(Math.min(1, toP.normalize().dot(dir)));
        if (ang > 0.42 / r) continue;
        const fire = Math.min(
          ...FIRES.map((f) => Math.hypot(f.x - p.x, f.z - p.z)),
        );
        const stuff = Math.min(
          ...keep.map((k) => Math.hypot(k.x - p.x, k.z - p.z)),
          9,
        );
        if (fire < 0.95 * r || stuff < 0.8 * r) continue;
        if (
          wall &&
          wall.kind === "niche" &&
          p.clone().sub(flat(wall.face)).dot(wall.normal) < 0.5
        )
          continue;
        // keep out of the line from the camera to the picture and to its text
        const blocks = (to: Vector3, r: number) => {
          const seg = flat(to).sub(c);
          const k = Math.min(
            1,
            Math.max(0, p.clone().sub(c).dot(seg) / seg.lengthSq()),
          );
          return p.distanceTo(c.clone().addScaledVector(seg, k)) < r;
        };
        if (blocks(t, 0.65 * r) || keep.some((x) => blocks(x, 0.75 * r)))
          continue;
        const score =
          Math.abs(p.distanceTo(t) - 1.4) + ang * 1.2 + Math.max(0, 1.2 - fire);
        if (score < bestScore) {
          bestScore = score;
          best = p;
        }
      }
    }
    if (bestScore < Infinity) break;
  }
  return best.setY(BASE);
}

function buildStops(): Stop[] {
  const stops: Stop[] = [];
  KEYFRAMES.forEach((k, s) => {
    if (k.kind === "approach") {
      const dir = k.look.clone().sub(k.pos).setY(0).normalize();
      // off to the right of the hall's title, as far as the room and its fires allow
      const hall = k.world !== undefined ? WORLDS[k.world].hall : "sport";
      const at = (off: number) =>
        k.pos.clone().addScaledVector(dir, 6).addScaledVector(rightOf(dir), off).setY(BASE);
      let off = Math.min(2.6, HALLS[hall].w / 2 - 1.1);
      while (off > 0.9 && Math.min(...FIRES.map((f) => Math.hypot(f.x - at(off).x, f.z - at(off).z))) < 1.0)
        off -= 0.1;
      const feet = at(off);
      stops.push({
        s,
        feet,
        face: k.pos.clone(),
        gesture: "welcome",
        target: k.look.clone(),
        ring: [0.6, 0.6, 0],
      });
    }
    if (
      k.kind === "chapterA" &&
      k.world !== undefined &&
      k.chapter !== undefined
    ) {
      const world = WORLDS[k.world];
      const n = stationsOf(world.hall)[chapterIndex(k.chapter, k.world)];
      const ex = exhibit(n, world.hall, k.pos);
      // at a lectern he stands behind it, like a lecturer, on the side of the photo
      const feet =
        n.kind === "book"
          ? n.centre
              .clone()
              .addScaledVector(n.reader.clone().setY(0).normalize(), -2.4)
              .addScaledVector(n.right, -1.3)
              .setY(BASE)
          : standBeside(ex.target, k.pos, k.look, ex.keep, ex.wall);
      stops.push({
        s,
        feet,
        face: k.pos.clone(),
        gesture: "point",
        target: ex.target,
        ring: ex.ring,
      });
    }
  });
  return stops;
}

// the chapter's index within its world, from the keyframes' running chapter number
function chapterIndex(g: number, w: number) {
  const first =
    KEYFRAMES.find((k) => k.world === w && k.chapter !== undefined)?.chapter ??
    g;
  return g - first;
}

export const STOPS = buildStops();

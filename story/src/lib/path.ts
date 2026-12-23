import { CatmullRomCurve3, MathUtils, Vector3 } from "three";
import { CHAPTERS, WORLDS, type Chapter, type World } from "@/content";
import { BUST_FOCUS, passageStatue, statue } from "./temple";
import { BASE, clearSide, BUSINESS, EXIT, EYE, HALLS, stationsOf } from "./enfilade";

export const UP = new Vector3(0, 1, 0);

export function chapterStation(w: World, c: Chapter) {
  return stationsOf(w.hall)[w.chapters.indexOf(c)];
}

function offsetLook(pos: Vector3, target: Vector3, amount: number) {
  const dir = target.clone().sub(pos).normalize();
  const right = dir.clone().cross(UP).normalize();
  return target.clone().addScaledVector(right, amount);
}

export type KeyframeKind =
  | "intro"
  | "socrates"
  | "academy"
  | "aristotle"
  | "plato"
  | "shatter"
  | "liftoff"
  | "tunnel"
  | "exit"
  | "rise"
  | "approach"
  | "chapterA"
  | "chapterB"
  | "doors"
  | "dawn";

export interface Keyframe {
  kind: KeyframeKind;
  pos: Vector3;
  look: Vector3;
  roll: number;
  v: number;
  w: number;
  caption?: number;
  chapter?: number;
  world?: number;
  /** What the shot is of, for a portrait screen: there the caption sits below, not beside it. */
  centre?: Vector3;
}

function buildKeyframes(): Keyframe[] {
  const kf: Keyframe[] = [];

  kf.push({
    kind: "intro",
    pos: new Vector3(0, 1.7, 6.8),
    look: new Vector3(0, 2.5, -4),
    roll: 0,
    v: 0.3,
    w: 1.4,
  });

  const stop = (model: "socrates" | "aristotle", side: number, dist = 2.6, off = 0.55) => {
    const s = statue(model);
    const facing = s.facing.clone().setY(0).normalize();
    const pos = s.focus.clone().addScaledVector(facing, dist);
    return { pos, look: offsetLook(pos, s.focus, -side * off), centre: s.focus.clone() };
  };
  const socrates = stop("socrates", -1);
  kf.push({ kind: "socrates", ...socrates, roll: 0, v: 0.06, w: 1.7, caption: 0 });

  // close on the Discobolus at the end of the passage, the inscription to his left
  const disc = passageStatue();
  const academy = new Vector3(disc.x - 0.2, 1.5, disc.z + 7.6);
  kf.push({
    kind: "academy",
    pos: academy,
    look: offsetLook(academy, disc.focus, -0.9),
    centre: disc.focus.clone(),
    roll: 0,
    v: 0.45,
    w: 1.8,
    caption: 1,
  });

  // a little closer to his caption on the left
  const aristotle = stop("aristotle", 1, 2.7, 0.3);
  kf.push({ kind: "aristotle", ...aristotle, roll: 0, v: 0.06, w: 1.7, caption: 2 });

  kf.push({
    kind: "plato",
    pos: new Vector3(0, BUST_FOCUS.y + 0.3, 3.6),
    look: new Vector3(0, BUST_FOCUS.y + 0.3, 0),
    roll: 0,
    v: 0.06,
    w: 1.7,
  });

  kf.push({
    kind: "shatter",
    pos: new Vector3(0, BUST_FOCUS.y + 0.4, 6.4),
    look: new Vector3(0, BUST_FOCUS.y + 0.4, 0),
    roll: 0,
    v: 0.45,
    w: 1.5,
  });
  kf.push({
    kind: "liftoff",
    pos: new Vector3(0.3, 8.5, 0.7),
    look: new Vector3(0, 30, 0),
    roll: 0.2,
    v: 0.8,
    w: 1.3,
  });
  kf.push({
    kind: "tunnel",
    pos: new Vector3(0.25, 62, 0.35),
    look: new Vector3(0, 130, 5),
    roll: 0.9,
    v: 1.25,
    w: 2.3,
  });
  kf.push({
    kind: "exit",
    pos: new Vector3(0, BASE - 7, 0.2),
    look: new Vector3(0, BASE + 12, -3),
    roll: 0.3,
    v: 1.0,
    w: 1.2,
  });
  kf.push({
    kind: "rise",
    pos: new Vector3(0, BASE + EYE + 0.5, 0.4),
    look: new Vector3(0, BASE + EYE + 1.6, -14),
    roll: 0,
    v: 0.55,
    w: 1.3,
  });

  const along = new Vector3(0, 0, -1);
  WORLDS.forEach((world, w) => {
    const hall = HALLS[world.hall];
    const entry = world.hall === "sport" ? -4.5 : hall.z0 - 1.2;
    const end = world.hall === "business" ? EXIT.z : hall.z1;
    kf.push({
      kind: "approach",
      pos: new Vector3(0, BASE + EYE, entry),
      look: new Vector3(0, BASE + EYE + 0.4, end),
      roll: 0,
      v: 0.6,
      w: 1.4,
      world: w,
    });
    const stations = stationsOf(world.hall);
    world.chapters.forEach((chapter, i) => {
      const g = CHAPTERS.findIndex((x) => x.chapter.id === chapter.id);
      const n = stations[i];
      let a: Vector3, lookA: Vector3, b: Vector3, lookB: Vector3;
      if (n.kind === "book") {
        a = n.centre.clone().addScaledVector(n.reader, 1.5).setY(n.centre.y + 0.9);
        lookA = n.centre.clone().addScaledVector(n.up, 0.04);
        b = n.centre.clone().addScaledVector(n.reader, 2.8).addScaledVector(along, 1.2).setY(BASE + EYE + 0.1);
        lookB = b.clone().addScaledVector(along, 6).setY(BASE + EYE + 0.3);
      } else {
        const inBay = world.hall === "sport";
        const dist = inBay ? 4.1 : Math.min(4.6, hall.w - 1.4);
        a = n.face.clone().addScaledVector(n.normal, dist).setY(BASE + EYE + 0.15);
        lookA = offsetLook(a, n.back, world.hall === "business" ? 0.1 : 1.15 * (inBay ? clearSide(n) : 1));
        b = n.face
          .clone()
          .addScaledVector(n.normal, inBay ? 4.3 : dist * 0.8)
          .addScaledVector(along, 1.6)
          .setY(BASE + EYE + 0.1);
        lookB = offsetLook(b, n.back, 0.9).addScaledVector(along, 1.2);
      }
      const centre = n.kind === "book" ? lookA : n.back.clone();
      kf.push({ kind: "chapterA", pos: a, look: lookA, centre, roll: 0, v: 0.06, w: 1.5, chapter: g, world: w });
      kf.push({ kind: "chapterB", pos: b, look: lookB, roll: 0, v: 0.5, w: 1.3, chapter: g, world: w });
    });
  });

  kf.push({
    kind: "doors",
    pos: new Vector3(0, BASE + EYE, BUSINESS.centre.z + 2.5),
    look: new Vector3(0, BASE + EYE + 0.5, EXIT.z - 10),
    roll: 0,
    v: 0.08,
    w: 1.8,
  });
  kf.push({
    kind: "dawn",
    pos: new Vector3(0, BASE + EYE + 0.3, EXIT.z - 4),
    look: new Vector3(0, BASE + EYE + 1.2, EXIT.z - 40),
    roll: 0,
    v: 0,
    w: 0,
  });
  return kf;
}

export const KEYFRAMES = buildKeyframes();
export const LAST_S = KEYFRAMES.length - 1;

export const POS_CURVE = new CatmullRomCurve3(
  KEYFRAMES.map((k) => k.pos),
  false,
  "centripetal",
);

const ROLL_SCALE = 0.5;

const DIRS = KEYFRAMES.map((k) => k.look.clone().sub(k.pos).normalize());
const CENTRED = KEYFRAMES.map((k) => (k.centre ?? k.look).clone().sub(k.pos).normalize());
const dirA = new Vector3();
const dirB = new Vector3();

/** 0 on a landscape screen, 1 on a phone held upright; the camera rig keeps it current. */
export const frame = { portrait: 0 };

export function viewAt(s: number, dir: Vector3) {
  const k = Math.min(Math.floor(s), LAST_S - 1);
  const t = smooth(0, 1, s - k);
  const p = frame.portrait;
  dirA.lerpVectors(DIRS[k], CENTRED[k], p);
  dirB.lerpVectors(DIRS[k + 1], CENTRED[k + 1], p);
  dir.lerpVectors(dirA, dirB, t);
  if (dir.lengthSq() < 1e-6) dir.copy(DIRS[k + 1]);
  dir.normalize();
  return MathUtils.lerp(KEYFRAMES[k].roll, KEYFRAMES[k + 1].roll, t) * ROLL_SCALE;
}

const CUM: number[] = [];
let total = 0;
for (const k of KEYFRAMES) {
  CUM.push(total);
  total += k.w;
}
export const TOTAL_WEIGHT = total;

function hermite(t: number, m0: number, m1: number) {
  const t2 = t * t;
  const t3 = t2 * t;
  return (t3 - 2 * t2 + t) * m0 + (-2 * t3 + 3 * t2) + (t3 - t2) * m1;
}

function slopes(k: number) {
  const w = KEYFRAMES[k].w;
  return [KEYFRAMES[k].v * w, KEYFRAMES[k + 1].v * w] as const;
}

export function sFromProgress(p: number) {
  const x = Math.min(Math.max(p, 0), 1) * TOTAL_WEIGHT;
  let k = 0;
  while (k < KEYFRAMES.length - 2 && x >= CUM[k + 1]) k++;
  const t = Math.min(Math.max((x - CUM[k]) / KEYFRAMES[k].w, 0), 1);
  const [m0, m1] = slopes(k);
  return k + hermite(t, m0, m1);
}

export function progressFromS(s: number) {
  const k = Math.min(Math.floor(s), KEYFRAMES.length - 2);
  const f = s - k;
  const [m0, m1] = slopes(k);
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 30; i++) {
    const mid = (lo + hi) / 2;
    if (hermite(mid, m0, m1) < f) lo = mid;
    else hi = mid;
  }
  return (CUM[k] + lo * KEYFRAMES[k].w) / TOTAL_WEIGHT;
}

const STEP_KINDS: KeyframeKind[] = ["intro", "socrates", "academy", "aristotle", "plato", "shatter", "approach", "chapterA", "doors", "dawn"];
export const STEPS = KEYFRAMES.flatMap((k, i) => (STEP_KINDS.includes(k.kind) ? [i] : []));

const indexOf = (kind: KeyframeKind) => KEYFRAMES.findIndex((k) => k.kind === kind);
export const S_PLATO = indexOf("plato");
export const S_SHATTER = indexOf("shatter");
export const S_LIFTOFF = indexOf("liftoff");
export const S_TUNNEL = indexOf("tunnel");
export const S_EXIT = indexOf("exit");
export const S_RISE = indexOf("rise");
export const S_DOORS = indexOf("doors");

export const CHAPTER_KEYS = CHAPTERS.map((_, g) => ({
  a: KEYFRAMES.findIndex((k) => k.chapter === g && k.kind === "chapterA"),
  b: KEYFRAMES.findIndex((k) => k.chapter === g && k.kind === "chapterB"),
}));

export function smooth(a: number, b: number, x: number) {
  const t = Math.min(Math.max((x - a) / (b - a), 0), 1);
  return t * t * (3 - 2 * t);
}

export function inEnfilade(s: number) {
  return smooth(S_EXIT - 0.35, S_EXIT + 0.05, s);
}

export function doorsOpen(s: number) {
  return smooth(S_DOORS - 0.6, S_DOORS, s);
}

export function dawnLight(s: number) {
  return smooth(S_DOORS - 0.3, LAST_S, s);
}

export function inHall(s: number) {
  return 1 - smooth(S_LIFTOFF + 0.15, S_LIFTOFF + 0.55, s);
}

export function tunnelDark(s: number) {
  return smooth(S_SHATTER + 0.4, S_TUNNEL - 0.2, s) * (1 - smooth(S_EXIT + 0.2, S_RISE, s));
}

export function flash(s: number) {
  return smooth(S_PLATO + 0.28, S_PLATO + 0.34, s) * (1 - smooth(S_PLATO + 0.36, S_PLATO + 0.55, s)) * 0.55;
}

export function shatter(s: number) {
  return smooth(S_PLATO + 0.3, S_SHATTER + 0.4, s);
}

export function burst(s: number) {
  return smooth(S_PLATO + 0.29, S_SHATTER + 0.6, s);
}

export function impact(s: number) {
  return smooth(S_PLATO + 0.26, S_PLATO + 0.31, s) * (1 - smooth(S_PLATO + 0.33, S_PLATO + 0.6, s));
}

export function assemble(s: number) {
  return smooth(S_PLATO + 0.45, S_SHATTER + 0.2, s);
}

export function flight(s: number) {
  return smooth(S_SHATTER + 0.1, S_LIFTOFF + 0.2, s);
}

export function tunnelBuild(s: number) {
  return smooth(S_SHATTER - 0.2, S_LIFTOFF + 0.3, s);
}

export function introVisible(s: number) {
  return s < 0.45;
}

const CAPTION_KEYS = KEYFRAMES.flatMap((k, i) => (k.caption !== undefined ? [{ i, c: k.caption }] : []));
export function tourCaption(s: number) {
  for (const k of CAPTION_KEYS) if (Math.abs(s - k.i) < 0.36) return k.c;
  return -1;
}

const APPROACHES = KEYFRAMES.flatMap((k, i) => (k.kind === "approach" ? [{ i, world: k.world! }] : []));
export function worldTitle(s: number) {
  for (const a of APPROACHES) if (s > a.i - 0.2 && s < a.i + 0.5) return a.world;
  return -1;
}

export function bridgeVisible(s: number) {
  return s > S_PLATO - 0.4 && s < S_PLATO + 0.3;
}

export function chapterVisibility(g: number, s: number) {
  const { a, b } = CHAPTER_KEYS[g];
  return Math.min(smooth(a - 0.42, a - 0.1, s), 1 - smooth(b + 0.05, b + 0.4, s));
}

const BOOK_CHAPTERS = CHAPTERS.flatMap(({ world, chapter }, g) =>
  chapterStation(world, chapter)?.kind === "book" ? [g] : [],
);
export function atBook(s: number) {
  let v = 0;
  for (const g of BOOK_CHAPTERS) v = Math.max(v, chapterVisibility(g, s));
  return v;
}

export function activeChapter(s: number) {
  for (let g = 0; g < CHAPTERS.length; g++) {
    if (chapterVisibility(g, s) > 0.5) return g;
  }
  return -1;
}

export function chapterStationS(g: number) {
  return CHAPTER_KEYS[g].a;
}

export const OUTRO_FROM = S_DOORS - 0.15;

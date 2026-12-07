import { CatmullRomCurve3, MathUtils, Vector3 } from "three";
import { CHAPTERS, WORLDS, type Chapter, type World } from "@/content";
import { BUST_FOCUS, TEMPLE, statue } from "./temple";
import { BASE, BUSINESS, EXIT, EYE, HALLS, nichesOf } from "./enfilade";

export const UP = new Vector3(0, 1, 0);

/** The niche a chapter's photo stands in. */
export function chapterNiche(w: World, c: Chapter) {
  return nichesOf(w.hall)[w.chapters.indexOf(c)];
}

/** Aim slightly to the right of a subject so it sits left of centre, text on the right. */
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
  /** Camera roll (dutch angle), radians */
  roll: number;
  /** Speed at this keyframe, in keyframes per scroll unit */
  v: number;
  /** Scroll length of the segment that starts here */
  w: number;
  /**
   * A stop: scroll length (before the segment) over which the camera holds
   * this frame, only easing in a touch. Set v near 0 on a stop, so the
   * camera settles into it and leaves it gently.
   */
  hold?: number;
  /** Index into COPY.tour (temple tour stops only) */
  caption?: number;
  /** Global chapter index (chapter keyframes only) */
  chapter?: number;
  world?: number;
}

const HOLD = 0.7;

function buildKeyframes(): Keyframe[] {
  const kf: Keyframe[] = [];

  // Act I: the rotunda
  kf.push({
    kind: "intro",
    pos: new Vector3(0, 1.7, 6.8),
    look: new Vector3(0, 2.5, -4),
    roll: 0,
    v: 0.3,
    w: 1.4,
  });

  // The tour: each stop is square on and level, the sculpture on one side, its caption on the other.
  const stop = (model: "socrates" | "aristotle", side: number, dist = 2.6) => {
    const s = statue(model);
    const facing = s.facing.clone().setY(0).normalize();
    const pos = s.focus.clone().addScaledVector(facing, dist);
    return { pos, look: offsetLook(pos, s.focus, -side * 0.55) };
  };
  const socrates = stop("socrates", -1);
  kf.push({ kind: "socrates", ...socrates, roll: 0, v: 0.06, w: 1.7, hold: HOLD, caption: 0 });

  const academy = new Vector3(-1.8, 1.9, -2.2);
  kf.push({
    kind: "academy",
    pos: academy,
    look: offsetLook(academy, new Vector3(0, academy.y, -TEMPLE.radius), -0.9),
    roll: 0,
    v: 0.45,
    w: 1.8,
    caption: 1,
  });

  const aristotle = stop("aristotle", 1, 2.7);
  kf.push({ kind: "aristotle", ...aristotle, roll: 0, v: 0.06, w: 1.7, hold: HOLD, caption: 2 });

  // Back to Plato, eye to eye, far enough to see him to the shoulders. The
  // aim sits above his head so the quote has room at the top of the frame.
  kf.push({
    kind: "plato",
    pos: new Vector3(0, BUST_FOCUS.y + 0.3, 3.6),
    look: new Vector3(0, BUST_FOCUS.y + 0.3, 0),
    roll: 0,
    v: 0.06,
    w: 1.7,
    hold: HOLD,
  });

  // Act II: the colonnade
  // The bust shatters; the camera steps back as Plato rises whole from the
  // shards (see shatter()).
  kf.push({
    kind: "shatter",
    pos: new Vector3(0, BUST_FOCUS.y + 0.4, 6.4),
    look: new Vector3(0, BUST_FOCUS.y + 0.4, 0),
    roll: 0,
    v: 0.45,
    w: 1.5,
  });
  // He lifts off; the camera rises under him and looks up through the
  // oculus into the colonnade above the dome.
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
  // The top of the colonnade opens into the floor of the first hall: the
  // camera rises out of the well, tipping forward to look down the halls.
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

  // Act III: the halls, one part of life each. In each, a wide look down the
  // hall as its title comes up, then a stop square on to each chapter's niche:
  // the photo on the left of the frame, its text on the right.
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
    const niches = nichesOf(world.hall);
    world.chapters.forEach((chapter, i) => {
      const g = CHAPTERS.findIndex((x) => x.chapter.id === chapter.id);
      const n = niches[i];
      // in the gallery, step in between the columns so they frame the niche, not cover it
      const inBay = world.hall === "sport";
      const dist = inBay ? 3.3 : Math.min(4.6, hall.w - 1.4);
      const a = n.face.clone().addScaledVector(n.normal, dist).setY(BASE + EYE + 0.15);
      const b = n.face
        .clone()
        .addScaledVector(n.normal, inBay ? 3.6 : dist * 0.8)
        .addScaledVector(along, 1.6)
        .setY(BASE + EYE + 0.1);
      kf.push({
        kind: "chapterA",
        pos: a,
        look: offsetLook(a, n.back, 1.15),
        roll: 0,
        v: 0.06,
        w: 1.5,
        hold: HOLD,
        chapter: g,
        world: w,
      });
      kf.push({
        kind: "chapterB",
        pos: b,
        look: offsetLook(b, n.back, 0.9).addScaledVector(along, 1.2),
        roll: 0,
        v: 0.5,
        w: 1.3,
        chapter: g,
        world: w,
      });
    });
  });

  // Finale: the doors at the end swing open onto the dawn, and the camera
  // walks out into the light.
  kf.push({
    kind: "doors",
    pos: new Vector3(0, BASE + EYE, BUSINESS.centre.z + 2.5),
    look: new Vector3(0, BASE + EYE + 0.5, EXIT.z - 10),
    roll: 0,
    v: 0.08,
    w: 1.8,
    hold: HOLD,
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

/** All scripted dutch angles are scaled by this: tilted, but never jarring. */
const ROLL_SCALE = 0.5;

const DIRS = KEYFRAMES.map((k) => k.look.clone().sub(k.pos).normalize());
export function viewAt(s: number, dir: Vector3) {
  const k = Math.min(Math.floor(s), LAST_S - 1);
  const t = smooth(0, 1, s - k);
  dir.lerpVectors(DIRS[k], DIRS[k + 1], t);
  if (dir.lengthSq() < 1e-6) dir.copy(DIRS[k + 1]);
  dir.normalize();
  return MathUtils.lerp(KEYFRAMES[k].roll, KEYFRAMES[k + 1].roll, t) * ROLL_SCALE;
}

/** Where each keyframe's stop starts (STOP) and its segment starts (CUM), in scroll units. */
const STOP: number[] = [];
const CUM: number[] = [];
let total = 0;
for (const k of KEYFRAMES) {
  STOP.push(total);
  total += k.hold ?? 0;
  CUM.push(total);
  total += k.w;
}
export const TOTAL_WEIGHT = total;

/** Cubic Hermite from 0 to 1 with slopes m0 / m1, keeps speed continuous. */
function hermite(t: number, m0: number, m1: number) {
  const t2 = t * t;
  const t3 = t2 * t;
  return (t3 - 2 * t2 + t) * m0 + (-2 * t3 + 3 * t2) + (t3 - t2) * m1;
}

function slopes(k: number) {
  const w = KEYFRAMES[k].w;
  return [KEYFRAMES[k].v * w, KEYFRAMES[k + 1].v * w] as const;
}

/** Scroll progress 0..1 → path position s (0..LAST_S, in keyframes). */
export function sFromProgress(p: number) {
  const x = Math.min(Math.max(p, 0), 1) * TOTAL_WEIGHT;
  let k = 0;
  while (k < KEYFRAMES.length - 2 && x >= STOP[k + 1]) k++;
  if (x < CUM[k]) return k; // holding at a stop
  const t = Math.min(Math.max((x - CUM[k]) / KEYFRAMES[k].w, 0), 1);
  const [m0, m1] = slopes(k);
  return k + hermite(t, m0, m1);
}

export function progressFromS(s: number) {
  const k = Math.min(Math.floor(s), KEYFRAMES.length - 2);
  const f = s - k;
  // On a stop: the middle of its hold.
  if (f < 1e-6 && KEYFRAMES[k].hold) return (STOP[k] + CUM[k]) / 2 / TOTAL_WEIGHT;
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

export const STOPS = KEYFRAMES.flatMap((k, i) =>
  k.hold ? [{ from: STOP[i] / TOTAL_WEIGHT, to: CUM[i] / TOTAL_WEIGHT }] : [],
);

export function stopProgress(p: number) {
  for (const { from, to } of STOPS) if (p >= from && p <= to) return (p - from) / (to - from);
  return -1;
}

/**
 * Scroll progress to settle at when the scroll comes to rest near a stop,
 * or -1. Just short of a stop or just past it, the camera eases into its frame.
 */
const SNAP = 0.55 / TOTAL_WEIGHT;
export function snapTarget(p: number) {
  for (const { from, to } of STOPS) {
    if (p > from - SNAP && p < from) return from + (to - from) * 0.2;
    if (p > to && p < to + SNAP * 0.6) return to - (to - from) * 0.2;
  }
  return -1;
}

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

/** 0 below the halls, 1 once the camera is coming up into them. */
export function inEnfilade(s: number) {
  return smooth(S_EXIT - 0.35, S_EXIT + 0.05, s);
}

/** The doors at the end of the halls: 0 shut, 1 wide open onto the dawn. */
export function doorsOpen(s: number) {
  return smooth(S_DOORS - 0.6, S_DOORS, s);
}

/** The light of the dawn filling the screen as the camera walks out (0..1). */
export function dawnLight(s: number) {
  return smooth(S_DOORS - 0.3, LAST_S, s);
}

/**
 * 1 inside the rotunda, 0 once the camera has risen through the oculus into
 * the colonnade: the hall's fires and moonlight hand over to the outdoors.
 */
export function inHall(s: number) {
  return 1 - smooth(S_LIFTOFF + 0.15, S_LIFTOFF + 0.55, s);
}

/** The tunnel dims as it rises, so only the light at its end is bright (0..1). */
export function tunnelDark(s: number) {
  return smooth(S_SHATTER + 0.4, S_TUNNEL - 0.2, s) * (1 - smooth(S_EXIT + 0.2, S_RISE, s));
}

export function flash(s: number) {
  return smooth(S_PLATO + 0.28, S_PLATO + 0.34, s) * (1 - smooth(S_PLATO + 0.36, S_PLATO + 0.55, s)) * 0.55;
}

/** 0 = the bust is whole, 1 = its shards are gone. */
export function shatter(s: number) {
  return smooth(S_PLATO + 0.3, S_SHATTER + 0.4, s);
}

/** The burst of dust and sparks as the bust breaks (0..1, 0 and 1 = gone). */
export function burst(s: number) {
  return smooth(S_PLATO + 0.29, S_SHATTER + 0.6, s);
}

export function impact(s: number) {
  return smooth(S_PLATO + 0.26, S_PLATO + 0.31, s) * (1 - smooth(S_PLATO + 0.33, S_PLATO + 0.6, s));
}

/** 0 = the full Plato is still shards, 1 = whole (he forms as the bust breaks). */
export function assemble(s: number) {
  return smooth(S_PLATO + 0.45, S_SHATTER + 0.2, s);
}

/** 0 = Plato stands where the bust was, 1 = he floats ahead of the camera. */
export function flight(s: number) {
  return smooth(S_SHATTER + 0.1, S_LIFTOFF + 0.2, s);
}

/** How far the tunnel has built itself up from the temple (0..1). */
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

export function activeChapter(s: number) {
  for (let g = 0; g < CHAPTERS.length; g++) {
    if (chapterVisibility(g, s) > 0.5) return g;
  }
  return -1;
}

export function chapterStationS(g: number) {
  return CHAPTER_KEYS[g].a;
}

/**
 * A chapter's photo develops out of its shadow while the camera holds at
 * its niche: 0 = only the shadow on the wall, 1 = the photo. It follows the
 * scroll through the stop, so scrolling develops it.
 */
export function photoReveal(g: number, s: number, progress: number) {
  const a = CHAPTER_KEYS[g].a;
  if (s < a - 0.001) return 0;
  if (s > a + 0.001) return 1;
  const stop = STOPS.find((x) => progress >= x.from && progress <= x.to);
  return stop ? smooth(0.12, 0.62, (progress - stop.from) / (stop.to - stop.from)) : 1;
}

/** From here on the closing words are on screen. */
export const OUTRO_FROM = S_DOORS - 0.15;

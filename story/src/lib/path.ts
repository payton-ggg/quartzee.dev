import { CatmullRomCurve3, MathUtils, Vector3 } from "three";
import { CHAPTERS, WORLDS, type Chapter, type World } from "@/content";
import { BUST_FOCUS, TEMPLE, TUNNEL, statue } from "./temple";
import { OVERVIEW, PLACE_FRAMES } from "./city";

export const UP = new Vector3(0, 1, 0);

/* ------------------------------------------------------------------ */
/* Geometry helpers                                                    */
/* ------------------------------------------------------------------ */

/** The place a world (part of life) is told at, and its photo spots. */
export function placeOf(w: World) {
  return PLACE_FRAMES[w.place];
}

/** Where a chapter's photo stands, and which way it faces. */
export function chapterSpot(w: World, c: Chapter) {
  return placeOf(w).spots[w.chapters.indexOf(c)];
}

/** Aim slightly to the right of a subject so it sits left of centre, text on the right. */
function offsetLook(pos: Vector3, target: Vector3, amount: number) {
  const dir = target.clone().sub(pos).normalize();
  const right = dir.clone().cross(UP).normalize();
  return target.clone().addScaledVector(right, amount);
}

/* ------------------------------------------------------------------ */
/* Keyframes                                                           */
/* ------------------------------------------------------------------ */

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
  | "sky"
  | "approach"
  | "chapterA"
  | "chapterB"
  | "depart"
  | "overview";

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

/** Scroll length of a stop: a few turns of the wheel. */
const HOLD = 0.7;

function buildKeyframes(): Keyframe[] {
  const kf: Keyframe[] = [];

  /* Act I: the rotunda ----------------------------------------------- */
  // Just inside the hall, at eye height: Plato in the moonlight, the door
  // to the next hall behind him.
  kf.push({
    kind: "intro",
    pos: new Vector3(0, 1.7, 6.8),
    look: new Vector3(0, 2.5, -4),
    roll: 0,
    v: 0.3,
    w: 1.4,
  });

  // A tour of the Academy: the teacher, the statues behind Plato, the student.
  // Each stop frames the sculpture on one side and leaves the other side to
  // its caption (see COPY.tour).
  // Each stop is square on and level: the camera stands in front of the face
  // at eye height and only turns sideways, so the head is straight in frame.
  const stop = (model: "socrates" | "aristotle", side: number, dist = 2.6) => {
    const s = statue(model);
    const facing = s.facing.clone().setY(0).normalize();
    const pos = s.focus.clone().addScaledVector(facing, dist);
    return { pos, look: offsetLook(pos, s.focus, -side * 0.55) };
  };
  const socrates = stop("socrates", -1); // bust on the left, caption on the right
  kf.push({ kind: "socrates", ...socrates, roll: 0, v: 0.06, w: 1.7, hold: HOLD, caption: 0 });

  // Behind Plato, looking at the door to the next hall, the frieze above
  // it: "let no one ignorant of geometry enter". Level, so the columns
  // stand straight.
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

  const aristotle = stop("aristotle", 1, 2.7); // bust on the right, caption on the left
  kf.push({ kind: "aristotle", ...aristotle, roll: 0, v: 0.06, w: 1.7, hold: HOLD, caption: 2 });

  // Back to Plato, eye to eye, far enough to see him to the shoulders. The
  // aim sits above his head so the quote has room at the top of the frame.
  kf.push({
    kind: "plato",
    // Level and square on: the camera settles here with no tilt or roll,
    // so the columns stand straight. The quote sits above his head.
    pos: new Vector3(0, BUST_FOCUS.y + 0.3, 3.6),
    look: new Vector3(0, BUST_FOCUS.y + 0.3, 0),
    roll: 0,
    v: 0.06,
    w: 1.7,
    hold: HOLD,
  });

  /* Act II: the colonnade ------------------------------------------- */
  // The bust shatters; the camera steps back as Plato rises whole from the
  // shards (see shatter()).
  kf.push({
    kind: "shatter",
    // Level too: a straight-on wide shot of the shards and of him forming.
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
  // Up the colonnade, turning slowly, Plato drifting just ahead.
  kf.push({
    kind: "tunnel",
    pos: new Vector3(0.25, 62, 0.35),
    look: new Vector3(0, 130, 5),
    roll: 0.9,
    v: 1.25,
    w: 2.3,
  });
  // The top of the tunnel: it bursts apart and the city lies below in the dusk.
  kf.push({
    kind: "exit",
    // Tipping forwards as it comes out, so the horizon swings into view.
    pos: new Vector3(0, TUNNEL.top - 4, 0.2),
    look: new Vector3(0, TUNNEL.top + 20, -60),
    roll: 0.3,
    v: 1.0,
    w: 1.1,
  });
  const firstPlace = placeOf(WORLDS[0]).centre;
  // Out over the top, turning to look down at the city.
  kf.push({
    kind: "sky",
    pos: new Vector3(0, TUNNEL.top + 24, -30),
    look: firstPlace.clone(),
    roll: 0,
    v: 0.8,
    w: 1.6,
  });

  /* Act III: the city ------------------------------------------------ */
  let prevPos = kf[kf.length - 1].pos.clone();
  WORLDS.forEach((world, w) => {
    const place = placeOf(world);
    // A wide shot of the place, coming down towards it.
    kf.push({
      kind: "approach",
      pos: place.approach.clone(),
      look: place.centre.clone(),
      roll: 0,
      v: 0.7,
      w: 1.4,
      world: w,
    });

    world.chapters.forEach((chapter) => {
      const g = CHAPTERS.findIndex((x) => x.chapter.id === chapter.id);
      const { pos: photo, facing } = chapterSpot(world, chapter);
      const right = new Vector3().crossVectors(facing, UP).normalize().negate();
      // A stop square on to the photo, level, the photo on the left and its
      // text on the right; then a slow drift closer and past it.
      const a = photo.clone().addScaledVector(facing, 8.5);
      const b = photo.clone().addScaledVector(facing, 6).addScaledVector(right, 3.2);
      kf.push({
        kind: "chapterA",
        pos: a,
        look: offsetLook(a, photo, 2.4),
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
        look: offsetLook(b, photo, 1.8),
        roll: 0,
        v: 0.5,
        w: 1.3,
        chapter: g,
        world: w,
      });
      prevPos = b;
    });
  });

  /* Finale ----------------------------------------------------------- */
  // Rise up and back until the whole city is a map at night.
  kf.push({
    kind: "depart",
    pos: prevPos.clone().add(new Vector3(30, 60, 70)),
    look: OVERVIEW.look.clone(),
    roll: 0,
    v: 0.9,
    w: 1.4,
  });
  kf.push({
    kind: "overview",
    pos: OVERVIEW.pos.clone(),
    look: OVERVIEW.look.clone(),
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

/** View direction and roll at path position s, blended between keyframes. */
const DIRS = KEYFRAMES.map((k) => k.look.clone().sub(k.pos).normalize());
export function viewAt(s: number, dir: Vector3) {
  const k = Math.min(Math.floor(s), LAST_S - 1);
  const t = smooth(0, 1, s - k);
  dir.lerpVectors(DIRS[k], DIRS[k + 1], t);
  if (dir.lengthSq() < 1e-6) dir.copy(DIRS[k + 1]);
  dir.normalize();
  return MathUtils.lerp(KEYFRAMES[k].roll, KEYFRAMES[k + 1].roll, t) * ROLL_SCALE;
}

/* ------------------------------------------------------------------ */
/* Scroll ↔ path mapping                                               */
/* ------------------------------------------------------------------ */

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
/** Total scroll length in "segment units" */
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

/** Inverse of sFromProgress. */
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

/** The stops, as scroll progress ranges (0..1). */
export const STOPS = KEYFRAMES.flatMap((k, i) =>
  k.hold ? [{ from: STOP[i] / TOTAL_WEIGHT, to: CUM[i] / TOTAL_WEIGHT }] : [],
);

/** How far into a stop the scroll is (0..1), or -1 outside the stops. */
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

/* ------------------------------------------------------------------ */
/* Story phases derived from the path position                         */
/* ------------------------------------------------------------------ */

const indexOf = (kind: KeyframeKind) => KEYFRAMES.findIndex((k) => k.kind === kind);
export const S_PLATO = indexOf("plato");
export const S_SHATTER = indexOf("shatter");
export const S_LIFTOFF = indexOf("liftoff");
export const S_TUNNEL = indexOf("tunnel");
export const S_EXIT = indexOf("exit");
export const S_SKY = indexOf("sky");

export const CHAPTER_KEYS = CHAPTERS.map((_, g) => ({
  a: KEYFRAMES.findIndex((k) => k.chapter === g && k.kind === "chapterA"),
  b: KEYFRAMES.findIndex((k) => k.chapter === g && k.kind === "chapterB"),
}));

export function smooth(a: number, b: number, x: number) {
  const t = Math.min(Math.max((x - a) / (b - a), 0), 1);
  return t * t * (3 - 2 * t);
}

/**
 * Nightfall: 0 = the sunset over the temple, 1 = night over the city. Dusk
 * deepens place by place as the camera goes through the city.
 */
export function darkness(s: number) {
  return smooth(S_SKY - 0.2, LAST_S - 0.6, s);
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
  return smooth(S_SHATTER + 0.4, S_TUNNEL - 0.2, s) * (1 - smooth(S_EXIT + 0.15, S_EXIT + 0.35, s));
}

/** A short white flash over the screen as the bust breaks. */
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

/** A jolt the moment the bust breaks (0..1), for the camera shake. */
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

/** 0 = tunnel standing, 1 = its storeys blown apart into space. */
export function scatter(s: number) {
  return smooth(S_EXIT - 0.15, S_SKY + 0.1, s);
}

export function introVisible(s: number) {
  return s < 0.45;
}

/** The temple tour caption on screen, or -1. */
const CAPTION_KEYS = KEYFRAMES.flatMap((k, i) => (k.caption !== undefined ? [{ i, c: k.caption }] : []));
export function tourCaption(s: number) {
  for (const k of CAPTION_KEYS) if (Math.abs(s - k.i) < 0.36) return k.c;
  return -1;
}

/** The world whose big title frame is on screen as the camera arrives, or -1. */
const APPROACHES = KEYFRAMES.flatMap((k, i) => (k.kind === "approach" ? [{ i, world: k.world! }] : []));
export function worldTitle(s: number) {
  for (const a of APPROACHES) if (s > a.i - 0.2 && s < a.i + 0.5) return a.world;
  return -1;
}

export function bridgeVisible(s: number) {
  return s > S_PLATO - 0.4 && s < S_PLATO + 0.3;
}

/** How visible a chapter's text is at path position s (0..1). */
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

/** Path position where a chapter is read. */
export function chapterStationS(g: number) {
  return CHAPTER_KEYS[g].a; // its stop
}

export const OVERVIEW_FROM = LAST_S - 0.25;

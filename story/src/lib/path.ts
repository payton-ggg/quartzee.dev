import { CatmullRomCurve3, Euler, MathUtils, Vector3 } from "three";
import { CHAPTERS, WORLDS, type Chapter, type World } from "@/content";
import { BUST_FOCUS, TEMPLE, statue } from "./temple";
import { SUN_DIR } from "./sun";

export const UP = new Vector3(0, 1, 0);

/* ------------------------------------------------------------------ */
/* Geometry helpers                                                    */
/* ------------------------------------------------------------------ */

export function worldCenter(w: World) {
  return new Vector3(...w.position);
}

/** Longitude 0 faces the sun, so chapter sites are easy to keep in daylight. */
const SUN_LON = Math.atan2(SUN_DIR.z, SUN_DIR.x);

/** Unit vector from a planet's centre towards a chapter's site. */
export function siteNormal(c: Chapter) {
  const lat = MathUtils.degToRad(c.lat);
  const lon = MathUtils.degToRad(c.lon) + SUN_LON;
  return new Vector3(Math.cos(lat) * Math.cos(lon), Math.sin(lat), Math.cos(lat) * Math.sin(lon));
}

/** Where a chapter's photo floats: just above the planet's surface. */
export function sitePosition(w: World, c: Chapter) {
  return worldCenter(w).addScaledVector(siteNormal(c), w.radius * 1.32);
}

/** A tangent "east" vector at a site, used to place the camera beside it. */
export function siteTangent(c: Chapter) {
  const n = siteNormal(c);
  const t = new Vector3().crossVectors(UP, n);
  if (t.lengthSq() < 1e-4) t.set(1, 0, 0);
  return t.normalize();
}

/** Direction a chapter photo faces (it is aimed at the side the camera arrives from). */
export function photoFacing(w: World, c: Chapter) {
  const R = w.radius;
  const p = sitePosition(w, c);
  return p
    .clone()
    .addScaledVector(siteNormal(c), R * 0.4)
    .addScaledVector(siteTangent(c), -R * 0.36)
    .sub(p)
    .normalize();
}

/** Orientation of a planet ring (it is drawn with this rotation in Worlds). */
export const RING_ROTATION = new Euler(Math.PI / 2.25, 0.25, 0);
function ringFrame() {
  const normal = new Vector3(0, 0, 1).applyEuler(RING_ROTATION);
  const sunward = SUN_DIR.clone().addScaledVector(normal, -SUN_DIR.dot(normal)).normalize();
  return { normal, sunward };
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
  | "ascent"
  | "summit"
  | "sky"
  | "approach"
  | "ring"
  | "dive"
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
  /** Index into COPY.tour (temple tour stops only) */
  caption?: number;
  /** Global chapter index (chapter keyframes only) */
  chapter?: number;
  world?: number;
}

function buildKeyframes(): Keyframe[] {
  const kf: Keyframe[] = [];
  const H = TEMPLE.columnHeight;

  /* Act I: the temple ------------------------------------------------ */
  kf.push({
    kind: "intro",
    pos: new Vector3(0, 3.1, 15),
    look: BUST_FOCUS.clone().setY(BUST_FOCUS.y + 0.6),
    roll: 0,
    v: 0.3,
    w: 1.4,
  });

  // A tour of the Academy: the teacher, the statues behind Plato, the student.
  // Each stop frames the sculpture on one side and leaves the other side to
  // its caption (see COPY.tour).
  const stop = (model: "socrates" | "aristotle", side: number, dist = 2.3) => {
    const s = statue(model);
    const right = new Vector3().crossVectors(s.facing, UP).normalize();
    const pos = s.focus
      .clone()
      .addScaledVector(s.facing, dist)
      .addScaledVector(right, side * 0.35)
      .add(new Vector3(0, 0.15, 0));
    return { pos, look: offsetLook(pos, s.focus, -side * 0.55) };
  };
  const socrates = stop("socrates", -1); // bust on the left, caption on the right
  kf.push({ kind: "socrates", ...socrates, roll: 0.06, v: 0.4, w: 1.7, caption: 0 });

  // Behind Plato, low, looking at the Discobolus between the muse and the caryatid.
  const disc = statue("discobolus").focus;
  const academy = new Vector3(1.6, 2.1, -2.9);
  kf.push({
    kind: "academy",
    pos: academy,
    look: offsetLook(academy, disc, 0.9),
    roll: -0.08,
    v: 0.45,
    w: 1.8,
    caption: 1,
  });

  const aristotle = stop("aristotle", 1, 2.7); // bust on the right, caption on the left
  kf.push({ kind: "aristotle", ...aristotle, roll: -0.05, v: 0.4, w: 1.7, caption: 2 });

  // Back to Plato, eye to eye, far enough to see him to the shoulders. The
  // aim sits above his head so the quote has room at the top of the frame.
  kf.push({
    kind: "plato",
    pos: new Vector3(0.3, BUST_FOCUS.y + 0.1, 3.5),
    look: BUST_FOCUS.clone().add(new Vector3(0, 0.45, 0)),
    roll: 0.03,
    v: 0.35,
    w: 1.7,
  });

  /* Act II: the ascent ----------------------------------------------- */
  // Straight up over his head, looking down at him as the floor falls away.
  kf.push({
    kind: "ascent",
    pos: new Vector3(0.25, H * 0.8, 0.9),
    look: BUST_FOCUS.clone().add(new Vector3(0, 0, -0.3)),
    roll: 0.5,
    v: 1.0,
    w: 1.3,
  });
  const firstWorld = worldCenter(WORLDS[0]);
  // In the middle of the ring the camera turns to the sky and the columns
  // burst up and outwards around it.
  const towardWorld = firstWorld.clone().setY(0).normalize();
  kf.push({
    kind: "summit",
    // Above the ring, facing the colonnade as it bursts outwards.
    pos: new Vector3(0, H * 1.25, 0).addScaledVector(towardWorld, -2),
    look: new Vector3(0, H * 1.25 + 8, 0).addScaledVector(towardWorld, 30),
    roll: -0.3,
    v: 0.55,
    w: 1.3,
  });
  kf.push({
    kind: "sky",
    pos: new Vector3(0, 75, 0),
    look: firstWorld.clone(),
    roll: 0.1,
    v: 0.9,
    w: 1.2,
  });

  /* Act III: the worlds ---------------------------------------------- */
  // A palette of dutch angles so every chapter is framed differently.
  const rolls = [0.22, -0.3, 0.12, -0.18, 0.35, -0.08, 0.28];
  let prevPos = kf[kf.length - 1].pos.clone();

  WORLDS.forEach((world, w) => {
    const C = worldCenter(world);
    const R = world.radius;
    // Arrive from the sunlit side so the wide shot shows a lit planet.
    const dirIn = prevPos.clone().sub(C).normalize().addScaledVector(SUN_DIR, 1.3).normalize();

    // Wide shot of the whole planet: a sudden change of scale.
    let approach = C.clone()
      .addScaledVector(dirIn, R * 4.2)
      .addScaledVector(UP, R * (w % 2 === 0 ? 1.4 : -1.1));

    if (world.ring) {
      // Thread the needle: come in above the ring and dive through its band.
      const { normal, sunward } = ringFrame();
      const before = C.clone().addScaledVector(sunward, R * 1.9).addScaledVector(normal, R * 1.6);
      approach = C.clone().addScaledVector(sunward, R * 2.6).addScaledVector(normal, -R * 2.0);
      kf.push({
        kind: "ring",
        pos: before,
        look: C.clone().addScaledVector(normal, -R * 0.6),
        roll: 0.25,
        v: 0.9,
        w: 1.2,
        world: w,
      });
    }
    kf.push({
      kind: "approach",
      pos: approach,
      look: C.clone(),
      roll: w % 2 === 0 ? -0.15 : 0.2,
      v: 1.0,
      w: 1.1,
      world: w,
    });

    world.chapters.forEach((chapter) => {
      const g = CHAPTERS.findIndex((x) => x.chapter.id === chapter.id);
      const n = siteNormal(chapter);
      const t = siteTangent(chapter);
      const site = sitePosition(world, chapter);
      const roll = rolls[g % rolls.length];
      // Skim low over the surface towards the photo, then drift past it.
      const a = site
        .clone()
        .addScaledVector(n, R * 0.42)
        .addScaledVector(t, -R * 0.55);
      const b = site
        .clone()
        .addScaledVector(n, R * 0.38)
        .addScaledVector(t, -R * 0.18);
      kf.push({
        kind: "chapterA",
        pos: a,
        look: offsetLook(a, site, R * 0.17),
        roll,
        v: 0.45,
        w: 1.9,
        chapter: g,
        world: w,
      });
      kf.push({
        kind: "chapterB",
        pos: b,
        look: offsetLook(b, site, R * 0.15),
        roll: roll * 0.6,
        v: 0.45,
        w: 1.35,
        chapter: g,
        world: w,
      });
      prevPos = b;
    });

    // Splice: square up to the last photo of this world and push in until it
    // fills the frame. A veil of the same photo then covers the flight to
    // the next world (see splice()).
    if (w < WORLDS.length - 1) {
      const last = world.chapters[world.chapters.length - 1];
      const g = CHAPTERS.findIndex((x) => x.chapter.id === last.id);
      const site = sitePosition(world, last);
      const facing = photoFacing(world, last);
      const photoH = (R * 0.2) / 0.8;
      kf.push({
        kind: "dive",
        pos: site.clone().addScaledVector(facing, photoH * 0.95),
        look: site.clone(),
        roll: 0,
        v: 0.5,
        w: 1.3,
        chapter: g,
        world: w,
      });
      prevPos = site.clone().addScaledVector(facing, R * 3);
    }
  });

  /* Finale ----------------------------------------------------------- */
  const centre = WORLDS.reduce((acc, w) => acc.add(worldCenter(w)), new Vector3()).divideScalar(
    WORLDS.length,
  );
  kf.push({
    kind: "depart",
    pos: prevPos.clone().add(new Vector3(90, 60, 120)),
    look: centre.clone(),
    roll: -0.12,
    v: 0.9,
    w: 1.4,
  });
  kf.push({
    kind: "overview",
    pos: centre.clone().add(new Vector3(70, 30, 640)),
    look: centre.clone().add(new Vector3(-75, 20, 0)),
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

const CUM: number[] = [];
let total = 0;
for (const k of KEYFRAMES) {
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
  while (k < KEYFRAMES.length - 2 && x >= CUM[k + 1]) k++;
  const t = Math.min(Math.max((x - CUM[k]) / KEYFRAMES[k].w, 0), 1);
  const [m0, m1] = slopes(k);
  return k + hermite(t, m0, m1);
}

/** Inverse of sFromProgress. */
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

/* ------------------------------------------------------------------ */
/* Story phases derived from the path position                         */
/* ------------------------------------------------------------------ */

const indexOf = (kind: KeyframeKind) => KEYFRAMES.findIndex((k) => k.kind === kind);
export const S_PLATO = indexOf("plato");
export const S_SUMMIT = indexOf("summit");
export const S_SKY = indexOf("sky");

export const CHAPTER_KEYS = CHAPTERS.map((_, g) => ({
  a: KEYFRAMES.findIndex((k) => k.chapter === g && k.kind === "chapterA"),
  b: KEYFRAMES.findIndex((k) => k.chapter === g && k.kind === "chapterB"),
}));

export function smooth(a: number, b: number, x: number) {
  const t = Math.min(Math.max((x - a) / (b - a), 0), 1);
  return t * t * (3 - 2 * t);
}

/** 0 = white temple daylight, 1 = black space. */
export function darkness(s: number) {
  return smooth(S_SUMMIT - 0.2, S_SKY - 0.15, s);
}

/** 0 = columns standing, 1 = columns blown apart. */
export function scatter(s: number) {
  return smooth(S_SUMMIT - 0.3, S_SKY - 0.05, s);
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
  return CHAPTER_KEYS[g].a + 0.35;
}

export const OVERVIEW_FROM = LAST_S - 0.25;

/** The "dive" keyframes, where one world is spliced to the next through a photo. */
const DIVES = KEYFRAMES.flatMap((k, i) => (k.kind === "dive" ? [{ i, chapter: k.chapter! }] : []));

/**
 * Photo veil over the whole screen: rises as the camera pushes into the
 * last photo of a world, holds while it flies on, and dissolves into the
 * next world. Returns the chapter whose photo is shown and how opaque.
 */
export function splice(s: number) {
  for (const d of DIVES) {
    const amount = smooth(d.i - 0.3, d.i - 0.02, s) * (1 - smooth(d.i + 0.45, d.i + 0.92, s));
    if (amount > 0) return { chapter: d.chapter, amount, t: smooth(d.i - 0.3, d.i + 0.92, s) };
  }
  return { chapter: -1, amount: 0, t: 0 };
}

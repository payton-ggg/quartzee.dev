import { CatmullRomCurve3, Euler, MathUtils, Vector3 } from "three";
import { CHAPTERS, WORLDS, type Chapter, type World } from "@/content";
import { BUST_FOCUS, TUNNEL, statue } from "./temple";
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
  | "shatter"
  | "liftoff"
  | "tunnel"
  | "exit"
  | "sky"
  | "approach"
  | "ring"
  | "leave"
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
  // Each stop is square on and level: the camera stands in front of the face
  // at eye height and only turns sideways, so the head is straight in frame.
  const stop = (model: "socrates" | "aristotle", side: number, dist = 2.3) => {
    const s = statue(model);
    const facing = s.facing.clone().setY(0).normalize();
    const pos = s.focus.clone().addScaledVector(facing, dist);
    return { pos, look: offsetLook(pos, s.focus, -side * 0.55) };
  };
  const socrates = stop("socrates", -1); // bust on the left, caption on the right
  kf.push({ kind: "socrates", ...socrates, roll: 0, v: 0.06, w: 1.7, hold: HOLD, caption: 0 });

  // Behind Plato, low, looking at the Discobolus between the muse and the caryatid.
  const disc = statue("discobolus").focus;
  // Level, so the columns stand straight.
  const academy = new Vector3(1.6, 2.9, -2.9);
  kf.push({
    kind: "academy",
    pos: academy,
    look: offsetLook(academy, disc.clone().setY(academy.y), 0.9),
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

  /* Act II: the wormhole -------------------------------------------- */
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
  // He lifts off; the camera drops under him and looks up into the tunnel.
  kf.push({
    kind: "liftoff",
    pos: new Vector3(1.3, 6.8, 3.6),
    look: new Vector3(0, 8, 0.4),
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
  kf.push({
    kind: "exit",
    pos: new Vector3(0, TUNNEL.top - 6, 0.2),
    look: new Vector3(0, TUNNEL.top + 60, 6),
    roll: 1.6,
    v: 1.0,
    w: 1.1,
  });
  const firstWorld = worldCenter(WORLDS[0]);
  // Out of the tunnel into black space, the first world ahead.
  kf.push({
    kind: "sky",
    pos: new Vector3(0, TUNNEL.top + 30, 0),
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
      // Ringed world: a wide shot from above the ring plane (about 25°), so
      // the rings read whole; the approach stays on the same side of them.
      const { normal, sunward } = ringFrame();
      const wide = C.clone().addScaledVector(sunward, R * 5.2).addScaledVector(normal, R * 2.4);
      approach = C.clone().addScaledVector(sunward, R * 3.1).addScaledVector(normal, R * 1.25);
      kf.push({
        kind: "ring",
        pos: wide,
        look: C.clone(),
        roll: 0.12,
        v: 0.8,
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
        v: 0.06,
        w: 1.9,
        hold: HOLD,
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

    // Leave: pull up and away from the last photo, already turning towards
    // the next world. The flight between worlds is a short warp (see warp()).
    if (w < WORLDS.length - 1) {
      const last = world.chapters[world.chapters.length - 1];
      const next = worldCenter(WORLDS[w + 1]);
      const site = sitePosition(world, last);
      const out = site.clone().addScaledVector(siteNormal(last), R * 1.4).addScaledVector(UP, R * 0.4);
      kf.push({
        kind: "leave",
        pos: out,
        look: out.clone().lerp(next, 0.5),
        roll: w % 2 === 0 ? 0.12 : -0.12,
        v: 0.9,
        w: 1.2,
        world: w,
      });
      prevPos = out;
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
 * 0 = white temple daylight, 1 = black space. The switch happens behind the
 * white flash at the mouth of the tunnel (see flash()).
 */
export function darkness(s: number) {
  return smooth(S_EXIT + 0.2, S_EXIT + 0.42, s);
}

/** The tunnel dims as it rises, so only the light at its end is bright (0..1). */
export function tunnelDark(s: number) {
  return smooth(S_SHATTER + 0.4, S_TUNNEL - 0.2, s) * (1 - smooth(S_EXIT + 0.15, S_EXIT + 0.35, s));
}

/**
 * White-out over the whole screen: a short one as the bust breaks, and a
 * full one as the camera flies into the light at the end of the tunnel.
 */
export function flash(s: number) {
  const bust = smooth(S_PLATO + 0.28, S_PLATO + 0.34, s) * (1 - smooth(S_PLATO + 0.36, S_PLATO + 0.55, s));
  const exit = smooth(S_EXIT - 0.05, S_EXIT + 0.3, s) * (1 - smooth(S_EXIT + 0.42, S_EXIT + 0.68, s));
  return Math.max(bust * 0.55, exit);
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

/** Each "leave" keyframe and the approach that follows it: the warp between worlds. */
const WARPS = KEYFRAMES.flatMap((k, i) =>
  k.kind === "leave" ? [{ from: i, to: KEYFRAMES.findIndex((x, j) => j > i && (x.kind === "approach" || x.kind === "ring")) }] : [],
);

/**
 * 0..1: how strongly the stars streak past. Builds as the camera leaves a
 * world, peaks halfway between worlds and settles before the next arrival.
 */
export function warp(s: number) {
  for (const { from, to } of WARPS) {
    if (s < from || s > to) continue;
    return smooth(from, from + 0.45, s) * (1 - smooth(to - 0.55, to - 0.1, s));
  }
  return 0;
}

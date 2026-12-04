import { CatmullRomCurve3, Quaternion, Vector3 } from "three";
import { SPHERES, type Sphere } from "@/content/journey";

export const UP = new Vector3(0, 1, 0);

/* ------------------------------------------------------------------ */
/* Orbits                                                              */
/* ------------------------------------------------------------------ */

/** Rotation of a sphere's orbit plane (tilted circle around Earth). */
export function orbitQuaternion(s: Sphere): Quaternion {
  const axis = new Vector3(Math.cos(s.node), 0, Math.sin(s.node));
  return new Quaternion().setFromAxisAngle(axis, s.inclination);
}

export function orbitPoint(s: Sphere, angle: number, target = new Vector3()) {
  target.set(Math.cos(angle) * s.orbitRadius, 0, Math.sin(angle) * s.orbitRadius);
  return target.applyQuaternion(orbitQuaternion(s));
}

export const PLANET_POSITIONS = SPHERES.map((s) => orbitPoint(s, s.angle));

/* ------------------------------------------------------------------ */
/* Camera keyframes                                                    */
/* ------------------------------------------------------------------ */

export type KeyframeKind =
  | "intro"
  | "approach"
  | "orbitA"
  | "orbitB"
  | "depart"
  | "overview";

export interface Keyframe {
  kind: KeyframeKind;
  pos: Vector3;
  look: Vector3;
  /** Camera speed at this keyframe, in keyframes per scroll unit */
  v: number;
  /** Scroll length of the segment that starts at this keyframe */
  w: number;
  planet?: number;
}

/** Point the camera at `target`, shifted sideways so the subject sits left of centre. */
function offsetLook(pos: Vector3, target: Vector3, amount: number) {
  const dir = target.clone().sub(pos).normalize();
  const right = dir.clone().cross(UP).normalize();
  return target.clone().addScaledVector(right, amount);
}

function buildKeyframes(): Keyframe[] {
  const kf: Keyframe[] = [];

  kf.push({
    kind: "intro",
    pos: new Vector3(-9, 3.5, 14),
    look: new Vector3(0, 0.5, 0),
    v: 0.25,
    w: 1.4,
  });

  let prev = kf[0].pos.clone();
  SPHERES.forEach((s, i) => {
    const P = PLANET_POSITIONS[i];
    const R = s.radius;
    const next =
      i < SPHERES.length - 1 ? PLANET_POSITIONS[i + 1] : P.clone().multiplyScalar(1.4).setY(90);

    // Arrive from the previous station; orbit on the side facing the next
    // sphere so leaving flows straight into the next flight.
    const dirIn = prev.clone().sub(P).setY(0);
    const gap = dirIn.length();
    dirIn.normalize();
    const side = dirIn.clone().cross(UP).normalize();
    if (side.dot(next.clone().sub(P)) < 0) side.negate();
    const lift = i % 3 === 0 ? 1 : i % 3 === 1 ? -0.7 : 0.35;

    const approach = P.clone()
      .addScaledVector(dirIn, Math.min(R * 7, gap * 0.5))
      .addScaledVector(side, R * 1.2)
      .addScaledVector(UP, R * 1.4 * lift);
    const orbitA = P.clone()
      .addScaledVector(dirIn, R * 2.2)
      .addScaledVector(side, R * 4.3)
      .addScaledVector(UP, R * 0.8 * lift);
    const orbitB = P.clone()
      .addScaledVector(dirIn, -R * 1.6)
      .addScaledVector(side, R * 4.4)
      .addScaledVector(UP, -R * 0.5 * lift);

    kf.push({ kind: "approach", pos: approach, look: P.clone(), v: 1.1, w: 1.1, planet: i });
    kf.push({
      kind: "orbitA",
      pos: orbitA,
      look: offsetLook(orbitA, P, R * 1.35),
      v: 0.5,
      w: 1.9,
      planet: i,
    });
    kf.push({
      kind: "orbitB",
      pos: orbitB,
      look: offsetLook(orbitB, P, R * 1.35),
      v: 0.5,
      w: 1.4,
      planet: i,
    });
    prev = orbitB;
  });

  const last = PLANET_POSITIONS[PLANET_POSITIONS.length - 1];
  kf.push({
    kind: "depart",
    pos: last.clone().multiplyScalar(1.6).setY(70),
    look: new Vector3(0, 0, 0),
    v: 0.9,
    w: 1.4,
  });
  kf.push({
    kind: "overview",
    pos: new Vector3(40, 330, 250),
    look: new Vector3(0, -20, 0),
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
export const LOOK_CURVE = new CatmullRomCurve3(
  KEYFRAMES.map((k) => k.look),
  false,
  "centripetal",
);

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

export const PLANET_KEYS = SPHERES.map((_, i) => ({
  approach: KEYFRAMES.findIndex((k) => k.planet === i && k.kind === "approach"),
  orbitA: KEYFRAMES.findIndex((k) => k.planet === i && k.kind === "orbitA"),
  orbitB: KEYFRAMES.findIndex((k) => k.planet === i && k.kind === "orbitB"),
}));

/** Path position where a sphere's chapter is read. */
export function planetStationS(i: number) {
  return PLANET_KEYS[i].orbitA + 0.3;
}

/** How visible a sphere's chapter card is at path position s (0..1). */
export function chapterVisibility(i: number, s: number) {
  const { orbitA, orbitB } = PLANET_KEYS[i];
  const fadeIn = smooth(orbitA - 0.55, orbitA - 0.1, s);
  const fadeOut = 1 - smooth(orbitB + 0.05, orbitB + 0.45, s);
  return Math.min(fadeIn, fadeOut);
}

/**
 * How much the camera should look at its scripted target (sphere, Earth, map)
 * rather than straight ahead along the flight path. 1 at stations, 0 mid-flight.
 */
export function lookFocus(s: number) {
  let f = 1 - smooth(0.4, 1.0, s); // intro: looking at Earth
  f = Math.max(f, smooth(LAST_S - 1.1, LAST_S - 0.35, s)); // pulling back to the map
  for (const { approach, orbitB } of PLANET_KEYS) {
    f = Math.max(f, smooth(approach - 0.75, approach + 0.15, s) * (1 - smooth(orbitB + 0.05, orbitB + 0.4, s)));
  }
  return f;
}

export function activeSphere(s: number) {
  for (let i = 0; i < SPHERES.length; i++) {
    if (chapterVisibility(i, s) > 0.5) return i;
  }
  return -1;
}

export const OVERVIEW_FROM = LAST_S - 0.25;
export const INTRO_UNTIL = 0.35;

export function smooth(a: number, b: number, x: number) {
  const t = Math.min(Math.max((x - a) / (b - a), 0), 1);
  return t * t * (3 - 2 * t);
}

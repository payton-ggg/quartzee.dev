import { MathUtils, Vector2, Vector3 } from "three";
import type { PlaceId } from "@/content/types";
import { SUNSET_DIR } from "./sun";

/**
 * The land around the temple: the temple stands on a hill above a plain;
 * the city spreads over the plain below it, around the rock of the
 * Acropolis; mountains close the horizon and the sea lies towards the
 * setting sun. Shared by the scene (terrain, houses) and the camera path.
 */

/** Height of the plain the city stands on. */
export const PLAIN = -34;
/** Sea level. */
export const SEA = -37;
/** Top of the temple hill, just under the temple's own floor. */
const HILLTOP = -0.75;

/** Centre of the city on the plain (the temple is at the origin). */
export const CITY = new Vector2(0, -280);

/** The rock of the Acropolis: centre, half-sizes, turn and height above the plain. */
export const ACROPOLIS = { x: 40, z: -365, rx: 78, rz: 40, turn: 0.18, height: 26 };

/* Value noise ------------------------------------------------------- */

function hash(x: number, y: number) {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
}

function noise(x: number, y: number) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = hash(ix, iy);
  const b = hash(ix + 1, iy);
  const c = hash(ix, iy + 1);
  const d = hash(ix + 1, iy + 1);
  return MathUtils.lerp(MathUtils.lerp(a, b, ux), MathUtils.lerp(c, d, ux), uy) * 2 - 1;
}

/** Fractal noise, roughly -1..1. */
export function fbm(x: number, y: number, octaves = 4) {
  let s = 0;
  let a = 0.5;
  for (let i = 0; i < octaves; i++) {
    s += a * noise(x, y);
    x = x * 2.03 + 17.1;
    y = y * 2.03 + 3.7;
    a *= 0.5;
  }
  return s;
}

/** Smoothstep from a to b (b may be below a: then it falls from 1 to 0). */
function smooth(a: number, b: number, x: number) {
  const t = Math.min(Math.max((x - a) / (b - a), 0), 1);
  return t * t * (3 - 2 * t);
}

/** Flat direction towards the setting sun: the sea lies that way. */
const SEAWARD = new Vector2(SUNSET_DIR.x, SUNSET_DIR.z).normalize();

/** How far (0..1) a point is inside the Acropolis rock outline. */
export function acropolisMask(x: number, z: number) {
  const { x: cx, z: cz, rx, rz, turn } = ACROPOLIS;
  const dx = x - cx;
  const dz = z - cz;
  const c = Math.cos(turn);
  const s = Math.sin(turn);
  const u = (dx * c - dz * s) / rx;
  const v = (dx * s + dz * c) / rz;
  const r = Math.sqrt(u * u + v * v) + fbm(x / 30, z / 30, 3) * 0.14;
  return smooth(1.05, 0.8, r);
}

/** Ground height at (x, z). */
export function groundHeight(x: number, z: number) {
  // The plain: gentle swells.
  let h = PLAIN + fbm(x / 220, z / 220) * 5 + fbm(x / 45, z / 45, 3) * 0.8;

  // The temple hill: a flat top for the temple and its terrace, then slopes.
  const r0 = Math.hypot(x, z);
  const hill = smooth(130, 30, r0 + fbm(x / 60, z / 60, 3) * 18);
  h += (HILLTOP - h) * hill;

  // Level ground for the Agora, the Stoa and the theatre's orchestra.
  const { agora, stoa, theatre } = PLACES;
  const level = PLAIN + 0.6;
  const flat = Math.max(
    smooth(agora.clear + 30, agora.clear, Math.hypot(x - agora.x, z - agora.z)),
    smooth(30, 14, Math.hypot(x - stoa.x, Math.max(0, Math.abs(z - stoa.z) - stoa.length / 2))),
    smooth(theatre.radius + 10, theatre.radius * 0.4, Math.hypot(x - theatre.x, z - theatre.z)),
  );
  h += (level - h) * flat;

  // The slope the theatre's seats are cut into, rising towards the rock.
  {
    const dx = x - theatre.x;
    const dz = z - theatre.z;
    const r = Math.hypot(dx, dz);
    const off = Math.abs(Math.atan2(dx, -dz)); // 0 straight up the seats
    const fan = smooth(1.45, 1.0, off) * smooth(theatre.radius + 40, theatre.radius + 6, r);
    // Just under the seats (26 rows, 0.55 up each, from r = 11), then on up behind them.
    const seats = Math.min(Math.max((r - 11) / (theatre.radius - 11), 0), 1) * 14.3 - 0.8;
    const behind = Math.max(0, r - theatre.radius) * 0.6;
    h = Math.max(h, level + (seats + behind) * fan);
  }

  // The Acropolis: a flat-topped rock with steep sides.
  const a = acropolisMask(x, z);
  h = Math.max(h, PLAIN + ACROPOLIS.height * a + fbm(x / 12, z / 12, 2) * 1.2 * a * (1 - a) * 4);

  // A lone conical hill north of the city (Lycabettus).
  const ly = Math.hypot(x + 190, z + 470) + fbm(x / 40, z / 40, 3) * 25;
  h = Math.max(h, PLAIN + 75 * Math.pow(smooth(130, 0, ly), 1.6) * (1 + fbm(x / 25, z / 25, 2) * 0.15));

  // Mountains around the horizon, except on the side of the sea.
  const r = Math.hypot(x - CITY.x, z - CITY.y);
  const along = (x * SEAWARD.x + z * SEAWARD.y) / Math.max(r0, 1);
  const inland = 1 - smooth(-0.3, 0.35, along);
  h += smooth(520, 950, r) * (110 + fbm(x / 160, z / 160) * 90) * inland;

  // The coast: the land drops under the sea towards the sun.
  const proj = x * SEAWARD.x + z * SEAWARD.y;
  const coast = 330 + fbm(x / 150, z / 150, 3) * 70;
  h -= smooth(coast, coast + 90, proj) * 26;

  return h;
}

/* Places -------------------------------------------------------------- */

/**
 * The four places the chapters of the story stand in, in the order the
 * camera visits them. `clear` is the radius kept free of houses.
 */
export const PLACES = {
  /** The open square at the heart of the city. */
  agora: { x: -40, z: -228, clear: 46 },
  /** A long colonnaded hall along the east side of the Agora. */
  stoa: { x: 30, z: -210, clear: 26, length: 96, turn: 0.08 },
  /** Built into the south slope of the Acropolis, facing the temple. */
  theatre: { x: 40, z: -286, clear: 40, radius: 34 },
  /** The Parthenon on top of the rock. */
  acropolis: { x: ACROPOLIS.x, z: ACROPOLIS.z, clear: 0 },
};

/** Whether a house may stand at (x, z): not on a place, not on the rock. */
export function buildable(x: number, z: number) {
  const { agora, stoa, theatre } = PLACES;
  if (Math.hypot(x - agora.x, z - agora.z) < agora.clear) return false;
  // The Stoa and a strip of open ground in front of it (to the west), where its photos stand.
  if (x > stoa.x - 30 && x < stoa.x + 14 && Math.abs(z - stoa.z) < stoa.length / 2 + 8) return false;
  if (Math.hypot(x - theatre.x, z - theatre.z) < theatre.clear) return false;
  if (acropolisMask(x, z) > 0.01 || acropolisMask(x, z - 12) > 0.01) return false;
  return true;
}

/** Highest ground under a turned rectangle, so a building never floats on a slope. */
export function baseHeight(cx: number, cz: number, l: number, w: number, turn: number) {
  let h = -Infinity;
  const c = Math.cos(turn);
  const s = Math.sin(turn);
  for (let i = -2; i <= 2; i++) {
    for (let j = -2; j <= 2; j++) {
      const u = (i / 2) * (l / 2);
      const v = (j / 2) * (w / 2);
      h = Math.max(h, groundHeight(cx + u * c + v * s, cz - u * s + v * c));
    }
  }
  return h;
}

/** The Parthenon's size, and the floor of its platform. */
export const PARTHENON = { l: 69.5, w: 30.9, colH: 10.4, steps: 3, rise: 0.55 };
export const PARTHENON_Y = baseHeight(ACROPOLIS.x, ACROPOLIS.z, PARTHENON.l + 4, PARTHENON.w + 4, ACROPOLIS.turn);

/** The Stoa's turn (its long side runs along z, open to the west) and floor. */
export const STOA_YAW = Math.PI / 2 + PLACES.stoa.turn;
export const STOA_DEPTH = 19;
export const STOA_Y = baseHeight(PLACES.stoa.x, PLACES.stoa.z, PLACES.stoa.length, STOA_DEPTH, STOA_YAW);

/** A point in a building's own frame (x along it, z across) → world. */
function local(cx: number, cy: number, cz: number, yaw: number, x: number, y: number, z: number) {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  return new Vector3(cx + x * c + z * s, cy + y, cz - x * s + z * c);
}
function localDir(yaw: number, x: number, z: number) {
  return local(0, 0, 0, yaw, x, 0, z).normalize();
}

/** Where a chapter photo stands and which way it faces. */
export interface PhotoSpot {
  pos: Vector3;
  facing: Vector3;
}

export interface PlaceFrame {
  /** What the wide shot looks at */
  centre: Vector3;
  /** Where the wide shot is taken from */
  approach: Vector3;
  /** Spots for the chapter photos, in reading order */
  spots: PhotoSpot[];
}

/** Photo height above its ground: the photos stand on plinths at eye level. */
export const PHOTO_Y = 4.4;

/** The wide shot and the photo spots of each place. */
export const PLACE_FRAMES: Record<PlaceId, PlaceFrame> = (() => {
  const { agora, stoa, theatre } = PLACES;
  const ground = PLAIN + 0.62;

  // Agora: two stelae on the square, facing the way the camera comes in (from the temple).
  const toTemple = new Vector3(-agora.x, 0, -agora.z).normalize();
  const agoraSpots = [new Vector3(-13, 0, 4), new Vector3(12, 0, -8), new Vector3(0, 0, -20)].map((o) => ({
    pos: new Vector3(agora.x + o.x, ground + PHOTO_Y, agora.z + o.z),
    facing: toTemple.clone(),
  }));

  // Stoa: in front of the colonnade, facing the Agora.
  const stoaFacing = localDir(STOA_YAW, 0, -1);
  const stoaSpots = [-18, 16, 0].map((x) => ({
    pos: local(stoa.x, STOA_Y + 0.8 + PHOTO_Y, stoa.z, STOA_YAW, x, 0, -STOA_DEPTH / 2 - 3.5),
    facing: stoaFacing.clone(),
  }));

  // Theatre: on the stage in front of the skene, facing the seats.
  const theatreSpots = [-8, 8, 0].map((x) => ({
    pos: new Vector3(theatre.x + x, ground + 1.2 + PHOTO_Y, theatre.z + 12),
    facing: new Vector3(0, 0, -1),
  }));

  // Acropolis: before the west front of the Parthenon.
  const pFacing = localDir(ACROPOLIS.turn, -1, 0);
  const pSpots = [8, -8, 0].map((z) => ({
    pos: local(ACROPOLIS.x, PARTHENON_Y + PARTHENON.steps * PARTHENON.rise + PHOTO_Y, ACROPOLIS.z, ACROPOLIS.turn, -PARTHENON.l / 2 - 9, 0, z),
    facing: pFacing.clone(),
  }));

  return {
    agora: {
      centre: new Vector3(agora.x, ground, agora.z),
      approach: new Vector3(agora.x + 40, ground + 38, agora.z + 80),
      spots: agoraSpots,
    },
    stoa: {
      centre: local(stoa.x, STOA_Y + 5, stoa.z, STOA_YAW, 0, 0, 0),
      approach: local(stoa.x, STOA_Y + 22, stoa.z, STOA_YAW, 30, 0, -70),
      spots: stoaSpots,
    },
    theatre: {
      centre: new Vector3(theatre.x, ground + 4, theatre.z + 8),
      approach: new Vector3(theatre.x + 40, ground + 30, theatre.z - 30),
      spots: theatreSpots,
    },
    acropolis: {
      centre: new Vector3(ACROPOLIS.x, PARTHENON_Y + 8, ACROPOLIS.z),
      approach: local(ACROPOLIS.x, PARTHENON_Y + 28, ACROPOLIS.z, ACROPOLIS.turn, -110, 0, 45),
      spots: pSpots,
    },
  };
})();

/** Where the finale looks at the whole city from. */
export const OVERVIEW = { pos: new Vector3(170, 190, 60), look: new Vector3(0, PLAIN, -270) };

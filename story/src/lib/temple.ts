import { Vector3 } from "three";

/**
 * Layout of the tholos: a round, roofless temple of marble columns around
 * the bust. Shared by the scene and the camera path.
 */
export const TEMPLE = {
  ringRadius: 9,
  columnCount: 10,
  columnHeight: 12,
  columnRadius: 0.62,
  /** Top of the bust's pedestal */
  pedestalHeight: 1.9,
};

export function columnPosition(i: number, target = new Vector3()) {
  // Offset by half a step so there is an opening, not a column, facing +z.
  const a = ((i + 0.5) / TEMPLE.columnCount) * Math.PI * 2 + Math.PI / 2;
  return target.set(Math.cos(a) * TEMPLE.ringRadius, 0, Math.sin(a) * TEMPLE.ringRadius);
}

/**
 * The colonnade: a colonnade that keeps on rising above the temple, storey
 * after storey, each one turned a little further (a slow spiral).
 */
export const TUNNEL = {
  radius: 4.6,
  columnsPerStorey: 8,
  storeyHeight: 6.5,
  bottom: TEMPLE.columnHeight + 1.2,
  storeys: 20,
  /** Turn of each storey against the one below, radians */
  twist: 0.11,
  get top() {
    return this.bottom + this.storeys * this.storeyHeight;
  },
};

/** Height of the full-length Plato who flies through the tunnel. */
export const PLATO_FULL_HEIGHT = 2.3;

/** Height of the Plato herm itself (the scan), standing on the pedestal. */
export const PLATO_HEIGHT = 2.2;

/** Point the camera at when looking at the bust's face. */
export const BUST_FOCUS = new Vector3(0, TEMPLE.pedestalHeight + PLATO_HEIGHT * 0.68, 0);

/**
 * The other sculptures in the temple (museum scans, see public/models).
 * `angle` / `radius` place them on the floor around the centre (angle 90° is
 * the entrance, where the camera starts); `turn` corrects the scan's own
 * facing in degrees; `plinth` is the height of the block under it.
 */
export interface StatueSpot {
  model: string;
  angle: number;
  radius: number;
  height: number;
  plinth: number;
  turn?: number;
  /** "centre": face Plato; "entrance": face the camera coming in */
  face: "centre" | "entrance";
}

const gap = (k: number) => ((k / TEMPLE.columnCount) * 360 + 90) % 360; // between columns k-1 and k

export const STATUES: StatueSpot[] = [
  // Two more philosophers flank Plato: the Academy.
  { model: "socrates", angle: 215, radius: 4.6, height: 1.7, plinth: 1.5, turn: -30, face: "entrance" },
  { model: "aristotle", angle: 325, radius: 4.6, height: 1.9, plinth: 1.35, turn: -45, face: "entrance" },
  // Full figures stand in the gaps of the colonnade at the back.
  { model: "thalia", angle: gap(4), radius: TEMPLE.ringRadius, height: 3.2, plinth: 1.1, face: "centre" },
  { model: "discobolus", angle: gap(5), radius: TEMPLE.ringRadius, height: 3.8, plinth: 1.1, face: "centre" },
  { model: "caryatid", angle: gap(6), radius: TEMPLE.ringRadius, height: 4.4, plinth: 1.1, face: "centre" },
];

/** Where a statue stands and which way it faces (shared by the scene and the camera). */
export function statuePlacement(spot: StatueSpot) {
  const a = (spot.angle * Math.PI) / 180;
  const x = Math.cos(a) * spot.radius;
  const z = Math.sin(a) * spot.radius;
  const yaw = spot.face === "centre" ? Math.atan2(-x, -z) : Math.atan2(-x, 14 - z);
  const facing = new Vector3(Math.sin(yaw), 0, Math.cos(yaw));
  /** Roughly the face of a bust, or the chest of a full figure */
  const focus = new Vector3(x, spot.plinth + spot.height * (spot.height < 2.5 ? 0.72 : 0.62), z);
  return { x, z, yaw, facing, focus };
}

export const statue = (model: string) => statuePlacement(STATUES.find((s) => s.model === model)!);

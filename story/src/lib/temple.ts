import { Vector3 } from "three";
import HALL_DATA from "./hall.json";

/**
 * The rotunda of the philosophers: a domed hall lit by fire at night, built
 * and lit in Blender (see the `hall` scripts) and baked into textures. This
 * file is its layout as the scene and the camera path need it; the numbers
 * come from the bake (hall.json), so the two always match.
 *
 * Plato's pedestal stands in the centre; the door to the next hall is at
 * -z, the camera comes in from +z.
 */
export const HALL = HALL_DATA;

export const TEMPLE = {
  /** Inner radius of the drum */
  radius: HALL.R,
  /** Height of the drum wall; the dome springs above it */
  wallHeight: HALL.wall,
  /** Top of the dome, where the oculus opens to the sky */
  domeTop: HALL.domeZ + HALL.R,
  oculus: HALL.oculus,
  /** Top of the bust's pedestal */
  pedestalHeight: HALL.plato.pos[1],
};

/**
 * The colonnade: it rises above the dome, storey after storey, each one
 * turned a little further (a slow spiral). Plato flies up into it through
 * the oculus.
 */
export const TUNNEL = {
  radius: 4.6,
  columnsPerStorey: 8,
  storeyHeight: 6.5,
  bottom: TEMPLE.domeTop + 1.5,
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
export const PLATO_HEIGHT = HALL.plato.height;

/** Point the camera at when looking at the bust's face. */
export const BUST_FOCUS = new Vector3(0, TEMPLE.pedestalHeight + PLATO_HEIGHT * 0.68, 0);

/** The fires in the braziers (two of them flank Plato). */
export const FIRES = HALL.fires.map(([x, y, z]) => new Vector3(x, y, z));

/**
 * The sculptures in the niches of the drum (baked into the hall). Only
 * those inside the rotunda; the one glimpsed down the passage is scenery.
 */
const IN_HALL = HALL.statues.filter((s) => Math.hypot(s.pos[0], s.pos[2]) < HALL.R + 1);

/** Where a statue stands, which way it faces (the centre) and where its face is. */
export function statue(model: string) {
  const s = IN_HALL.find((x) => x.model === model)!;
  const [x, base, z] = s.pos;
  const height = s.top - base;
  const facing = new Vector3(-x, 0, -z).normalize();
  /** Roughly the face of a bust, or the chest of a full figure */
  const focus = new Vector3(x, height < 1.2 ? s.top - 0.3 : base + height * 0.62, z);
  return { x, z, facing, focus };
}

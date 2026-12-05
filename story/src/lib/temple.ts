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
  /** Index of the column the camera rises along */
  ascentColumn: 2,
};

export function columnPosition(i: number, target = new Vector3()) {
  // Offset by half a step so there is an opening, not a column, facing +z.
  const a = ((i + 0.5) / TEMPLE.columnCount) * Math.PI * 2 + Math.PI / 2;
  return target.set(Math.cos(a) * TEMPLE.ringRadius, 0, Math.sin(a) * TEMPLE.ringRadius);
}

/** Point the camera at when looking at the bust's face. */
export const BUST_FOCUS = new Vector3(0, TEMPLE.pedestalHeight + 1.45, 0);

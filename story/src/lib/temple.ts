import { Vector3 } from "three";
import HALL_DATA from "./hall.json";

export const HALL = HALL_DATA;

export const TEMPLE = {
  radius: HALL.R,
  wallHeight: HALL.wall,
  domeTop: HALL.domeZ + HALL.R,
  oculus: HALL.oculus,
  pedestalHeight: HALL.plato.pos[1],
};

export const TUNNEL = {
  radius: 4.6,
  columnsPerStorey: 8,
  storeyHeight: 6.5,
  bottom: TEMPLE.domeTop + 1.5,
  storeys: 20,
  twist: 0.11,
  get top() {
    return this.bottom + this.storeys * this.storeyHeight;
  },
};

export const PLATO_FULL_HEIGHT = 2.3;

export const PLATO_HEIGHT = HALL.plato.height;

export const BUST_FOCUS = new Vector3(0, TEMPLE.pedestalHeight + PLATO_HEIGHT * 0.68, 0);

export const FIRES = HALL.fires.map(([x, y, z]) => new Vector3(x, y, z));

const IN_HALL = HALL.statues.filter((s) => Math.hypot(s.pos[0], s.pos[2]) < HALL.R + 1);

// the Discobolus at the end of the passage, seen through the door
export function passageStatue() {
  const s = HALL.statues.find((x) => Math.hypot(x.pos[0], x.pos[2]) >= HALL.R + 1)!;
  const [x, base, z] = s.pos;
  return { x, z, focus: new Vector3(x, base + (s.top - base) * 0.62, z) };
}

export function statue(model: string) {
  const s = IN_HALL.find((x) => x.model === model)!;
  const [x, base, z] = s.pos;
  const height = s.top - base;
  const facing = new Vector3(-x, 0, -z).normalize();
  const focus = new Vector3(x, height < 1.2 ? s.top - 0.3 : base + height * 0.62, z);
  return { x, z, facing, focus };
}

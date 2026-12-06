import { Vector3 } from "three";

/** Direction the light of the (unseen) sun comes from, shared by all worlds. */
export const SUN_DIR = new Vector3(1, 0.35, 0.55).normalize();

/** The low evening sun over the temple: from the right and a little in front, about 13° up. */
export const SUNSET_DIR = new Vector3(1, 0.26, 0.35).normalize();

/** Where the sun is now: SUNSET_DIR, sinking under the horizon as night falls (see Atmosphere). */
export const SUN_NOW = SUNSET_DIR.clone();

/** Sink the sun for a nightfall of d (0..1). */
export function setSunFor(d: number) {
  SUN_NOW.copy(SUNSET_DIR);
  SUN_NOW.y = SUNSET_DIR.y - d * 0.42;
  SUN_NOW.normalize();
}

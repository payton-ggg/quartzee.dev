import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import { MathUtils, PointLight, Quaternion, Vector3 } from "three";
import { LAST_S, S_DOORS, S_EXIT, S_RISE, assemble, flight, smooth } from "@/lib/path";
import { BASE } from "@/lib/enfilade";
import { useStory } from "@/lib/store";
import { PLATO_FULL_HEIGHT, TEMPLE } from "@/lib/temple";
import { useShardScan } from "./Statues";

/** How far ahead of the camera he floats, in world units. */
const AHEAD = 3.4;

/** His middle when he stands on the pedestal (he turns about his middle, not his feet). */
const standCentre = new Vector3(0, TEMPLE.pedestalHeight + PLATO_FULL_HEIGHT / 2, 0);
const standQuat = new Quaternion();
const flyCentre = new Vector3();
const centre = new Vector3();
const axisY = new Vector3();
const flyQuat = new Quaternion();
const fwd = new Vector3();
const up = new Vector3();
const wobble = new Quaternion();
const e = new Vector3();
const hallCentre = new Vector3();
const hallQuat = new Quaternion();
const yaw = new Vector3(0, 1, 0);

/**
 * Plato in full: he forms out of the bust's shards on the pedestal, lifts
 * off and floats weightless just ahead of the camera all the way up the
 * tunnel, facing it and slowly swaying, like a diver in open water. In the
 * halls he leads the way down the middle, a few steps ahead, upright and
 * turned back to us (so he never stands in front of a niche); at the end he
 * drifts out through the doors into the dawn.
 */
export function FlyingPlato() {
  const plato = useShardScan("plato_full", PLATO_FULL_HEIGHT, 2.6);
  const light = useRef<PointLight>(null);
  const tmp = useMemo(() => ({ q: new Quaternion() }), []);

  useFrame(({ camera, clock }) => {
    const s = useStory.getState().s;
    const formed = assemble(s);
    const h = plato.holder;
    h.visible = formed > 0.001;
    if (light.current) light.current.intensity = 0;
    if (!h.visible) return;
    plato.uniforms.uShatter.value = 1 - formed;
    for (const m of plato.meshes) m.castShadow = formed === 1;

    const f = flight(s);
    const hall = smooth(S_EXIT + 0.15, S_RISE + 0.2, s);
    const release = smooth(S_DOORS - 0.3, LAST_S, s);
    const t = clock.elapsedTime;
    camera.getWorldDirection(fwd);
    up.set(0, 1, 0).applyQuaternion(camera.quaternion);

    flyCentre.copy(camera.position).addScaledVector(fwd, AHEAD);
    flyCentre.addScaledVector(up, Math.sin(t * 0.5) * 0.12);
    e.set(Math.sin(t * 0.21) * 0.25, Math.sin(t * 0.17 + 1) * 0.5, Math.sin(t * 0.13) * 0.4);
    wobble.setFromAxisAngle(fwd, e.z);
    flyQuat.copy(camera.quaternion);
    tmp.q.setFromAxisAngle(up, e.y);
    flyQuat.premultiply(tmp.q).premultiply(wobble);
    tmp.q.setFromAxisAngle(new Vector3(1, 0, 0).applyQuaternion(camera.quaternion), e.x);
    flyQuat.premultiply(tmp.q);

    hallCentre.set(0.9 + Math.sin(t * 0.21) * 0.25, BASE + 1.7 + Math.sin(t * 0.5) * 0.1, camera.position.z - 8.5 - release * 26);
    hallQuat.setFromAxisAngle(yaw, Math.sin(t * 0.17) * 0.18);
    flyCentre.lerp(hallCentre, hall);
    flyQuat.slerp(hallQuat, hall);

    h.quaternion.slerpQuaternions(standQuat, flyQuat, f);
    centre.lerpVectors(standCentre, flyCentre, f);
    // The model's origin is at his feet: step down from the centre along his own axis.
    axisY.set(0, 1, 0).applyQuaternion(h.quaternion);
    h.position.copy(centre).addScaledVector(axisY, -PLATO_FULL_HEIGHT / 2);
    h.visible = release < 0.98;
    plato.uniforms.uRim.value = 0.15 + f * 0.55;

    // A soft light rides with the camera so his front (facing down the
    // tunnel, away from the sun) still reads.
    if (light.current) {
      light.current.position.copy(camera.position).addScaledVector(up, 1.5);
      light.current.intensity = f * MathUtils.lerp(28, 5, hall) * (1 - release);
    }
  });

  return (
    <>
      <primitive object={plato.holder} />
      <pointLight ref={light} intensity={0} distance={40} decay={1.6} color="#fff6e8" />
    </>
  );
}

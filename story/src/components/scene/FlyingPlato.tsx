import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import { MathUtils, PointLight, Quaternion, Vector3 } from "three";
import { S_EXIT, S_SKY, assemble, darkness, flight, smooth } from "@/lib/path";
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

/**
 * Plato in full: he forms out of the bust's shards on the pedestal, lifts
 * off and floats weightless just ahead of the camera all the way up the
 * tunnel, facing it and slowly swaying, like a diver in open water. At the
 * mouth of the tunnel he drifts on ahead, towards the first world.
 */
export function FlyingPlato() {
  const plato = useShardScan("plato_full", PLATO_FULL_HEIGHT, 0.012, 2.6);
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
    // Kintsugi: he keeps the gold seams of the shards he was made from; they
    // burn bright as he forms, then settle. The rim light grows in the dark tunnel.
    plato.uniforms.uCrack.value = 1;
    plato.uniforms.uGlow.value = 0.7 + (1 - formed) * 0.8;
    for (const m of plato.meshes) m.castShadow = formed === 1;

    const f = flight(s);
    const release = smooth(S_EXIT - 0.1, S_SKY + 0.4, s); // he leaves us at the mouth
    const t = clock.elapsedTime;
    camera.getWorldDirection(fwd);
    up.set(0, 1, 0).applyQuaternion(camera.quaternion);

    // Facing the camera, upright in the frame, centred on his middle.
    const ahead = AHEAD + release * release * 380;
    flyCentre.copy(camera.position).addScaledVector(fwd, ahead);
    // A slow drift around the centre of the frame.
    flyCentre.addScaledVector(up, Math.sin(t * 0.5) * 0.12);
    e.set(Math.sin(t * 0.21) * 0.25, Math.sin(t * 0.17 + 1) * 0.5, Math.sin(t * 0.13) * 0.4);
    wobble.setFromAxisAngle(fwd, e.z);
    flyQuat.copy(camera.quaternion);
    tmp.q.setFromAxisAngle(up, e.y);
    flyQuat.premultiply(tmp.q).premultiply(wobble);
    tmp.q.setFromAxisAngle(new Vector3(1, 0, 0).applyQuaternion(camera.quaternion), e.x);
    flyQuat.premultiply(tmp.q);

    h.quaternion.slerpQuaternions(standQuat, flyQuat, f);
    centre.lerpVectors(standCentre, flyCentre, f);
    // The model's origin is at his feet: step down from the centre along his own axis.
    axisY.set(0, 1, 0).applyQuaternion(h.quaternion);
    h.position.copy(centre).addScaledVector(axisY, -PLATO_FULL_HEIGHT / 2);
    h.visible = release < 0.995;
    plato.uniforms.uRim.value = 0.15 + f * 0.55;

    // A soft light rides with the camera so his front (facing down the
    // tunnel, away from the sun) still reads.
    if (light.current) {
      light.current.position.copy(camera.position).addScaledVector(up, 1.5);
      light.current.intensity = f * MathUtils.lerp(28, 60, darkness(s));
    }
  });

  return (
    <>
      <primitive object={plato.holder} />
      <pointLight ref={light} intensity={0} distance={40} decay={1.6} color="#fff6e8" />
    </>
  );
}

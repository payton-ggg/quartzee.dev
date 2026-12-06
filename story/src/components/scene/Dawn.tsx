import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import { Color, MathUtils, Mesh, MeshBasicMaterial, PerspectiveCamera } from "three";
import { dawnLight } from "@/lib/path";
import { useStory } from "@/lib/store";

const DIST = 0.4;

/** The dawn through the open doors, filling the screen as the camera walks out into it. */
export function Dawn() {
  const mesh = useRef<Mesh>(null);
  const mat = useMemo(
    () =>
      new MeshBasicMaterial({
        color: new Color("#fff1dc"),
        transparent: true,
        depthTest: false,
        depthWrite: false,
        toneMapped: false,
        fog: false,
      }),
    [],
  );
  useFrame(({ camera }) => {
    const m = mesh.current;
    if (!m) return;
    const a = Math.pow(dawnLight(useStory.getState().s), 1.6) * 0.96;
    m.visible = a > 0.002;
    if (!m.visible) return;
    mat.opacity = a;
    const cam = camera as PerspectiveCamera;
    const h = 2 * DIST * Math.tan(MathUtils.degToRad(cam.fov / 2)) * 1.1;
    m.scale.set(h * cam.aspect, h, 1);
    m.position.copy(cam.position);
    m.quaternion.copy(cam.quaternion);
    m.translateZ(-DIST);
  });
  return (
    <mesh ref={mesh} material={mat} renderOrder={1000} frustumCulled={false} visible={false}>
      <planeGeometry args={[1, 1]} />
    </mesh>
  );
}

import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import { MathUtils, Mesh, MeshBasicMaterial, PerspectiveCamera } from "three";
import { CHAPTERS } from "@/content";
import { splice } from "@/lib/path";
import { useStory } from "@/lib/store";
import { photoTexture } from "./photo";

const DIST = 0.5;

/**
 * Full-screen photo veil in front of the camera: the "splice" that cuts from
 * one world to the next through the last photo of the first (see splice()).
 */
export function Splice() {
  const mesh = useRef<Mesh>(null);
  const mat = useMemo(
    () => new MeshBasicMaterial({ transparent: true, depthTest: false, depthWrite: false, toneMapped: false }),
    [],
  );

  useFrame(({ camera }) => {
    const m = mesh.current;
    if (!m) return;
    const { chapter, amount, t } = splice(useStory.getState().s);
    m.visible = amount > 0.002;
    if (!m.visible) return;
    const { chapter: c } = CHAPTERS[chapter];
    const tex = photoTexture(c, chapter);
    if (mat.map !== tex) {
      mat.map = tex;
      mat.needsUpdate = true;
    }
    mat.opacity = amount;
    // Cover the whole frame (cropping the 4:5 print), with a slow push-in.
    const cam = camera as PerspectiveCamera;
    const h = 2 * DIST * Math.tan(MathUtils.degToRad(cam.fov / 2));
    const cover = Math.max(h, (h * cam.aspect) / 0.8) * MathUtils.lerp(1.02, 1.18, t);
    m.scale.set(cover * 0.8, cover, 1);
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

"use client";

import { useGLTF } from "@react-three/drei";
import { useMemo } from "react";
import { Box3, Mesh, type Material, Vector3 } from "three";
import { TEMPLE } from "@/lib/temple";

/**
 * The bust of Plato on a herm pedestal.
 *
 * PLACEHOLDER MODEL: /models/bust-placeholder.glb is the "Lee Perry-Smith"
 * head scan by Infinite-Realities (CC BY 3.0), used only to block out the
 * composition. Replace it with a scan of Plato's portrait, e.g. the Vienna
 * herm from Scan The World, exported as /models/plato.glb.
 */
export const BUST_MODEL = "/models/bust-placeholder.glb";
const HEAD_HEIGHT = 2.4;

export function Bust({ material }: { material: Material }) {
  const { scene } = useGLTF(BUST_MODEL);

  const head = useMemo(() => {
    const root = scene.clone(true);
    root.traverse((o) => {
      if ((o as Mesh).isMesh) {
        const m = o as Mesh;
        m.material = material;
        m.castShadow = true;
        m.receiveShadow = true;
      }
    });
    // Normalise whatever model is used to a fixed height on the pedestal.
    const box = new Box3().setFromObject(root);
    const size = box.getSize(new Vector3());
    const s = HEAD_HEIGHT / size.y;
    root.scale.setScalar(s);
    const centre = box.getCenter(new Vector3()).multiplyScalar(s);
    root.position.set(-centre.x, TEMPLE.pedestalHeight - box.min.y * s, -centre.z);
    return root;
  }, [scene, material]);

  return (
    <group>
      {/* Herm pedestal with a small cornice */}
      <mesh position-y={TEMPLE.pedestalHeight / 2 - 0.3} material={material} castShadow receiveShadow>
        <boxGeometry args={[0.95, TEMPLE.pedestalHeight + 0.6, 0.95]} />
      </mesh>
      <mesh position-y={TEMPLE.pedestalHeight + 0.04} material={material} castShadow receiveShadow>
        <boxGeometry args={[1.15, 0.12, 1.15]} />
      </mesh>
      <primitive object={head} />
    </group>
  );
}

useGLTF.preload(BUST_MODEL);

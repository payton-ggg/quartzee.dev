import { useGLTF } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useMemo } from "react";
import { Box3, Group, Mesh, Vector3 } from "three";
import { shatter } from "@/lib/path";
import { useStory } from "@/lib/store";
import { PLATO_HEIGHT, TEMPLE } from "@/lib/temple";
import { statueMarble } from "./marble";
import { shardGeometry, withShards } from "./shards";

/*
 * Museum scans from Sketchfab, decimated and meshopt-compressed (credits in
 * README). The statues in the niches are baked into the hall (see Hall);
 * the ones here are live because they move: the bust and the flying Plato.
 */
const url = (name: string) => `/models/${name}.glb`;

/**
 * A scan that can shatter: its own marble material, the mesh split into
 * shards (see shards.ts). `spread` is in world units.
 */
export function useShardScan(name: string, height: number, spread: number) {
  const { scene } = useGLTF(url(name));
  return useMemo(() => {
    const material = statueMarble(3, 0.35);
    const uniforms = withShards(material, name);
    const root = scene.clone(true) as Group;
    const meshes: Mesh[] = [];
    root.traverse((o) => {
      const m = o as Mesh;
      if (m.isMesh) meshes.push(m);
    });
    root.updateMatrixWorld(true);
    const box = new Box3().setFromObject(root);
    const s = height / (box.max.y - box.min.y);
    const c = box.getCenter(new Vector3());
    const holder = new Group();
    root.position.set(-c.x, -box.min.y, -c.z);
    holder.add(root);
    holder.scale.setScalar(s);
    holder.updateMatrixWorld(true);
    const ws = new Vector3();
    meshes.forEach((m, i) => {
      const k = m.getWorldScale(ws).x; // mesh units → world units
      const geometry = shardGeometry(m.geometry, i + 1);
      m.geometry = geometry;
      m.material = material;
      m.castShadow = true;
      m.receiveShadow = true;
      m.frustumCulled = false; // shards leave the original bounds
      geometry.boundingBox!.getCenter(uniforms.uOrigin.value);
      uniforms.uSpread.value = spread / k;
    });
    return { holder, uniforms, meshes };
  }, [scene, name, height, spread]);
}

/**
 * Plato on his pedestal in the centre of the rotunda (the pedestal is part of
 * the baked hall); the bust shatters as he takes flight.
 */
export function Plato() {
  const herm = useShardScan("plato", PLATO_HEIGHT, 3.2);
  useFrame(() => {
    const s = useStory.getState().s;
    const t = shatter(s);
    herm.uniforms.uShatter.value = t;
    herm.holder.visible = t < 0.999;
    // The shadow pass draws the unshattered shape, so drop it once he breaks.
    for (const m of herm.meshes) m.castShadow = t === 0;
  });
  return <primitive object={herm.holder} position-y={TEMPLE.pedestalHeight} />;
}

useGLTF.preload(url("plato"));
useGLTF.preload(url("plato_full"));

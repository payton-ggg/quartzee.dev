import { useGLTF } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useMemo } from "react";
import { Box3, Group, type Material, Mesh, Vector3 } from "three";
import { crack, shatter } from "@/lib/path";
import { useStory } from "@/lib/store";
import { PLATO_HEIGHT, STATUES, TEMPLE, statuePlacement, type StatueSpot } from "@/lib/temple";
import { statueMarble } from "./marble";
import { shardGeometry, withShards } from "./shards";

/*
 * Museum scans from Sketchfab, decimated and meshopt-compressed (credits in
 * README). Textures are stripped: every scan wears the same marble.
 */
const url = (name: string) => `/models/${name}.glb`;

/** A scan normalised to a height, standing on the origin, facing +z. */
function useScan(name: string, height: number, material: Material, turnDeg = 0) {
  const { scene } = useGLTF(url(name));
  return useMemo(() => {
    const root = scene.clone(true) as Group;
    root.traverse((o) => {
      const m = o as Mesh;
      if (m.isMesh) {
        m.material = material;
        m.castShadow = true;
        m.receiveShadow = true;
      }
    });
    root.rotation.y = (turnDeg * Math.PI) / 180;
    root.updateMatrixWorld(true);
    const box = new Box3().setFromObject(root);
    const s = height / (box.max.y - box.min.y);
    const c = box.getCenter(new Vector3());
    const holder = new Group();
    root.position.set(-c.x, -box.min.y, -c.z);
    holder.add(root);
    holder.scale.setScalar(s);
    return holder;
  }, [scene, material, height, turnDeg]);
}

/**
 * A scan that can shatter (kintsugi): its own marble material, the mesh
 * split into shards with gold cracks between them (see shards.ts).
 * `crackWidth` and `spread` are in world units.
 */
export function useShardScan(name: string, height: number, crackWidth: number, spread: number) {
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
      const { geometry, seeds } = shardGeometry(m.geometry, i + 1);
      m.geometry = geometry;
      m.material = material;
      m.castShadow = true;
      m.receiveShadow = true;
      m.frustumCulled = false; // shards leave the original bounds
      // (the scans are one mesh each, so one set of seeds per material is enough)
      uniforms.uSeeds.value = seeds;
      geometry.boundingBox!.getCenter(uniforms.uOrigin.value);
      uniforms.uSpread.value = spread / k;
      uniforms.uCrackWidth.value = crackWidth / k;
    });
    return { holder, uniforms, meshes };
  }, [scene, name, height, crackWidth, spread]);
}

function Plinth({ height, width, material }: { height: number; width: number; material: Material }) {
  return (
    <>
      <mesh position-y={height / 2} material={material} castShadow receiveShadow>
        <boxGeometry args={[width, height, width]} />
      </mesh>
      <mesh position-y={height - 0.05} material={material} castShadow receiveShadow>
        <boxGeometry args={[width * 1.12, 0.1, width * 1.12]} />
      </mesh>
    </>
  );
}

/** Plato at the centre of the temple, on a tall pedestal; the bust shatters as he takes flight. */
export function Plato({ plinth }: { plinth: Material }) {
  const herm = useShardScan("plato", PLATO_HEIGHT, 0.02, 3.2);
  useFrame(() => {
    const s = useStory.getState().s;
    const t = shatter(s);
    // Gold cracks run over him, glowing hotter just before he breaks.
    const c = crack(s);
    herm.uniforms.uCrack.value = c;
    herm.uniforms.uGlow.value = 0.5 + c * 0.9;
    herm.uniforms.uShatter.value = t;
    herm.holder.visible = t < 0.999;
    // The shadow pass draws the unshattered shape, so drop it once he breaks.
    for (const m of herm.meshes) m.castShadow = t === 0;
  });
  return (
    <group>
      <group position-y={-0.6}>
        <Plinth height={TEMPLE.pedestalHeight + 0.6} width={1.05} material={plinth} />
      </group>
      <primitive object={herm.holder} position-y={TEMPLE.pedestalHeight} />
    </group>
  );
}

function Statue({ spot, stone, plinth }: { spot: StatueSpot; stone: Material; plinth: Material }) {
  const model = useScan(spot.model, spot.height, stone, spot.turn);
  const { x, z, yaw } = statuePlacement(spot);
  return (
    <group position={[x, -0.6, z]} rotation-y={yaw}>
      <Plinth height={spot.plinth + 0.6} width={spot.height * 0.42} material={plinth} />
      <primitive object={model} position-y={spot.plinth + 0.6} />
    </group>
  );
}

export function Statues({ stone, plinth }: { stone: Material; plinth: Material }) {
  return (
    <>
      <Plato plinth={plinth} />
      {STATUES.map((spot) => (
        <Statue key={spot.model} spot={spot} stone={stone} plinth={plinth} />
      ))}
    </>
  );
}

useGLTF.preload(url("plato"));
useGLTF.preload(url("plato_full"));
STATUES.forEach((s) => useGLTF.preload(url(s.model)));

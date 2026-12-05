import { useGLTF } from "@react-three/drei";
import { useMemo } from "react";
import { Box3, Group, type Material, Mesh, Vector3 } from "three";
import { PLATO_HEIGHT, STATUES, TEMPLE, type StatueSpot } from "@/lib/temple";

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

/** Plato at the centre of the temple, on a tall pedestal. */
export function Plato({ stone, plinth }: { stone: Material; plinth: Material }) {
  const herm = useScan("plato", PLATO_HEIGHT, stone);
  return (
    <group>
      <group position-y={-0.6}>
        <Plinth height={TEMPLE.pedestalHeight + 0.6} width={1.05} material={plinth} />
      </group>
      <primitive object={herm} position-y={TEMPLE.pedestalHeight} />
    </group>
  );
}

function Statue({ spot, stone, plinth }: { spot: StatueSpot; stone: Material; plinth: Material }) {
  const model = useScan(spot.model, spot.height, stone, spot.turn);
  const a = (spot.angle * Math.PI) / 180;
  const x = Math.cos(a) * spot.radius;
  const z = Math.sin(a) * spot.radius;
  const yaw = spot.face === "centre" ? Math.atan2(-x, -z) : Math.atan2(-x, 14 - z);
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
      <Plato stone={stone} plinth={plinth} />
      {STATUES.map((spot) => (
        <Statue key={spot.model} spot={spot} stone={stone} plinth={plinth} />
      ))}
    </>
  );
}

useGLTF.preload(url("plato"));
STATUES.forEach((s) => useGLTF.preload(url(s.model)));

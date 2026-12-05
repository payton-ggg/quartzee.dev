import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import { useGLTF } from "@react-three/drei";
import { BoxGeometry, BufferAttribute, BufferGeometry, Group, Mesh, MeshStandardMaterial, Vector3 } from "three";
import { scatter } from "@/lib/path";
import { useStory } from "@/lib/store";
import { TEMPLE, columnPosition } from "@/lib/temple";
import { marbleTexture, statueMarble } from "./marble";
import { Statues } from "./Statues";

const H = TEMPLE.columnHeight;
const R = TEMPLE.columnRadius;

/** The scanned Ionic column, scaled to the temple's column height (one shared geometry). */
function useColumnGeometry() {
  const { scene } = useGLTF("/models/column.glb");
  return useMemo(() => {
    let geo: BufferGeometry | null = null;
    scene.updateMatrixWorld(true);
    scene.traverse((o) => {
      const m = o as Mesh;
      if (m.isMesh && !geo) {
        // The scan is quantized (int16): copy positions out as floats before transforming.
        const src = m.geometry.getAttribute("position");
        const f = new Float32Array(src.count * 3);
        for (let i = 0; i < src.count; i++) for (let k = 0; k < 3; k++) f[i * 3 + k] = src.getComponent(i, k);
        geo = new BufferGeometry();
        geo.setAttribute("position", new BufferAttribute(f, 3));
        if (m.geometry.index) geo.setIndex(m.geometry.index.clone());
        geo.applyMatrix4(m.matrixWorld);
      }
    });
    const g = geo! as BufferGeometry;
    g.computeBoundingBox();
    const b = g.boundingBox!;
    const s = H / (b.max.y - b.min.y);
    g.translate(-(b.min.x + b.max.x) / 2, -b.min.y, -(b.min.z + b.max.z) / 2);
    g.scale(s, s, s);
    g.computeVertexNormals();
    return g;
  }, [scene]);
}
useGLTF.preload("/models/column.glb");

/** Pseudo-random but stable per index. */
const rand = (i: number, k: number) => {
  const x = Math.sin(i * 91.7 + k * 13.3) * 43758.5453;
  return x - Math.floor(x);
};

export function Temple() {
  const columns = useRef<Group[]>([]);
  const lintels = useRef<Group[]>([]);

  const columnGeo = useColumnGeometry();
  const { marble, stone, floorMat, lintelGeo } = useMemo(() => {
    const map = marbleTexture(1);
    const marble = new MeshStandardMaterial({ map, roughness: 0.42, metalness: 0 });
    const floorTex = marbleTexture(2).clone();
    floorTex.repeat.set(6, 6);
    floorTex.needsUpdate = true;
    const floorMat = new MeshStandardMaterial({ map: floorTex, roughness: 0.22, metalness: 0 });
    const stone = statueMarble(3, 0.35);
    // Lintel spanning two neighbouring columns.
    const span = 2 * TEMPLE.ringRadius * Math.sin(Math.PI / TEMPLE.columnCount);
    const lintelGeo = new BoxGeometry(span + R * 2.2, 0.95, R * 3.2);
    return { marble, stone, floorMat, lintelGeo };
  }, []);

  const colPos = useMemo(
    () => Array.from({ length: TEMPLE.columnCount }, (_, i) => columnPosition(i)),
    [],
  );

  useFrame(() => {
    const f = scatter(useStory.getState().s);
    const e = f * f; // ease-in: they start slowly, then fly
    colPos.forEach((p, i) => {
      const g = columns.current[i];
      if (!g) return;
      const out = p.clone().normalize();
      g.position.copy(p).addScaledVector(out, e * (35 + rand(i, 1) * 45));
      g.position.y += e * (45 + rand(i, 2) * 70);
      g.rotation.set(
        e * (rand(i, 3) - 0.5) * 3,
        e * (rand(i, 4) - 0.5) * 2,
        e * (rand(i, 5) - 0.5) * 3,
      );
      const l = lintels.current[i];
      if (!l) return;
      const a = ((i + 1) / TEMPLE.columnCount) * Math.PI * 2 + Math.PI / 2;
      const mid = new Vector3(Math.cos(a), 0, Math.sin(a));
      const rr = TEMPLE.ringRadius * Math.cos(Math.PI / TEMPLE.columnCount);
      l.position.copy(mid).multiplyScalar(rr + e * (40 + rand(i, 6) * 50));
      l.position.y = H + 0.475 + e * (60 + rand(i, 7) * 80);
      l.rotation.set(e * (rand(i, 8) - 0.5) * 4, -a + Math.PI / 2, e * (rand(i, 9) - 0.5) * 4);
    });
  });

  return (
    <group>
      {/* Ground: a vast polished marble floor that fades into the haze */}
      <mesh rotation-x={-Math.PI / 2} position-y={-0.6} material={floorMat} receiveShadow>
        <circleGeometry args={[220, 96]} />
      </mesh>

      {/* Stylobate: three stepped platforms */}
      {[0, 1, 2].map((step) => (
        <mesh
          key={step}
          position-y={-0.6 + 0.2 * step + 0.1}
          material={marble}
          castShadow
          receiveShadow
        >
          <cylinderGeometry
            args={[TEMPLE.ringRadius + 2.6 - step * 0.9, TEMPLE.ringRadius + 2.6 - step * 0.9, 0.2, 96]}
          />
        </mesh>
      ))}

      {colPos.map((p, i) => (
        <group
          key={i}
          position={p}
          ref={(el) => {
            if (el) columns.current[i] = el;
          }}
        >
          <mesh geometry={columnGeo} material={stone} castShadow receiveShadow />
        </group>
      ))}

      {colPos.map((_, i) => (
        <group
          key={`l${i}`}
          ref={(el) => {
            if (el) lintels.current[i] = el;
          }}
        >
          <mesh geometry={lintelGeo} material={stone} castShadow receiveShadow />
        </group>
      ))}

      <Statues stone={stone} plinth={stone} />
    </group>
  );
}

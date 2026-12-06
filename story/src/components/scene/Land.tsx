import { useMemo } from "react";
import { BufferAttribute, Color, MeshStandardMaterial, PlaneGeometry } from "three";
import { CITY, SEA, fbm, groundHeight } from "@/lib/city";

const GRASS = new Color("#8f8a6a"); // dry summer grass, olive
const EARTH = new Color("#7d6c58");
const ROCK = new Color("#a39a8c"); // pale limestone
const SAND = new Color("#c9b898");

/**
 * The terrain: one grid, dense near the city and the temple and coarse out
 * at the mountains (the grid is stretched towards its edges).
 */
function terrainGeometry() {
  const N = 420;
  const L = 1700; // half-size
  const g = new PlaneGeometry(2, 2, N, N);
  g.rotateX(-Math.PI / 2);
  const pos = g.getAttribute("position");
  const colors = new Float32Array(pos.count * 3);
  const c = new Color();
  // Centre the dense part between the temple and the city.
  const cx = CITY.x * 0.5;
  const cz = CITY.y * 0.5;
  const stretch = (u: number) => L * (0.28 * u + 0.72 * u * u * u);
  for (let i = 0; i < pos.count; i++) {
    const x = cx + stretch(pos.getX(i));
    const z = cz + stretch(pos.getZ(i));
    const y = groundHeight(x, z);
    pos.setXYZ(i, x, y, z);
  }
  g.computeVertexNormals();
  const nrm = g.getAttribute("normal");
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const slope = 1 - nrm.getY(i);
    c.copy(GRASS).lerp(EARTH, clamp01(0.5 + fbm(x / 70, z / 70, 3) * 0.9));
    c.lerp(ROCK, clamp01((slope - 0.08) * 6));
    c.lerp(SAND, clamp01((SEA + 4 - y) / 3));
    c.toArray(colors, i * 3);
  }
  g.setAttribute("color", new BufferAttribute(colors, 3));
  g.computeBoundingSphere();
  return g;
}

function clamp01(x: number) {
  return Math.min(Math.max(x, 0), 1);
}

/** Hills, the plain, the mountains and the sea around the temple. */
export function Land() {
  const { geometry, ground, sea } = useMemo(
    () => ({
      geometry: terrainGeometry(),
      ground: new MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0 }),
      // Low roughness: the low sun lays a path of light across the water.
      sea: new MeshStandardMaterial({ color: "#59626b", roughness: 0.32, metalness: 0.1 }),
    }),
    [],
  );
  return (
    <group>
      <mesh geometry={geometry} material={ground} receiveShadow />
      <mesh material={sea} rotation-x={-Math.PI / 2} position-y={SEA}>
        <planeGeometry args={[9000, 9000]} />
      </mesh>
    </group>
  );
}

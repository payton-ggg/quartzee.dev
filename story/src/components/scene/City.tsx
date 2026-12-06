import { useLayoutEffect, useMemo, useRef } from "react";
import {
  BoxGeometry,
  ConeGeometry,
  Color,
  IcosahedronGeometry,
  InstancedMesh,
  MeshStandardMaterial,
  Object3D,
} from "three";
import { CITY, buildable, fbm, groundHeight } from "@/lib/city";

/** Small deterministic PRNG so the city is the same on every load. */
function mulberry32(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface House {
  x: number;
  y: number;
  z: number;
  w: number;
  d: number;
  h: number;
  turn: number;
}

/**
 * Houses on a loose grid of blocks, denser at the centre, thinning out
 * towards the fields; the grid bends a little from quarter to quarter.
 */
function layoutHouses() {
  const rand = mulberry32(11);
  const houses: House[] = [];
  const cell = 7.5;
  const R = 190;
  for (let gx = -R; gx <= R; gx += cell) {
    for (let gz = -R; gz <= R; gz += cell) {
      // Every fourth row and column is a street.
      if (Math.round(gx / cell) % 5 === 0 || Math.round(gz / cell) % 6 === 0) continue;
      const turn = fbm(gx / 200, gz / 200, 2) * 0.5;
      const c = Math.cos(turn);
      const s = Math.sin(turn);
      const x = CITY.x + gx * c - gz * s + (rand() - 0.5) * 2;
      const z = CITY.y + gx * s + gz * c + (rand() - 0.5) * 2;
      const r = Math.hypot(x - CITY.x, (z - CITY.y) * 1.2) / R;
      if (rand() > 1.05 - r * r * 1.05) continue;
      if (!buildable(x, z)) continue;
      const y = groundHeight(x, z);
      // Not on steep ground.
      if (Math.abs(groundHeight(x + 4, z) - y) > 2.5 || Math.abs(groundHeight(x, z + 4) - y) > 2.5) continue;
      houses.push({
        x,
        y,
        z,
        w: 5.2 + rand() * 2.6,
        d: 5.2 + rand() * 2.6,
        h: 3 + rand() * 2.6 + (rand() < 0.15 ? 2.5 : 0),
        turn: turn + (rand() < 0.2 ? Math.PI / 2 : 0),
      });
    }
  }
  return houses;
}

interface Tree {
  x: number;
  y: number;
  z: number;
  size: number;
  cypress: boolean;
}

/** Cypresses and olives: on the temple hill, along the edge of the city, in the fields. */
function layoutTrees() {
  const rand = mulberry32(5);
  const trees: Tree[] = [];
  for (let i = 0; trees.length < 900 && i < 20000; i++) {
    const x = (rand() - 0.5) * 900;
    const z = 120 - rand() * 760;
    const r0 = Math.hypot(x, z);
    if (r0 < 30) continue; // the temple terrace
    if (!buildable(x, z)) continue;
    const rc = Math.hypot(x - CITY.x, z - CITY.y);
    // Groves: clumps of trees, more of them around the hill and outside the city.
    const grove = fbm(x / 60, z / 60, 3);
    const want = (rc > 150 ? 0.35 : 0.05) + (r0 < 140 ? 0.35 : 0) + grove * 0.6;
    if (rand() > want) continue;
    const y = groundHeight(x, z);
    if (y < -36) continue; // the sea
    trees.push({ x, y, z, size: 0.8 + rand() * 0.6, cypress: rand() < 0.45 });
  }
  return trees;
}

const WALL = new Color("#cfc5b4");
const ROOF = new Color("#8c6450");

/** The city on the plain: whitewashed houses with tiled roofs, and trees. */
export function City() {
  const walls = useRef<InstancedMesh>(null);
  const roofs = useRef<InstancedMesh>(null);
  const cypresses = useRef<InstancedMesh>(null);
  const olives = useRef<InstancedMesh>(null);
  const { houses, trees, geo, mat } = useMemo(() => {
    const box = new BoxGeometry(1, 1, 1);
    box.translate(0, 0.5, 0);
    // A low hipped roof: a four-sided pyramid turned to sit square on the walls.
    const roof = new ConeGeometry(Math.SQRT1_2, 1, 4, 1);
    roof.rotateY(Math.PI / 4);
    roof.translate(0, 0.5, 0);
    const cypress = new ConeGeometry(1, 1, 7, 1);
    cypress.translate(0, 0.5, 0);
    const olive = new IcosahedronGeometry(1, 1);
    return {
      houses: layoutHouses(),
      trees: layoutTrees(),
      geo: { box, roof, cypress, olive },
      mat: {
        wall: new MeshStandardMaterial({ color: WALL, roughness: 0.9 }),
        roof: new MeshStandardMaterial({ color: ROOF, roughness: 0.85 }),
        cypress: new MeshStandardMaterial({ color: "#3e4234", roughness: 1, flatShading: true }),
        olive: new MeshStandardMaterial({ color: "#737660", roughness: 1, flatShading: true }),
      },
    };
  }, []);

  const cypressList = useMemo(() => trees.filter((t) => t.cypress), [trees]);
  const oliveList = useMemo(() => trees.filter((t) => !t.cypress), [trees]);

  useLayoutEffect(() => {
    const o = new Object3D();
    houses.forEach((h, i) => {
      o.position.set(h.x, h.y - 0.6, h.z);
      o.rotation.set(0, h.turn, 0);
      o.scale.set(h.w, h.h + 0.6, h.d);
      o.updateMatrix();
      walls.current!.setMatrixAt(i, o.matrix);
      o.position.y = h.y + h.h;
      o.scale.set(h.w * 1.08, 1.2, h.d * 1.08);
      o.updateMatrix();
      roofs.current!.setMatrixAt(i, o.matrix);
    });
    cypressList.forEach((t, i) => {
      o.position.set(t.x, t.y - 0.3, t.z);
      o.rotation.set(0, 0, 0);
      o.scale.set(0.9 * t.size, 9 * t.size, 0.9 * t.size);
      o.updateMatrix();
      cypresses.current!.setMatrixAt(i, o.matrix);
    });
    oliveList.forEach((t, i) => {
      o.position.set(t.x, t.y + 1.6 * t.size, t.z);
      o.rotation.set(t.x, t.z, 0);
      o.scale.set(2.6 * t.size, 1.9 * t.size, 2.6 * t.size);
      o.updateMatrix();
      olives.current!.setMatrixAt(i, o.matrix);
    });
    for (const m of [walls, roofs, cypresses, olives]) {
      m.current!.instanceMatrix.needsUpdate = true;
      m.current!.computeBoundingSphere();
    }
  }, [houses, cypressList, oliveList]);

  return (
    <group>
      <instancedMesh ref={walls} args={[geo.box, mat.wall, houses.length]} castShadow receiveShadow />
      <instancedMesh ref={roofs} args={[geo.roof, mat.roof, houses.length]} castShadow receiveShadow />
      <instancedMesh ref={cypresses} args={[geo.cypress, mat.cypress, cypressList.length]} castShadow />
      <instancedMesh ref={olives} args={[geo.olive, mat.olive, oliveList.length]} castShadow />
    </group>
  );
}

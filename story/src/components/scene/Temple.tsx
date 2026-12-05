"use client";

import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import {
  BoxGeometry,
  CylinderGeometry,
  Group,
  LatheGeometry,
  MeshStandardMaterial,
  Vector2,
  Vector3,
} from "three";
import { scatter } from "@/lib/path";
import { useStory } from "@/lib/store";
import { TEMPLE, columnPosition } from "@/lib/temple";
import { marbleTexture } from "./marble";
import { Bust } from "./Bust";

const H = TEMPLE.columnHeight;
const R = TEMPLE.columnRadius;
const SHAFT_H = H - 1.25; // base + capital take the rest

/** Fluted Doric-style shaft with entasis (the slight swelling of the column). */
function shaftGeometry() {
  const g = new CylinderGeometry(R * 0.82, R, SHAFT_H, 120, 32, true);
  const p = g.attributes.position;
  const v = new Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const h = (v.y + SHAFT_H / 2) / SHAFT_H; // 0 bottom → 1 top
    const angle = Math.atan2(v.z, v.x);
    const flute = 1 - 0.06 * Math.pow(Math.abs(Math.sin(angle * 10)), 0.7);
    const entasis = 1 + 0.035 * Math.sin(Math.PI * h);
    const r = Math.hypot(v.x, v.z) * flute * entasis;
    p.setXYZ(i, Math.cos(angle) * r, v.y, Math.sin(angle) * r);
  }
  g.computeVertexNormals();
  g.translate(0, SHAFT_H / 2 + 0.45, 0);
  return g;
}

function baseGeometry() {
  const pts = [
    [0, 0],
    [R * 1.32, 0],
    [R * 1.32, 0.12],
    [R * 1.22, 0.16],
    [R * 1.24, 0.26],
    [R * 1.08, 0.34],
    [R * 1.02, 0.45],
    [0, 0.45],
  ].map(([x, y]) => new Vector2(x, y));
  return new LatheGeometry(pts, 64);
}

function capitalGeometry() {
  // Echinus: the cushion that flares out under the square abacus.
  const pts = [
    [0, 0],
    [R * 0.84, 0],
    [R * 0.88, 0.08],
    [R * 1.02, 0.22],
    [R * 1.22, 0.4],
    [R * 1.3, 0.5],
    [0, 0.5],
  ].map(([x, y]) => new Vector2(x, y));
  const g = new LatheGeometry(pts, 64);
  g.translate(0, SHAFT_H + 0.45, 0);
  return g;
}

const abacus = new BoxGeometry(R * 2.7, 0.3, R * 2.7).translate(0, H - 0.15, 0);

/** Pseudo-random but stable per index. */
const rand = (i: number, k: number) => {
  const x = Math.sin(i * 91.7 + k * 13.3) * 43758.5453;
  return x - Math.floor(x);
};

export function Temple() {
  const columns = useRef<Group[]>([]);
  const lintels = useRef<Group[]>([]);

  const { marble, floorMat, parts, lintelGeo } = useMemo(() => {
    const map = marbleTexture(1);
    const marble = new MeshStandardMaterial({ map, roughness: 0.42, metalness: 0 });
    const floorTex = marbleTexture(2).clone();
    floorTex.repeat.set(6, 6);
    floorTex.needsUpdate = true;
    const floorMat = new MeshStandardMaterial({ map: floorTex, roughness: 0.22, metalness: 0 });
    const parts = [shaftGeometry(), baseGeometry(), capitalGeometry(), abacus];
    // Lintel spanning two neighbouring columns.
    const span = 2 * TEMPLE.ringRadius * Math.sin(Math.PI / TEMPLE.columnCount);
    const lintelGeo = new BoxGeometry(span + R * 1.4, 0.75, R * 1.9);
    return { marble, floorMat, parts, lintelGeo };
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
      l.position.y = H + 0.375 + e * (60 + rand(i, 7) * 80);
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
          {parts.map((geo, k) => (
            <mesh key={k} geometry={geo} material={marble} castShadow receiveShadow />
          ))}
        </group>
      ))}

      {colPos.map((_, i) => (
        <group
          key={`l${i}`}
          ref={(el) => {
            if (el) lintels.current[i] = el;
          }}
        >
          <mesh geometry={lintelGeo} material={marble} castShadow receiveShadow />
        </group>
      ))}

      <Bust material={marble} />
    </group>
  );
}

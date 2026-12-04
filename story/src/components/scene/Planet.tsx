"use client";

import { Html } from "@react-three/drei";
import { useFrame, useThree } from "@react-three/fiber";
import { useMemo, useRef, useState } from "react";
import {
  BoxGeometry,
  BufferGeometry,
  DodecahedronGeometry,
  EdgesGeometry,
  Group,
  IcosahedronGeometry,
  MathUtils,
  Mesh,
  OctahedronGeometry,
  PerspectiveCamera,
  TetrahedronGeometry,
  Vector3,
} from "three";
import type { SolidKind, Sphere } from "@/content/journey";
import { PLANET_POSITIONS, chapterVisibility } from "@/lib/path";
import { flyToSphere, useStory } from "@/lib/store";
import { blip } from "@/lib/sound";
import { haloMaterial, planetMaterial, ringMaterial } from "./materials";
import { ChapterCard } from "../ui/ChapterCard";

function solidGeometry(kind: SolidKind, r: number): BufferGeometry {
  switch (kind) {
    case "tetrahedron":
      return new TetrahedronGeometry(r * 1.15);
    case "cube":
      return new BoxGeometry(r * 1.25, r * 1.25, r * 1.25);
    case "octahedron":
      return new OctahedronGeometry(r);
    case "dodecahedron":
      return new DodecahedronGeometry(r);
    case "icosahedron":
      return new IcosahedronGeometry(r);
  }
}

const camRight = new Vector3();
const camUp = new Vector3();

export function Planet({ sphere, index }: { sphere: Sphere; index: number }) {
  const R = sphere.radius;
  const P = PLANET_POSITIONS[index];
  const camera = useThree((st) => st.camera);
  const overview = useStory((st) => st.overview);
  const [hovered, setHovered] = useState(false);

  const body = useRef<Mesh>(null);
  const solid = useRef<Group>(null);
  const card = useRef<Group>(null);
  const cardEl = useRef<HTMLDivElement>(null);
  const moons = useRef<Group>(null);

  const mat = useMemo(() => planetMaterial(sphere.colorA, sphere.colorB), [sphere]);
  const halo = useMemo(() => haloMaterial(sphere.colorA, 2.6), [sphere]);
  const ring = useMemo(() => ringMaterial(sphere.colorA, sphere.colorB), [sphere]);
  const edges = useMemo(
    () => new EdgesGeometry(solidGeometry(sphere.solid, R * 1.75)),
    [sphere.solid, R],
  );

  useFrame((state, dt) => {
    const t = state.clock.elapsedTime;
    const s = useStory.getState().s;
    mat.uniforms.uTime.value = t;
    const hv = mat.uniforms.uHover;
    hv.value = MathUtils.damp(hv.value, hovered && overview ? 1 : 0, 6, dt);

    if (body.current) body.current.rotation.y = t * 0.12;
    if (solid.current) {
      solid.current.rotation.x = t * 0.11 + index;
      solid.current.rotation.y = t * 0.17;
    }
    if (moons.current) {
      moons.current.children.forEach((m, j) => {
        const a = t * (0.35 - j * 0.07) + j * 2.1;
        const r = R * (2.3 + j * 0.65);
        m.position.set(Math.cos(a) * r, Math.sin(a * 0.7 + j) * R * 0.35, Math.sin(a) * r);
      });
    }

    // Hologram card floats to the right of the sphere, facing the camera.
    const vis = chapterVisibility(index, s);
    if (card.current) {
      card.current.visible = vis > 0.001;
      if (vis > 0.001) {
        camRight.set(1, 0, 0).applyQuaternion(camera.quaternion);
        camUp.set(0, 1, 0).applyQuaternion(camera.quaternion);
        // Landscape: card to the right of the sphere. Portrait: card below it.
        const portrait = (camera as PerspectiveCamera).aspect < 0.9;
        card.current.position
          .copy(P)
          .addScaledVector(camRight, portrait ? R * 1.35 : R * 2.55)
          .addScaledVector(camUp, portrait ? -R * 1.25 : R * 0.1);
        card.current.scale.setScalar(R * (portrait ? 0.105 : 0.2));
        card.current.quaternion.copy(camera.quaternion);
      }
    }
    if (cardEl.current) {
      cardEl.current.style.opacity = String(vis);
      cardEl.current.style.setProperty("--vis", String(vis));
    }
  });

  return (
    <>
      <group position={P}>
        <mesh
          ref={body}
          material={mat}
          onPointerOver={(e) => {
            if (!overview) return;
            e.stopPropagation();
            setHovered(true);
            document.body.style.cursor = "pointer";
            if (useStory.getState().sound) blip();
          }}
          onPointerOut={() => {
            setHovered(false);
            document.body.style.cursor = "";
          }}
          onClick={(e) => {
            if (!overview) return;
            e.stopPropagation();
            document.body.style.cursor = "";
            setHovered(false);
            flyToSphere(index);
          }}
          scale={overview ? 1.6 : 1}
        >
          <sphereGeometry args={[R, 64, 48]} />
        </mesh>
        <mesh material={halo} scale={overview ? 1.6 : 1}>
          <sphereGeometry args={[R * 1.35, 48, 32]} />
        </mesh>
        <group ref={solid}>
          <lineSegments geometry={edges}>
            <lineBasicMaterial
              color={sphere.colorA}
              transparent
              opacity={0.55}
              toneMapped={false}
            />
          </lineSegments>
        </group>
        {sphere.ring && (
          <mesh material={ring} rotation={[Math.PI / 2.3, 0.2, 0]}>
            <ringGeometry args={[R * 1.5, R * 2.6, 128, 1]} />
          </mesh>
        )}
        <group ref={moons}>
          {sphere.satellites.map((sat) => (
            <mesh key={sat.name}>
              <icosahedronGeometry args={[R * 0.16, 0]} />
              <meshBasicMaterial color={sphere.colorA} toneMapped={false} wireframe />
            </mesh>
          ))}
        </group>
        <Html center zIndexRange={[20, 0]}>
          <button
            className={`map-label ${overview ? "is-on" : ""} ${hovered ? "is-hover" : ""}`}
            onClick={() => flyToSphere(index)}
            tabIndex={overview ? 0 : -1}
          >
            <span className="numeral">{sphere.numeral}</span>
            <span>{sphere.deity}</span>
            <small>{sphere.title}</small>
          </button>
        </Html>
      </group>

      <group ref={card} scale={R * 0.2} visible={false}>
        <Html transform distanceFactor={10} zIndexRange={[10, 0]} pointerEvents="none">
          <div ref={cardEl} style={{ opacity: 0 }}>
            <ChapterCard sphere={sphere} />
          </div>
        </Html>
      </group>
    </>
  );
}

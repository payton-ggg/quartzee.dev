"use client";

import { Html } from "@react-three/drei";
import { useFrame, useThree } from "@react-three/fiber";
import { useMemo, useRef, useState } from "react";
import { Group, MathUtils, Mesh, Vector3 } from "three";
import { CHAPTERS, WORLDS, type Chapter, type World } from "@/content/journey";
import {
  chapterVisibility,
  darkness,
  sitePosition,
  siteNormal,
  siteTangent,
  worldCenter,
} from "@/lib/path";
import { flyToChapter, useStory } from "@/lib/store";
import { blip } from "@/lib/sound";
import { ChapterCard } from "../ui/ChapterCard";
import { haloMaterial, planetMaterial, ringMaterial } from "./materials";
import { photoTexture } from "./photo";

const PHOTO_ASPECT = 0.8; // 4:5 portrait prints

/** A chapter photo floating above the surface, with its text beside it. */
function ChapterSite({ world, chapter, index }: { world: World; chapter: Chapter; index: number }) {
  const R = world.radius;
  const card = useRef<HTMLDivElement>(null);
  const group = useRef<Group>(null);
  const texture = useMemo(() => photoTexture(chapter, index), [chapter, index]);
  const width = R * 0.2;
  const height = width / PHOTO_ASPECT;

  // Face the side the camera arrives from (see the chapter keyframes).
  const { position, target } = useMemo(() => {
    const position = sitePosition(world, chapter);
    const target = position
      .clone()
      .addScaledVector(siteNormal(chapter), R * 0.4)
      .addScaledVector(siteTangent(chapter), -R * 0.36);
    return { position, target };
  }, [world, chapter, R]);

  useFrame(() => {
    if (group.current && !group.current.userData.aimed) {
      group.current.lookAt(target);
      group.current.userData.aimed = true;
    }
    const s = useStory.getState().s;
    if (group.current) group.current.visible = darkness(s) > 0.6;
    const v = chapterVisibility(index, s);
    if (card.current) {
      card.current.style.opacity = String(v);
      card.current.style.setProperty("--vis", String(v));
    }
  });

  return (
    <group ref={group} position={position}>
      {/* hairline gold frame behind the print */}
      <mesh position-z={-0.02}>
        <planeGeometry args={[width * 1.04, height * 1.035]} />
        <meshBasicMaterial color="#c9a45c" toneMapped={false} />
      </mesh>
      <mesh>
        <planeGeometry args={[width, height]} />
        <meshBasicMaterial map={texture} toneMapped={false} />
      </mesh>
      <group position={[width * 0.6, 0, 0]} scale={R * 0.022}>
        <Html transform distanceFactor={10} zIndexRange={[10, 0]} pointerEvents="none">
          <div ref={card} style={{ opacity: 0, transformOrigin: "left center" }}>
            <div style={{ transform: "translateX(50%)" }}>
              <ChapterCard chapter={chapter} world={world} index={index} />
            </div>
          </div>
        </Html>
      </group>
    </group>
  );
}

function Planet({ world }: { world: World }) {
  const R = world.radius;
  const center = useMemo(() => worldCenter(world), [world]);
  const camera = useThree((s) => s.camera);
  const overview = useStory((s) => s.overview);
  const [hovered, setHovered] = useState(false);
  const body = useRef<Mesh>(null);
  const group = useRef<Group>(null);
  const label = useRef<HTMLDivElement>(null);
  const mat = useMemo(() => planetMaterial(world), [world]);
  const halo = useMemo(() => haloMaterial(), []);
  const ring = useMemo(() => ringMaterial(), []);
  const firstChapter = CHAPTERS.findIndex((c) => c.world.id === world.id);
  const tmp = useMemo(() => new Vector3(), []);

  useFrame((state, dt) => {
    // Worlds only exist once the sky has turned black.
    const reveal = MathUtils.smoothstep(darkness(useStory.getState().s), 0.55, 1);
    mat.uniforms.uReveal.value = reveal;
    halo.uniforms.uReveal.value = reveal;
    ring.uniforms.uReveal.value = reveal;
    if (group.current) group.current.visible = reveal > 0.001;
    const hv = mat.uniforms.uHover;
    hv.value = MathUtils.damp(hv.value, hovered && overview ? 1 : 0, 6, dt);
    if (body.current) body.current.rotation.y = state.clock.elapsedTime * 0.004;
    // keep map labels legible: hide ones behind the camera
    if (label.current) {
      tmp.copy(center).sub(camera.position);
      label.current.style.visibility = tmp.dot(camera.getWorldDirection(new Vector3())) > 0 ? "visible" : "hidden";
    }
  });

  return (
    <group ref={group} position={center}>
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
          flyToChapter(firstChapter);
        }}
      >
        <sphereGeometry args={[R, 128, 96]} />
      </mesh>
      <mesh material={halo}>
        <sphereGeometry args={[R * 1.06, 64, 48]} />
      </mesh>
      {world.ring && (
        <mesh material={ring} rotation={[Math.PI / 2.25, 0.25, 0]}>
          <ringGeometry args={[R * 1.45, R * 2.35, 160, 1]} />
        </mesh>
      )}
      <Html center zIndexRange={[20, 0]}>
        <div ref={label} className={`map-label ${overview ? "is-on" : ""}`} style={{ paddingBottom: R * 4.2 }}>
          <span className="numeral">{world.numeral}</span>
          <span className="name">{world.name}</span>
          <span className="chapters">
            {world.chapters.map((c) => {
              const g = CHAPTERS.findIndex((x) => x.chapter.id === c.id);
              return (
                <button key={c.id} tabIndex={overview ? 0 : -1} onClick={() => flyToChapter(g)}>
                  {String(g + 1).padStart(2, "0")} {c.title}
                </button>
              );
            })}
          </span>
        </div>
      </Html>
    </group>
  );
}

export function Worlds() {
  return (
    <>
      {WORLDS.map((w) => (
        <Planet key={w.id} world={w} />
      ))}
      {CHAPTERS.map(({ world, chapter }, g) => (
        <ChapterSite key={chapter.id} world={world} chapter={chapter} index={g} />
      ))}
    </>
  );
}

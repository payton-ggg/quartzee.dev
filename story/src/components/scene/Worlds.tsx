import { Html } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import { Group, MathUtils, Mesh, Vector3 } from "three";
import { CHAPTERS, WORLDS, type Chapter, type World } from "@/content";
import {
  chapterVisibility,
  darkness,
  RING_ROTATION,
  photoFacing,
  sitePosition,
  worldCenter,
} from "@/lib/path";
import { flyToChapter, useStory } from "@/lib/store";
import { blip } from "@/lib/sound";
import { ChapterCard } from "../ui/ChapterCard";
import { RING_INNER, RING_OUTER, haloMaterial, planetMaterial, ringMaterial } from "./materials";
import { photoTexture } from "./photo";

const PHOTO_ASPECT = 0.8; // 4:5 portrait prints

/** A chapter photo floating above the surface, with its text beside it. */
function ChapterSite({
  world,
  chapter,
  index,
  withCard,
}: {
  world: World;
  chapter: Chapter;
  index: number;
  withCard: boolean;
}) {
  const R = world.radius;
  const card = useRef<HTMLDivElement>(null);
  const group = useRef<Group>(null);
  const texture = useMemo(() => photoTexture(chapter, index), [chapter, index]);
  const width = R * 0.2;
  const height = width / PHOTO_ASPECT;

  // Face the side the camera arrives from (see the chapter keyframes).
  const { position, target } = useMemo(() => {
    const position = sitePosition(world, chapter);
    const target = position.clone().add(photoFacing(world, chapter));
    return { position, target };
  }, [world, chapter]);

  useFrame(() => {
    if (group.current && !group.current.userData.aimed) {
      group.current.lookAt(target);
      group.current.userData.aimed = true;
    }
    const s = useStory.getState().s;
    if (group.current) group.current.visible = darkness(s) > 0.6;
    const v = chapterVisibility(index, s);
    if (card.current) {
      card.current.style.opacity = v > 0.001 ? "1" : "0"; // the card lines fade themselves, one after another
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
        {withCard && (
          <Html
            transform
            distanceFactor={10}
            zIndexRange={[10, 0]}
            pointerEvents="none"
          >
            <div
              ref={card}
              style={{ opacity: 0, transformOrigin: "left center" }}
            >
              <div style={{ transform: "translateX(50%)" }}>
                <ChapterCard chapter={chapter} world={world} index={index} />
              </div>
            </div>
          </Html>
        )}
      </group>
    </group>
  );
}

function Planet({ world }: { world: World }) {
  const R = world.radius;
  const center = useMemo(() => worldCenter(world), [world]);
  const overview = useStory((s) => s.overview);
  const [hovered, setHovered] = useState(false);
  const body = useRef<Mesh>(null);
  const group = useRef<Group>(null);
  const mat = useMemo(() => planetMaterial(world), [world]);
  const halo = useMemo(() => haloMaterial(), []);
  const ring = useMemo(() => ringMaterial(R), [R]);
  const firstChapter = CHAPTERS.findIndex((c) => c.world.id === world.id);

  useFrame((state, dt) => {
    // Worlds only exist once the sky has turned black.
    const reveal = MathUtils.smoothstep(
      darkness(useStory.getState().s),
      0.55,
      1,
    );
    mat.uniforms.uReveal.value = reveal;
    halo.uniforms.uReveal.value = reveal;
    ring.uniforms.uReveal.value = reveal;
    if (group.current) group.current.visible = reveal > 0.001;
    const hv = mat.uniforms.uHover;
    hv.value = MathUtils.damp(hv.value, hovered && overview ? 1 : 0, 6, dt);
    if (body.current) body.current.rotation.y = state.clock.elapsedTime * 0.004;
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
        <mesh material={ring} rotation={RING_ROTATION}>
          <ringGeometry args={[R * RING_INNER, R * RING_OUTER, 256, 1]} />
        </mesh>
      )}
    </group>
  );
}

/** Moves the server-rendered map labels (see ui/MapLabels) to sit above each planet. */
function MapProjector() {
  const v = useMemo(() => new Vector3(), []);
  const fwd = useMemo(() => new Vector3(), []);
  const els = useMemo(() => new Map<string, HTMLElement | null>(), []);
  useFrame(({ camera, size }) => {
    if (!useStory.getState().overview) return;
    camera.getWorldDirection(fwd);
    for (const world of WORLDS) {
      if (!els.get(world.id)?.isConnected) {
        els.set(
          world.id,
          document.querySelector<HTMLElement>(
            `.map-label[data-world="${world.id}"]`,
          ),
        );
      }
      const el = els.get(world.id);
      if (!el) continue;
      v.fromArray(world.position);
      v.y += world.radius * 1.5;
      const ahead = v.clone().sub(camera.position).dot(fwd) > 0;
      v.project(camera);
      el.style.visibility = ahead ? "" : "hidden";
      el.style.transform = `translate3d(${((v.x + 1) / 2) * size.width}px, ${((1 - v.y) / 2) * size.height}px, 0) translate(-50%, -100%)`;
    }
  });
  return null;
}

export function Worlds() {
  // drei's <Html> leaves its first instance empty when it mounts before the
  // canvas is attached to the page, so the cards mount one frame later.
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const id = requestAnimationFrame(() => setReady(true));
    return () => cancelAnimationFrame(id);
  }, []);
  return (
    <>
      <MapProjector />
      {WORLDS.map((w) => (
        <Planet key={w.id} world={w} />
      ))}
      {CHAPTERS.map(({ world, chapter }, g) => (
        <ChapterSite
          key={chapter.id}
          world={world}
          chapter={chapter}
          index={g}
          withCard={ready}
        />
      ))}
    </>
  );
}

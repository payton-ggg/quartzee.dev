import { Html } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import { Group, MathUtils, MeshBasicMaterial, PointLight, Vector3 } from "three";
import { CHAPTERS, WORLDS, type Chapter, type World } from "@/content";
import { chapterSpot, chapterVisibility, darkness, placeOf } from "@/lib/path";
import { PHOTO_Y } from "@/lib/city";
import { flyToChapter, useStory } from "@/lib/store";
import { blip } from "@/lib/sound";
import { ChapterCard } from "../ui/ChapterCard";
import { buildingStone } from "./marble";
import { photoTexture } from "./photo";

const PHOTO_W = 3;
const PHOTO_H = PHOTO_W / 0.8; // 4:5 portrait prints

/** A bronze torch on a stand beside a stele: it lights the photo as night falls. */
function Torch({ seed }: { seed: number }) {
  const light = useRef<PointLight>(null);
  const flame = useMemo(
    () => new MeshBasicMaterial({ color: "#ffb15e", toneMapped: false, transparent: true, opacity: 0 }),
    [],
  );
  const flameMesh = useRef<Group>(null);
  useFrame(({ clock }) => {
    const on = MathUtils.smoothstep(darkness(useStory.getState().s), 0.12, 0.5);
    const t = clock.elapsedTime * 7 + seed * 13;
    const flicker = 0.85 + Math.sin(t) * 0.06 + Math.sin(t * 2.3 + 1) * 0.05 + Math.sin(t * 5.1) * 0.04;
    if (light.current) light.current.intensity = on * 70 * flicker;
    flame.opacity = on;
    if (flameMesh.current) flameMesh.current.scale.set(1, flicker * 1.1, 1);
  });
  return (
    <group position={[-PHOTO_W / 2 - 1.3, -PHOTO_Y, 0.6]}>
      <mesh position-y={1.6}>
        <cylinderGeometry args={[0.05, 0.08, 3.2, 8]} />
        <meshStandardMaterial color="#5b4630" roughness={0.5} metalness={0.6} />
      </mesh>
      <mesh position-y={3.25}>
        <cylinderGeometry args={[0.22, 0.1, 0.18, 12]} />
        <meshStandardMaterial color="#5b4630" roughness={0.5} metalness={0.6} />
      </mesh>
      <group ref={flameMesh} position-y={3.38}>
        <mesh material={flame} position-y={0.2}>
          <coneGeometry args={[0.16, 0.5, 10]} />
        </mesh>
      </group>
      {/* Hangs in front of the stele, so the light falls on the print. */}
      <pointLight ref={light} position={[1.6, 3.6, 2.2]} color="#ffad5c" intensity={0} distance={26} decay={1.7} />
    </group>
  );
}

/** A chapter photo on a marble stele at eye level, with its text beside it. */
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
  const card = useRef<HTMLDivElement>(null);
  const group = useRef<Group>(null);
  const texture = useMemo(() => photoTexture(chapter, index), [chapter, index]);
  const stone = useMemo(() => buildingStone(), []);
  const { pos, facing } = useMemo(() => chapterSpot(world, chapter), [world, chapter]);
  const target = useMemo(() => pos.clone().add(facing), [pos, facing]);
  const plinth = PHOTO_Y - PHOTO_H / 2 - 0.25; // from the ground to under the print

  useFrame(() => {
    if (group.current && !group.current.userData.aimed) {
      group.current.lookAt(target);
      group.current.userData.aimed = true;
    }
    const v = chapterVisibility(index, useStory.getState().s);
    if (card.current) {
      card.current.style.opacity = v > 0.001 ? "1" : "0"; // the card lines fade themselves, one after another
      card.current.style.setProperty("--vis", String(v));
    }
  });

  return (
    <group ref={group} position={pos}>
      {/* the stele: a plinth from the ground and a slab behind the print */}
      <mesh position={[0, -PHOTO_Y + plinth / 2, -0.2]} material={stone} castShadow receiveShadow>
        <boxGeometry args={[PHOTO_W + 0.5, plinth, 0.7]} />
      </mesh>
      <mesh position={[0, 0.1, -0.2]} material={stone} castShadow receiveShadow>
        <boxGeometry args={[PHOTO_W + 0.5, PHOTO_H + 0.7, 0.3]} />
      </mesh>
      <Torch seed={index} />
      {/* hairline gold frame behind the print */}
      <mesh position-z={-0.03}>
        <planeGeometry args={[PHOTO_W * 1.04, PHOTO_H * 1.035]} />
        <meshBasicMaterial color="#c9a45c" toneMapped={false} />
      </mesh>
      <mesh>
        <planeGeometry args={[PHOTO_W, PHOTO_H]} />
        <meshBasicMaterial map={texture} toneMapped={false} />
      </mesh>
      <group position={[PHOTO_W * 0.62, 0, 0]} scale={0.34}>
        {withCard && (
          <Html transform distanceFactor={10} zIndexRange={[10, 0]} pointerEvents="none">
            <div ref={card} style={{ opacity: 0, transformOrigin: "left center" }}>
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

/** Tells the page (and the custom cursor, ui/Cursor) which place is under the pointer. */
export function hoverPlace(world: World | null) {
  const html = document.documentElement;
  document.body.style.cursor = world ? "pointer" : "";
  if (world) {
    html.dataset.hover = "place";
    html.dataset.hoverLabel = world.placeName;
  } else {
    delete html.dataset.hover;
    delete html.dataset.hoverLabel;
  }
}

/** On the final map, each place can be pointed at and clicked to fly back to it. */
function PlaceTarget({ world }: { world: World }) {
  const overview = useStory((s) => s.overview);
  const centre = useMemo(() => placeOf(world).centre, [world]);
  const firstChapter = CHAPTERS.findIndex((c) => c.world.id === world.id);
  useEffect(() => {
    if (!overview) hoverPlace(null); // left the map with a place still under the pointer
  }, [overview]);
  if (!overview) return null;
  return (
    <mesh
      position={centre}
      visible={false}
      onPointerOver={(e) => {
        e.stopPropagation();
        hoverPlace(world);
        document.querySelector(`.map-label[data-world="${world.id}"]`)?.classList.add("is-hover");
        if (useStory.getState().sound) blip();
      }}
      onPointerOut={() => {
        hoverPlace(null);
        document.querySelector(`.map-label[data-world="${world.id}"]`)?.classList.remove("is-hover");
      }}
      onClick={(e) => {
        e.stopPropagation();
        hoverPlace(null);
        flyToChapter(firstChapter);
      }}
    >
      <sphereGeometry args={[34, 16, 12]} />
    </mesh>
  );
}

/** Moves the server-rendered map labels (see ui/MapLabels) to sit above each place. */
function MapProjector() {
  const v = useMemo(() => new Vector3(), []);
  const fwd = useMemo(() => new Vector3(), []);
  const els = useMemo(() => new Map<string, HTMLElement | null>(), []);
  useFrame(({ camera, size }) => {
    if (!useStory.getState().overview) return;
    camera.getWorldDirection(fwd);
    for (const world of WORLDS) {
      if (!els.get(world.id)?.isConnected) {
        els.set(world.id, document.querySelector<HTMLElement>(`.map-label[data-world="${world.id}"]`));
      }
      const el = els.get(world.id);
      if (!el) continue;
      v.copy(placeOf(world).centre);
      v.y += 26;
      const ahead = v.clone().sub(camera.position).dot(fwd) > 0;
      v.project(camera);
      el.style.visibility = ahead ? "" : "hidden";
      el.style.transform = `translate3d(${((v.x + 1) / 2) * size.width}px, ${((1 - v.y) / 2) * size.height}px, 0) translate(-50%, -100%)`;
    }
  });
  return null;
}

/** The chapter photos at the places of the city, and the clickable final map. */
export function Places() {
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
        <PlaceTarget key={w.id} world={w} />
      ))}
      {CHAPTERS.map(({ world, chapter }, g) => (
        <ChapterSite key={chapter.id} world={world} chapter={chapter} index={g} withCard={ready} />
      ))}
    </>
  );
}

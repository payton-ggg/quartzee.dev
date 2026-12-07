import { Html } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import { type Group, type Mesh, ShaderMaterial, Vector3 } from "three";
import { CHAPTERS, type Chapter, type World } from "@/content";
import { CHAPTER_KEYS, UP, chapterNiche, chapterVisibility, smooth } from "@/lib/path";
import { useStory } from "@/lib/store";
import { ChapterCard } from "../ui/ChapterCard";
import { flicker } from "./baked";
import { photoTexture } from "./photo";

const PHOTO_W = 1.7;
const PHOTO_H = PHOTO_W / 0.8; // 4:5 portrait prints

/**
 * Plato's cave: before the photo there is only its shadow, thrown on the
 * back of the niche by the fire beside it, trembling with the flame. Once the
 * camera comes to rest at the niche, the photo develops out of the shadow by
 * itself, like a print in the darkroom, and a thin gold frame comes up around it.
 */
function shadowPhotoMaterial() {
  return new ShaderMaterial({
    uniforms: {
      uMap: { value: null },
      uReveal: { value: 0 },
      uTime: { value: 0 },
      uFlicker: flicker,
      uAspect: { value: PHOTO_W / PHOTO_H },
    },
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      uniform float uReveal;
      uniform float uTime;
      uniform float uFlicker;
      varying vec2 vUv;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
      }
      float lum(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }
      void main() {
        // the panel is bigger than the print: the shadow spills past it
        vec2 p = (vUv - 0.5) * 1.3 + 0.5;
        // the shadow: the print's dark shapes, blurred, swaying with the flame
        float t = uTime;
        vec2 sway = vec2(sin(t * 1.7) * 0.012 + sin(t * 4.3) * 0.005, sin(t * 2.3) * 0.006);
        vec2 sp = (p - vec2(0.5, 0.0)) * (1.0 + 0.025 * sin(t * 1.1)) + vec2(0.5, 0.0) + sway + vec2(0.04, 0.0);
        float inside = step(0.0, sp.x) * step(sp.x, 1.0) * step(0.0, sp.y) * step(sp.y, 1.0);
        float dark = 1.0 - smoothstep(0.05, 0.16, lum(textureLod(uMap, clamp(sp, 0.0, 1.0), 2.5).rgb));
        float edge = smoothstep(0.0, 0.06, sp.x) * smoothstep(1.0, 0.94, sp.x) * smoothstep(0.0, 0.04, sp.y) * smoothstep(1.0, 0.9, sp.y);
        float shadow = dark * edge * inside * (0.78 + 0.08 * sin(t * 9.0)) * (1.0 - uReveal);

        // the print, developing: the darks come first, then the midtones, then the lights
        float inPrint = step(0.0, p.x) * step(p.x, 1.0) * step(0.0, p.y) * step(p.y, 1.0);
        vec3 photo = texture2D(uMap, clamp(p, 0.0, 1.0)).rgb;
        float grain = noise(p * 180.0) * 0.18 + noise(p * 9.0 + t * 0.05) * 0.2;
        float dev = clamp(uReveal * 1.6 - (1.0 - lum(photo)) * 0.35 - grain, 0.0, 1.0);
        vec3 lit = photo * vec3(1.06, 0.97, 0.86) * (0.9 + 0.1 * uFlicker);
        float frame = inPrint * (1.0 - step(0.012, p.x) * step(p.x, 0.988) * step(0.01, p.y) * step(p.y, 0.99));
        vec3 gold = vec3(0.85, 0.64, 0.3);
        float printA = inPrint * smoothstep(0.0, 0.35, uReveal);
        vec3 col = mix(lit * dev, gold, frame);
        float a = max(printA, shadow);
        vec3 c = mix(vec3(0.0), col, printA / max(a, 1e-4));
        gl_FragColor = vec4(c, a);
        #include <colorspace_fragment>
      }
    `,
  });
}

function NicheChapter({ world, chapter, index, withCard }: { world: World; chapter: Chapter; index: number; withCard: boolean }) {
  const n = useMemo(() => chapterNiche(world, chapter), [world, chapter]);
  const material = useMemo(() => {
    const m = shadowPhotoMaterial();
    m.uniforms.uMap.value = photoTexture(chapter, index);
    return m;
  }, [chapter, index]);
  const panel = useRef<Mesh>(null);
  const cardHolder = useRef<Group>(null);
  const card = useRef<HTMLDivElement>(null);
  // the viewer's right, looking into the niche: where the text goes
  const right = useMemo(() => new Vector3().crossVectors(n.normal.clone().negate(), UP).normalize(), [n]);
  const photoAt = useMemo(() => n.back.clone().addScaledVector(n.normal, 0.02), [n]);
  const cardAt = useMemo(
    () => n.face.clone().addScaledVector(right, n.w / 2 + 0.25).addScaledVector(n.normal, 0.35).setY(n.back.y + 0.15),
    [n, right],
  );

  useEffect(() => {
    panel.current?.lookAt(photoAt.clone().add(n.normal));
    cardHolder.current?.lookAt(cardAt.clone().add(n.normal));
  }, [n, photoAt, cardAt]);

  const develop = useRef(0);
  useFrame(({ clock }, dt) => {
    const { s } = useStory.getState();
    const v = chapterVisibility(index, s);
    material.uniforms.uTime.value = clock.elapsedTime + index * 7.1;
    // at the niche it develops over a few seconds; once passed it stays a
    // photo; coming back from before it, there is only the shadow again
    const at = CHAPTER_KEYS[index].a;
    const d = develop.current;
    if (s < at - 0.04) develop.current = Math.max(0, d - dt * 1.2);
    else if (s > at + 0.3) develop.current = Math.min(1, d + dt * 1.2);
    else if (Math.abs(s - at) < 0.04) develop.current = Math.min(1, d + dt / 3.2);
    material.uniforms.uReveal.value = smooth(0.05, 1, develop.current);
    if (card.current) {
      card.current.style.opacity = v > 0.001 ? "1" : "0";
      card.current.style.setProperty("--vis", String(v));
    }
  });

  return (
    <>
      <mesh ref={panel} position={photoAt} material={material} renderOrder={3}>
        <planeGeometry args={[PHOTO_W * 1.3, PHOTO_H * 1.3]} />
      </mesh>
      <group ref={cardHolder} position={cardAt}>
        <group scale={0.22}>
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
    </>
  );
}

/** The chapters in the niches of the halls: a shadow first, then the photo, and its text beside it. */
export function Niches() {
  // drei's <Html> leaves its first instance empty when it mounts before the
  // canvas is attached to the page, so the cards mount one frame later.
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const id = requestAnimationFrame(() => setReady(true));
    return () => cancelAnimationFrame(id);
  }, []);
  return (
    <>
      {CHAPTERS.map(({ world, chapter }, g) => (
        <NicheChapter key={chapter.id} world={world} chapter={chapter} index={g} withCard={ready} />
      ))}
    </>
  );
}

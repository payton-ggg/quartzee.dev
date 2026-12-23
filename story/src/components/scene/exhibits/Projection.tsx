import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import {
  AdditiveBlending,
  Matrix4,
  Quaternion,
  ShaderMaterial,
  type Texture,
  Vector2,
  type Mesh,
} from "three";
import type { Chapter, World } from "@/content";
import type { Niche } from "@/lib/enfilade";
import { CHAPTER_KEYS, UP, smooth, frame as layout } from "@/lib/path";
import { useStory } from "@/lib/store";
import { clipTexture, photoTexture } from "../photo";
import { aspectOf, canvasTexture, fit, fonts, grainGlsl, kicker, rightOf, useDevelop, uvVertex, wrap } from "./common";

const PHOTO_MAX_W = 2.0;
const PHOTO_MAX_H = 2.6;
const TEXT_W = 1.5;
const TEXT_H = 2.2;

function screenMaterial(map: Texture) {
  return new ShaderMaterial({
    uniforms: { uMap: { value: map }, uSize: { value: new Vector2(1, 1) }, uOn: { value: 0 }, uTime: { value: 0 } },
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    toneMapped: false,
    vertexShader: uvVertex,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      uniform vec2 uSize;
      uniform float uOn;
      uniform float uTime;
      varying vec2 vUv;
      ${grainGlsl}
      void main() {
        vec2 p = (vUv - 0.5) / uSize + 0.5;
        float edge = min(min(p.x, 1.0 - p.x), min(p.y, 1.0 - p.y));
        float inside = smoothstep(-0.01, 0.035, edge);
        float on = uOn * (uOn < 0.95 ? step(0.35, hash(vec2(floor(uTime * 14.0), 1.0))) : 1.0);
        float blur = (1.0 - uOn) * 3.0;
        vec3 c = texture2D(uMap, clamp(p, 0.0, 1.0), blur).rgb;
        c = mix(vec3(lum(c)), c, 0.85) * vec3(0.92, 0.98, 1.1) * 1.25;
        float scan = 0.94 + 0.06 * sin(vUv.y * 900.0 + uTime * 3.0);
        float dust = 0.9 + 0.1 * noise(p * 60.0 + uTime * 0.6);
        float halo = (1.0 - inside) * 0.05 * exp(-max(-edge, 0.0) * 22.0);
        vec3 col = (c * inside * scan * dust + vec3(0.5, 0.65, 1.0) * halo) * on * (0.93 + 0.07 * sin(uTime * 1.7));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
}

function typed(chapter: Chapter, world: World, index: number) {
  const W = 900;
  const H = Math.round(W * (TEXT_H / TEXT_W));
  const full = [
    `> ${kicker(chapter, world, index).replace(/\s+/g, " ")}`,
    "",
    chapter.title,
    chapter.years,
    "",
    chapter.body,
  ];
  let chars = -1;
  let cursor = true;
  const draw = (ctx: CanvasRenderingContext2D) => {
    const { mono } = fonts();
    let left = chars;
    let y = 120;
    const m = 60;
    let lastX = m;
    let lastY = y;
    full.forEach((para, i) => {
      const big = i === 2;
      ctx.font = big ? `600 92px ${mono}` : `400 ${i === 0 ? 34 : 50}px ${mono}`;
      ctx.fillStyle = i === 0 ? "rgba(140, 190, 255, 0.85)" : big ? "#eaf3ff" : "rgba(205, 225, 255, 0.92)";
      const lines = para ? wrap(ctx, para, W - 2 * m) : [""];
      for (const l of lines) {
        if (left <= 0) return;
        const shown = l.slice(0, Math.max(0, left));
        left -= l.length + 1;
        ctx.fillText(shown, m, y);
        lastX = m + ctx.measureText(shown).width;
        lastY = y;
        y += big ? 108 : i === 0 ? 54 : 70;
      }
    });
    if (cursor) {
      ctx.fillStyle = "#d8e8ff";
      ctx.fillRect(lastX + 8, lastY - 44, 26, 52);
    }
  };
  const total = full.join(" ").length + full.length;
  const tex = canvasTexture(W, H, draw);
  const redraw = () => {
    const ctx = (tex.image as HTMLCanvasElement).getContext("2d")!;
    ctx.clearRect(0, 0, W, H);
    draw(ctx);
    tex.needsUpdate = true;
  };
  let last = 0;
  return {
    tex,
    set(n: number, blink: boolean) {
      const c = Math.round(n * total);
      if (c === chars && blink === cursor) return;
      // each redraw re-uploads the whole canvas: a few characters at a time reads the same
      const now = performance.now();
      if (c !== total && now - last < 66) return;
      last = now;
      chars = c;
      cursor = blink;
      redraw();
    },
  };
}

const glowText = (map: Texture) =>
  new ShaderMaterial({
    uniforms: { uMap: { value: map }, uOn: { value: 1 } },
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    toneMapped: false,
    vertexShader: uvVertex,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      uniform float uOn;
      varying vec2 vUv;
      void main() {
        vec4 t = texture2D(uMap, vUv);
        vec4 b = texture2D(uMap, vUv, 3.0);
        vec3 c = t.rgb * t.a * 1.25 + vec3(0.4, 0.6, 1.0) * b.a * 0.35;
        gl_FragColor = vec4(c * uOn, 1.0);
      }
    `,
  });

export function Projection({ n, world, chapter, index }: { n: Niche; world: World; chapter: Chapter; index: number }) {
  const into = useMemo(() => n.normal.clone().negate(), [n]);
  const right = useMemo(() => rightOf(into), [into]);
  const q = useMemo(() => new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(right, UP, n.normal)), [right, n]);
  const photo = useMemo(() => photoTexture(chapter, index), [chapter, index]);
  const screen = useMemo(() => screenMaterial(photo), [photo]);
  const clip = useRef<ReturnType<typeof clipTexture> | null>(null);
  const text = useMemo(() => typed(chapter, world, index), [chapter, world, index]);
  const words = useMemo(() => glowText(text.tex), [text]);
  const screenAt = useMemo(() => n.back.clone().addScaledVector(n.normal, 0.015), [n]);
  const textAt = useMemo(
    () => n.face.clone().addScaledVector(right, n.w / 2 + 0.3 + TEXT_W / 2).addScaledVector(n.normal, 0.26).setY(n.back.y + 0.1),
    [n, right],
  );
  useEffect(() => {
    if (!chapter.video) return;
    const c = clipTexture(chapter.video);
    clip.current = c;
    return () => {
      clip.current = null;
      c.dispose();
    };
  }, [chapter.video]);
  useEffect(() => () => {
    screen.dispose();
    words.dispose();
    text.tex.dispose();
  }, [screen, words, text]);

  const develop = useDevelop(index, 5.5);
  const side = useRef<Mesh>(null);
  useFrame(({ clock }) => {
    // on an upright phone the words are in the card below, and these would only be cut off
    if (side.current) side.current.visible = layout.portrait < 0.5;
    const t = clock.elapsedTime;
    const on = smooth(0, 0.25, develop.current);
    let map: Texture = photo;
    const c = clip.current;
    if (c) {
      // only decode while the niche is on screen
      c.playing = Math.abs(useStory.getState().s - CHAPTER_KEYS[index].a) < 0.7;
      if (c.ready) map = c.tex;
    }
    screen.uniforms.uMap.value = map;
    const [w, h] = fit(aspectOf(map), PHOTO_MAX_W * 0.9, PHOTO_MAX_H * 0.85);
    (screen.uniforms.uSize.value as Vector2).set(w / PHOTO_MAX_W, h / PHOTO_MAX_H);
    screen.uniforms.uOn.value = on;
    screen.uniforms.uTime.value = t;
    const typing = smooth(0.25, 1, develop.current);
    text.set(typing, typing > 0 && Math.sin(t * 6) > 0);
  });

  return (
    <>
      <mesh position={screenAt} quaternion={q} material={screen} renderOrder={3}>
        <planeGeometry args={[PHOTO_MAX_W, PHOTO_MAX_H]} />
      </mesh>
      <mesh ref={side} position={textAt} quaternion={q} material={words} renderOrder={3}>
        <planeGeometry args={[TEXT_W, TEXT_H]} />
      </mesh>
    </>
  );
}

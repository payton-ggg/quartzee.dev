import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import {
  AdditiveBlending,
  BufferGeometry,
  DoubleSide,
  Float32BufferAttribute,
  Matrix4,
  Quaternion,
  ShaderMaterial,
  type Texture,
  Vector2,
  Vector3,
} from "three";
import type { Chapter, World } from "@/content";
import type { Niche } from "@/lib/enfilade";
import { UP, smooth } from "@/lib/path";
import { photoTexture } from "../photo";
import { aspectOf, canvasTexture, fit, fonts, grainGlsl, kicker, rightOf, useDevelop, uvVertex, wrap } from "./common";

/*
 * Code's chapters: moonlight from the high windows throws the photo onto the
 * back of the niche, like a projector, flickering on; beside it, on the
 * wall, the text types itself out in cold light.
 */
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
        float inside = smoothstep(0.0, 0.01, p.x) * smoothstep(1.0, 0.99, p.x) * smoothstep(0.0, 0.01, p.y) * smoothstep(1.0, 0.99, p.y);
        // the lamp warming up: a few stutters, then steady, a slow breathing after
        float on = uOn * (uOn < 0.95 ? step(0.35, hash(vec2(floor(uTime * 14.0), 1.0))) : 1.0);
        float blur = (1.0 - uOn) * 3.0;
        vec3 c = texture2D(uMap, clamp(p, 0.0, 1.0), blur).rgb;
        c = mix(vec3(lum(c)), c, 0.8) * vec3(0.9, 0.98, 1.15) * 1.6;
        float scan = 0.94 + 0.06 * sin(vUv.y * 900.0 + uTime * 3.0);
        float dust = 0.9 + 0.1 * noise(p * 60.0 + uTime * 0.6);
        float halo = (1.0 - inside) * 0.12 * smoothstep(0.25, 0.0, max(abs(p.x - 0.5), abs(p.y - 0.5)) - 0.5);
        vec3 col = (c * inside * scan * dust + vec3(0.5, 0.65, 1.0) * halo) * on * (0.93 + 0.07 * sin(uTime * 1.7));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
}

/** The beam: a pyramid of light from the lamp to the picture, fading towards the lamp. */
function beamGeometry(apex: Vector3, corners: Vector3[]) {
  const pos: number[] = [];
  const t: number[] = [];
  for (let i = 0; i < 4; i++) {
    const a = corners[i];
    const b = corners[(i + 1) % 4];
    pos.push(apex.x, apex.y, apex.z, a.x, a.y, a.z, b.x, b.y, b.z);
    t.push(0, 1, 1);
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(pos, 3));
  g.setAttribute("aT", new Float32BufferAttribute(t, 1));
  return g;
}

const beamMaterial = () =>
  new ShaderMaterial({
    uniforms: { uOn: { value: 0 }, uTime: { value: 0 } },
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    side: DoubleSide,
    toneMapped: false,
    vertexShader: /* glsl */ `
      attribute float aT;
      varying float vT;
      varying vec3 vW;
      void main() {
        vT = aT;
        vW = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uOn;
      uniform float uTime;
      varying float vT;
      varying vec3 vW;
      ${grainGlsl}
      void main() {
        float motes = 0.75 + 0.25 * noise(vW.xy * 6.0 + vec2(0.0, uTime * 0.2)) * noise(vW.zy * 5.0 - uTime * 0.15);
        float a = pow(vT, 2.2) * 0.05 * uOn * motes;
        gl_FragColor = vec4(vec3(0.55, 0.7, 1.0) * a, 1.0);
      }
    `,
  });

/** The text, typed out to `chars` characters, with a block cursor. */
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
  return {
    tex,
    set(n: number, blink: boolean) {
      const c = Math.round(n * total);
      if (c === chars && blink === cursor) return;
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
  const beam = useMemo(() => beamMaterial(), []);
  const text = useMemo(() => typed(chapter, world, index), [chapter, world, index]);
  const words = useMemo(() => glowText(text.tex), [text]);
  const screenAt = useMemo(() => n.back.clone().addScaledVector(n.normal, 0.015), [n]);
  const textAt = useMemo(
    () => n.face.clone().addScaledVector(right, n.w / 2 + 0.3 + TEXT_W / 2).addScaledVector(n.normal, 0.26).setY(n.back.y + 0.1),
    [n, right],
  );
  // the lamp: high up the hall, towards the windows (the left wall)
  const beamGeo = useMemo(() => {
    const apex = n.face.clone().addScaledVector(n.normal, 4.2).setY(n.back.y + 6.5).addScaledVector(right, -1.2);
    const hw = PHOTO_MAX_W / 2;
    const hh = PHOTO_MAX_H / 2;
    const corners = [
      [-hw, -hh],
      [hw, -hh],
      [hw, hh],
      [-hw, hh],
    ].map(([x, y]) => screenAt.clone().addScaledVector(right, x * 0.9).add(UP.clone().multiplyScalar(y * 0.9)));
    return beamGeometry(apex, corners);
  }, [n, right, screenAt]);
  useEffect(() => () => {
    screen.dispose();
    beam.dispose();
    words.dispose();
    beamGeo.dispose();
    text.tex.dispose();
  }, [screen, beam, words, beamGeo, text]);

  const develop = useDevelop(index, 5.5);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    const on = smooth(0, 0.25, develop.current);
    const [w, h] = fit(aspectOf(photo), PHOTO_MAX_W * 0.9, PHOTO_MAX_H * 0.85);
    (screen.uniforms.uSize.value as Vector2).set(w / PHOTO_MAX_W, h / PHOTO_MAX_H);
    screen.uniforms.uOn.value = on;
    screen.uniforms.uTime.value = t;
    beam.uniforms.uOn.value = on;
    beam.uniforms.uTime.value = t;
    const typing = smooth(0.25, 1, develop.current);
    text.set(typing, typing > 0 && Math.sin(t * 6) > 0);
  });

  return (
    <>
      <mesh position={screenAt} quaternion={q} material={screen} renderOrder={3}>
        <planeGeometry args={[PHOTO_MAX_W, PHOTO_MAX_H]} />
      </mesh>
      <mesh geometry={beamGeo} material={beam} renderOrder={4} frustumCulled={false} />
      <mesh position={textAt} quaternion={q} material={words} renderOrder={3}>
        <planeGeometry args={[TEXT_W, TEXT_H]} />
      </mesh>
    </>
  );
}

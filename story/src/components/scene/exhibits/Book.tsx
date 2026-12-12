import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import { BufferGeometry, Float32BufferAttribute, Matrix4, ShaderMaterial, type Texture, Vector4 } from "three";
import type { Chapter, World } from "@/content";
import type { Book as BookStation } from "@/lib/enfilade";
import { smooth } from "@/lib/path";
import { HIGH_DETAIL } from "@/lib/quality";
import { flicker } from "../baked";
import { photoTexture } from "../photo";
import { aspectOf, canvasTexture, fit, fonts, grainGlsl, kicker, useDevelop, uvVertex, wrap } from "./common";

// the same curve as the lectern pages in build_halls.py; u = 0 at the spine
const lift = (u: number) => 0.03 + 0.035 * Math.sin(Math.PI * (0.15 + 0.85 * u)) * (1 - u * 0.6) + 0.004;

function pageGeometry(side: -1 | 1, w: number, h: number) {
  const n = 16;
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  for (let j = 0; j <= 1; j++) {
    for (let i = 0; i <= n; i++) {
      const u = i / n;
      const x = side * (0.02 + u * w);
      pos.push(x, (j - 0.5) * h, lift(u));
      uv.push(side < 0 ? 1 - u : u, j);
    }
  }
  for (let i = 0; i < n; i++) {
    const a = i;
    const b = i + 1;
    const c = n + 1 + i + 1;
    const d = n + 1 + i;
    if (side > 0) idx.push(a, b, c, a, c, d);
    else idx.push(a, c, b, a, d, c);
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}

const paperGlsl = /* glsl */ `
  vec3 paperAt(vec2 uv, float spine, float flick) {
    float gutter = abs(uv.x - spine);
    float edge = min(min(uv.x, 1.0 - uv.x), min(uv.y, 1.0 - uv.y));
    vec3 c = vec3(0.36, 0.27, 0.155) * (0.9 + 0.08 * noise(uv * vec2(7.0, 11.0)) + 0.04 * noise(uv * 160.0));
    c *= mix(0.45, 1.0, smoothstep(0.0, 0.22, gutter)) * mix(0.78, 1.0, smoothstep(0.0, 0.06, edge));
    float outer = abs(uv.x - (1.0 - spine));
    c *= 1.0 - 0.12 * (1.0 - smoothstep(0.0, 0.025, outer)) * step(0.5, fract(outer * 900.0));
    #ifdef HIGH_DETAIL
      // laid paper: chain lines across, fine laid lines along, long fibres, a few foxing spots,
      // the curl of the page catching the light towards the fore-edge
      float laid = 0.012 * sin(uv.y * 1400.0) + 0.02 * smoothstep(0.92, 1.0, sin(uv.x * 60.0));
      float fibre = noise(vec2(uv.x * 900.0, uv.y * 90.0)) * noise(vec2(uv.x * 70.0, uv.y * 700.0));
      float fox = smoothstep(0.78, 0.92, noise(uv * vec2(9.0, 13.0) + 3.7)) * noise(uv * 60.0);
      c *= 1.0 + laid - 0.1 * fibre;
      c = mix(c, vec3(0.3, 0.17, 0.07), fox * 0.35);
      c *= 0.94 + 0.12 * sin(3.14159 * (0.15 + 0.85 * gutter * 2.0));
      // the deckle: the outer edge is torn, not cut
      float deckle = noise(vec2(uv.y * 80.0, 1.0)) * 0.012;
      c *= smoothstep(0.0, 0.006, outer - deckle) * 0.7 + 0.3;
    #endif
    return c * (0.84 + 0.12 * flick);
  }
`;

const defines = HIGH_DETAIL ? { HIGH_DETAIL: "" } : {};

function photoMaterial(map: Texture) {
  return new ShaderMaterial({
    defines,
    uniforms: { uMap: { value: map }, uRect: { value: new Vector4(0.1, 0.1, 0.9, 0.9) }, uReveal: { value: 0 }, uFlicker: flicker },
    vertexShader: uvVertex,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      uniform vec4 uRect;
      uniform float uReveal;
      uniform float uFlicker;
      varying vec2 vUv;
      ${grainGlsl}
      ${paperGlsl}
      void main() {
        vec2 p = (vUv - uRect.xy) / (uRect.zw - uRect.xy);
        float inside = step(0.0, p.x) * step(p.x, 1.0) * step(0.0, p.y) * step(p.y, 1.0);
        vec2 q = (vUv - vec2(0.012, -0.01) - uRect.xy) / (uRect.zw - uRect.xy);
        float sh = smoothstep(-0.03, 0.0, min(min(q.x, 1.0 - q.x), min(q.y, 1.0 - q.y)));
        vec3 photo = texture2D(uMap, clamp(p, 0.0, 1.0)).rgb;
        float g = noise(p * 140.0) * 0.25 + noise(p * 7.0) * 0.25;
        float dev = clamp(uReveal * 1.6 - ((1.0 - lum(photo)) * 0.4 + g) * (1.0 - uReveal), 0.0, 1.0);
        vec3 paper = paperAt(vUv, 1.0, uFlicker);
        vec3 print = mix(paper * 1.1, photo * vec3(0.86, 0.78, 0.64), dev) * (0.84 + 0.12 * uFlicker);
        vec3 page = paper * (1.0 - sh * 0.35 * (1.0 - inside) * uReveal);
        gl_FragColor = vec4(mix(page, print, inside * smoothstep(0.0, 0.25, uReveal)), 1.0);
        #include <colorspace_fragment>
      }
    `,
  });
}

function inkMaterial(map: Texture) {
  return new ShaderMaterial({
    defines,
    uniforms: { uMap: { value: map }, uReveal: { value: 0 }, uFlicker: flicker },
    vertexShader: uvVertex,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      uniform float uReveal;
      uniform float uFlicker;
      varying vec2 vUv;
      ${grainGlsl}
      ${paperGlsl}
      void main() {
        vec4 t = texture2D(uMap, vUv);
        float front = uReveal * 1.15 - (1.0 - vUv.y) + noise(vUv * vec2(60.0, 9.0)) * 0.05;
        float a = t.a * smoothstep(0.0, 0.04, front);
        gl_FragColor = vec4(mix(paperAt(vUv, 0.0, uFlicker), t.rgb, a), 1.0);
        #include <colorspace_fragment>
      }
    `,
  });
}

function pageText(chapter: Chapter, world: World, index: number, aspect: number) {
  const W = 1024;
  return canvasTexture(W, Math.round(W / aspect), (ctx, c) => {
    const { serif, sans } = fonts();
    const m = W * 0.1;
    const w = W - 2 * m;
    const ink = "rgb(44, 26, 14)";
    let y = c.height * 0.14;
    ctx.fillStyle = "rgb(120, 78, 34)";
    ctx.font = `500 34px ${sans}`;
    ctx.letterSpacing = "6px";
    ctx.fillText(kicker(chapter, world, index), m, y);
    ctx.letterSpacing = "0px";
    y += 110;
    ctx.fillStyle = ink;
    ctx.font = `italic 500 120px ${serif}`;
    for (const l of wrap(ctx, chapter.title, w)) {
      ctx.fillText(l, m, y);
      y += 118;
    }
    ctx.font = `italic 400 52px ${serif}`;
    ctx.fillStyle = "rgb(96, 62, 30)";
    ctx.fillText(chapter.years, m, y + 6);
    y += 74;
    ctx.fillRect(m, y, 120, 2);
    y += 80;
    ctx.fillStyle = ink;
    ctx.font = `500 62px ${serif}`;
    for (const l of wrap(ctx, chapter.body, w)) {
      ctx.fillText(l, m, y);
      y += 84;
    }
  });
}

export function Book({ book, world, chapter, index }: { book: BookStation; world: World; chapter: Chapter; index: number }) {
  const frame = useMemo(() => {
    const origin = book.centre.clone().addScaledVector(book.normal, -0.075);
    return new Matrix4().makeBasis(book.right, book.up, book.normal).setPosition(origin);
  }, [book]);
  const left = useMemo(() => pageGeometry(-1, book.w, book.h), [book]);
  const right = useMemo(() => pageGeometry(1, book.w, book.h), [book]);
  const photo = useMemo(() => photoMaterial(photoTexture(chapter, index)), [chapter, index]);
  const ink = useMemo(
    () => inkMaterial(pageText(chapter, world, index, book.w / book.h)),
    [chapter, world, index, book],
  );
  useEffect(() => () => {
    photo.dispose();
    ink.dispose();
  }, [photo, ink]);

  const develop = useDevelop(index, 3.6);
  useFrame(() => {
    const aspect = aspectOf(photo.uniforms.uMap.value as Texture) / (book.w / book.h);
    const [w, h] = fit(aspect, 0.8, 0.74);
    (photo.uniforms.uRect.value as Vector4).set(0.5 - w / 2, 0.53 - h / 2, 0.5 + w / 2, 0.53 + h / 2);
    photo.uniforms.uReveal.value = smooth(0.0, 0.7, develop.current);
    ink.uniforms.uReveal.value = smooth(0.25, 1, develop.current);
  });

  return (
    <group matrixAutoUpdate={false} matrix={frame}>
      <mesh geometry={left} material={photo} renderOrder={3} />
      <mesh geometry={right} material={ink} renderOrder={3} />
    </group>
  );
}

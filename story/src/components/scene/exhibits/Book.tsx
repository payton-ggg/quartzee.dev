import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import { BufferGeometry, Float32BufferAttribute, Matrix4, ShaderMaterial, type Texture, Vector4 } from "three";
import type { Chapter, World } from "@/content";
import type { Book as BookStation } from "@/lib/enfilade";
import { smooth } from "@/lib/path";
import { flicker } from "../baked";
import { photoTexture } from "../photo";
import { aspectOf, canvasTexture, fit, fonts, grainGlsl, kicker, useDevelop, uvVertex, wrap } from "./common";

/*
 * School's chapters: great books open on lecterns. Once the camera is over
 * the book, the photo develops on the left page and the text writes itself
 * in ink on the right, top to bottom.
 */

/** The page's rise off the board, as modelled (build_halls.py, lectern): u = 0 at the spine, 1 at the edge. */
const lift = (u: number) => 0.03 + 0.035 * Math.sin(Math.PI * (0.15 + 0.85 * u)) * (1 - u * 0.6) + 0.004;

/** One page's surface, in the book's frame (x across, y up the slope, z out); uv 0..1 left to right as seen. */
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

/** Old paper, warm and dim, darker into the gutter and at the edges. */
const paperGlsl = /* glsl */ `
  vec3 paperAt(vec2 uv, float spine, float flick) {
    float gutter = abs(uv.x - spine);
    float edge = min(min(uv.x, 1.0 - uv.x), min(uv.y, 1.0 - uv.y));
    vec3 c = vec3(0.36, 0.27, 0.155) * (0.9 + 0.08 * noise(uv * vec2(7.0, 11.0)) + 0.04 * noise(uv * 160.0));
    c *= mix(0.45, 1.0, smoothstep(0.0, 0.22, gutter)) * mix(0.78, 1.0, smoothstep(0.0, 0.06, edge));
    return c * (0.84 + 0.12 * flick);
  }
`;

/** The print pasted on the left page: it comes up out of the paper like a photo in the tray. */
function photoMaterial(map: Texture) {
  return new ShaderMaterial({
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
        // a soft shadow under the print, to the lower right
        vec2 q = (vUv - vec2(0.012, -0.01) - uRect.xy) / (uRect.zw - uRect.xy);
        float sh = smoothstep(-0.03, 0.0, min(min(q.x, 1.0 - q.x), min(q.y, 1.0 - q.y)));
        vec3 photo = texture2D(uMap, clamp(p, 0.0, 1.0)).rgb;
        float g = noise(p * 140.0) * 0.25 + noise(p * 7.0) * 0.25;
        float dev = clamp(uReveal * 1.7 - (1.0 - lum(photo)) * 0.4 - g, 0.0, 1.0);
        vec3 paper = paperAt(vUv, 1.0, uFlicker);
        vec3 print = mix(paper * 1.1, photo * vec3(0.86, 0.78, 0.64), dev) * (0.84 + 0.12 * uFlicker);
        vec3 page = paper * (1.0 - sh * 0.35 * (1.0 - inside) * uReveal);
        gl_FragColor = vec4(mix(page, print, inside * smoothstep(0.0, 0.25, uReveal)), 1.0);
        #include <colorspace_fragment>
      }
    `,
  });
}

/** The text on the right page, in ink: it writes itself from the top down. */
function inkMaterial(map: Texture) {
  return new ShaderMaterial({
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

/** The right page's text, set like a manuscript. */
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
    // fit the print to the page, whatever its shape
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

import { useFrame } from "@react-three/fiber";
import { useRef } from "react";
import { CanvasTexture, SRGBColorSpace, type Texture, Vector3 } from "three";
import type { Chapter, World } from "@/content";
import { CHAPTER_KEYS, UP } from "@/lib/path";
import { useStory } from "@/lib/store";

/**
 * How far a chapter's exhibit has come to life, 0..1: it starts once the
 * camera is at rest in front of it and takes `seconds`; once passed it stays
 * whole, and coming back from before it, it is undone.
 */
export function useDevelop(index: number, seconds = 3.4) {
  const v = useRef(0);
  useFrame((_, dt) => {
    const { s } = useStory.getState();
    const at = CHAPTER_KEYS[index].a;
    if (s < at - 0.04) v.current = Math.max(0, v.current - dt * 1.2);
    else if (s > at + 0.3) v.current = Math.min(1, v.current + dt * 1.2);
    else if (Math.abs(s - at) < 0.06) v.current = Math.min(1, v.current + dt / seconds);
  }, -1);
  return v;
}

/** The viewer's right, looking along `into`. */
export const rightOf = (into: Vector3) => new Vector3().crossVectors(into, UP).normalize();

/** The width / height of a texture's image, once it is in (else `fallback`). */
export function aspectOf(t: Texture, fallback = 0.8) {
  const img = t.image as { width?: number; height?: number } | undefined;
  return img?.width && img.height ? img.width / img.height : fallback;
}

/** Fits a picture of `aspect` into a box w x h; returns its size. */
export function fit(aspect: number, w: number, h: number): [number, number] {
  return aspect > w / h ? [w, w / aspect] : [h * aspect, h];
}

export const fonts = () => {
  const css = getComputedStyle(document.body);
  return {
    serif: css.getPropertyValue("--font-cormorant").trim() || "Georgia, serif",
    sans: css.getPropertyValue("--font-inter").trim() || "system-ui, sans-serif",
    mono: "ui-monospace, 'SF Mono', Menlo, Consolas, 'Liberation Mono', monospace",
  };
};

export function wrap(ctx: CanvasRenderingContext2D, text: string, width: number) {
  const lines: string[] = [];
  let line = "";
  for (const word of text.split(/\s+/)) {
    const next = line ? `${line} ${word}` : word;
    if (ctx.measureText(next).width > width && line) {
      lines.push(line);
      line = word;
    } else line = next;
  }
  if (line) lines.push(line);
  return lines;
}

export const kicker = (chapter: Chapter, world: World, index: number) =>
  `${String(index + 1).padStart(2, "0")}  ·  ${world.numeral} · ${world.name}`.toUpperCase();

/** A canvas texture drawn by `draw`, again once the page's fonts are in. */
export function canvasTexture(w: number, h: number, draw: (ctx: CanvasRenderingContext2D, c: HTMLCanvasElement) => void) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const tex = new CanvasTexture(c);
  tex.colorSpace = SRGBColorSpace;
  tex.anisotropy = 8;
  const run = () => {
    const ctx = c.getContext("2d")!;
    ctx.clearRect(0, 0, w, h);
    draw(ctx, c);
    tex.needsUpdate = true;
  };
  run();
  document.fonts?.ready.then(run);
  return tex;
}

export const grainGlsl = /* glsl */ `
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
  }
  float lum(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }
`;

export const uvVertex = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

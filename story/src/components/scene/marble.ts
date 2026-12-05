import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from "three";

/* Small, dependency-free value noise for generating the marble texture. */
function hash(x: number, y: number, seed: number) {
  const h = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453;
  return h - Math.floor(h);
}
function noise(x: number, y: number, seed: number) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const u = xf * xf * (3 - 2 * xf);
  const v = yf * yf * (3 - 2 * yf);
  const a = hash(xi, yi, seed);
  const b = hash(xi + 1, yi, seed);
  const c = hash(xi, yi + 1, seed);
  const d = hash(xi + 1, yi + 1, seed);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function fbm(x: number, y: number, seed: number) {
  let sum = 0;
  let amp = 0.5;
  let f = 1;
  for (let o = 0; o < 5; o++) {
    sum += amp * noise(x * f, y * f, seed + o * 13);
    f *= 2;
    amp *= 0.5;
  }
  return sum;
}

const cache = new Map<number, CanvasTexture>();

/**
 * Procedural white Carrara-style marble: a warm white base with soft grey
 * veins. Generated once per seed on a canvas, tileable enough for columns.
 */
export function marbleTexture(seed = 1, size = 512) {
  const hit = cache.get(seed);
  if (hit) return hit;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  const img = ctx.createImageData(size, size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      // Sample on a torus so the texture tiles seamlessly.
      const ax = (x / size) * Math.PI * 2;
      const ay = (y / size) * Math.PI * 2;
      const nx = Math.cos(ax) * 1.6;
      const ny = Math.sin(ax) * 1.6;
      const nz = Math.cos(ay) * 1.6 + Math.sin(ay) * 0.7;
      const turb = fbm(nx * 1.7 + nz, ny * 1.7 - nz, seed) * 4.5;
      const vein = Math.abs(Math.sin((nx * 0.8 + ny * 0.5 + nz * 0.9) * 1.4 + turb));
      const vein2 = Math.abs(Math.sin((ny - nz * 0.7) * 3.1 + turb * 1.6 + 2.0));
      const cloud = fbm(nx * 2.5 + 10, nz * 2.5 - ny * 2, seed + 3);
      // thin, sparse veins: only the very bottom of |sin| darkens
      const v = Math.min(Math.pow(vein, 0.09), Math.pow(vein2, 0.05) * 0.4 + 0.6);
      const shade = 0.9 + (cloud - 0.5) * 0.08 - (1 - v) * 0.5;
      const i = (y * size + x) * 4;
      img.data[i] = Math.min(255, shade * 246);
      img.data[i + 1] = Math.min(255, shade * 243);
      img.data[i + 2] = Math.min(255, shade * 236);
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new CanvasTexture(canvas);
  tex.colorSpace = SRGBColorSpace;
  tex.wrapS = tex.wrapT = RepeatWrapping;
  tex.anisotropy = 8;
  cache.set(seed, tex);
  return tex;
}

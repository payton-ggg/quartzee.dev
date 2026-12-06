import { CanvasTexture, MeshStandardMaterial, RepeatWrapping, SRGBColorSpace } from "three";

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

/**
 * Marble for scanned statues: they come without UVs, so the vein texture is
 * projected from three sides in world space (triplanar) and blended by the
 * surface normal. Works for instanced meshes too (columns of the city).
 */
export function statueMarble(seed = 3, scale = 0.35) {
  const map = marbleTexture(seed);
  const mat = new MeshStandardMaterial({ color: "#ffffff", roughness: 0.5, metalness: 0 });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uVeins = { value: map };
    shader.uniforms.uVeinScale = { value: scale };
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vTriPos;\nvarying vec3 vTriN;")
      .replace(
        "#include <worldpos_vertex>",
        `#include <worldpos_vertex>
        vec4 triP = vec4(transformed, 1.0);
        vec3 triN = objectNormal;
        #ifdef USE_INSTANCING
        triP = instanceMatrix * triP;
        triN = mat3(instanceMatrix) * triN;
        #endif
        vTriPos = (modelMatrix * triP).xyz;
        vTriN = normalize(mat3(modelMatrix) * triN);`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        "#include <common>\nuniform sampler2D uVeins;\nuniform float uVeinScale;\nvarying vec3 vTriPos;\nvarying vec3 vTriN;",
      )
      .replace(
        "#include <map_fragment>",
        `vec3 tw = pow(abs(normalize(vTriN)), vec3(4.0));
        tw /= (tw.x + tw.y + tw.z);
        vec3 tp = vTriPos * uVeinScale;
        vec4 veins = texture2D(uVeins, tp.yz) * tw.x + texture2D(uVeins, tp.xz) * tw.y + texture2D(uVeins, tp.xy) * tw.z;
        diffuseColor *= veins;`,
      );
  };
  mat.customProgramCacheKey = () => `statue-marble-${seed}`;
  return mat;
}

/**
 * Adds a warm rim light to a marble material: edges seen side-on glow gold.
 * Returns the uniform that sets its strength (0 = off).
 */
export function withRim(mat: MeshStandardMaterial, key: string) {
  const uRim = { value: 0 };
  const base = mat.onBeforeCompile;
  mat.onBeforeCompile = (shader, renderer) => {
    base.call(mat, shader, renderer);
    shader.uniforms.uRim = uRim;
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform float uRim;")
      .replace(
        "#include <emissivemap_fragment>",
        `#include <emissivemap_fragment>
        float rimF = pow(1.0 - abs(dot(normalize(normal), normalize(vViewPosition))), 3.0);
        totalEmissiveRadiance += vec3(0.78, 0.55, 0.22) * rimF * uRim;`,
      );
  };
  const prev = mat.customProgramCacheKey.bind(mat);
  mat.customProgramCacheKey = () => `${prev()}-rim-${key}`;
  return uRim;
}

/**
 * Plain dressed stone for the buildings of the city: veined marble at that
 * size reads as wallpaper, so the walls keep only their colour and let the
 * light and shadow model them.
 */
export function buildingStone(color = "#e3d9c8") {
  return new MeshStandardMaterial({ color, roughness: 0.78, metalness: 0 });
}

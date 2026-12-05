import { BufferAttribute, BufferGeometry, Color, MeshStandardMaterial, Vector3 } from "three";

/**
 * Kintsugi shattering for scanned statues.
 *
 * The mesh is split into Voronoi shards: every triangle belongs to the
 * nearest of SEEDS points scattered over the surface. The fragment shader
 * knows the same points, so it can draw the borders between shards as gold
 * cracks (uCrack). A vertex shader flies each shard out from the centre,
 * turning and shrinking as it goes: uShatter 0 = whole, 1 = scattered. Run
 * it backwards and the shards fly in and form the statue, gold seams and all.
 *
 * Also adds a warm rim light (uRim): the edges of the marble catch the light.
 */

export const SEEDS = 44;
const GOLD = new Color("#c8923a");

function rand(i: number, k: number) {
  const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453;
  return x - Math.floor(x);
}

/** Read a (possibly quantized) geometry into plain non-indexed float arrays. */
function unpack(src: BufferGeometry) {
  const pos = src.getAttribute("position");
  const nrm = src.getAttribute("normal");
  const index = src.index;
  const count = index ? index.count : pos.count;
  const p = new Float32Array(count * 3);
  const n = new Float32Array(count * 3);
  // Quantized scans store int16: read components (denormalized) rather than the raw array.
  for (let v = 0; v < count; v++) {
    const i = index ? index.getX(v) : v;
    for (let k = 0; k < 3; k++) {
      p[v * 3 + k] = pos.getComponent(i, k);
      n[v * 3 + k] = nrm ? nrm.getComponent(i, k) : 0;
    }
  }
  return { p, n, count, hasNormals: !!nrm };
}

/**
 * Shard seeds: points picked from the surface itself, so shards are even in
 * size, and kept apart (two seeds close together would leave a wide smear of
 * gold between them instead of a crack).
 */
function pickSeeds(p: Float32Array, count: number, salt: number) {
  let lo = new Vector3(Infinity, Infinity, Infinity);
  let hi = new Vector3(-Infinity, -Infinity, -Infinity);
  const v = new Vector3();
  for (let i = 0; i < count; i++) {
    v.fromArray(p, i * 3);
    lo = lo.min(v);
    hi = hi.max(v);
  }
  let minD = lo.distanceTo(hi) * 0.12;
  const seeds: Vector3[] = [];
  for (let tries = 0; seeds.length < SEEDS; tries++) {
    const c = new Vector3().fromArray(p, Math.floor(rand(tries, salt) * count) * 3);
    if (seeds.every((s) => s.distanceTo(c) >= minD)) seeds.push(c);
    if (tries % 400 === 399) minD *= 0.85; // relax if the surface is small
  }
  return seeds;
}

/**
 * Non-indexed copy of a geometry with, per vertex, its shard's centre and a
 * random seed. Returns the shard seeds too (for the crack shader).
 */
export function shardGeometry(src: BufferGeometry, salt = 1) {
  const { p, n, count, hasNormals } = unpack(src);
  const seeds = pickSeeds(p, count, salt);
  const sums = seeds.map(() => [0, 0, 0, 0]);
  const triShard = new Int32Array(count / 3);
  const c = new Vector3();
  for (let t = 0; t < count / 3; t++) {
    c.set(
      (p[t * 9] + p[t * 9 + 3] + p[t * 9 + 6]) / 3,
      (p[t * 9 + 1] + p[t * 9 + 4] + p[t * 9 + 7]) / 3,
      (p[t * 9 + 2] + p[t * 9 + 5] + p[t * 9 + 8]) / 3,
    );
    let best = 0;
    let bestD = Infinity;
    seeds.forEach((s, i) => {
      const d = s.distanceToSquared(c);
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    });
    triShard[t] = best;
    sums[best][0] += c.x;
    sums[best][1] += c.y;
    sums[best][2] += c.z;
    sums[best][3]++;
  }
  const shard = new Float32Array(count * 3);
  const rnd = new Float32Array(count * 3);
  for (let v = 0; v < count; v++) {
    const id = triShard[Math.floor(v / 3)];
    const s = sums[id];
    for (let k = 0; k < 3; k++) {
      shard[v * 3 + k] = s[k] / Math.max(1, s[3]);
      rnd[v * 3 + k] = rand(id, k + 7);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(p, 3));
  g.setAttribute("normal", new BufferAttribute(n, 3));
  g.setAttribute("aShard", new BufferAttribute(shard, 3));
  g.setAttribute("aRnd", new BufferAttribute(rnd, 3));
  if (!hasNormals) g.computeVertexNormals();
  g.computeBoundingBox();
  g.computeBoundingSphere();
  return { geometry: g, seeds };
}

export interface ShardUniforms {
  uShatter: { value: number };
  /** Centre the shards fly out from, in the geometry's own space */
  uOrigin: { value: Vector3 };
  /** How far the shards fly, in the geometry's own units */
  uSpread: { value: number };
  uSeeds: { value: Vector3[] };
  /** 0 = no cracks, 1 = full gold cracks */
  uCrack: { value: number };
  /** Crack width, in the geometry's own units */
  uCrackWidth: { value: number };
  /** How brightly the gold glows (bloom picks it up above ~1) */
  uGlow: { value: number };
  uRim: { value: number };
  uGold: { value: Color };
}

/** Adds shards, gold cracks and a rim light to a (marble) MeshStandardMaterial. */
export function withShards(mat: MeshStandardMaterial, key: string): ShardUniforms {
  const u: ShardUniforms = {
    uShatter: { value: 0 },
    uOrigin: { value: new Vector3() },
    uSpread: { value: 1 },
    uSeeds: { value: Array.from({ length: SEEDS }, () => new Vector3()) },
    uCrack: { value: 0 },
    uCrackWidth: { value: 0.01 },
    uGlow: { value: 1 },
    uRim: { value: 0 },
    uGold: { value: GOLD },
  };
  const base = mat.onBeforeCompile;
  mat.onBeforeCompile = (shader, renderer) => {
    base.call(mat, shader, renderer);
    Object.assign(shader.uniforms, u);
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        `#include <common>
        attribute vec3 aShard;
        attribute vec3 aRnd;
        uniform float uShatter;
        uniform vec3 uOrigin;
        uniform float uSpread;
        varying vec3 vRest;
        vec3 spin(vec3 v, vec3 ax, float a) {
          return v * cos(a) + cross(ax, v) * sin(a) + ax * dot(ax, v) * (1.0 - cos(a));
        }`,
      )
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        vRest = transformed;
        if (uShatter > 0.0) {
          // Each shard leaves at its own moment, turns about its own axis,
          // and flies out from the centre (a little upwards, like a burst).
          // Fast at first, then slow: the burst hangs in the air.
          float st = clamp((uShatter - aRnd.x * 0.2) / 0.8, 0.0, 1.0);
          st = 1.0 - pow(1.0 - st, 2.2);
          vec3 ax = normalize(aRnd - 0.5 + 1e-3);
          float ang = st * (1.5 + aRnd.y * 4.0);
          vec3 rel = spin(transformed - aShard, ax, ang) * (1.0 - st * 0.4);
          vec3 dir = normalize(aShard - uOrigin + (aRnd - 0.5) * 0.7);
          float d = st * uSpread * (0.45 + aRnd.z);
          transformed = aShard + rel + dir * d + vec3(0.0, st * uSpread * 0.2, 0.0);
          objectNormal = spin(objectNormal, ax, ang);
          #ifndef FLAT_SHADED
          vNormal = normalize(normalMatrix * objectNormal);
          #endif
        }`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
        uniform vec3 uSeeds[${SEEDS}];
        uniform float uCrack;
        uniform float uCrackWidth;
        uniform float uGlow;
        uniform float uRim;
        uniform vec3 uGold;
        varying vec3 vRest;
        // Distance to the nearest border between two Voronoi shards.
        float crackDist(vec3 x) {
          float d1 = 1e9, d2 = 1e9;
          int i1 = 0;
          for (int i = 0; i < ${SEEDS}; i++) {
            float d = distance(x, uSeeds[i]);
            if (d < d1) { d2 = d1; d1 = d; i1 = i; }
            else if (d < d2) { d2 = d; }
          }
          return (d2 - d1) * 0.5;
        }`,
      )
      .replace(
        "#include <emissivemap_fragment>",
        `#include <emissivemap_fragment>
        if (uCrack > 0.0) {
          float w = uCrackWidth * uCrack;
          float crack = 1.0 - smoothstep(w * 0.4, w, crackDist(vRest));
          crack *= step(0.001, uCrack);
          diffuseColor.rgb = mix(diffuseColor.rgb, uGold * 0.9, crack);
          totalEmissiveRadiance += uGold * crack * uGlow;
        }
        if (uRim > 0.0) {
          float fres = pow(1.0 - abs(dot(normalize(normal), normalize(vViewPosition))), 2.5);
          totalEmissiveRadiance += uGold * fres * uRim;
        }`,
      );
  };
  const prev = mat.customProgramCacheKey.bind(mat);
  mat.customProgramCacheKey = () => `${prev()}-kintsugi-${key}`;
  return u;
}

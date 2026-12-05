import { BufferAttribute, BufferGeometry, MeshStandardMaterial, Vector3 } from "three";

/**
 * Shattering for scanned statues. The mesh is split into shards (triangles
 * grouped by a coarse grid), and a vertex shader flies each shard out from
 * the centre, turning and shrinking as it goes: uShatter 0 = whole,
 * 1 = scattered. Run it backwards and the shards fly in and form the statue.
 */

function rand(i: number, k: number) {
  const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453;
  return x - Math.floor(x);
}

/** Non-indexed copy of a geometry with per-vertex shard centre and random seed. */
export function shardGeometry(src: BufferGeometry, cell: number) {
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
  // Group triangles by the grid cell of their centroid.
  const cells = new Map<string, number>();
  const sums: number[][] = [];
  const triCell = new Int32Array(count / 3);
  for (let t = 0; t < count / 3; t++) {
    const cx = (p[t * 9] + p[t * 9 + 3] + p[t * 9 + 6]) / 3;
    const cy = (p[t * 9 + 1] + p[t * 9 + 4] + p[t * 9 + 7]) / 3;
    const cz = (p[t * 9 + 2] + p[t * 9 + 5] + p[t * 9 + 8]) / 3;
    const key = `${Math.floor(cx / cell)},${Math.floor(cy / cell)},${Math.floor(cz / cell)}`;
    let id = cells.get(key);
    if (id === undefined) {
      id = sums.length;
      cells.set(key, id);
      sums.push([0, 0, 0, 0]);
    }
    sums[id][0] += cx;
    sums[id][1] += cy;
    sums[id][2] += cz;
    sums[id][3]++;
    triCell[t] = id;
  }
  const shard = new Float32Array(count * 3);
  const rnd = new Float32Array(count * 3);
  for (let v = 0; v < count; v++) {
    const id = triCell[Math.floor(v / 3)];
    const s = sums[id];
    for (let k = 0; k < 3; k++) {
      shard[v * 3 + k] = s[k] / s[3];
      rnd[v * 3 + k] = rand(id, k);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(p, 3));
  g.setAttribute("normal", new BufferAttribute(n, 3));
  g.setAttribute("aShard", new BufferAttribute(shard, 3));
  g.setAttribute("aRnd", new BufferAttribute(rnd, 3));
  if (!nrm) g.computeVertexNormals();
  g.computeBoundingBox();
  g.computeBoundingSphere();
  return g;
}

export interface ShardUniforms {
  uShatter: { value: number };
  /** Centre the shards fly out from, in the geometry's own space */
  uOrigin: { value: Vector3 };
  /** How far the shards fly, in the geometry's own units */
  uSpread: { value: number };
}

/** Adds the shard flight to a (marble) MeshStandardMaterial; returns its uniforms. */
export function withShards(mat: MeshStandardMaterial, key: string): ShardUniforms {
  const u: ShardUniforms = {
    uShatter: { value: 0 },
    uOrigin: { value: new Vector3() },
    uSpread: { value: 1 },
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
        vec3 spin(vec3 v, vec3 ax, float a) {
          return v * cos(a) + cross(ax, v) * sin(a) + ax * dot(ax, v) * (1.0 - cos(a));
        }`,
      )
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        if (uShatter > 0.0) {
          // Each shard leaves at its own moment, turns about its own axis,
          // and flies out from the centre (a little upwards, like a burst).
          float st = clamp((uShatter - aRnd.x * 0.25) / 0.75, 0.0, 1.0);
          st = st * st * (3.0 - 2.0 * st);
          vec3 ax = normalize(aRnd - 0.5 + 1e-3);
          float ang = st * (2.0 + aRnd.y * 6.0);
          vec3 rel = spin(transformed - aShard, ax, ang) * (1.0 - st * 0.5);
          vec3 dir = normalize(aShard - uOrigin + (aRnd - 0.5) * 0.8);
          float d = st * uSpread * (0.5 + aRnd.z);
          transformed = aShard + rel + dir * d + vec3(0.0, st * uSpread * 0.25, 0.0);
          objectNormal = spin(objectNormal, ax, ang);
          #ifndef FLAT_SHADED
          vNormal = normalize(normalMatrix * objectNormal);
          #endif
        }`,
      );
  };
  const prev = mat.customProgramCacheKey.bind(mat);
  mat.customProgramCacheKey = () => `${prev()}-shards-${key}`;
  return u;
}

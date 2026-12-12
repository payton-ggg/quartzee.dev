import {
  AdditiveBlending,
  BufferGeometry,
  DoubleSide,
  FrontSide,
  Float32BufferAttribute,
  type Group,
  type Mesh,
  MeshStandardMaterial,
  ShaderMaterial,
  SRGBColorSpace,
  type Texture,
  Vector3,
} from "three";
import { useMemo } from "react";

export const flicker = { value: 1 };

// meshopt stores positions and UVs as integers scaled by the node transform: undo both
export function bakedGeometry(scene: Group) {
  let mesh: Mesh | null = null;
  scene.updateMatrixWorld(true);
  scene.traverse((o) => {
    if (!mesh && (o as Mesh).isMesh) mesh = o as Mesh;
  });
  const m = mesh! as Mesh;
  const geometry = new BufferGeometry();
  for (const name of ["position", "uv", "normal", "color"]) {
    const a = m.geometry.getAttribute(name);
    if (!a) continue;
    const out = new Float32Array(a.count * a.itemSize);
    for (let i = 0; i < a.count; i++)
      for (let k = 0; k < a.itemSize; k++) out[i * a.itemSize + k] = a.getComponent(i, k);
    geometry.setAttribute(name, new Float32BufferAttribute(out, a.itemSize));
  }
  geometry.setIndex(m.geometry.index);
  geometry.applyMatrix4(m.matrixWorld);
  if (geometry.getAttribute("normal")) geometry.normalizeNormals();
  geometry.computeBoundingSphere();
  return geometry;
}

export function prepare(tex: Texture) {
  tex.flipY = false;
  tex.colorSpace = SRGBColorSpace;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

export type Bake = {
  light: "map" | "vertex";
  /** props: by face as well, with the lecterns' wood, leather and paper above the stones */
  stone: "baked" | "by-face" | "props" | number;
  shade?: boolean;
};

export const STONES = ["marble_01", "beige_wall_001"] as const;
export const STONE_GLSL = /* glsl */ `
  uniform sampler2D uStone0;
  uniform sampler2D uStone1;
  // box projection, as Blender's: three planar looks blended by the normal
  vec3 tiled(sampler2D t, vec3 p, vec3 w) {
    return texture2D(t, p.zy).rgb * w.x + texture2D(t, p.xz).rgb * w.y + texture2D(t, p.xy).rgb * w.z;
  }
  vec3 stone(float id, vec3 p, vec3 n) {
    vec3 w = pow(abs(n), vec3(6.0));
    w /= w.x + w.y + w.z;
    if (id < 0.5) return tiled(uStone0, p / 3.0, w) * vec3(0.74, 0.72, 0.70);
    if (id < 1.5) return tiled(uStone1, p / 2.0, w) * vec3(0.90, 0.84, 0.76);
    if (id < 2.5) return tiled(uStone0, p / 1.5, w) * vec3(0.52, 0.52, 0.53);
    if (id < 3.5) return vec3(-1.0); // the glow beyond the passage
    if (id < 4.5) return tiled(uStone0, p / 3.0, w) * vec3(0.66, 0.64, 0.62);
    return vec3(0.5);
  }
`;

// the lecterns and their books: wood and leather from photos where the device can afford them,
// plain colours where not; paper with a little fibre in it either way
const PROPS_GLSL = /* glsl */ `
  uniform sampler2D uWood;
  uniform sampler2D uLeather;
  float pHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float pNoise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(pHash(i), pHash(i + vec2(1, 0)), u.x), mix(pHash(i + vec2(0, 1)), pHash(i + vec2(1, 1)), u.x), u.y);
  }
  vec3 prop(float id, vec3 p, vec3 n) {
    vec3 w = pow(abs(n), vec3(4.0));
    w /= w.x + w.y + w.z;
    if (id < 6.5) {
      #ifdef PROPS_TEXTURED
        return tiled(uWood, p * 2.2, w) * vec3(0.85, 0.66, 0.54);
      #else
        return vec3(0.12, 0.06, 0.03);
      #endif
    }
    if (id < 7.5) {
      #ifdef PROPS_TEXTURED
        return tiled(uLeather, p * 3.0, w) * vec3(0.55, 0.3, 0.24);
      #else
        return vec3(0.16, 0.05, 0.03);
      #endif
    }
    float fibre = pNoise(p.xz * 180.0 + p.y * 40.0) * 0.5 + pNoise(p.xy * 420.0) * 0.5;
    return vec3(0.8, 0.72, 0.56) * (0.93 + 0.1 * fibre);
  }
`;

export type BakeScale = {
  /** Baked light maps are stored at 1/range so highlights survive 8 bits */
  range: number;
  /** Light baked per vertex is stored at 1/vrange (16-bit) */
  vrange: number;
  fires: Vector3[];
};

export function bakedMaterial(
  bake: Bake,
  map: Texture | null,
  stones: Texture[],
  scale: BakeScale,
  props?: { wood: Texture; leather: Texture } | null,
) {
  const defines: Record<string, string> = {};
  if (bake.light === "map") defines.LIGHT_MAP = "";
  if (bake.stone === "by-face" || bake.stone === "props") defines.STONE_BY_FACE = "";
  if (bake.stone === "props") defines.PROPS = "";
  if (bake.stone === "props" && props) defines.PROPS_TEXTURED = "";
  else if (typeof bake.stone === "number") defines.STONE_ID = bake.stone.toFixed(1);
  if (bake.shade) defines.FIRE_SHADE = "";
  return new ShaderMaterial({
    defines,
    uniforms: {
      uLightMap: { value: map },
      uRange: { value: bake.light === "map" ? scale.range : scale.vrange },
      uFlicker: flicker,
      uStone0: { value: stones[0] },
      uStone1: { value: stones[1] },
      uWood: { value: props?.wood ?? null },
      uLeather: { value: props?.leather ?? null },
      uFires: { value: scale.fires },
    },
    vertexColors: bake.light === "vertex" || bake.stone === "by-face" || bake.stone === "props",
    // the scans are open skins, not all wound the same way
    side: bake.shade ? DoubleSide : FrontSide,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec4 vColor;
      varying vec3 vWorld;
      varying vec3 vNormalW;
      void main() {
        vUv = uv;
        #if defined(USE_COLOR_ALPHA)
          vColor = color;
        #elif defined(USE_COLOR)
          vColor = vec4(color, 1.0);
        #endif
        vWorld = position;
        vNormalW = normal;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uLightMap;
      uniform float uRange;
      uniform float uFlicker;
      #ifdef FIRE_SHADE
        uniform vec3 uFires[${scale.fires.length}];
      #endif
      varying vec2 vUv;
      varying vec4 vColor;
      varying vec3 vWorld;
      varying vec3 vNormalW;
      ${STONE_GLSL}
      ${bake.stone === "props" ? PROPS_GLSL : ""}
      void main() {
        #ifdef LIGHT_MAP
          vec3 light = texture2D(uLightMap, vUv).rgb;
        #else
          vec3 light = vColor.rgb;
        #endif
        light *= uRange * uFlicker;
        vec3 c = light;
        #if defined(STONE_BY_FACE)
          // the stone's id rides in the alpha of the vertex light
          float id = floor(vColor.a * 8.0 + 0.5);
          #ifdef PROPS
            vec3 s = id > 5.5 ? prop(id, vWorld, normalize(vNormalW)) : stone(id, vWorld, normalize(vNormalW));
          #else
            vec3 s = stone(id, vWorld, normalize(vNormalW));
          #endif
          c = s.r < 0.0 ? vec3(1.0, 0.5, 0.22) * 0.18 : light * s;
        #elif defined(STONE_ID)
          c = light * stone(STONE_ID, vWorld, normalize(vNormalW));
        #endif
        #ifdef FIRE_SHADE
          vec3 n = normalize(vNormalW) * (gl_FrontFacing ? 1.0 : -1.0);
          float lit = 0.0, sum = 0.0;
          for (int i = 0; i < ${scale.fires.length}; i++) {
            vec3 l = uFires[i] - vWorld;
            float w = 1.0 / dot(l, l);
            lit += w * max(dot(n, normalize(l)), 0.0);
            sum += w;
          }
          lit /= sum;
          float sky = 0.5 + 0.5 * n.y;
          c *= 0.16 + 1.15 * lit + 0.12 * sky;
        #endif
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }
    `,
  });
}

export const gold = new MeshStandardMaterial({ color: "#b8893a", metalness: 0.9, roughness: 0.28 });

export const bronze = new MeshStandardMaterial({ color: "#8a5a30", metalness: 0.85, roughness: 0.38 });

const fireNoise = /* glsl */ `
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
  }
  float fbm(vec2 p) {
    float v = 0.0, a = 0.5;
    for (int i = 0; i < 4; i++) { v += a * noise(p); p = p * 2.03 + 1.7; a *= 0.5; }
    return v;
  }
  // blackbody-ish: dull red, orange, yellow, a near-white root
  vec3 heat(float t) {
    vec3 c = mix(vec3(0.35, 0.03, 0.0), vec3(1.0, 0.28, 0.02), smoothstep(0.0, 0.35, t));
    c = mix(c, vec3(1.0, 0.62, 0.12), smoothstep(0.3, 0.65, t));
    return mix(c, vec3(1.0, 0.9, 0.62), smoothstep(0.65, 1.0, t));
  }
`;

export const flameMaterial = new ShaderMaterial({
  uniforms: { uTime: { value: 0 }, uOn: { value: 1 } },
  transparent: true,
  depthWrite: false,
  blending: AdditiveBlending,
  side: DoubleSide,
  toneMapped: false,
  vertexShader: /* glsl */ `
    attribute vec3 aLayer;
    varying vec2 vUv;
    varying vec3 vLayer;
    void main() {
      vUv = uv;
      vLayer = aLayer;
      vec3 centre = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
      vec3 toCam = cameraPosition - centre;
      vec3 facing = normalize(vec3(toCam.x, 0.0, toCam.z));
      vec3 side = vec3(facing.z, 0.0, -facing.x);
      // a touch towards the camera, so the flame sits in front of the brazier's rim
      vec3 world = centre + side * position.x + vec3(0.0, position.y, 0.0) + facing * position.z;
      gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform float uTime;
    uniform float uOn;
    varying vec2 vUv;
    varying vec3 vLayer;
    ${fireNoise}
    void main() {
      float seed = vLayer.x;
      vec2 uv = vUv;
      if (vLayer.y > 0.5) {
        // the glow round the fire
        vec2 d = (uv - vec2(0.5, 0.38)) * vec2(1.0, 1.25);
        float g = pow(max(0.0, 1.0 - length(d) * 2.0), 2.6) * (0.85 + 0.15 * noise(vec2(uTime * 3.0, seed)));
        gl_FragColor = vec4(vec3(1.0, 0.42, 0.1) * g * 0.22 * uOn, 1.0);
        return;
      }
      float t = uTime + seed * 7.3;
      // the flame licks upwards: the noise scrolls up faster than the flame grows
      vec2 q = vec2(uv.x * 2.2, uv.y * 1.6 - t * 1.9);
      float warp = fbm(q + vec2(seed, 0.0)) - 0.5;
      float x = (uv.x - 0.5) * 2.0 + warp * 0.7 * uv.y + sin(t * 2.3 + uv.y * 3.0) * 0.06 * uv.y;
      float y = uv.y;
      // a teardrop: round at the root, drawn up to a point
      float width = 0.75 * pow(1.0 - y, 0.85) * smoothstep(-0.05, 0.22, y) + 0.02;
      float shape = 1.0 - smoothstep(0.0, width, abs(x));
      float tear = fbm(vec2(uv.x * 4.0, uv.y * 3.2 - t * 2.6) + seed * 3.1);
      float f = shape - tear * (0.35 + 0.9 * y) + 0.25 * (1.0 - y);
      f = clamp(f * 1.6, 0.0, 1.0) * smoothstep(0.0, 0.07, y);
      float temp = f * (1.05 - 0.75 * y);
      vec3 c = heat(temp) * f;
      gl_FragColor = vec4(c * vLayer.z * uOn, 1.0);
    }
  `,
});

/** The fire: a main flame, two smaller tongues beside it, and its glow. */
export function Flame({ at, size, seed }: { at: Vector3; size: number; seed: number }) {
  const geometry = useMemo(() => {
    const quads: [number, number, number, number, number, number, number][] = [
      // x offset, width, height, seed, kind, strength, towards camera
      [0, size * 2.6, size * 2.4, seed + 3.3, 1, 1, -0.02],
      [-size * 0.22, size * 0.75, size * 1.3, seed + 1.1, 0, 0.8, 0.01],
      [size * 0.24, size * 0.7, size * 1.15, seed + 2.2, 0, 0.8, 0.02],
      [0, size * 1.15, size * 2.0, seed, 0, 1.1, 0.03],
    ];
    const pos: number[] = [];
    const uv: number[] = [];
    const layer: number[] = [];
    const idx: number[] = [];
    quads.forEach(([ox, w, h, sd, kind, k, z], i) => {
      const y0 = kind ? -h * 0.3 : -size * 0.05;
      for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 1]]) {
        pos.push(ox + (u - 0.5) * w, y0 + v * h, z * size * 4);
        uv.push(u, v);
        layer.push(sd, kind, k);
      }
      idx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3);
    });
    const g = new BufferGeometry();
    g.setAttribute("position", new Float32BufferAttribute(pos, 3));
    g.setAttribute("uv", new Float32BufferAttribute(uv, 2));
    g.setAttribute("aLayer", new Float32BufferAttribute(layer, 3));
    g.setIndex(idx);
    return g;
  }, [size, seed]);
  return <mesh position={at} geometry={geometry} material={flameMaterial} frustumCulled={false} renderOrder={2} />;
}

export const sparksMaterial = new ShaderMaterial({
  uniforms: { uTime: { value: 0 } },
  transparent: true,
  depthWrite: false,
  blending: AdditiveBlending,
  toneMapped: false,
  vertexShader: /* glsl */ `
    uniform float uTime;
    attribute vec4 aSpark;
    varying float vLife;
    void main() {
      // each spark rises from the coals, drifting and swaying, and dies out
      float life = fract(uTime * aSpark.w + aSpark.z);
      vec3 p = position;
      p.y += life * life * 1.1 + life * 0.5;
      p.x += sin(uTime * 2.0 + aSpark.z * 20.0) * 0.08 * life + aSpark.x * life * 0.4;
      p.z += cos(uTime * 1.7 + aSpark.z * 13.0) * 0.08 * life + aSpark.y * life * 0.4;
      vLife = life;
      vec4 mv = modelViewMatrix * vec4(p, 1.0);
      gl_PointSize = (1.0 - life) * 26.0 / -mv.z;
      gl_Position = projectionMatrix * mv;
    }
  `,
  fragmentShader: /* glsl */ `
    varying float vLife;
    void main() {
      float d = length(gl_PointCoord - 0.5);
      float a = smoothstep(0.5, 0.0, d) * (1.0 - vLife) * smoothstep(0.0, 0.05, vLife);
      gl_FragColor = vec4(mix(vec3(1.0, 0.75, 0.35), vec3(1.0, 0.25, 0.03), vLife) * a * 1.4, 1.0);
    }
  `,
});

/** Sparks off a brazier's coals. */
export function Sparks({ at, scale, seed, count = 18 }: { at: Vector3; scale: number; seed: number; count?: number }) {
  const geometry = useMemo(() => {
    let r = seed * 9301 + 49297;
    const rnd = () => ((r = (r * 9301 + 49297) % 233280) / 233280);
    const pos: number[] = [];
    const spark: number[] = [];
    for (let i = 0; i < count; i++) {
      pos.push((rnd() - 0.5) * 0.3, 0, (rnd() - 0.5) * 0.3);
      spark.push(rnd() - 0.5, rnd() - 0.5, rnd(), 0.25 + rnd() * 0.35);
    }
    const g = new BufferGeometry();
    g.setAttribute("position", new Float32BufferAttribute(pos, 3));
    g.setAttribute("aSpark", new Float32BufferAttribute(spark, 4));
    return g;
  }, [seed, count]);
  return <points position={at} scale={scale} geometry={geometry} material={sparksMaterial} frustumCulled={false} renderOrder={2} />;
}

export const embersMaterial = new ShaderMaterial({
  uniforms: { uTime: { value: 0 } },
  vertexShader: /* glsl */ `
    varying vec2 vP;
    void main() {
      vP = position.xy;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform float uTime;
    varying vec2 vP;
    vec2 hash2(vec2 p) {
      p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)));
      return fract(sin(p) * 43758.5453);
    }
    float cracks(vec2 p) {
      vec2 i = floor(p), f = fract(p);
      float d1 = 8.0, d2 = 8.0;
      for (int y = -1; y <= 1; y++)
        for (int x = -1; x <= 1; x++) {
          vec2 g = vec2(x, y);
          float d = length(g + hash2(i + g) - f);
          if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d;
        }
      return d2 - d1;
    }
    void main() {
      float r = length(vP);
      float c = cracks(vP * 40.0 + vec2(sin(vP.y * 30.0), cos(vP.x * 27.0)) * 0.6);
      float breathe = 0.75 + 0.25 * sin(uTime * 1.7 + vP.x * 9.0 + vP.y * 7.0);
      float glow = (1.0 - smoothstep(0.0, 0.09, c)) * breathe * (0.6 + 0.4 * sin(uTime * 0.9 + vP.x * 31.0 - vP.y * 23.0));
      glow *= mix(1.0, 0.35, smoothstep(0.0, 1.0, r / 0.3));
      vec3 col = vec3(0.025, 0.012, 0.008) + vec3(1.0, 0.32, 0.06) * glow * 2.6 + vec3(1.0, 0.55, 0.2) * glow * glow;
      gl_FragColor = vec4(col, 1.0);
      #include <colorspace_fragment>
    }
  `,
});

/** Where a fire's brazier is, from the height of its light (bake_hall.py: light at 1.45 s). */
export function brazierAt(fire: Vector3) {
  const s = fire.y / 1.45;
  return { s, coals: fire.clone().setY(1.2 * s), root: fire.clone().setY(1.17 * s) };
}


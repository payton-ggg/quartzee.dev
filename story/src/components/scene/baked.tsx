import {
  AdditiveBlending,
  BufferGeometry,
  DoubleSide,
  FrontSide,
  Float32BufferAttribute,
  type Group,
  type Mesh,
  MeshStandardMaterial,
  PlaneGeometry,
  ShaderMaterial,
  SRGBColorSpace,
  type Texture,
  Vector3,
} from "three";
import { useMemo } from "react";

/*
 * What the baked spaces (the rotunda, the enfilade) share: reading the baked
 * meshes, their materials, and the live fire in the braziers.
 */
/** The firelight flicker, shared by every baked material and the floor shaders. */
export const flicker = { value: 1 };

/**
 * The one mesh of a baked group, as plain float geometry in hall space. The
 * files are meshopt-quantized: positions and UVs are stored as integers, with
 * the node's transform scaling them back, so both are undone here.
 */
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

/**
 * Where a group's light and colour come from (see bake_hall.py):
 *   light: from its lightmap (uv) or from its vertex colours
 *   colour: baked in with the light, or a tiling stone texture: the same
 *   one, at the same scale, as in Blender, so the stone stays crisp however
 *   close the camera comes, while the light only has to be smooth.
 */
export type Bake = {
  light: "map" | "vertex";
  stone: "baked" | "by-face" | number;
  /** Shade the form live from the fires (the baked light is only the broad light) */
  shade?: boolean;
};

/** The stones, by the id the bake writes per face: texture, metres per tile, tint (linear). */
export const STONES = ["marble_01", "beige_wall_001"] as const;
const STONE_GLSL = /* glsl */ `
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
    if (id < 2.5) return tiled(uStone0, p / 1.5, w) * vec3(0.52, 0.52, 0.53); // grey marble plinths
    if (id < 3.5) return vec3(-1.0); // the glow beyond the passage
    if (id < 4.5) return tiled(uStone0, p / 3.0, w) * vec3(0.66, 0.64, 0.62);
    return vec3(0.5);
  }
`;

export type BakeScale = {
  /** Baked light maps are stored at 1/range so highlights survive 8 bits */
  range: number;
  /** Light baked per vertex is stored at 1/vrange (16-bit) */
  vrange: number;
  /** The fires that shade the scans live */
  fires: Vector3[];
};

export function bakedMaterial(bake: Bake, map: Texture | null, stones: Texture[], scale: BakeScale) {
  const defines: Record<string, string> = {};
  if (bake.light === "map") defines.LIGHT_MAP = "";
  if (bake.stone === "by-face") defines.STONE_BY_FACE = "";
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
      uFires: { value: scale.fires },
    },
    vertexColors: bake.light === "vertex" || bake.stone === "by-face",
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
          vec3 s = stone(floor(vColor.a * 8.0 + 0.5), vWorld, normalize(vNormalW));
          c = s.r < 0.0 ? vec3(1.0, 0.5, 0.22) * 0.18 : light * s;
        #elif defined(STONE_ID)
          c = light * stone(STONE_ID, vWorld, normalize(vNormalW));
        #endif
        #ifdef FIRE_SHADE
          // the form, from the fires: each lights the side that faces it,
          // the near ones most; the baked light sets how bright it all is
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

/**
 * The braziers are bronze, and a metal has no diffuse light to bake: they
 * are the one thing in the hall lit live (by the fires and the warm fill).
 */
export const bronze = new MeshStandardMaterial({ color: "#8a5a30", metalness: 0.85, roughness: 0.38 });

export const flameMaterial = new ShaderMaterial({
  uniforms: { uTime: { value: 0 }, uOn: { value: 1 } },
  transparent: true,
  depthWrite: false,
  blending: AdditiveBlending,
  side: DoubleSide,
  vertexShader: /* glsl */ `
    uniform float uTime;
    attribute float aSeed;
    attribute float aCold;
    varying vec2 vUv;
    varying float vSeed;
    varying float vCold;
    void main() {
      vUv = uv;
      vSeed = aSeed;
      vCold = aCold;
      // cylindrical billboard: the sheet turns about Y to face the camera
      vec3 centre = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
      vec3 toCam = cameraPosition - centre;
      toCam.y = 0.0;
      vec3 side = normalize(vec3(toCam.z, 0.0, -toCam.x));
      vec3 world = centre + side * position.x + vec3(0.0, position.y, 0.0);
      gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform float uTime;
    uniform float uOn;
    varying vec2 vUv;
    varying float vSeed;
    varying float vCold;
    float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float noise(vec2 p) {
      vec2 i = floor(p), f = fract(p);
      vec2 u = f * f * (3.0 - 2.0 * f);
      return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
    }
    void main() {
      float t = uTime * 1.6 + vSeed * 10.0;
      vec2 uv = vUv;
      float n = noise(vec2(uv.x * 3.0, uv.y * 4.0 - t * 2.2)) * 2.0 - 1.0;
      float n2 = noise(vec2(uv.x * 7.0 + 3.0, uv.y * 9.0 - t * 3.4));
      uv.x += n * 0.16 * uv.y;
      float x = (uv.x - 0.5) * 2.0;
      float width = mix(0.62, 0.02, pow(uv.y, 0.75));
      float body = 1.0 - smoothstep(width * 0.55, width, abs(x));
      body *= smoothstep(0.0, 0.08, uv.y) * (1.0 - smoothstep(0.55 + n2 * 0.35, 1.0, uv.y));
      vec3 hot = mix(vec3(1.0, 0.86, 0.6), vec3(0.82, 0.93, 1.0), vCold);
      vec3 cool = mix(vec3(1.0, 0.36, 0.06), vec3(0.12, 0.32, 1.0), vCold);
      vec3 c = mix(hot, cool, smoothstep(0.1, 0.8, uv.y + abs(x) * 0.4));
      gl_FragColor = vec4(c * body * 3.2 * uOn, body * uOn);
    }
  `,
});

export function Flame({ at, size, seed, cold = 0 }: { at: Vector3; size: number; seed: number; cold?: number }) {
  const geometry = useMemo(() => {
    const g = new PlaneGeometry(size, size * 1.3);
    g.translate(0, size * 0.65, 0); // the root of the flame sits in the bowl
    g.setAttribute("aSeed", new Float32BufferAttribute(new Array(4).fill(seed), 1));
    g.setAttribute("aCold", new Float32BufferAttribute(new Array(4).fill(cold), 1));
    return g;
  }, [size, seed, cold]);
  return <mesh position={at} geometry={geometry} material={flameMaterial} frustumCulled={false} renderOrder={2} />;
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
    // distance to the nearest edge between cells: the cracks between coals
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
      float c = cracks(vP * 26.0);
      float breathe = 0.75 + 0.25 * sin(uTime * 1.7 + vP.x * 9.0 + vP.y * 7.0);
      float glow = (1.0 - smoothstep(0.0, 0.12, c)) * breathe;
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


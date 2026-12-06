import { useGLTF, useTexture } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import {
  AdditiveBlending,
  BufferGeometry,
  DirectionalLight,
  DoubleSide,
  FrontSide,
  Float32BufferAttribute,
  Group,
  HemisphereLight,
  Mesh,
  MeshStandardMaterial,
  PlaneGeometry,
  PointLight,
  RepeatWrapping,
  ShaderMaterial,
  SRGBColorSpace,
  type Texture,
  Vector3,
} from "three";
import { Reflector } from "three/examples/jsm/objects/Reflector.js";
import { inHall } from "@/lib/path";
import { useStory } from "@/lib/store";
import { FIRES, HALL, TEMPLE } from "@/lib/temple";
import { Plato } from "./Statues";

/*
 * The rotunda, built and lit in Blender and baked (see README, "The hall").
 * Each group is one mesh with one texture holding its light and colour, so
 * the walls, the niches, the statues and their shadows cost the GPU almost
 * nothing: no lights or shadows are computed for them here.
 *
 * Live on top: Plato (he shatters and flies), the flames, a flicker of the
 * firelight, the moon beam and the reflections in the polished floor.
 */
const url = (name: string, ext: string) => `/hall/${name}.${ext}`;

/** Baked light is stored at 1/range so highlights survive 8 bits. */
const RANGE = HALL.range;
/** Light baked per vertex is stored at 1/16 (16-bit, see bake_hall.py). */
const VRANGE = 16;

/** The firelight flicker, shared by the baked materials and the floor shader. */
const flicker = { value: 1 };

/**
 * The one mesh of a baked group, as plain float geometry in hall space. The
 * files are meshopt-quantized: positions and UVs are stored as integers, with
 * the node's transform scaling them back, so both are undone here.
 */
function bakedGeometry(scene: Group) {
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

function prepare(tex: Texture) {
  tex.flipY = false; // glTF UVs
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
type Bake = {
  light: "map" | "vertex";
  stone: "baked" | "by-face" | number;
  /** Shade the form live from the fires (the baked light is only the broad light) */
  shade?: boolean;
};
const GROUPS = {
  room: { light: "vertex", stone: "by-face" },
  columns: { light: "vertex", stone: 4 },
  frieze: { light: "vertex", stone: "baked" },
  statues: { light: "vertex", stone: "baked", shade: true },
} satisfies Record<string, Bake>;
type Group_ = keyof typeof GROUPS;
const NAMES = Object.keys(GROUPS) as Group_[];
const MAPPED = NAMES.filter((n) => (GROUPS[n] as Bake).light === "map");

/** The stones, by the id the bake writes per face: texture, metres per tile, tint (linear). */
const STONES = ["marble_01", "beige_wall_001"] as const;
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

function bakedMaterial(bake: Bake, map: Texture | null, stones: Texture[]) {
  const defines: Record<string, string> = {};
  if (bake.light === "map") defines.LIGHT_MAP = "";
  if (bake.stone === "by-face") defines.STONE_BY_FACE = "";
  else if (typeof bake.stone === "number") defines.STONE_ID = bake.stone.toFixed(1);
  if (bake.shade) defines.FIRE_SHADE = "";
  return new ShaderMaterial({
    defines,
    uniforms: {
      uLightMap: { value: map },
      uRange: { value: bake.light === "map" ? RANGE : VRANGE },
      uFlicker: flicker,
      uStone0: { value: stones[0] },
      uStone1: { value: stones[1] },
      uFires: { value: FIRES },
    },
    vertexColors: bake.light === "vertex" || bake.stone === "by-face",
    // the decimated scans have some triangles wound the wrong way round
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
        vWorld = position; // the hall's meshes sit at the origin
        vNormalW = normal;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uLightMap;
      uniform float uRange;
      uniform float uFlicker;
      #ifdef FIRE_SHADE
        uniform vec3 uFires[${FIRES.length}];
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
          for (int i = 0; i < ${FIRES.length}; i++) {
            vec3 l = uFires[i] - vWorld;
            float w = 1.0 / dot(l, l);
            lit += w * max(dot(n, normalize(l)), 0.0);
            sum += w;
          }
          lit /= sum;
          // a soft wrap from above: the moon and the glow of the hall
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
const bronze = new MeshStandardMaterial({ color: "#8a5a30", metalness: 0.85, roughness: 0.38 });
function Braziers() {
  const { scene } = useGLTF(url("braziers", "glb"));
  const geometry = useMemo(() => {
    const g = bakedGeometry(scene);
    g.computeVertexNormals();
    return g;
  }, [scene]);
  return <mesh geometry={geometry} material={bronze} matrixAutoUpdate={false} />;
}

/** One baked group: one mesh, one draw call, no live lights. */
function Baked({ name, material }: { name: Group_; material: ShaderMaterial }) {
  const { scene } = useGLTF(url(name, "glb"));
  const geometry = useMemo(() => {
    const g = bakedGeometry(scene);
    if ((GROUPS[name] as Bake).shade) g.computeVertexNormals();
    return g;
  }, [scene, name]);
  return <mesh geometry={geometry} material={material} matrixAutoUpdate={false} />;
}

/**
 * The polished floor: its baked colour plus a live mirror image of the hall,
 * stronger at grazing angles (Fresnel), as on wet-looking polished marble.
 */
function Floor({ map }: { map: Texture }) {
  const { scene } = useGLTF(url("floor", "glb"));
  const reflector = useMemo(() => {
    // Reflector mirrors in its local XY plane: lay the floor into it.
    const geometry = bakedGeometry(scene).rotateX(Math.PI / 2);
    const r = new Reflector(geometry, {
      textureWidth: 1024,
      textureHeight: 1024,
      clipBias: 0.003,
      shader: {
        name: "BakedMirror",
        uniforms: {
          color: { value: null },
          tDiffuse: { value: null },
          textureMatrix: { value: null },
          tBaked: { value: map },
          uRange: { value: RANGE },
          uLight: flicker,
        },
        vertexShader: /* glsl */ `
          uniform mat4 textureMatrix;
          varying vec4 vUvMirror;
          varying vec2 vUv;
          varying vec3 vView;
          void main() {
            vUv = uv;
            vUvMirror = textureMatrix * vec4(position, 1.0);
            vec4 world = modelMatrix * vec4(position, 1.0);
            vView = cameraPosition - world.xyz;
            gl_Position = projectionMatrix * viewMatrix * world;
          }
        `,
        fragmentShader: /* glsl */ `
          uniform sampler2D tDiffuse;
          uniform sampler2D tBaked;
          uniform float uRange;
          uniform float uLight;
          varying vec4 vUvMirror;
          varying vec2 vUv;
          varying vec3 vView;
          #include <common>
          void main() {
            vec3 base = texture2D(tBaked, vUv).rgb * uRange * uLight;
            // a little softness in the polish: four taps around the mirror point
            vec2 m = vUvMirror.xy / vUvMirror.w;
            vec2 o = vec2(0.0012, 0.0009);
            vec3 mirror = (texture2D(tDiffuse, m + o).rgb + texture2D(tDiffuse, m - o).rgb
              + texture2D(tDiffuse, m + vec2(o.x, -o.y)).rgb + texture2D(tDiffuse, m - vec2(o.x, -o.y)).rgb) * 0.25;
            float cosT = clamp(normalize(vView).y, 0.0, 1.0);
            float fresnel = 0.05 + 0.95 * pow(1.0 - cosT, 5.0);
            gl_FragColor = vec4(base + mirror * mix(0.32, 0.9, fresnel), 1.0);
            #include <colorspace_fragment>
          }
        `,
      },
    });
    r.rotation.x = -Math.PI / 2;
    r.name = "hall-floor";
    return r;
  }, [scene, map]);
  useEffect(() => () => reflector.dispose(), [reflector]);
  return <primitive object={reflector} />;
}

/** A flame: a camera-facing sheet with a flickering, rising tongue of fire. */
const flameMaterial = new ShaderMaterial({
  uniforms: { uTime: { value: 0 }, uOn: { value: 1 } },
  transparent: true,
  depthWrite: false,
  blending: AdditiveBlending,
  side: DoubleSide,
  vertexShader: /* glsl */ `
    uniform float uTime;
    attribute float aSeed;
    varying vec2 vUv;
    varying float vSeed;
    void main() {
      vUv = uv;
      vSeed = aSeed;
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
    float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float noise(vec2 p) {
      vec2 i = floor(p), f = fract(p);
      vec2 u = f * f * (3.0 - 2.0 * f);
      return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
    }
    void main() {
      float t = uTime * 1.6 + vSeed * 10.0;
      vec2 uv = vUv;
      // rising turbulence bends the tongue more towards the tip
      float n = noise(vec2(uv.x * 3.0, uv.y * 4.0 - t * 2.2)) * 2.0 - 1.0;
      float n2 = noise(vec2(uv.x * 7.0 + 3.0, uv.y * 9.0 - t * 3.4));
      uv.x += n * 0.16 * uv.y;
      float x = (uv.x - 0.5) * 2.0;
      // teardrop: wide at the root, thin at the tip, ragged at the top
      float width = mix(0.62, 0.02, pow(uv.y, 0.75));
      float body = 1.0 - smoothstep(width * 0.55, width, abs(x));
      body *= smoothstep(0.0, 0.08, uv.y) * (1.0 - smoothstep(0.55 + n2 * 0.35, 1.0, uv.y));
      vec3 hot = vec3(1.0, 0.86, 0.6);
      vec3 cool = vec3(1.0, 0.36, 0.06);
      vec3 c = mix(hot, cool, smoothstep(0.1, 0.8, uv.y + abs(x) * 0.4));
      gl_FragColor = vec4(c * body * 3.2 * uOn, body * uOn);
    }
  `,
});

function Flame({ at, size, seed }: { at: Vector3; size: number; seed: number }) {
  const geometry = useMemo(() => {
    const g = new PlaneGeometry(size, size * 1.3);
    g.translate(0, size * 0.65, 0); // the root of the flame sits in the bowl
    g.setAttribute("aSeed", new Float32BufferAttribute(new Array(4).fill(seed), 1));
    return g;
  }, [size, seed]);
  return <mesh position={at} geometry={geometry} material={flameMaterial} frustumCulled={false} renderOrder={2} />;
}

/** The coals in a brazier's bowl: dark, with cracks that glow and breathe. */
const embersMaterial = new ShaderMaterial({
  uniforms: { uTime: { value: 0 } },
  vertexShader: /* glsl */ `
    varying vec2 vP;
    void main() {
      vP = position.xy; // the disc lies in its own XY plane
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
      // hotter towards the middle, under the flame
      glow *= mix(1.0, 0.35, smoothstep(0.0, 1.0, r / 0.3));
      vec3 col = vec3(0.025, 0.012, 0.008) + vec3(1.0, 0.32, 0.06) * glow * 2.6 + vec3(1.0, 0.55, 0.2) * glow * glow;
      gl_FragColor = vec4(col, 1.0);
      #include <colorspace_fragment>
    }
  `,
});

/** Where a fire's brazier is, from the height of its light (bake_hall.py: light at 1.45 s). */
function brazierAt(fire: Vector3) {
  const s = fire.y / 1.45;
  return { s, coals: fire.clone().setY(1.2 * s), root: fire.clone().setY(1.17 * s) };
}

/** The column of moonlight from the oculus: soft-edged, faintly moving dust. */
const beamMaterial = new ShaderMaterial({
  uniforms: { uTime: { value: 0 }, uOn: { value: 1 }, uHeight: { value: 16 } },
  transparent: true,
  depthWrite: false,
  blending: AdditiveBlending,
  side: DoubleSide,
  vertexShader: /* glsl */ `
    varying vec3 vPos;
    varying vec3 vNormalV;
    varying vec3 vViewV;
    void main() {
      vPos = position;
      vec4 mv = modelViewMatrix * vec4(position, 1.0);
      vNormalV = normalize(normalMatrix * normal);
      vViewV = normalize(-mv.xyz);
      gl_Position = projectionMatrix * mv;
    }
  `,
  fragmentShader: /* glsl */ `
    uniform float uTime;
    uniform float uOn;
    uniform float uHeight;
    varying vec3 vPos;
    varying vec3 vNormalV;
    varying vec3 vViewV;
    float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float noise(vec2 p) {
      vec2 i = floor(p), f = fract(p);
      vec2 u = f * f * (3.0 - 2.0 * f);
      return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
    }
    void main() {
      // brightest through the middle of the beam, fading to its edges
      float edge = abs(dot(vNormalV, vViewV));
      float core = pow(edge, 2.2);
      // the beam is thickest high up and thins out towards the floor
      float h = clamp(vPos.y / uHeight + 0.5, 0.0, 1.0);
      float fall = mix(0.35, 1.0, h) * smoothstep(0.0, 0.12, h);
      float dust = 0.75 + 0.25 * noise(vec2(atan(vPos.x, vPos.z) * 3.0, vPos.y * 0.6 - uTime * 0.12));
      vec3 c = vec3(0.55, 0.66, 0.9);
      gl_FragColor = vec4(c * core * fall * dust * 0.22 * uOn, 1.0);
    }
  `,
});

export function Hall() {
  const group = useRef<Group>(null);
  const textures = useTexture({
    ...Object.fromEntries([...MAPPED, "floor"].map((n) => [n, url(n, "webp")])),
    ...Object.fromEntries(STONES.map((n) => [n, url(`tex_${n}`, "webp")])),
  });
  const materials = useMemo(() => {
    const stones = STONES.map((n) => {
      const t = textures[n];
      t.wrapS = t.wrapT = RepeatWrapping;
      t.colorSpace = SRGBColorSpace;
      t.anisotropy = 8;
      t.needsUpdate = true;
      return t;
    });
    prepare(textures.floor);
    return Object.fromEntries(
      NAMES.map((n) => [n, bakedMaterial(GROUPS[n], MAPPED.includes(n) ? prepare(textures[n]) : null, stones)]),
    ) as Record<Group_, ShaderMaterial>;
  }, [textures]);
  const floorTex = textures.floor;

  // Live light on Plato: the two fires beside him, and the moon from above.
  const fireA = useRef<PointLight>(null);
  const fireB = useRef<PointLight>(null);
  const moon = useRef<DirectionalLight>(null);
  const fill = useRef<HemisphereLight>(null);
  const beam = useRef<Mesh>(null);
  const platoFires = useMemo(() => FIRES.slice(-2), []);

  useEffect(() => {
    const t = moon.current?.target;
    if (t) t.position.set(0, TEMPLE.pedestalHeight, -0.6);
  }, []);

  useFrame(({ clock }) => {
    const s = useStory.getState().s;
    const on = inHall(s);
    const g = group.current;
    if (g) g.visible = on > 0.001;
    if (!g?.visible) return;
    const t = clock.elapsedTime;
    // The whole hall breathes with the fire: a slow, uneven flicker.
    const flick = 1 + Math.sin(t * 7.3) * 0.018 + Math.sin(t * 12.9 + 1.7) * 0.012 + Math.sin(t * 3.1) * 0.02;
    flicker.value = flick;
    flameMaterial.uniforms.uTime.value = t;
    embersMaterial.uniforms.uTime.value = t;
    beamMaterial.uniforms.uTime.value = t;
    const f = (k: number) => 22 * (0.85 + Math.sin(t * 9 + k) * 0.08 + Math.sin(t * 15.7 + k * 2) * 0.06);
    if (fireA.current) fireA.current.intensity = f(0) * on;
    if (fireB.current) fireB.current.intensity = f(3) * on;
    if (moon.current) moon.current.intensity = 2.2 * on;
    // the warm glow of the lit hall all around (the baked walls don't light him)
    if (fill.current) fill.current.intensity = 1.1 * flick * on;
  });

  return (
    <group ref={group}>
      {NAMES.map((n) => (
        <Baked key={n} name={n} material={materials[n]} />
      ))}
      <Braziers />
      <Floor map={floorTex} />
      {FIRES.map((p, i) => (
        <mesh key={i} position={brazierAt(p).coals} rotation-x={-Math.PI / 2} material={embersMaterial}>
          <circleGeometry args={[0.36 * brazierAt(p).s, 32]} />
        </mesh>
      ))}
      {FIRES.map((p, i) => (
        <Flame key={i} at={brazierAt(p).root} size={0.55 * brazierAt(p).s} seed={i * 1.37} />
      ))}
      {/* The moon beam, leaning a touch with the light */}
      <mesh
        ref={beam}
        material={beamMaterial}
        position={[0, TEMPLE.domeTop / 2, -0.7]}
        rotation-x={0.087}
        renderOrder={1}
        onUpdate={() => (beamMaterial.uniforms.uHeight.value = TEMPLE.domeTop)}
      >
        <cylinderGeometry args={[TEMPLE.oculus * 0.95, TEMPLE.oculus * 1.2, TEMPLE.domeTop, 48, 1, true]} />
      </mesh>
      <pointLight ref={fireA} position={platoFires[0].clone().setY(platoFires[0].y + 0.4)} color="#ffa865" distance={7} decay={1.6} />
      <pointLight ref={fireB} position={platoFires[1].clone().setY(platoFires[1].y + 0.4)} color="#ffa865" distance={7} decay={1.6} />
      <hemisphereLight ref={fill} args={["#c99a6b", "#3a2516", 1.1]} />
      <directionalLight ref={moon} position={[0, TEMPLE.domeTop + 4, 1.6]} color="#a9bdf2" />
      <Plato />
    </group>
  );
}

useGLTF.preload(url("floor", "glb"));
[...NAMES, "braziers"].forEach((n) => useGLTF.preload(url(n, "glb")));

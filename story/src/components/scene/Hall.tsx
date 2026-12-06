import { useGLTF, useTexture } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import {
  AdditiveBlending,
  DirectionalLight,
  DoubleSide,
  Group,
  HemisphereLight,
  Mesh,
  PointLight,
  RepeatWrapping,
  ShaderMaterial,
  SRGBColorSpace,
  type Texture,
} from "three";
import { Reflector } from "three/examples/jsm/objects/Reflector.js";
import { inHall } from "@/lib/path";
import { useStory } from "@/lib/store";
import { FIRES, HALL, TEMPLE } from "@/lib/temple";
import { Plato } from "./Statues";
import {
  type Bake,
  Flame,
  STONES,
  bakedGeometry,
  bakedMaterial,
  brazierAt,
  bronze,
  embersMaterial,
  flameMaterial,
  flicker,
  prepare,
} from "./baked";

/*
 * The rotunda, built and lit in Blender and baked (see blender/README.md): no
 * live lights for the walls and statues. Live on top: Plato, the flames, the
 * flicker, the moon beam and the floor's reflections.
 */
const url = (name: string, ext: string) => `/hall/${name}.${ext}`;

/** Baked light is stored at 1/range so highlights survive 8 bits. */
const RANGE = HALL.range;
/** Light baked per vertex is stored at 1/16 (16-bit, see bake_hall.py). */
const VRANGE = 16;
const SCALE = { range: RANGE, vrange: VRANGE, fires: FIRES };

const GROUPS = {
  room: { light: "vertex", stone: "by-face" },
  columns: { light: "vertex", stone: 4 },
  statues: { light: "vertex", stone: "baked", shade: true },
} satisfies Record<string, Bake>;
type Group_ = keyof typeof GROUPS;
const NAMES = Object.keys(GROUPS) as Group_[];
const MAPPED = NAMES.filter((n) => (GROUPS[n] as Bake).light === "map");

function Braziers() {
  const { scene } = useGLTF(url("braziers", "glb"));
  const geometry = useMemo(() => {
    const g = bakedGeometry(scene);
    g.computeVertexNormals();
    return g;
  }, [scene]);
  return <mesh geometry={geometry} material={bronze} matrixAutoUpdate={false} />;
}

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
      float edge = abs(dot(vNormalV, vViewV));
      float core = pow(edge, 2.2);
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
      NAMES.map((n) => [
        n,
        bakedMaterial(GROUPS[n], MAPPED.includes(n) ? prepare(textures[n]) : null, stones, SCALE),
      ]),
    ) as Record<Group_, ShaderMaterial>;
  }, [textures]);
  const floorTex = textures.floor;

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

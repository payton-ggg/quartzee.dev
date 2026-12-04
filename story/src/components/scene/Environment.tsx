"use client";

import { Line, Stars } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useMemo } from "react";
import {
  AdditiveBlending,
  BackSide,
  BufferAttribute,
  BufferGeometry,
  Color,
  MathUtils,
  ShaderMaterial,
  Vector3,
} from "three";
import { SPHERES } from "@/content/journey";
import { orbitPoint } from "@/lib/path";
import { useStory } from "@/lib/store";

/** Thin neon circles — the crystal spheres every planet rides on. */
export function Orbits() {
  const overview = useStory((s) => s.overview);
  const lines = useMemo(
    () =>
      SPHERES.map((s) =>
        Array.from({ length: 181 }, (_, i) => orbitPoint(s, (i / 180) * Math.PI * 2, new Vector3())),
      ),
    [],
  );
  return (
    <group>
      {lines.map((pts, i) => (
        <Line
          key={SPHERES[i].id}
          points={pts}
          color={SPHERES[i].colorA}
          lineWidth={overview ? 1.6 : 1}
          transparent
          opacity={overview ? 0.55 : 0.18}
          toneMapped={false}
          dashed
          dashSize={3}
          gapSize={2}
        />
      ))}
    </group>
  );
}

/** Infinite synthwave floor grid far below the cosmos. */
export function SynthGrid() {
  const mat = useMemo(
    () =>
      new ShaderMaterial({
        uniforms: {
          uTime: { value: 0 },
          uFade: { value: 1 },
          uColor: { value: new Color("#ff2fd6") },
        },
        vertexShader: /* glsl */ `
          varying vec3 vW;
          void main() {
            vec4 wp = modelMatrix * vec4(position, 1.0);
            vW = wp.xyz;
            gl_Position = projectionMatrix * viewMatrix * wp;
          }
        `,
        fragmentShader: /* glsl */ `
          uniform float uTime;
          uniform float uFade;
          uniform vec3 uColor;
          varying vec3 vW;
          void main() {
            vec2 c = vW.xz / 26.0 + vec2(0.0, uTime * 0.15);
            vec2 g = abs(fract(c - 0.5) - 0.5) / max(fwidth(c), vec2(1e-4));
            float line = 1.0 - min(min(g.x, g.y), 1.0);
            float d = length(vW.xz);
            float fade = 1.0 - smoothstep(180.0, 1100.0, d);
            gl_FragColor = vec4(uColor * 1.4, line * fade * 0.85 * uFade);
          }
        `,
        transparent: true,
        depthWrite: false,
      }),
    [],
  );
  useFrame((st) => {
    mat.uniforms.uTime.value = st.clock.elapsedTime;
    // Calm the floor down when looking at the map from high above.
    mat.uniforms.uFade.value = 1 - 0.88 * MathUtils.smoothstep(st.camera.position.y, 60, 260);
  });
  return (
    <mesh rotation-x={-Math.PI / 2} position-y={-55} material={mat}>
      <planeGeometry args={[2600, 2600, 1, 1]} />
    </mesh>
  );
}

/** Gradient sky dome plus a distant striped retro sun — Plato's Sun of the Good. */
export function Backdrop() {
  const sky = useMemo(
    () =>
      new ShaderMaterial({
        vertexShader: /* glsl */ `
          varying vec3 vP;
          void main() { vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
        `,
        fragmentShader: /* glsl */ `
          varying vec3 vP;
          void main() {
            float h = vP.y;
            vec3 top = vec3(0.012, 0.004, 0.04);
            vec3 mid = vec3(0.09, 0.01, 0.16);
            vec3 hor = vec3(0.32, 0.03, 0.30);
            vec3 col = mix(hor, mid, smoothstep(-0.05, 0.18, h));
            col = mix(col, top, smoothstep(0.15, 0.7, h));
            col = mix(col, vec3(0.01, 0.0, 0.03), smoothstep(-0.05, -0.4, h));
            gl_FragColor = vec4(col, 1.0);
          }
        `,
        side: BackSide,
        depthWrite: false,
      }),
    [],
  );
  const sun = useMemo(
    () =>
      new ShaderMaterial({
        uniforms: { uTime: { value: 0 } },
        vertexShader: /* glsl */ `
          varying vec2 vUv;
          void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
        `,
        fragmentShader: /* glsl */ `
          uniform float uTime;
          varying vec2 vUv;
          void main() {
            vec2 p = vUv * 2.0 - 1.0;
            float r = length(p);
            if (r > 1.0) discard;
            vec3 col = mix(vec3(1.0, 0.15, 0.55), vec3(1.0, 0.85, 0.25), smoothstep(-0.8, 0.8, p.y));
            float y = vUv.y;
            float band = fract(y * 16.0 - uTime * 0.05);
            float thick = smoothstep(0.55, 0.0, y) * 0.7;
            if (band < thick) discard;
            gl_FragColor = vec4(col * 1.6, 1.0);
          }
        `,
      }),
    [],
  );
  useFrame((st) => {
    sun.uniforms.uTime.value = st.clock.elapsedTime;
  });
  return (
    <>
      <mesh material={sky}>
        <sphereGeometry args={[2400, 32, 24]} />
      </mesh>
      <mesh material={sun} position={[-300, 30, -1500]}>
        <planeGeometry args={[520, 520]} />
      </mesh>
    </>
  );
}

/**
 * Glowing dust scattered through the spheres, for a sense of speed and depth.
 * (Own shader instead of drei's Sparkles, whose 1/d falloff can emit Inf
 * at a sprite's centre and blow up the bloom pass.)
 */
/** Small deterministic PRNG so the dust field is the same on every render. */
function mulberry32(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function Dust({ count = 900 }) {
  const { geometry, material } = useMemo(() => {
    const random = mulberry32(7);
    const pos = new Float32Array(count * 3);
    const seed = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      const r = 20 + random() * 230;
      const a = random() * Math.PI * 2;
      pos[i * 3] = Math.cos(a) * r;
      pos[i * 3 + 1] = (random() - 0.5) * 90;
      pos[i * 3 + 2] = Math.sin(a) * r;
      seed[i] = random();
    }
    const geometry = new BufferGeometry();
    geometry.setAttribute("position", new BufferAttribute(pos, 3));
    geometry.setAttribute("aSeed", new BufferAttribute(seed, 1));
    const material = new ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uPixel: { value: 1 } },
      vertexShader: /* glsl */ `
        attribute float aSeed;
        uniform float uTime;
        uniform float uPixel;
        varying float vSeed;
        varying float vTw;
        void main() {
          vSeed = aSeed;
          vec3 p = position;
          p.y += sin(uTime * 0.2 + aSeed * 40.0) * 2.0;
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          vTw = 0.55 + 0.45 * sin(uTime * (0.6 + aSeed) + aSeed * 100.0);
          gl_PointSize = (2.0 + aSeed * 5.0) * uPixel * (120.0 / max(-mv.z, 1.0));
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: /* glsl */ `
        varying float vSeed;
        varying float vTw;
        void main() {
          float d = length(gl_PointCoord - 0.5);
          float a = smoothstep(0.5, 0.0, d);
          vec3 col = mix(vec3(1.0, 0.45, 0.9), vec3(0.35, 0.95, 1.0), step(0.6, vSeed));
          gl_FragColor = vec4(col, a * a * vTw * 0.8);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
    });
    return { geometry, material };
  }, [count]);

  useFrame((st) => {
    material.uniforms.uTime.value = st.clock.elapsedTime;
    material.uniforms.uPixel.value = st.gl.getPixelRatio();
  });

  return <points geometry={geometry} material={material} frustumCulled={false} />;
}

export function Cosmos() {
  return (
    <>
      <Stars radius={900} depth={600} count={7000} factor={7} saturation={0.6} fade speed={0.6} />
      <Dust />
    </>
  );
}

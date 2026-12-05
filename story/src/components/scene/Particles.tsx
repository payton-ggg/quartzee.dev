import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  DoubleSide,
  Mesh,
  MeshBasicMaterial,
  NormalBlending,
  Points,
  ShaderMaterial,
} from "three";
import { burst, impact, tunnelDark } from "@/lib/path";
import { useStory } from "@/lib/store";
import { BUST_FOCUS, TUNNEL } from "@/lib/temple";

function rng(seed: number) {
  return () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
}

/** Marble dust and gold sparks thrown out by the breaking bust. */
function Burst() {
  const { geometry, material } = useMemo(() => {
    const n = 1100;
    const r = rng(42);
    const dir = new Float32Array(n * 3);
    const seed = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) {
      // Mostly sideways and up, like a burst from a pedestal.
      const a = r() * Math.PI * 2;
      const up = r() * 1.3 - 0.35;
      const len = Math.hypot(1, up);
      dir.set([Math.cos(a) / len, up / len, Math.sin(a) / len], i * 3);
      seed.set([r(), r() < 0.28 ? 1 : 0], i * 2); // [speed, is gold]
    }
    const geometry = new BufferGeometry();
    geometry.setAttribute("position", new BufferAttribute(dir, 3));
    geometry.setAttribute("aSeed", new BufferAttribute(seed, 2));
    const material = new ShaderMaterial({
      uniforms: {
        uT: { value: 0 },
        uOrigin: { value: BUST_FOCUS.clone().setY(BUST_FOCUS.y - 0.3) },
        uPixel: { value: 1 },
      },
      vertexShader: /* glsl */ `
        attribute vec2 aSeed;
        uniform float uT;
        uniform vec3 uOrigin;
        uniform float uPixel;
        varying float vGold;
        varying float vFade;
        void main() {
          // Fast out, then hanging in the air and slowly settling.
          float t = 1.0 - pow(1.0 - uT, 3.0);
          float speed = mix(1.5, 7.0, aSeed.x) * (aSeed.y > 0.5 ? 1.3 : 1.0);
          vec3 p = uOrigin + position * speed * t - vec3(0.0, 1.2 * uT * uT, 0.0);
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          vGold = aSeed.y;
          vFade = (1.0 - smoothstep(0.55, 1.0, uT)) * smoothstep(0.0, 0.02, uT);
          gl_PointSize = (aSeed.y > 0.5 ? 3.6 : 3.2 + aSeed.x * 3.0) * uPixel * (8.0 / max(-mv.z, 0.5));
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: /* glsl */ `
        varying float vGold;
        varying float vFade;
        void main() {
          float d = length(gl_PointCoord - 0.5);
          float a = smoothstep(0.5, 0.1, d) * vFade;
          vec3 c = vGold > 0.5 ? vec3(0.95, 0.68, 0.25) : vec3(0.55, 0.53, 0.5);
          gl_FragColor = vec4(c, a * (vGold > 0.5 ? 1.0 : 0.55));
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: NormalBlending,
    });
    return { geometry, material };
  }, []);
  const points = useRef<Points>(null);
  useFrame(({ gl }) => {
    const t = burst(useStory.getState().s);
    material.uniforms.uT.value = t;
    material.uniforms.uPixel.value = gl.getPixelRatio();
    if (points.current) points.current.visible = t > 0.001 && t < 0.999;
  });
  return <points ref={points} geometry={geometry} material={material} frustumCulled={false} />;
}

/** A gold ring of air that rushes out from the bust towards the camera as it breaks. */
function Shockwave() {
  const mesh = useRef<Mesh>(null);
  const mat = useMemo(
    () => new MeshBasicMaterial({ color: "#d9a650", transparent: true, depthWrite: false, side: DoubleSide, fog: false }),
    [],
  );
  useFrame(() => {
    const s = useStory.getState().s;
    const t = burst(s);
    const m = mesh.current;
    if (!m) return;
    const k = Math.min(1, t * 3.5);
    m.visible = k > 0.001 && k < 0.999;
    m.scale.setScalar(0.6 + (1 - Math.pow(1 - k, 3)) * 7);
    mat.opacity = (1 - k) * 0.8 * Math.max(impact(s), 1 - k);
  });
  return (
    <mesh ref={mesh} material={mat} position={[0, BUST_FOCUS.y - 0.2, 0]} visible={false}>
      <ringGeometry args={[0.92, 1, 96, 1]} />
    </mesh>
  );
}

/** Glowing motes drifting in the shafts of light inside the tunnel. */
function Motes() {
  const { geometry, material } = useMemo(() => {
    const n = 1600;
    const r = rng(7);
    const pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      // [angle, radius, height]; the shader turns them slowly about the axis.
      pos.set([r() * Math.PI * 2, Math.sqrt(r()) * (TUNNEL.radius - 0.6), TUNNEL.bottom + r() * (TUNNEL.top - TUNNEL.bottom)], i * 3);
    }
    const geometry = new BufferGeometry();
    geometry.setAttribute("position", new BufferAttribute(pos, 3));
    const material = new ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uAmount: { value: 0 }, uPixel: { value: 1 }, uTop: { value: TUNNEL.top }, uBottom: { value: TUNNEL.bottom } },
      vertexShader: /* glsl */ `
        uniform float uTime;
        uniform float uPixel;
        uniform float uTop;
        uniform float uBottom;
        varying float vLight;
        varying float vTw;
        void main() {
          float a = position.x + uTime * (0.04 + fract(position.x * 7.0) * 0.06);
          float h = position.z + sin(uTime * 0.3 + position.x * 5.0) * 0.4;
          vec3 p = vec3(cos(a) * position.y, h, sin(a) * position.y);
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          // Brighter nearer the light at the top.
          vLight = 0.25 + 0.75 * smoothstep(uBottom, uTop, h);
          vTw = 0.5 + 0.5 * sin(uTime * (1.0 + fract(position.x * 13.0) * 2.0) + position.x * 50.0);
          gl_PointSize = (1.5 + fract(position.x * 31.0) * 2.5) * uPixel * (10.0 / max(-mv.z, 0.5));
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uAmount;
        varying float vLight;
        varying float vTw;
        void main() {
          float d = length(gl_PointCoord - 0.5);
          float a = smoothstep(0.5, 0.0, d) * vLight * (0.4 + 0.6 * vTw) * uAmount;
          gl_FragColor = vec4(vec3(1.0, 0.85, 0.6) * a, a);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      fog: false,
    });
    return { geometry, material };
  }, []);
  const points = useRef<Points>(null);
  useFrame(({ gl, clock }) => {
    const a = tunnelDark(useStory.getState().s);
    material.uniforms.uAmount.value = a;
    material.uniforms.uTime.value = clock.elapsedTime;
    material.uniforms.uPixel.value = gl.getPixelRatio();
    if (points.current) points.current.visible = a > 0.001;
  });
  return <points ref={points} geometry={geometry} material={material} frustumCulled={false} />;
}

export function Particles() {
  return (
    <>
      <Burst />
      <Shockwave />
      <Motes />
    </>
  );
}

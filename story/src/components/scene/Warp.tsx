import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import { AdditiveBlending, BufferAttribute, BufferGeometry, Group, ShaderMaterial } from "three";
import { warp } from "@/lib/path";
import { useStory } from "@/lib/store";

const COUNT = 520;
const DEPTH = 120;

/**
 * Star streaks for the flight between worlds: a tunnel of thin lines around
 * the camera's view axis that rush past and stretch with warp().
 */
export function Warp() {
  const group = useRef<Group>(null);
  const { geometry, material } = useMemo(() => {
    // Each streak is a line segment; both ends share its seed, "aEnd" tells them apart.
    const pos = new Float32Array(COUNT * 2 * 3);
    const end = new Float32Array(COUNT * 2);
    const seed = new Float32Array(COUNT * 2);
    let r = 12345;
    const rnd = () => ((r = (r * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < COUNT; i++) {
      const a = rnd() * Math.PI * 2;
      const rad = 2.5 + Math.pow(rnd(), 0.6) * 26;
      const z = rnd();
      const sd = rnd();
      for (let e = 0; e < 2; e++) {
        const k = i * 2 + e;
        pos.set([Math.cos(a) * rad, Math.sin(a) * rad, z], k * 3);
        end[k] = e;
        seed[k] = sd;
      }
    }
    const geometry = new BufferGeometry();
    geometry.setAttribute("position", new BufferAttribute(pos, 3));
    geometry.setAttribute("aEnd", new BufferAttribute(end, 1));
    geometry.setAttribute("aSeed", new BufferAttribute(seed, 1));
    const material = new ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uAmount: { value: 0 } },
      vertexShader: /* glsl */ `
        attribute float aEnd;
        attribute float aSeed;
        uniform float uTime;
        uniform float uAmount;
        varying float vFade;
        varying float vEnd;
        varying float vSeed;
        void main() {
          // position.z is the streak's phase along the tunnel (0..1).
          float phase = fract(position.z + uTime * (0.35 + aSeed * 0.4) * (0.4 + uAmount * 1.6));
          float z = -${DEPTH.toFixed(1)} * (1.0 - phase);
          float len = (0.5 + aSeed * 2.0) * (0.3 + uAmount * uAmount * 16.0);
          vec3 p = vec3(position.xy, z - aEnd * len);
          vFade = smoothstep(0.0, 0.3, phase) * smoothstep(1.0, 0.85, phase);
          vEnd = aEnd;
          vSeed = aSeed;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uAmount;
        varying float vFade;
        varying float vEnd;
        varying float vSeed;
        void main() {
          // Bright head, fading tail; one streak in seven is gold.
          float a = vFade * (1.0 - vEnd * 0.9) * uAmount * (0.35 + vSeed * 0.65);
          vec3 c = vSeed > 0.86 ? vec3(0.95, 0.78, 0.45) : vec3(0.92);
          gl_FragColor = vec4(c * a, a);
        }
      `,
      transparent: true,
      depthWrite: false,
      depthTest: false,
      blending: AdditiveBlending,
    });
    return { geometry, material };
  }, []);

  useFrame(({ camera, clock }) => {
    const g = group.current;
    if (!g) return;
    const amount = warp(useStory.getState().s);
    g.visible = amount > 0.002;
    if (!g.visible) return;
    material.uniforms.uAmount.value = amount;
    material.uniforms.uTime.value = clock.elapsedTime;
    g.position.copy(camera.position);
    g.quaternion.copy(camera.quaternion);
  });

  return (
    <group ref={group} visible={false}>
      <lineSegments geometry={geometry} material={material} frustumCulled={false} renderOrder={900} />
    </group>
  );
}

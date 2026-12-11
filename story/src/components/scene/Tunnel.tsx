import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import {
  AdditiveBlending,
  DoubleSide,
  type Group,
  type Mesh,
  Matrix4,
  MeshBasicMaterial,
  PlaneGeometry,
  ShaderMaterial,
  type Texture,
  Vector3,
} from "three";
import { TUNNEL_PHOTOS } from "@/content";
import { inEnfilade, smooth, tunnelBuild, tunnelDark } from "@/lib/path";
import { useStory } from "@/lib/store";
import { TUNNEL } from "@/lib/temple";
import { printTexture } from "./photo";

// the way up is dark; the photos of a life drift round the climb like lit prints, in a slow spiral
const { radius: RT, bottom: Y0 } = TUNNEL;
const SPAN = TUNNEL.top - Y0;
const REAL = TUNNEL_PHOTOS.filter((p) => p.src);
const POOL = REAL.length ? REAL : TUNNEL_PHOTOS;
// few real photos repeat less if there are fewer, larger prints
const COUNT = REAL.length ? Math.min(26, Math.max(10, REAL.length * 5)) : 26;
const PHOTO_W = 1.6;
const PHOTO_H = PHOTO_W / 0.8;
const PAD = 1.3;

const rand = (i: number, k: number) => {
  const x = Math.sin(i * 91.7 + k * 13.3) * 43758.5453;
  return x - Math.floor(x);
};

function memoryMaterial(map: Texture) {
  return new ShaderMaterial({
    uniforms: {
      uMap: { value: map },
      uFade: { value: 0 },
      uTime: { value: 0 },
      uSeed: { value: 0 },
      uImg: { value: 0.8 },
      uFrame: { value: 0.8 },
    },
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    toneMapped: false,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      uniform float uFade;
      uniform float uTime;
      uniform float uSeed;
      uniform float uImg;
      uniform float uFrame;
      varying vec2 vUv;
      void main() {
        // the quad is the print plus a margin for its glow
        vec2 p = (vUv - 0.5) * ${PAD.toFixed(2)} + 0.5;
        vec2 q = abs(p - 0.5) - 0.5;
        float out_ = max(q.x, q.y);
        vec2 cover = vec2(min(1.0, uFrame / uImg), min(1.0, uImg / uFrame));
        vec3 c = texture2D(uMap, (clamp(p, 0.0, 1.0) - 0.5) * cover + 0.5).rgb;
        // warm, a little faded, like a print held up to a lamp
        c = mix(c, vec3(dot(c, vec3(0.3, 0.59, 0.11))), 0.15) * vec3(1.05, 0.95, 0.82);
        float edge = smoothstep(-0.03, 0.0, out_);
        vec3 gold = vec3(1.0, 0.76, 0.4);
        c = mix(c, gold * 0.9, edge * step(out_, 0.008));
        float inside = step(out_, 0.008);
        float glow = (1.0 - inside) * exp(-max(out_, 0.0) * 28.0) * 0.45;
        float breathe = 0.9 + 0.1 * sin(uTime * 0.8 + uSeed * 6.0);
        vec3 col = c * inside * breathe + gold * glow;
        float a = max(inside, glow) * uFade;
        gl_FragColor = vec4(col, a);
      }
    `,
  });
}

const quad = new PlaneGeometry(PHOTO_W * PAD, PHOTO_H * PAD);
const m4 = new Matrix4();
const pos = new Vector3();
const camUp = new Vector3();
const n = new Vector3();
const u = new Vector3();
const x = new Vector3();

export function Tunnel() {
  const group = useRef<Group>(null);
  const prints = useRef<Group[]>([]);
  const quads = useRef<Mesh[]>([]);

  const slots = useMemo(
    () =>
      Array.from({ length: COUNT }, (_, i) => {
        const t = (i + 0.5) / COUNT;
        return {
          t,
          y: Y0 + 6 + t * (SPAN - 12),
          a: i * 2.399963,
          r: RT * 0.45 + rand(i, 1) * RT * 0.5,
          size: 1.2 + rand(i, 2) * 0.7,
          spin: (rand(i, 3) - 0.5) * 0.25,
        };
      }),
    [],
  );
  const materials = useMemo(
    () =>
      slots.map((_, i) => {
        const k = i % Math.max(1, POOL.length);
        const photo = POOL[k];
        const m = memoryMaterial(printTexture(`tunnel-${k}`, k, photo?.src, "M E M O R Y"));
        m.uniforms.uSeed.value = rand(i, 4);
        return m;
      }),
    [slots],
  );

  useFrame(({ camera, clock }) => {
    const s = useStory.getState().s;
    const build = tunnelBuild(s);
    const g = group.current;
    if (!g) return;
    g.visible = build > 0.001 && inEnfilade(s) < 1;
    if (!g.visible) return;
    const time = clock.elapsedTime;
    const camY = camera.position.y;
    camUp.set(0, 1, 0).applyQuaternion(camera.quaternion);
    slots.forEach((slot, i) => {
      const p = prints.current[i];
      if (!p) return;
      // each one arrives from the dark as the climb begins, then turns slowly round the axis
      const arrive = smooth(slot.t * 0.5, slot.t * 0.5 + 0.35, build);
      const a = slot.a + time * 0.035 + slot.spin * time * 0.1;
      const r = slot.r * (1 + (1 - arrive) * 2.5);
      pos.set(Math.cos(a) * r, slot.y + Math.sin(time * 0.4 + i) * 0.25 - (1 - arrive) * 6, Math.sin(a) * r);
      p.position.copy(pos);
      // facing the camera, upright in the frame
      n.copy(camera.position).sub(pos).normalize();
      u.copy(camUp).addScaledVector(n, -n.dot(camUp)).normalize();
      x.crossVectors(u, n);
      p.quaternion.setFromRotationMatrix(m4.makeBasis(x, u, n));
      p.scale.setScalar(slot.size * Math.max(arrive, 1e-3));
      // seen only near the camera: they come out of the dark above and fall away below
      const dy = slot.y - camY;
      const near = smooth(-6, 2, dy) * (1 - smooth(16, 34, dy));
      const m = materials[i];
      m.uniforms.uFade.value = arrive * near;
      m.uniforms.uTime.value = time;
      const img = (m.uniforms.uMap.value as Texture).image as { width?: number; height?: number } | undefined;
      if (img?.width && img.height && m.uniforms.uImg.value !== img.width / img.height) {
        // the print takes the photo's own shape, so a wide group shot is not cropped to a portrait
        const aspect = img.width / img.height;
        const frame = Math.min(1.5, Math.max(0.6, aspect));
        m.uniforms.uImg.value = aspect;
        m.uniforms.uFrame.value = frame;
        const k = Math.sqrt(frame / (PHOTO_W / PHOTO_H));
        quads.current[i]?.scale.set(k, 1 / k, 1);
      }
      p.visible = m.uniforms.uFade.value > 0.003;
    });
  });

  return (
    <group ref={group} visible={false}>
      <LightAtTheEnd />
      {slots.map((_, i) => (
        <group
          key={i}
          ref={(el) => {
            if (el) prints.current[i] = el;
          }}
        >
          <mesh
            ref={(el) => {
              if (el) quads.current[i] = el;
            }}
            geometry={quad}
            material={materials[i]}
            renderOrder={2}
          />
        </group>
      ))}
    </group>
  );
}

function LightAtTheEnd() {
  const { disc, shafts } = useMemo(() => {
    const disc = new MeshBasicMaterial({ color: "#fff1dc", toneMapped: false, fog: false, transparent: true });
    const shafts = new ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uAmount: { value: 0 } },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        varying vec3 vN;
        varying vec3 vView;
        void main() {
          vUv = uv;
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vN = normalize(mat3(modelMatrix) * normal);
          vView = normalize(cameraPosition - wp.xyz);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform float uAmount;
        varying vec2 vUv;
        varying vec3 vN;
        varying vec3 vView;
        void main() {
          float a = vUv.x * 6.2831853;
          float s1 = pow(0.5 + 0.5 * sin(a * 7.0 + uTime * 0.15), 18.0);
          float s2 = pow(0.5 + 0.5 * sin(a * 13.0 - uTime * 0.1 + 1.3), 30.0);
          float s3 = pow(0.5 + 0.5 * sin(a * 3.0 + uTime * 0.05 + 4.0), 8.0);
          float rays = s1 * 0.6 + s2 * 0.5 + s3 * 0.35;
          float fall = pow(vUv.y, 2.6);
          float soft = 1.0 - pow(abs(dot(normalize(vN), vView)), 0.6);
          float i = rays * fall * (0.35 + soft) * uAmount * 0.22;
          gl_FragColor = vec4(vec3(1.0, 0.8, 0.52) * i * 0.4, i);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      side: DoubleSide,
      fog: false,
    });
    return { disc, shafts };
  }, []);
  useFrame(({ clock }) => {
    shafts.uniforms.uTime.value = clock.elapsedTime;
    const s = useStory.getState().s;
    const td = tunnelDark(s);
    shafts.uniforms.uAmount.value = td;
    disc.opacity = td * (1 - inEnfilade(s));
    disc.visible = disc.opacity > 0.002;
  });
  const height = TUNNEL.top - Y0;
  return (
    <>
      <mesh position-y={TUNNEL.top + 1} rotation-x={Math.PI / 2} material={disc}>
        <circleGeometry args={[RT + 0.6, 64]} />
      </mesh>
      <mesh position-y={Y0 + height / 2} material={shafts}>
        <cylinderGeometry args={[RT - 0.6, RT - 1.4, height, 96, 1, true]} />
      </mesh>
    </>
  );
}

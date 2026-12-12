import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import {
  AdditiveBlending,
  BufferGeometry,
  Color,
  Float32BufferAttribute,
  MathUtils,
  PerspectiveCamera,
  PointLight,
  Points,
  Quaternion,
  ShaderMaterial,
  Vector3,
} from "three";
import { BASE, EXIT } from "@/lib/enfilade";
import { STOPS, type Stop } from "@/lib/guide";
import { LAST_S, S_EXIT, assemble, flight, smooth } from "@/lib/path";
import { useStory } from "@/lib/store";
import { PLATO_FULL_HEIGHT, TEMPLE } from "@/lib/temple";
import { useLivingPlato } from "./living";

// Plato forms from the bust's shards and flies up the tunnel with you. At its top he breaks
// again, into golden dust, and the dust is what goes on with you through the halls: it drifts
// from picture to picture, rings each one with light, and at the end streams out to the dawn.
const AHEAD = 3.4;

const standCentre = new Vector3(0, TEMPLE.pedestalHeight + PLATO_FULL_HEIGHT / 2, 0);
const standQuat = new Quaternion();
const flyCentre = new Vector3();
const centre = new Vector3();
const axisY = new Vector3();
const flyQuat = new Quaternion();
const fwd = new Vector3();
const up = new Vector3();
const right = new Vector3();
const wobble = new Quaternion();
const e = new Vector3();

const DOOR = new Vector3(EXIT.x, BASE + 2.2, EXIT.z + 2);
const COUNT = 900;

// he breaks up as he comes out of the tunnel; the dust takes his place
const dissolve = (s: number) => smooth(S_EXIT + 0.05, S_EXIT + 0.55, s);

function anchor(stop: Stop, out: Vector3) {
  return stop.gesture === "point"
    ? out.copy(stop.target)
    : out.copy(stop.feet).setY(stop.feet.y + 1.7);
}

function swarm() {
  const g = new BufferGeometry();
  const seed = new Float32Array(COUNT * 4);
  for (let i = 0; i < COUNT * 4; i++) {
    const x = Math.sin(i * 12.9898 + 78.233) * 43758.5453;
    seed[i] = x - Math.floor(x);
  }
  g.setAttribute("position", new Float32BufferAttribute(new Float32Array(COUNT * 3), 3));
  g.setAttribute("aSeed", new Float32BufferAttribute(seed, 4));
  const uniforms = {
    uFrom: { value: new Vector3() },
    uTo: { value: new Vector3() },
    uK: { value: 0 },
    uLift: { value: 0 },
    uFrame: { value: 0 },
    uRing: { value: new Vector3(0.6, 0.6, 0) },
    uRight: { value: new Vector3(1, 0, 0) },
    uUp: { value: new Vector3(0, 1, 0) },
    uTime: { value: 0 },
    uFade: { value: 0 },
    uPx: { value: 900 },
  };
  const m = new ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    toneMapped: false,
    vertexShader: /* glsl */ `
      attribute vec4 aSeed;
      uniform vec3 uFrom;
      uniform vec3 uTo;
      uniform float uK;
      uniform float uLift;
      uniform float uFrame;
      uniform vec3 uRing;
      uniform vec3 uRight;
      uniform vec3 uUp;
      uniform float uTime;
      uniform float uPx;
      varying float vA;
      void main() {
        // on the move the dust strings out behind its head into a trail
        float lag = aSeed.x * 0.4;
        float k = clamp(uK * (1.0 + 0.4) - lag, 0.0, 1.0);
        k = k * k * (3.0 - 2.0 * k);
        vec3 c = mix(uFrom, uTo, k) + vec3(0.0, sin(3.14159 * k) * uLift, 0.0);
        float moving = sin(3.14159 * clamp(uK, 0.0, 1.0));
        // at rest: a slow swirling cloud
        float th = aSeed.z * 6.2832 + uTime * (0.25 + aSeed.w * 0.5);
        float ph = acos(2.0 * aSeed.w - 1.0);
        float r = (0.12 + 0.5 * pow(aSeed.y, 0.6)) * (1.0 - 0.5 * moving);
        vec3 cloud = vec3(sin(ph) * cos(th), cos(ph) * 0.8, sin(ph) * sin(th)) * r;
        // round a picture: a ring of light in the plane you see it in
        float dir = aSeed.w > 0.5 ? 1.0 : -1.0;
        float a = aSeed.z * 6.2832 + uTime * 0.12 * dir + sin(uTime * 0.7 + aSeed.x * 20.0) * 0.04;
        float jit = 1.0 + (aSeed.y - 0.5) * 0.12;
        vec3 ring = (uRight * cos(a) * uRing.x + uUp * sin(a) * uRing.y) * jit
          + cross(uRight, uUp) * (uRing.z + 0.04 + aSeed.x * 0.06)
          + vec3(0.0, sin(uTime * 1.3 + aSeed.z * 30.0) * 0.015, 0.0);
        vec3 p = c + mix(cloud, ring, uFrame);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        float tw = 0.55 + 0.45 * sin(uTime * (2.0 + aSeed.y * 3.0) + aSeed.x * 40.0);
        vA = tw * (0.5 + 0.5 * aSeed.y);
        gl_PointSize = uPx * (0.016 + 0.03 * aSeed.y) / -mv.z;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uFade;
      varying float vA;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        float core = smoothstep(0.5, 0.0, d);
        float a = core * core * vA * uFade;
        gl_FragColor = vec4(vec3(1.0, 0.76, 0.4) * a * 2.6, a);
      }
    `,
  });
  const p = new Points(g, m);
  p.frustumCulled = false;
  p.renderOrder = 4;
  return { points: p, u: uniforms };
}

export function FlyingPlato() {
  const plato = useLivingPlato(PLATO_FULL_HEIGHT, 2.6);
  const light = useRef<PointLight>(null);
  const st = useMemo(
    () => ({
      q: new Quaternion(),
      a: new Vector3(),
      b: new Vector3(),
      born: new Vector3(),
      dust: swarm(),
    }),
    [],
  );

  useFrame(({ camera, clock, size, gl }, delta) => {
    const s = useStory.getState().s;
    const t = clock.elapsedTime;
    const formed = assemble(s);
    const d = dissolve(s);
    const h = plato.holder;
    h.visible = formed > 0.001 && d < 0.98;
    if (light.current) light.current.intensity = 0;

    camera.getWorldDirection(fwd);
    up.set(0, 1, 0).applyQuaternion(camera.quaternion);
    right.set(1, 0, 0).applyQuaternion(camera.quaternion);

    // Plato in the tunnel: from the pedestal into the air in front of you
    const f = flight(s);
    flyCentre.copy(camera.position).addScaledVector(fwd, AHEAD);
    flyCentre.addScaledVector(up, Math.sin(t * 0.5) * 0.12);
    if (h.visible) {
      plato.uniforms.uShatter.value = Math.max(1 - formed, d);
      for (const m of plato.meshes) m.castShadow = formed === 1 && d === 0;
      for (const c of plato.cores) c.visible = formed === 1 && d === 0;
      e.set(Math.sin(t * 0.21) * 0.25, Math.sin(t * 0.17 + 1) * 0.5, Math.sin(t * 0.13) * 0.4);
      wobble.setFromAxisAngle(fwd, e.z);
      flyQuat.copy(camera.quaternion);
      st.q.setFromAxisAngle(up, e.y);
      flyQuat.premultiply(st.q).premultiply(wobble);
      st.q.setFromAxisAngle(right, e.x);
      flyQuat.premultiply(st.q);
      h.quaternion.slerpQuaternions(standQuat, flyQuat, f);
      centre.lerpVectors(standCentre, flyCentre, f);
      // the model's origin is at his feet: step down from the centre along his own axis
      axisY.set(0, 1, 0).applyQuaternion(h.quaternion);
      h.position.copy(centre).addScaledVector(axisY, -PLATO_FULL_HEIGHT / 2);
      plato.uniforms.uRim.value = 0.15 + f * 0.55 + d * 2.0;
      if (light.current) {
        light.current.position.copy(camera.position).addScaledVector(up, 1.5);
        light.current.intensity = f * 28 * (1 - d);
      }
    }

    // the dust, from where he broke up to the first stop, between the stops, and out of the doors
    const u = st.dust.u;
    const first = STOPS[0];
    const last = STOPS[STOPS.length - 1];
    let k = 0;
    let frame = 0;
    let lift = 0;
    let ring = first.ring;
    if (s <= first.s) {
      if (d < 1) st.born.copy(flyCentre);
      u.uFrom.value.copy(st.born);
      anchor(first, u.uTo.value);
      k = smooth(S_EXIT + 0.35, first.s, s);
      lift = 0.4;
    } else if (s >= last.s) {
      anchor(last, u.uFrom.value);
      u.uTo.value.copy(DOOR);
      k = smooth(last.s + 0.15, LAST_S, s);
      frame = (last.gesture === "point" ? 1 : 0) * (1 - smooth(last.s, last.s + 0.2, s));
      ring = last.ring;
      lift = 0.8;
    } else {
      let i = 0;
      while (STOPS[i + 1].s < s) i++;
      const a = STOPS[i];
      const b = STOPS[i + 1];
      const x = (s - a.s) / (b.s - a.s);
      anchor(a, u.uFrom.value);
      anchor(b, u.uTo.value);
      k = smooth(0.15, 0.85, x);
      const at = x < 0.5 ? 1 - smooth(0.0, 0.16, x) : smooth(0.84, 1.0, x);
      const stop = x < 0.5 ? a : b;
      frame = stop.gesture === "point" ? at : 0;
      ring = stop.ring;
      lift = 0.6;
    }
    u.uK.value = k;
    u.uLift.value = lift;
    u.uFrame.value = MathUtils.damp(u.uFrame.value, frame, 3, Math.min(0.1, delta));
    u.uRing.value.set(ring[0], ring[1], ring[2]);
    u.uRight.value.copy(right);
    u.uUp.value.copy(up);
    u.uTime.value = t;
    u.uFade.value = smooth(0.15, 0.7, d) * (1 - smooth(LAST_S - 0.35, LAST_S, s));
    const fov = (camera as PerspectiveCamera).fov ?? 50;
    u.uPx.value = (size.height * gl.getPixelRatio()) / (2 * Math.tan(MathUtils.degToRad(fov) / 2));
    st.dust.points.visible = u.uFade.value > 0.002;
  });

  return (
    <>
      <primitive object={plato.holder} />
      <primitive object={st.dust.points} />
      <pointLight ref={light} intensity={0} distance={40} decay={1.2} color={new Color("#fff6e8")} />
    </>
  );
}

import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import {
  AdditiveBlending,
  BufferGeometry,
  Color,
  Float32BufferAttribute,
  MathUtils,
  PointLight,
  Points,
  Quaternion,
  ShaderMaterial,
  Vector3,
} from "three";
import { BASE, EXIT } from "@/lib/enfilade";
import { STOPS, type Stop } from "@/lib/guide";
import {
  LAST_S,
  S_DOORS,
  S_EXIT,
  S_RISE,
  assemble,
  flight,
  smooth,
} from "@/lib/path";
import { useStory } from "@/lib/store";
import { PLATO_FULL_HEIGHT, TEMPLE } from "@/lib/temple";
import { ELBOW_AT, NECK_AT, SEAM_TIME, useLivingPlato } from "./living";

const AHEAD = 3.4;

const standCentre = new Vector3(
  0,
  TEMPLE.pedestalHeight + PLATO_FULL_HEIGHT / 2,
  0,
);
const standQuat = new Quaternion();
const flyCentre = new Vector3();
const centre = new Vector3();
const axisY = new Vector3();
const flyQuat = new Quaternion();
const fwd = new Vector3();
const up = new Vector3();
const wobble = new Quaternion();
const e = new Vector3();
const yAxis = new Vector3(0, 1, 0);
const xAxis = new Vector3(1, 0, 0);
const LIGHT_OFFSET = new Vector3(0.8, 1.4, 2.2);
const WHITE = new Color("#fff6e8");
const WARM = new Color("#ffc98a");
const ID = new Quaternion();

// a welcoming hand: the forearm opens out to his right side, a little forward
const WELCOME = new Vector3(-0.75, 0.15, 0.65).normalize();
const DOOR = new Vector3(EXIT.x, BASE, EXIT.z + 6);

// a puff of stone dust where he sets down
const DUST = 40;
function dust() {
  const g = new BufferGeometry();
  const a = new Float32Array(DUST * 3);
  for (let i = 0; i < DUST; i++) {
    const r = Math.sin(i * 91.7) * 43758.5;
    a[i * 3] = (i / DUST) * Math.PI * 2 + (r - Math.floor(r)) * 0.4;
    a[i * 3 + 1] = 0.5 + (r * 7 - Math.floor(r * 7)) * 0.8;
    a[i * 3 + 2] = r * 3 - Math.floor(r * 3);
  }
  g.setAttribute(
    "position",
    new Float32BufferAttribute(new Float32Array(DUST * 3), 3),
  );
  g.setAttribute("aDust", new Float32BufferAttribute(a, 3));
  const m = new ShaderMaterial({
    uniforms: { uAge: { value: 9 } },
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    vertexShader: /* glsl */ `
      attribute vec3 aDust;
      uniform float uAge;
      varying float vA;
      void main() {
        float t = uAge;
        float r = (1.0 - exp(-t * 2.5)) * aDust.y * 0.9;
        vec3 p = vec3(cos(aDust.x) * r, 0.03 + t * 0.12 * aDust.z + (1.0 - exp(-t * 3.0)) * 0.1, sin(aDust.x) * r);
        vA = (1.0 - smoothstep(0.2, 1.6, t)) * smoothstep(0.0, 0.08, t);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_PointSize = (14.0 + 16.0 * aDust.z) * (1.0 + t) / -mv.z;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      varying float vA;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        float a = smoothstep(0.5, 0.0, d) * vA * 0.35;
        gl_FragColor = vec4(vec3(0.85, 0.72, 0.55) * a, a);
      }
    `,
  });
  const p = new Points(g, m);
  p.frustumCulled = false;
  return { points: p, age: m.uniforms.uAge };
}

type Pose = {
  feet: Vector3;
  lift: number;
  at: number;
  stop: Stop;
  next: Vector3;
};

// where he is between the stops: he holds still at a stop, rises a little and glides to the next
function pose(s: number, out: Pose) {
  const first = STOPS[0];
  const last = STOPS[STOPS.length - 1];
  if (s <= first.s) {
    out.feet.copy(first.feet);
    out.lift = 0.5 * (1 - smooth(first.s - 0.6, first.s, s));
    out.at = smooth(first.s - 0.3, first.s, s);
    out.stop = first;
    out.next.copy(first.feet);
    return out;
  }
  if (s >= last.s) {
    const m = smooth(last.s + 0.15, LAST_S, s);
    out.feet.lerpVectors(last.feet, DOOR, m);
    out.lift = 0.6 * Math.sin(Math.PI * Math.min(1, m * 1.4)) + m * 0.4;
    out.at = 1 - smooth(last.s, last.s + 0.2, s);
    out.stop = last;
    out.next.copy(DOOR);
    return out;
  }
  let i = 0;
  while (STOPS[i + 1].s < s) i++;
  const a = STOPS[i];
  const b = STOPS[i + 1];
  const u = (s - a.s) / (b.s - a.s);
  const m = smooth(0.15, 0.85, u);
  out.feet.lerpVectors(a.feet, b.feet, m);
  out.lift = 0.55 * Math.sin(Math.PI * m);
  out.at = u < 0.5 ? 1 - smooth(0.0, 0.16, u) : smooth(0.84, 1.0, u);
  out.stop = u < 0.5 ? a : b;
  out.next.copy(b.feet);
  return out;
}

// a heavy spring: stone that overshoots a little and settles
class Spring {
  x = 0;
  v = 0;
  step(target: number, dt: number, k = 38, damp = 8) {
    this.v += (k * (target - this.x) - damp * this.v) * dt;
    this.x += this.v * dt;
    return this.x;
  }
}

export function FlyingPlato() {
  const plato = useLivingPlato(PLATO_FULL_HEIGHT, 2.6);
  const light = useRef<PointLight>(null);
  const st = useMemo(
    () => ({
      q: new Quaternion(),
      p: {
        feet: new Vector3(),
        lift: 0,
        at: 0,
        stop: STOPS[0],
        next: new Vector3(),
      } as Pose,
      guideFeet: new Vector3(),
      guideQuat: new Quaternion(),
      flyFeet: new Vector3(),
      yaw: 0,
      arm: new Spring(),
      lift: new Spring(),
      headYaw: new Spring(),
      headPitch: new Spring(),
      local: new Vector3(),
      dir: new Vector3(),
      armQ: new Quaternion(),
      foreQ: new Quaternion(),
      gesture: "welcome" as Stop["gesture"],
      lastT: 0,
      airborne: false,
      dust: dust(),
    }),
    [],
  );

  useFrame(({ camera, clock }) => {
    const s = useStory.getState().s;
    const formed = assemble(s);
    const h = plato.holder;
    h.visible = formed > 0.001;
    if (light.current) light.current.intensity = 0;
    if (!h.visible) return;
    plato.uniforms.uShatter.value = 1 - formed;
    for (const m of plato.meshes) m.castShadow = formed === 1;
    for (const c of plato.cores) c.visible = formed === 1;

    const t = clock.elapsedTime;
    const dt = Math.min(0.05, Math.max(0.001, t - st.lastT));
    st.lastT = t;
    SEAM_TIME.value = t;
    const f = flight(s);
    const hall = smooth(S_EXIT + 0.15, S_RISE + 0.2, s);
    const release = smooth(S_DOORS - 0.3, LAST_S, s);
    camera.getWorldDirection(fwd);
    up.set(0, 1, 0).applyQuaternion(camera.quaternion);

    flyCentre.copy(camera.position).addScaledVector(fwd, AHEAD);
    flyCentre.addScaledVector(up, Math.sin(t * 0.5) * 0.12);
    e.set(
      Math.sin(t * 0.21) * 0.25,
      Math.sin(t * 0.17 + 1) * 0.5,
      Math.sin(t * 0.13) * 0.4,
    );
    wobble.setFromAxisAngle(fwd, e.z);
    flyQuat.copy(camera.quaternion);
    st.q.setFromAxisAngle(up, e.y);
    flyQuat.premultiply(st.q).premultiply(wobble);
    st.q.setFromAxisAngle(
      new Vector3(1, 0, 0).applyQuaternion(camera.quaternion),
      e.x,
    );
    flyQuat.premultiply(st.q);

    h.quaternion.slerpQuaternions(standQuat, flyQuat, f);
    centre.lerpVectors(standCentre, flyCentre, f);
    // The model's origin is at his feet: step down from the centre along his own axis.
    axisY.set(0, 1, 0).applyQuaternion(h.quaternion);
    st.flyFeet.copy(centre).addScaledVector(axisY, -PLATO_FULL_HEIGHT / 2);

    // in the halls he walks the exhibits with you
    const p = pose(s, st.p);
    const lift = st.lift.step(p.lift, dt, 30, 7);
    // landing: he was up, now he is down
    if (lift > 0.15) st.airborne = true;
    if (st.airborne && lift < 0.03 && hall > 0.9) {
      st.airborne = false;
      st.dust.age.value = 0;
      st.dust.points.position.copy(p.feet);
    }
    st.dust.age.value += dt;
    st.guideFeet
      .copy(p.feet)
      .setY(p.feet.y + lift + Math.sin(t * 0.6) * 0.04 * Math.min(1, lift * 4));
    const toCam = Math.atan2(
      p.stop.face.x - p.feet.x,
      p.stop.face.z - p.feet.z,
    );
    const toTarget = Math.atan2(
      p.stop.target.x - p.feet.x,
      p.stop.target.z - p.feet.z,
    );
    const moving = p.next.clone().sub(p.feet).setY(0);
    const travel =
      moving.lengthSq() > 0.01 ? Math.atan2(moving.x, moving.z) : toCam;
    // at a stop he faces you, turned a little towards what he shows
    // he points with his right hand: a picture on that side turns him towards it; one on his
    // other side gets the raised finger, and he stays turned to you
    const off =
      MathUtils.euclideanModulo(toTarget - toCam + Math.PI, Math.PI * 2) -
      Math.PI;
    const want =
      p.at > 0.5
        ? toCam + MathUtils.clamp(off * (off > 0 ? 0.5 : 0.1), -0.9, 1.1)
        : travel;
    let dy =
      MathUtils.euclideanModulo(want - st.yaw + Math.PI, Math.PI * 2) - Math.PI;
    st.yaw += dy * (1 - Math.exp(-dt * 2.2));
    dy = Math.min(0.25, lift * 0.25);
    st.guideQuat
      .setFromAxisAngle(yAxis, st.yaw)
      .multiply(st.q.setFromAxisAngle(xAxis, dy));

    h.position.lerpVectors(st.flyFeet, st.guideFeet, hall);
    h.position.y += release * 1.5;
    h.quaternion.slerp(st.guideQuat, hall);
    h.visible = release < 0.98;
    plato.uniforms.uRim.value = (0.15 + f * 0.55) * (1 - 0.75 * hall);

    // the gesture: the arm comes out of the stone and points at the picture, or opens in welcome
    if (p.at > 0.5) st.gesture = p.stop.gesture;
    const amt = Math.max(0, st.arm.step(hall * p.at, dt, 26, 6.5));
    h.updateMatrixWorld(true);
    const body = plato.shoulder.parent!;
    if (st.gesture === "point") {
      st.local.copy(p.stop.target);
      body.worldToLocal(st.local);
      st.dir.copy(st.local).sub(ELBOW_AT).normalize();
      if (st.dir.x > -0.15) {
        // a picture on his left: no arm across him; the finger stays raised, as Raphael has it
        st.dir.lerpVectors(plato.foreDir, st.dir, 0.15).normalize();
      } else {
        // the forearm swings out from the elbow, never back into his chest
        st.dir.set(
          st.dir.x,
          MathUtils.clamp(st.dir.y, -0.25, 0.5),
          Math.max(st.dir.z, 0.3),
        );
        // still a little raised: half-way between the sky and the picture
        st.dir.normalize().lerp(plato.foreDir, 0.25).normalize();
      }
    } else {
      st.dir.copy(WELCOME);
    }
    st.foreQ.setFromUnitVectors(plato.foreDir, st.dir);
    plato.elbow.quaternion.slerpQuaternions(ID, st.foreQ, Math.min(1.05, amt));

    // his head turns to you while he shows you the picture
    st.local.copy(camera.position);
    plato.head.parent!.worldToLocal(st.local);
    st.dir.copy(st.local).sub(NECK_AT).normalize();
    const look = hall * p.at;
    const hy = st.headYaw.step(
      MathUtils.clamp(Math.atan2(st.dir.x, st.dir.z), -0.8, 0.8) * look,
      dt,
      20,
      6,
    );
    const hp = st.headPitch.step(
      MathUtils.clamp(-Math.asin(st.dir.y), -0.3, 0.3) * look,
      dt,
      20,
      6,
    );
    plato.head.rotation.set(hp, hy, 0);

    plato.glow.arm.value =
      MathUtils.clamp(amt * 0.45 + Math.abs(st.arm.v) * 0.6, 0, 1.4) * hall;
    plato.glow.head.value =
      MathUtils.clamp(look * 0.3 + Math.abs(st.headYaw.v) * 0.8, 0, 1.2) * hall;

    if (light.current) {
      light.current.position.copy(camera.position).addScaledVector(up, 1.5);
      centre
        .copy(h.position)
        .add(LIGHT_OFFSET)
        .setY(h.position.y + PLATO_FULL_HEIGHT / 2 + LIGHT_OFFSET.y);
      light.current.position.lerp(centre, hall);
      light.current.intensity = f * MathUtils.lerp(28, 9, hall) * (1 - release);
      light.current.color.lerpColors(WHITE, WARM, hall);
    }
  });

  return (
    <>
      <primitive object={plato.holder} />
      <primitive object={st.dust.points} />
      <pointLight
        ref={light}
        intensity={0}
        distance={40}
        decay={1.2}
        color="#fff6e8"
      />
    </>
  );
}

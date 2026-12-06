import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import {
  AdditiveBlending,
  CylinderGeometry,
  DoubleSide,
  Euler,
  Group,
  InstancedMesh,
  Matrix4,
  MeshBasicMaterial,
  PlaneGeometry,
  Quaternion,
  RingGeometry,
  ShaderMaterial,
  Vector3,
  type BufferGeometry,
} from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { TUNNEL_PHOTOS } from "@/content";
import { scatter, smooth, tunnelBuild, tunnelDark } from "@/lib/path";
import { useStory } from "@/lib/store";
import { TUNNEL } from "@/lib/temple";
import { statueMarble, withRim } from "./marble";
import { printTexture } from "./photo";

const { radius: RT, columnsPerStorey: N, storeyHeight: SH, bottom: Y0, storeys: K, twist } = TUNNEL;
const BAND = 0.55; // entablature on top of each storey
const COL_H = SH - BAND;
const COL_R = 0.3;
const PHOTO_W = 1.75;
/** Photos lean down towards the camera coming up from below, radians */
const PHOTO_TILT = 0.85;
const PHOTO_H = PHOTO_W / 0.8;

/** A slim fluted Ionic-ish column: base, 24 flutes, a simple capital. */
function columnGeometry(): BufferGeometry {
  const shaft = new CylinderGeometry(COL_R * 0.92, COL_R, COL_H - 0.5, 96, 1, true);
  const p = shaft.getAttribute("position");
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const z = p.getZ(i);
    const a = Math.atan2(z, x);
    const k = 1 - 0.07 * Math.pow(0.5 + 0.5 * Math.cos(a * 24), 2);
    p.setXYZ(i, x * k, p.getY(i), z * k);
  }
  shaft.translate(0, 0.25 + (COL_H - 0.5) / 2, 0);
  const base1 = new CylinderGeometry(COL_R * 1.35, COL_R * 1.4, 0.14, 40).translate(0, 0.07, 0);
  const base2 = new CylinderGeometry(COL_R * 1.15, COL_R * 1.25, 0.11, 40).translate(0, 0.195, 0);
  const echinus = new CylinderGeometry(COL_R * 1.3, COL_R * 0.95, 0.16, 40).translate(0, COL_H - 0.23, 0);
  const abacus = new CylinderGeometry(COL_R * 1.55, COL_R * 1.55, 0.09, 4, 1).rotateY(Math.PI / 4).translate(0, COL_H - 0.045, 0);
  const geo = mergeGeometries([shaft, base1, base2, echinus, abacus].map((g) => g.toNonIndexed()))!;
  geo.computeVertexNormals();
  return geo;
}

/** Pseudo-random but stable per index. */
const rand = (i: number, k: number) => {
  const x = Math.sin(i * 91.7 + k * 13.3) * 43758.5453;
  return x - Math.floor(x);
};

const m4 = new Matrix4();
const q = new Quaternion();
const eul = new Euler();
const pos = new Vector3();
const scl = new Vector3();
const out = new Vector3();
const camUp = new Vector3();
const n = new Vector3();
const u = new Vector3();
const x = new Vector3();
const basis = new Matrix4();

/**
 * Where element `id` is, given how far its storey has built
 * itself (`grow`, 0..1) and how far the tunnel has burst apart (`e`).
 */
function place(id: number, base: Vector3, yaw: number, grow: number, e: number, target: Matrix4, tilt = 0) {
  out.set(base.x, 0, base.z).normalize();
  // The storeys open outwards like petals and crumble into dust on the way
  // (they shrink away), so nothing falls on the city below.
  pos.copy(base).addScaledVector(out, e * (14 + rand(id, 1) * 22));
  pos.y -= e * (4 + rand(id, 2) * 10);
  eul.set(tilt + e * (rand(id, 3) - 0.5) * 2, yaw + e * (rand(id, 4) - 0.5) * 1.5, e * (rand(id, 5) - 0.5) * 2, "YXZ");
  q.setFromEuler(eul);
  const k = Math.max(1 - e * (1 + rand(id, 6) * 0.4), 1e-3);
  scl.set(k, Math.max(grow, 1e-3) * k, k);
  return target.compose(pos, q, scl);
}

/** Storey k grows in from below as the tunnel builds, a beat after the one beneath it. */
function growth(k: number, build: number) {
  const step = 0.7 / K;
  return smooth(k * step, k * step + 0.3, build);
}

/**
 * The colonnade: an endless-looking colonnade rising above the temple. Each
 * storey is a ring of columns under a marble band, turned a little against
 * the one below, so the camera looking up sees a slow spiral. Photos hang
 * between the columns. The storeys build up from the temple as Plato lifts
 * off and open up at the top into the dusk over the city, crumbling away.
 */
export function Tunnel() {
  const group = useRef<Group>(null);
  const cols = useRef<InstancedMesh>(null);
  const bands = useRef<InstancedMesh>(null);
  const soffits = useRef<InstancedMesh>(null);
  const photos = useRef<Group[]>([]);
  const last = useRef({ build: -1, e: -1 });

  const { colGeo, bandGeo, soffitGeo, stone, rim, frame, colSlots, photoSlots } = useMemo(() => {
    const colGeo = columnGeometry();
    const bandGeo = new CylinderGeometry(RT + 0.5, RT + 0.5, BAND, 64, 1, true);
    const soffitGeo = new RingGeometry(RT - 0.42, RT + 0.5, 64, 1).rotateX(Math.PI / 2);
    const stone = statueMarble(5, 0.35);
    stone.side = DoubleSide;
    const rim = withRim(stone, "tunnel");
    const frame = new MeshBasicMaterial({ color: "#c9a45c", toneMapped: false });
    const colSlots = Array.from({ length: K * N }, (_, i) => {
      const k = Math.floor(i / N);
      const a = ((i % N) / N) * Math.PI * 2 + k * twist;
      return { k, base: new Vector3(Math.cos(a) * RT, Y0 + k * SH, Math.sin(a) * RT), yaw: -a };
    });
    // Photos: one every storey or two, alternating around the ring, in the
    // gap between two columns, facing the centre.
    const photoSlots = TUNNEL_PHOTOS.map((_, i) => {
      const k = Math.min(K - 2, 1 + Math.round((i * (K - 3)) / Math.max(1, TUNNEL_PHOTOS.length - 1)));
      const j = (i * 3) % N;
      const a = ((j + 0.5) / N) * Math.PI * 2 + k * twist;
      const r = RT * Math.cos(Math.PI / N) - 0.35;
      return { k, base: new Vector3(Math.cos(a) * r, Y0 + k * SH + COL_H * 0.5, Math.sin(a) * r), yaw: -a - Math.PI / 2 };
    });
    return { colGeo, bandGeo, soffitGeo, stone, rim, frame, colSlots, photoSlots };
  }, []);

  useFrame(({ camera }) => {
    const s = useStory.getState().s;
    const build = tunnelBuild(s);
    const e = scatter(s) ** 2; // ease-in: the storeys start slowly, then fly
    const g = group.current;
    if (!g) return;
    g.visible = build > 0.001 && e < 0.999;
    if (!g.visible) return;
    // In the dark the marble edges catch the warm light from above.
    rim.value = tunnelDark(s) * 0.9;
    // Photos turn about their own normal to stay upright in the frame
    // (seen from below, "up the tunnel" is a different way on every wall).
    camUp.set(0, 1, 0).applyQuaternion(camera.quaternion);
    photoSlots.forEach((slot, i) => {
      const p = photos.current[i];
      if (!p) return;
      place(2000 + i, slot.base, slot.yaw, 1, e, m4, PHOTO_TILT).decompose(p.position, p.quaternion, p.scale);
      n.set(0, 0, 1).applyQuaternion(p.quaternion);
      u.copy(camUp).addScaledVector(n, -n.dot(camUp)).normalize();
      x.crossVectors(u, n);
      p.quaternion.setFromRotationMatrix(basis.makeBasis(x, u, n));
      p.scale.setScalar(growth(slot.k, build));
    });
    // Only touch the instance matrices while something moves.
    if (build === last.current.build && e === last.current.e) return;
    last.current = { build, e };

    const c = cols.current;
    if (c) {
      colSlots.forEach((slot, i) => c.setMatrixAt(i, place(i, slot.base, slot.yaw, growth(slot.k, build), e, m4)));
      c.instanceMatrix.needsUpdate = true;
    }
    // One band on top of each storey, plus one at the very bottom that the
    // first columns stand on (index 0).
    for (let k = -1; k < K; k++) {
      const grow = k < 0 ? growth(0, build) : growth(k, build);
      // Bands and soffits sit on top of the columns: they ride up as the storey grows.
      const b = new Vector3(0, k < 0 ? Y0 - BAND : Y0 + k * SH + COL_H * grow, 0);
      const id = 1000 + k;
      // Rings widen and sink a little as they crumble away, so none crosses the camera.
      pos.copy(b);
      pos.y -= e * (6 + rand(id, 2) * 10);
      eul.set(e * (rand(id, 3) - 0.5) * 0.8, k * twist, e * (rand(id, 5) - 0.5) * 0.8);
      q.setFromEuler(eul);
      const shrink = Math.max(1 - e * 1.2, 1e-3);
      scl.set(1 + e * 1.4, shrink, 1 + e * 1.4);
      bands.current?.setMatrixAt(k + 1, m4.compose(pos.clone().setY(pos.y + BAND / 2), q, scl));
      soffits.current?.setMatrixAt(k + 1, m4.compose(pos, q, scl));
    }
    if (bands.current) bands.current.instanceMatrix.needsUpdate = true;
    if (soffits.current) soffits.current.instanceMatrix.needsUpdate = true;
  });

  return (
    <group ref={group} visible={false}>
      <LightAtTheEnd />
      <instancedMesh ref={cols} args={[colGeo, stone, colSlots.length]} frustumCulled={false} />
      <instancedMesh ref={bands} args={[bandGeo, stone, K + 1]} frustumCulled={false} />
      <instancedMesh ref={soffits} args={[soffitGeo, stone, K + 1]} frustumCulled={false} />
      {photoSlots.map((slot, i) => (
        <group
          key={i}
          ref={(el) => {
            if (el) photos.current[i] = el;
          }}
        >
          <mesh position-z={-0.02} material={frame}>
            <planeGeometry args={[PHOTO_W * 1.05, PHOTO_H * 1.04]} />
          </mesh>
          <TunnelPrint index={i} />
        </group>
      ))}
    </group>
  );
}

const printGeo = new PlaneGeometry(PHOTO_W, PHOTO_H);

function TunnelPrint({ index }: { index: number }) {
  const mat = useMemo(() => {
    const photo = TUNNEL_PHOTOS[index];
    const map = printTexture(`tunnel-${index}`, index, photo.src, "M E M O R Y");
    return new MeshBasicMaterial({ map, toneMapped: false });
  }, [index]);
  return <mesh geometry={printGeo} material={mat} />;
}

/**
 * The light at the end of the tunnel: a blinding disc over the top storey
 * and soft shafts of light falling down the walls, drifting slowly. Neither
 * takes fog, so they shine through the dark from far below.
 */
function LightAtTheEnd() {
  const { disc, shafts } = useMemo(() => {
    // Warm white, the colour of the evening sky above: bloom makes it blaze
    // (values over 1 upset the grain pass). It fades as the real sky opens.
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
          // Thin shafts of different widths, slowly turning.
          float s1 = pow(0.5 + 0.5 * sin(a * 7.0 + uTime * 0.15), 18.0);
          float s2 = pow(0.5 + 0.5 * sin(a * 13.0 - uTime * 0.1 + 1.3), 30.0);
          float s3 = pow(0.5 + 0.5 * sin(a * 3.0 + uTime * 0.05 + 4.0), 8.0);
          float rays = s1 * 0.6 + s2 * 0.5 + s3 * 0.35;
          // Strong near the top (vUv.y = 1), fading as they fall.
          float fall = pow(vUv.y, 2.6);
          // Soft at grazing angles so the shafts read as volume, not a surface.
          float soft = 1.0 - pow(abs(dot(normalize(vN), vView)), 0.6);
          float i = rays * fall * (0.35 + soft) * uAmount;
          gl_FragColor = vec4(vec3(1.0, 0.92, 0.78) * i, i);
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
    const td = tunnelDark(useStory.getState().s);
    shafts.uniforms.uAmount.value = td;
    disc.opacity = td;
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

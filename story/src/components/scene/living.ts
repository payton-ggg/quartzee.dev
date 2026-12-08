import { useGLTF } from "@react-three/drei";
import { useMemo } from "react";
import {
  AdditiveBlending,
  Box3,
  BufferAttribute,
  BufferGeometry,
  DoubleSide,
  Group,
  Mesh,
  type Object3D,
  ShaderMaterial,
  IcosahedronGeometry,
  LatheGeometry,
  Matrix4,
  Quaternion,
  SphereGeometry,
  Vector2,
  Vector3,
} from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { statueMarble } from "./marble";
import { shardGeometry, withShards } from "./shards";

// The flying Plato as a statue that comes alive: the scan is cut into rigid stone parts that
// turn at their joints. Regions and pivots are in the scan's own space (metres, feet at y = 0,
// facing +z); his right arm hangs in a sling of the toga, its hand on his chest.
const NECK = new Vector3(-0.13, 1.97, -0.03);
const SHOULDER = new Vector3(-0.4, 1.84, -0.03);
const ELBOW = new Vector3(-0.42, 1.47, 0.02);
const HAND = new Vector3(-0.13, 1.72, 0.2);
const FORE_A = new Vector3(-0.42, 1.47, 0.04);

type Part = "body" | "head" | "upper" | "fore";

function partOf(c: Vector3): Part {
  if (c.y > 1.985 && c.x > -0.36 && c.x < 0.03 && c.z > -0.3) return "head";
  if (c.x < -0.355 && c.y > 1.4 && c.y < 1.92) return "upper";
  const d = HAND.clone().sub(FORE_A);
  const t = Math.min(
    1,
    Math.max(0, c.clone().sub(FORE_A).dot(d) / d.lengthSq()),
  );
  const near =
    c.distanceTo(FORE_A.clone().addScaledVector(d, t)) < 0.085 && c.z > 0;
  const hand =
    c.x > -0.21 && c.x < -0.06 && c.y > 1.64 && c.y < 1.79 && c.z > 0.12;
  return near || hand ? "fore" : "body";
}

// the scan is quantised to int16: unpack it before moving it, or the transform clips it
function floats(src: BufferGeometry) {
  const g = new BufferGeometry();
  for (const name of ["position", "normal"]) {
    const a = src.getAttribute(name);
    if (!a) continue;
    const out = new Float32Array(a.count * 3);
    for (let i = 0; i < a.count; i++)
      for (let k = 0; k < 3; k++) out[i * 3 + k] = a.getComponent(i, k);
    g.setAttribute(name, new BufferAttribute(out, 3));
  }
  if (src.index) g.setIndex(src.index.clone());
  return g;
}

function subset(src: BufferGeometry, tris: number[]) {
  const g = new BufferGeometry();
  for (const [name, attr] of Object.entries(src.attributes)) {
    const a = attr as BufferAttribute;
    const k = a.itemSize;
    const out = new Float32Array(tris.length * 3 * k);
    tris.forEach((t, j) => {
      for (let v = 0; v < 3; v++) {
        for (let c = 0; c < k; c++)
          out[(j * 3 + v) * k + c] = a.getComponent(t * 3 + v, c);
      }
    });
    g.setAttribute(name, new BufferAttribute(out, k));
  }
  g.computeBoundingBox();
  g.computeBoundingSphere();
  return g;
}

// the glowing crack along a cut: the triangles that touch the other side, a hair proud of the stone
const seamMaterial = (glow: { value: number }) =>
  new ShaderMaterial({
    uniforms: { uGlow: glow, uTime: SEAM_TIME },
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    side: DoubleSide,
    toneMapped: false,
    vertexShader: /* glsl */ `
      attribute float aEdge;
      varying float vEdge;
      varying vec3 vP;
      void main() {
        vEdge = aEdge;
        vP = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position + normal * 0.004, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uGlow;
      uniform float uTime;
      varying float vEdge;
      varying vec3 vP;
      void main() {
        float flick = 0.75 + 0.25 * sin(uTime * 5.0 + vP.y * 40.0 + vP.x * 23.0);
        float a = pow(vEdge, 3.0) * uGlow * flick;
        gl_FragColor = vec4(vec3(1.0, 0.45, 0.12) * a * 2.2, a);
      }
    `,
  });

export const SEAM_TIME = { value: 0 };

export const NECK_AT = NECK;
export const SHOULDER_AT = SHOULDER;

export interface LivingPlato {
  holder: Group;
  meshes: Mesh[];
  uniforms: ReturnType<typeof withShards>;
  head: Group;
  shoulder: Group;
  elbow: Group;
  glow: { head: { value: number }; arm: { value: number } };
  /** Rest directions in the body's space: shoulder to elbow, elbow to hand. */
  upperDir: Vector3;
  foreDir: Vector3;
  cores: Mesh[];
  /** The scan's own arm: shown while he assembles, hidden once the carved arm is in. */
  scanArm: Object3D[];
}

// The scan is a skin taken from the front: open at the back, hollow inside. A solid of stone is
// lofted through it, section by section a little inside the skin, so a side or back view shows
// stone rather than the inside of the shell.
function loft(points: Vector3[], y0: number, y1: number, shrink = 0.88) {
  const STEP = 0.04;
  const SEG = 28;
  const rows: { y: number; cx: number; cz: number; r: number[] }[] = [];
  for (let y = y0; y <= y1 + 1e-6; y += STEP) {
    const near = points.filter((p) => Math.abs(p.y - y) <= STEP);
    if (near.length < 12) continue;
    const xs = near.map((p) => p.x).sort((a, b) => a - b);
    const zs = near.map((p) => p.z).sort((a, b) => a - b);
    const q = (a: number[], t: number) => a[Math.floor(t * (a.length - 1))];
    const cx = q(xs, 0.5);
    const cz = (q(zs, 0.05) + q(zs, 0.95)) / 2;
    // in each direction, a little inside the nearest skin: the shape follows the body, not its folds
    const bins: number[][] = Array.from({ length: SEG }, () => []);
    for (const p of near) {
      const a = Math.atan2(p.z - cz, p.x - cx);
      const k = Math.floor(((a / (Math.PI * 2) + 1) % 1) * SEG) % SEG;
      bins[k].push(Math.hypot(p.x - cx, p.z - cz));
    }
    const r = bins.map((b) =>
      b.length >= 3
        ? q(
            b.sort((x, y) => x - y),
            0.15,
          )
        : NaN,
    );
    // the back of the scan is open: mirror the front across the body's side-to-side line
    for (let k = 0; k < SEG; k++)
      if (Number.isNaN(r[k])) r[k] = r[(SEG - 1 - k + SEG) % SEG];
    const known = r.filter((v) => !Number.isNaN(v));
    const fall = known.length ? Math.min(...known) : 0.05;
    rows.push({
      y,
      cx,
      cz,
      r: r.map((v) => (Number.isNaN(v) ? fall : v) * shrink),
    });
  }
  // round off each section, so single folds do not make it spiky
  for (const row of rows) {
    const r = row.r;
    row.r = r.map((_, k) =>
      Math.min(
        r[k],
        (r[(k + SEG - 1) % SEG] + 2 * r[k] + r[(k + 1) % SEG]) / 4,
      ),
    );
  }
  // even out the sections up the body, never past the skin
  const sm = rows.map((r, i) => {
    const a = rows[Math.max(0, i - 1)],
      b = rows[Math.min(rows.length - 1, i + 1)];
    return {
      ...r,
      r: r.r.map((v, k) => Math.min(v, (a.r[k] + 2 * v + b.r[k]) / 4)),
      cx: (a.cx + 2 * r.cx + b.cx) / 4,
      cz: (a.cz + 2 * r.cz + b.cz) / 4,
    };
  });
  const pos: number[] = [];
  const ring = (r: (typeof sm)[number], k: number) => {
    const a = ((k + 0.5) / SEG) * Math.PI * 2;
    const d = r.r[k % SEG];
    return [r.cx + Math.cos(a) * d, r.y, r.cz + Math.sin(a) * d];
  };
  for (let i = 0; i < sm.length - 1; i++) {
    for (let k = 0; k < SEG; k++) {
      const a = ring(sm[i], k),
        b = ring(sm[i], k + 1),
        c = ring(sm[i + 1], k + 1),
        d = ring(sm[i + 1], k);
      pos.push(...a, ...c, ...b, ...a, ...d, ...c);
    }
  }
  for (const [r, up] of [
    [sm[0], false],
    [sm[sm.length - 1], true],
  ] as const) {
    for (let k = 0; k < SEG; k++) {
      const a = ring(r, k),
        b = ring(r, k + 1);
      pos.push(r.cx, r.y, r.cz, ...(up ? b : a), ...(up ? a : b));
    }
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array(pos), 3));
  g.computeVertexNormals();
  return g;
}

// a rounded limb from a to b, its girth given at points along it (0..1)
function limb(a: Vector3, b: Vector3, girth: [number, number][]) {
  const len = a.distanceTo(b);
  const r0 = girth[0][1];
  const r1 = girth[girth.length - 1][1];
  const prof: Vector2[] = [];
  for (let i = 0; i <= 6; i++) {
    const t = (i / 6) * (Math.PI / 2);
    prof.push(new Vector2(Math.sin(t) * r0, -Math.cos(t) * r0));
  }
  for (let i = 1; i < girth.length - 1; i++)
    prof.push(new Vector2(girth[i][1], girth[i][0] * len));
  for (let i = 0; i <= 6; i++) {
    const t = (i / 6) * (Math.PI / 2);
    prof.push(new Vector2(Math.cos(t) * r1, len + Math.sin(t) * r1));
  }
  prof[prof.length - 1].x = 0.0001;
  prof[0].x = 0.0001;
  const g = new LatheGeometry(prof, 14);
  return orient(g, a, b.clone().sub(a).normalize());
}

function orient(g: BufferGeometry, at: Vector3, dir: Vector3, roll = 0) {
  const q = new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), dir);
  q.multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), roll));
  return g.applyMatrix4(new Matrix4().compose(at, q, new Vector3(1, 1, 1)));
}

// a hand with the forefinger out, in its own frame: y along the forearm, z the back of the hand
function hand() {
  const parts: BufferGeometry[] = [];
  const blob = (
    x: number,
    y: number,
    z: number,
    sx: number,
    sy: number,
    sz: number,
  ) => new SphereGeometry(1, 12, 8).scale(sx, sy, sz).translate(x, y, z);
  parts.push(blob(0, 0.05, 0, 0.042, 0.06, 0.022)); // palm
  parts.push(blob(0.006, 0.105, -0.012, 0.036, 0.026, 0.024)); // curled fingers
  parts.push(
    limb(new Vector3(-0.024, 0.09, 0.002), new Vector3(-0.026, 0.175, 0.004), [
      [0, 0.012],
      [0.5, 0.011],
      [1, 0.0085],
    ]),
  ); // forefinger
  parts.push(
    limb(new Vector3(-0.036, 0.03, -0.006), new Vector3(-0.034, 0.09, -0.028), [
      [0, 0.014],
      [1, 0.0105],
    ]),
  ); // thumb
  return mergeGeometries(parts.map((p) => (p.index ? p.toNonIndexed() : p)));
}

function pivot(parent: Object3D, at: Vector3, from: Vector3) {
  const g = new Group();
  g.position.copy(at).sub(from);
  parent.add(g);
  return g;
}

export function useLivingPlato(height: number, spread: number): LivingPlato {
  const { scene } = useGLTF("/models/plato_full.glb");
  return useMemo(() => {
    const material = statueMarble(3, 0.35, true);
    const uniforms = withShards(material, "plato_living");
    const root = scene.clone(true);
    root.updateMatrixWorld(true);
    let src: BufferGeometry | null = null;
    root.traverse((o) => {
      const m = o as Mesh;
      if (m.isMesh && !src)
        src = floats(m.geometry).applyMatrix4(m.matrixWorld);
    });
    const full = shardGeometry(src!, 1);
    const box = new Box3().setFromBufferAttribute(
      full.getAttribute("position") as BufferAttribute,
    );
    const pos = full.getAttribute("position");
    const parts: Record<Part, number[]> = {
      body: [],
      head: [],
      upper: [],
      fore: [],
    };
    const triPart: Part[] = [];
    const c = new Vector3();
    const v = new Vector3();
    for (let t = 0; t < pos.count / 3; t++) {
      c.set(0, 0, 0);
      for (let k = 0; k < 3; k++) c.add(v.fromBufferAttribute(pos, t * 3 + k));
      const p = partOf(c.divideScalar(3));
      parts[p].push(t);
      triPart.push(p);
    }

    // vertices shared by two parts lie on a cut
    const key = (i: number) =>
      `${pos.getX(i).toFixed(4)},${pos.getY(i).toFixed(4)},${pos.getZ(i).toFixed(4)}`;
    const owners = new Map<string, Set<Part>>();
    for (let i = 0; i < pos.count; i++) {
      const k = key(i);
      if (!owners.has(k)) owners.set(k, new Set());
      owners.get(k)!.add(triPart[Math.floor(i / 3)]);
    }
    const onCut = (i: number) => owners.get(key(i))!.size > 1;

    const holder = new Group();
    const body = new Group();
    body.position.set(
      -(box.min.x + box.max.x) / 2,
      -box.min.y,
      -(box.min.z + box.max.z) / 2,
    );
    holder.add(body);
    holder.scale.setScalar(height / (box.max.y - box.min.y));

    const head = pivot(body, NECK, new Vector3());
    const shoulder = pivot(body, SHOULDER, new Vector3());
    const elbow = pivot(shoulder, ELBOW, SHOULDER);
    const glow = { head: { value: 0 }, arm: { value: 0 } };
    const meshes: Mesh[] = [];
    const scanArm: Object3D[] = [];
    const place: Record<Part, [Object3D, Vector3]> = {
      body: [body, new Vector3()],
      head: [head, NECK],
      upper: [shoulder, SHOULDER],
      fore: [elbow, ELBOW],
    };
    (Object.keys(parts) as Part[]).forEach((p) => {
      const g = subset(full, parts[p]);
      const m = new Mesh(g, material);
      m.position.copy(place[p][1]).negate();
      m.castShadow = true;
      m.receiveShadow = true;
      m.frustumCulled = false;
      place[p][0].add(m);
      meshes.push(m);
      if (p === "upper" || p === "fore") scanArm.push(m);

      // seam: this part's triangles that touch a cut, glowing towards the cut
      const seamTris = parts[p].filter((t) =>
        [0, 1, 2].some((k) => onCut(t * 3 + k)),
      );
      if (p !== "body" && seamTris.length) {
        const sg = subset(full, seamTris);
        const edge = new Float32Array(seamTris.length * 3);
        seamTris.forEach((t, j) => {
          for (let k = 0; k < 3; k++)
            edge[j * 3 + k] = onCut(t * 3 + k) ? 1 : 0;
        });
        sg.setAttribute("aEdge", new BufferAttribute(edge, 1));
        const s = new Mesh(
          sg,
          seamMaterial(p === "head" ? glow.head : glow.arm),
        );
        s.position.copy(m.position);
        s.renderOrder = 3;
        s.frustumCulled = false;
        place[p][0].add(s);
        if (p === "upper" || p === "fore") scanArm.push(s);
      }
    });
    uniforms.uOrigin.value.copy(box.getCenter(new Vector3()));
    uniforms.uSpread.value = spread / holder.scale.x;

    const pts = (p: Part, keep: (v: Vector3) => boolean = () => true) => {
      const out: Vector3[] = [];
      for (const t of parts[p])
        for (let k = 0; k < 3; k++) {
          const q = new Vector3().fromBufferAttribute(pos, t * 3 + k);
          if (keep(q)) out.push(q);
        }
      return out;
    };
    const fill = statueMarble(3, 0.35, true);
    // the trunk only: the hanging cloth at his left and the arm at his right would bloat it
    const trunk = new Mesh(
      loft(
        pts("body", (q) => q.x > -0.34 && q.x < 0.3),
        0.12,
        1.94,
      ),
      fill,
    );
    body.add(trunk);
    const skull = new Mesh(loft(pts("head"), 2.0, 2.33, 0.85), fill);
    skull.position.copy(NECK).negate();
    head.add(skull);

    // the scan's arm is a thin shell of cloth, empty once it lifts: once he is whole, a carved arm takes its place
    // faceted like the scan, so the carved arm reads as the same stone
    const carved = statueMarble(3, 0.35, true);
    carved.flatShading = true;
    const WRIST = ELBOW.clone().addScaledVector(
      HAND.clone().sub(ELBOW).normalize(),
      0.36,
    );
    const upperArm = new Mesh(
      mergeGeometries([
        limb(SHOULDER, ELBOW, [
          [0, 0.08],
          [0.35, 0.076],
          [0.7, 0.065],
          [1, 0.056],
        ]).toNonIndexed(),
        new SphereGeometry(0.082, 14, 10)
          .scale(1, 0.9, 1)
          .translate(SHOULDER.x + 0.03, SHOULDER.y - 0.02, SHOULDER.z)
          .toNonIndexed(),
      ]),
      carved,
    );
    upperArm.position.copy(SHOULDER).negate();
    upperArm.castShadow = true;
    shoulder.add(upperArm);
    const foreArm = new Mesh(
      mergeGeometries([
        limb(ELBOW, WRIST, [
          [0, 0.056],
          [0.25, 0.058],
          [0.6, 0.047],
          [1, 0.034],
        ]).toNonIndexed(),
        orient(hand(), WRIST, HAND.clone().sub(ELBOW).normalize(), 0.0),
      ]),
      carved,
    );
    foreArm.position.copy(ELBOW).negate();
    foreArm.castShadow = true;
    elbow.add(foreArm);

    // stone behind the arm and under the head, so a joint that has turned never shows a gap
    const core = new Mesh(new IcosahedronGeometry(1, 3), fill);
    core.position.set(-0.28, 1.64, -0.03);
    core.scale.set(0.15, 0.27, 0.14);
    body.add(core);
    const neckCore = new Mesh(new IcosahedronGeometry(1, 3), fill);
    neckCore.position.set(-0.14, 1.98, -0.07);
    neckCore.scale.set(0.09, 0.08, 0.075);
    body.add(neckCore);

    return {
      holder,
      meshes,
      uniforms,
      head,
      shoulder,
      elbow,
      glow,
      upperDir: ELBOW.clone().sub(SHOULDER).normalize(),
      foreDir: HAND.clone().sub(ELBOW).normalize(),
      cores: [core, neckCore, trunk, skull, upperArm, foreArm],
      scanArm,
    };
  }, [scene, height, spread]);
}

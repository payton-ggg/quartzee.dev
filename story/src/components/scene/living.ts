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
  MeshStandardMaterial,
  type Object3D,
  ShaderMaterial,
  IcosahedronGeometry,
  Vector3,
} from "three";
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
  const t = Math.min(1, Math.max(0, c.clone().sub(FORE_A).dot(d) / d.lengthSq()));
  const near = c.distanceTo(FORE_A.clone().addScaledVector(d, t)) < 0.085 && c.z > 0;
  const hand = c.x > -0.21 && c.x < -0.06 && c.y > 1.64 && c.y < 1.79 && c.z > 0.12;
  return near || hand ? "fore" : "body";
}

// the scan is quantised to int16: unpack it before moving it, or the transform clips it
function floats(src: BufferGeometry) {
  const g = new BufferGeometry();
  for (const name of ["position", "normal"]) {
    const a = src.getAttribute(name);
    if (!a) continue;
    const out = new Float32Array(a.count * 3);
    for (let i = 0; i < a.count; i++) for (let k = 0; k < 3; k++) out[i * 3 + k] = a.getComponent(i, k);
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
        for (let c = 0; c < k; c++) out[(j * 3 + v) * k + c] = a.getComponent(t * 3 + v, c);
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

// what shows where the arm has left the body: rough, darker stone from inside the block
const coreMaterial = new MeshStandardMaterial({ color: "#8a7462", roughness: 0.95, flatShading: true });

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
      if (m.isMesh && !src) src = floats(m.geometry).applyMatrix4(m.matrixWorld);
    });
    const full = shardGeometry(src!, 1);
    const box = new Box3().setFromBufferAttribute(full.getAttribute("position") as BufferAttribute);
    const pos = full.getAttribute("position");
    const parts: Record<Part, number[]> = { body: [], head: [], upper: [], fore: [] };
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
    const key = (i: number) => `${pos.getX(i).toFixed(4)},${pos.getY(i).toFixed(4)},${pos.getZ(i).toFixed(4)}`;
    const owners = new Map<string, Set<Part>>();
    for (let i = 0; i < pos.count; i++) {
      const k = key(i);
      if (!owners.has(k)) owners.set(k, new Set());
      owners.get(k)!.add(triPart[Math.floor(i / 3)]);
    }
    const onCut = (i: number) => owners.get(key(i))!.size > 1;

    const holder = new Group();
    const body = new Group();
    body.position.set(-(box.min.x + box.max.x) / 2, -box.min.y, -(box.min.z + box.max.z) / 2);
    holder.add(body);
    holder.scale.setScalar(height / (box.max.y - box.min.y));

    const head = pivot(body, NECK, new Vector3());
    const shoulder = pivot(body, SHOULDER, new Vector3());
    const elbow = pivot(shoulder, ELBOW, SHOULDER);
    const glow = { head: { value: 0 }, arm: { value: 0 } };
    const meshes: Mesh[] = [];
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

      // seam: this part's triangles that touch a cut, glowing towards the cut
      const seamTris = parts[p].filter((t) => [0, 1, 2].some((k) => onCut(t * 3 + k)));
      if (p !== "body" && seamTris.length) {
        const sg = subset(full, seamTris);
        const edge = new Float32Array(seamTris.length * 3);
        seamTris.forEach((t, j) => {
          for (let k = 0; k < 3; k++) edge[j * 3 + k] = onCut(t * 3 + k) ? 1 : 0;
        });
        sg.setAttribute("aEdge", new BufferAttribute(edge, 1));
        const s = new Mesh(sg, seamMaterial(p === "head" ? glow.head : glow.arm));
        s.position.copy(m.position);
        s.renderOrder = 3;
        s.frustumCulled = false;
        place[p][0].add(s);
      }
    });
    uniforms.uOrigin.value.copy(box.getCenter(new Vector3()));
    uniforms.uSpread.value = spread / holder.scale.x;

    // the hot core behind the arm, seen only where the arm has pulled away
    const core = new Mesh(new IcosahedronGeometry(1, 2), coreMaterial);
    core.position.set(-0.27, 1.63, -0.02);
    core.scale.set(0.14, 0.27, 0.13);
    body.add(core);
    const neckCore = new Mesh(new IcosahedronGeometry(1, 1), coreMaterial);
    neckCore.position.set(-0.14, 1.96, -0.03);
    neckCore.scale.set(0.11, 0.05, 0.1);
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
      cores: [core, neckCore],
    };
  }, [scene, height, spread]);
}

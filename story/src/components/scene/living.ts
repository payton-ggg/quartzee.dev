import { useGLTF } from "@react-three/drei";
import { useMemo } from "react";
import {
  Bone,
  Box3,
  BufferAttribute,
  BufferGeometry,
  Group,
  type Mesh,
  type Object3D,
  Skeleton,
  SkinnedMesh,
  Vector3,
} from "three";
import { statueMarble } from "./marble";
import { shardGeometry, withShards } from "./shards";

// The living Plato: Raphael's Plato from the School of Athens as a whole statue, with the portrait
// head of Plato (Fitzwilliam Museum) on it, skinned to a small skeleton so his right arm bends
// like a limb. Joints are in the model's own space (y up, facing +z, feet at y = -1); his right
// arm rests bent, the forearm up in front of him and the forefinger raised.
const ROOT = new Vector3(0, 0, 0);
const NECK = new Vector3(0, 0.7, -0.02);
const SHOULDER = new Vector3(-0.27, 0.6, 0.04);
const ELBOW = new Vector3(-0.31, 0.28, 0.15);
const WRIST = new Vector3(-0.33, 0.8, 0.23);

const B = { root: 0, head: 1, upper: 2, fore: 3, hand: 4 } as const;
export const ELBOW_AT = ELBOW;

export const SEAM_TIME = { value: 0 };
export const NECK_AT = NECK;
export const SHOULDER_AT = SHOULDER;

export interface LivingPlato {
  holder: Group;
  meshes: Mesh[];
  uniforms: ReturnType<typeof withShards>;
  head: Object3D;
  shoulder: Object3D;
  elbow: Object3D;
  glow: { head: { value: number }; arm: { value: number } };
  upperDir: Vector3;
  foreDir: Vector3;
  cores: Mesh[];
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

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

// which bones move a point of the stone: the head, the forearm and hand (which stand free in
// front of him), else the body. The upper arm stays in its sleeve, grown into his side.
function weigh(p: Vector3, isHead: boolean): [number[], number[]] {
  if (isHead)
    return [
      [B.head, 0, 0, 0],
      [1, 0, 0, 0],
    ];
  const arm =
    smooth(-0.255, -0.29, p.x) *
    smooth(0.09, 0.15, p.z) *
    smooth(ELBOW.y - 0.03, ELBOW.y + 0.04, p.y);
  const hand = arm * smooth(WRIST.y - 0.05, WRIST.y + 0.03, p.y);
  // the collar round the neck turns a little with the head
  const collar =
    smooth(NECK.y - 0.05, NECK.y + 0.04, p.y) *
    (1 - smooth(0.1, 0.17, Math.hypot(p.x - NECK.x, p.z - NECK.z))) *
    0.6;
  const rest = 1 - arm;
  return [
    [B.root, B.head, B.fore, B.hand],
    [rest * (1 - collar), rest * collar, arm - hand, hand],
  ];
}

function skin(g: BufferGeometry, isHead: boolean) {
  const pos = g.getAttribute("position");
  const idx = new Uint16Array(pos.count * 4);
  const wt = new Float32Array(pos.count * 4);
  const p = new Vector3();
  for (let i = 0; i < pos.count; i++) {
    p.fromBufferAttribute(pos, i);
    const [b, w] = weigh(p, isHead);
    for (let j = 0; j < 4; j++) {
      idx[i * 4 + j] = b[j];
      wt[i * 4 + j] = w[j];
    }
  }
  g.setAttribute("skinIndex", new BufferAttribute(idx, 4));
  g.setAttribute("skinWeight", new BufferAttribute(wt, 4));
}

function bone(parent: Object3D | null, at: Vector3, from: Vector3) {
  const b = new Bone();
  b.position.copy(at).sub(from);
  parent?.add(b);
  return b;
}

export function useLivingPlato(height: number, spread: number): LivingPlato {
  const { scene } = useGLTF("/models/plato_living.glb");
  return useMemo(() => {
    const material = statueMarble(3, 0.35, true);
    const uniforms = withShards(material, "plato_living");
    const root = scene.clone(true);
    root.updateMatrixWorld(true);
    const parts: { g: BufferGeometry; head: boolean }[] = [];
    root.traverse((o) => {
      const m = o as Mesh;
      if (!m.isMesh) return;
      const g = floats(m.geometry).applyMatrix4(m.matrixWorld);
      parts.push({
        g,
        head:
          m.name.toLowerCase().includes("head") || o.parent?.name === "Head",
      });
    });

    const box = new Box3();
    for (const { g } of parts)
      box.union(
        new Box3().setFromBufferAttribute(
          g.getAttribute("position") as BufferAttribute,
        ),
      );

    const holder = new Group();
    const body = new Group();
    body.position.set(
      -(box.min.x + box.max.x) / 2,
      -box.min.y,
      -(box.min.z + box.max.z) / 2,
    );
    holder.add(body);
    holder.scale.setScalar(height / (box.max.y - box.min.y));

    // the skeleton, every joint at rest unturned, so a turn is in the statue's own axes
    const rootBone = bone(null, ROOT, new Vector3());
    const head = bone(rootBone, NECK, ROOT);
    const shoulder = bone(rootBone, SHOULDER, ROOT);
    const elbow = bone(shoulder, ELBOW, SHOULDER);
    const hand = bone(elbow, WRIST, ELBOW);
    const skeleton = new Skeleton([rootBone, head, shoulder, elbow, hand]);
    body.add(rootBone);
    body.updateMatrixWorld(true);

    const meshes: Mesh[] = [];
    parts.forEach(({ g, head: isHead }, i) => {
      const sg = shardGeometry(g, i + 1);
      skin(sg, isHead);
      const m = new SkinnedMesh(sg, material);
      m.castShadow = true;
      m.receiveShadow = true;
      m.frustumCulled = false;
      body.add(m);
      meshes.push(m);
    });
    holder.updateMatrixWorld(true);
    // the rest pose is where the bones stand now, not where they were made
    skeleton.calculateInverses();
    for (const m of meshes) (m as SkinnedMesh).bind(skeleton, m.matrixWorld);

    uniforms.uOrigin.value.copy(box.getCenter(new Vector3()));
    uniforms.uSpread.value = spread / holder.scale.x;

    return {
      holder,
      meshes,
      uniforms,
      head,
      shoulder,
      elbow,
      glow: { head: { value: 0 }, arm: { value: 0 } },
      upperDir: ELBOW.clone().sub(SHOULDER).normalize(),
      foreDir: WRIST.clone().sub(ELBOW).normalize(),
      cores: [],
    };
  }, [scene, height, spread]);
}

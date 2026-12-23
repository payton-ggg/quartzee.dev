import { useGLTF, useTexture } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import { type Group, MeshStandardMaterial, RepeatWrapping, SRGBColorSpace, type ShaderMaterial, type Texture } from "three";
import { BASE, CANDLES, DOORS, ENFILADE, EXIT, HALL_FIRES, WELL } from "@/lib/enfilade";
import { doorsOpen, inEnfilade } from "@/lib/path";
import { HIGH_DETAIL, tex } from "@/lib/quality";
import { useStory } from "@/lib/store";
import {
  type Bake,
  Flame,
  STONES,
  bakedGeometry,
  bakedMaterial,
  brazierAt,
  bronze,
  gold,
  embersMaterial,
  Sparks,
  prepare,
} from "./baked";

const url = (name: string, ext: string) => `/halls/${name}.${ext}`;
const stoneUrl = (name: string) => `/hall/tex_${name}.webp`;
const PROP_TEXTURES = HIGH_DETAIL ? [stoneUrl("wood"), stoneUrl("leather")] : [];
const TEXTURES = [url(tex("floor"), "webp"), ...STONES.map((n) => stoneUrl(tex(n))), ...PROP_TEXTURES];

const GROUPS = {
  room_sport: { light: "vertex", stone: "by-face" },
  room_school: { light: "vertex", stone: "by-face" },
  room_code: { light: "vertex", stone: "by-face" },
  room_business: { light: "vertex", stone: "by-face" },
  floor: { light: "map", stone: "baked" },
  columns: { light: "vertex", stone: 4 },
  props: { light: "vertex", stone: "props" },
  statues: { light: "vertex", stone: "baked", shade: true },
} satisfies Record<string, Bake>;
type Name = keyof typeof GROUPS;
const NAMES = Object.keys(GROUPS) as Name[];
const SCALE = { range: ENFILADE.range, vrange: ENFILADE.vrange, fires: HALL_FIRES };

function Baked({ name, material }: { name: Name; material: ShaderMaterial }) {
  const { scene } = useGLTF(url(name, "glb"));
  const geometry = useMemo(() => {
    const g = bakedGeometry(scene);
    if ((GROUPS[name] as Bake).shade || !g.getAttribute("normal")) g.computeVertexNormals();
    return g;
  }, [scene, name]);
  return <mesh geometry={geometry} material={material} matrixAutoUpdate={false} />;
}

function Plain({ name, material }: { name: string; material: MeshStandardMaterial }) {
  const { scene } = useGLTF(url(name, "glb"));
  const geometry = useMemo(() => bakedGeometry(scene), [scene]);
  return <mesh geometry={geometry} material={material} matrixAutoUpdate={false} />;
}

function Doors() {
  const hinges = useRef<(Group | null)[]>([]);
  useFrame(() => {
    const open = doorsOpen(useStory.getState().s);
    hinges.current.forEach((h, i) => {
      if (h) h.rotation.y = -Math.sign(DOORS.leaves[i].x) * open * 1.9;
    });
  });
  const leafW = DOORS.w / 2;
  return (
    <>
      {DOORS.leaves.map((p, i) => {
        const side = p.x < 0 ? -1 : 1;
        return (
          <group
            key={i}
            ref={(g) => {
              hinges.current[i] = g;
            }}
            position={[side * DOORS.w / 2, p.y - BASE, p.z]}
          >
            <mesh position={[-side * leafW / 2, 0, 0]} material={bronze}>
              <boxGeometry args={[leafW, DOORS.h, 0.15]} />
            </mesh>
          </group>
        );
      })}
    </>
  );
}

export function Enfilade() {
  const group = useRef<Group>(null);
  const [floorTex, ...rest] = useTexture(TEXTURES);
  const materials = useMemo(() => {
    const stoneTex = rest.slice(0, STONES.length);
    const propTex = rest.slice(STONES.length);
    const tile = (t: Texture) => {
      t.wrapS = t.wrapT = RepeatWrapping;
      t.colorSpace = SRGBColorSpace;
      t.anisotropy = 8;
      t.needsUpdate = true;
      return t;
    };
    const stones = stoneTex.map(tile);
    const props = propTex.length ? { wood: tile(propTex[0]), leather: tile(propTex[1]) } : null;
    const floor = prepare(floorTex);
    return Object.fromEntries(
      NAMES.map((n) => [n, bakedMaterial(GROUPS[n], n === "floor" ? floor : null, stones, SCALE, props)]),
    ) as Record<Name, ShaderMaterial>;
  }, [floorTex, rest]);

  useFrame(() => {
    const g = group.current;
    if (g) g.visible = inEnfilade(useStory.getState().s) > 0;
  });

  return (
    <group ref={group} position-y={BASE} visible={false}>
      {NAMES.map((n) => (
        <Baked key={n} name={n} material={materials[n]} />
      ))}
      <Plain name="braziers" material={bronze} />
      <Plain name="metal" material={gold} />
      <Doors />
      <mesh position-y={-0.05} rotation-x={Math.PI / 2}>
        <ringGeometry args={[WELL.radius, 40, 64]} />
        <meshBasicMaterial color="#020202" />
      </mesh>
      <mesh position={[0, 6, EXIT.z - 6]}>
        <planeGeometry args={[40, 24]} />
        <meshBasicMaterial color={[2.2, 1.9, 1.5]} toneMapped={false} fog={false} />
      </mesh>
      {HALL_FIRES.map((p, i) => (
        <mesh key={i} position={brazierAt(p).coals} rotation-x={-Math.PI / 2} material={embersMaterial}>
          <circleGeometry args={[0.36 * brazierAt(p).s, 32]} />
        </mesh>
      ))}
      {HALL_FIRES.map((p, i) => (
        <Flame
          key={i}
          at={brazierAt(p).root}
          size={0.55 * brazierAt(p).s}
          seed={i * 1.37 + 0.5}
        />
      ))}
      {HALL_FIRES.map((p, i) => (
        <Sparks key={i} at={brazierAt(p).coals} scale={brazierAt(p).s} seed={i + 1} />
      ))}
      {CANDLES.map((p, i) => (
        <Flame key={`c${i}`} at={p.clone().setY(p.y - 0.085)} size={0.075} seed={i * 2.11 + 9} />
      ))}
    </group>
  );
}

[...NAMES, "braziers", "metal"].forEach((n) => useGLTF.preload(url(n, "glb")));
// start the textures loading with the page, not in the middle of a render
useTexture.preload(TEXTURES);

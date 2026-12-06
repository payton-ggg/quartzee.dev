import { useLayoutEffect, useMemo, useRef } from "react";
import {
  CircleGeometry,
  InstancedMesh,
  LatheGeometry,
  Material,
  Matrix4,
  Vector2,
} from "three";
import { ACROPOLIS, PARTHENON, PARTHENON_Y, PLACES, PLAIN, STOA_DEPTH, STOA_Y, STOA_YAW } from "@/lib/city";
import {
  block,
  columnMatrices,
  doricColumn,
  gableRoof,
  merge,
  peristyle,
  steps,
} from "./architecture";
import { buildingStone } from "./marble";

/** A row of instanced columns. */
function Columns({ matrices, material }: { matrices: Matrix4[]; material: Material }) {
  const ref = useRef<InstancedMesh>(null);
  const geo = useMemo(() => doricColumn(), []);
  useLayoutEffect(() => {
    matrices.forEach((m, i) => ref.current!.setMatrixAt(i, m));
    ref.current!.instanceMatrix.needsUpdate = true;
    ref.current!.computeBoundingSphere();
  }, [matrices]);
  return <instancedMesh ref={ref} args={[geo, material, matrices.length]} castShadow receiveShadow />;
}

/* The Parthenon ------------------------------------------------------ */

function Parthenon({ marble }: { marble: Material }) {
  const { l, w, colH } = PARTHENON;
  const turn = ACROPOLIS.turn;
  const y0 = PARTHENON_Y;
  const { body, columns } = useMemo(() => {
    const stepTop = PARTHENON.steps * PARTHENON.rise;
    const top = stepTop + colH;
    const body = merge([
      // Foundation down into the rock, then the three steps.
      block(0, -3, 0, l + 4, 6, w + 4),
      steps(l + 3, w + 3, PARTHENON.steps, PARTHENON.rise, 0.5),
      // The cella inside the colonnade.
      block(0, stepTop + colH / 2, 0, l - 12, colH, w - 10),
      // Entablature: architrave and frieze, then the cornice.
      block(0, top + 1.6, 0, l + 1.2, 3.2, w + 1.2),
      block(0, top + 3.5, 0, l + 2.2, 0.6, w + 2.2),
      // The roof with its pediments.
      gableRoof(l + 2.2, w + 2.2, 4.2).translate(0, top + 3.8, 0),
    ]);
    const columns = columnMatrices(peristyle(8, 17, w - 1.8, l - 1.8).map(([a, b]) => [b, a]), stepTop, colH);
    return { body, columns };
  }, [l, w, colH]);
  return (
    <group position={[ACROPOLIS.x, y0, ACROPOLIS.z]} rotation-y={turn}>
      <mesh geometry={body} material={marble} castShadow receiveShadow />
      <Columns matrices={columns} material={marble} />
    </group>
  );
}

/* The Stoa ----------------------------------------------------------- */

function Stoa({ marble }: { marble: Material }) {
  const { x, z, length: L } = PLACES.stoa;
  const D = STOA_DEPTH;
  const yaw = STOA_YAW; // long side along z, open towards the Agora (west)
  const y0 = STOA_Y;
  const { body, columns } = useMemo(() => {
    const h1 = 6.4;
    const h2 = 5.2;
    const body = merge([
      steps(L + 2, D + 2, 2, 0.4, 0.4),
      // Back wall, end walls and the floor of the upper storey.
      block(0, 0.8 + (h1 + h2 + 1) / 2, D / 2 - 0.5, L, h1 + h2 + 1, 1),
      block(-L / 2 + 0.5, 0.8 + (h1 + h2 + 1) / 2, 0, 1, h1 + h2 + 1, D),
      block(L / 2 - 0.5, 0.8 + (h1 + h2 + 1) / 2, 0, 1, h1 + h2 + 1, D),
      block(0, 0.8 + h1 + 0.5, 0, L, 1, D),
      // Upper entablature and a long low roof.
      block(0, 0.8 + h1 + 1 + h2 + 0.6, 0, L + 0.8, 1.2, D + 0.8),
      gableRoof(L + 1.2, D + 1.6, 3.2).translate(0, 0.8 + h1 + 1 + h2 + 1.2, 0),
    ]);
    const n = 31;
    const front: [number, number][] = [];
    for (let i = 0; i < n; i++) front.push([-L / 2 + 1.5 + ((L - 3) * i) / (n - 1), -D / 2 + 1.2]);
    const inner: [number, number][] = [];
    for (let i = 1; i < n; i += 2) inner.push([-L / 2 + 1.5 + ((L - 3) * i) / (n - 1), 0.5]);
    const columns = [
      ...columnMatrices(front, 0.8, h1),
      ...columnMatrices(inner, 0.8, h1),
      ...columnMatrices(front, 0.8 + h1 + 1, h2),
    ];
    return { body, columns };
  }, [L]);
  return (
    <group position={[x, y0, z]} rotation-y={yaw}>
      <mesh geometry={body} material={marble} castShadow receiveShadow />
      <Columns matrices={columns} material={marble} />
    </group>
  );
}

/* The Agora ---------------------------------------------------------- */

function Agora({ marble, paving }: { marble: Material; paving: Material }) {
  const { x, z, clear } = PLACES.agora;
  const y = PLAIN + 0.62;
  const altar = useMemo(
    () => merge([steps(9, 6, 2, 0.35, 0.4), block(0, 0.7 + 0.6, 0, 6.5, 1.2, 3.6), block(0, 1.95, 0, 7, 0.1, 4)]),
    [],
  );
  return (
    <group position={[x, y, z]}>
      <mesh rotation-x={-Math.PI / 2} material={paving} receiveShadow>
        <circleGeometry args={[clear - 4, 64]} />
      </mesh>
      <mesh geometry={altar} material={marble} castShadow receiveShadow />
    </group>
  );
}

/* The theatre -------------------------------------------------------- */

function Theatre({ marble, paving }: { marble: Material; paving: Material }) {
  const { x, z, radius } = PLACES.theatre;
  const y = PLAIN + 0.62;
  const { cavea, skene, orchestra, doors } = useMemo(() => {
    // Rows of seats rising away from the orchestra, revolved into a fan
    // that faces the temple (the stage side is +z).
    const rows = 26;
    const r0 = 11;
    const tread = (radius - r0) / rows;
    const rise = 0.55;
    const pts: Vector2[] = [new Vector2(r0, -2), new Vector2(r0, 0)];
    for (let i = 0; i < rows; i++) {
      pts.push(new Vector2(r0 + i * tread, (i + 1) * rise));
      pts.push(new Vector2(r0 + (i + 1) * tread, (i + 1) * rise));
    }
    pts.push(new Vector2(radius, -2));
    const arc = Math.PI * 1.18;
    pts.reverse(); // wound so the seats face outwards
    const cavea = new LatheGeometry(pts, 120, Math.PI - arc / 2, arc);
    // The stage building: two storeys behind a raised stage, three doors.
    const skene = merge([
      block(0, 5, 16, 36, 10, 5),
      block(0, 10.4, 16, 37, 0.8, 5.6),
      block(0, 0.6, 12.2, 32, 1.2, 3.4),
    ]);
    const doors = merge([-9, 0, 9].map((dx) => block(dx, 2.6, 13.45, dx === 0 ? 3 : 2.4, 4.4, 0.1)));
    const orchestra = new CircleGeometry(r0 - 0.5, 48);
    return { cavea, skene, orchestra, doors };
  }, [radius]);
  return (
    <group position={[x, y, z]}>
      <mesh geometry={cavea} material={marble} castShadow receiveShadow />
      <mesh geometry={skene} material={marble} castShadow receiveShadow />
      <mesh geometry={doors}>
        <meshStandardMaterial color="#2a241d" roughness={1} />
      </mesh>
      <mesh geometry={orchestra} material={paving} rotation-x={-Math.PI / 2} position-y={0.02} receiveShadow />
    </group>
  );
}

/** The four places of the city: Agora, Stoa, theatre and the Parthenon. */
export function Landmarks() {
  const { marble, paving } = useMemo(() => {
    const marble = buildingStone();
    const paving = buildingStone("#cdc3b3");
    return { marble, paving };
  }, []);
  return (
    <group>
      <Parthenon marble={marble} />
      <Stoa marble={marble} />
      <Agora marble={marble} paving={paving} />
      <Theatre marble={marble} paving={paving} />
    </group>
  );
}

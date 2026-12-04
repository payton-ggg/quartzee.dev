"use client";

import { Html } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import { EdgesGeometry, Group, IcosahedronGeometry } from "three";
import { MAIN_SITE_URL } from "@/content/journey";
import { useStory } from "@/lib/store";
import { haloMaterial } from "./materials";

/** Terra — the centre of the geocentric cosmos, and the way back to the main site. */
export function Earth() {
  const g = useRef<Group>(null);
  const overview = useStory((s) => s.overview);
  const edges = useMemo(() => new EdgesGeometry(new IcosahedronGeometry(3, 2)), []);
  const halo = useMemo(() => haloMaterial("#22e6ff", 2), []);

  useFrame((_, dt) => {
    if (g.current) g.current.rotation.y += dt * 0.15;
  });

  return (
    <group>
      <group ref={g}>
        <mesh>
          <sphereGeometry args={[2.85, 48, 32]} />
          <meshBasicMaterial color="#070220" />
        </mesh>
        <lineSegments geometry={edges}>
          <lineBasicMaterial color="#22e6ff" toneMapped={false} transparent opacity={0.8} />
        </lineSegments>
      </group>
      <mesh material={halo}>
        <sphereGeometry args={[4.2, 48, 32]} />
      </mesh>
      <Html center>
        <a
          className={`map-label is-earth ${overview ? "is-on" : ""}`}
          href={MAIN_SITE_URL}
          tabIndex={overview ? 0 : -1}
        >
          <span className="numeral">⊕</span>
          <span>Terra</span>
          <small>platon.best</small>
        </a>
      </Html>
    </group>
  );
}

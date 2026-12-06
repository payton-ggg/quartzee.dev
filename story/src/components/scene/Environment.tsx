import { Stars } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useRef } from "react";
import type { Group } from "three";
import { darkness, tunnelDark } from "@/lib/path";
import { useStory } from "@/lib/store";

/** Stars: in the dark of the tunnel, and over the city once night has fallen. */
export function NightSky() {
  const group = useRef<Group>(null);
  useFrame(({ camera }) => {
    const s = useStory.getState().s;
    const g = group.current;
    if (!g) return;
    g.visible = darkness(s) > 0.55 || tunnelDark(s) > 0.3;
    g.position.copy(camera.position); // infinitely far away
  });
  return (
    <group ref={group}>
      <Stars radius={1400} depth={600} count={7000} factor={6} saturation={0} fade speed={0.3} />
    </group>
  );
}

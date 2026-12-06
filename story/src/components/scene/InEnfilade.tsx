import { useFrame } from "@react-three/fiber";
import { type ReactNode, useRef } from "react";
import type { Group } from "three";
import { inEnfilade } from "@/lib/path";
import { useStory } from "@/lib/store";

/** Things in the halls: drawn only once the camera comes up into them. */
export function InEnfilade({ children }: { children: ReactNode }) {
  const group = useRef<Group>(null);
  useFrame(() => {
    if (group.current) group.current.visible = inEnfilade(useStory.getState().s) > 0;
  });
  return (
    <group ref={group} visible={false}>
      {children}
    </group>
  );
}

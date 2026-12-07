import { useFrame } from "@react-three/fiber";
import { type ReactNode, useRef } from "react";
import type { Group } from "three";
import { inHall } from "@/lib/path";
import { useStory } from "@/lib/store";

export function Outside({ children }: { children: ReactNode }) {
  const group = useRef<Group>(null);
  useFrame(() => {
    if (group.current) group.current.visible = inHall(useStory.getState().s) < 0.999;
  });
  return <group ref={group}>{children}</group>;
}

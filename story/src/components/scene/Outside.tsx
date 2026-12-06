import { useFrame } from "@react-three/fiber";
import { type ReactNode, useRef } from "react";
import type { Group } from "three";
import { inHall } from "@/lib/path";
import { useStory } from "@/lib/store";

/**
 * Everything outside the rotunda. Inside it the walls hide the world
 * completely, so it is not drawn at all (nor its shadows) until the camera
 * starts to rise through the oculus.
 */
export function Outside({ children }: { children: ReactNode }) {
  const group = useRef<Group>(null);
  useFrame(() => {
    if (group.current) group.current.visible = inHall(useStory.getState().s) < 0.999;
  });
  return <group ref={group}>{children}</group>;
}

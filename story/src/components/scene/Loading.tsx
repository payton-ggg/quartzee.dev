import { useProgress } from "@react-three/drei";
import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useRef } from "react";
import { useStory } from "@/lib/store";

export function LoadProgress() {
  const progress = useProgress((p) => p.progress);
  useEffect(() => {
    useStory.setState({ loadProgress: progress / 100 });
  }, [progress]);
  return null;
}

export function Ready() {
  const { gl, scene, camera } = useThree();
  const frames = useRef(0);
  useEffect(() => {
    gl.compile(scene, camera);
  }, [gl, scene, camera]);
  useFrame(() => {
    if (++frames.current === 4) useStory.setState({ loaded: true, loadProgress: 1 });
  });
  return null;
}

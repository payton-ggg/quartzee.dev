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
  const compiled = useRef(false);
  const frames = useRef(0);
  useEffect(() => {
    let alive = true;
    // the driver links the shaders in the background (KHR_parallel_shader_compile) instead of
    // stalling the page for every program at once
    gl.compileAsync(scene, camera)
      .catch(() => gl.compile(scene, camera))
      .then(() => {
        if (alive) compiled.current = true;
      });
    return () => {
      alive = false;
    };
  }, [gl, scene, camera]);
  useFrame(() => {
    if (compiled.current && ++frames.current === 4)
      useStory.setState({ loaded: true, loadProgress: 1 });
  });
  return null;
}

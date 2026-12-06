import { useProgress } from "@react-three/drei";
import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useRef } from "react";
import { useStory } from "@/lib/store";

/** Reports how much of the models and textures have loaded, for the preloader. */
export function LoadProgress() {
  const progress = useProgress((p) => p.progress);
  useEffect(() => {
    useStory.setState({ loadProgress: progress / 100 });
  }, [progress]);
  return null;
}

/**
 * Mounts with the rest of the suspended scene, so only once every model is in.
 * It compiles the shaders up front, lets a few frames draw, then tells the
 * preloader the scene is ready: the first look at the temple doesn't stutter.
 */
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

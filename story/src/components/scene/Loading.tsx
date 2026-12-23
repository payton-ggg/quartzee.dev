import { useProgress } from "@react-three/drei";
import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useRef } from "react";
import { HalfFloatType, type Object3D, WebGLRenderTarget } from "three";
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
    // With post-processing on, the scene is drawn into an offscreen buffer, and three builds
    // different programs for that (linear output, no tone mapping): warm up into one like it.
    const fx = !new URLSearchParams(location.search).has("nofx");
    const target = fx ? new WebGLRenderTarget(1, 1, { type: HalfFloatType }) : null;
    const into = (fn: () => void) => {
      const was = gl.getRenderTarget();
      gl.setRenderTarget(target);
      everything(scene, fn);
      gl.setRenderTarget(was);
    };
    // Everything that appears later (tunnel, halls, exhibits, flashes) is hidden now, and three
    // compiles only what is visible. The driver links the programs in the background
    // (KHR_parallel_shader_compile) instead of stalling the page for each at once.
    let job!: Promise<unknown>;
    into(() => (job = gl.compileAsync(scene, camera)));
    job
      .catch(() => into(() => gl.compile(scene, camera)))
      .then(() => {
        if (!alive) return;
        // one frame of the whole journey into a single pixel, behind the preloader: geometry
        // and textures go up to the GPU now, not on the frame each first appears
        into(() => gl.render(scene, camera));
        compiled.current = true;
      })
      .finally(() => target?.dispose());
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

/** Run fn with every object shown and none culled, then put them back. */
function everything(scene: Object3D, fn: () => void) {
  const hidden: Object3D[] = [];
  const culled: Object3D[] = [];
  scene.traverse((o) => {
    if (!o.visible) hidden.push(o);
    if (o.frustumCulled) culled.push(o);
    o.visible = true;
    o.frustumCulled = false;
  });
  try {
    fn();
  } finally {
    for (const o of hidden) o.visible = false;
    for (const o of culled) o.frustumCulled = true;
  }
}

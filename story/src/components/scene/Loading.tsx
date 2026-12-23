import { useProgress } from "@react-three/drei";
import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useRef } from "react";
import { HalfFloatType, type Material, type Mesh, type Object3D, Texture, WebGLRenderTarget, type WebGLRenderer } from "three";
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
    // Everything that appears later (tunnel, halls, exhibits, flashes) is hidden now, and three
    // compiles only what is visible: show it all for the call, so nothing links mid-flight.
    const hidden: Object3D[] = [];
    scene.traverse((o) => {
      if (!o.visible) {
        hidden.push(o);
        o.visible = true;
      }
      const m = (o as Mesh).material;
      if (m) for (const mat of Array.isArray(m) ? m : [m]) uploadTextures(gl, mat);
    });
    // the driver links the shaders in the background (KHR_parallel_shader_compile) instead of
    // stalling the page for every program at once
    // with post-processing on, the scene is drawn into an offscreen buffer, and three builds
    // different programs for that (linear output, no tone mapping): compile those
    const fx = !new URLSearchParams(location.search).has("nofx");
    const target = fx ? new WebGLRenderTarget(1, 1, { type: HalfFloatType }) : null;
    const was = gl.getRenderTarget();
    gl.setRenderTarget(target);
    const job = gl.compileAsync(scene, camera);
    gl.setRenderTarget(was);
    target?.dispose();
    for (const o of hidden) o.visible = false;
    job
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

const seen = new WeakSet<Texture>();
/** Upload every texture a material uses now, not on the frame it first shows. */
function uploadTextures(gl: WebGLRenderer, mat: Material) {
  const vals: unknown[] = Object.values(mat);
  const u = (mat as Material & { uniforms?: Record<string, { value: unknown }> }).uniforms;
  if (u) for (const k in u) vals.push(u[k].value);
  for (const v of vals) {
    if (!(v instanceof Texture) || seen.has(v)) continue;
    const img = v.image as { width?: number; videoWidth?: number } | undefined;
    // images still loading and videos upload themselves when ready
    if (!img || !img.width || img.videoWidth !== undefined) continue;
    seen.add(v);
    gl.initTexture(v);
  }
}

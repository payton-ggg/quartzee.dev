"use client";

import { Canvas } from "@react-three/fiber";
import { AdaptiveDpr } from "@react-three/drei";
import {
  Bloom,
  ChromaticAberration,
  EffectComposer,
  Noise,
  Vignette,
} from "@react-three/postprocessing";
import { BlendFunction } from "postprocessing";
import { Vector2 } from "three";
import { Suspense } from "react";
import { SPHERES } from "@/content/journey";
import { CameraRig } from "./CameraRig";
import { Planet } from "./Planet";
import { Earth } from "./Earth";
import { Backdrop, Cosmos, Orbits, SynthGrid } from "./Environment";

const aberration = new Vector2(0.0009, 0.0006);

export default function Experience() {
  const fx = typeof window === "undefined" || !new URLSearchParams(location.search).has("nofx");
  return (
    <Canvas
      className="!fixed inset-0"
      dpr={[1, 1.75]}
      camera={{ fov: 52, near: 0.1, far: 6000, position: [-9, 3.5, 14] }}
      gl={{ antialias: false, powerPreference: "high-performance" }}
      onPointerMissed={() => (document.body.style.cursor = "")}
    >
      <color attach="background" args={["#05010d"]} />
      <Suspense fallback={null}>
        <Backdrop />
        <Cosmos />
        <SynthGrid />
        <Orbits />
        <Earth />
        {SPHERES.map((s, i) => (
          <Planet key={s.id} sphere={s} index={i} />
        ))}
      </Suspense>
      <CameraRig />
      <AdaptiveDpr pixelated={false} />
      {fx && (
      <EffectComposer multisampling={0}>
        <Bloom mipmapBlur intensity={1.1} luminanceThreshold={0.25} luminanceSmoothing={0.3} />
        <ChromaticAberration
          offset={aberration}
          radialModulation={false}
          modulationOffset={0}
        />
        <Noise premultiply blendFunction={BlendFunction.SCREEN} opacity={0.35} />
        <Vignette eskil={false} offset={0.2} darkness={0.85} />
      </EffectComposer>
      )}
    </Canvas>
  );
}

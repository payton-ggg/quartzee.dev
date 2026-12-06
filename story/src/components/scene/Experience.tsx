import { Canvas } from "@react-three/fiber";
import { AdaptiveDpr } from "@react-three/drei";
import { Bloom, EffectComposer, Noise, ToneMapping, Vignette } from "@react-three/postprocessing";
import { BlendFunction, ToneMappingMode } from "postprocessing";
import { Suspense } from "react";
import { CameraRig } from "./CameraRig";
import { Atmosphere } from "./Atmosphere";
import { Sky } from "./Sky";
import { Land } from "./Land";
import { City } from "./City";
import { Landmarks } from "./Landmarks";
import { Hall } from "./Hall";
import { Outside } from "./Outside";
import { Places, hoverPlace } from "./Places";
import { NightSky } from "./Environment";
import { FlyingPlato } from "./FlyingPlato";
import { Tunnel } from "./Tunnel";
import { Flash } from "./Flash";
import { Particles } from "./Particles";
import { LoadProgress, Ready } from "./Loading";

export default function Experience() {
  const fx = typeof window === "undefined" || !new URLSearchParams(location.search).has("nofx");
  return (
    <Canvas
      className="!fixed inset-0"
      shadows
      dpr={[1, 1.75]}
      camera={{ fov: 50, near: 0.1, far: 8000, position: [0, 2.6, 24] }}
      gl={{ antialias: false, powerPreference: "high-performance" }}
      onPointerMissed={() => hoverPlace(null)}
    >
      <LoadProgress />
      <Atmosphere />
      <Sky />
      <Outside>
        <Land />
        <City />
        <Landmarks />
      </Outside>
      <Suspense fallback={null}>
        <Hall />
        <NightSky />
        <Outside>
          <Places />
        </Outside>
        <Tunnel />
        <FlyingPlato />
        <Particles />
        <Flash />
        <Ready />
      </Suspense>
      <CameraRig />
      <AdaptiveDpr pixelated={false} />
      {fx && (
        <EffectComposer multisampling={0}>
          <Bloom mipmapBlur intensity={0.45} luminanceThreshold={0.82} luminanceSmoothing={0.2} />
          {/* The baked firelight goes past 1; AgX rolls it off like film */}
          <ToneMapping mode={ToneMappingMode.AGX} />
          <Noise premultiply blendFunction={BlendFunction.SOFT_LIGHT} opacity={0.08} />
          <Vignette eskil={false} offset={0.25} darkness={0.55} />
        </EffectComposer>
      )}
    </Canvas>
  );
}

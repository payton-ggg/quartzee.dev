import { Canvas } from "@react-three/fiber";
import { Bloom, EffectComposer, Noise, ToneMapping, Vignette } from "@react-three/postprocessing";
import { BlendFunction, ToneMappingMode } from "postprocessing";
import { Suspense } from "react";
import { MOBILE } from "@/lib/quality";
import { Resolution } from "./Resolution";
import { CameraRig } from "./CameraRig";
import { Atmosphere } from "./Atmosphere";
import { Hall } from "./Hall";
import { Outside } from "./Outside";
import { InEnfilade } from "./InEnfilade";
import { Enfilade } from "./Enfilade";
import { Exhibits } from "./exhibits/Exhibits";
import { Dawn } from "./Dawn";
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
      dpr={[1, MOBILE ? 1.25 : 1.5]}
      camera={{ fov: 50, near: 0.1, far: 8000, position: [0, 2.6, 24] }}
      gl={{ antialias: false, powerPreference: "high-performance" }}
    >
      <LoadProgress />
      <Atmosphere />
      <Suspense fallback={null}>
        <Hall />
        <Outside>
          <Tunnel />
          <Enfilade />
          <InEnfilade>
            <Exhibits />
          </InEnfilade>
        </Outside>
        <FlyingPlato />
        <Particles />
        <Flash />
        <Dawn />
        <Ready />
      </Suspense>
      <CameraRig />
      <Resolution />
      {fx && (
        <EffectComposer multisampling={0}>
          <Bloom mipmapBlur intensity={0.45} luminanceThreshold={0.82} luminanceSmoothing={0.2} />
          {/* The baked firelight goes past 1; AgX rolls it off like film */}
          <ToneMapping mode={ToneMappingMode.AGX} />
          <Noise premultiply blendFunction={BlendFunction.SOFT_LIGHT} opacity={MOBILE ? 0 : 0.08} />
          <Vignette eskil={false} offset={0.25} darkness={0.55} />
        </EffectComposer>
      )}
    </Canvas>
  );
}

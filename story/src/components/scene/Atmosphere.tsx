import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import { Color, DirectionalLight, Fog, HemisphereLight, MathUtils } from "three";
import { darkness, tunnelDark } from "@/lib/path";
import { useStory } from "@/lib/store";
import { SUNSET_DIR } from "@/lib/sun";
import { SKY_HORIZON } from "./Sky";

/** Haze at the horizon: the same warm colour as the sky there. */
const PAPER = SKY_HORIZON.clone();
const NIGHT = new Color("#020202");
/** Deep warm shadow inside the tunnel */
const TUNNEL_DARK = new Color("#0e0c0a");

/**
 * Sunset in the temple: a low warm sun with long shadows, cool fill in the
 * shade, warm haze at the horizon. It turns dark in the tunnel and black in
 * space: background, haze and lights follow `tunnelDark(s)` and `darkness(s)`.
 */
export function Atmosphere() {
  const scene = useThree((s) => s.scene);
  const sun = useRef<DirectionalLight>(null);
  const hemi = useRef<HemisphereLight>(null);
  const { bg, fog } = useMemo(() => {
    const bg = PAPER.clone();
    return { bg, fog: new Fog(PAPER.clone(), 140, 2000) };
  }, []);

  useEffect(() => {
    scene.background = bg;
    scene.fog = fog;
    return () => {
      scene.background = null;
      scene.fog = null;
    };
  }, [scene, bg, fog]);

  useFrame(() => {
    const s = useStory.getState().s;
    const d = darkness(s);
    const td = tunnelDark(s);
    bg.lerpColors(PAPER, TUNNEL_DARK, td).lerp(NIGHT, d);
    fog.color.copy(bg);
    // In the tunnel the haze closes in, so the storeys above sink into the
    // dark; in space it opens up so everything is crystal clear.
    fog.near = MathUtils.lerp(140, 8, td) + d * 4000;
    fog.far = MathUtils.lerp(2000, 75, td) + d * 8000;
    if (sun.current) sun.current.intensity = 5.2 * (1 - d) * (1 - td * 0.85);
    if (hemi.current) hemi.current.intensity = 1.7 * (1 - d) * (1 - td * 0.8);
  });

  return (
    <>
      {/* Cool sky in the shade, warm bounce from the floor */}
      <hemisphereLight ref={hemi} args={["#b9c0cc", "#8a7460", 1.7]} />
      <directionalLight
        ref={sun}
        position={SUNSET_DIR.clone().multiplyScalar(60).toArray()}
        color="#ffc98f"
        intensity={5.2}
        castShadow
        shadow-mapSize={[4096, 4096]}
        shadow-camera-left={-34}
        shadow-camera-right={34}
        shadow-camera-top={34}
        shadow-camera-bottom={-34}
        shadow-camera-near={1}
        shadow-camera-far={130}
        shadow-bias={-0.0004}
        shadow-normalBias={0.02}
      />
    </>
  );
}

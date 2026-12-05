import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import { Color, DirectionalLight, Fog, HemisphereLight, MathUtils } from "three";
import { darkness, tunnelDark } from "@/lib/path";
import { useStory } from "@/lib/store";

const PAPER = new Color("#eeebe4");
const NIGHT = new Color("#020202");
/** Deep warm shadow inside the tunnel */
const TUNNEL_DARK = new Color("#0e0c0a");

/**
 * Daylight in the temple that turns into black space during the ascent:
 * background, haze and the temple lights all follow `darkness(s)`.
 */
export function Atmosphere() {
  const scene = useThree((s) => s.scene);
  const sun = useRef<DirectionalLight>(null);
  const hemi = useRef<HemisphereLight>(null);
  const { bg, fog } = useMemo(() => {
    const bg = PAPER.clone();
    return { bg, fog: new Fog(PAPER.clone(), 26, 150) };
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
    fog.near = MathUtils.lerp(26, 8, td) + d * 4000;
    fog.far = MathUtils.lerp(150, 75, td) + d * 8000;
    if (sun.current) sun.current.intensity = 2.6 * (1 - d) * (1 - td * 0.85);
    if (hemi.current) hemi.current.intensity = 1.5 * (1 - d) * (1 - td * 0.8);
  });

  return (
    <>
      <hemisphereLight ref={hemi} args={["#ffffff", "#bdb6aa", 1.5]} />
      <directionalLight
        ref={sun}
        position={[14, 26, 10]}
        intensity={2.6}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-18}
        shadow-camera-right={18}
        shadow-camera-top={18}
        shadow-camera-bottom={-18}
        shadow-camera-near={1}
        shadow-camera-far={70}
        shadow-bias={-0.0004}
        shadow-normalBias={0.02}
      />
    </>
  );
}

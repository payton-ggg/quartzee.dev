import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import { Color, DirectionalLight, Fog, HemisphereLight, MathUtils } from "three";
import { dawnLight, inEnfilade, inHall, tunnelDark } from "@/lib/path";
import { useStory } from "@/lib/store";

const HALL_NIGHT = new Color("#03050b");
const TUNNEL_DARK = new Color("#0e0c0a");
const HALLS_DARK = new Color("#050403");
const DAWN = new Color("#fff3e2");

/**
 * The museum is lit by its bakes; this only sets the air between: the
 * background and the haze of each space (the night rotunda, the dark
 * colonnade, the firelit halls, the dawn at the end), and a light from
 * above for the live things in the colonnade (its marble, Plato).
 */
export function Atmosphere() {
  const scene = useThree((s) => s.scene);
  const top = useRef<DirectionalLight>(null);
  const hemi = useRef<HemisphereLight>(null);
  const { bg, fog } = useMemo(() => ({ bg: HALL_NIGHT.clone(), fog: new Fog(HALL_NIGHT.clone(), 20, 120) }), []);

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
    const h = inHall(s);
    const td = tunnelDark(s);
    const e = inEnfilade(s);
    const dawn = dawnLight(s);
    bg.copy(HALL_NIGHT).lerp(TUNNEL_DARK, 1 - h).lerp(HALLS_DARK, e).lerp(DAWN, dawn);
    fog.color.copy(bg);
    // close in the colonnade, so the storeys above sink into the dark; a
    // little depth down the long halls; clear in the dawn
    fog.near = MathUtils.lerp(MathUtils.lerp(30, 8, td), 18, e) + dawn * 200;
    fog.far = MathUtils.lerp(MathUtils.lerp(160, 75, td), 95, e) + dawn * 600;
    const tunnel = (1 - h) * (1 - e);
    if (top.current) top.current.intensity = 3.2 * tunnel * (1 - td * 0.6);
    if (hemi.current) hemi.current.intensity = 0.9 * tunnel * (1 - td * 0.7) + 0.35 * e + 2.2 * dawn;
  });

  return (
    <>
      <directionalLight ref={top} position={[20, 400, 30]} color="#ffe2bd" intensity={0} />
      <hemisphereLight ref={hemi} args={["#e9c9a0", "#2a1e14", 0]} />
    </>
  );
}

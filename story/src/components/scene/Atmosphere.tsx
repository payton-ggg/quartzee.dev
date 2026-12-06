import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import { Color, DirectionalLight, Fog, HemisphereLight, MathUtils, OrthographicCamera, Vector3 } from "three";
import { darkness, inHall, tunnelDark } from "@/lib/path";
import { useStory } from "@/lib/store";
import { SUN_NOW, SUNSET_DIR, setSunFor } from "@/lib/sun";
import { groundHeight } from "@/lib/city";
import { SKY_HORIZON, setSkyFor } from "./Sky";


const SUN_WARM = new Color("#ffc98f");
const SUN_LOW = new Color("#ff8550");
const HEMI_DAY = new Color("#b9c0cc");
const HEMI_NIGHT = new Color("#3a4660");
const GROUND_DAY = new Color("#8a7460");
const GROUND_NIGHT = new Color("#17140f");
/** Deep warm shadow inside the tunnel */
const TUNNEL_DARK = new Color("#0e0c0a");
/** The night sky through the oculus */
const HALL_NIGHT = new Color("#03050b");
const ahead = new Vector3();
const focus = new Vector3();

/**
 * Night in the rotunda (its light is baked, see Hall), then sunset: a low warm sun with long shadows, cool fill in the
 * shade, warm haze at the horizon. It turns dark in the tunnel, and night
 * falls over the city: background, haze and lights follow `tunnelDark(s)`
 * and `darkness(s)`.
 */
export function Atmosphere() {
  const scene = useThree((s) => s.scene);
  const sun = useRef<DirectionalLight>(null);
  const hemi = useRef<HemisphereLight>(null);
  const moon = useRef<DirectionalLight>(null);
  const { bg, fog } = useMemo(() => {
    const bg = SKY_HORIZON.clone();
    return { bg, fog: new Fog(SKY_HORIZON.clone(), 140, 2000) };
  }, []);

  // The sun's target has to be in the scene for the light to follow it.
  useEffect(() => {
    const t = sun.current?.target;
    if (!t) return;
    scene.add(t);
    return () => void scene.remove(t);
  }, [scene]);

  useEffect(() => {
    scene.background = bg;
    scene.fog = fog;
    return () => {
      scene.background = null;
      scene.fog = null;
    };
  }, [scene, bg, fog]);

  useFrame(({ camera, gl }) => {
    const s = useStory.getState().s;
    const d = darkness(s);
    const td = tunnelDark(s);
    // In the rotunda all the light is baked: the sun and the sky fill are
    // off, and the sun's shadow map is not redrawn (nothing it covers moves).
    const h = inHall(s);
    gl.shadowMap.autoUpdate = h < 0.999;
    // The sun sinks and the sky darkens as night falls over the city.
    setSunFor(d);
    setSkyFor(d);
    // Shadows follow the view: centred a little ahead of the camera, and
    // wider the higher it flies, so the city below has shadows too.
    const light = sun.current;
    if (light) {
      camera.getWorldDirection(ahead);
      focus.copy(camera.position).addScaledVector(ahead, 20);
      const above = Math.max(0, camera.position.y - groundHeight(camera.position.x, camera.position.z));
      const half = MathUtils.clamp(34 + above * 0.9, 34, 180);
      focus.x = Math.round(focus.x / 4) * 4; // steady texels: no shimmer as the camera moves
      focus.z = Math.round(focus.z / 4) * 4;
      light.target.position.copy(focus);
      light.position.copy(focus).addScaledVector(SUN_NOW, 250);
      const cam = light.shadow.camera as OrthographicCamera;
      if (Math.abs(cam.right - half) > 2) {
        cam.left = cam.bottom = -half;
        cam.right = cam.top = half;
        cam.updateProjectionMatrix();
      }
    }
    bg.lerpColors(SKY_HORIZON, TUNNEL_DARK, td).lerp(HALL_NIGHT, h);
    fog.color.copy(bg);
    // In the tunnel the haze closes in, so the storeys above sink into the
    // dark; in space it opens up so everything is crystal clear.
    fog.near = MathUtils.lerp(140, 8, td);
    fog.far = MathUtils.lerp(2000, 75, td);
    // Sunlight reddens and goes out at dusk; the moon takes over, faint and
    // blue, enough to read the city by.
    const day = 1 - MathUtils.smoothstep(d, 0.3, 0.68);
    if (sun.current) {
      sun.current.intensity = 5.2 * day * (1 - td * 0.85) * (1 - h);
      sun.current.color.lerpColors(SUN_WARM, SUN_LOW, MathUtils.smoothstep(d, 0, 0.5));
    }
    if (hemi.current) {
      const n = MathUtils.smoothstep(d, 0.2, 0.9);
      hemi.current.intensity = MathUtils.lerp(1.7, 0.75, n) * (1 - td * 0.8) * (1 - h * 0.94);
      hemi.current.color.lerpColors(HEMI_DAY, HEMI_NIGHT, n);
      hemi.current.groundColor.lerpColors(GROUND_DAY, GROUND_NIGHT, n);
    }
    if (moon.current) moon.current.intensity = MathUtils.smoothstep(d, 0.4, 0.95) * 0.9;
  });

  return (
    <>
      {/* Moonlight from the other side of the sky (no shadows) */}
      <directionalLight ref={moon} position={[-120, 260, -200]} color="#9db0d4" intensity={0} />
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
        shadow-camera-far={500}
        shadow-bias={-0.0004}
        shadow-normalBias={0.02}
      />
    </>
  );
}

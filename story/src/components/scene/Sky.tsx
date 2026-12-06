import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import { BackSide, Color, Mesh, ShaderMaterial } from "three";
import { inHall, tunnelDark } from "@/lib/path";
import { useStory } from "@/lib/store";
import { SUN_NOW } from "@/lib/sun";

/**
 * Sky colours from sunset (d = 0) through dusk to night (d = 1): the zenith,
 * the band at the horizon (also the colour of the haze) and the sun's glow.
 * The sunset zenith stays light so the dark text of the temple still reads.
 */
const PALETTE = [
  { at: 0, zenith: "#d6cec2", horizon: "#efc79a", sun: "#fff0d2" },
  { at: 0.45, zenith: "#4f5466", horizon: "#c4805a", sun: "#ffb27a" },
  { at: 1, zenith: "#05060a", horizon: "#141720", sun: "#3a2a26" },
].map((p) => ({ at: p.at, zenith: new Color(p.zenith), horizon: new Color(p.horizon), sun: new Color(p.sun) }));

export const SKY_ZENITH = PALETTE[0].zenith.clone();
export const SKY_HORIZON = PALETTE[0].horizon.clone();
const SKY_SUN = PALETTE[0].sun.clone();

/** Set the sky colours for a nightfall of d (0..1). */
export function setSkyFor(d: number) {
  let i = 0;
  while (i < PALETTE.length - 2 && d > PALETTE[i + 1].at) i++;
  const a = PALETTE[i];
  const b = PALETTE[i + 1];
  const t = Math.min(Math.max((d - a.at) / (b.at - a.at), 0), 1);
  SKY_ZENITH.lerpColors(a.zenith, b.zenith, t);
  SKY_HORIZON.lerpColors(a.horizon, b.horizon, t);
  SKY_SUN.lerpColors(a.sun, b.sun, t);
}

/**
 * Sunset sky over the temple: a soft gradient from a pale zenith to a warm
 * horizon, brightest around the low sun, with a small sun disc that the bloom
 * turns into a glow. Fades away in the dark tunnel; over the city it darkens
 * into night (see setSkyFor, driven by Atmosphere).
 */
export function Sky() {
  const mesh = useRef<Mesh>(null);
  const material = useMemo(
    () =>
      new ShaderMaterial({
        uniforms: {
          uZenith: { value: SKY_ZENITH },
          uHorizon: { value: SKY_HORIZON },
          uSunColor: { value: SKY_SUN },
          uSun: { value: SUN_NOW },
          uFade: { value: 1 },
        },
        vertexShader: /* glsl */ `
          varying vec3 vDir;
          void main() {
            vDir = normalize(position);
            vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
            gl_Position = p.xyww; // always at the far plane
          }
        `,
        fragmentShader: /* glsl */ `
          uniform vec3 uZenith;
          uniform vec3 uHorizon;
          uniform vec3 uSunColor;
          uniform vec3 uSun;
          uniform float uFade;
          varying vec3 vDir;
          void main() {
            vec3 d = normalize(vDir);
            float h = clamp(d.y, -1.0, 1.0);
            // Horizon band, a little wider on the sun's side.
            float toSun = max(dot(d, uSun), 0.0);
            float band = exp(-max(h, 0.0) * mix(5.0, 2.2, toSun));
            vec3 c = mix(uZenith, uHorizon, band);
            // Glow around the sun and the disc itself.
            c = mix(c, uSunColor, pow(toSun, 12.0) * 0.75);
            c = mix(c, vec3(1.0), smoothstep(0.9993, 0.9997, toSun));
            // Below the horizon: the haze colour.
            c = mix(c, uHorizon, smoothstep(0.0, -0.05, h));
            gl_FragColor = vec4(c, uFade);
            #include <colorspace_fragment>
          }
        `,
        side: BackSide,
        depthWrite: false,
        transparent: true,
        fog: false,
      }),
    [],
  );

  useFrame(({ camera }) => {
    mesh.current?.position.copy(camera.position); // the sky is infinitely far away
    const s = useStory.getState().s;
    material.uniforms.uFade.value = (1 - tunnelDark(s)) * (1 - inHall(s));
  });

  return (
    <mesh ref={mesh} material={material} renderOrder={-1} frustumCulled={false}>
      <sphereGeometry args={[1000, 48, 24]} />
    </mesh>
  );
}

"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import { Color, DirectionalLight, Fog, HemisphereLight } from "three";
import { darkness } from "@/lib/path";
import { useStory } from "@/lib/store";

const PAPER = new Color("#eeebe4");
const NIGHT = new Color("#020202");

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
    const d = darkness(useStory.getState().s);
    bg.lerpColors(PAPER, NIGHT, d);
    fog.color.copy(bg);
    // Haze opens up as we leave the temple, so space is crystal clear.
    fog.near = 26 + d * 4000;
    fog.far = 150 + d * 8000;
    if (sun.current) sun.current.intensity = 2.6 * (1 - d);
    if (hemi.current) hemi.current.intensity = 1.5 * (1 - d);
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

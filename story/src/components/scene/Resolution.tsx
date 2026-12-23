import { PerformanceMonitor } from "@react-three/drei";
import { useThree } from "@react-three/fiber";
import { useRef } from "react";
import { DPR } from "@/lib/quality";
import { useStory } from "@/lib/store";

/**
 * Trades pixels for frames: when the frame rate sags the canvas renders at a lower pixel
 * ratio, and goes back up when there is room. Starts once the scene has loaded, so the
 * shader warm-up does not count as a slow device.
 */
export function Resolution() {
  const loaded = useStory((s) => s.loaded);
  const setDpr = useThree((s) => s.setDpr);
  const current = useRef(0);
  if (!loaded) return null;
  return (
    <PerformanceMonitor
      factor={0.5}
      step={0.2}
      flipflops={4}
      onChange={({ factor }) => {
        // a resize reallocates the post-processing buffers: move in coarse steps only
        const dpr = Math.round((DPR[0] + (DPR[1] - DPR[0]) * factor) * 4) / 4;
        const want = Math.min(dpr, window.devicePixelRatio || 1);
        if (want === current.current) return;
        current.current = want;
        setDpr(want);
      }}
    />
  );
}

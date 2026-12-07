import { LAST_S, STEPS, TOTAL_WEIGHT, chapterStationS, progressFromS } from "./path";
import { useStory } from "./store";

/**
 * The story moves in steps (see STEPS): each gesture flies the camera to
 * the next one, slowly, like a cut in a film, and input on the way is let go.
 */
const STEP_P = STEPS.map((s) => progressFromS(s));

/** Seconds for a flight across this much of the path: unhurried, longer for the long ones. */
function duration(dp: number, fast: boolean) {
  const t = 1.9 + 0.55 * Math.abs(dp) * TOTAL_WEIGHT;
  return Math.min(t, fast ? 3.2 : 11);
}

// Half linear, half eased: the path's own speeds already slow it into each frame.
const ease = (t: number) => 0.5 * t + 0.25 * (1 - Math.cos(Math.PI * t));

let raf = 0;

export function goToStep(i: number, fast = false) {
  const to = Math.min(Math.max(i, 0), STEPS.length - 1);
  const st = useStory.getState();
  if (to === st.step && !st.flying && Math.abs(st.progress - STEP_P[to]) < 1e-4) return;
  cancelAnimationFrame(raf);
  const from = st.progress;
  const target = STEP_P[to];
  const ms = duration(target - from, fast) * 1000;
  const t0 = performance.now();
  useStory.setState({ step: to, flying: true });
  const tick = (now: number) => {
    const t = Math.min((now - t0) / ms, 1);
    useStory.setState({ progress: from + (target - from) * ease(t) });
    if (t < 1) raf = requestAnimationFrame(tick);
    else useStory.setState({ flying: false });
  };
  raf = requestAnimationFrame(tick);
}

export const nextStep = () => goToStep(useStory.getState().step + 1);
export const prevStep = () => goToStep(useStory.getState().step - 1);

export function flyToChapter(g: number) {
  goToStep(STEPS.indexOf(chapterStationS(g)), true);
}

export function flyToEnd() {
  goToStep(STEPS.indexOf(LAST_S) - 1, true);
}

export function flyToStart() {
  goToStep(0, true);
}

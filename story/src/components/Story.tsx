import { TOTAL_WEIGHT } from "@/lib/path";
import { Scene } from "./Scene";
import { StoryDriver } from "./StoryDriver";
import { Hud } from "./ui/Hud";

/** Scroll length per path segment, in viewport heights. */
const VH_PER_UNIT = 75;

/**
 * Server component. The page, the HUD and every text are rendered on the
 * server; only the 3D scene, the scroll driver and a few buttons run on the
 * client.
 */
export function Story() {
  return (
    <main>
      <Scene />
      <StoryDriver />
      <Hud />
      <div aria-hidden style={{ height: `${TOTAL_WEIGHT * VH_PER_UNIT + 100}vh` }} />
    </main>
  );
}

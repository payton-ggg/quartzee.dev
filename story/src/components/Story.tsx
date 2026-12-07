import { Scene } from "./Scene";
import { StoryDriver } from "./StoryDriver";
import { Hud } from "./ui/Hud";

/**
 * Server component. The page, the HUD and every text are rendered on the
 * server; only the 3D scene, the step driver and a few buttons run on the
 * client.
 */
export function Story() {
  return (
    <main>
      <Scene />
      <StoryDriver />
      <Hud />
    </main>
  );
}

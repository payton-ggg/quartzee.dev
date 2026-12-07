import { Scene } from "./Scene";
import { StoryDriver } from "./StoryDriver";
import { Hud } from "./ui/Hud";

export function Story() {
  return (
    <main>
      <Scene />
      <StoryDriver />
      <Hud />
    </main>
  );
}

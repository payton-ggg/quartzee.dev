"use client";

import { useStory } from "@/lib/store";
import { blip, startPad, stopPad } from "@/lib/sound";

export function SoundToggle() {
  const sound = useStory((s) => s.sound);
  const toggle = () => {
    const next = !sound;
    useStory.setState({ sound: next });
    if (next) {
      startPad();
      setTimeout(blip, 50);
    } else stopPad();
  };
  return (
    <button type="button" className="sound" onClick={toggle} aria-pressed={sound}>
      <span className={`eq ${sound ? "is-on" : ""}`}>
        <i />
        <i />
        <i />
      </span>
      Sound {sound ? "on" : "off"}
    </button>
  );
}

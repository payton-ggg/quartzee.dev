"use client";

import { useEffect, useState } from "react";
import { BRIDGE_QUOTE, CHAPTERS, MAIN_SITE_URL } from "@/content/journey";
import { flyToChapter, flyToOverview, flyToStart, useStory } from "@/lib/store";
import { blip, startPad, stopPad } from "@/lib/sound";
import { MapLabels } from "./MapLabels";

export function Hud() {
  const active = useStory((s) => s.active);
  const overview = useStory((s) => s.overview);
  const intro = useStory((s) => s.intro);
  const bridge = useStory((s) => s.bridge);
  const sound = useStory((s) => s.sound);
  const [progress, setProgress] = useState(0);

  useEffect(() => useStory.subscribe((s) => setProgress(s.progress)), []);

  const toggleSound = () => {
    const next = !sound;
    useStory.setState({ sound: next });
    if (next) {
      startPad();
      setTimeout(blip, 50);
    } else stopPad();
  };

  return (
    <>
      <header className="hud-top">
        <button className="brand" onClick={flyToStart}>
          PLATON<span>story</span>
        </button>
        <nav className="hud-links">
          <button onClick={flyToOverview}>Map</button>
          <a href={MAIN_SITE_URL}>platon.best ↗</a>
        </nav>
      </header>

      <nav className="hud-index" aria-label="Chapters">
        {CHAPTERS.map(({ chapter, world }, g) => (
          <button
            key={chapter.id}
            className={g === active ? "is-active" : ""}
            onClick={() => flyToChapter(g)}
          >
            <span className="label">
              {world.name} — {chapter.title}
            </span>
            <span className="tick" />
            <span className="num">{String(g + 1).padStart(2, "0")}</span>
          </button>
        ))}
      </nav>

      <section className={`intro ${intro ? "is-on" : ""}`}>
        <p className="kicker">A life, told from the temple to the stars</p>
        <h1 className="intro-title">PLATON</h1>
        <p className="intro-sub">named after the philosopher</p>
        <p className="intro-hint">Scroll</p>
      </section>

      <section className={`bridge ${bridge ? "is-on" : ""}`}>
        <blockquote>{BRIDGE_QUOTE.text}</blockquote>
        <cite>{BRIDGE_QUOTE.cite}</cite>
      </section>

      <MapLabels />
      <section className={`outro ${overview ? "is-on" : ""}`}>
        <p className="kicker">Every soul has its star</p>
        <h2 className="outro-title">The map of a life</h2>
        <p className="intro-sub">choose a chapter to return to it</p>
        <a className="outro-cta" href={MAIN_SITE_URL}>
          Return to Earth — platon.best
        </a>
      </section>

      <footer className="hud-bottom">
        <button className="sound" onClick={toggleSound} aria-pressed={sound}>
          <span className={`eq ${sound ? "is-on" : ""}`}>
            <i />
            <i />
            <i />
          </span>
          Sound {sound ? "on" : "off"}
        </button>
        <div className="progress">
          <div style={{ transform: `scaleX(${progress})` }} />
        </div>
        <span className="coords">{String(Math.round(progress * 100)).padStart(3, "0")}</span>
      </footer>
    </>
  );
}

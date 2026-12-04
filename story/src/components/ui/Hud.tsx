"use client";

import { useEffect, useState } from "react";
import { MAIN_SITE_URL, SPHERES } from "@/content/journey";
import { flyToOverview, flyToSphere, flyToStart, useStory } from "@/lib/store";
import { blip, startPad, stopPad } from "@/lib/sound";

export function Hud() {
  const active = useStory((s) => s.active);
  const overview = useStory((s) => s.overview);
  const intro = useStory((s) => s.intro);
  const sound = useStory((s) => s.sound);
  const [progress, setProgress] = useState(0);

  useEffect(
    () => useStory.subscribe((s) => setProgress(s.progress)),
    [],
  );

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
      {/* Top bar */}
      <header className="hud-top">
        <button className="brand" onClick={flyToStart}>
          PLATON<span>·story</span>
        </button>
        <nav className="hud-links">
          <button onClick={flyToOverview}>map</button>
          <a href={MAIN_SITE_URL}>platon.best ↗</a>
        </nav>
      </header>

      {/* Sphere index */}
      <nav className="hud-index" aria-label="Chapters">
        {SPHERES.map((s, i) => (
          <button
            key={s.id}
            className={i === active ? "is-active" : ""}
            style={{ "--c": s.colorA } as React.CSSProperties}
            onClick={() => flyToSphere(i)}
          >
            <span className="label">{s.deity}</span>
            <span className="num">{s.numeral}</span>
          </button>
        ))}
      </nav>

      {/* Intro */}
      <section className={`intro ${intro ? "is-on" : ""}`}>
        <p className="intro-kicker">a journey through the seven spheres</p>
        <h1 className="intro-title">PLATON</h1>
        <p className="intro-sub">life, told as a cosmos</p>
        <p className="intro-hint">scroll to launch ↓</p>
      </section>

      {/* Outro / map */}
      <section className={`outro ${overview ? "is-on" : ""}`}>
        <p className="intro-kicker">the cosmos of a life</p>
        <h2 className="outro-title">The Seven Spheres</h2>
        <p className="intro-sub">click a sphere to revisit its chapter</p>
        <a className="outro-cta" href={MAIN_SITE_URL}>
          descend to Terra → platon.best
        </a>
      </section>

      {/* Bottom bar */}
      <footer className="hud-bottom">
        <button className="sound" onClick={toggleSound} aria-pressed={sound}>
          <span className={`eq ${sound ? "is-on" : ""}`}>
            <i />
            <i />
            <i />
          </span>
          sound {sound ? "on" : "off"}
        </button>
        <div className="progress">
          <div style={{ transform: `scaleX(${progress})` }} />
        </div>
        <span className="coords">{String(Math.round(progress * 100)).padStart(3, "0")}%</span>
      </footer>
    </>
  );
}

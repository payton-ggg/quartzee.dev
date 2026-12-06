import { CHAPTERS, COPY, PERSON, WORLDS, hostOf } from "@/content";
import { Cursor } from "./Cursor";
import { FlyTo } from "./FlyTo";
import { MapLabels } from "./MapLabels";
import { Preloader } from "./Preloader";
import { ProgressCount } from "./ProgressCount";
import { Reveal } from "./Reveal";
import { SoundToggle } from "./SoundToggle";

/**
 * Server component: every text over the scene. Which overlay is visible is
 * decided in CSS from the attributes StoryDriver puts on <html>.
 */
export function Hud() {
  return (
    <>
      <header className="hud-top">
        <FlyTo to="start" className="brand">
          {PERSON.displayName}
          <span>story</span>
        </FlyTo>
        <nav className="hud-links">
          <FlyTo to="overview">Map</FlyTo>
          <a href={PERSON.mainSite}>{hostOf(PERSON.mainSite)} ↗</a>
        </nav>
      </header>

      <nav className="hud-index" aria-label="Chapters">
        {CHAPTERS.map(({ chapter, world }, g) => (
          <FlyTo key={chapter.id} to={g} data-chapter={g}>
            <span className="label">
              {world.name} — {chapter.title}
            </span>
            <span className="tick" />
            <span className="num">{String(g + 1).padStart(2, "0")}</span>
          </FlyTo>
        ))}
      </nav>

      <section className="intro">
        <p className="kicker">
          <Reveal text={COPY.intro.kicker} />
        </p>
        <h1 className="intro-title">
          <Reveal text={PERSON.displayName} by="char" />
        </h1>
        <p className="intro-sub">
          <Reveal text={COPY.intro.subtitle} />
        </p>
        <p className="intro-hint">{COPY.intro.hint}</p>
      </section>

      {COPY.tour.map((c, i) => (
        <section key={c.at} className="caption" data-caption={i} data-side={c.side}>
          <p className="kicker">
            <Reveal text={c.kicker} />
          </p>
          <h2 className="caption-title">
            <Reveal text={c.title} by={c.title.length < 14 ? "char" : "word"} />
          </h2>
          {c.quote && (
            <blockquote className="caption-quote">
              <Reveal text={`“${c.quote}”`} />
            </blockquote>
          )}
          <cite>{c.cite}</cite>
        </section>
      ))}

      <section className="bridge">
        <blockquote>
          <Reveal text={COPY.bridge.text} />
        </blockquote>
        <cite>{COPY.bridge.cite}</cite>
      </section>

      {WORLDS.map((world, w) => (
        <section key={world.id} className="world-title" data-world-title={w} aria-hidden>
          <span className="numeral">
            {world.numeral} · {world.placeName}
          </span>
          <span className="name">
            <Reveal text={world.name.toUpperCase()} by="char" />
          </span>
          <span className="tagline">
            <Reveal text={world.tagline} />
          </span>
        </section>
      ))}

      <MapLabels />
      <section className="outro">
        <p className="kicker">{COPY.outro.kicker}</p>
        <h2 className="outro-title">
          <Reveal text={COPY.outro.title} by="char" />
        </h2>
        <p className="intro-sub">{COPY.outro.subtitle}</p>
        <a className="outro-cta" href={PERSON.mainSite}>
          {COPY.outro.cta}
        </a>
      </section>

      <Preloader />
      <Cursor />

      <footer className="hud-bottom">
        <SoundToggle />
        <div className="progress">
          <div />
        </div>
        <ProgressCount />
      </footer>
    </>
  );
}

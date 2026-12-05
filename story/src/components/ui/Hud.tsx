import { CHAPTERS, COPY, PERSON, hostOf } from "@/content";
import { FlyTo } from "./FlyTo";
import { MapLabels } from "./MapLabels";
import { ProgressCount } from "./ProgressCount";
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
        <p className="kicker">{COPY.intro.kicker}</p>
        <h1 className="intro-title">{PERSON.displayName}</h1>
        <p className="intro-sub">{COPY.intro.subtitle}</p>
        <p className="intro-hint">{COPY.intro.hint}</p>
      </section>

      <section className="bridge">
        <blockquote>{COPY.bridge.text}</blockquote>
        <cite>{COPY.bridge.cite}</cite>
      </section>

      <MapLabels />
      <section className="outro">
        <p className="kicker">{COPY.outro.kicker}</p>
        <h2 className="outro-title">{COPY.outro.title}</h2>
        <p className="intro-sub">{COPY.outro.subtitle}</p>
        <a className="outro-cta" href={PERSON.mainSite}>
          {COPY.outro.cta}
        </a>
      </section>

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

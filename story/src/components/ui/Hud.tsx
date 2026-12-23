import { CHAPTERS, COPY, PERSON, WORLDS, hostOf } from "@/content";
import { Cursor } from "./Cursor";
import { FlyTo } from "./FlyTo";
import { Mark } from "./Mark";
import { Preloader } from "./Preloader";
import { ProgressCount } from "./ProgressCount";
import { Reveal } from "./Reveal";
import { SoundToggle } from "./SoundToggle";

export function Hud() {
  return (
    <>
      <header className="hud-top">
        <FlyTo to="start" className="brand" aria-label={`${PERSON.displayName} story`}>
          <Mark className="brand-mark" />
          <span className="brand-name">{PERSON.displayName}</span>
          <span className="brand-tag">story</span>
        </FlyTo>
        <nav className="hud-links">
          <FlyTo to="end">Exit</FlyTo>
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

      {/* upright phones: the chapter's words below the exhibit, where they fit the screen */}
      {CHAPTERS.map(({ chapter, world }, g) => (
        <section key={chapter.id} className="chapter-card" data-chapter={g} aria-hidden>
          <p className="kicker">
            {String(g + 1).padStart(2, "0")} · {world.numeral} · {world.name}
          </p>
          <h2 className="chapter-card-title">
            <Reveal text={chapter.title} />
          </h2>
          <p className="chapter-card-years">{chapter.years}</p>
          <p className="chapter-card-body">
            <Reveal text={chapter.body} />
          </p>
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
            {world.numeral} · {world.hallName}
          </span>
          <span className="name">
            <Reveal text={world.name.toUpperCase()} by="char" />
          </span>
          <span className="tagline">
            <Reveal text={world.tagline} />
          </span>
        </section>
      ))}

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

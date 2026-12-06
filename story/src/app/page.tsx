import { Story } from "@/components/Story";
import { COPY, SITE, WORLDS, hostOf } from "@/content";
import { MODEL_CREDITS } from "@/content/credits";

const jsonLd = {
  "@context": "https://schema.org",
  "@type": "WebSite",
  name: SITE.name,
  url: SITE.url,
  description: SITE.description,
  inLanguage: "en",
  author: { "@type": "Person", name: SITE.author, url: SITE.mainSite },
};

export default function Home() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }}
      />
      <Story />
      {/*
        Text version of the story. The chapter cards live inside the WebGL
        scene and only render in the browser, so this keeps the content
        available to screen readers and search engines.
      */}
      <section className="sr-only" aria-label="Story chapters">
        <p>{SITE.description}</p>
        <blockquote>
          {COPY.bridge.text} — {COPY.bridge.cite}
        </blockquote>
        {WORLDS.map((w) => (
          <article key={w.id}>
            <h2>
              {w.numeral}. {w.name} — {w.tagline} ({w.placeName})
            </h2>
            {w.chapters.map((c) => (
              <section key={c.id}>
                <h3>{c.title}</h3>
                <p>{c.years}</p>
                <p>{c.body}</p>
              </section>
            ))}
          </article>
        ))}
        <a href={SITE.mainSite}>Main site: {hostOf(SITE.mainSite)}</a>
        <h2>3D model credits</h2>
        <ul>
          {MODEL_CREDITS.map((c) => (
            <li key={c.url}>
              <a href={c.url}>{c.title}</a> by {c.author}, {c.license}
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}

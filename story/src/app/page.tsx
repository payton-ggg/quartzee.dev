import { Story } from "@/components/Story";
import { BRIDGE_QUOTE, WORLDS } from "@/content/journey";
import { SITE } from "@/content/site";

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
          {BRIDGE_QUOTE.text} — {BRIDGE_QUOTE.cite}
        </blockquote>
        {WORLDS.map((w) => (
          <article key={w.id}>
            <h2>
              {w.numeral}. {w.name} — {w.tagline}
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
        <a href={SITE.mainSite}>Main site: platon.best</a>
      </section>
    </>
  );
}

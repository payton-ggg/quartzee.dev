import { Story } from "@/components/Story";
import { COPY, PERSON, SITE, WORLDS, hostOf } from "@/content";
import { MODEL_CREDITS } from "@/content/credits";

const jsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Person",
      "@id": PERSON.personId,
      name: PERSON.fullName,
      alternateName: [PERSON.nativeName, ...PERSON.aliases, PERSON.name],
      givenName: "Platon",
      familyName: "Marynych",
      jobTitle: "Full Stack Engineer",
      url: SITE.mainSite,
      email: `mailto:${PERSON.email}`,
      homeLocation: PERSON.locations.map((name) => ({ "@type": "Place", name })),
      nationality: { "@type": "Country", name: "Ukraine" },
      award: [
        "Candidate Master of Sport in kayak sprint (Ukraine, top 15 juniors 500m)",
        "2nd place, K-4 500m, Ukrainian Junior Cup 2025 in memory of Yuliia Riabchynska",
        "Ukrainian National Programming Olympiad Participant & Two National-Level Research Paper Awards",
      ],
      knowsAbout: [
        "React.js",
        "Next.js",
        "TypeScript",
        "Go (Golang)",
        "NestJS",
        "PostgreSQL",
        "Three.js",
        "WebGL",
      ],
      sameAs: [SITE.url, ...PERSON.sameAs],
    },
    {
      "@type": "ProfilePage",
      "@id": `${SITE.url}/#profilepage`,
      url: `${SITE.url}/`,
      name: SITE.title,
      description: SITE.description,
      inLanguage: ["en", "ru", "uk"],
      mainEntity: { "@id": PERSON.personId },
      isPartOf: { "@id": `${SITE.url}/#website` },
    },
    {
      "@type": "WebSite",
      "@id": `${SITE.url}/#website`,
      name: SITE.name,
      url: `${SITE.url}/`,
      description: SITE.description,
      inLanguage: ["en", "ru", "uk"],
      author: { "@id": PERSON.personId },
      about: { "@id": PERSON.personId },
      isPartOf: { "@id": `${SITE.mainSite}/#website` },
    },
    {
      "@type": "BreadcrumbList",
      "@id": `${SITE.url}/#breadcrumbs`,
      itemListElement: [
        {
          "@type": "ListItem",
          position: 1,
          name: `${PERSON.fullName} (${PERSON.nativeName}) — Portfolio`,
          item: `${SITE.mainSite}/`,
        },
        {
          "@type": "ListItem",
          position: 2,
          name: "Interactive 3D Story",
          item: `${SITE.url}/`,
        },
      ],
    },
  ],
};

export default function Home() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }}
      />
      <Story />
      {/* the chapters live in WebGL: this copy is for screen readers and search engines */}
      <section className="sr-only" aria-label="Story chapters">
        <h1>
          {PERSON.fullName} ({PERSON.nativeName} / Маринич Платон) — Interactive Biography
        </h1>
        <p>{SITE.description}</p>
        <p lang="ru">
          Платон Маринич (Маринич Платон, псевдоним quartzee / payton-ggg) — Full Stack Engineer
          из Украины (Киев / Кишинёв). Официальное портфолио:{" "}
          <a href={SITE.mainSite}>{hostOf(SITE.mainSite)}</a>.
        </p>
        <blockquote>
          {COPY.bridge.text} — {COPY.bridge.cite}
        </blockquote>
        {WORLDS.map((w) => (
          <article key={w.id}>
            <h2>
              {w.numeral}. {w.name} — {w.tagline} ({w.hallName})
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
        <a href={SITE.mainSite}>
          Official portfolio of {PERSON.fullName}: {hostOf(SITE.mainSite)}
        </a>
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

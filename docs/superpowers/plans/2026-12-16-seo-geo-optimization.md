# Full SEO & GEO Optimization Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Unify domain and Schema.org entity identity on `https://platon.best` and `https://story.platon.best`, make `main.dev` fully prerendered and crawlable without changing its visual UI, and add multilingual (EN/RU/UK) GEO (`llms.txt`) and metadata across both apps.

**Architecture:** Keep `main.dev` (Vite 5 + React 18) and `story` (Next.js 16.5 + React 19) on their existing stacks. Unify both apps around the single canonical person `@id: "https://platon.best/#person"`, purge all unowned `quartzee.dev` / unused `quartzee.site` references, expose hidden tabs and initial hero copy in semantic DOM, add a Vite SSR post-build prerenderer for `main.dev/dist/index.html`, and publish `llms.txt` / `llms-full.txt` on both domains.

**Tech Stack:** TypeScript, React 18, Vite 5, Next.js 16.5, Tailwind CSS, Node 22 (`node --test`).

**Spec:** [docs/superpowers/specs/2026-12-16-seo-geo-optimization-design.md](file:///c:/Users/plato/Desktop/quartzee.dev/docs/superpowers/specs/2026-12-16-seo-geo-optimization-design.md)

## Global Constraints

- Owned domains ONLY: `https://platon.best` (`main.dev`) and `https://story.platon.best` (`story`). `quartzee.dev` is NO LONGER OWNED and must NOT appear anywhere in canonicals, OG/Twitter tags, sitemaps, robots.txt, JSON-LD, or `llms.txt`.
- Keep `[KISHINEV]` in `main.dev/src/components/widgets/KyivClock.tsx` and keep the component/file name `KyivClock` unchanged. Reconcile both `"Kyiv, Ukraine"` and `"Chisinau"` in structured data and `llms.txt`.
- Verified names/handles: `Platon Marynych`, `Платон Маринич`, `Маринич Платон`, `Marynych Platon`, `quartzee`, `payton-ggg`, `Plato`.
- Verified links: `https://platon.best/`, `https://story.platon.best/`, `https://github.com/payton-ggg`, `https://www.linkedin.com/in/marynych-platon-0b0407291/`, `https://t.me/quartzee`, `https://t.me/PhilosophDiferent`, `mailto:platonmarynych@gmail.com`, Google Drive CV (`https://drive.google.com/file/d/1G_JEO9ode-_t6RzfodpLJH1BRONJwuMN/view?usp=sharing`).
- Preserve the existing visual design, color palette, and interactive 5-slide fullpage UX in `main.dev`, and the 3D museum experience in `story`.

## Review Focus

1. SSR prerendering `main.dev` in Node must not crash when components/hooks reference `window`, `document`, `IntersectionObserver`, or `Audio` -> pinned by Task 3 prerender test.
2. JSON-LD `<script type="application/ld+json">` on both `platon.best` and `story.platon.best` must parse cleanly as valid JSON and share the exact `@id: "https://platon.best/#person"` -> pinned by Task 1 and Task 4 tests.
3. `AnimatedTitle.tsx` must never overwrite `document.title` to bare `quartzee ★ dev` without `Platon Marynych (Платон Маринич)` -> pinned by Task 2 test.
4. `ExperienceSection.tsx` must keep all 3 companies (`Zernote`, `DevelopsToday`, `Ontheproduct`) present in the DOM for crawlers without duplicating the currently visible company in `sr-only` -> pinned by Task 2 test.
5. Zero leftover references to `quartzee.dev` or `quartzee.site` in built `dist/index.html`, `public/` assets, or `story/` source -> pinned by Task 1, Task 3, Task 4, and Task 5 tests.

---

### Task 1: Canonical Domain, Technical SEO Assets & JSON-LD in `main.dev`

**Files:**
- Create: `main.dev/public/icon.svg`
- Create: `main.dev/public/site.webmanifest`
- Create: `main.dev/tests/seo-assets.test.mjs`
- Modify: `main.dev/index.html`
- Modify: `main.dev/public/robots.txt`
- Modify: `main.dev/public/sitemap.xml`
- Modify: `main.dev/src/shared/index.ts`
- Modify: `main.dev/src/index.css`

**Interfaces:**
- Produces: Canonical person entity `@id: "https://platon.best/#person"` and `site.webmanifest` / `icon.svg` / `robots.txt` / `sitemap.xml` in `main.dev/public/`.

- [ ] **Step 1: Write the failing test `main.dev/tests/seo-assets.test.mjs`**

```js
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");

test("main.dev technical SEO files exist and purge dead domains", () => {
  const indexHtml = readFileSync(resolve(root, "index.html"), "utf8");
  const robots = readFileSync(resolve(root, "public/robots.txt"), "utf8");
  const sitemap = readFileSync(resolve(root, "public/sitemap.xml"), "utf8");
  const shared = readFileSync(resolve(root, "src/shared/index.ts"), "utf8");
  const indexCss = readFileSync(resolve(root, "src/index.css"), "utf8");

  for (const content of [indexHtml, robots, sitemap, shared]) {
    assert.doesNotMatch(content, /quartzee\.dev/i);
    assert.doesNotMatch(content, /quartzee\.site/i);
  }

  assert.equal(existsSync(resolve(root, "public/icon.svg")), true);
  assert.equal(existsSync(resolve(root, "public/site.webmanifest")), true);

  assert.match(indexHtml, /<link rel="canonical" href="https:\/\/platon\.best\/"\s*\/?>/);
  assert.match(indexHtml, /<link rel="icon" type="image\/svg\+xml" href="\/icon\.svg"\s*\/?>/);
  assert.match(indexHtml, /<link rel="manifest" href="\/site\.webmanifest"\s*\/?>/);
  assert.match(indexHtml, /hreflang="ru" href="https:\/\/platon\.best\/"/);
  assert.match(indexHtml, /hreflang="uk" href="https:\/\/platon\.best\/"/);
  assert.match(indexHtml, /property="og:see_also" content="https:\/\/story\.platon\.best\/"/);
  assert.doesNotMatch(indexCss, /@import url\(/);

  assert.match(robots, /Sitemap:\s*https:\/\/platon\.best\/sitemap\.xml/);
  assert.match(robots, /User-agent:\s*Google-Extended/);
  assert.match(robots, /User-agent:\s*OAI-SearchBot/);
  assert.match(robots, /User-agent:\s*PerplexityBot/);

  assert.match(sitemap, /<loc>https:\/\/platon\.best\/<\/loc>/);
  assert.match(sitemap, /og-image\.png/);
  assert.doesNotMatch(sitemap, /<loc>https:\/\/quartzee\.dev\/<\/loc>/);
});

test("main.dev index.html JSON-LD parses cleanly and defines unified Person entity", () => {
  const indexHtml = readFileSync(resolve(root, "index.html"), "utf8");
  const match = indexHtml.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
  assert.ok(match, "JSON-LD script block must exist");

  const data = JSON.parse(match[1]);
  const graph = data["@graph"];
  assert.ok(Array.isArray(graph), "@graph must be an array");

  const person = graph.find((n) => n["@id"] === "https://platon.best/#person");
  assert.ok(person, "Person node with @id https://platon.best/#person must exist");
  assert.equal(person.name, "Platon Marynych");
  assert.ok(person.alternateName.includes("Платон Маринич"));
  assert.ok(person.alternateName.includes("Маринич Платон"));
  assert.ok(person.sameAs.includes("https://story.platon.best/"));
  assert.ok(
    person.homeLocation.some((loc) => loc.name === "Kyiv, Ukraine") &&
      person.homeLocation.some((loc) => loc.name === "Chisinau"),
  );

  assert.ok(graph.some((n) => n["@type"] === "ProfilePage"));
  assert.ok(graph.some((n) => n["@type"] === "WebSite"));
  assert.ok(graph.some((n) => n["@type"] === "ItemList"));
  assert.ok(graph.some((n) => n["@type"] === "FAQPage"));
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test main.dev/tests/seo-assets.test.mjs`
Expected: FAIL (matches `quartzee.dev`, missing `icon.svg`, `site.webmanifest`, etc.).

- [ ] **Step 3: Create `main.dev/public/icon.svg` and `main.dev/public/site.webmanifest`**

Create a clean terminal-themed SVG icon (`#0c0d0e` background, `#22c55e` border/accent `>_` / `PM`) and `site.webmanifest` with `name: "Platon Marynych (Платон Маринич)"`, `short_name: "Platon"`, `start_url: "/"`, `theme_color: "#0c0d0e"`, `background_color: "#0c0d0e"`, and `icons` referencing `/icon.svg` and `/og-image.png`.

- [ ] **Step 4: Update `main.dev/public/robots.txt`, `main.dev/public/sitemap.xml`, `main.dev/src/shared/index.ts`, `main.dev/src/index.css`, and `main.dev/index.html`**

- `robots.txt`: `Allow: /` for `*`, `Googlebot`, `Google-Extended`, `Bingbot`, `OAI-SearchBot`, `GPTBot`, `ChatGPT-User`, `PerplexityBot`, `ClaudeBot`, `Applebot`, and `Sitemap: https://platon.best/sitemap.xml`.
- `sitemap.xml`: `https://platon.best/` with `<image:image>` entries for `https://platon.best/og-image.png` and `https://platon.best/cv-preview.png`.
- `src/shared/index.ts`: replace `"https://quartzee.site"` with `"https://platon.best"`.
- `src/index.css`: remove the render-blocking `@import url(...)` on line 1.
- `index.html`:
  - Move the Google Fonts families (`Cinzel`, `JetBrains Mono`, `Orbitron`, `Press Start 2P`, `Space Grotesk`, `Cascadia Code`) into non-blocking `<link rel="stylesheet" ...>` in `<head>`.
  - Update all URLs to `https://platon.best/`, add `<link rel="icon">`, `<link rel="apple-touch-icon">`, `<link rel="manifest">`, `hreflang` (`en`, `ru`, `uk`, `x-default`), `og:image:width`/`height`/`type`, `og:see_also` (`https://story.platon.best/`).
  - Replace JSON-LD `@graph` with complete `Person`, `ProfilePage`, `WebSite`, `ItemList` (experience/projects), and `FAQPage` nodes grounded in spec Section 5.2, plus rich bilingual `<noscript>` fallback linking to `https://story.platon.best/`.

- [ ] **Step 5: Run test to verify it passes**

Run: `node --test main.dev/tests/seo-assets.test.mjs`
Expected: PASS (2/2 tests pass).

- [ ] **Step 6: Commit**

```bash
git add main.dev/public/icon.svg main.dev/public/site.webmanifest main.dev/public/robots.txt main.dev/public/sitemap.xml main.dev/index.html main.dev/src/shared/index.ts main.dev/src/index.css main.dev/tests/seo-assets.test.mjs
git commit -m "feat(main): unify platon.best canonical metadata, JSON-LD graph, and crawler assets"
```

---

### Task 2: Semantic DOM & Crawlability Fixes in `main.dev` Components

**Files:**
- Modify: `main.dev/src/components/layout/AnimatedTitle.tsx`
- Modify: `main.dev/src/components/ui/ChangingText.tsx`
- Modify: `main.dev/src/components/sections/ExperienceSection.tsx`
- Modify: `main.dev/src/components/sections/About.tsx`
- Modify: `main.dev/src/components/sections/Contact.tsx`
- Modify: `main.dev/src/components/sections/SkillsGraph.tsx`
- Modify: `main.dev/src/App.tsx`
- Create: `main.dev/tests/components-seo.test.mjs`

**Interfaces:**
- Consumes: `App.tsx`, `About.tsx`, `ExperienceSection.tsx`, `SkillsGraph.tsx`, `Contact.tsx`, `AnimatedTitle.tsx`, `ChangingText.tsx`.
- Produces: SSR-safe, semantically complete React components ready for Task 3 prerendering (`renderToString(<App />)`).

- [ ] **Step 1: Write the failing test `main.dev/tests/components-seo.test.mjs`**

```js
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");

test("AnimatedTitle preserves Platon Marynych in document.title", () => {
  const src = readFileSync(resolve(root, "src/components/layout/AnimatedTitle.tsx"), "utf8");
  assert.match(src, /Platon Marynych \(Платон Маринич\)/);
  assert.doesNotMatch(src, /document\.title = "quartzee ★ dev"/);
});

test("ChangingText initializes with non-empty primary phrase", () => {
  const src = readFileSync(resolve(root, "src/components/ui/ChangingText.tsx"), "utf8");
  assert.match(src, /useState\((phrases\[0\]|"Full Stack Developer)/);
});

test("ExperienceSection exposes inactive companies in sr-only without duplicating active company", () => {
  const src = readFileSync(resolve(root, "src/components/sections/ExperienceSection.tsx"), "utf8");
  assert.match(src, /sr-only/);
  assert.match(src, /filter\(\(_, idx\) => idx !== activeCompanyIdx\)/);
});

test("About, Contact, SkillsGraph, and App provide semantic landmarks and story.platon.best link", () => {
  const about = readFileSync(resolve(root, "src/components/sections/About.tsx"), "utf8");
  const contact = readFileSync(resolve(root, "src/components/sections/Contact.tsx"), "utf8");
  const skills = readFileSync(resolve(root, "src/components/sections/SkillsGraph.tsx"), "utf8");
  const app = readFileSync(resolve(root, "src/App.tsx"), "utf8");
  const kyivClock = readFileSync(resolve(root, "src/components/widgets/KyivClock.tsx"), "utf8");

  assert.match(about, /Платон Маринич/);
  assert.match(contact, /https:\/\/story\.platon\.best/);
  assert.match(skills, /sr-only/);
  assert.match(app, /<main[\s>]/);
  assert.match(kyivClock, /\[KISHINEV\]/);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test main.dev/tests/components-seo.test.mjs`
Expected: FAIL.

- [ ] **Step 3: Update `AnimatedTitle.tsx`, `ChangingText.tsx`, `ExperienceSection.tsx`, `SkillsGraph.tsx`, `About.tsx`, `Contact.tsx`, and `App.tsx`**

- `AnimatedTitle.tsx`: Keep `SEO_TITLE = "Platon Marynych (Платон Маринич) — Full Stack Engineer | platon.best"` as default/hidden-tab/cleanup title; cycle subtle indicator frames (`● Platon Marynych (Платон Маринич) — Full Stack Engineer`, `○ Platon Marynych (Платон Маринич) — quartzee ★ dev`) only while `document.visibilityState === "visible"` so `Platon Marynych (Платон Маринич)` is always present in `document.title`.
- `ChangingText.tsx`: Initialize `useState(phrases[0])` and start `isDeleting` pause cleanly when visible so initial render has full descriptive copy.
- `ExperienceSection.tsx`: Keep tab UI intact and add `<div className="sr-only" aria-label="Additional career history">` rendering `experiences.filter((_, idx) => idx !== activeCompanyIdx)` with each company's period, role, project names, stack, and achievements.
- `SkillsGraph.tsx`: Add `<ul className="sr-only" aria-label="Technical skills">` listing `initialNodes.map(n => n.label)` so crawlers read clean semantic list items alongside the interactive SVG.
- `About.tsx`: Keep visual `# platon marynych` `<h1>`, include `<span className="sr-only"> — Платон Маринич (Маринич Платон), Full Stack Engineer</span>` inside `<h1>` (or subtitle), and add a compact visible pill/link to `https://story.platon.best/` ("3D Biography ↗").
- `Contact.tsx`: Add direct link card/button to `https://story.platon.best/` (`Interactive 3D Story — story.platon.best`) alongside `platon.best` and social channels.
- `App.tsx`: Wrap the 5-slide container in `<main>` instead of a plain `<div>`.
- Do NOT touch `KyivClock.tsx` (`[KISHINEV]` and symbol name stay intact).

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test main.dev/tests/components-seo.test.mjs`
Expected: PASS (4/4 tests pass).

- [ ] **Step 5: Commit**

```bash
git add main.dev/src/components/layout/AnimatedTitle.tsx main.dev/src/components/ui/ChangingText.tsx main.dev/src/components/sections/ExperienceSection.tsx main.dev/src/components/sections/SkillsGraph.tsx main.dev/src/components/sections/About.tsx main.dev/src/components/sections/Contact.tsx main.dev/src/App.tsx main.dev/tests/components-seo.test.mjs
git commit -m "feat(main): expose full semantic DOM and preserve SEO title across components"
```

---

### Task 3: Build-Time Prerendering Pipeline for `main.dev`

**Files:**
- Create: `main.dev/src/prerender.tsx`
- Create: `main.dev/scripts/prerender.mjs`
- Create: `main.dev/tests/prerender-output.test.mjs`
- Modify: `main.dev/package.json`

**Interfaces:**
- Consumes: `main.dev/src/App.tsx` (from Task 2).
- Produces: `renderAppHtml(): string` in `main.dev/src/prerender.tsx`; post-build injection into `main.dev/dist/index.html`.

- [ ] **Step 1: Write the failing test `main.dev/tests/prerender-output.test.mjs`**

```js
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { createServer } from "vite";

const root = resolve(import.meta.dirname, "..");

test("renderAppHtml prerenders full portfolio markup safely in Node", async () => {
  const vite = await createServer({
    root,
    server: { middlewareMode: true },
    appType: "custom",
    logLevel: "silent",
  });
  try {
    const { renderAppHtml } = await vite.ssrLoadModule("/src/prerender.tsx");
    const html = renderAppHtml();

    assert.match(html, /platon marynych/i);
    assert.match(html, /Платон Маринич/);
    assert.match(html, /Zernote/);
    assert.match(html, /DevelopsToday/);
    assert.match(html, /Ontheproduct/);
    assert.match(html, /Kazaar Fragrances/);
    assert.match(html, /KeyCRM/);
    assert.match(html, /platonmarynych@gmail\.com/);
    assert.match(html, /https:\/\/story\.platon\.best/);
    assert.match(html, /\[KISHINEV\]/);
  } finally {
    await vite.close();
  }
});

test("dist/index.html contains prerendered HTML after build", () => {
  const distHtml = readFileSync(resolve(root, "dist/index.html"), "utf8");
  assert.doesNotMatch(distHtml, /<div id="root"><\/div>/);
  assert.match(distHtml, /<div id="root">[\s\S]*platon marynych[\s\S]*Zernote[\s\S]*DevelopsToday[\s\S]*Ontheproduct[\s\S]*<\/div>/i);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test main.dev/tests/prerender-output.test.mjs`
Expected: FAIL (`src/prerender.tsx` not found).

- [ ] **Step 3: Implement `main.dev/src/prerender.tsx`, `main.dev/scripts/prerender.mjs`, and update `main.dev/package.json`**

- `main.dev/src/prerender.tsx`: exports `renderAppHtml(): string` using `renderToString(<App />)` from `react-dom/server`. Keep `App` SSR-safe (e.g., `useEffect` handles browser APIs like `IntersectionObserver`, `Audio`, `window`, `document`; in case any hook reads `import.meta.env`, Vite SSR handles it cleanly).
- `main.dev/scripts/prerender.mjs`: spins up Vite `createServer({ root, server: { middlewareMode: true }, appType: "custom", logLevel: "silent" })`, calls `renderAppHtml()`, replaces `<div id="root"></div>` in `dist/index.html` with `<div id="root">${html}</div>`, verifies the marker was replaced, and closes Vite cleanly.
- `main.dev/package.json`: update `"build": "vite build && node scripts/prerender.mjs"`.

- [ ] **Step 4: Run `npm run build` in `main.dev` and run tests + lint**

Run: `cd main.dev; npm run build; npm run lint; node --test tests/prerender-output.test.mjs tests/seo-assets.test.mjs tests/components-seo.test.mjs`
Expected: Build succeeds, lint exits 0, all tests PASS.

- [ ] **Step 5: Commit**

```bash
git add main.dev/src/prerender.tsx main.dev/scripts/prerender.mjs main.dev/package.json main.dev/tests/prerender-output.test.mjs
git commit -m "feat(main): add Vite SSR post-build prerendering for dist/index.html"
```

---

### Task 4: Entity Unification, Metadata, OG Image & JSON-LD Upgrade in `story`

**Files:**
- Modify: `story/src/content/types.ts`
- Modify: `story/src/content/story.ts`
- Modify: `story/src/content/index.ts`
- Modify: `story/src/app/layout.tsx`
- Modify: `story/src/app/page.tsx`
- Modify: `story/src/app/opengraph-image.tsx`
- Modify: `story/src/app/robots.ts`
- Modify: `story/src/app/sitemap.ts`
- Create: `story/tests/story-seo.test.mjs`

**Interfaces:**
- Consumes: Canonical `@id: "https://platon.best/#person"` established in Task 1.
- Produces: Unified Next.js metadata, OG card, JSON-LD `@graph`, `robots.txt`, and `sitemap.xml` on `https://story.platon.best`.

- [ ] **Step 1: Write the failing test `story/tests/story-seo.test.mjs`**

```js
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");

test("story content and metadata include full bilingual name and unified entity links", () => {
  const storyTs = readFileSync(resolve(root, "src/content/story.ts"), "utf8");
  const layoutTsx = readFileSync(resolve(root, "src/app/layout.tsx"), "utf8");
  const pageTsx = readFileSync(resolve(root, "src/app/page.tsx"), "utf8");
  const ogTsx = readFileSync(resolve(root, "src/app/opengraph-image.tsx"), "utf8");
  const robotsTs = readFileSync(resolve(root, "src/app/robots.ts"), "utf8");

  assert.match(storyTs, /Platon Marynych/);
  assert.match(storyTs, /Платон Маринич/);
  assert.match(storyTs, /Маринич Платон/);
  assert.match(storyTs, /https:\/\/platon\.best/);
  assert.doesNotMatch(storyTs, /quartzee\.dev/i);

  assert.match(layoutTsx, /alternateLocale/);
  assert.match(layoutTsx, /creator:\s*"@quartzee"/);
  assert.match(layoutTsx, /max-snippet/);

  assert.match(pageTsx, /https:\/\/platon\.best\/#person/);
  assert.match(pageTsx, /ProfilePage/);
  assert.match(pageTsx, /BreadcrumbList/);
  assert.match(pageTsx, /<h1>[\s\S]*Platon Marynych[\s\S]*Платон Маринич/);

  assert.match(ogTsx, /fullName|MARYNYCH/i);
  assert.match(robotsTs, /Google-Extended/);
  assert.match(robotsTs, /OAI-SearchBot/);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test story/tests/story-seo.test.mjs`
Expected: FAIL.

- [ ] **Step 3: Update `story/src/content/types.ts`, `story.ts`, `index.ts`, `layout.tsx`, `page.tsx`, `opengraph-image.tsx`, `robots.ts`, `sitemap.ts`**

- `types.ts` & `story.ts` & `index.ts`: extend `StoryContent["person"]` with `fullName: "Platon Marynych"`, `nativeName: "Платон Маринич"`, `aliases: ["Маринич Платон", "Marynych Platon", "quartzee", "payton-ggg", "Plato"]`, `email: "platonmarynych@gmail.com"`, `locations: ["Kyiv, Ukraine", "Chisinau"]`, `sameAs: [...]`. Update `site.name`, `site.title` (`"Platon Marynych (Платон Маринич) — A Night in the Museum"`), `site.description`, and `site.keywords` to include full name and Ukrainian/Russian forms. Keep `displayName: "PLATON"` for the museum intro/3D aesthetic where intentional, and expose `fullName` in subtitle/metadata/OG.
- `layout.tsx`: add `publisher`, `alternates` (`canonical: "/"` + `languages`), `openGraph.alternateLocale: ["ru_RU", "uk_UA"]`, `twitter.creator: "@quartzee"`, `robots.googleBot` (`max-snippet: -1`, `max-image-preview: "large"`, `max-video-preview: -1`).
- `page.tsx`: emit JSON-LD `@graph` with `Person` (`@id: "https://platon.best/#person"`, `name`, `alternateName`, `sameAs`, `homeLocation`, `award`, `knowsAbout`), `ProfilePage` (`https://story.platon.best/`), `WebSite` (`isPartOf: { "@id": "https://platon.best/#website" }`), and `BreadcrumbList` (`Platon Marynych` -> `Story`), plus `<h1>Platon Marynych (Платон Маринич) — Interactive Biography</h1>` in `sr-only`.
- `opengraph-image.tsx`: render `PERSON.fullName` (`Platon Marynych`) cleanly in the OG card (`alt = SITE.title`) and keep `PERSON.displayName` (`PLATON`) visually balanced.
- `robots.ts`: explicitly allow `*`, `Googlebot`, `Google-Extended`, `OAI-SearchBot`, `GPTBot`, `ChatGPT-User`, `PerplexityBot`, `ClaudeBot`, `Bingbot`.
- `sitemap.ts`: include `lastModified: new Date()` and `changeFrequency: "monthly"`.

- [ ] **Step 4: Run test, lint, and Next.js build in `story`**

Run: `node --test story/tests/story-seo.test.mjs; cd story; npm run lint; npm run build`
Expected: All tests PASS, lint exits 0, `next build` succeeds cleanly.

- [ ] **Step 5: Commit**

```bash
git add story/src/content/types.ts story/src/content/story.ts story/src/content/index.ts story/src/app/layout.tsx story/src/app/page.tsx story/src/app/opengraph-image.tsx story/src/app/robots.ts story/src/app/sitemap.ts story/tests/story-seo.test.mjs
git commit -m "feat(story): unify Platon Marynych entity schema, metadata, OG image, and robots"
```

---

### Task 5: GEO (`llms.txt` & `llms-full.txt`) for Both Sites + Cross-Site Verification

**Files:**
- Create: `main.dev/public/llms.txt`
- Create: `main.dev/public/llms-full.txt`
- Create: `story/public/llms.txt`
- Create: `story/public/llms-full.txt`
- Create: `main.dev/tests/geo-files.test.mjs`

**Interfaces:**
- Consumes: Finalized canonical URLs, JSON-LD `@id`, and verified facts from Tasks 1–4.
- Produces: LLM-readable structured entity dossiers at `https://platon.best/llms.txt`, `https://platon.best/llms-full.txt`, `https://story.platon.best/llms.txt`, `https://story.platon.best/llms-full.txt`.

- [ ] **Step 1: Write the failing test `main.dev/tests/geo-files.test.mjs`**

```js
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const repoRoot = resolve(import.meta.dirname, "../..");

test("llms.txt and llms-full.txt exist on both domains with complete bilingual identity", () => {
  const files = [
    "main.dev/public/llms.txt",
    "main.dev/public/llms-full.txt",
    "story/public/llms.txt",
    "story/public/llms-full.txt",
  ].map((p) => readFileSync(resolve(repoRoot, p), "utf8"));

  for (const content of files) {
    assert.match(content, /^# /);
    assert.match(content, /Platon Marynych/);
    assert.match(content, /Платон Маринич/);
    assert.match(content, /Маринич Платон/);
    assert.match(content, /https:\/\/platon\.best/);
    assert.match(content, /https:\/\/story\.platon\.best/);
    assert.match(content, /https:\/\/github\.com\/payton-ggg/);
    assert.doesNotMatch(content, /quartzee\.dev/i);
    assert.doesNotMatch(content, /quartzee\.site/i);
  }
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test main.dev/tests/geo-files.test.mjs`
Expected: FAIL (`ENOENT`).

- [ ] **Step 3: Author `llms.txt` and `llms-full.txt` in `main.dev/public/` and `story/public/`**

- `llms.txt` follows `llmstxt.org` structure (`# Platon Marynych (Платон Маринич)`, `> summary`, key sections with links to `platon.best`, `story.platon.best`, `llms-full.txt`, GitHub, LinkedIn, Telegram, CV).
- `llms-full.txt` provides the complete, disambiguating EN + RU + UK entity profile: full names & aliases, engineering career (Zernote, DevelopsToday — Kazaar Fragrances & Skiinfo, Ontheproduct — Chrome MV3 & KeyCRM), tech stack, Kyiv & Chisinau locations, sport (Candidate Master of Sport in rowing, Ukraine) and national olympiad / research awards, and official profiles.

- [ ] **Step 4: Run full test suite, lint, and builds across both `main.dev` and `story`**

Run:
```powershell
node --test main.dev/tests/*.test.mjs story/tests/*.test.mjs
cd main.dev; npm run lint; npm run build
cd ..\story; npm run lint; npm run build
```
Expected: All tests PASS, both linters pass, both builds succeed, and `main.dev/dist/llms.txt` + `main.dev/dist/llms-full.txt` + `main.dev/dist/index.html` are verified.

- [ ] **Step 5: Commit**

```bash
git add main.dev/public/llms.txt main.dev/public/llms-full.txt story/public/llms.txt story/public/llms-full.txt main.dev/tests/geo-files.test.mjs
git commit -m "feat(geo): add bilingual llms.txt and llms-full.txt across platon.best and story"
```

# Design Doc: Full SEO & GEO Entity Optimization for Platon Marynych (`platon.best` + `story.platon.best`)

**Date:** 2026-12-16  
**Scope:** Both workspace apps — `main.dev` (`https://platon.best`) and `story` (`https://story.platon.best`)

---

## 1. Intent & Why

The user wants maximum technical SEO and GEO (Generative Engine Optimization — how Google Search, Google Knowledge Graph, and AI search assistants like Gemini identify and disambiguate entities) so that searching for **"Маринич Платон"**, **"Платон Маринич"**, or **"Platon Marynych"** reliably resolves to him as the primary, authoritative person rather than losing to namesakes or burying his identity behind the alias `quartzee`.

Right now, the codebase actively undermines this goal:
- **Dead-domain canonical conflict:** `main.dev/index.html` sets `<link rel="canonical">`, `og:url`, `twitter:url`, and JSON-LD `@id` to `https://quartzee.dev/`, which the user **no longer owns**. `main.dev/public/robots.txt` points to `https://platon.best/sitemap.xml`, while `main.dev/public/sitemap.xml` mixes both `quartzee.dev` and `platon.best`, and `main.dev/src/shared/index.ts` references `https://quartzee.site`.
- **Disconnected `story.platon.best` entity:** `story/src/content/story.ts` only uses the first name `"Platon"` (`Marynych` / `Маринич` never appear anywhere in `story/`), and its JSON-LD lacks `@id` linking to the canonical person entity, `alternateName`, `sameAs`, `ProfilePage`, or breadcrumbs back to `platon.best`.
- **Client-side JS SEO traps in `main.dev`:**
  - `AnimatedTitle.tsx` overwrites `document.title` with a scrolling `" quartzee ★ dev    "` string on mount, causing JS-executing crawlers (Googlebot) to index the nickname instead of `Platon Marynych (Платон Маринич)`.
  - `ExperienceSection.tsx` only mounts the currently selected company tab, hiding DevelopsToday and Ontheproduct projects from the DOM on initial render.
  - `ChangingText.tsx` initializes to `""` before an intersection timer fires, leaving the hero subtitle blank at initial paint/prerender.
  - `main.dev` is a Vite SPA shipping an empty `<div id="root"></div>` to non-JS crawlers and AI fetchers (with only a minimal `<noscript>` fallback).
- **Missing GEO & technical assets:** No `llms.txt` / `llms-full.txt`, no favicon/icon or `site.webmanifest` in `main.dev/public`, no AI crawler rules in `robots.txt`, and no link from `platon.best` to `story.platon.best`.

---

## 2. Goals, Non-Goals, Anti-Goals

### Goals
1. **Unify domain & entity identity on `https://platon.best` and `https://story.platon.best`**, purging all references to the unowned `quartzee.dev` (and unused `quartzee.site`).
2. **Establish a single, disambiguating Schema.org entity graph** (`@id: "https://platon.best/#person"`) shared across both sites with multilingual `alternateName` (`Платон Маринич`, `Маринич Платон`, `Platon Marynych`, `Marynych Platon`, `quartzee`, `payton-ggg`, `Plato`), `ProfilePage`, `WebSite`, `ItemList`, `FAQPage`, `BreadcrumbList`, and verified `sameAs` links.
3. **Make `main.dev` 100% crawlable without losing its visual design or interactivity:** build-time prerendered HTML inside `dist/index.html`, all experience companies/projects present in semantic DOM, intact SEO `<title>` for crawlers, and static initial hero tagline.
4. **Add GEO (AI search / LLM grounding) files** (`llms.txt`, `llms-full.txt`, explicit AI bot allowances in `robots.txt`) on both `platon.best` and `story.platon.best` in English, Russian, and Ukrainian.
5. **Cross-link `platon.best` ↔ `story.platon.best`** and infuse `story` metadata, OG image, JSON-LD, and `sr-only` copy with `Platon Marynych` / `Платон Маринич`.
6. **Provide an honest off-site authority roadmap** (Google Search Console, reciprocal `sameAs` backlinks, profiles/publications) after implementation, explaining what on-site code achieves vs. external Knowledge Graph signals required to dominate namesake queries in Gemini.

### Non-Goals
- Rewriting `main.dev` from Vite/React into Next.js or changing its visual layout, color palette, or 5-slide fullpage UX.
- Creating fake/spammy backlinks, cloaking (serving completely different content to bots vs. users), or stuffing hidden keyword spam.
- Inventing biographical facts not grounded in the repository or user-provided facts.

### Anti-Goals
- Breaking React hydration or causing console errors/flicker when client JS mounts over prerendered HTML.
- Leaving `quartzee.dev` anywhere in canonicals, sitemaps, robots, or `@id`s.
- Overwriting `<title>` with `quartzee ★ dev` in a way that strips `Platon Marynych (Платон Маринич)` from Google's rendered title.

---

## 3. Constraints

- **Owned domains:** Only `https://platon.best` (root app: `main.dev`) and `https://story.platon.best` (Next.js app: `story`). `quartzee.dev` is no longer owned.
- **Languages:** Target queries are Russian (`маринич платон`, `платон маринич`), Ukrainian (`Платон Маринич`), and English (`Platon Marynych`, `Marynych Platon`). Site UI stays in English, while metadata, JSON-LD, `llms.txt`, and accessible semantic copy cover EN + RU + UK cleanly.
- **Verified identity & links in repo:**
  - Name: `Platon Marynych` / `Платон Маринич` / `Маринич Платон`
  - Handles: `quartzee`, `payton-ggg`, `Plato`
  - Email: `platonmarynych@gmail.com`
  - Location: `Kyiv, Ukraine` and `Chisinau` (`UTC+2`). Keep `[KISHINEV]` in `KyivClock.tsx` and keep the component name `KyivClock` unchanged (as explicitly requested by the user); preserve `Kyiv, Chisinau` in keywords and reconcile both locations in structured data and `llms.txt` so pre-rendered HTML and JSON-LD stay consistent.
  - Profiles: `https://github.com/payton-ggg`, `https://www.linkedin.com/in/marynych-platon-0b0407291/`, `https://t.me/quartzee`, `https://t.me/PhilosophDiferent`, Google Drive CV link in `CVFolder.tsx`.
  - Career & Achievements: Zernote, DevelopsToday (Kazaar Fragrances, Skiinfo), Ontheproduct (Chrome MV3 Extension, KeyCRM); Candidate Master of Sport in rowing (Ukraine, top 15 juniors 500m), Ukrainian national programming olympiad participant & national-level research papers.
- **Build toolchains:** `main.dev` uses Vite 5 + React 18 + TypeScript + Tailwind CSS; `story` uses Next.js 16.5 + React 19 + TypeScript.

---

## 4. Approaches Considered

### Approach 1: Maximum Technical SEO & GEO Inside Current Stacks (Selected)
Keep `main.dev` on Vite/React and `story` on Next.js; unify everything around `platon.best` + `story.platon.best`, add build-time prerendering for `main.dev`, expose all experience/skills semantically in DOM, fix `AnimatedTitle`, unify JSON-LD `@id` across both apps, and add `llms.txt` / `llms-full.txt`, icons, manifests, and cross-links.
- **Trade-offs:** Preserves all existing animations, audio/weather widgets, and Next.js 3D museum intact with zero migration risk, while giving both traditional crawlers and LLM bots full static HTML + structured data. Trade-off is that `main.dev` remains a single-URL SPA (`https://platon.best/`) rather than having separate `/ru` or `/cv` routes.

### Approach 2: Migrate `main.dev` from Vite to Next.js Multi-Page SSG (Rejected)
Rewrite `main.dev` into Next.js with dedicated `/`, `/ru`, `/experience` routes.
- **Why rejected:** High risk of regressions in fullpage scroll, custom widgets, and build setup; unnecessary complexity when build-time prerendering in Vite + existing Next.js `story.platon.best` already deliver full SSR/static HTML.

### Approach 3: Surface-Level Meta Tag Edits Only (Rejected)
Only replace `quartzee.dev` with `platon.best` in `index.html`, `robots.txt`, and `sitemap.xml`.
- **Why rejected:** Leaves `AnimatedTitle` overwriting `<title>`, hides 2 of 3 companies in `ExperienceSection`, leaves `main.dev` empty without JS, and leaves `story.platon.best` detached from `Platon Marynych` / `Платон Маринич`.

---

## 5. Architecture & Detailed Design

### 5.1 Canonical Domain & Asset Cleanup (`main.dev`)
1. **`main.dev/index.html`:**
   - Replace every `https://quartzee.dev` URL with `https://platon.best`.
   - Optimize `<title>` (concise, entity-first, ~60–70 chars): e.g. `Platon Marynych (Платон Маринич) — Full Stack Engineer | platon.best`.
   - Refine `<meta name="description">` (~155 chars) with primary name, bilingual disambiguation, role, stack, and Kyiv/Ukraine context.
   - Add `<link rel="icon" type="image/svg+xml" href="/icon.svg" />`, `<link rel="apple-touch-icon" href="/og-image.png" />`, `<link rel="manifest" href="/site.webmanifest" />`.
   - Add `og:image:width` (`1200`), `og:image:height` (`630`), `og:image:type` (`image/png`), `og:see_also` (`https://story.platon.best/`).
   - Add `<link rel="alternate" hreflang="en" href="https://platon.best/" />`, `hreflang="ru"`, `hreflang="uk"`, `hreflang="x-default"` (self-referencing canonical language signals for multilingual queries on the single URL).
   - Remove unused/dead `quartzee.dev` mentions everywhere; clean `main.dev/src/shared/index.ts` (update fallback or remove dead `quartzee.site` reference if unused).
2. **`main.dev/public/icon.svg` & `main.dev/public/site.webmanifest`:**
   - Create clean terminal-themed SVG favicon (`PM` / `>_` in `#0c0d0e` + `#22c55e`) and `site.webmanifest` referencing `https://platon.best/`.
3. **`main.dev/public/robots.txt`:**
   - Allow `/` for `*` and explicitly allow `Googlebot`, `Google-Extended`, `Bingbot`, `OAI-SearchBot`, `GPTBot`, `ChatGPT-User`, `PerplexityBot`, `ClaudeBot`, `Applebot`.
   - Set `Sitemap: https://platon.best/sitemap.xml`.
4. **`main.dev/public/sitemap.xml`:**
   - Remove `https://quartzee.dev/`. Keep ONLY `https://platon.best/` (plus image annotations `<image:image>` for `https://platon.best/og-image.png` and `https://platon.best/cv-preview.png` so Google Images associates photos with `Platon Marynych` / `Платон Маринич`). Remove `story.platon.best` from `platon.best/sitemap.xml` (cross-origin URLs in sitemaps are invalid unless verified, and `story.platon.best` already has its own `sitemap.xml`).

### 5.2 Unified Entity Graph (JSON-LD) on `platon.best` and `story.platon.best`
Use a shared JSON-LD schema module / structure with consistent `@id`s:
- `https://platon.best/#person` (`@type: "Person"`):
  - `name`: `"Platon Marynych"`
  - `alternateName`: `["Платон Маринич", "Маринич Платон", "Marynych Platon", "quartzee", "payton-ggg", "Plato"]`
  - `givenName`: `"Platon"`, `familyName`: `"Marynych"`
  - `jobTitle`: `"Full Stack Engineer"`
  - `description`: Concise, disambiguating bio covering software engineering (React, Next.js, TypeScript, Go, NestJS, PostgreSQL, GCP), Zernote / DevelopsToday / Ontheproduct, Ukraine (Kyiv), national programming olympiad winner, Candidate Master of Sport in rowing.
  - `url`: `"https://platon.best"`
  - `mainEntityOfPage`: `{ "@id": "https://platon.best/#profilepage" }`
  - `image`: `{ "@type": "ImageObject", "url": "https://platon.best/og-image.png", "width": 1200, "height": 630 }`
  - `email`: `"mailto:platonmarynych@gmail.com"`
  - `homeLocation`: `[{ "@type": "Place", "name": "Kyiv, Ukraine" }, { "@type": "Place", "name": "Chisinau" }]`
  - `nationality`: `{ "@type": "Country", "name": "Ukraine" }`
  - `sameAs`: `["https://story.platon.best/", "https://github.com/payton-ggg", "https://www.linkedin.com/in/marynych-platon-0b0407291/", "https://t.me/quartzee", "https://t.me/PhilosophDiferent", "https://drive.google.com/file/d/1G_JEO9ode-_t6RzfodpLJH1BRONJwuMN/view?usp=sharing"]`
  - `worksFor`: `{ "@type": "Organization", "name": "Zernote" }`
  - `knowsAbout`: Technical stack & domains (React, Next.js, TypeScript, Go, NestJS, PostgreSQL, MongoDB, Docker, GCP, Chrome MV3, WebSockets, AI CRM).
  - `award`: `["Candidate Master of Sport in Rowing (Ukraine)", "National Programming Olympiad & National Research Paper Awards (Ukraine)"]`
- `https://platon.best/#profilepage` (`@type: "ProfilePage"`):
  - `url`: `"https://platon.best/"`, `mainEntity`: `{ "@id": "https://platon.best/#person" }`, `inLanguage`: `["en", "ru", "uk"]`.
- `https://platon.best/#website` (`@type: "WebSite"`):
  - `url`: `"https://platon.best/"`, `name`: `"Platon Marynych (Платон Маринич) — Full Stack Engineer"`, `publisher`: `{ "@id": "https://platon.best/#person" }`.
- `https://platon.best/#experience` (`@type: "ItemList"`):
  - Structured list of career roles & projects (Zernote, Kazaar Fragrances, Skiinfo, Chrome MV3 Extension, KeyCRM) so structured-data parsers extract projects directly.
- `https://platon.best/#faq` (`@type: "FAQPage"`):
  - Concise factual Q&A in English + Russian/Ukrainian covering who Platon Marynych (Платон Маринич) is, his tech stack and projects, and his official links (`platon.best`, `story.platon.best`, GitHub, LinkedIn, Telegram) — high-signal for AI/LLM grounding.

### 5.3 Making `main.dev` Fully Crawl-Friendly Without Visual Regressions
1. **`AnimatedTitle.tsx`:**
   - Preserve the SEO `<title>` (`Platon Marynych (Платон Маринич) — Full Stack Engineer | platon.best`) at load and on unmount/blur, OR animate a subtle indicator prefix (`● Platon Marynych (Платон Маринич) — quartzee ★ dev`) without ever stripping `Platon Marynych (Платон Маринич)` from `document.title`. (Default recommendation: scroll/toggle only a short status prefix or marquee that always keeps `Platon Marynych (Платон Маринич)` intact, and pause/restore full SEO title when `document.hidden` is true.)
2. **`ChangingText.tsx`:**
   - Initialize `currentText` to `phrases[0]` (or render `phrases[0]` visibly on initial mount / inside a static accessible tag) before cycling starts, so initial HTML and first paint contain the core summary (`Full Stack Developer with 3+ years building production-grade web systems.`).
3. **`ExperienceSection.tsx`:**
   - Render all 3 companies (`Zernote`, `DevelopsToday`, `Ontheproduct`) and their projects in the DOM, toggling inactive companies via `hidden` / CSS (`hidden` or `sr-only` / `aria-hidden` vs. clean CSS visibility) — specifically: render active company visually as today, and keep non-active companies in a `<div className="sr-only">` semantic summary (or `hidden` panel with `aria-hidden` avoided so screen readers and Googlebot read all 3 companies without duplicating the active one). Even cleaner: render the full career timeline inside `<div className="sr-only">` for inactive tabs ONLY, so screen readers and DOM crawlers read each company exactly once without cluttering or breaking the interactive tab layout.
4. **`About.tsx` & `Contact.tsx` cross-linking & semantics:**
   - Ensure `<h1>` in `About.tsx` clearly includes `Platon Marynych` (preserving visual `# platon marynych` styling, plus `title` / accessible bilingual subtitle or `sr-only` `Платон Маринич — Full Stack Engineer`).
   - Add a direct, visible link in `Contact.tsx` (and `About.tsx` or `CVFolder`) to `https://story.platon.best/` (`Interactive 3D Biography — story.platon.best`), replacing any self-referential `platon.best` "external" oddity cleanly while reinforcing `platon.best` ↔ `story.platon.best`.
   - Use semantic `<main>` wrapping the slides and `<article>` / `<section>` landmarks.
5. **Build-time Prerender in `main.dev`:**
   - Add a deterministic post-build prerender step (e.g., `main.dev/scripts/prerender.mjs` hooked into `npm run build` in `package.json`, or a Vite `closeBundle` plugin) that runs after `vite build`:
     - Uses Node + Vite SSR (`vite.ssrLoadModule` or `react-dom/server` `renderToStaticMarkup`) OR renders `<App />` safely with minimal DOM globals stubbed (if `renderToString(<App />)` hits browser APIs like `window`/`IntersectionObserver`/`Audio`, provide minimal safe stubs or extract a pure `<PrerenderShell />` / safe guards in hooks so `<App />` itself renders cleanly in Node!).
     - Injects the rendered HTML into `<div id="root">...</div>` inside `main.dev/dist/index.html`, plus upgrades `<noscript>` with full bilingual entity text.
     - Note: Using `createRoot(document.getElementById('root')!).render(...)` in `main.tsx` cleanly replaces prerendered markup on client mount without React hydration mismatch warnings from dynamic `KyivClock` / `VisitorCounter` / `useWeather` hooks — while bots without JS (including GPTBot, ClaudeBot, PerplexityBot, curl, and initial Googlebot HTML fetch) receive the complete rendered portfolio HTML immediately.
6. **`main.dev/src/index.css`:**
   - Remove redundant render-blocking `@import url(...)` if fonts are loaded via `<link>` in `index.html`, or move those font families into `<link rel="stylesheet">` with `display=swap` in `index.html` for faster FCP/LCP.

### 5.4 `story.platon.best` (`story/`) Entity & SEO Upgrade
1. **`story/src/content/story.ts` & `story/src/content/types.ts`:**
   - Update `STORY.person` to include `fullName: "Platon Marynych"`, `nativeName: "Платон Маринич"`, `aliases: ["Маринич Платон", "Marynych Platon", "quartzee", "payton-ggg", "Plato"]`.
   - Update `STORY.site.name`, `STORY.site.title` (`"Platon Marynych (Платон Маринич) — A Night in the Museum | story.platon.best"`), `STORY.site.description` (explicitly naming `Platon Marynych (Платон Маринич)`, linking to `platon.best`, mentioning sport/olympiads/engineering), and `STORY.site.keywords` (include `Platon Marynych`, `Платон Маринич`, `Маринич Платон`, `quartzee`, `platon.best`, `Ukraine`).
2. **`story/src/app/layout.tsx`:**
   - Expand `metadata`: `authors`, `creator`, `publisher`, `alternates.canonical`, `openGraph` (with explicit `images` & `profile`/`website` details), `twitter` (`creator: "@quartzee"`, `title`, `description`), `robots` (`max-snippet: -1`, `max-image-preview: "large"`, `max-video-preview: -1`).
3. **`story/src/app/page.tsx`:**
   - Upgrade JSON-LD `@graph` to include:
     - `Person` (`@id: "https://platon.best/#person"`, full `name`, `alternateName`, `sameAs`, `award`, `knowsAbout`, `url: "https://platon.best"`).
     - `WebSite` / `ProfilePage` for `https://story.platon.best/` with `about` & `author` referencing `{ "@id": "https://platon.best/#person" }`, `isPartOf: { "@id": "https://platon.best/#website" }`.
     - `BreadcrumbList` (`Platon Marynych — platon.best` → `Story — story.platon.best`).
   - Enhance the `<section className="sr-only">` semantic summary with explicit `<h1>Platon Marynych (Платон Маринич) — Interactive Biography</h1>`, RU/UK/EN context, and canonical link back to `https://platon.best/`.
4. **`story/src/app/opengraph-image.tsx`:**
   - Include `MARYNYCH` / `Platon Marynych` cleanly in the OG card visual (keeping the classical museum aesthetic) and update `alt` to include `Platon Marynych (Платон Маринич)`.
5. **`story/src/app/robots.ts` & `story/src/app/sitemap.ts`:**
   - Explicitly allow search & AI crawlers in `robots.ts`; ensure `sitemap.ts` includes `lastModified` and clean priorities.

### 5.5 GEO (`llms.txt` & `llms-full.txt`) on Both Domains
Create `/public/llms.txt` and `/public/llms-full.txt` in both `main.dev/public/` and `story/public/` following the `llmstxt.org` Markdown specification:
- `llms.txt`: concise structured summary (who Platon Marynych / Платон Маринич is, disambiguation from namesakes, canonical URLs `https://platon.best/` and `https://story.platon.best/`, core stack, roles, official handles, links to `llms-full.txt`).
- `llms-full.txt`: complete structured bilingual dossier (EN + RU/UK) covering career timeline, projects, achievements (rowing CMS, national olympiads/research papers), verified URLs, and contact channels.

---

## 6. What's Left to the Builder

- Exact JSX/CSS details for keeping `ExperienceSection` screen-reader/bot accessible without changing tab visuals.
- Exact Node SSR stubbing or Vite build-plugin wiring in `main.dev/scripts/prerender.mjs` so `npm run build` succeeds cleanly on Windows/Linux and outputs populated HTML in `dist/index.html`.
- Verification commands: `npm run lint`, `npm run build` in both `main.dev` and `story`, inspecting generated `dist/index.html` and `.next` output, and validating JSON-LD syntax.

---

## 7. Off-Site Authority Roadmap (Post-Implementation Deliverable)

Because Google Knowledge Graph and Gemini disambiguation require third-party corroboration beyond on-site HTML/JSON-LD, the final response will include an actionable checklist for the user:
1. Verify `platon.best` and `story.platon.best` in **Google Search Console** & **Bing Webmaster Tools** and submit sitemaps + request indexing; remove/don't reference `quartzee.dev`.
2. Add **reciprocal links** (`https://platon.best` and full name `"Platon Marynych / Платон Маринич"`) on every `sameAs` profile: GitHub bio + `payton-ggg` profile `README.md`, LinkedIn headline/website, Telegram bio/channel pinned post (`@quartzee`, `@PhilosophDiferent`).
3. Publish/associate technical content or profiles under the exact full name (`Платон Маринич` / `Platon Marynych`) on authoritative developer platforms (DOU, Habr, Dev.to, Medium, Clutch/Djinni, Crunchbase/ProductHunt if relevant).

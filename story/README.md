# story.platon.best

A 3D, scroll-driven story of Platon's life in three acts (see
[CONCEPT.md](./CONCEPT.md)):

1. **The Temple.** A white marble tholos with a bust of Plato.
2. **The Ascent.** The camera climbs a column into the sky. The columns burst
   apart and the white fades to night.
3. **The Cosmos.** Four monochrome planets, one per theme of life: Sport,
   School, Code and Business. Each stop on a planet is a chapter with a photo
   and a short text. At the end the camera pulls back to a map of every
   chapter, with a way back to [platon.best](https://platon.best).

> **Status: first full pass.** All texts and photos are placeholders. The bust
> is a placeholder head scan.

## Stack

| | |
|---|---|
| Framework | Next.js (App Router) + TypeScript |
| 3D | three.js via React Three Fiber + drei |
| Post FX | @react-three/postprocessing (bloom, grain, vignette) |
| Scroll | Lenis (smooth scroll), mapped onto a camera spline |
| State | zustand |
| Sound | Web Audio, synthesized at runtime (no audio files) |
| Type | Cormorant Garamond + Inter (next/font) |
| Styling | Tailwind CSS v4 + plain CSS for the HUD and cards |

## Run

```bash
cd story
npm install
npm run dev
```

Add `?nofx` to the URL to turn off post-processing while debugging.

## Adding real content

Everything about you is in **one file: `src/content/story.ts`**. It holds the
name, links, SEO, every text on screen, and the planets and chapters.

- **Texts and photos:** edit the `worlds` list there. Put photos in
  `public/photos/` and set `photo: "/photos/<file>.jpg"` on a chapter
  (portrait, 4:5). `lat` / `lon` place the photo on its planet. Longitude 0
  faces the sun, so keep it within about ±60°. The camera finds its own way
  there.
- **Bust:** put a GLB at `public/models/plato.glb` and point `BUST_MODEL` in
  `src/components/scene/Bust.tsx` at it. The model is scaled automatically.
  The marble material is applied on top. The current placeholder is the Lee
  Perry-Smith head scan (CC BY 3.0, Infinite-Realities).

## How it works

Rendering: the page, the HUD and all texts are **server components**,
prerendered as static HTML. The client parts are small:

- `Scene`: the WebGL scene;
- `StoryDriver`: Lenis scroll;
- `FlyTo`, `SoundToggle`, `ProgressCount`: buttons and the progress counter.

`StoryDriver` mirrors the story state onto `<html>`: `data-theme`,
`data-intro`, `data-bridge`, `data-overview` and `--progress`. The HUD reacts
to these through plain CSS.

- **`src/lib/path.ts`**: builds the camera keyframes for the temple, column,
  ascent and sky, then for each planet: approach, two passes per chapter,
  and departure, ending on the overview. Positions follow a Catmull-Rom
  spline. Scroll maps onto it with a Hermite ease, so the camera slows at
  stops. View directions are blended between keyframes. A per-keyframe roll
  gives the dutch angles. It also exports the phase functions used
  everywhere: `darkness`, `scatter` and chapter visibility.
- **`src/components/scene/CameraRig.tsx`**: follows the path and adds sway,
  mouse parallax and an FOV kick at speed.
- **`Temple.tsx`, `Bust.tsx`, `marble.ts`**:
  - the fluted columns with entasis;
  - the procedural marble texture;
  - the column burst at the top of the ascent.
- **`Worlds.tsx`, `materials.ts`**:
  - the planet shader: noise relief, craters, bands, hard terminator;
  - the photo prints with their 3D cards;
  - the projection of the map labels.
- **`Atmosphere.tsx`**: fades the sky, fog and light from day to night.
- **`src/components/ui/`**: HUD, chapter cards, map labels, and the intro,
  quote and outro overlays.

## Deploy (Vercel)

1. Vercel → *Add New Project* → import this repo → **Root Directory: `story`**.
2. Project → *Settings → Domains* → add `story.platon.best`.
3. At the DNS provider of `platon.best`, add `CNAME story → cname.vercel-dns.com`.

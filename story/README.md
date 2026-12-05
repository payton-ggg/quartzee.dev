# story.platon.best

A 3D, scroll-driven story of Platon's life in three acts (see
[CONCEPT.md](./CONCEPT.md)):

1. **The Temple.** A white marble tholos. The camera tours the philosophers
   (Socrates, the statues of the Academy, Aristotle), each with a caption,
   then comes back to the bust of Plato.
2. **The Wormhole.** The bust shatters and Plato forms whole from the shards.
   He lifts off and floats weightless up an endless marble colonnade, with
   photos flashing past on its walls. At the top the tunnel bursts apart into
   black space. The columns burst
   apart and the white fades to night.
3. **The Cosmos.** Four monochrome planets, one per theme of life: Sport,
   School, Code and Business. Each stop on a planet is a chapter with a photo
   and a short text. At the end the camera pulls back to a map of every
   chapter, with a way back to [platon.best](https://platon.best).

> **Status:** all texts and photos are placeholders.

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

- **Tour captions:** `copy.tour` in the same file (quote, source, and which
  side of the screen).
- **Texts and photos:** edit the `worlds` list there. Put photos in
  `public/photos/` and set `photo: "/photos/<file>.jpg"` on a chapter
  (portrait, 4:5). `lat` / `lon` place the photo on its planet. Longitude 0
  faces the sun, so keep it within about ±60°. The camera finds its own way
  there.
- **Tunnel photos:** the `tunnel` list in the same file, bottom to top. Set
  `src: "/photos/<file>.jpg"` on each (portrait, 4:5).
- **Sculptures:** the layout (which statue stands where, how tall) is
  `STATUES` in `src/lib/temple.ts`. The models live in `public/models/`.

## 3D models

All sculptures are museum and photogrammetry scans from Sketchfab. They were
decimated to 12–60k triangles and compressed (meshopt). Their textures are
removed: every scan wears the same procedural marble. Credits (also listed in
`src/content/credits.ts`, shown in the page's text version):

| File | Model | Author | Licence |
|---|---|---|---|
| plato.glb | [Plato / Platon](https://sketchfab.com/3d-models/plato-platon-a1329338f74045a3b9b84eb18a6111c0) | rjordanb2026 | CC BY 4.0 |
| plato_full.glb | [Sophocles](https://sketchfab.com/3d-models/sophocles-7b83896720aa403fbfbb902f138624f7) (Lateran type, flies as Plato; base cut off) | Silas Merlin | CC BY 4.0 |
| socrates.glb | [Bust of the Ancient Greek Philosopher Socrates](https://sketchfab.com/3d-models/bust-of-the-ancient-greek-philosopher-socrates-34d7fd9ffa954e2e81a8f14a9bb51c91) | nikolettarok | CC BY 4.0 |
| aristotle.glb | [Aristoteles2](https://sketchfab.com/3d-models/aristoteles2-f165888bc1e94b32aa7b6d62ebd0d210) | edioudi | CC BY 4.0 |
| discobolus.glb | [Discobolus (The Discus Thrower)](https://sketchfab.com/3d-models/discobolus-the-discus-thrower-50f50abf45414ad8a658325df7a5fcb3) | SMK – National Gallery of Denmark | CC0 |
| thalia.glb | [Statue of the Muse Thalia](https://sketchfab.com/3d-models/statue-of-the-muse-thalia-ad93cfbdac2e4b83b860c065aecc2606) | Oneironauticus | CC BY 4.0 |
| caryatid.glb | [Caryatid – Ancient Greece Collection](https://sketchfab.com/3d-models/caryatid-ancient-greece-collection-fc0ac58d0ab14c3a939da89063f8f57e) | 3Dystopia | CC BY 4.0 |
| column.glb | [Ionic Column](https://sketchfab.com/3d-models/ionic-column-6fee7dacef6e4ed0bd9935d8d347ac60) | Laetitia Irata | CC BY 4.0 |

## Planet maps

`public/planets/` holds surface maps from
[Solar System Scope](https://www.solarsystemscope.com/textures/) (CC BY 4.0),
converted to grey and WebP: the Moon (Sport), Mercury (School), Saturn and
its ring (Code), Mars (Business). A world's map is `surface.map` in
`src/content/story.ts`.

## How it works

Rendering: the page, the HUD and all texts are **server components**,
prerendered as static HTML. The client parts are small:

- `Scene`: the WebGL scene;
- `StoryDriver`: Lenis scroll;
- `FlyTo`, `SoundToggle`, `ProgressCount`: buttons and the progress counter.

`StoryDriver` mirrors the story state onto `<html>`: `data-theme`,
`data-intro`, `data-bridge`, `data-overview` and `--progress`. The HUD reacts
to these through plain CSS.

- **`src/lib/path.ts`**: builds the camera keyframes for the temple tour,
  ascent and sky, then for each planet: approach, two passes per chapter,
  and departure, ending on the overview. Positions follow a Catmull-Rom
  spline. Scroll maps onto it with a Hermite ease, so the camera slows at
  stops. View directions are blended between keyframes. A per-keyframe roll
  gives the dutch angles. It also exports the phase functions used
  everywhere: `darkness`, `scatter` and chapter visibility.
- **`src/components/scene/CameraRig.tsx`**: follows the path and adds sway,
  mouse parallax and an FOV kick at speed.
- **`Temple.tsx`, `Statues.tsx`, `marble.ts`**:
  - the scanned columns and sculptures;
  - the procedural marble, projected triplanar onto the scans.
- **`shards.ts`, `FlyingPlato.tsx`, `Tunnel.tsx`**: the wormhole.
  - The bust is split into shards that a vertex shader flies apart; the full
    Plato runs the same effect backwards to form.
  - He then floats ahead of the camera, facing it.
  - The tunnel is instanced storeys of columns, each turned a little (a
    spiral), with the photos. It builds up from the temple and bursts at the top.
- **`Warp.tsx`**: star streaks for the flight between worlds.
- **`Worlds.tsx`, `materials.ts`**:
  - the planet shader: real surface maps, relief, hard terminator;
  - Saturn's rings, with the planet's shadow across them;
  - the photo prints with their 3D cards;
  - the projection of the map labels.
- **`Atmosphere.tsx`**: fades the sky, fog and light from day to night.
- **`src/components/ui/`**: HUD, chapter cards, map labels, and the intro,
  quote and outro overlays.

## Deploy (Vercel)

1. Vercel → *Add New Project* → import this repo → **Root Directory: `story`**.
2. Project → *Settings → Domains* → add `story.platon.best`.
3. At the DNS provider of `platon.best`, add `CNAME story → cname.vercel-dns.com`.

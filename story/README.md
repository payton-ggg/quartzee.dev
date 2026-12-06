# story.platon.best

A 3D, scroll-driven story of Platon's life in three acts (see
[CONCEPT.md](./CONCEPT.md)):

1. **The Rotunda.** A domed hall of the philosophers at night, lit by fire in
   braziers and a beam of moonlight from the oculus onto the bust of Plato.
   The camera stops at each philosopher (Socrates, the door of the Academy,
   Aristotle), level and square on, each with a caption, then comes back to
   Plato.
2. **The Colonnade.** The bust shatters and Plato forms whole from the shards.
   He lifts off and floats weightless up an endless marble colonnade, with
   photos flashing past on its walls. At the top the colonnade opens and
   crumbles away into the dusk, and Plato flies off over the mountains.
3. **The City.** An ancient city on the plain below, one place per theme of
   life: the Agora (Sport), the Stoa (School), the theatre (Code) and the
   Acropolis (Business). Each chapter is a photo on a marble stele with a short
   text, and the camera stops at it. Night falls place by place: lamplit
   windows, torches by the photos, stars. At the end the camera rises to a map
   of the whole city, with a way back to [platon.best](https://platon.best).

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
name, links, SEO, every text on screen, and the places and chapters.

- **Tour captions:** `copy.tour` in the same file (quote, source, and which
  side of the screen).
- **Texts and photos:** edit the `worlds` list there. Put photos in
  `public/photos/` and set `photo: "/photos/<file>.jpg"` on a chapter
  (portrait, 4:5). Each part of life has its `place` in the city; up to three
  chapters fit a place (their spots are `PLACE_FRAMES` in `src/lib/city.ts`).
  The camera finds its own way there.
- **Tunnel photos:** the `tunnel` list in the same file, bottom to top. Set
  `src: "/photos/<file>.jpg"` on each (portrait, 4:5).
- **The hall:** built and baked in Blender, see [blender/README.md](./blender/README.md).
  The layout the scene and the camera need (fires, statues, Plato) comes
  from the bake in `src/lib/hall.json`, read by `src/lib/temple.ts`.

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
| hall/frieze (baked) | [Cavalcade – Parthenon Marbles](https://sketchfab.com/3d-models/ad5cebb387134ff6b73a7697294a3149) | danielpett | CC BY 4.0 |

The stone of the hall is from [Poly Haven](https://polyhaven.com) (`marble_01`,
`beige_wall_001`, `floor_tiles_02`; CC0).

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
  the tunnel and the way out, then for each place: a wide shot and two
  passes per chapter, ending on the overview. Positions follow a Catmull-Rom
  spline. Scroll maps onto it with a Hermite ease. Keyframes can be **stops**:
  the frame holds, level, for a few turns of the wheel, and a scroll that
  comes to rest nearby settles into it (`StoryDriver`). It also exports the
  phase functions used everywhere: `darkness` (nightfall), `scatter` and
  chapter visibility.
- **`src/lib/city.ts`**: the land (terrain height, the Acropolis rock, the
  sea), where the places and the houses go, and each place's wide shot and
  photo spots.
- **`src/components/scene/CameraRig.tsx`**: follows the path and adds sway,
  mouse parallax and an FOV kick at speed.
- **`Hall.tsx`**: the rotunda, baked in Blender (see `blender/`).
  - Its light is baked; only the bronze braziers and Plato are lit live, so it costs almost
    nothing per frame. Walls and columns carry the light per vertex and get
    their stone from tiling textures in the shader (crisp up close); the
    scans have light and colour per vertex; the floor has one map.
  - Live on top: the flames and coals, a flicker of the firelight, the moon
    beam, a mirror image in the polished floor, and Plato.
- **`Statues.tsx`, `marble.ts`**: Plato, the one live sculpture (he shatters).
- **`Outside.tsx`**: everything outside the rotunda, not drawn while the
  camera is inside.
- **`shards.ts`, `FlyingPlato.tsx`, `Tunnel.tsx`**: the colonnade.
  - The bust is split into shards that a vertex shader flies apart; the full
    Plato runs the same effect backwards to form.
  - He then floats ahead of the camera, facing it.
  - The tunnel is instanced storeys of columns, each turned a little (a
    spiral), with the photos. It builds up from the temple and bursts at the top.
- **`Land.tsx`, `City.tsx`, `Landmarks.tsx`, `architecture.ts`**: the
  terrain and the sea; instanced houses, trees and lamplit windows; the
  Parthenon, the Stoa, the Agora and the theatre, built from simple marble
  shapes (Doric columns, steps, gabled roofs).
- **`Places.tsx`**: the photo stelae with their torches and 3D cards, the
  clickable places and the projection of the map labels.
- **`Sky.tsx`, `Atmosphere.tsx`, `Environment.tsx`**: the sunset sky and
  light (shadows follow the camera), the dark tunnel, and nightfall over the
  city with moonlight and stars.
- **`src/components/ui/`**: HUD, chapter cards, map labels, and the intro,
  quote and outro overlays.

## Deploy (Vercel)

1. Vercel → *Add New Project* → import this repo → **Root Directory: `story`**.
2. Project → *Settings → Domains* → add `story.platon.best`.
3. At the DNS provider of `platon.best`, add `CNAME story → cname.vercel-dns.com`.

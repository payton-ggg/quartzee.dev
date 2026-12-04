# story.platon.best

A 3D, scroll-driven story of Platon's life. The camera flies through the seven
classical spheres of Plato's cosmos (Moon → Mercury → Venus → Sun → Mars →
Jupiter → Saturn). Each sphere is a chapter of life and its moons are projects.
At the end the camera pulls back to a map of the whole "cosmos of a life",
where any sphere can be clicked, and Terra (Earth) leads back to
[platon.best](https://platon.best).

> **Status: prototype.** The spheres hold placeholder content; this stage tunes
> the camera flight and the look.

## Stack

| | |
|---|---|
| Framework | Next.js (App Router) + TypeScript |
| 3D | three.js via React Three Fiber + drei |
| Post FX | @react-three/postprocessing (bloom, chromatic aberration, grain, vignette) |
| Scroll | Lenis (smooth scroll), mapped onto a camera spline |
| State | zustand |
| Sound | Web Audio, synthesized at runtime (no audio files) |
| Styling | Tailwind CSS v4 + plain CSS for the HUD and hologram cards |

## Run

```bash
cd story
npm install
npm run dev
```

## How it works

- **`src/content/journey.ts`**: all content. Each sphere has a chapter text,
  colours, a Platonic solid, its orbit and its satellites (projects).
  **Edit this file to add real content.**
- **`src/lib/path.ts`**: builds the camera keyframes (intro → per sphere:
  approach, orbitA, orbitB → depart → overview). It turns them into
  Catmull-Rom splines and maps scroll progress onto the path with a Hermite
  ease, so the camera slows near the spheres and speeds up between them.
- **`src/components/scene/CameraRig.tsx`**: follows the path and adds banking
  into turns, idle sway, mouse parallax, a speed-based FOV kick and a
  look-ahead while flying between spheres.
- **`src/components/scene/Planet.tsx`**: sphere shader (synthwave gradient,
  retro-sun stripes), Platonic-solid wireframe, satellites, hologram card and
  map label.
- **`src/components/ui/`**: HUD, chapter card, intro and outro overlays.

Add `?nofx` to the URL to disable post-processing when debugging.

## Deploy (Vercel)

1. Vercel → *Add New Project* → import this repo → **Root Directory: `story`**.
2. Project → *Settings → Domains* → add `story.platon.best`.
3. At the DNS provider of `platon.best`, add `CNAME story → cname.vercel-dns.com`.

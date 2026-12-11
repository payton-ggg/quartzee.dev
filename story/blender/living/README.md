# The living Plato

`public/models/plato_living.glb` is built from two sources:

- **body_src.glb** – Hunyuan3D 2.1 (image to 3D, untextured shape, seed 1234, octree 384)
  from Raphael's Plato in *The School of Athens*.
- **head_src.glb** – [Plato, Fitzwilliam Museum](https://sketchfab.com/3d-models/plato-1df8376b55e347fb9bb4cf49375d6e5a) (CC BY 4.0).

With both in the working directory:

```bash
python3 build_living.py          # composes, welds and decimates; writes plato_living_raw.glb
npx @gltf-transform/cli meshopt plato_living_raw.glb plato_living.glb --level medium
```

`compose.py` puts the head on the body (rotated upright, scaled to 0.36 m, crown at the
body's crown), carves the generated head out of the body and closes the neck with a low
cone under the collar. It can also render the four views on its own (`RENDER=1`).

The skeleton is not in the file: `src/components/scene/living.ts` builds it and weighs the
stone to it at load (head, forearm, hand; the rest is the body).

# The hall in Blender

The rotunda (Act I) is modelled, lit and baked here, with Blender as a Python
module (`pip install bpy pyoidn numpy pillow`, Blender 5.x). Nothing in this
folder ships: the site only loads what `publish.sh` writes to `public/hall/`.

1. `node decode.mjs plato socrates aristotle thalia discobolus caryatid column`
   unpacks the site's scans into `models/` (Blender can't read meshopt).
   (The frieze is off: `FRIEZE` in `build_hall.py`, source in `prep_frieze.py`.)
2. Download the Poly Haven texture sets `marble_01`, `beige_wall_001`,
   `floor_tiles_02` (2k jpg: `_diff`, `_rough`, `_nor`) into `tex/`.
3. `python3 build_hall.py wide 128` renders a still (`render_wide.png`) and
   saves `hall.blend`: the reference for what the site should look like.
4. `python3 bake_hall.py 256` bakes the light into `out/`. Groups and how
   each is baked are listed at the top of the script; `bake_hall.py 256 room`
   redoes just one.
5. `./publish.sh` puts the result on the site (`weld.mjs` needs
   `npm i @gltf-transform/core @gltf-transform/extensions` here).

How the site uses the bake: `src/components/scene/Hall.tsx`.

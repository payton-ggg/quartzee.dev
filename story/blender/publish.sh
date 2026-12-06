#!/bin/bash
# Puts the bake (out/) on the site: webp textures, meshopt-compressed meshes,
# and the layout the scene reads (src/lib/hall.json).
set -e
HERE="$(cd "$(dirname "$0")" && pwd)"
DST="$HERE/../public/hall"
mkdir -p "$DST"
cd "$HERE/out"
for f in *.png; do
  python3 -c "from PIL import Image; Image.open('$f').save('$DST/${f%.png}.webp', quality=90, method=6)"
done
# the walls come out flat-shaded, one vertex per corner: share them again
[ -f room.glb ] && node "$HERE/weld.mjs" room.glb room.glb
for f in *.glb; do
  npx --yes @gltf-transform/cli meshopt "$f" "$DST/$f" --level medium \
    --quantize-position 16 --quantize-texcoord 16 --quantize-color 16 --quantize-normal 10 >/dev/null
done
# the tiling stone the site paints the walls with (Poly Haven, CC0)
for t in marble_01 beige_wall_001; do
  python3 -c "from PIL import Image; Image.open('$HERE/tex/${t}_diff.jpg').convert('RGB').save('$DST/tex_$t.webp', quality=86, method=6)"
done
cp hall.json "$HERE/../src/lib/hall.json"

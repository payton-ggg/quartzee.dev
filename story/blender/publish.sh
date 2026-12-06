#!/bin/bash
# Puts a bake on the site: webp textures, meshopt-compressed meshes, and the
# layout the scene reads.
#   ./publish.sh          the rotunda: out/       → public/hall,  src/lib/hall.json
#   ./publish.sh halls    the enfilade: out/halls → public/halls, src/lib/halls.json
set -e
HERE="$(cd "$(dirname "$0")" && pwd)"
SCENE="${1:-hall}"
if [ "$SCENE" = hall ]; then SRC="$HERE/out"; else SRC="$HERE/out/$SCENE"; fi
DST="$HERE/../public/$SCENE"
mkdir -p "$DST"
cd "$SRC"
for f in *.png; do
  [ -f "$f" ] || continue
  python3 -c "from PIL import Image; Image.open('$f').save('$DST/${f%.png}.webp', quality=90, method=6)"
done
# the walls come out flat-shaded, one vertex per corner: share them again,
# then even out the specks in the light of the walls and the scans
[ -f room.glb ] && node "$HERE/weld.mjs" room.glb room.glb
if [ "$SCENE" = halls ]; then
  node "$HERE/relight.mjs" room.glb room.glb 1 2
  node "$HERE/relight.mjs" statues.glb statues.glb 2 14
fi
for f in *.glb; do
  npx --yes @gltf-transform/cli meshopt "$f" "$DST/$f" --level medium \
    --quantize-position 16 --quantize-texcoord 16 --quantize-color 16 --quantize-normal 8 >/dev/null
done
if [ "$SCENE" = hall ]; then
  # the tiling stone the site paints the walls with (Poly Haven, CC0)
  for t in marble_01 beige_wall_001; do
    python3 -c "from PIL import Image; Image.open('$HERE/tex/${t}_diff.jpg').convert('RGB').save('$DST/tex_$t.webp', quality=86, method=6)"
  done
fi
cp "$SCENE.json" "$HERE/../src/lib/$SCENE.json"

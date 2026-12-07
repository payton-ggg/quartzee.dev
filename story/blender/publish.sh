#!/bin/bash
# ./publish.sh [hall|halls] [name ...]: only the named meshes, or all of them
set -e
HERE="$(cd "$(dirname "$0")" && pwd)"
SCENE="${1:-hall}"
shift || true
if [ "$SCENE" = hall ]; then SRC="$HERE/out"; else SRC="$HERE/out/$SCENE"; fi
DST="$HERE/../public/$SCENE"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT
mkdir -p "$DST"
cd "$SRC"
if [ $# -gt 0 ]; then NAMES=("$@"); else NAMES=(); for f in *.glb; do NAMES+=("${f%.glb}"); done; fi
for n in "${NAMES[@]}"; do
  if [ -f "$n.png" ]; then
    python3 -c "from PIL import Image; Image.open('$n.png').save('$DST/$n.webp', quality=90, method=6)"
  fi
  # out/ keeps the raw bake; the welding and relighting happen on a copy, so publishing twice changes nothing
  cp "$n.glb" "$TMP/$n.glb"
  if [[ "$n" == room* ]]; then node "$HERE/weld.mjs" "$TMP/$n.glb" "$TMP/$n.glb"; fi
  if [ "$SCENE" = halls ]; then
    if [[ "$n" == room* ]]; then node "$HERE/relight.mjs" "$TMP/$n.glb" "$TMP/$n.glb" 1 2; fi
    if [ "$n" = statues ]; then node "$HERE/relight.mjs" "$TMP/$n.glb" "$TMP/$n.glb" 2 14; fi
  fi
  npx --yes @gltf-transform/cli meshopt "$TMP/$n.glb" "$DST/$n.glb" --level medium \
    --quantize-position 16 --quantize-texcoord 16 --quantize-color 16 --quantize-normal 8 >/dev/null
  echo "published $n"
done
if [ "$SCENE" = hall ]; then
  for t in marble_01 beige_wall_001; do
    python3 -c "from PIL import Image; Image.open('$HERE/tex/${t}_diff.jpg').convert('RGB').save('$DST/tex_$t.webp', quality=86, method=6)"
  done
fi
cp "$SCENE.json" "$HERE/../src/lib/$SCENE.json"

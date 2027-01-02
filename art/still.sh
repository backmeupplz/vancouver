#!/bin/sh
# The pictures browsers without WebGL get (public/still.js), and the share image: rendered by the city itself, then
# encoded in two sizes, AVIF with a WebP fallback. A new render gets a new name (stills are cached for long): bump V
# here, in public/still.js and in public/index.html.
# sh art/still.sh   (needs public/tiles and what tools/shoot.mjs needs)
set -e
cd "$(dirname "$0")/.."
V=1 T=$(mktemp -d)
ONLY="document.head.insertAdjacentHTML('beforeend', '<style>body > :not(main) { display: none !important }</style>')"
for p in day=15 night=18; do
  node tools/shoot.mjs --out "$T" --size 4800x3000 --season autumn --hour "${p#*=}" --res 1 --js "$ONLY" "${p%=*}=#12300,10752,0.2"
done
node tools/shoot.mjs --out "$T" --size 2400x1260 --season autumn --hour 17 --res 1 --js "$ONLY" "dusk=#7750,10120,0.15"
V=$V T=$T uv run -q --with pillow python3 - <<'PY'
import os
from PIL import Image
T, V = os.environ['T'], os.environ['V']
for p in ('day', 'night'):
    im = Image.open(f'{T}/{p}.png').convert('RGB')
    for w in (2400, 4800):
        s, f = im.resize((w, w * 5 // 8), Image.LANCZOS), f'public/still/{p}-{w}-v{V}'
        s.save(f + '.avif', quality=45 if w == 4800 else 42, speed=3); s.save(f + '.webp', quality=45 if w == 4800 else 38, method=6)
Image.open(f'{T}/dusk.png').convert('RGB').resize((1200, 630), Image.LANCZOS).save('art/og.webp', quality=92, method=6) # under art/og.html's text
PY
rm -r "$T"
ls -l public/still art/og.webp

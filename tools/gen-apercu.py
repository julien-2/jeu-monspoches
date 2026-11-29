#!/usr/bin/env python3
"""gen-apercu.py — compose un aperçu de la Prairie Miniature (meadow-map.png, 960×720).
   1. exécute zones-core.js + map.js dans Node pour extraire la grille de tuiles,
   2. dessine chaque tuile du tileset (24 px, zoom ×2 → 48 px) via tools/pngio.py.
   Usage : python3 tools/gen-apercu.py"""
import json
import subprocess
import sys
from pathlib import Path

RACINE = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(RACINE / "tools"))
from pngio import lire_png, ecrire_png  # noqa: E402

TS, ZOOM, COLONNES = 24, 2, 24

# 1. la grille de la prairie depuis les sources (source de vérité)
script = (
    "global.window = global;"
    "require('./zones-core.js');"
    "require('./map.js');"
    "process.stdout.write(JSON.stringify(window.ZONES.prairie))"
)
prairie = json.loads(subprocess.run(
    ["node", "-e", script], cwd=RACINE, capture_output=True, text=True, check=True
).stdout)

# 2. le tileset découpé (576×576, cellules de 24 px)
tw, th, tuilesPng = lire_png(RACINE / "assets" / "meadow.png")
assert (tw, th) == (576, 576), f"tileset inattendu : {tw}×{th}"

W, H = prairie["w"], prairie["h"]
GRANDE = TS * ZOOM
apercu = [[(0, 0, 0, 255)] * (W * GRANDE) for _ in range(H * GRANDE)]

for y in range(H):
    for x in range(W):
        t = prairie["tuiles"][y][x]
        sx, sy = (t % COLONNES) * TS, (t // COLONNES) * TS
        for dy in range(TS):
            for dx in range(TS):
                c = tuilesPng[sy + dy][sx + dx]
                for gy in range(ZOOM):
                    for gx in range(ZOOM):
                        apercu[y * GRANDE + dy * ZOOM + gy][x * GRANDE + dx * ZOOM + gx] = c

sortie = RACINE / "meadow-map.png"
ecrire_png(sortie, W * GRANDE, H * GRANDE, apercu)
print(f"meadow-map.png : {W * GRANDE}×{H * GRANDE} px, {len(prairie['tuiles']) * len(prairie['tuiles'][0])} tuiles rendues (zoom ×{ZOOM})")

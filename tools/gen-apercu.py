#!/usr/bin/env python3
"""gen-apercu.py — compose les aperçus des zones du jeu (zoom ×2 → 48 px par tuile).
   1. exécute zones-core.js + map.js dans Node pour extraire les grilles de tuiles,
   2. dessine chaque tuile du tileset via tools/pngio.py.
   Sorties : meadow-map.png (Prairie Miniature) et bourg-map.png (Bourg des Coccinelles).
   Usage : python3 tools/gen-apercu.py"""
import json
import subprocess
import sys
from pathlib import Path

RACINE = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(RACINE / "tools"))
from pngio import lire_png, ecrire_png  # noqa: E402

TS, ZOOM, COLONNES = 24, 2, 24

# 1. les zones depuis les sources (source de vérité)
script = (
    "global.window = global;"
    "require('./zones-core.js');"
    "require('./map.js');"
    "process.stdout.write(JSON.stringify({prairie: window.ZONES.prairie, bourg: window.ZONES.bourg}))"
)
zones = json.loads(subprocess.run(
    ["node", "-e", script], cwd=RACINE, capture_output=True, text=True, check=True
).stdout)

# 2. le tileset découpé (576×576, cellules de 24 px)
tw, th, tuilesPng = lire_png(RACINE / "assets" / "meadow.png")
assert (tw, th) == (576, 576), f"tileset inattendu : {tw}×{th}"

GRANDE = TS * ZOOM
SORTIES = {"prairie": "meadow", "bourg": "bourg"}   # prairie -> meadow-map.png (nommage historique)
for nom, zone in zones.items():
    W, H = zone["w"], zone["h"]
    apercu = [[(0, 0, 0, 255)] * (W * GRANDE) for _ in range(H * GRANDE)]
    for y in range(H):
        for x in range(W):
            t = zone["tuiles"][y][x]
            sx, sy = (t % COLONNES) * TS, (t // COLONNES) * TS
            for dy in range(TS):
                for dx in range(TS):
                    c = tuilesPng[sy + dy][sx + dx]
                    for gy in range(ZOOM):
                        for gx in range(ZOOM):
                            apercu[y * GRANDE + dy * ZOOM + gy][x * GRANDE + dx * ZOOM + gx] = c
    sortie = RACINE / f"{SORTIES.get(nom, nom)}-map.png"
    ecrire_png(sortie, W * GRANDE, H * GRANDE, apercu)
    print(f"{SORTIES.get(nom, nom)}-map.png : {W * GRANDE}×{H * GRANDE} px, {W * H} tuiles rendues (zoom ×{ZOOM})")

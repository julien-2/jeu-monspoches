#!/usr/bin/env python3
"""planche.py (outil de validation) — planche contact des 11 créatures générées :
   par espèce : Idle frame 0, Idle frame 1, portrait Normal, portrait Joyous."""
import os
import re
import sys

ICI = os.path.dirname(os.path.abspath(__file__))
RACINE = os.path.dirname(ICI)
sys.path.insert(0, ICI)
from pngio import lire_png, ecrire_png

cfg = open(os.path.join(RACINE, "monsters-config.js"), encoding="utf-8").read()
ids = re.findall(r'"id": "(m\d+)"', cfg)
fws = [int(v) for v in re.findall(r'"fw": (\d+)', cfg)]
fhs = [int(v) for v in re.findall(r'"fh": (\d+)', cfg)]

Z = 2
PORTR = 40
MARGE = 6
LARG = MARGE + max(fws) * Z * 2 + MARGE * 2 + PORTR * 2 + MARGE * 2
BLANC = (255, 255, 255, 255)
sortie = []
y0 = MARGE
for k, mid in enumerate(ids):
    w, h, px = lire_png(os.path.join(RACINE, "assets", "monspoches", mid, "Idle-Anim.png"))
    _, _, pn = lire_png(os.path.join(RACINE, "assets", "monspoches", mid, "portraits", "Normal.png"))
    _, _, pj = lire_png(os.path.join(RACINE, "assets", "monspoches", mid, "portraits", "Joyous.png"))
    hh = max(h * Z, PORTR) + MARGE * 2
    for _ in range(hh):
        sortie.append([BLANC] * LARG)
    x = MARGE
    for frame in (0, 1):
        for yy in range(h):
            for xx in range(fws[k]):
                c = px[yy][frame * fws[k] + xx]
                if c is None:
                    continue
                for gy in range(Z):
                    for gx in range(Z):
                        sortie[y0 + yy * Z + gy][x + xx * Z + gx] = c
        x += fws[k] * Z + MARGE
    x += MARGE
    for yy in range(PORTR):
        for xx in range(PORTR):
            c = pn[yy][xx]
            if c is not None:
                sortie[y0 + yy][x + xx] = c
            c = pj[yy][xx]
            if c is not None:
                sortie[y0 + yy][x + PORTR + MARGE + xx] = c
    y0 += hh

ecrire_png(os.path.join(RACINE, "planche-monstres.png"), LARG, len(sortie), sortie)
print("planche :", LARG, "x", len(sortie))

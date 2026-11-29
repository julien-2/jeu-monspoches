#!/usr/bin/env python3
"""gen-tileset.py — génère par code un tileset 576×576 ORIGINAL (assets/meadow.png),
aux MÊMES indices de tuiles que zones-core.js (TUILES.*) : le jeu, l'éditeur et
les zones existantes n'ont pas une ligne à changer.
   Usage : python3 tools/gen-tileset.py"""
import os
import sys

ICI = os.path.dirname(os.path.abspath(__file__))
RACINE = os.path.dirname(ICI)
sys.path.insert(0, ICI)
import pngio  # noqa: E402

TS, N = 24, 24          # tuiles de 24 px, grille 24×24 -> 576×576

# ---------- palette ----------
HERBE_FOND = (120, 192, 74, 255)
HERBE_CLAIR = (139, 210, 95, 255)
HERBE_SOMBRE = (101, 169, 62, 255)
HERBE_FONCE = (82, 146, 52, 255)
BRUN = (121, 85, 61, 255)
BRUN_SOMBRE = (94, 66, 47, 255)
SABLE = (231, 212, 146, 255)
SABLE_SOMBRE = (209, 187, 118, 255)
EAU_FOND = (74, 144, 217, 255)
EAU_CLAIR = (116, 176, 233, 255)
EAU_FONCE = (52, 110, 182, 255)
VERT_BUISSON = (46, 118, 58, 255)
VERT_BUISSON_CLAIR = (66, 146, 76, 255)
ROUGE = (214, 69, 69, 255)
BLANC = (255, 255, 255, 255)


def graine(i):
    """PRNG déterministe par indice de tuile."""
    s = (i * 2654435761 + 12345) % (2 ** 31)
    while True:
        s = (s * 1103515245 + 12345) % (2 ** 31)
        yield (s >> 8) % 1000 / 1000.0


def tuile_vierge(c=HERBE_FOND):
    return [[c for _ in range(TS)] for _ in range(TS)]


def px(t, x, y, c):
    if 0 <= x < TS and 0 <= y < TS:
        t[y][x] = c


def rect(t, x0, y0, w, h, c):
    for y in range(y0, y0 + h):
        for x in range(x0, x0 + w):
            px(t, x, y, c)


def disque(t, cx, cy, r, c):
    for y in range(TS):
        for x in range(TS):
            if (x - cx) ** 2 + (y - cy) ** 2 <= r * r:
                px(t, x, y, c)


# ---------- tuiles ----------
def tuile_herbe(i):
    """Herbe de base avec brins épars ; 8 variantes (density/décalage)."""
    t = tuile_vierge()
    g = graine(i)
    nb = 5 + int(g.__next__() * 4)
    for _ in range(nb):
        x = int(g.__next__() * TS)
        y = int(g.__next__() * (TS - 2))
        px(t, x, y, HERBE_SOMBRE)
        px(t, x, y + 1, HERBE_FONCE)
        if g.__next__() < 0.3:
            px(t, (x + 1) % TS, y, HERBE_CLAIR)
    return t


def tuile_herbe_haute(i):
    """Touffes hautes : brins verticaux en pointes, style herbe à MonsPoches."""
    t = tuile_vierge()
    g = graine(i)
    for x in range(1, TS, 3):
        h = 8 + int(g.__next__() * 6)
        for d in range(h):
            px(t, x, TS - 1 - d, (58, 138, 58, 255) if d < 3 else (44, 118, 52, 255))
        px(t, x, TS - h, (150, 208, 104, 255))          # pointe claire
        if g.__next__() < 0.6:
            px(t, x + 1, TS - h + 2, (44, 118, 52, 255))
    rect(t, 0, TS - 1, TS, 1, (44, 100, 44, 255))        # sol tassé
    return t


def tuile_buisson(i):
    """Buisson à baies : masse arrondie, highlight, 3 baies."""
    t = tuile_herbe(i + 500)
    for yy in range(3, 21):
        demi = int(((yy - 3) * (21 - yy) * 36) ** 0.5 / 1.4)
        for xx in range(12 - demi, 12 + demi + 1):
            px(t, xx, yy, VERT_BUISSON)
    for yy in range(4, 9):                                # highlight haut-gauche
        demi = int(((yy - 3) * (10 - yy) * 20) ** 0.5 / 1.6)
        for xx in range(12 - demi, 12):
            px(t, xx, yy, VERT_BUISSON_CLAIR)
    for (bx, by) in [(8, 12), (15, 9), (13, 16)]:         # baies
        disque(t, bx, by, 1, ROUGE)
        px(t, bx, by - 1, BLANC)
    return t


def tuile_sable(i):
    t = tuile_vierge(SABLE)
    g = graine(i)
    for _ in range(14):
        x = int(g.__next__() * TS)
        y = int(g.__next__() * TS)
        px(t, x, y, SABLE_SOMBRE)
        if g.__next__() < 0.4:
            px(t, (x + 1) % TS, y, SABLE_SOMBRE)
    return t


def tuile_eau(i, decal=0):
    """Eau profonde avec vaguelettes claires ; variantes par décalage."""
    t = tuile_vierge(EAU_FOND)
    g = graine(i)
    for lam in range(3):
        y0 = (5 + lam * 6 + int(g.__next__() * 2) + decal) % 22
        x0 = int(g.__next__() * TS)
        lg = 5 + int(g.__next__() * 4)
        for d in range(lg):
            px(t, (x0 + d) % TS, y0, EAU_CLAIR)
        px(t, (x0 + lg) % TS, y0 + 1, EAU_CLAIR)
    for _ in range(6):                                    # sombres au fond
        px(t, int(g.__next__() * TS), int(g.__next__() * TS), EAU_FONCE)
    return t


def bande_berge(t, cote, ep=4):
    """Bande de berge (herbe + liseré sable) sur un côté d'une tuile d'eau."""
    if cote == "N":
        rect(t, 0, 0, TS, 2, HERBE_SOMBRE)
        rect(t, 0, 2, TS, 1, HERBE_FONCE)
        rect(t, 0, 3, TS, 1, SABLE_SOMBRE)
        for x in range(0, TS, 4):
            px(t, x, 3, BRUN_SOMBRE)
    elif cote == "S":
        rect(t, 0, TS - 3, TS, 2, HERBE_SOMBRE)
        rect(t, 0, TS - 4, TS, 1, HERBE_FONCE)
        rect(t, 0, TS - 5, TS, 1, SABLE_SOMBRE)
        for x in range(2, TS, 4):
            px(t, x, TS - 5, BRUN_SOMBRE)
    elif cote == "O":
        rect(t, 0, 0, 2, TS, HERBE_SOMBRE)
        rect(t, 2, 0, 1, TS, HERBE_FONCE)
        rect(t, 3, 0, 1, TS, SABLE_SOMBRE)
        for y in range(0, TS, 4):
            px(t, 3, y, BRUN_SOMBRE)
    elif cote == "E":
        rect(t, TS - 2, 0, 2, TS, HERBE_SOMBRE)
        rect(t, TS - 3, 0, 1, TS, HERBE_FONCE)
        rect(t, TS - 4, 0, 1, TS, SABLE_SOMBRE)
        for y in range(2, TS, 4):
            px(t, TS - 4, y, BRUN_SOMBRE)


def tuile_rive(cote, i, decal=0):
    t = tuile_eau(i, decal)
    bande_berge(t, cote)
    return t


def tuile_coin(cotes, i, decal=0):
    t = tuile_eau(i, decal)
    for c in cotes:
        bande_berge(t, c)
    return t


# ---------- assemblage ----------
def indice(col, row):
    return row * N + col


def main():
    grille = [[None] * N for _ in range(N)]

    # herbe partout par défaut : 8 variantes réparties
    for row in range(N):
        for col in range(N):
            i = indice(col, row)
            v = (col * 3 + row * 7) % 8
            grille[row][col] = tuile_herbe(34 + v * 7 + (i % 3))

    HERBES = [34, 58, 82, 106, 154, 178, 202, 226]
    for v, idx in enumerate(HERBES):                     # les 8 variantes officielles
        grille[idx // N][idx % N] = tuile_herbe(1000 + v)
    grille[37 // N][37 % N] = tuile_herbe_haute(37)       # herbe haute
    grille[40 // N][40 % N] = tuile_buisson(40)           # buisson
    grille[25 // N][25 % N] = tuile_sable(25)             # sable
    for v, idx in enumerate([46, 382, 310, 381]):         # eaux profondes
        grille[idx // N][idx % N] = tuile_eau(2000 + v, decal=v % 3)

    RIVES = {"N": 22, "S": 70, "O": 45, "E": 47}
    for cote, idx in RIVES.items():
        grille[idx // N][idx % N] = tuile_rive(cote, 3000 + idx)
    COINS = {"TL": 21, "TR": 23, "BL": 69, "BR": 71}
    for nom, idx in COINS.items():
        cotes = []
        if "T" in nom: cotes.append("N")
        if "B" in nom: cotes.append("S")
        if nom[0] == "L": cotes.append("O")
        if nom[0] == "R": cotes.append("E")
        grille[idx // N][idx % N] = tuile_coin(cotes, 4000 + idx)
    # variantes de rives (mêmes dessins, vagues décalées)
    for idx, (cote, dec) in [(238, ("N", 1)), (429, ("S", 2)), (430, ("O", 1)),
                             (477, ("E", 2)), (478, ("N", 3))]:
        grille[idx // N][idx % N] = tuile_rive(cote, 5000 + idx, decal=dec)

    # aplatissement en 576×576
    sortie = [[HERBE_FOND] * 576 for _ in range(576)]
    for row in range(N):
        for col in range(N):
            t = grille[row][col]
            for y in range(TS):
                for x in range(TS):
                    sortie[row * TS + y][col * TS + x] = t[y][x]

    os.makedirs(os.path.join(RACINE, "assets"), exist_ok=True)
    pngio.ecrire_png(os.path.join(RACINE, "assets", "meadow.png"), 576, 576, sortie)
    print("✅ gen-tileset : assets/meadow.png 576×576 (24×24 tuiles), tileset 100 % généré, "
          "indices zones-core.js respectés")


if __name__ == "__main__":
    main()

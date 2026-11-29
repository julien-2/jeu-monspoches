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


# ---------- tuiles village (itération 2, rangée 16 : indices 384-394) ----------
TOIT = (188, 72, 60, 255)
TOIT_CLAIR = (214, 104, 88, 255)
TOIT_SOMBRE = (148, 52, 44, 255)
MUR = (233, 221, 191, 255)
MUR_SOMBRE = (206, 191, 158, 255)
MUR_FONCE = (180, 164, 132, 255)
BOIS = (124, 84, 52, 255)
BOIS_SOMBRE = (92, 60, 36, 255)
PIERRE = (198, 194, 186, 255)
PIERRE_SOMBRE = (172, 167, 157, 255)
PIERRE_FONCE = (150, 145, 135, 255)


def tuile_arbre(i):
    """Arbre du village : houppier rond sur tronc, posé sur l'herbe (bloquant)."""
    t = tuile_herbe(i + 700)
    rect(t, 10, 16, 4, 6, BOIS)                     # tronc
    rect(t, 10, 16, 1, 6, BOIS_SOMBRE)
    rect(t, 13, 16, 1, 6, BOIS_SOMBRE)
    for yy in range(1, 15):                          # houppier elliptique
        demi = int(((yy - 1) * (15 - yy) * 30) ** 0.5 / 1.15)
        for xx in range(12 - demi, 12 + demi + 1):
            px(t, xx, yy, (52, 128, 64, 255))
    for yy in range(2, 8):                           # lumière en haut-gauche
        demi = int(((yy - 1) * (9 - yy) * 16) ** 0.5 / 1.5)
        for xx in range(max(12 - demi, 2), 12):
            px(t, xx, yy, (84, 160, 92, 255))
    for xx in range(4, 20, 3):                       # boules de feuillage
        disque(t, xx, 12 if xx % 2 else 9, 1, (44, 112, 56, 255))
    rect(t, 4, 14, 16, 2, (44, 112, 56, 255))        # base du houppier
    rect(t, 8, 21, 8, 1, BRUN_SOMBRE)                # ombre au sol
    return t


def tuile_toit(i, bord):
    """Toit de maison ; bord = 'g', 'm' ou 'd' (bord gauche, milieu, bord droit)."""
    t = tuile_vierge(TOIT)
    for y in range(TS):
        dec = (y % 6) // 3                           # rangées de tuiles
        for x in range(TS):
            if y % 6 == 0:
                px(t, x, y, TOIT_SOMBRE)
            elif (x + dec * 3) % 6 == 0:
                px(t, x, y, TOIT_SOMBRE)
            elif y % 6 == 2:
                px(t, x, y, TOIT_CLAIR)
    rect(t, 0, TS - 3, TS, 3, TOIT_SOMBRE)           # gouttière
    rect(t, 0, TS - 4, TS, 1, TOIT_SOMBRE)
    if bord == "g":
        rect(t, 0, 0, 1, TS, TOIT_SOMBRE)
        for y in range(TS):
            px(t, 1, y, TOIT_SOMBRE if y % 6 else TOIT_SOMBRE)
    elif bord == "d":
        rect(t, TS - 1, 0, 1, TS, TOIT_SOMBRE)
        for y in range(TS):
            px(t, TS - 2, y, TOIT_SOMBRE)
    return t


def tuile_mur(i, fen_gauche):
    """Mur de maison avec fenêtre ; fen_gauche : True = fenêtre à gauche."""
    t = tuile_vierge(MUR)
    for y in range(0, TS, 4):                        # joints de briques
        rect(t, 0, y, TS, 1, MUR_SOMBRE)
    for y in range(0, TS, 4):
        dec = 4 if (y // 4) % 2 else 0
        for x in range(dec, TS, 8):
            rect(t, x, y, 1, 4, MUR_SOMBRE)
    rect(t, 0, 0, TS, 1, MUR_FONCE)                 # linteau haut
    fx = 3 if fen_gauche else 13
    rect(t, fx, 5, 8, 10, BOIS_SOMBRE)              # fenêtre
    rect(t, fx + 1, 6, 6, 8, (168, 216, 235, 255))
    rect(t, fx + 1, 10, 6, 1, BOIS_SOMBRE)          # croisillon
    rect(t, fx + 3, 6, 1, 8, BOIS_SOMBRE)
    px(t, fx + 2, 7, BLANC)                         # reflet
    rect(t, 0, TS - 1, TS, 1, MUR_FONCE)            # plinthe
    return t


def tuile_porte(i):
    """Porte de maison : mur + porte en bois avec poignée."""
    t = tuile_vierge(MUR)
    for y in range(0, TS, 4):
        rect(t, 0, y, TS, 1, MUR_SOMBRE)
    rect(t, 0, 0, TS, 1, MUR_FONCE)
    rect(t, 5, 3, 14, 21, BOIS_SOMBRE)               # encadrement
    rect(t, 6, 4, 12, 19, BOIS)
    rect(t, 7, 5, 10, 18, (142, 98, 62, 255))
    for x in range(8, 17, 3):                        # lattes
        rect(t, x, 5, 1, 18, BOIS_SOMBRE)
    disque(t, 15, 14, 1, (240, 208, 110, 255))       # poignée dorée
    px(t, 15, 13, BLANC)
    rect(t, 5, 3, 14, 1, (60, 40, 24, 255))          # seuil
    return t


def tuile_cloture(i):
    """Clôture en bois sur l'herbe (bloquante)."""
    t = tuile_herbe(i + 800)
    for y in (8, 14):                                # deux lattes horizontales
        rect(t, 0, y, TS, 3, BOIS)
        rect(t, 0, y, TS, 1, (142, 98, 62, 255))
    for x in (2, 11, 20):                            # piquets
        rect(t, x, 4, 3, 15, BOIS)
        rect(t, x, 4, 1, 15, (142, 98, 62, 255))
        rect(t, x + 2, 4, 1, 15, BOIS_SOMBRE)
        px(t, x, 3, BOIS)                            # pointe
        px(t, x + 1, 3, BOIS)
        px(t, x + 2, 3, BOIS)
    return t


def tuile_puits(i):
    """Puits de la place du village : margelle de pierre + toit (bloquant)."""
    t = tuile_herbe(i + 900)
    disque(t, 12, 14, 8, PIERRE_SOMBRE)              # margelle
    disque(t, 12, 14, 6, PIERRE)
    disque(t, 12, 14, 4, (62, 74, 96, 255))          # trou d'eau sombre
    disque(t, 12, 14, 3, (74, 144, 217, 255))        # eau
    px(t, 10, 12, EAU_CLAIR)
    for a in range(0, 12):                           # pierres de la margelle
        px(t, 12 + int(7.5 * __import__("math").cos(a * 3.14159 / 6)),
           14 + int(7.5 * __import__("math").sin(a * 3.14159 / 6)), PIERRE_FONCE)
    rect(t, 4, 1, 2, 10, BOIS_SOMBRE)                # montants
    rect(t, 18, 1, 2, 10, BOIS_SOMBRE)
    rect(t, 2, 1, 20, 3, TOIT_SOMBRE)                 # petit toit
    rect(t, 2, 1, 20, 1, TOIT)
    rect(t, 8, 3, 2, 3, BOIS)                        # traverse + seau
    disque(t, 9, 8, 2, BOIS)
    return t


def tuile_panneau(i):
    """Panneau indicateur en bois (bloquant)."""
    t = tuile_herbe(i + 1000)
    rect(t, 11, 8, 2, 12, BOIS_SOMBRE)               # poteau
    rect(t, 11, 8, 1, 12, BOIS)
    rect(t, 4, 3, 16, 6, BOIS)                       # panneau
    rect(t, 4, 3, 16, 1, (142, 98, 62, 255))
    rect(t, 4, 8, 16, 1, BOIS_SOMBRE)
    for x in range(6, 17, 2):                        # lignes de texte fictives
        rect(t, x, 5, 6 if x == 6 else 4, 1, BOIS_SOMBRE)
    rect(t, 10, 20, 4, 1, BRUN_SOMBRE)                # ombre au sol
    return t


def tuile_dalle(i):
    """Dalle de pierre de la place : praticable, joints réguliers."""
    t = tuile_vierge(PIERRE)
    g = graine(i)
    for y in range(TS):
        for x in range(TS):
            if x % 12 == 0 or y % 12 == 0:
                px(t, x, y, PIERRE_FONCE)
            elif x % 12 == 1 or y % 12 == 1:
                px(t, x, y, PIERRE_SOMBRE)
    rect(t, 12, 0, 1, TS, PIERRE_SOMBRE)             # joint vertical décalé
    rect(t, 12, 0, 1, 5, PIERRE_FONCE)
    for _ in range(10):                              # grain
        px(t, int(g.__next__() * TS), int(g.__next__() * TS), PIERRE_SOMBRE)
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

    # village (itération 2) : rangée 16, indices 384-394
    grille[384 // N][384 % N] = tuile_arbre(384)
    for v, idx in enumerate([385, 386, 387]):
        grille[idx // N][idx % N] = tuile_toit(6000 + idx, ["g", "m", "d"][v])
    grille[388 // N][388 % N] = tuile_mur(6000 + 388, True)
    grille[389 // N][389 % N] = tuile_porte(389)
    grille[390 // N][390 % N] = tuile_mur(6000 + 390, False)
    grille[391 // N][391 % N] = tuile_cloture(391)
    grille[392 // N][392 % N] = tuile_puits(392)
    grille[393 // N][393 % N] = tuile_panneau(393)
    grille[394 // N][394 % N] = tuile_dalle(394)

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

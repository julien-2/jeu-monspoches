#!/usr/bin/env python3
"""build-assets.py — assembleur d'assets : vérifie les fichiers générés puis écrit assets.js.
Les binaires sont produits par le pipeline 100 % libre :
- tools/gen-tileset.py  -> assets/meadow.png (576×576, 24×24 tuiles de 24 px)
- gen-heros.js          -> assets/<cle>-*.png (14 personnages : héros, 6 tenues, 7 PNJ)
                          + personnages-config.js (registre lu ici)
- tools/gen-monstres.js -> assets/monspoches/<id>/Idle-Anim.png + portraits/ (11 espèces)
                          + monsters-config.js (registre lu ici)
Sortie : assets.js (193 entrées : 1 tileset + 14 persos × 9 + 11 MonsPoches × 6)."""
import json
import os
import re
import sys

ICI = os.path.dirname(os.path.abspath(__file__))
RACINE = os.path.dirname(ICI)
sys.path.insert(0, ICI)
import pngio  # noqa: E402

EMOTIONS = ["Normal", "Surprised", "Happy", "Sad", "Joyous"]
DIRECTIONS = ["Down", "Up", "Left", "Right"]


def lit_monstres():
    """Lit monsters-config.js (généré par tools/gen-monstres.js)."""
    chemin = os.path.join(RACINE, "monsters-config.js")
    txt = open(chemin, encoding="utf-8").read()
    ids = re.findall(r'"id": "(m\d+)"', txt)
    noms = re.findall(r'"nom": "([^"]+)"', txt)
    assert len(ids) == len(noms) == 11, f"monsters-config.js : 11 espèces attendues, {len(ids)}"
    return [{"id": i, "nom": n} for i, n in zip(ids, noms)]


def lit_personnages():
    """Lit personnages-config.js (généré par gen-heros.js)."""
    chemin = os.path.join(RACINE, "personnages-config.js")
    txt = open(chemin, encoding="utf-8").read()
    m = re.search(r"window\.PERSONNAGES = (\[[\s\S]*?\]);", txt)
    assert m, "personnages-config.js : window.PERSONNAGES introuvable (lancer node gen-heros.js)"
    persos = json.loads(m.group(1))
    assert len(persos) == 14, f"14 personnages attendus, {len(persos)}"
    cles = [p["cle"] for p in persos]
    assert cles[0] == "heros", "le premier personnage doit être le héros"
    for i in range(1, 7):
        assert f"tenue-{i}" in cles, f"tenue-{i} manquante"
    for p in ["pnj-maire", "pnj-marchande", "pnj-enfant", "pnj-coiffeuse",
              "pnj-facteur", "pnj-marchand", "pnj-sportive"]:
        assert p in cles, f"{p} manquant"
    return persos


def verifie_png(chemin, w=None, h=None):
    assert os.path.isfile(chemin), f"manquant : {chemin} (lancer le pipeline de génération)"
    lw, lh, _ = pngio.lire_png(chemin)
    if w is not None:
        assert lw == w, f"{chemin} : largeur {lw} != {w}"
    if h is not None:
        assert lh == h, f"{chemin} : hauteur {lh} != {h}"


def main():
    monstres = lit_monstres()
    persos = lit_personnages()

    # 1. tileset généré par tools/gen-tileset.py
    verifie_png(os.path.join(RACINE, "assets", "meadow.png"), 576, 576)

    # 2. personnages générés par gen-heros.js (Idle 2 frames, Walk 4 frames, 24×48, portrait 40×40)
    for p in persos:
        for d in DIRECTIONS:
            verifie_png(os.path.join(RACINE, "assets", f'{p["cle"]}-Idle-{d}.png'), 48, 48)
            verifie_png(os.path.join(RACINE, "assets", f'{p["cle"]}-Walk-{d}.png'), 96, 48)
        verifie_png(os.path.join(RACINE, "assets", f'{p["cle"]}-portrait.png'), 40, 40)

    # 3. MonsPoches générés par tools/gen-monstres.js (planche 2 frames, 5 portraits 40×40)
    for c in monstres:
        dossier = os.path.join(RACINE, "assets", "monspoches", c["id"])
        verifie_png(os.path.join(dossier, "Idle-Anim.png"))  # planche 2 frames, taille variable
        for emo in EMOTIONS:
            verifie_png(os.path.join(dossier, "portraits", f"{emo}.png"), 40, 40)

    # 4. assets.js (193 assets : 1 tileset + 14 persos × 9 + 11 MonsPoches × 6)
    assets = [("meadow", "assets/meadow.png")]
    for p in persos:
        for d in DIRECTIONS:
            assets.append((f'{p["cle"]}-Idle-{d}', f'assets/{p["cle"]}-Idle-{d}.png'))
            assets.append((f'{p["cle"]}-Walk-{d}', f'assets/{p["cle"]}-Walk-{d}.png'))
        assets.append((f'{p["cle"]}-portrait', f'assets/{p["cle"]}-portrait.png'))
    for c in monstres:
        assets.append((f'mp-{c["id"]}-idle', f'assets/monspoches/{c["id"]}/Idle-Anim.png'))
        for emo in EMOTIONS:
            assets.append((f'mp-{c["id"]}-{emo}', f'assets/monspoches/{c["id"]}/portraits/{emo}.png'))
    assert len(assets) == 193, f"193 assets attendus, {len(assets)}"
    lignes = ["/* assets.js — généré par tools/build-assets.py (assembleur du pipeline libre) */",
              "window.ASSET_URLS = {"]
    for cle, url in assets:
        lignes.append(f' "{cle}": "{url}",')
    lignes.append("};")
    with open(os.path.join(RACINE, "assets.js"), "w", encoding="utf-8") as f:
        f.write("\n".join(lignes) + "\n")

    print(f"✅ build-assets : tileset + {len(persos)} personnages + {len(monstres)} MonsPoches "
          f"(Idle + {len(EMOTIONS)} émotions) vérifiés, {len(assets)} assets dans assets.js")


if __name__ == "__main__":
    main()

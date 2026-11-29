#!/usr/bin/env python3
"""build-assets.py — assembleur d'assets : vérifie les fichiers générés puis écrit assets.js.
Les binaires sont produits par le pipeline 100 % libre :
- tools/gen-tileset.py  -> assets/meadow.png (576×576, 24×24 tuiles de 24 px)
- gen-heros.js          -> assets/heros-*.png (8 spritesheets)
- tools/gen-monstres.js -> assets/monspoches/<id>/Idle-Anim.png + portraits/ (11 espèces)
                          + monsters-config.js (registre lu ici)
Sortie : assets.js (75 entrées : 1 tileset + 8 héros + 11 Idle + 55 portraits)."""
import os
import re
import sys

ICI = os.path.dirname(os.path.abspath(__file__))
RACINE = os.path.dirname(ICI)
sys.path.insert(0, ICI)
import pngio  # noqa: E402

EMOTIONS = ["Normal", "Surprised", "Happy", "Sad", "Joyous"]


def lit_config():
    """Lit monsters-config.js (généré par tools/gen-monstres.js)."""
    chemin = os.path.join(RACINE, "monsters-config.js")
    txt = open(chemin, encoding="utf-8").read()
    ids = re.findall(r'"id": "(m\d+)"', txt)
    noms = re.findall(r'"nom": "([^"]+)"', txt)
    assert len(ids) == len(noms) == 11, f"monsters-config.js : 11 espèces attendues, {len(ids)}"
    return [{"id": i, "nom": n} for i, n in zip(ids, noms)]


def verifie_png(chemin, w=None, h=None):
    assert os.path.isfile(chemin), f"manquant : {chemin} (lancer le pipeline de génération)"
    lw, lh, _ = pngio.lire_png(chemin)
    if w is not None:
        assert lw == w, f"{chemin} : largeur {lw} != {w}"
    if h is not None:
        assert lh == h, f"{chemin} : hauteur {lh} != {h}"


def main():
    config = lit_config()

    # 1. tileset généré par tools/gen-tileset.py
    verifie_png(os.path.join(RACINE, "assets", "meadow.png"), 576, 576)

    # 2. héros générés par gen-heros.js (Idle 2 frames, Walk 4 frames, 24×48)
    for d in ["Down", "Up", "Left", "Right"]:
        verifie_png(os.path.join(RACINE, "assets", f"heros-Idle-{d}.png"), 48, 48)
        verifie_png(os.path.join(RACINE, "assets", f"heros-Walk-{d}.png"), 96, 48)

    # 3. MonsPoches générés par tools/gen-monstres.js (planche 2 frames, 5 portraits 40×40)
    for c in config:
        dossier = os.path.join(RACINE, "assets", "monspoches", c["id"])
        verifie_png(os.path.join(dossier, "Idle-Anim.png"), h=None)  # planche 2 frames, taille variable
        for emo in EMOTIONS:
            verifie_png(os.path.join(dossier, "portraits", f"{emo}.png"), 40, 40)

    # 4. assets.js (75 assets : 1 tileset + 8 héros + 11 Idle + 55 portraits)
    assets = [("meadow", "assets/meadow.png")]
    for d in ["Down", "Up", "Left", "Right"]:
        assets.append((f"heros-Idle-{d}", f"assets/heros-Idle-{d}.png"))
        assets.append((f"heros-Walk-{d}", f"assets/heros-Walk-{d}.png"))
    for c in config:
        assets.append((f'mp-{c["id"]}-idle', f'assets/monspoches/{c["id"]}/Idle-Anim.png'))
        for emo in EMOTIONS:
            assets.append((f'mp-{c["id"]}-{emo}', f'assets/monspoches/{c["id"]}/portraits/{emo}.png'))
    assert len(assets) == 75, f"75 assets attendus, {len(assets)}"
    lignes = ["/* assets.js — généré par tools/build-assets.py (assembleur du pipeline libre) */",
              "window.ASSET_URLS = {"]
    for cle, url in assets:
        lignes.append(f' "{cle}": "{url}",')
    lignes.append("};")
    with open(os.path.join(RACINE, "assets.js"), "w", encoding="utf-8") as f:
        f.write("\n".join(lignes) + "\n")

    print(f"✅ build-assets : tileset + 8 héros + {len(config)} MonsPoches (Idle + {len(EMOTIONS)} émotions) "
          f"vérifiés, {len(assets)} assets dans assets.js")


if __name__ == "__main__":
    main()

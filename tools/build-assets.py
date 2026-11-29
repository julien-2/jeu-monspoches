#!/usr/bin/env python3
"""build-assets.py — prépare les assets du jeu depuis les fichiers bruts :
- recoupe le tileset TINY_MEADOW (601×601, cellules de 25 px avec 1 px de séparation)
  en 576×576 (24×24 tuiles de 24 px) -> assets/meadow.png ;
- extrait l'animation Idle de chaque MonsPoche depuis les zips PMD
  -> assets/monspoches/<id>/Idle-Anim.png + lit AnimData.xml (frames, durées) ;
- copie les portraits (5 émotions utilisées par le jeu) -> assets/monspoches/<id>/portraits/ ;
- écrit assets.js (registre des 75 assets) et monsters-config.js (config des 11 MonsPoches).
Exécuter après gen-heros.js."""
import os
import re
import shutil
import sys
import xml.etree.ElementTree as ET
import zipfile

ICI = os.path.dirname(os.path.abspath(__file__))
RACINE = os.path.dirname(ICI)
sys.path.insert(0, ICI)
import pngio  # noqa: E402

TS = 24  # taille d'une tuile

ROSTER = [
    # (id, nom, rarete)
    ("0001", "Bulbasaur", "commun"), ("0004", "Charmander", "commun"), ("0007", "Squirtle", "commun"),
    ("0002", "Ivysaur", "rare"), ("0005", "Charmeleon", "rare"), ("0008", "Wartortle", "rare"),
    ("0025", "Pikachu", "rare"), ("0133", "Eevee", "rare"),
    ("0003", "Venusaur", "legendaire"), ("0006", "Charizard", "legendaire"), ("0009", "Blastoise", "legendaire"),
]
EMOTIONS = ["Normal", "Surprised", "Happy", "Sad", "Joyous"]


def prep_tileset():
    w, h, px = pngio.lire_png(os.path.join(RACINE, "raw", "TINY_MEADOW.png"))
    assert (w, h) == (601, 601), f"tileset inattendu : {w}x{h}"
    # cellules de 25 px (24 utiles + 1 de séparation) -> 24×24 tuiles de 24 px
    sortie = []
    for y in range(576):
        ligne = []
        for x in range(576):
            ligne.append(px[(y // TS) * 25 + (y % TS)][(x // TS) * 25 + (x % TS)])
        sortie.append(ligne)
    pngio.ecrire_png(os.path.join(RACINE, "assets", "meadow.png"), 576, 576, sortie)
    return sortie


def extraire_monstre(mid):
    """Extrait Idle-Anim.png + AnimData (frames, durées) depuis le zip PMD."""
    zp = os.path.join(RACINE, "raw", f"mp-{mid}.zip")
    with zipfile.ZipFile(zp) as z:
        anim = z.read("Idle-Anim.png")
        arbre = ET.fromstring(z.read("AnimData.xml").decode("utf-8"))
    fw = fh = frames = durs = None
    for noeud in arbre.iter("Anim"):
        if noeud.findtext("Name") == "Idle":
            fw = int(noeud.findtext("FrameWidth"))
            fh = int(noeud.findtext("FrameHeight"))
            durs = [int(d.text) for d in noeud.find("Durations").findall("Duration")]
            frames = len(durs)
            break
    assert fw and fh and durs, f"Idle introuvable dans AnimData de {mid}"
    return anim, fw, fh, frames, durs


def verifie_planche(anim_bytes, fw, frames, mid):
    """Vérifie la largeur de la planche Idle sans la décoder entièrement (IHDR)."""
    import struct
    w = struct.unpack(">I", anim_bytes[16:20])[0]
    assert w == fw * frames, f"{mid} : planche Idle {w}px != {frames} frames × {fw}px"


def main():
    os.makedirs(os.path.join(RACINE, "assets", "monspoches"), exist_ok=True)
    prep_tileset()

    config = []
    for mid, nom, rarete in ROSTER:
        anim, fw, fh, frames, durs = extraire_monstre(mid)
        verifie_planche(anim, fw, frames, mid)
        dossier = os.path.join(RACINE, "assets", "monspoches", mid)
        os.makedirs(os.path.join(dossier, "portraits"), exist_ok=True)
        with open(os.path.join(dossier, "Idle-Anim.png"), "wb") as f:
            f.write(anim)
        for emo in EMOTIONS:
            src = os.path.join(RACINE, "raw", "portraits", mid, f"{emo}.png")
            shutil.copyfile(src, os.path.join(dossier, "portraits", f"{emo}.png"))
        config.append({"id": mid, "nom": nom, "rarete": rarete,
                       "fw": fw, "fh": fh, "frames": frames, "durs": durs})

    # monsters-config.js
    lignes = ["/* monsters-config.js — généré par tools/build-assets.py */",
              "window.MONSTRES_CFG = ["]
    for c in config:
        lignes.append(" {")
        lignes.append(f'  "id": "{c["id"]}",')
        lignes.append(f'  "nom": "{c["nom"]}",')
        lignes.append(f'  "rarete": "{c["rarete"]}",')
        lignes.append(f'  "fw": {c["fw"]},')
        lignes.append(f'  "fh": {c["fh"]},')
        lignes.append(f'  "frames": {c["frames"]},')
        lignes.append('  "durs": [')
        lignes.append(",\n".join("   " + str(d) for d in c["durs"]))
        lignes.append("  ]")
        lignes.append(" },")
    lignes.append("];")
    with open(os.path.join(RACINE, "monsters-config.js"), "w", encoding="utf-8") as f:
        f.write("\n".join(lignes) + "\n")

    # assets.js (75 assets : 1 tileset + 8 héros + 11 Idle + 55 portraits)
    assets = [("meadow", "assets/meadow.png")]
    for d in ["Down", "Up", "Left", "Right"]:
        assets.append((f"heros-Idle-{d}", f"assets/heros-Idle-{d}.png"))
        assets.append((f"heros-Walk-{d}", f"assets/heros-Walk-{d}.png"))
    for c in config:
        assets.append((f'mp-{c["id"]}-idle', f'assets/monspoches/{c["id"]}/Idle-Anim.png'))
        for emo in EMOTIONS:
            assets.append((f'mp-{c["id"]}-{emo}', f'assets/monspoches/{c["id"]}/portraits/{emo}.png'))
    assert len(assets) == 75, f"75 assets attendus, {len(assets)}"
    lignes = ["/* assets.js — généré par tools/build-assets.js */", "window.ASSET_URLS = {"]
    for cle, url in assets:
        lignes.append(f' "{cle}": "{url}",')
    lignes.append("};")
    with open(os.path.join(RACINE, "assets.js"), "w", encoding="utf-8") as f:
        f.write("\n".join(lignes) + "\n")

    print(f"✅ build-assets : tileset 576×576, {len(config)} MonsPoches (Idle + {len(EMOTIONS)} émotions), "
          f"{len(assets)} assets dans assets.js")


if __name__ == "__main__":
    main()

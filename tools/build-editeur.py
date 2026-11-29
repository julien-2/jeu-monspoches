#!/usr/bin/env python3
"""build-editeur.py — assemble l'éditeur de zones autonome (monspoches-editeur-zones.html).
   Inligne zones-core.js, monsters-config.js, map.js, le tileset et les portraits,
   à partir du template editeur-zones-template.html.
   Usage : python3 tools/build-editeur.py"""
import base64
import re
import json
import sys
from pathlib import Path

RACINE = Path(__file__).resolve().parent.parent   # iter1/
template = (RACINE / "editeur-zones-template.html").read_text(encoding="utf-8")


def datauri(chemin: Path) -> str:
    return "data:image/png;base64," + base64.b64encode(chemin.read_bytes()).decode("ascii")


def remplace(marqueur: str, contenu: str) -> None:
    global template
    assert marqueur in template, f"marqueur absent du template : {marqueur}"
    template = template.replace(marqueur, contenu, 1)


# 1. le cœur partagé (classification des tuiles, rives, validation)
remplace("/*__ZONES_CORE__*/", (RACINE / "zones-core.js").read_text(encoding="utf-8"))
# 2. la configuration des 11 monstres
remplace("/*__MONSTERS_CFG__*/", (RACINE / "monsters-config.js").read_text(encoding="utf-8"))
# 3. la Prairie Miniature comme zone d'exemple
remplace("/*__MAP_JS__*/", (RACINE / "map.js").read_text(encoding="utf-8"))
# 4. le tileset en image intégrée
remplace("__TILESET_DATAURI__", datauri(RACINE / "assets" / "meadow.png"))
# 5. les portraits (un par monstre, pour la liste à cocher)
cfg = (RACINE / "monsters-config.js").read_text(encoding="utf-8")
ids = re.findall(r'"id":\s*"(m\d+)"', cfg)
assert len(ids) == 11, f"{len(ids)} monstres trouvés dans monsters-config.js"
portraits = [{"id": i, "src": datauri(RACINE / "assets" / "monspoches" / i / "portraits" / "Normal.png")}
             for i in ids]
remplace("__PORTRAITS_JSON__", json.dumps(portraits))

# vérifications finales
for marqueur in ["__ZONES_CORE__", "__MONSTERS_CFG__", "__MAP_JS__",
                 "__TILESET_DATAURI__", "__PORTRAITS_JSON__"]:
    assert marqueur not in template, f"marqueur non remplacé : {marqueur}"
assert "</script" not in (RACINE / "zones-core.js").read_text(encoding="utf-8").lower()
assert template.count("<script>") == 1, "un seul bloc de script attendu"

sortie = RACINE / "monspoches-editeur-zones.html"
sortie.write_text(template, encoding="utf-8")
print(f"monspoches-editeur-zones.html : {sortie.stat().st_size:,} octets "
      f"(tileset + {len(portraits)} portraits intégrés)")

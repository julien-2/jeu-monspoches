#!/usr/bin/env python3
"""build-single.py — assemble le jeu en UN fichier HTML autonome (monspoches-iteration2.html).
   - inline les 9 scripts dans l'ordre exact d'index.html,
   - remplace chaque asset PNG par une data:URI base64,
   - écrit build-report.json (liste des scripts) pour les tests BUILD=1.
   Usage : python3 build-single.py"""
import base64
import json
import re
from pathlib import Path

RACINE = Path(__file__).resolve().parent
SCRIPTS = ["phaser.min.js", "assets.js", "zones-core.js", "map.js",
           "monsters-config.js", "personnages-config.js", "qcm-bank.js", "logic.js", "game.js"]

html = (RACINE / "index.html").read_text(encoding="utf-8")

# --- 1. l'ordre des balises <script src> doit correspondre à SCRIPTS ---
balises = re.findall(r'<script src="([^"]+)"></script>', html)
assert balises == SCRIPTS, f"ordre des scripts inattendu : {balises}"

remplaces = 0
for nom in SCRIPTS:
    code = (RACINE / nom).read_text(encoding="utf-8")
    if nom == "assets.js":
        # --- 2. les assets deviennent des data:URI ---
        def en_datauri(m):
            chemin = RACINE / m.group(1)
            data = base64.b64encode(chemin.read_bytes()).decode("ascii")
            return f'"data:image/png;base64,{data}"'
        code, n = re.subn(r'"(assets/[A-Za-z0-9_\-./]+\.png)"', en_datauri, code)
        assert n == 193, f"{n} assets remplacés (attendu 193)"
    assert "</script" not in code.lower(), f"{nom} contient </script> !"
    html = html.replace(f'<script src="{nom}"></script>', f"<script>\n{code}\n</script>", 1)
    remplaces += 1

assert remplaces == 9, f"{remplaces} scripts inlinés (attendu 9)"
assert 'src="assets/' not in html, "il reste des assets externes"
assert html.count("<script>") == 9, "9 blocs de scripts attendus"

# --- 3. sortie ---
(RACINE / "monspoches-iteration2.html").write_text(html, encoding="utf-8")
(RACINE / "build-report.json").write_text(
    json.dumps({"scripts": SCRIPTS}, indent=1), encoding="utf-8")
taille = len(html.encode("utf-8"))
print(f"monspoches-iteration2.html : {taille:,} octets, 9 scripts inlinés, 193 assets embarqués")

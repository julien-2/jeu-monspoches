# MonsPoches 🎒🐱

Jeu éducatif 2D façon **Pokémon Rouge**, jouable hors ligne dans un navigateur,
pour réviser les **QCM de CE1** (français + maths, période 1 à 5) : les rencontres
de monstres se résolvent par des questions, et les bonnes réponses capturent !

> Projet personnel, conçu pour l'itération 1 : une zone (la Prairie Miniature),
> 11 espèces à capturer, un éditeur de zones pour créer les suivantes.

## 🕹️ Jouer

1. Ouvrir **`monspoches-iteration1.html`** dans un navigateur (Firefox, Chrome…).
   Tout est embarqué dans ce fichier unique : aucun réseau, aucune installation.
2. Se déplacer avec les **flèches** ou **ZQSD/WASD**, marcher dans les **herbes hautes**
   🌾 pour déclencher une rencontre.
3. Répondre aux questions : **2/3 justes = capture**, **3/3 = capture BRILLANT ✨**.
4. **C** ouvre la collection, **P** les paramètres (zoom, thèmes de questions, son,
   zones), **Échap** ferme le panneau ouvert.

## 🗺️ Éditeur de zones

**`monspoches-editeur-zones.html`** permet de créer ses propres zones : peindre
herbes hautes, eau (rives calculées automatiquement), sable, buissons, poser des
liens entre zones et le point de départ, choisir les monstres et leurs fréquences.
On exporte la zone en JSON, puis dans le jeu : **P → Zones → coller → Importer**.

Le format `zones-monspoches/v1` est documenté dans `zones-core.js` ; l'itération 2
(village, PNJ) l'utilisera tel quel.

## 📁 Structure

| Fichier | Rôle |
| --- | --- |
| `index.html` + `game.js` | le jeu (scènes Phaser Monde + Combat) |
| `logic.js` | logique pure : rencontres, QCM, sauvegarde (localStorage) |
| `zones-core.js` | cœur partagé jeu/éditeur : tuiles, rives automatiques, validation |
| `map.js` | la Prairie Miniature (générée) |
| `qcm-bank.js` | banque de 998 questions CE1 (7 domaines, 3 niveaux, générée) |
| `monsters-config.js`, `assets.js` | configuration des 11 monstres et des 75 assets |
| `chibi.js`, `gen-heros.js` | génération du sprite du héros (libre de droits) |
| `editeur-zones-template.html` | template de l'éditeur de zones |
| `test-logic.js`, `test-game.js`, `test-editeur.js` | suites de tests Node (136 assertions) |
| `build-single.py` | assemble le monofichier `monspoches-iteration1.html` |
| `tools/` | pipeline de génération des assets et de la banque de questions |

## 🔁 Régénérer les fichiers générés

Les fichiers binaires (PNG) ne sont pas versionnés dans ce dépôt ; tout se régénère :

```bash
# 1. le tileset, les 11 monstres et leurs portraits → assets/ + assets.js + monsters-config.js
#    (nécessite les archives sources dans raw/ , voir tools/build-assets.py)
python3 tools/build-assets.py

# 2. le héros chibi (libre de droits, généré par code)
node gen-heros.js

# 3. la banque de questions CE1 (déterministe, seed 20261129)
python3 tools/gen-qcm.py

# 4. les livrables
python3 build-single.py           # → monspoches-iteration1.html
python3 tools/build-editeur.py     # → monspoches-editeur-zones.html
python3 tools/gen-apercu.py        # → meadow-map.png (aperçu de la carte)
```

## 📦 Fichiers volumineux (non versionnés)

Pour garder le dépôt léger, trois fichiers ne sont pas commités et se
régénèrent ou retéléchargent en une commande :

| Fichier | Comment l'obtenir |
| --- | --- |
| `phaser.min.js` | `curl -O https://cdn.jsdelivr.net/npm/phaser@4.0.0/dist/phaser.min.js` |
| `monspoches-iteration1.html` | `python3 build-single.py` (après le pipeline ci-dessus) |
| `meadow-map.png` | `python3 tools/gen-apercu.py` |

`monspoches-editeur-zones.html`, autonome et léger, est en revanche versionné
tel quel. Les PNG du dossier `assets/` ne sont pas versionnés (licences :
voir ci-dessous) : ils se régénèrent par `tools/build-assets.py`, qui
télécharge le tileset (`keldaan-ag/pokemon-mystery-dungeon-tilesets`,
`public/tilesets/TINY_MEADOW.png`), les sprites
(`spriteserver.pmdcollab.org/assets/<id>/sprites.zip`) et les portraits
(`raw.githubusercontent.com/PMDCollab/SpriteCollab/master/portrait/<id>/<Émotion>.png`).

## ✅ Tests

```bash
node test-logic.js    # logique pure + zones-core + banque (51 assertions)
node test-game.js     # jeu complet avec harnais Phaser/DOM factice (43 assertions)
node test-editeur.js  # éditeur construit (42 assertions)

BUILD=1 node test-logic.js   # vérifie en plus le monofichier construit
BUILD=1 node test-game.js
```

## ⚖️ Licences

- **Code du jeu, éditeur, pipeline, banque de questions** : réutilisables librement
  pour un usage personnel/familial.
- **Sprites des monstres (PMD SpriteCollab)** : CC BY-NC, © Chunsoft/Nintendo -
  usage **personnel uniquement**, jamais de redistribution publique.
  C'est pourquoi ce dépôt est **privé** et ne contient pas les PNG.
- **Héros chibi** : généré par code (`gen-heros.js`), libre de droits.

---
Itération 1 · Prairie Miniature · 29/11/2026

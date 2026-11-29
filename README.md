# MonsPoches 🎒🌱

Jeu éducatif 2D façon **Pokémon Rouge**, jouable hors ligne dans un navigateur,
pour réviser les **QCM de CE1** (français + maths, période 1 à 5) : les rencontres
de monstres se résolvent par des questions, et les bonnes réponses capturent !

> Itération 1 : une zone (la Prairie Miniature), 11 espèces à capturer,
> un éditeur de zones pour créer les suivantes.
> **Tous les graphismes et sons sont générés par code : le jeu est 100 % libre
> de droits et peut être publié en ligne.**

## 🌐 Jouer en ligne

Une fois GitHub Pages activé (voir ci-dessous), le jeu est servi par Actions :

- **Jeu** : <https://julien-2.github.io/jeu-monspoches/>
- **Éditeur de zones** : <https://julien-2.github.io/jeu-monspoches/editeur.html>

Sinon, ouvrir localement **`monspoches-iteration1.html`** dans un navigateur
(Firefox, Chrome…) : tout est embarqué dans ce fichier unique, aucun réseau requis.

### Réglages GitHub Pages (une fois)

1. **Settings → Pages → Source : « GitHub Actions »**
2. Rendre le dépôt public pour un site public (Settings → General →
   Danger Zone → Change visibility) — obligatoire pour un site visible par tous.

Le workflow `.github/workflows/pages.yml` reconstruit alors tout à chaque push
sur `main` : assets, banque de questions, tests, monofichiers, puis déploiement.

## 🕹️ Comment jouer

1. Se déplacer avec les **flèches** ou **ZQSD/WASD**, marcher dans les **herbes
   hautes** 🌾 pour déclencher une rencontre.
2. Répondre aux questions : **2/3 justes = capture**, **3/3 = capture BRILLANT ✨**.
3. **C** ouvre la collection, **P** les paramètres (zoom, thèmes de questions,
   son, zones), **Échap** ferme le panneau ouvert.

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
| `monsters-config.js`, `assets.js` | configuration des 11 MonsPoches et des 75 assets |
| `chibi.js`, `gen-heros.js` | génération du sprite du héros |
| `tools/gen-tileset.py` | génération du tileset de prairie (576×576, pixel art original) |
| `tools/gen-monstres.js` | génération des 11 MonsPoches et de leurs portraits |
| `editeur-zones-template.html` | template de l'éditeur de zones |
| `test-logic.js`, `test-game.js`, `test-editeur.js` | suites de tests Node (136 assertions) |
| `build-single.py` | assemble le monofichier `monspoches-iteration1.html` |
| `.github/workflows/pages.yml` | build + déploiement GitHub Pages |
| `tools/` | pipeline de génération des assets et de la banque de questions |

## 🔁 Régénérer tout (pipeline 100 % libre)

Aucun fichier binaire n'est versionné : tout est régénéré par code, sans aucun
asset tiers ni téléchargement de contenu soumis à licence (sauf Phaser, voir plus bas).

```bash
curl -sSfL -o phaser.min.js https://cdn.jsdelivr.net/npm/phaser@4.0.0/dist/phaser.min.js

node gen-heros.js              # 8 spritesheets du héros chibi → assets/
python3 tools/gen-tileset.py   # tileset de prairie original → assets/meadow.png
node tools/gen-monstres.js     # 11 MonsPoches + portraits → assets/monspoches/ + monsters-config.js
python3 tools/gen-qcm.py       # banque de 998 questions CE1 (déterministe) → qcm-bank.js
python3 tools/build-assets.py   # vérifie les PNG générés → assets.js (75 entrées)

python3 build-single.py        # → monspoches-iteration1.html (jeu autonome)
python3 tools/build-editeur.py # → monspoches-editeur-zones.html (éditeur autonome)
python3 tools/gen-apercu.py    # → meadow-map.png (aperçu de la carte)
```

C'est exactement ce que fait le workflow GitHub Pages à chaque push.

## ✅ Tests

```bash
node test-logic.js    # logique pure + zones-core + banque (51 assertions)
node test-game.js     # jeu complet avec harnais Phaser/DOM factice (43 assertions)
node test-editeur.js  # éditeur construit (42 assertions)

BUILD=1 node test-logic.js   # vérifie en plus le monofichier construit
BUILD=1 node test-game.js
```

## ⚖️ Licences

- **Code du jeu, éditeur, pipeline, banque de questions** : réutilisables
  librement pour un usage personnel/familial.
- **Tous les graphismes** (tileset, héros, 11 MonsPoches, portraits) et les
  sons (synthétisés par WebAudio) : **générés par code pour ce projet**,
  aucun asset tiers, libre de publication.
- **Phaser 4** (fichier vendor non versionné) : MIT.

---
Itération 1 · Prairie Miniature · 29/11/2026

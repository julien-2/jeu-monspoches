# MonsPoches 🎒🌱

Jeu éducatif 2D façon **Pokémon Rouge**, jouable hors ligne dans un navigateur,
pour réviser les **QCM de CE1** (français + maths, période 1 à 5) : les rencontres
de monstres se résolvent par des questions, et les bonnes réponses capturent !

> Itération 2 : la **Prairie Miniature** et le **Bourg des Coccinelles** (village
> avec 7 PNJ), un **compagnon MonsPoche** qui suit le héros, une **boutique de
> tenues**, et 11 espèces à capturer. L'éditeur de zones crée les suivantes.
> **Tous les graphismes et sons sont générés par code : le jeu est 100 % libre
> de droits et peut être publié en ligne.**

## 🌐 Jouer en ligne

Une fois GitHub Pages activé (voir ci-dessous), le jeu est servi par Actions :

- **Jeu** : <https://julien-2.github.io/jeu-monspoches/>
- **Éditeur de zones** : <https://julien-2.github.io/jeu-monspoches/editeur.html>

Sinon, ouvrir localement **`monspoches-iteration2.html`** dans un navigateur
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
3. Le **premier MonsPoche capturé devient le compagnon** : il suit le héros
   partout 🐾.
4. Au nord de la prairie, le sentier mène au **Bourg des Coccinelles** :
   **Entrée** (ou Espace) pour parler aux habitants, ou cogne-toi simplement
   à eux. La **Coiffeuse Rieuse** propose d'essayer des **tenues** 👗.
5. **C** ouvre la collection, **P** les paramètres (zoom, thèmes de questions,
   son, zones), **Échap** ferme le panneau ouvert.

## 🗺️ Éditeur de zones

**`monspoches-editeur-zones.html`** permet de créer ses propres zones : peindre
herbes hautes, eau (rives calculées automatiquement), sable, buissons, et depuis
l'itération 2 les **tuiles du village** (arbre, dalle, clôture, panneau, puits
et l'outil **Maison 3×2** : toit + murs + porte), poser des liens entre zones et
le point de départ, choisir les monstres et leurs fréquences.
On exporte la zone en JSON, puis dans le jeu : **P → Zones → coller → Importer**.

Le format `zones-monspoches/v1` est documenté dans `zones-core.js` ; le champ
optionnel `pnj` (itération 2) permet de placer des PNJ dans une zone
(personnages connus, tuile praticable libre, répliques, action optionnelle).

## 📁 Structure

| Fichier | Rôle |
| --- | --- |
| `index.html` + `game.js` | le jeu (scènes Phaser Monde + Combat, PNJ, boutique, compagnon) |
| `logic.js` | logique pure : rencontres, QCM, compagnon, tenues, sauvegarde (localStorage) |
| `zones-core.js` | cœur partagé jeu/éditeur : tuiles, rives automatiques, validation, PNJ |
| `map.js` | la Prairie Miniature et le Bourg des Coccinelles (générés) |
| `qcm-bank.js` | banque de 998 questions CE1 (7 domaines, 3 niveaux, générée) |
| `monsters-config.js`, `personnages-config.js`, `assets.js` | configuration des 11 MonsPoches, des 14 personnages et des 193 assets |
| `chibi.js`, `gen-heros.js` | génération des 14 personnages chibi (héros, 6 tenues, 7 PNJ) |
| `tools/gen-tileset.py` | génération du tileset prairie + village (576×576, pixel art original) |
| `tools/gen-monstres.js` | génération des 11 MonsPoches et de leurs portraits |
| `editeur-zones-template.html` | template de l'éditeur de zones |
| `test-logic.js`, `test-game.js`, `test-editeur.js` | suites de tests Node (162 assertions) |
| `build-single.py` | assemble le monofichier `monspoches-iteration2.html` |
| `.github/workflows/pages.yml` | build + déploiement GitHub Pages |
| `tools/` | pipeline de génération des assets et de la banque de questions |

## 🔁 Régénérer tout (pipeline 100 % libre)

Aucun fichier binaire n'est versionné : tout est régénéré par code, sans aucun
asset tiers ni téléchargement de contenu soumis à licence (sauf Phaser, voir plus bas).

```bash
curl -sSfL -o phaser.min.js https://cdn.jsdelivr.net/npm/phaser@4.0.0/dist/phaser.min.js

node gen-heros.js              # 14 personnages chibi (8 sheets + portrait chacun) → assets/
python3 tools/gen-tileset.py   # tileset prairie + village original → assets/meadow.png
node tools/gen-monstres.js     # 11 MonsPoches + portraits → assets/monspoches/ + monsters-config.js
python3 tools/gen-qcm.py       # banque de 998 questions CE1 (déterministe) → qcm-bank.js
python3 tools/build-assets.py  # vérifie les PNG générés → assets.js (193 entrées)

python3 build-single.py        # → monspoches-iteration2.html (jeu autonome)
python3 tools/build-editeur.py # → monspoches-editeur-zones.html (éditeur autonome)
python3 tools/gen-apercu.py    # → meadow-map.png + bourg-map.png (aperçus des cartes)
```

C'est exactement ce que fait le workflow GitHub Pages à chaque push.

## ✅ Tests

```bash
node test-logic.js    # logique pure + zones-core + village/PNJ/compagnon (64 assertions)
node test-game.js     # jeu complet avec harnais Phaser/DOM factice (53 assertions)
node test-editeur.js  # éditeur construit (45 assertions)

BUILD=1 node test-logic.js   # vérifie en plus le monofichier construit
BUILD=1 node test-game.js
```

Le workflow CI construit d'abord les livrables, puis lance les tests en mode
`BUILD=1` : `test-editeur.js` teste toujours l'éditeur **construit**
(`monspoches-editeur-zones.html`), jamais les sources seules.

## ⚖️ Licences

- **Code du jeu, éditeur, pipeline, banque de questions** : réutilisables
  librement pour un usage personnel/familial.
- **Tous les graphismes** (tileset, 14 personnages chibi, 11 MonsPoches,
  portraits) et les sons (synthétisés par WebAudio) : **générés par code pour
  ce projet**, aucun asset tiers, libre de publication.
- **Phaser 4** (fichier vendor non versionné) : MIT.

---
Itération 2 · Prairie et Bourg des Coccinelles · 29/11/2026

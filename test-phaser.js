/* test-phaser.js — vérifie AVEC LE VRAI PHASER 4 la sémantique des frames.
 *
 * Contexte (bug itération 2) : une texture chargée via load.image n'a QUE la frame
 * __BASE ; add.image(..., numéro) replie alors sur le tileset ENTIER (576×576 par
 * tuile). Ce test exige donc que le tileset soit chargé en spritesheet, et vérifie
 * que chaque mécanisme de frame se comporte comme attendu au niveau objet.
 *
 * Il tourne sous Node avec le vrai phaser.min.js (téléchargé par le workflow) et
 * des doublures minimales de l'environnement navigateur. Aucun rendu : on teste
 * les textures et les objets, pas le GPU.
 */
"use strict";
var assert = require("assert");
var fs = require("fs");
var path = require("path");

/* ---------- doublures du navigateur (le minimum pour charger le bundle) ---------- */
function ctx2d() {
  return new Proxy({}, {
    get: function (cible, prop) {
      if (prop === "measureText") return function () { return { width: 0 }; };
      if (prop === "getImageData") return function (x, y, w, h) { return { data: new Uint8ClampedArray(w * h * 4) }; };
      if (prop === "createLinearGradient" || prop === "createRadialGradient") return function () { return { addColorStop: function () {} }; };
      return function () {};
    },
    set: function () { return true; }
  });
}
var canvasStub = function () {
  return { width: 0, height: 0, style: {}, getContext: function () { return ctx2d(); },
           addEventListener: function () {}, removeEventListener: function () {} };
};
global.document = {
  createElement: function (tag) { return tag === "canvas" ? canvasStub() : { style: {} }; },
  documentElement: { style: {} },
  addEventListener: function () {}, removeEventListener: function () {}
};
/* Node 20 n'a pas de navigator global (il arrive en Node 21) ; Node 21+ l'expose
 * en lecture seule. Dans les deux cas, Phaser attend navigator.maxTouchPoints. */
if (typeof global.navigator === "undefined" || global.navigator === null) {
  global.navigator = { maxTouchPoints: 0, userAgent: "node", platform: "node" };
} else {
  try {
    Object.defineProperty(global.navigator, "maxTouchPoints", { value: 0, configurable: true });
  } catch (e) { /* déjà présent : rien à faire */ }
}
global.Image = function () {
  var img = { width: 0, height: 0, onload: null, onerror: null, src: "" };
  Object.defineProperty(img, "src", {
    set: function (v) { this._src = v; },
    get: function () { return this._src; }
  });
  return img;
};
global.requestAnimationFrame = function () { return 0; };
global.HTMLCanvasElement = function HTMLCanvasElement() {};
global.HTMLVideoElement = function HTMLVideoElement() {};
global.HTMLImageElement = function HTMLImageElement() {};
global.location = { href: "http://localhost/", protocol: "http:" };
global.window = global;

var chemin = path.join(__dirname, "phaser.min.js");
assert.ok(fs.existsSync(chemin), "phaser.min.js absent : lance `curl -o phaser.min.js <url phaser@4>`");
var Phaser = require(chemin);
assert.ok(Phaser && Phaser.Textures, "le bundle Phaser 4 expose bien Textures");
assert.ok(/^4\./.test(Phaser.VERSION || ""), "Phaser 4 attendu (trouvé : " + (Phaser.VERSION || "?") + ")");

/* un TextureManager autonome (pas besoin d'un Game complet) */
var tm = new Phaser.Textures.TextureManager({ events: { once: function () {}, on: function () {}, off: function () {} }, config: {} });

/* une scène minimale pour les GameObjets : le strict nécessaire pour setTexture.
 * sys est un Proxy : les propriétés inconnues renvoient des no-ops. */
var sysBase = {
  textures: tm,
  queueDepthSort: function () {},
  events: { on: function () {}, off: function () {}, once: function () {}, emit: function () {} },
  updateList: { add: function () {}, remove: function () {} },
  anims: { on: function () {}, off: function () {}, once: function () {}, emit: function () {},
           exists: function () { return false; }, get: function () { return null; },
           create: function () {}, remove: function () {} },
  settings: { active: true, visible: true }
};
var sceneStub = new Proxy({ sys: null }, {
  get: function (cible, prop) {
    if (prop === "sys") return sysProxy;
    if (prop === "textures") return tm;
    if (prop === "events") return sysBase.events;
    return cible[prop];
  }
});
var sysProxy = new Proxy(sysBase, {
  get: function (cible, prop) {
    if (prop in cible) return cible[prop];
    return function () {};
  }
});

var ok = 0;
function verifie(label, fn) {
  fn();
  ok++;
  console.log("test-phaser : " + label + " OK");
}

/* ================= 1. le tileset en spritesheet : 576 frames réelles ================= */
verifie("le tileset 576×576 en spritesheet 24×24 donne 576 frames + __BASE", function () {
  tm.addSpriteSheet("tuiles-ok", { width: 576, height: 576 }, { frameWidth: 24, frameHeight: 24 });
  var tex = tm.get("tuiles-ok");
  assert.ok(tex.has(34), "la frame 34 (ARBRE) existe");
  var f = tex.get(34);
  assert.strictEqual(f.cutWidth, 24, "frame 34 : 24 de large");
  assert.strictEqual(f.cutHeight, 24, "frame 34 : 24 de haut");
  var n = 0;
  for (var i = 0; i < 576; i++) if (tex.has(i)) n++;
  assert.strictEqual(n, 576, "576 frames de tuiles");
});

/* ================= 2. une texture load.image n'a QUE __BASE ================= */
verifie("une texture image + frame numérique replie sur __BASE (le bug)", function () {
  tm.addImage("tuiles-image", { width: 576, height: 576 });
  var tex = tm.get("tuiles-image");
  assert.ok(!tex.has(34), "pas de frame 34 sur une texture image");
  var f = tex.get(34);
  assert.strictEqual(f.name, "__BASE", "repli sur __BASE");
  assert.strictEqual(f.cutWidth, 576, "__BASE = tileset entier : c'est le bug de l'itération 2");
});

/* ================= 3. GameObjects.Image : frame numérique sur spritesheet ================= */
verifie("Image avec frame 34 sur spritesheet pointe la bonne tuile", function () {
  var Image = Phaser.GameObjects.Image;
  assert.ok(Image, "Phaser.GameObjects.Image exposé");
  var img = new Image(sceneStub, 0, 0, "tuiles-ok", 34);
  assert.strictEqual(img.frame.name, 34, "frame 34 appliquée");
  assert.strictEqual(img.frame.cutWidth, 24, "24 de large");
  assert.strictEqual(img.width, 24, "taille de l'objet = une tuile");

});

/* ================= 4. GameObjects.Sprite : frame 0 sur une planche 48×48 ================= */
verifie("Sprite (frame 0) sur planche 24×48 affiche une seule figure", function () {
  tm.addSpriteSheet("perso-idle", { width: 48, height: 48 }, { frameWidth: 24, frameHeight: 48 });
  var Sprite = Phaser.GameObjects.Sprite;
  assert.ok(Sprite, "Phaser.GameObjects.Sprite exposé");
  var s = new Sprite(sceneStub, 0, 0, "perso-idle", 0);
  assert.strictEqual(s.frame.name, 0, "frame 0 appliquée");
  assert.strictEqual(s.frame.cutWidth, 24, "une seule figure : 24 de large, pas 48");
  assert.strictEqual(s.width, 24, "taille de l'objet = une figure");

});

/* ================= 5. planches réelles du jeu : mêmes dimensions ================= */
verifie("les planches du jeu ont les dimensions attendues par les spritesheets", function () {
  /* les mêmes constantes que game.js : TS = 24, planches persos 48×48 (Idle) et 96×48 (Walk) */
  var TS = 24;
  [48, 96].forEach(function (largeur) {
    var feuille = largeur / TS;                    /* 2 figures (Idle) ou 4 (Walk) */
    tm.addSpriteSheet("planche-" + largeur, { width: largeur, height: 48 }, { frameWidth: TS, frameHeight: 48 });
    var tex = tm.get("planche-" + largeur);
    for (var i = 0; i < feuille; i++) {
      assert.ok(tex.has(i), "frame " + i + " de la planche " + largeur + " présente");
    }
    assert.ok(!tex.has(feuille), "pas de frame au-delà de la planche");
  });
});

console.log("test-phaser.js : " + ok + " vérifications OK (vrai Phaser " + (Phaser.VERSION || "4") + ")");

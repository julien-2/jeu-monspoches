/* test-game.js — tests du jeu complet (game.js) dans Node, avec un harnais Phaser + DOM factice.
   Usage : node test-game.js           (sources)
           BUILD=1 node test-game.js    (scripts extraits du monofichier, phaser filtré) */
"use strict";
var fs = require("fs"), path = require("path"), vm = require("vm"), assert = require("assert");

var RACINE = __dirname;
var ok = 0, ko = 0;
function test(desc, fn) {
  try { fn(); ok++; }
  catch (e) { ko++; console.log("ÉCHEC : " + desc + " → " + e.message); }
}
function eq(act, exp, desc) {
  var ja = JSON.stringify(act), je = JSON.stringify(exp);
  assert.ok(ja === je, desc + " (attendu " + je + ", obtenu " + ja + ")");
}
function assertVrai(cond, desc) { assert.ok(cond, desc); }

/* ================= harnais : temps contrôlé ================= */
var TIMERS = [];   // setTimeout factices
var DELAI = [];    // time.delayedCall factices
function videTimers() { var t = TIMERS.splice(0); t.forEach(function (fn) { fn(); }); }
function videDelais() { var t = DELAI.splice(0); t.forEach(function (fn) { fn(); }); }

/* ================= harnais : DOM factice ================= */
function nouvelEl(id) {
  var e = {
    id: id, hidden: false, children: [], _attrs: {}, value: "", textContent: "",
    _inner: "", onclick: null, _cl: new Set(),
    setAttribute: function (k, v) { this._attrs[k] = String(v); },
    getAttribute: function (k) { return this._attrs[k] === undefined ? null : this._attrs[k]; },
    appendChild: function (c) { this.children.push(c); return c; },
    removeChild: function (c) { var i = this.children.indexOf(c); if (i >= 0) this.children.splice(i, 1); },
    click: function () { if (typeof this.onclick === "function") this.onclick({ key: "Enter", code: "Enter" }); },
    select: function () {}
  };
  Object.defineProperty(e, "innerHTML", {
    get: function () { return this._inner; },
    set: function (v) { this._inner = String(v); this.children = []; }   // remplacer le HTML vide les enfants
  });
  Object.defineProperty(e, "className", {
    get: function () { return Array.from(e._cl).join(" "); },
    set: function (v) { e._cl = new Set(String(v).split(/\s+/).filter(Boolean)); }
  });
  e.classList = {
    add: function () { for (var i = 0; i < arguments.length; i++) e._cl.add(arguments[i]); },
    remove: function () { for (var i = 0; i < arguments.length; i++) e._cl.delete(arguments[i]); },
    contains: function (c) { return e._cl.has(c); }
  };
  return e;
}
var IDS = ["cadre", "jeu", "hud", "hud-captures", "hud-especes", "astuce", "toast", "qcm",
  "qcm-titre", "qcm-question", "qcm-choix", "qcm-feedback", "qcm-continuer", "collection",
  "collection-liste", "parametres", "par-grille", "par-zoom", "par-themes", "par-son",
  "par-volume", "par-volume-val", "par-zone-json", "par-zone-importer", "par-zone-prairie",
  "par-stats", "par-export", "par-import", "par-effacer", "par-json",
  "dialogue", "dialogue-portrait", "dialogue-nom", "dialogue-texte", "dialogue-continuer",
  "boutique", "boutique-liste"];
var DOC_LISTENERS = [];
var DOC = {
  _ids: {},
  getElementById: function (id) {
    if (!this._ids[id]) throw new Error("id DOM inconnu : " + id);
    return this._ids[id];
  },
  createElement: function (tag) { return nouvelEl("__" + tag); },
  createTextNode: function (t) { return { textContent: t }; },
  addEventListener: function (evt, fn) { DOC_LISTENERS.push(fn); },
  removeEventListener: function (evt, fn) {
    var i = DOC_LISTENERS.indexOf(fn); if (i >= 0) DOC_LISTENERS.splice(i, 1);
  },
  querySelectorAll: function (sel) {
    if (sel === ".par-theme") {
      var cont = this._ids["par-themes"];
      return cont ? cont.children.filter(function (c) { return c._cl.has("par-theme"); }) : [];
    }
    return [];
  },
  body: { appendChild: function () {} }
};
IDS.forEach(function (id) { DOC._ids[id] = nouvelEl(id); });
/* les panneaux démarrent fermés (comme dans index.html) */
["qcm", "qcm-feedback", "qcm-continuer", "collection", "parametres", "dialogue", "boutique"].forEach(function (id) {
  DOC._ids[id].hidden = true;
});

function el(id) { return DOC.getElementById(id); }

/* ================= harnais : Phaser factice ================= */
var SCENES = {};      // { key: {cls, instance, active} }
var CURSEURS = { up: { isDown: false }, down: { isDown: false }, left: { isDown: false }, right: { isDown: false } };

function mkObj(moi, tex) {
  var o = {
    _texture: tex, x: 0, y: 0, alpha: 1, scale: 1, visible: true,
    anims: { currentAnim: null },
    play: function (k) { this.anims.currentAnim = { key: k }; return this; },
    setTexture: function (t) { this._texture = t; return this; },
    setOrigin: function () { return this; },
    setDepth: function () { return this; },
    setScale: function () { return this; },
    setPosition: function (x, y) { this.x = x; this.y = y; return this; },
    destroy: function () { this._detruit = true; }
  };
  return o;
}
function mkAnims(moi) {
  return {
    _a: {},
    exists: function (k) { return !!this._a[k]; },
    create: function (cfg) { this._a[cfg.key] = cfg; },
    get: function (k) { return this._a[k]; }
  };
}
function mkTime(moi) {
  return { delayedCall: function (ms, fn) { DELAI.push(fn); return { remove: function () {} }; } };
}
function mkTweens(moi) {
  return {
    add: function (cfg) {
      /* le tween joue instantanément : onComplete synchrones (tests déterministes) */
      if (cfg.onComplete) cfg.onComplete();
    }
  };
}
function mkCam(moi) {
  return {
    _zoom: 1,
    setZoom: function (z) { this._zoom = z; return this; },
    setBounds: function () { return this; },
    startFollow: function () { return this; },
    setBackgroundColor: function () { return this; },
    centerOn: function () { return this; },
    flash: function () { return this; },
    fadeOut: function () { return this; },    // présent même ici : le jeu les garde sous if
    fadeIn: function () { return this; }
  };
}
function mkKeyboard(moi) {
  return {
    createCursorKeys: function () { return CURSEURS; },
    addKeys: function (s) {
      var o = {};
      s.split(",").forEach(function (k) { o[k] = { isDown: false }; });
      return o;
    },
    on: function (evt, fn) { moi._kb[evt] = fn; }
  };
}
function mkScenePlugin() {
  return {
    get: function (k) { return SCENES[k] ? SCENES[k].instance : null; },
    launch: function (k, data) { lanceScene(k, data); },
    sleep: function (k) { if (SCENES[k]) SCENES[k].active = false; },
    wake: function (k) {
      var e = SCENES[k];
      if (!e) return;
      e.active = true;
      if (e.instance && e.instance._events && e.instance._events.wake) e.instance._events.wake();
    },
    stop: function (k) { if (SCENES[k]) { SCENES[k].instance = null; SCENES[k].active = false; } },
    isActive: function (k) { return !!(SCENES[k] && SCENES[k].active); }
  };
}
function mkAdd(moi) {
  return {
    image: function (x, y, tex, frame) { var o = mkObj(moi, tex); o.x = x; o.y = y; o.frame = frame; return o; },
    sprite: function (x, y, tex, frame) { var o = mkObj(moi, tex); o.x = x; o.y = y; o.frame = frame; return o; },
    rectangle: function () { return mkObj(moi, "__rect"); },
    text: function (x, y, t) { var o = mkObj(moi, "__text"); o.x = x; o.y = y; o._texte = t; return o; }
  };
}
function SceneStub(config) {
  this.__key = config && config.key ? config.key : "scene";
  this._kb = {};
  this._events = {};
  this.add = mkAdd(this);
  this.cameras = { main: mkCam(this) };
  this.tweens = mkTweens(this);
  this.time = mkTime(this);
  this.input = { keyboard: mkKeyboard(this) };
  this.anims = mkAnims(this);
  this.events = { on: function (evt, fn) { this._e = this._e || {}; this._e[evt] = fn; } };
  var moi = this;
  this.events = {
    on: function (evt, fn) { moi._events[evt] = fn; }
  };
  this.scene = mkScenePlugin();
  this.load = {
    _appels: [],
    image: function (k) { this._appels.push({ type: "image", cle: k }); },
    spritesheet: function (k, url, cfg) { this._appels.push({ type: "spritesheet", cle: k, cfg: cfg }); }
  };
}
function mkPhaser() {
  var P = { AUTO: "AUTO", Scale: { FIT: "FIT", CENTER_BOTH: "CENTER_BOTH" } };
  P.Scene = SceneStub;
  P.Class = function (def) {
    var Parent = def.Extends || function () {};
    function Proto() {}
    Proto.prototype = Object.create(Parent.prototype);
    Object.keys(def).forEach(function (k) {
      if (k !== "initialize" && k !== "Extends") Proto.prototype[k] = def[k];
    });
    function C() { def.initialize.apply(this, arguments); }
    C.prototype = Proto.prototype;
    return C;
  };
  P.Game = function (config) {
    var scenes = Array.isArray(config.scene) ? config.scene : [config.scene];
    scenes.forEach(function (cls) {
      var probe = new cls();               // initialize -> Phaser.Scene.call -> __key
      SCENES[probe.__key] = { cls: cls, instance: null, active: false };
    });
  };
  return P;
}
function lanceScene(key, data) {
  var e = SCENES[key];
  assert.ok(e, "scène inconnue : " + key);
  var s = new e.cls();
  if (data && s.init) s.init(data);
  e.instance = s;
  e.active = true;
  if (s.create) s.create();
}

/* ================= chargement des sources (ou du monofichier) ================= */
var STORE = {};
var sandbox = {
  console: console, document: DOC, Math: Math, JSON: JSON, Date: Date,
  setTimeout: function (fn, ms) { TIMERS.push(fn); return TIMERS.length; },
  clearTimeout: function () {},
  parseInt: parseInt, parseFloat: parseFloat, String: String, Number: Number,
  Array: Array, Object: Object, RegExp: RegExp, Error: Error, Set: Set,
  localStorage: {
    getItem: function (k) { return Object.prototype.hasOwnProperty.call(STORE, k) ? STORE[k] : null; },
    setItem: function (k, v) { STORE[k] = String(v); },
    removeItem: function (k) { delete STORE[k]; }
  }
};
sandbox.window = sandbox;
sandbox.Phaser = mkPhaser();
var ctx = vm.createContext(sandbox);
function chargeCode(nom, code) { vm.runInContext(code, ctx, { filename: nom }); }
function chargeFichier(nom) { chargeCode(nom, fs.readFileSync(path.join(RACINE, nom), "utf8")); }

if (process.env.BUILD) {
  /* monofichier : on exécute les scripts inlinés, sauf phaser.min.js ( incompatible harnais) */
  var mono = fs.readFileSync(path.join(RACINE, "monspoches-iteration2.html"), "utf8");
  var rapport = JSON.parse(fs.readFileSync(path.join(RACINE, "build-report.json"), "utf8"));
  var blocs = [], m, re = /<script>([\s\S]*?)<\/script>/g;
  while ((m = re.exec(mono)) !== null) blocs.push(m[1]);
  assert.strictEqual(blocs.length, rapport.scripts.length, "autant de blocs que de scripts au rapport");
  rapport.scripts.forEach(function (nom, i) {
    if (nom === "phaser.min.js") return;              // le vrai Phaser ne tourne pas dans Node
    chargeCode("mono:" + nom, blocs[i]);
  });
} else {
  ["assets.js", "zones-core.js", "map.js", "monsters-config.js", "personnages-config.js", "qcm-bank.js", "logic.js", "game.js"]
    .forEach(chargeFichier);
}

/* ================= helpers de test ================= */
function saveLue() { return JSON.parse(STORE["monspoches-iteration1"] || "null"); }
var monde = null;
function appuie(dir) {
  var map = { Up: "up", Down: "down", Left: "left", Right: "right" };
  CURSEURS[map[dir]].isDown = true;
  monde.update();
  CURSEURS[map[dir]].isDown = false;
}
function relache() {
  Object.keys(CURSEURS).forEach(function (k) { CURSEURS[k].isDown = false; });
  ["W", "A", "S", "D", "Z", "Q"].forEach(function (k) { if (monde.keys[k]) monde.keys[k].isDown = false; });
  monde.update();
}
function zoneGrotte() {
  var tuiles = [];
  for (var y = 0; y < 8; y++) {
    var l = [];
    for (var x = 0; x < 10; x++) l.push((x === 0 || y === 0 || x === 9 || y === 7) ? 40 : 34);
    tuiles.push(l);
  }
  return {
    id: "grotte", nom: "Grotte Test", w: 10, h: 8, tuiles: tuiles, tauxRencontre: 0.5,
    monstres: [{ id: "m01", poids: 10 }],
    liens: [{ x: 5, y: 6, zone: "prairie", xArrivee: 10, yArrivee: 8 }],
    depart: { x: 5, y: 5 }
  };
}

/* ================= 4.1 création ================= */
lanceScene("Monde");
monde = SCENES.Monde.instance;
test("4.1 le monde démarre dans la prairie au point de départ", function () {
  assert.strictEqual(monde.px, 10);
  assert.strictEqual(monde.py, 8);
});
test("4.1 le héros est affiché debout", function () {
  assert.strictEqual(monde.joueur._texture, "heros-Idle-Down");
});
test("4.1 la carte compte 20×15 tuiles", function () {
  assert.strictEqual(monde.carte.length, 300);
});
test("4.1 le tileset est chargé en spritesheet (frames de tuiles réelles)", function () {
  monde.preload();
  var appel = monde.load._appels.filter(function (a) { return a.cle === "meadow"; })[0];
  assertVrai(!!appel, "meadow est chargé pendant le preload");
  assert.strictEqual(appel.type, "spritesheet", "load.spritesheet et non load.image");
  assert.strictEqual(appel.cfg.frameWidth, 24, "tuiles de 24 de large");
  assert.strictEqual(appel.cfg.frameHeight, 24, "tuiles de 24 de haut");
});
test("4.1 chaque tuile de la carte porte sa frame numérique", function () {
  assertVrai(monde.carte.every(function (img) { return typeof img.frame === "number"; }), "frames numériques");
});
test("4.1 HUD à zéro", function () {
  assertVrai(el("hud-captures").textContent.indexOf("0 MonsPoche") >= 0, el("hud-captures").textContent);
  assertVrai(el("hud-especes").textContent.indexOf("0/11") >= 0, el("hud-especes").textContent);
});
test("4.1 panneaux fermés au lancement", function () {
  ["qcm", "qcm-feedback", "qcm-continuer", "collection", "parametres", "dialogue", "boutique"].forEach(function (id) {
    assert.strictEqual(el(id).hidden, true, id + " caché");
  });
});

/* ================= 4.2 déplacement ================= */
test("4.2 un pas vers le bas fonctionne", function () {
  appuie("Down");
  assert.strictEqual(monde.py, 9);
  assert.strictEqual(monde.px, 10);
});
test("4.2 WASD : Z monte", function () {
  monde.keys.Z.isDown = true;
  monde.update();
  monde.keys.Z.isDown = false;
  assert.strictEqual(monde.py, 8);
});
test("4.2 la position est sauvegardée à chaque pas", function () {
  eq(saveLue().position, { zone: "prairie", x: 10, y: 8 }, "position persistée");
});
test("4.2 les buissons bloquent (bump sans déplacement)", function () {
  monde.px = 2; monde.py = 1;
  appuie("Up");
  assert.strictEqual(monde.py, 1, "pas de déplacement dans la bordure");
});
test("4.2 retour à l'arrêt : animation d'idle", function () {
  relache();
  assertVrai(monde.joueur.anims.currentAnim &&
    monde.joueur.anims.currentAnim.key === "T" + monde.tenue + "-arret-" + monde.dir,
    "animation d'arrêt jouée");
});
monde.px = 10; monde.py = 8;

/* ================= 4.3 paramètres ================= */
test("4.3 la touche P ouvre les paramètres", function () {
  monde._kb["keydown-P"]();
  assert.strictEqual(el("parametres").hidden, false);
});
test("4.3 le menu des thèmes propose 7 domaines (+ 2 étiquettes)", function () {
  assert.strictEqual(el("par-themes").children.length, 9);
  var boutons = el("par-themes").children.filter(function (b) { return b.getAttribute("data-cle"); });
  assert.strictEqual(boutons.length, 7);
});
test("4.3 bascule d'un thème : on retire puis on remet", function () {
  var boutons = el("par-themes").children.filter(function (b) { return b.getAttribute("data-cle"); });
  boutons[0].onclick();
  var doms = saveLue().options.domaines;
  assert.strictEqual(doms.length, 6, "un thème retiré");
  assert.strictEqual(doms.indexOf("nombres-et-calculs"), -1, "le thème cliqué est retiré");
  boutons[0].onclick();
  assert.strictEqual(saveLue().options.domaines, null, "tout remonter = tous");
});
test("4.3 le zoom se règle et se sauvegarde", function () {
  el("par-zoom").value = "1.5";
  el("par-zoom").onchange();
  assert.strictEqual(saveLue().options.zoom, 1.5);
});
test("4.3 le son se coupe", function () {
  el("par-son").checked = false;
  el("par-son").onchange();
  assert.strictEqual(saveLue().options.son, false);
  el("par-son").checked = true;
  el("par-son").onchange();
});
test("4.3 le volume affiche son pourcentage et se sauvegarde", function () {
  el("par-volume").value = "40";
  el("par-volume").oninput();
  assert.strictEqual(el("par-volume-val").textContent, "40%");
  el("par-volume").onchange();
  assert.strictEqual(saveLue().options.volume, 40);
});
test("4.3 l'export affiche la sauvegarde en JSON", function () {
  el("par-json").value = "";
  el("par-export").onclick();
  assertVrai(el("par-json").value.indexOf("captures") >= 0, "JSON de sauvegarde affiché");
});
test("4.3 l'effacement demande une confirmation en 2 clics", function () {
  el("par-effacer").onclick();
  assertVrai(el("par-effacer").textContent.indexOf("Confirmer") >= 0, "1er clic : armé");
  el("par-effacer").onclick();
  eq(saveLue().captures, [], "2e clic : sauvegarde effacée");
  assertVrai(el("par-effacer").textContent.indexOf("Effacer") >= 0, "bouton désarmé");
});
test("4.3 le désarmement automatique remet le bouton (timer)", function () {
  el("par-effacer").onclick();        // réarme
  videTimers();                        // le délai de 4 s expire
  assertVrai(el("par-effacer").textContent.indexOf("Confirmer") < 0, "désarmé par le timer");
  el("par-effacer").onclick();        // se réarme à nouveau
  assertVrai(el("par-effacer").textContent.indexOf("Confirmer") >= 0, "réarmé");
  videTimers();
});
test("4.3 Échap ferme les paramètres", function () {
  monde._kb["keydown-ESC"]();
  assert.strictEqual(el("parametres").hidden, true);
});

/* ================= 4.4 collection ================= */
test("4.4 la touche C ouvre la collection avec des ???", function () {
  monde._kb["keydown-C"]();
  assert.strictEqual(el("collection").hidden, false);
  assertVrai(el("collection-liste").innerHTML.indexOf("???") >= 0, "espèces non capturées masquées");
});
test("4.4 les panneaux ouverts bloquent la marche", function () {
  var pyAvant = monde.py;
  appuie("Down");
  assert.strictEqual(monde.py, pyAvant, "pas de déplacement, panneau ouvert");
});
test("4.4 Échap ferme la collection et la marche reprend", function () {
  monde._kb["keydown-ESC"]();
  assert.strictEqual(el("collection").hidden, true);
  var pyAvant = monde.py;
  appuie("Down");
  assert.strictEqual(monde.py, pyAvant + 1, "déplacement après fermeture");
});

/* ================= 4.5 zones (import, liens, retour) ================= */
test("4.5 importer une zone valide bascule le monde dedans", function () {
  el("par-zone-json").value = JSON.stringify(zoneGrotte());
  el("par-zone-importer").onclick();
  assert.strictEqual(monde.zoneId, "grotte");
  assert.strictEqual(monde.px, 5);
  assert.strictEqual(monde.py, 5);
  eq(saveLue().position, { zone: "grotte", x: 5, y: 5 }, "position dans la grotte");
  assertVrai(el("toast").textContent.indexOf("Grotte") >= 0, "toast d'arrivée : " + el("toast").textContent);
});
test("4.5 marcher sur un lien ramène dans la zone cible", function () {
  appuie("Down");                        // (5,5) -> (5,6) : lien vers la prairie
  assert.strictEqual(monde.py, 6);
  videDelais();                           // le fondu enchaîné de 300 ms
  assert.strictEqual(monde.zoneId, "prairie");
  assert.strictEqual(monde.px, 10);
  assert.strictEqual(monde.py, 8);
  eq(saveLue().position, { zone: "prairie", x: 10, y: 8 }, "position de retour persistée");
});
test("4.5 le bouton prairie ramène à la Prairie Miniature", function () {
  el("par-zone-json").value = JSON.stringify(zoneGrotte());
  el("par-zone-importer").onclick();
  assert.strictEqual(monde.zoneId, "grotte");
  el("par-zone-prairie").onclick();
  assert.strictEqual(monde.zoneId, "prairie");
  assert.strictEqual(monde.px, 10); assert.strictEqual(monde.py, 8);
});
test("4.5 un JSON cassé est refusé sans casser l'état", function () {
  el("par-zone-json").value = "{pas du json";
  el("par-zone-importer").onclick();
  assert.strictEqual(monde.zoneId, "prairie", "on reste dans la zone courante");
  assertVrai(el("toast").textContent.indexOf("invalide") >= 0, "toast d'erreur : " + el("toast").textContent);
});
test("4.5 un départ bloquant est refusé par la validation", function () {
  var z = zoneGrotte(); z.depart = { x: 0, y: 0 };
  el("par-zone-json").value = JSON.stringify(z);
  el("par-zone-importer").onclick();
  assert.strictEqual(monde.zoneId, "prairie");
  assertVrai(el("toast").textContent.indexOf("bloquante") >= 0, "message : " + el("toast").textContent);
});

/* ================= 4.6 rencontre, capture brillante ================= */
var PRAIRIE = ctx.ZONES.prairie;
PRAIRIE.tauxRencontre = 1;                 // forcer les rencontres pour les tests
monde.px = 10; monde.py = 7; monde.grace = 0;
appuie("Up");                              // (10,7) -> (10,6) : herbe haute
test("4.6 l'herbe haute déclenche une rencontre", function () {
  assert.strictEqual(monde.py, 6);
  assert.ok(DELAI.length > 0, "rencontre programmée");
  videDelais();
  assert.ok(SCENES.Combat.instance, "scène Combat lancée");
  assert.strictEqual(el("qcm").hidden, false, "panneau QCM affiché");
  assertVrai(el("qcm-titre").textContent.indexOf("Rencontre") >= 0, el("qcm-titre").textContent);
  assert.strictEqual(SCENES.Monde.active, false, "Monde endormi");
});
var combat = null;
function demarreCombat() { videDelais(); combat = SCENES.Combat.instance; el("qcm-continuer").onclick(); }
function cliqueBonne() {
  var q = combat.serie[combat.iQuestion];
  var i = q.choix.indexOf(q.reponse);
  el("qcm-choix").children[i].onclick();
  assertVrai(el("qcm-feedback").innerHTML.indexOf("Bravo") >= 0, "feedback positif");
  el("qcm-continuer").onclick();
}
function cliqueMauvaise() {
  var q = combat.serie[combat.iQuestion];
  var i = q.choix.indexOf(q.reponse) === 0 ? 1 : 0;
  el("qcm-choix").children[i].onclick();
  el("qcm-continuer").onclick();
}
demarreCombat();
test("4.6 la série compte 3 questions au niveau du monstre tiré", function () {
  assert.strictEqual(combat.serie.length, 3);
  combat.serie.forEach(function (q) { assert.strictEqual(q.niveau, combat.monstre.niveau); });
});
cliqueBonne(); cliqueBonne(); cliqueBonne();
test("4.6 3/3 : capture BRILLANT", function () {
  assertVrai(el("qcm-titre").textContent.indexOf("3/3") >= 0, el("qcm-titre").textContent);
  assertVrai(el("qcm-question").textContent.indexOf("BRILLANT") >= 0, el("qcm-question").textContent);
  assert.strictEqual(saveLue().captures.length, 1, "une capture");
  assert.strictEqual(saveLue().captures[0].brillant, true, "brillant");
  assertVrai(el("hud-captures").textContent.indexOf("1 MonsPoche") >= 0, el("hud-captures").textContent);
});
test("4.6 le retour à l'exploration réveille le monde avec un pas de grâce", function () {
  el("qcm-continuer").onclick();
  assert.strictEqual(el("qcm").hidden, true);
  assert.strictEqual(SCENES.Monde.active, true);
  assert.strictEqual(monde.grace, 1);
});

/* ================= 4.7 échec : le monstre s'enfuit ================= */
monde.grace = 0; monde.px = 10; monde.py = 7;
appuie("Up");
demarreCombat();
cliqueMauvaise(); cliqueMauvaise(); cliqueMauvaise();
test("4.7 0/3 : le monstre s'enfuit, rien de capturé", function () {
  assertVrai(el("qcm-question").textContent.indexOf("enfui") >= 0, el("qcm-question").textContent);
  assert.strictEqual(saveLue().captures.length, 1, "aucune nouvelle capture");
});
el("qcm-continuer").onclick();
test("4.7 retour au monde après l'échec", function () {
  assert.strictEqual(SCENES.Monde.active, true);
  assert.strictEqual(el("qcm").hidden, true);
});

/* ================= 4.8 capture à 2/3 ================= */
monde.grace = 0; monde.px = 10; monde.py = 7;
appuie("Up");
demarreCombat();
cliqueBonne(); cliqueBonne(); cliqueMauvaise();
test("4.8 2/3 : capture (sans brillant)", function () {
  assertVrai(el("qcm-question").textContent.indexOf("capturé") >= 0, el("qcm-question").textContent);
  assertVrai(el("qcm-question").textContent.indexOf("BRILLANT") < 0, "pas de brillant");
  assert.strictEqual(saveLue().captures.length, 2, "deux captures");
});
el("qcm-continuer").onclick();

/* ================= 4.9 clavier du combat ================= */
monde.grace = 0; monde.px = 10; monde.py = 7;
appuie("Up");
var ecouteursAvant = DOC_LISTENERS.length;
videDelais();
combat = SCENES.Combat.instance;
test("4.9 le combat ajoute un écouteur clavier", function () {
  assert.strictEqual(DOC_LISTENERS.length, ecouteursAvant + 1);
});
el("qcm-continuer").onclick();
function toucheBonne() {          // index de la bonne réponse (déterministe : pas de flaky)
  var q = combat.serie[combat.iQuestion];
  return q.choix.indexOf(q.reponse);
}
function toucheMauvaise() {
  return (toucheBonne() === 0) ? 1 : 0;
}
test("4.9 les touches 1-4 répondent, Entrée valide (1/3 : pas de capture)", function () {
  var h = DOC_LISTENERS[DOC_LISTENERS.length - 1];
  h({ key: String(toucheMauvaise() + 1), code: "Digit" + (toucheMauvaise() + 1) });
  assert.strictEqual(el("qcm-feedback").hidden, false, "réponse donnée au clavier");
  h({ key: "Enter", code: "Enter" });
  assertVrai(el("qcm-titre").textContent.indexOf("Question 2/3") >= 0, "question suivante : " + el("qcm-titre").textContent);
  h({ key: String(toucheBonne() + 1), code: "Digit" + (toucheBonne() + 1) });
  h({ key: "Enter", code: "Enter" });
  h({ key: String(toucheMauvaise() + 1), code: "Digit" + (toucheMauvaise() + 1) });
  h({ key: " ", code: "Space" });
  assertVrai(el("qcm-titre").textContent.indexOf("Score") >= 0, "combat terminé : " + el("qcm-titre").textContent);
});
el("qcm-continuer").onclick();
test("4.9 le retour retire l'écouteur clavier", function () {
  assert.strictEqual(DOC_LISTENERS.length, ecouteursAvant);
});

/* ================= 4.10 relance, export/import ================= */
var svPos = saveLue().position;
SCENES.Monde.instance = null; SCENES.Monde.active = false;
lanceScene("Monde");
monde = SCENES.Monde.instance;
test("4.10 relance : le joueur reprend à sa dernière position", function () {
  assert.strictEqual(monde.zoneId, svPos.zone);
  assert.strictEqual(monde.px, svPos.x);
  assert.strictEqual(monde.py, svPos.y);
});
test("4.10 relance : la collection est conservée", function () {
  assertVrai(el("hud-captures").textContent.indexOf("2") >= 0, el("hud-captures").textContent);
});
monde._kb["keydown-P"]();
test("4.10 l'import d'une sauvegarde complète la collection", function () {
  el("par-export").onclick();                       // ré-exporte l'état courant
  var exporte = JSON.parse(el("par-json").value);
  exporte.captures.push({ id: "m07", nom: "Fulgriotte", brillant: false, jour: "2026-11-29" });
  el("par-json").value = JSON.stringify(exporte);
  el("par-import").onclick();
  assert.strictEqual(saveLue().captures.length, 3);
  assertVrai(el("par-stats").textContent.indexOf("3") >= 0, "stats mises à jour : " + el("par-stats").textContent);
});
test("4.10 un import invalide est refusé", function () {
  el("par-json").value = "{json cassé";
  el("par-import").onclick();
  assert.strictEqual(saveLue().captures.length, 3, "sauvegarde intacte");
  assertVrai(el("toast").textContent.indexOf("invalide") >= 0, "toast : " + el("toast").textContent);
});
test("4.10 la collection affiche les espèces capturées", function () {
  monde._kb["keydown-C"]();
  assertVrai(el("collection-liste").innerHTML.indexOf("???") < 0 || el("collection-liste").innerHTML.indexOf("Fulgriotte") >= 0,
    "au moins une espèce nommée visible");
  assertVrai(el("collection-liste").innerHTML.indexOf("Bourgeon") >= 0 ||
            el("collection-liste").innerHTML.indexOf("Pyrillon") >= 0 ||
            el("collection-liste").innerHTML.indexOf("Goutelle") >= 0 ||
            el("collection-liste").innerHTML.indexOf("Fulgriotte") >= 0,
    "un nom de capture affiché");
});

/* ================= 4.11 village : trajet, PNJ, boutique, compagnon ================= */
["collection", "parametres", "dialogue", "boutique"].forEach(function (id) { el(id).hidden = true; });
PRAIRIE.tauxRencontre = 0;                  // plus de rencontres forcées pour la suite
monde.chargerZone("prairie", 10, 8);
test("4.11 le sentier du nord mène au Bourg des Coccinelles", function () {
  appuie("Up");                              // (10,8) -> (10,7)
  appuie("Left"); appuie("Up"); appuie("Up"); appuie("Up"); appuie("Up"); appuie("Up"); appuie("Up");
  appuie("Right"); appuie("Up");             // contournement du buisson -> (10,1) : lien
  assert.strictEqual(monde.py, 1, "le héros atteint la sortie nord");
  videDelais();                              // fondu de changement de zone
  assert.strictEqual(monde.zoneId, "bourg");
  assert.strictEqual(monde.px, 10); assert.strictEqual(monde.py, 12);
  eq(saveLue().position, { zone: "bourg", x: 10, y: 12 }, "position persistée dans le bourg");
  assert.strictEqual(monde.spritesPnj.length, 7, "les 7 PNJ sont affichés");
  assertVrai(monde.spritesPnj.every(function (s) { return s.frame === undefined; }),
    "aucune frame au constructeur des PNJ");
  monde.spritesPnj.forEach(function (s) {
    assert.strictEqual(s.anims.currentAnim && s.anims.currentAnim.key,
      "pnj-" + s._pnj.personnage + "-arret-" + (s._pnj.dir || "Down"),
      "PNJ " + s._pnj.nom + " : animation d'arrêt jouée");
  });
  assertVrai(el("toast").textContent.indexOf("Coccinelles") >= 0, "toast d'arrivée : " + el("toast").textContent);
});
/* trajet vers la place : (10,12) -> (8,8), juste sous le Petit Nel */
appuie("Up"); appuie("Up"); appuie("Up"); appuie("Up");
appuie("Left"); appuie("Left");
test("4.11 se cogner à un PNJ ouvre le dialogue (et il bloque le passage)", function () {
  appuie("Up");                             // (8,8) -> l'enfant est en (8,7)
  assert.strictEqual(monde.px, 8); assert.strictEqual(monde.py, 8, "le PNJ bloque la marche");
  assert.strictEqual(el("dialogue").hidden, false, "panneau de dialogue ouvert");
  assert.strictEqual(el("dialogue-nom").textContent, "Petit Nel");
  assertVrai(el("dialogue-texte").textContent.indexOf("trois MonsPoches") >= 0,
    "première réplique : " + el("dialogue-texte").textContent);
  assertVrai(el("dialogue-portrait").src.indexOf("data:") === 0 || el("dialogue-portrait").src.length > 0,
    "portrait du PNJ affiché");
  assert.strictEqual(el("dialogue-continuer").textContent, "Continuer ▶");
  var spriteEnfant = monde.spritesPnj.filter(function (s) { return s._pnj.personnage === "enfant"; })[0];
  assert.strictEqual(spriteEnfant.anims.currentAnim.key, "pnj-enfant-arret-Down", "le PNJ se tourne vers le héros");
  assert.strictEqual(spriteEnfant._texture, "pnj-enfant-Idle-Down", "texture d'arrêt vers le bas");
});
test("4.11 les répliques cyclent puis le dialogue se ferme", function () {
  el("dialogue-continuer").onclick();
  assertVrai(el("dialogue-texte").textContent.indexOf("BRILLANTS") >= 0, "deuxième réplique");
  assert.strictEqual(el("dialogue-continuer").textContent, "Au revoir ▶");
  el("dialogue-continuer").onclick();
  assert.strictEqual(el("dialogue").hidden, true, "dialogue fermé");
  assert.strictEqual(monde.dialoguePnj, null);
  assert.strictEqual(el("boutique").hidden, true, "pas de boutique pour cet enfant");
});
test("4.11 Entrée ouvre le dialogue face au PNJ, Échap le referme", function () {
  monde._kb["keydown-SPACE"]();
  assert.strictEqual(el("dialogue").hidden, false, "Entrée/Espace : parler au PNJ en face");
  assertVrai(el("dialogue-texte").textContent.indexOf("trois MonsPoches") >= 0, "retour à la 1re réplique");
  monde._kb["keydown-ESC"]();
  assert.strictEqual(el("dialogue").hidden, true, "Échap ferme le dialogue");
  assert.strictEqual(monde.dialoguePnj, null);
});
test("4.11 Entrée ne fait rien face à une tuile vide", function () {
  appuie("Down");                           // (8,8) -> (8,9) : personne en face
  monde._kb["keydown-ENTER"]();
  assert.strictEqual(el("dialogue").hidden, true, "aucun dialogue ouvert");
});
/* trajet vers la coiffeuse : (8,9) -> (5,11), à droite d'elle */
appuie("Down"); appuie("Down");
appuie("Left"); appuie("Left"); appuie("Left");
test("4.11 la coiffeuse ouvre la boutique de tenues", function () {
  appuie("Left");                           // (5,11) -> la coiffeuse est en (4,11)
  assert.strictEqual(el("dialogue").hidden, false);
  assert.strictEqual(el("dialogue-nom").textContent, "Coiffeuse Rieuse");
  el("dialogue-continuer").onclick();
  assert.strictEqual(el("dialogue-continuer").textContent, "Voir les tenues 👗 ▶");
  el("dialogue-continuer").onclick();
  assert.strictEqual(el("dialogue").hidden, true, "dialogue terminé");
  assert.strictEqual(el("boutique").hidden, false, "boutique ouverte");
  var cartes = el("boutique-liste").children;
  assert.strictEqual(cartes.length, 7, "7 tenues proposées");
  assertVrai(cartes[0].classList.contains("portee"), "la tenue de dresseur est portée");
  assertVrai(!cartes[3].classList.contains("portee"), "la tenue 4 n'est pas portée");
});
test("4.11 essayer une tenue l'enregistre et l'applique à chaud", function () {
  el("boutique-liste").children[3].onclick();
  assert.strictEqual(saveLue().options.tenue, 3, "tenue sauvegardée");
  assert.strictEqual(monde.tenue, 3, "tenue appliquée à la scène");
  assert.strictEqual(monde.joueur._texture, "tenue-3-Idle-Left", "spritesheet de la tenue");
  assert.strictEqual(monde.joueur.anims.currentAnim.key, "T3-arret-Left", "animation de la tenue");
  assertVrai(el("boutique-liste").children[3].classList.contains("portee"), "carte rafraîchie : portée");
  assertVrai(!el("boutique-liste").children[0].classList.contains("portee"), "l'ancienne tenue est retirée");
  assertVrai(el("toast").textContent.indexOf("enfilée") >= 0, "toast : " + el("toast").textContent);
});
test("4.11 Échap ferme la boutique et la marche reprend", function () {
  monde._kb["keydown-ESC"]();
  assert.strictEqual(el("boutique").hidden, true, "boutique fermée");
  appuie("Down");                           // (5,11) -> (5,12)
  assert.strictEqual(monde.py, 12, "la marche fonctionne à nouveau");
});
test("4.11 la tenue choisie survit à une relance", function () {
  SCENES.Monde.instance = null; SCENES.Monde.active = false;
  lanceScene("Monde");
  monde = SCENES.Monde.instance;
  assert.strictEqual(monde.tenue, 3, "tenue reprise de la sauvegarde");
  assert.strictEqual(monde.joueur._texture, "tenue-3-Idle-Down", "spritesheet au démarrage");
});
test("4.11 le compagnon (premier MonsPoche capté) suit le héros", function () {
  assert.ok(monde.compagnon, "le compagnon est affiché");
  assert.strictEqual(monde.compagnon.frame, undefined, "pas de frame au constructeur du compagnon");
  assert.ok(monde.compagnonPos, "le compagnon a une tuile");
  var avant = { x: monde.px, y: monde.py };
  appuie("Right");                          // (5,12) -> (6,12)
  eq(monde.compagnonPos, avant, "le compagnon prend l'ancienne tuile du héros");
  assertVrai(monde.compagnon.anims.currentAnim.key.indexOf("cmp-") === 0,
    "animation du compagnon : " + monde.compagnon.anims.currentAnim.key);
});

/* ================= bilan ================= */
if (ko > 0) { console.log("\n" + ko + " échec(s) sur " + (ok + ko) + " tests"); process.exit(1); }
console.log("test-game.js : " + ok + " assertions OK" + (process.env.BUILD ? " (monofichier)" : ""));

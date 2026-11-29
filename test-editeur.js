/* test-editeur.js — teste l'éditeur de zones construit (monspoches-editeur-zones.html) dans Node.
   Le script unique du fichier est extrait puis exécuté avec un DOM factice ;
   l'API window.Editeur (exposée par l'éditeur) est vérifiée. */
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

/* ================= DOM factice ================= */
function nouvelEl(id) {
  var e = {
    id: id, hidden: false, children: [], _attrs: {}, value: "", textContent: "",
    _inner: "", onclick: null, onchange: null, oninput: null, type: "", min: "", max: "", _cl: new Set(),
    setAttribute: function (k, v) { this._attrs[k] = String(v); },
    getAttribute: function (k) { return this._attrs[k] === undefined ? null : this._attrs[k]; },
    appendChild: function (c) { this.children.push(c); return c; },
    addEventListener: function () {}, removeEventListener: function () {},
    getBoundingClientRect: function () { return { left: 0, top: 0 }; },
    getContext: function () {
      return { fillRect: function () {}, drawImage: function () {}, fillText: function () {},
               strokeRect: function () {}, fillStyle: "", strokeStyle: "", font: "", lineWidth: 1 };
    },
    click: function () { if (typeof this.onclick === "function") this.onclick({}); }
  };
  Object.defineProperty(e, "innerHTML", {
    get: function () { return this._inner; },
    set: function (v) { this._inner = String(v); this.children = []; }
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
var IDS = ["canvas", "message", "lien-pos", "lien-zone", "lien-x", "lien-y", "boite-lien",
  "lien-valider", "lien-annuler", "lien-supprimer", "zone-id", "zone-nom", "zone-w", "zone-h",
  "btn-redimensionner", "btn-bordure", "btn-remplir-herbe", "zone-taux", "taux-val",
  "btn-export", "btn-copier", "btn-import", "export-json", "btn-sauver-biblio", "btn-nouvelle",
  "btn-exemple", "biblio-liste", "monstre-liste", "validation-liste"];
var OUTILS = [["btn-herbe", "herbe"], ["btn-herbe-haute", "herbe-haute"], ["btn-eau", "eau"],
  ["btn-sable", "sable"], ["btn-buisson", "buisson"], ["btn-gomme", "gomme"],
  ["btn-arbre", "arbre"], ["btn-dalle", "dalle"], ["btn-cloture", "cloture"],
  ["btn-panneau", "panneau"], ["btn-puits", "puits"], ["btn-maison", "maison"],
  ["btn-lien", "lien"], ["btn-depart", "depart"]];
var TOOLS = [];
var DOC = {
  _ids: {},
  getElementById: function (id) {
    if (!this._ids[id]) throw new Error("id DOM inconnu : " + id);
    return this._ids[id];
  },
  createElement: function (tag) { return nouvelEl("__" + tag); },
  createTextNode: function (t) { return { textContent: t }; },
  querySelectorAll: function (sel) {
    if (sel === "[data-outil]") return TOOLS.slice();
    return [];
  },
  body: { appendChild: function () {} }
};
IDS.forEach(function (id) { DOC._ids[id] = nouvelEl(id); });
OUTILS.forEach(function (p) {
  var b = nouvelEl(p[0]);
  b.setAttribute("data-outil", p[1]);
  DOC._ids[p[0]] = b;
  TOOLS.push(b);
});
DOC._ids["boite-lien"].hidden = true;

/* ================= contexte ================= */
var STORE = {};
var sandbox = {
  console: console, document: DOC, Math: Math, JSON: JSON,
  setTimeout: function (fn) { return 1; }, clearTimeout: function () {},
  parseInt: parseInt, parseFloat: parseFloat, Number: Number, String: String,
  Object: Object, Array: Array, Error: Error, Set: Set, RegExp: RegExp,
  localStorage: {
    getItem: function (k) { return Object.prototype.hasOwnProperty.call(STORE, k) ? STORE[k] : null; },
    setItem: function (k, v) { STORE[k] = String(v); },
    removeItem: function (k) { delete STORE[k]; }
  }
};
sandbox.window = sandbox;
var ctx = vm.createContext(sandbox);

/* extraction du script unique du fichier construit */
var html = fs.readFileSync(path.join(RACINE, "monspoches-editeur-zones.html"), "utf8");
var blocs = [], m, re = /<script>([\s\S]*?)<\/script>/g;
while ((m = re.exec(html)) !== null) blocs.push(m[1]);
assert.strictEqual(blocs.length, 1, "un seul bloc <script> dans l'éditeur");
vm.runInContext(blocs[0], ctx, { filename: "editeur" });

var E = ctx.Editeur, ZC = ctx.ZonesCore, T = ZC.TUILES;
function zone() { return E.zone(); }

/* ================= 1. chargement ================= */
test("1. l'éditeur expose son API", function () {
  assert.ok(E && ZC && ctx.MONSTRES_CFG, "API présentes");
  assert.strictEqual(ctx.MONSTRES_CFG.length, 11, "11 monstres");
});
test("1. la zone d'édition démarre en 20×15 avec bordure de buissons", function () {
  var z = zone();
  assert.strictEqual(z.w, 20); assert.strictEqual(z.h, 15);
  for (var x = 0; x < 20; x++) { assert.strictEqual(z.tuiles[0][x], T.BUISSON); assert.strictEqual(z.tuiles[14][x], T.BUISSON); }
  for (var y = 0; y < 15; y++) { assert.strictEqual(z.tuiles[y][0], T.BUISSON); assert.strictEqual(z.tuiles[y][19], T.BUISSON); }
});
test("1. la grille est indexée tuiles[y][x]", function () {
  var z = zone();
  assert.strictEqual(z.tuiles.length, 15, "15 lignes");
  assert.strictEqual(z.tuiles[0].length, 20, "20 colonnes");
  assert.ok(T.HERBES.indexOf(z.tuiles[1][1]) >= 0, "(1,1) est de l'herbe");
});
test("1. la zone vierge a un départ au centre et le taux par défaut", function () {
  eq(zone().depart, { x: 10, y: 7 });
  assert.strictEqual(zone().tauxRencontre, 0.12);
  eq(zone().monstres, []);
  eq(zone().liens, []);
});

/* ================= 2. pinceaux ================= */
test("2. le pinceau herbe haute peint des touffes", function () {
  E.setOutil("herbe-haute");
  E.clic(5, 5);
  assert.strictEqual(zone().tuiles[5][5], T.HERBE_HAUTE);
});
test("2. le pinceau herbe repeint de l'herbe de base", function () {
  E.setOutil("herbe");
  E.clic(5, 5);
  assert.ok(T.HERBES.indexOf(zone().tuiles[5][5]) >= 0, "retour à l'herbe");
});
test("2. le pinceau eau pose une tuile d'eau entourée de terre (coin)", function () {
  E.setOutil("eau");
  E.clic(8, 8);
  assert.strictEqual(zone().tuiles[8][8], 21, "eau isolée = coin haut-gauche");
});
test("2. deux eaux côte à côte reçoivent des rives correctes", function () {
  E.clic(9, 8);                                  // à droite de la première
  var z = zone();
  assert.strictEqual(z.tuiles[8][8], 21, "première : coin haut-gauche");
  assert.strictEqual(z.tuiles[8][9], 23, "seconde : coin haut-droite");
  assert.ok(!ZC.estEauOuRive(z.tuiles[7][8]) && !ZC.estEauOuRive(z.tuiles[8][7]), "la terre reste terre");
});
test("2. sable et buisson, puis gomme", function () {
  E.setOutil("sable"); E.clic(3, 3);
  assert.strictEqual(zone().tuiles[3][3], T.SABLE);
  E.setOutil("buisson"); E.clic(3, 3);
  assert.strictEqual(zone().tuiles[3][3], T.BUISSON);
  E.setOutil("gomme"); E.clic(3, 3);
  assert.ok(T.HERBES.indexOf(zone().tuiles[3][3]) >= 0, "gomme = herbe");
});
test("2. les pinceaux du village peignent les nouvelles tuiles (itération 2)", function () {
  E.setOutil("arbre"); E.clic(2, 2);
  assert.strictEqual(zone().tuiles[2][2], T.ARBRE, "arbre");
  E.setOutil("dalle"); E.clic(2, 2);
  assert.strictEqual(zone().tuiles[2][2], T.DALLE, "dalle");
  E.setOutil("cloture"); E.clic(2, 2);
  assert.strictEqual(zone().tuiles[2][2], T.CLOTURE, "clôture");
  E.setOutil("panneau"); E.clic(2, 2);
  assert.strictEqual(zone().tuiles[2][2], T.PANNEAU, "panneau");
  E.setOutil("puits"); E.clic(2, 2);
  assert.strictEqual(zone().tuiles[2][2], T.PUITS, "puits");
});
test("2. l'outil maison pose un toit 3×1 et une rangée mur/porte/mur", function () {
  E.setOutil("maison"); E.clic(5, 5);
  var z = zone();
  eq([z.tuiles[5][5], z.tuiles[5][6], z.tuiles[5][7]], T.TOITS, "toits g/m/d");
  eq([z.tuiles[6][5], z.tuiles[6][6], z.tuiles[6][7]], [T.MURS[0], T.PORTE, T.MURS[1]], "murs + porte");
});
test("2. la maison près du bord droit est clampée dans la carte", function () {
  E.setOutil("maison"); E.clic(zone().w - 1, 5);   // un clic de trop à droite : décalé de 2
  var z = zone();
  var x0 = z.w - 3;
  assert.strictEqual(z.tuiles[5][x0], T.TOITS[0], "le toit ne sort pas de la carte");
  assert.strictEqual(z.tuiles[6][x0 + 1], T.PORTE);
  E.setOutil("gomme");                              // on nettoie pour les tests suivants
  for (var y = 5; y <= 6; y++) for (var x = x0; x <= x0 + 2; x++) E.clic(x, y);
});
test("2. peindre hors bornes est sans effet ni erreur", function () {
  var avant = JSON.stringify(zone().tuiles);
  E.clic(-1, 5); E.clic(100, 100); E.clic(5, -3);
  assert.strictEqual(JSON.stringify(zone().tuiles), avant);
});

/* ================= 3. départ et liens ================= */
test("3. l'outil départ déplace le point de départ", function () {
  E.setOutil("depart");
  E.clic(4, 4);
  eq(zone().depart, { x: 4, y: 4 });
});
test("3. l'outil lien ouvre le panneau prérempli", function () {
  E.setOutil("lien");
  E.clic(6, 6);
  assert.strictEqual(DOC._ids["boite-lien"].hidden, false, "panneau ouvert");
  assert.strictEqual(DOC._ids["lien-pos"].textContent, "(6, 6)");
  assert.strictEqual(DOC._ids["lien-zone"].value, "prairie");
});
test("3. poser un lien, le remplacer, le supprimer", function () {
  E.poseLien(6, 6, "grotte", 1, 1);
  eq(zone().liens, [{ x: 6, y: 6, zone: "grotte", xArrivee: 1, yArrivee: 1 }]);
  E.poseLien(6, 6, "village", 2, 2);          // même tuile : remplacé, pas doublé
  assert.strictEqual(zone().liens.length, 1);
  assert.strictEqual(zone().liens[0].zone, "village");
  E.supprimeLien(6, 6);
  eq(zone().liens, []);
});
test("3. les boutons du panneau lien fonctionnent", function () {
  E.setOutil("lien"); E.clic(6, 6);
  DOC._ids["lien-zone"].value = "prairie";
  DOC._ids["lien-x"].value = "10";
  DOC._ids["lien-y"].value = "8";
  DOC._ids["lien-valider"].onclick();
  eq(zone().liens, [{ x: 6, y: 6, zone: "prairie", xArrivee: 10, yArrivee: 8 }]);
  assert.strictEqual(DOC._ids["boite-lien"].hidden, true, "panneau refermé");
  E.setOutil("lien"); E.clic(6, 6);
  DOC._ids["lien-supprimer"].onclick();
  eq(zone().liens, [], "lien supprimé depuis le panneau");
});

/* ================= 4. redimensionnement ================= */
test("4. agrandir à 20×14 étend la bordure et préserve le contenu", function () {
  E.setOutil("herbe-haute"); E.clic(5, 5);
  E.redimensionner(20, 14);
  var z = zone();
  assert.strictEqual(z.w, 20); assert.strictEqual(z.h, 14);
  assert.strictEqual(z.tuiles[13][19], T.BUISSON, "nouvelle cellule de bordure = buisson");
  assert.strictEqual(z.tuiles[5][5], T.HERBE_HAUTE, "contenu préservé");
});
test("4. les liens hors de la nouvelle taille sont retirés", function () {
  E.poseLien(18, 6, "prairie", 1, 1);
  E.redimensionner(10, 10);
  eq(zone().liens, [], "lien (18,6) hors carte 10×10 supprimé");
  assert.strictEqual(zone().tuiles.length, 10);
  assert.strictEqual(zone().tuiles[0].length, 10);
});
test("4. le départ hors carte est recentré", function () {
  E.poseDepart(15, 8);                          // hors de la carte 10×10
  E.redimensionner(10, 10);
  eq(zone().depart, { x: 5, y: 5 }, "départ recentré");
});
test("4. réagrandir complète avec bordure de buissons", function () {
  E.redimensionner(20, 15);
  var z = zone();
  assert.strictEqual(z.tuiles[14][19], T.BUISSON, "coin bas-droite");
  assert.ok(T.HERBES.indexOf(z.tuiles[5][12]) >= 0, "nouvel intérieur en herbe");
});
test("4. les bornes 8×8 et 60×60 sont imposées", function () {
  E.redimensionner(4, 4);
  assert.strictEqual(zone().w, 8); assert.strictEqual(zone().h, 8);
  E.redimensionner(80, 80);
  assert.strictEqual(zone().w, 60); assert.strictEqual(zone().h, 60);
  E.redimensionner(20, 15);
});

/* ================= 5. bordure, remplissage, taux ================= */
test("5. tout remplir d'herbe nettoie l'intérieur", function () {
  E.setOutil("buisson"); E.clic(5, 5); E.clic(6, 6);
  E.remplirHerbe();
  var z = zone();
  for (var y = 1; y < 14; y++) for (var x = 1; x < 19; x++) {
    assert.ok(T.HERBES.indexOf(z.tuiles[y][x]) >= 0, "(" + x + "," + y + ") doit être de l'herbe");
  }
});
test("5. la bordure de buissons se repeint d'un coup", function () {
  E.setOutil("sable"); E.clic(0, 7); E.clic(19, 7);
  E.bordureBuissons();
  var z = zone();
  for (var x = 0; x < 20; x++) { assert.strictEqual(z.tuiles[0][x], T.BUISSON); assert.strictEqual(z.tuiles[14][x], T.BUISSON); }
  for (var y = 0; y < 15; y++) { assert.strictEqual(z.tuiles[y][0], T.BUISSON); assert.strictEqual(z.tuiles[y][19], T.BUISSON); }
});
test("5. le taux de rencontre se règle en pourcentage", function () {
  E.setTaux(25);
  assert.strictEqual(zone().tauxRencontre, 0.25);
  E.setTaux(99);
  assert.strictEqual(zone().tauxRencontre, 0.30, "plafonné à 30 %");
  E.setTaux(-5);
  assert.strictEqual(zone().tauxRencontre, 0, "plancher 0 %");
  E.setTaux(12);
});

/* ================= 6. monstres ================= */
test("6. cocher des monstres avec leurs poids", function () {
  E.setMonstre("m01", true, 12);
  E.setMonstre("m02", true);
  eq(zone().monstres, [{ id: "m01", poids: 12 }, { id: "m02", poids: 10 }]);
});
test("6. décocher retire sans toucher aux autres", function () {
  E.setMonstre("m01", false);
  eq(zone().monstres, [{ id: "m02", poids: 10 }]);
});
test("6. la liste des monstres propose les 11 espèces", function () {
  E.rafraichir();
  assert.strictEqual(DOC._ids["monstre-liste"].children.length, 11);
});

/* ================= 7. validation live ================= */
test("7. avertissement : aucun monstre coché", function () {
  var z = zone();
  z.monstres = [];
  assert.ok(E.problemes().some(function (s) { return s.indexOf("Aucun monstre") >= 0; }));
});
test("7. avertissement : aucune herbe haute", function () {
  E.remplirHerbe(); E.bordureBuissons();
  zone().monstres = [{ id: "m01", poids: 10 }];
  assert.ok(E.problemes().some(function (s) { return s.indexOf("herbe haute") >= 0; }));
});
test("7. avertissement : lien vers une zone inconnue", function () {
  E.setOutil("herbe-haute"); E.clic(5, 5);      // de l'herbe haute pour l'autre avertissement
  E.poseLien(6, 6, "zone-fantome", 1, 1);
  assert.ok(E.problemes().some(function (s) { return s.indexOf("inconnue") >= 0; }));
  E.supprimeLien(6, 6);
});
test("7. erreur bloquante : départ sur un buisson", function () {
  E.poseDepart(0, 0);
  var p = E.problemes();
  assert.strictEqual(p.length, 1, "seule l'erreur bloquante est listée : " + JSON.stringify(p));
  assert.ok(p[0].indexOf("bloquante") >= 0);
  assert.ok(p[0].indexOf("❌") >= 0, "les erreurs bloquantes sont marquées ❌");
});
test("7. une zone propre n'a aucun problème", function () {
  E.poseDepart(10, 7);
  E.bordureBuissons();
  E.setOutil("herbe-haute"); E.clic(5, 5); E.clic(6, 6);
  eq(E.problemes(), [], "aucun problème");
  E.rafraichir();
  assertVrai(DOC._ids["validation-liste"].innerHTML.indexOf("valide") >= 0, "message ✅ affiché");
});

/* ================= 8. export / import ================= */
test("8. l'export produit un JSON v1 complet", function () {
  var j = JSON.parse(E.exporter());
  assert.strictEqual(j.format, "zones-monspoches/v1");
  assert.strictEqual(j.id, "ma-zone");
  assert.strictEqual(j.tuiles.length, 15);
  assert.ok(j.monstres.length >= 1);
});
test("8. import : aller-retour sans perte", function () {
  E.setOutil("herbe-haute"); E.clic(9, 9);
  var exporte = E.exporter();
  E.setOutil("buisson"); E.clic(9, 9);
  assert.strictEqual(zone().tuiles[9][9], T.BUISSON);
  E.importer(exporte);
  assert.strictEqual(zone().tuiles[9][9], T.HERBE_HAUTE, "l'import restaure la tuile");
});
test("8. import de la Prairie d'exemple", function () {
  E.importer(JSON.stringify(ctx.ZONES.prairie));
  assert.strictEqual(zone().nom, "Prairie Miniature");
  assert.strictEqual(zone().monstres.length, 11);
  assert.strictEqual(zone().tuiles[0][0], T.BUISSON);
});
test("8. import invalide refusé (JSON cassé puis zone invalide)", function () {
  assert.throws(function () { E.importer("{pas du json"); }, function () { return true; });
  var z = JSON.parse(JSON.stringify(ctx.ZONES.prairie));
  z.depart = { x: 0, y: 0 };                    // sur un buisson
  assert.throws(function () { E.importer(JSON.stringify(z)); }, /bloquante/);
});

/* ================= 9. bibliothèque locale ================= */
test("9. sauver puis lister la bibliothèque", function () {
  var ids = E.sauverBiblio();
  assert.ok(ids.indexOf("prairie") >= 0, "la zone courante (prairie importée) est sauvegardée");
  assert.ok(E.listeBiblio().indexOf("prairie") >= 0);
  assert.ok("monspoches-editeur-zones" in STORE, "clé localStorage utilisée");
});
test("9. charger restaure une zone sauvegardée", function () {
  E.setOutil("buisson"); E.clic(5, 5);
  assert.strictEqual(zone().tuiles[5][5], T.BUISSON);
  E.chargerBiblio("prairie");
  assert.notStrictEqual(zone().tuiles[5][5], T.BUISSON, "tuile restaurée");
  assert.strictEqual(zone().nom, "Prairie Miniature");
});
test("9. charger une zone inconnue échoue proprement", function () {
  assert.throws(function () { E.chargerBiblio("zone-fantome"); }, /introuvable/);
});
test("9. plusieurs zones coexistent, la suppression marche", function () {
  zone().id = "grotte-perso";
  zone().nom = "Ma grotte";
  E.sauverBiblio();
  assert.ok(E.listeBiblio().indexOf("grotte-perso") >= 0);
  assert.ok(E.listeBiblio().indexOf("prairie") >= 0);
  assert.strictEqual(DOC._ids["biblio-liste"].children.length, 2, "deux entrées listées");
  var reste = E.supprimerBiblio("grotte-perso");
  assert.ok(reste.indexOf("grotte-perso") < 0, "supprimée");
  assert.ok(reste.indexOf("prairie") >= 0, "l'autre demeure");
});

/* ================= 10. raccourcis de l'interface ================= */
test("10. la barre d'outils bascule l'outil actif", function () {
  DOC._ids["btn-eau"].onclick();
  assert.strictEqual(E.outil(), "eau");
  assert.ok(DOC._ids["btn-eau"].classList.contains("actif"), "bouton marqué actif");
  assert.ok(!DOC._ids["btn-herbe"].classList.contains("actif"), "les autres se désactivent");
});
test("10. le bouton prairie d'exemple charge la Prairie Miniature", function () {
  DOC._ids["btn-exemple"].onclick();
  assert.strictEqual(zone().nom, "Prairie Miniature");
});
test("10. le bouton nouvelle zone repart à vide", function () {
  DOC._ids["btn-nouvelle"].onclick();
  assert.strictEqual(zone().w, 20);
  eq(zone().monstres, []);
  assert.strictEqual(DOC._ids["zone-id"].value, "ma-zone");
});
test("10. les champs de propriétés suivent la zone", function () {
  assert.strictEqual(DOC._ids["zone-nom"].value, "Ma zone");
  DOC._ids["zone-taux"].value = "20";
  DOC._ids["zone-taux"].onchange();
  assert.strictEqual(zone().tauxRencontre, 0.2);
  assert.strictEqual(DOC._ids["taux-val"].textContent, "20%");
});

/* ================= bilan ================= */
if (ko > 0) { console.log("\n" + ko + " échec(s) sur " + (ok + ko) + " tests"); process.exit(1); }
console.log("test-editeur.js : " + ok + " assertions OK");

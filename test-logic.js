/* test-logic.js — tests de la logique pure (zones-core, map, logic, qcm-bank) dans Node.
   Usage : node test-logic.js            (sources)
           BUILD=1 node test-logic.js    (en plus : vérifie le rapport du monofichier) */
"use strict";
var fs = require("fs"), path = require("path"), vm = require("vm"), assert = require("assert");

var RACINE = __dirname;
var ok = 0, ko = 0;
function test(desc, fn) {
  try { fn(); ok++; }
  catch (e) { ko++; console.log("ÉCHEC : " + desc + " → " + e.message); }
}
function eq(act, exp, desc) {
  /* comparaison par JSON : les objets vivent dans un autre "realm" VM (pas de deepStrictEqual) */
  var ja = JSON.stringify(act), je = JSON.stringify(exp);
  assert.ok(ja === je, desc + " (attendu " + je + ", obtenu " + ja + ")");
}

/* ---------- contexte VM : window + localStorage factices ---------- */
var STORE = {};
var sandbox = {
  console: console,
  localStorage: {
    getItem: function (k) { return Object.prototype.hasOwnProperty.call(STORE, k) ? STORE[k] : null; },
    setItem: function (k, v) { STORE[k] = String(v); },
    removeItem: function (k) { delete STORE[k]; }
  }
};
sandbox.window = sandbox;
var ctx = vm.createContext(sandbox);
function charge(nom) { vm.runInContext(fs.readFileSync(path.join(RACINE, nom), "utf8"), ctx, { filename: nom }); }

charge("zones-core.js");
charge("map.js");
charge("monsters-config.js");
charge("qcm-bank.js");
charge("logic.js");

var ZC = ctx.ZonesCore, L = ctx.GameLogic, PRAIRIE = ctx.ZONES.prairie, BANK = ctx.QCM_BANK, MC = ctx.MONSTRES_CFG;
var T = ZC.TUILES;

/* ================= 1. noyaux et constantes ================= */
test("GameLogic et ZonesCore exposés", function () {
  assert.ok(L && ZC, "modules chargés");
});
test("constantes du jeu", function () {
  assert.strictEqual(L.TAUX_RENCONTRE_DEFAUT, 0.12);
  assert.strictEqual(L.GRACE_PAS, 1);
  assert.strictEqual(L.ANTI_REPETITION, 30);
  assert.strictEqual(L.CLE_SAVE, "monspoches-iteration1");
  assert.strictEqual(L.DOMAINES.length, 7);
  assert.strictEqual(L.RARETES.legendaire.niveau, 3);
});
test("7 domaines : 4 maths + 3 français", function () {
  var maths = L.DOMAINES.filter(function (d) { return d.matiere === "mathematiques"; }).length;
  var fr = L.DOMAINES.filter(function (d) { return d.matiere === "francais"; }).length;
  assert.strictEqual(maths, 4); assert.strictEqual(fr, 3);
});
test("zones-core : tuiles classées", function () {
  assert.strictEqual(T.HERBE_HAUTE, 37);
  assert.strictEqual(T.BUISSON, 40);
  assert.strictEqual(T.SABLE, 25);
  assert.ok(T.EAU.indexOf(46) >= 0);
  assert.ok(ZC.estBloquant(40) && ZC.estBloquant(46));
  assert.ok(!ZC.estBloquant(34) && !ZC.estBloquant(37) && !ZC.estBloquant(25));
  assert.ok(ZC.estEauOuRive(22) && ZC.estEauOuRive(21) && !ZC.estEauOuRive(34));
});
test("herbeBase déterministe et dans les herbes", function () {
  for (var x = 0; x < 25; x++) for (var y = 0; y < 20; y++) {
    assert.ok(T.HERBES.indexOf(ZC.herbeBase(x, y)) >= 0, "herbeBase(" + x + "," + y + ")");
  }
  assert.strictEqual(ZC.herbeBase(3, 3), ZC.herbeBase(3, 3), "déterministe");
});

/* ================= 2. la Prairie Miniature ================= */
test("prairie : dimensions, départ, taux, monstres", function () {
  assert.strictEqual(PRAIRIE.w, 20); assert.strictEqual(PRAIRIE.h, 15);
  eq(PRAIRIE.depart, { x: 10, y: 8 });
  assert.strictEqual(PRAIRIE.tauxRencontre, 0.12);
  assert.strictEqual(PRAIRIE.monstres.length, 11);
  assert.strictEqual(PRAIRIE.liens.length, 1, "un lien : vers le bourg");
  assert.strictEqual(PRAIRIE.format, "zones-monspoches/v1");
});
test("prairie : grille complète 20×15 d'entiers 0-575", function () {
  assert.strictEqual(PRAIRIE.tuiles.length, 15);
  for (var y = 0; y < 15; y++) {
    assert.strictEqual(PRAIRIE.tuiles[y].length, 20, "ligne " + y);
    for (var x = 0; x < 20; x++) {
      var t = PRAIRIE.tuiles[y][x];
      assert.ok(Number.isInteger(t) && t >= 0 && t <= 575, "tuile (" + x + "," + y + ")=" + t);
    }
  }
});
test("prairie : bordure de buissons complète", function () {
  for (var x = 0; x < 20; x++) {
    assert.strictEqual(PRAIRIE.tuiles[0][x], T.BUISSON, "haut " + x);
    assert.strictEqual(PRAIRIE.tuiles[14][x], T.BUISSON, "bas " + x);
  }
  for (var y = 0; y < 15; y++) {
    assert.strictEqual(PRAIRIE.tuiles[y][0], T.BUISSON, "gauche " + y);
    assert.strictEqual(PRAIRIE.tuiles[y][19], T.BUISSON, "droite " + y);
  }
});
test("prairie : 7 buissons à baies intérieurs", function () {
  var attendus = [[3, 3], [6, 12], [16, 8], [4, 7], [10, 3], [17, 12], [8, 9]];
  var total = 0;
  for (var y = 1; y < 14; y++) for (var x = 1; x < 19; x++) if (PRAIRIE.tuiles[y][x] === T.BUISSON) total++;
  assert.strictEqual(total, 7, "7 buissons intérieurs");
  attendus.forEach(function (p) { assert.strictEqual(PRAIRIE.tuiles[p[1]][p[0]], T.BUISSON, "buisson " + p); });
});
test("marchable / herbeHaute", function () {
  assert.ok(L.marchable(10, 8, PRAIRIE), "départ praticable");
  assert.ok(!L.marchable(0, 7, PRAIRIE), "bordure bloquante");
  assert.ok(!L.marchable(14, 4, PRAIRIE), "étang bloquant");
  assert.ok(!L.marchable(3, 3, PRAIRIE), "buisson intérieur bloquant");
  assert.ok(!L.marchable(-1, 5, PRAIRIE) && !L.marchable(25, 5, PRAIRIE), "hors carte");
  assert.ok(L.herbeHaute(10, 6, PRAIRIE), "herbe haute en (10,6)");
  assert.ok(!L.herbeHaute(10, 8, PRAIRIE), "départ sans herbe haute");
});
test("herbe haute accessible en 2 pas depuis le départ", function () {
  /* (10,8) -> (10,7) -> (10,6) : les deux tuiles doivent être praticables */
  assert.ok(L.marchable(10, 7, PRAIRIE) && L.herbeHaute(10, 6, PRAIRIE), "chemin dégagé");
});
test("étang : 12 tuiles d'eau/rive en (13,3)-(16,5)", function () {
  var eau = 0;
  for (var y = 3; y <= 5; y++) for (var x = 13; x <= 16; x++) {
    assert.ok(ZC.estEauOuRive(PRAIRIE.tuiles[y][x]), "(" + x + "," + y + ") doit être eau/rive");
    eau++;
  }
  assert.strictEqual(eau, 12);
  assert.strictEqual(PRAIRIE.tuiles[3][13], 21, "coin haut-gauche de l'étang");
  assert.strictEqual(PRAIRIE.tuiles[4][14], ZC.estEauOuRive(PRAIRIE.tuiles[4][14]) ? PRAIRIE.tuiles[4][14] : -1, "centre eau");
});
test("plage de sable au sud de l'étang", function () {
  for (var x = 12; x <= 16; x++) assert.strictEqual(PRAIRIE.tuiles[6][x], T.SABLE, "sable " + x);
  for (var y = 3; y <= 5; y++) assert.strictEqual(PRAIRIE.tuiles[y][17], T.SABLE, "sable est " + y);
});

/* ================= 3. rives automatiques (test fort) ================= */
test("calculeRives : repeindre l'eau brute reproduit exactement la prairie", function () {
  var brute = PRAIRIE.tuiles.map(function (l) { return l.slice(); });
  for (var y = 3; y <= 5; y++) for (var x = 13; x <= 16; x++) brute[y][x] = T.EAU[0];
  var recalc = ZC.calculeRives(20, 15, brute);
  eq(recalc, PRAIRIE.tuiles, "rives recalculées identiques");
});
test("calculeRives : ne modifie pas la grille d'entrée", function () {
  var brute = PRAIRIE.tuiles.map(function (l) { return l.slice(); });
  brute[3][13] = 46; brute[3][14] = 46;
  var avant = JSON.stringify(brute);
  ZC.calculeRives(20, 15, brute);
  assert.strictEqual(JSON.stringify(brute), avant, "grille d'entrée intacte");
});
test("calculeRives : étang 1×1 isolé = coin unique ?", function () {
  var g = [];
  for (var y = 0; y < 8; y++) { var l = []; for (var x = 0; x < 8; x++) l.push(34); g.push(l); }
  g[4][4] = 46;
  var r = ZC.calculeRives(8, 8, g);
  assert.strictEqual(r[4][4], 21, "eau isolée -> coin haut-gauche");
});
test("calculeRives : grande eau -> variantes profondes en bord", function () {
  var g = [];
  for (var y = 0; y < 8; y++) { var l = []; for (var x = 0; x < 8; x++) l.push(46); g.push(l); }
  var r = ZC.calculeRives(8, 8, g);
  assert.ok(T.EAU.indexOf(r[4][4]) >= 0, "cœur en eau profonde");
  assert.strictEqual(r[0][0], 21, "coin haut-gauche");
  assert.strictEqual(r[0][7], 23, "coin haut-droite");
  assert.strictEqual(r[7][0], 69, "coin bas-gauche");
  assert.strictEqual(r[7][7], 71, "coin bas-droite");
});

/* ================= 4. validation des zones ================= */
function zoneMinimale() {
  var tuiles = [];
  for (var y = 0; y < 8; y++) { var l = []; for (var x = 0; x < 8; x++) l.push(ZC.herbeBase(x, y)); tuiles.push(l); }
  return {
    id: "grotte-test", nom: "Grotte Test", w: 8, h: 8, tuiles: tuiles,
    tauxRencontre: 0.1, monstres: [{ id: "m01", poids: 5 }], liens: [], depart: { x: 3, y: 3 }
  };
}
test("validerZone accepte une zone minimale", function () {
  var z = ZC.validerZone(zoneMinimale());
  assert.strictEqual(z.id, "grotte-test");
  assert.strictEqual(z.nom, "Grotte Test");
  assert.strictEqual(z.tauxRencontre, 0.1);
  eq(z.depart, { x: 3, y: 3 });
});
test("validerZone accepte la prairie", function () {
  var z = ZC.validerZone(PRAIRIE);
  assert.strictEqual(z.id, "prairie");
  assert.strictEqual(z.monstres.length, 11);
});
test("validerZone accepte une zone sans monstres (aucune rencontre)", function () {
  var v = zoneMinimale(); v.monstres = [];
  assert.strictEqual(ZC.validerZone(v).monstres.length, 0);
});
test("validerZone : taux par défaut 0.12", function () {
  var v = zoneMinimale(); delete v.tauxRencontre;
  assert.strictEqual(ZC.validerZone(v).tauxRencontre, 0.12);
});
test("validerZone rejette les identifiants invalides", function () {
  ["a", "", "avec espace", "très-long-identifiant-de-zone-qui-depasse-trente-deux", "é"].forEach(function (id) {
    var v = zoneMinimale(); v.id = id;
    assert.throws(function () { ZC.validerZone(v); }, /identifiant|objet/, "id=" + JSON.stringify(id));
  });
});
test("validerZone rejette les mauvaises dimensions", function () {
  var v = zoneMinimale(); v.w = 7;
  assert.throws(function () { ZC.validerZone(v); }, /taille/);
  var v2 = zoneMinimale(); v2.h = 61;
  assert.throws(function () { ZC.validerZone(v2); }, /taille/);
});
test("validerZone rejette les grilles incohérentes", function () {
  var v = zoneMinimale(); v.tuiles[3] = v.tuiles[3].slice(0, 7);
  assert.throws(function () { ZC.validerZone(v); }, /largeur fausse/);
  var v2 = zoneMinimale(); v2.tuiles = v2.tuiles.slice(0, 6);
  assert.throws(function () { ZC.validerZone(v2); }, /hauteur fausse/);
});
test("validerZone rejette les tuiles hors bornes", function () {
  var v = zoneMinimale(); v.tuiles[2][2] = 600;
  assert.throws(function () { ZC.validerZone(v); }, /tuile invalide/);
  var v2 = zoneMinimale(); v2.tuiles[2][2] = -1;
  assert.throws(function () { ZC.validerZone(v2); }, /tuile invalide/);
});
test("validerZone rejette taux de rencontre invalide", function () {
  var v = zoneMinimale(); v.tauxRencontre = 1.5;
  assert.throws(function () { ZC.validerZone(v); }, /taux/);
});
test("validerZone rejette un monstre inconnu", function () {
  var v = zoneMinimale(); v.monstres = [{ id: "9999", poids: 3 }];
  assert.throws(function () { ZC.validerZone(v); }, /monstre inconnu/);
});
test("validerZone rejette un poids invalide", function () {
  var v = zoneMinimale(); v.monstres = [{ id: "m01", poids: 0 }];
  assert.throws(function () { ZC.validerZone(v); }, /poids/);
});
test("validerZone rejette un départ bloquant ou hors carte", function () {
  var v = zoneMinimale(); v.depart = { x: 0, y: 0 }; v.tuiles[0][0] = T.BUISSON;
  assert.throws(function () { ZC.validerZone(v); }, /départ.*bloquante/);
  var v2 = zoneMinimale(); v2.depart = { x: 8, y: 3 };
  assert.throws(function () { ZC.validerZone(v2); }, /départ|hors carte/);
});
test("validerZone rejette un lien sur tuile bloquante", function () {
  var v = zoneMinimale(); v.tuiles[5][5] = T.BUISSON;
  v.liens = [{ x: 5, y: 5, zone: "prairie", xArrivee: 10, yArrivee: 8 }];
  assert.throws(function () { ZC.validerZone(v); }, /bloquante/);
});
test("validerZone rejette un lien sans zone cible ou hors carte", function () {
  var v = zoneMinimale();
  v.liens = [{ x: 3, y: 3, xArrivee: 10, yArrivee: 8 }];
  assert.throws(function () { ZC.validerZone(v); }, /zone cible/);
  var v2 = zoneMinimale();
  v2.liens = [{ x: 9, y: 3, zone: "prairie", xArrivee: 10, yArrivee: 8 }];
  assert.throws(function () { ZC.validerZone(v2); }, /position hors carte/);
});
test("validerZone normalise les liens valides", function () {
  var v = zoneMinimale();
  v.liens = [{ x: 4, y: 4, zone: "  prairie ", xArrivee: 10, yArrivee: 8 }];
  var z = ZC.validerZone(v);
  eq(z.liens, [{ x: 4, y: 4, zone: "prairie", xArrivee: 10, yArrivee: 8 }]);
});

/* ================= 5. rencontres ================= */
function rngDeterministe(graine) {
  var s = graine;
  return function () { s = (s * 1103515245 + 12345) % 2147483648; return s / 2147483648; };
}
test("tirageMonstre : distribution 55/35/12 sur 10 000 tirages", function () {
  var rng = rngDeterministe(42), compt = { commun: 0, rare: 0, legendaire: 0 }, especes = {};
  for (var i = 0; i < 10000; i++) {
    var m = L.tirageMonstre(rng, PRAIRIE);
    assert.ok(m, "un monstre à chaque tirage");
    compt[m.rarete]++;
    especes[m.id] = 1;
    assert.ok(L.RARETES[m.rarete].niveau >= 1 && L.RARETES[m.rarete].niveau <= 3, "niveau cohérent");
  }
  var att = { commun: 10000 * 55 / 102, rare: 10000 * 35 / 102, legendaire: 10000 * 12 / 102 };
  ["commun", "rare", "legendaire"].forEach(function (r) {
    assert.ok(Math.abs(compt[r] - att[r]) <= 150, r + " : " + compt[r] + " vs " + att[r].toFixed(0));
  });
  assert.strictEqual(Object.keys(especes).length, 11, "les 11 espèces sortent");
});
test("tirageMonstre : null si la zone n'a aucun monstre", function () {
  var vide = JSON.parse(JSON.stringify(zoneMinimale())); vide.monstres = [];
  assert.strictEqual(L.tirageMonstre(function () { return 0.5; }, vide), null);
});
test("tirageMonstre : les noms viennent de la configuration", function () {
  var m = L.tirageMonstre(function () { return 0.999; }, PRAIRIE);
  assert.ok(MC.some(function (c) { return c.id === m.id && c.nom === m.nom; }), "nom cohérent");
});
test("lienAt", function () {
  var z = zoneMinimale();
  z.liens = [{ x: 2, y: 2, zone: "prairie", xArrivee: 10, yArrivee: 8 }];
  var l = L.lienAt(z, 2, 2);
  assert.ok(l && l.zone === "prairie" && l.xArrivee === 10);
  assert.strictEqual(L.lienAt(z, 3, 3), null);
});

/* ================= 6. banque de questions ================= */
test("banque : au moins 900 questions", function () {
  assert.ok(BANK.length >= 900, BANK.length + " questions");
});
test("banque : items bien formés", function () {
  var ids = {};
  BANK.forEach(function (q) {
    assert.ok(q.id && !ids[q.id], "id unique : " + q.id); ids[q.id] = 1;
    assert.ok(typeof q.question === "string" && q.question.length > 5, "question lisible");
    assert.strictEqual(q.choix.length, 4, "4 choix : " + q.id);
    assert.ok(q.choix.indexOf(q.reponse) >= 0, "réponse dans les choix : " + q.id);
    assert.strictEqual(new Set(q.choix).size, 4, "choix distincts : " + q.id);
    assert.ok(q.explication && q.explication.length > 5, "explication : " + q.id);
    assert.ok(q.niveau >= 1 && q.niveau <= 3, "niveau CE1 : " + q.id);
    assert.ok(q.periodeMin >= 1 && q.periodeMin <= 5, "période : " + q.id);
    assert.ok(L.DOMAINES.some(function (d) { return d.cle === q.domaine; }), "domaine connu : " + q.id);
  });
});
test("banque : niveaux 1-2-3 tous fournis", function () {
  for (var n = 1; n <= 3; n++) {
    var nb = BANK.filter(function (q) { return q.niveau === n; }).length;
    assert.ok(nb >= 50, "niveau " + n + " : " + nb + " questions");
  }
});
test("banque : chaque domaine a de quoi remplir une série", function () {
  L.DOMAINES.forEach(function (d) {
    var nb = BANK.filter(function (q) { return q.domaine === d.cle; }).length;
    assert.ok(nb >= 3, "domaine " + d.cle + " : " + nb);
  });
});

/* ================= 7. échantillonnage des séries ================= */
test("echantillonner : série de 3 questions distinctes du niveau", function () {
  var rng = rngDeterministe(7);
  for (var i = 0; i < 50; i++) {
    var serie = L.echantillonner(BANK, 1, [], rng, null);
    assert.strictEqual(serie.length, 3);
    assert.strictEqual(new Set(serie.map(function (q) { return q.id; })).size, 3, "pas de doublon");
    serie.forEach(function (q) { assert.strictEqual(q.niveau, 1, "niveau demandé"); });
  }
});
test("echantillonner : ~60% de maths sur 300 séries", function () {
  var rng = rngDeterministe(11), maths = 0, total = 0;
  for (var i = 0; i < 300; i++) {
    var serie = L.echantillonner(BANK, 2, [], rng, null);
    serie.forEach(function (q) { total++; if (q.matiere === "mathematiques") maths++; });
  }
  var part = maths / total;
  assert.ok(part > 0.5 && part < 0.7, "part de maths = " + part.toFixed(3));
});
test("echantillonner : thèmes actifs respectés", function () {
  var rng = rngDeterministe(13);
  for (var i = 0; i < 30; i++) {
    var serie = L.echantillonner(BANK, 3, [], rng, ["etude-de-la-langue"]);
    serie.forEach(function (q) { assert.strictEqual(q.domaine, "etude-de-la-langue"); });
  }
});
test("echantillonner : domaine inexistant -> repli sur tout le niveau", function () {
  var rng = rngDeterministe(17);
  var serie = L.echantillonner(BANK, 1, [], rng, ["domaine-qui-n-existe-pas"]);
  assert.strictEqual(serie.length, 3);
  serie.forEach(function (q) { assert.strictEqual(q.niveau, 1); });
});
test("echantillonner : anti-répétition sur les 30 dernières vues", function () {
  var rng = rngDeterministe(19);
  var vus = BANK.filter(function (q) { return q.niveau === 1 && q.matiere === "mathematiques"; })
    .slice(0, 30).map(function (q) { return q.id; });
  var serie = L.echantillonner(BANK, 1, vus, rng, null);
  serie.forEach(function (q) {
    assert.ok(vus.indexOf(q.id) < 0, "question trop récente reprise : " + q.id);
  });
});

/* ================= 8. captures et résultats ================= */
test("resultatCapture", function () {
  eq(L.resultatCapture(0), { capture: false, brillant: false }, "0/3");
  eq(L.resultatCapture(1), { capture: false, brillant: false }, "1/3");
  eq(L.resultatCapture(2), { capture: true, brillant: false }, "2/3");
  eq(L.resultatCapture(3), { capture: true, brillant: true }, "3/3 brillant");
});
test("noteVus : plafonne la mémoire à 30", function () {
  var s = { vus: [] };
  var ids = []; for (var i = 1; i <= 40; i++) ids.push("q" + i);
  L.noteVus(s, ids);
  assert.strictEqual(s.vus.length, 30);
  eq(s.vus[0], "q11"); eq(s.vus[29], "q40");
});

/* ================= 9. sauvegarde ================= */
test("chargeSave vierge puis round-trip complet", function () {
  delete STORE[L.CLE_SAVE];
  var s = L.chargeSave();
  eq(s.captures, [], "captures vierges");
  eq(s.vus, [], "questions vues vierges");
  assert.strictEqual(s.position, null);
  eq(s.options, { zoom: 2, domaines: null, son: true, volume: 60, tenue: 0 });
  assert.strictEqual(s.compagnon, null, "pas de compagnon dans une sauvegarde vierge");
  s.captures.push({ id: "m01", nom: "Bourgeon", brillant: true, jour: "2026-11-29" });
  s.position = { zone: "prairie", x: 10, y: 6 };
  s.options.zoom = 3; s.options.domaines = ["nombres-et-calculs"]; s.options.volume = 40;
  L.ecritSave(s);
  var lu = L.chargeSave();
  eq(lu, s, "round-trip");
});
test("importSave : fusionne avec les défauts, rejette l'invalide", function () {
  var s = L.chargeSave();
  s.captures.push({ id: "m02", nom: "Pyrillon", brillant: false, jour: "2026-11-29" });
  var txt = L.exportSave(s);
  var imp = L.importSave(txt);
  eq(imp.captures, s.captures);
  assert.throws(function () { L.importSave("{pas du json"); }, function () { return true; });
  assert.throws(function () { L.importSave('{"vus":[]}'); }, /sauvegarde invalide/);
});
test("importSave : refuse une position mal formée", function () {
  var s = L.importSave('{"captures":[],"position":{"zone":12,"x":1,"y":1}}');
  assert.strictEqual(s.position, null, "position non-string rejetée");
  var s2 = L.importSave('{"captures":[],"position":{"zone":"prairie","x":1.5,"y":1}}');
  assert.strictEqual(s2.position, null, "x non-entier rejeté");
});
test("effaceSave", function () {
  L.ecritSave(L.chargeSave());
  assert.ok(STORE[L.CLE_SAVE] !== undefined, "sauvegarde écrite");
  L.effaceSave();
  assert.ok(!(L.CLE_SAVE in STORE), "sauvegarde effacée");
});

/* ================= 9 bis. village, PNJ et compagnon (itération 2) ================= */
test("tuiles du village : bloquantes sauf la dalle", function () {
  [T.ARBRE].concat(T.TOITS).concat(T.MURS)
    .concat([T.PORTE, T.CLOTURE, T.PUITS, T.PANNEAU]).forEach(function (t) {
    assert.ok(ZC.estBloquant(t), "tuile " + t + " bloquante");
  });
  assert.ok(!ZC.estBloquant(T.DALLE), "la dalle est praticable");
  eq(T.ARBRE, 384, "index de la tuile arbre"); eq(T.DALLE, 394, "index de la tuile dalle");
  eq(T.TOITS, [385, 386, 387], "toits g/m/d"); eq(T.MURS, [388, 390], "murs g/d");
});
test("validerZone accepte le Bourg et ses 7 PNJ", function () {
  var b = ZC.validerZone(ctx.ZONES.bourg);
  assert.strictEqual(b.id, "bourg");
  assert.strictEqual(b.nom, "Bourg des Coccinelles");
  assert.strictEqual(b.pnj.length, 7, "7 PNJ dans le bourg");
  assert.strictEqual(b.tauxRencontre, 0, "aucune rencontre dans le bourg");
  assert.strictEqual(b.monstres.length, 0);
  var noms = b.pnj.map(function (p) { return p.personnage; }).sort().join(",");
  eq(noms, "coiffeuse,enfant,facteur,maire,marchand,marchande,sportive", "les 7 personnages prévus");
});
test("prairie : sortie vers le bourg au nord", function () {
  var p = ZC.validerZone(PRAIRIE);
  assert.strictEqual(p.liens.length, 1);
  var l = L.lienAt(p, 10, 1);
  eq(l, { x: 10, y: 1, zone: "bourg", xArrivee: 10, yArrivee: 12 }, "lien prairie→bourg");
  var b = ZC.validerZone(ctx.ZONES.bourg);
  var l2 = b.liens.filter(function (x) { return x.x === 10 && x.y === 13; })[0];
  eq(l2, { x: 10, y: 13, zone: "prairie", xArrivee: 10, yArrivee: 2 }, "lien bourg→prairie (aller-retour cohérent)");
});
test("pnjAt retrouve un PNJ par position", function () {
  var b = ZC.validerZone(ctx.ZONES.bourg);
  var maire = L.pnjAt(b, 6, 4);
  assert.ok(maire, "PNJ trouvé en (6,4)");
  assert.strictEqual(maire.personnage, "maire");
  assert.strictEqual(L.pnjAt(b, 6, 5), null, "personne sur la tuile voisine");
  assert.strictEqual(L.pnjAt(null, 1, 1), null, "zone absente → null");
});
function zoneAvecPnj(pnj) {
  var v = zoneMinimale();
  v.pnj = pnj;
  return v;
}
test("validerZone accepte un PNJ bien posé (valeurs par défaut)", function () {
  var z = ZC.validerZone(zoneAvecPnj([{ personnage: "maire", x: 1, y: 1 }]));
  assert.strictEqual(z.pnj.length, 1);
  eq(z.pnj[0], { personnage: "maire", x: 1, y: 1, dir: "Down", nom: "maire",
                 repliques: [], action: null }, "champs par défaut");
});
test("validerZone rejette un personnage inconnu", function () {
  assert.throws(function () { ZC.validerZone(zoneAvecPnj([{ personnage: "sorcier", x: 1, y: 1 }])); },
                /personnage inconnu/);
});
test("validerZone rejette un PNJ sur tuile bloquante, départ ou lien", function () {
  var v = zoneAvecPnj([{ personnage: "maire", x: 1, y: 1 }]);
  v.tuiles[1][1] = T.ARBRE;
  assert.throws(function () { ZC.validerZone(v); }, /tuile bloquante/);
  var v2 = zoneAvecPnj([{ personnage: "maire", x: 3, y: 3 }]);
  assert.throws(function () { ZC.validerZone(v2); }, /point de départ/);
  var v3 = zoneAvecPnj([{ personnage: "maire", x: 3, y: 3 }]);
  v3.liens = [{ x: 3, y: 3, zone: "prairie", xArrivee: 10, yArrivee: 2 }];
  v3.depart = { x: 2, y: 2 };
  assert.throws(function () { ZC.validerZone(v3); }, /posé sur un lien/);
});
test("validerZone rejette deux PNJ sur la même tuile", function () {
  assert.throws(function () {
    ZC.validerZone(zoneAvecPnj([{ personnage: "maire", x: 1, y: 1 }, { personnage: "enfant", x: 1, y: 1 }]));
  }, /même tuile/);
});
test("validerZone rejette une action inconnue", function () {
  assert.throws(function () {
    ZC.validerZone(zoneAvecPnj([{ personnage: "maire", x: 1, y: 1, action: "magie" }]));
  }, /action inconnue/);
});
test("validerZone normalise dir, tronque nom et répliques, enlève les vides", function () {
  var long = ""; for (var i = 0; i < 60; i++) long += "bla ";
  var z = ZC.validerZone(zoneAvecPnj([{
    personnage: "coiffeuse", x: 1, y: 1, dir: "Nord", nom: long,
    repliques: ["  Bonjour !  ", "", null, long]
  }]));
  assert.strictEqual(z.pnj[0].dir, "Down", "dir inconnue → Down");
  assert.ok(z.pnj[0].nom.length <= 24, "nom tronqué");
  assert.strictEqual(z.pnj[0].repliques.length, 2, "répliques vides supprimées");
  assert.strictEqual(z.pnj[0].repliques[0], "Bonjour !", "réplique trimée");
  assert.ok(z.pnj[0].repliques[1].length <= 220, "réplique tronquée à 220");
});
test("le premier MonsPoche capturé devient compagnon", function () {
  delete STORE[L.CLE_SAVE];
  var s = L.chargeSave();
  L.noteCapture(s, { id: "m07", nom: "Fulgriotte" }, false);
  eq(s.compagnon, { id: "m07", nom: "Fulgriotte" }, "première capture → compagnon");
  L.noteCapture(s, { id: "m02", nom: "Pyrillon" }, true);
  eq(s.compagnon, { id: "m07", nom: "Fulgriotte" }, "le compagnon ne change plus");
  assert.strictEqual(s.captures.length, 2);
});
test("compagnon : round-trip sauvegarde et import", function () {
  var s = L.chargeSave();
  s.compagnon = { id: "m03", nom: "Goutelle" };
  L.ecritSave(s);
  var lu = L.chargeSave();
  eq(lu.compagnon, { id: "m03", nom: "Goutelle" }, "round-trip compagnon");
  var imp = L.importSave(L.exportSave(s));
  eq(imp.compagnon, { id: "m03", nom: "Goutelle" }, "import conserve le compagnon");
  var imp2 = L.importSave('{"captures":[],"compagnon":{"id":12,"nom":"x"}}');
  assert.strictEqual(imp2.compagnon, null, "compagnon mal formé rejeté à l'import");
});
test("tenues : défaut, nombre et fusion à l'import", function () {
  assert.strictEqual(L.NB_TENUES, 7, "tenue 0 + 6 tenues boutique");
  var imp = L.importSave('{"captures":[],"options":{"tenue":5}}');
  assert.strictEqual(imp.options.tenue, 5, "tenue importée");
  assert.strictEqual(imp.options.zoom, 2, "options absentes → défauts");
  var imp2 = L.importSave('{"captures":[],"options":{"tenue":"3"}}');
  assert.strictEqual(imp2.options.tenue, 0, "tenue non-entier rejetée → défaut");
});

/* ================= 10. bilan ================= */
if (ko > 0) { console.log("\n" + ko + " échec(s) sur " + (ok + ko) + " tests"); process.exit(1); }
console.log("test-logic.js : " + ok + " assertions OK");

/* ---------- BUILD=1 : vérifie le rapport du monofichier construit ---------- */
if (process.env.BUILD) {
  var rapport = JSON.parse(fs.readFileSync(path.join(RACINE, "build-report.json"), "utf8"));
  eq(rapport.scripts, ["phaser.min.js", "assets.js", "zones-core.js", "map.js",
                       "monsters-config.js", "personnages-config.js", "qcm-bank.js", "logic.js", "game.js"],
     "monofichier : les 9 scripts sont inlinés dans l'ordre");
  var mono = fs.readFileSync(path.join(RACINE, "monspoches-iteration2.html"), "utf8");
  assert.ok(mono.indexOf("src=\"assets/") < 0, "plus aucune référence à un fichier asset externe");
  assert.ok((mono.match(/data:image\/png;base64,/g) || []).length >= 193, "assets embarqués en data:URI");
  console.log("monofichier vérifié (" + mono.length + " caractères)");
}

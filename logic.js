/* logic.js — logique pure du jeu (testable dans Node, sans Phaser ni DOM)
   Multi-zones (format zones-monspoches/v1) + options du menu de paramétrage. */
(function (root) {
  "use strict";
  var ZC = root.ZonesCore;

  /* ---------- règle du jeu ---------- */
  var TAUX_RENCONTRE_DEFAUT = 0.12;  // si une zone ne précise rien
  var GRACE_PAS = 1;                 // pas de grâce après un combat
  var ANTI_REPETITION = 30;          // dernières questions vues non repiochées
  var PART_MATHS = 0.6;              // ~60% de maths dans une série
  var CLE_SAVE = "monspoches-iteration1";

  var RARETES = {
    commun:    { label: "commun",    etoiles: "★☆☆", niveau: 1, poids: 55 },
    rare:      { label: "rare",      etoiles: "★★☆", niveau: 2, poids: 35 },
    legendaire:{ label: "légendaire", etoiles: "★★★", niveau: 3, poids: 12 }
  };

  /* ---------- thèmes QCM (affichés dans le menu de paramétrage) ---------- */
  var DOMAINES = [
    { cle: "nombres-et-calculs",     matiere: "mathematiques", label: "Nombres et calculs" },
    { cle: "resolution-de-problemes", matiere: "mathematiques", label: "Problèmes" },
    { cle: "grandeurs-et-mesures",   matiere: "mathematiques", label: "Grandeurs et mesures" },
    { cle: "geometrie",              matiere: "mathematiques", label: "Géométrie" },
    { cle: "etude-de-la-langue",     matiere: "francais",     label: "Étude de la langue" },
    { cle: "lexique",                matiere: "francais",     label: "Lexique" },
    { cle: "lecture",               matiere: "francais",     label: "Lecture" }
  ];

  /* ---------- options par défaut (menu de paramétrage) ---------- */
  var OPTIONS_DEFAUT = { zoom: 2, domaines: null, son: true, volume: 60, tenue: 0 };
  var NB_TENUES = 7;                     // tenue 0 (dresseur) + 6 tenues de la boutique
  function lireTenue(v) {                // tenue sauvegardée : entier 0..NB_TENUES-1, sinon 0
    return (Number.isInteger(v) && v >= 0 && v < NB_TENUES) ? v : 0;
  }

  /* ---------- zones ---------- */
  function zone(id) {
    var z = root.ZONES[id];
    if (!z) throw new Error("zone inconnue : " + id);
    return z;
  }
  function zoneDefaut() { return zone("prairie"); }

  /* ---------- carte ---------- */
  function dansLaZone(z, x, y) { return x >= 0 && y >= 0 && x < z.w && y < z.h; }
  function tuile(z, x, y) { return z.tuiles[y][x]; }
  function marchable(x, y, z) {
    if (!z) z = zoneDefaut();
    return dansLaZone(z, x, y) && !ZC.estBloquant(z.tuiles[y][x]);
  }
  function herbeHaute(x, y, z) {
    if (!z) z = zoneDefaut();
    return dansLaZone(z, x, y) && z.tuiles[y][x] === ZC.TUILES.HERBE_HAUTE;
  }
  function lienAt(z, x, y) {
    for (var i = 0; i < (z.liens || []).length; i++) {
      var l = z.liens[i];
      if (l.x === x && l.y === y) return l;
    }
    return null;
  }
  function pnjAt(z, x, y) {
    var liste = (z && z.pnj) || [];
    for (var i = 0; i < liste.length; i++) {
      if (liste[i].x === x && liste[i].y === y) return liste[i];
    }
    return null;
  }

  /* ---------- rencontres (poids par monstre dans la zone) ---------- */
  function tirageMonstre(rng, z) {
    if (!z) z = zoneDefaut();
    var table = z.monstres || [];
    if (!table.length) return null;
    var total = 0, i;
    for (i = 0; i < table.length; i++) total += table[i].poids;
    var r = rng() * total, cumul = 0, choix = table[0];
    for (i = 0; i < table.length; i++) {
      cumul += table[i].poids;
      if (r < cumul) { choix = table[i]; break; }
    }
    var cfg = null;
    for (i = 0; i < root.MONSTRES_CFG.length; i++) {
      if (root.MONSTRES_CFG[i].id === choix.id) { cfg = root.MONSTRES_CFG[i]; break; }
    }
    if (!cfg) return null;
    return { id: cfg.id, nom: cfg.nom, rarete: cfg.rarete, niveau: RARETES[cfg.rarete].niveau };
  }

  /* ---------- échantillonnage QCM (avec thèmes actifs) ---------- */
  function pool(bank, niveau, domaines) {
    var dom = domaines && domaines.length ? domaines : null;
    return bank.filter(function (q) {
      if (q.niveau !== niveau) return false;
      return !dom || dom.indexOf(q.domaine) >= 0;
    });
  }
  function pioche(cands, vus, rng) {
    var dispo = cands.filter(function (q) { return vus.indexOf(q.id) < 0; });
    if (!dispo.length) dispo = cands;          // anti-répétition relâchée si le thème est épuisé
    return dispo[Math.floor(rng() * dispo.length)];
  }
  function echantillonner(bank, niveau, vus, rng, domaines) {
    var serie = [];
    var poolNiv = pool(bank, niveau, domaines);
    if (poolNiv.length < 3) poolNiv = pool(bank, niveau, null);   // thème trop vide -> tout le niveau
    if (!poolNiv.length) poolNiv = bank.filter(function (q) { return q.niveau === Math.min(3, niveau + 1); });
    for (var i = 0; i < 3; i++) {
      var veutMaths = rng() < PART_MATHS;
      var sous = poolNiv.filter(function (q) { return veutMaths ? q.matiere === "mathematiques" : q.matiere === "francais"; });
      if (!sous.length) sous = poolNiv;
      var q = pioche(sous, vus.concat(serie.map(function (s) { return s.id; })), rng);
      if (q) serie.push(q);
    }
    return serie;
  }

  /* ---------- capture ---------- */
  function resultatCapture(score) {
    return { capture: score >= 2, brillant: score >= 3 };
  }

  /* ---------- sauvegarde (captures + options + position + compagnon) ---------- */
  function saveVierge() {
    return { captures: [], vus: [], position: null, compagnon: null,
             options: JSON.parse(JSON.stringify(OPTIONS_DEFAUT)) };
  }
  function chargeSave() {
    var s = saveVierge();
    try {
      var brut = root.localStorage.getItem(CLE_SAVE);
      if (brut) {
        var lu = JSON.parse(brut);
        if (lu && Array.isArray(lu.captures)) s.captures = lu.captures;
        if (lu && Array.isArray(lu.vus)) s.vus = lu.vus;
        if (lu && lu.position && typeof lu.position.zone === "string" &&
            Number.isInteger(lu.position.x) && Number.isInteger(lu.position.y)) s.position = lu.position;
        if (lu && lu.compagnon && typeof lu.compagnon.id === "string" &&
            typeof lu.compagnon.nom === "string") s.compagnon = lu.compagnon;
        if (lu && lu.options) {
          for (var k in OPTIONS_DEFAUT) {
            if (lu.options[k] !== undefined) s.options[k] = lu.options[k];
          }
          s.options.tenue = lireTenue(s.options.tenue);
        }
      }
    } catch (e) { /* sauvegarde illisible : repart à zéro */ }
    return s;
  }
  function ecritSave(s) {
    root.localStorage.setItem(CLE_SAVE, JSON.stringify(s));
  }
  function effaceSave() { root.localStorage.removeItem(CLE_SAVE); }
  function exportSave(s) { return JSON.stringify(s); }
  function importSave(texte) {
    var lu = JSON.parse(texte);                 // lève une erreur si JSON invalide
    if (!lu || !Array.isArray(lu.captures)) throw new Error("sauvegarde invalide");
    var s = saveVierge();
    s.captures = lu.captures;
    if (Array.isArray(lu.vus)) s.vus = lu.vus;
    if (lu.position && typeof lu.position.zone === "string" &&
        Number.isInteger(lu.position.x) && Number.isInteger(lu.position.y)) s.position = lu.position;
    if (lu.compagnon && typeof lu.compagnon.id === "string" &&
        typeof lu.compagnon.nom === "string") s.compagnon = lu.compagnon;
    if (lu.options) {
      for (var k in OPTIONS_DEFAUT) {
        if (lu.options[k] !== undefined) s.options[k] = lu.options[k];
      }
      s.options.tenue = lireTenue(s.options.tenue);
    }
    return s;
  }
  function noteVus(s, ids) {
    ids.forEach(function (id) {
      s.vus.push(id);
      if (s.vus.length > ANTI_REPETITION) s.vus = s.vus.slice(-ANTI_REPETITION);   // 30 dernières vues
    });
  }
  function noteCapture(s, monstre, brillant) {
    s.captures.push({ id: monstre.id, nom: monstre.nom, brillant: !!brillant, jour: new Date().toISOString().slice(0, 10) });
    if (!s.compagnon) s.compagnon = { id: monstre.id, nom: monstre.nom };   // le 1er capturé devient compagnon
  }

  var api = {
    TAUX_RENCONTRE_DEFAUT: TAUX_RENCONTRE_DEFAUT, GRACE_PAS: GRACE_PAS, ANTI_REPETITION: ANTI_REPETITION,
    RARETES: RARETES, DOMAINES: DOMAINES, OPTIONS_DEFAUT: OPTIONS_DEFAUT, CLE_SAVE: CLE_SAVE,
    zone: zone, zoneDefaut: zoneDefaut,
    dansLaZone: dansLaZone, tuile: tuile, marchable: marchable, herbeHaute: herbeHaute,
    lienAt: lienAt, pnjAt: pnjAt, NB_TENUES: NB_TENUES,
    tirageMonstre: tirageMonstre, echantillonner: echantillonner, resultatCapture: resultatCapture,
    chargeSave: chargeSave, ecritSave: ecritSave, effaceSave: effaceSave,
    exportSave: exportSave, importSave: importSave, noteVus: noteVus, noteCapture: noteCapture
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.GameLogic = api;
})(typeof window !== "undefined" ? window : globalThis);

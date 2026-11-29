/* zones-core.js — cœur partagé entre l'éditeur de zones et le jeu (pur, testable dans Node)
   Format de zone "zones-monspoches/v1" :
   { id, nom, w, h, tuiles[y][x], tauxRencontre, monstres:[{id,poids}], liens:[{x,y,zone,xArrivee,yArrivee}],
     depart:{x,y}, pnj:[{personnage,x,y,dir,nom,repliques,action}] }   (pnj : optionnel, itération 2)
   Fournit : la classification des tuiles, les rives automatiques de l'eau et la validation d'une zone. */
(function (root) {
  "use strict";

  var FORMAT = "zones-monspoches/v1";

  /* ---------- tuiles tiny_meadow (indices stables, validés visuellement) ---------- */
  var TUILES = {
    HERBES: [34, 58, 82, 106, 154, 178, 202, 226],   // herbe de base (variantes)
    HERBE_HAUTE: 37,
    BUISSON: 40,
    SABLE: 25,
    EAU: [46, 382, 310, 381],                         // eau profonde
    EAUX_RIVES: [46, 382, 310, 381,                   // eau
                 22, 70, 45, 47,                      // rives N, S, O, E
                 21, 23, 69, 71,                       // coins TL, TR, BL, BR
                 238, 429, 430, 477, 478],             // variantes de rives
    /* village (itération 2, rangée 16 du tileset) */
    ARBRE: 384,
    TOITS: [385, 386, 387],                           // toit de maison : gauche, milieu, droite
    MURS: [388, 390],                                 // mur avec fenêtre : gauche, droite
    PORTE: 389,
    CLOTURE: 391,
    PUITS: 392,
    PANNEAU: 393,
    DALLE: 394
  };
  var BLOQUANTS = {};
  [TUILES.BUISSON, TUILES.ARBRE, TUILES.PORTE, TUILES.CLOTURE, TUILES.PUITS, TUILES.PANNEAU]
    .concat(TUILES.EAUX_RIVES).concat(TUILES.TOITS).concat(TUILES.MURS)
    .forEach(function (t) { BLOQUANTS[t] = 1; });

  /* PNJ connus (générés par gen-heros.js, sprites assets/pnj-<personnage>-*) */
  var PERSONNAGES_PNJ = ["maire", "marchande", "enfant", "coiffeuse", "facteur", "marchand", "sportive"];
  var ACTIONS_PNJ = [null, "boutique"];

  function herbeBase(x, y) { return TUILES.HERBES[(x * 31 + y * 17) % TUILES.HERBES.length]; }
  function estEauOuRive(t) { return TUILES.EAUX_RIVES.indexOf(t) >= 0; }
  function estBloquant(t) { return !!BLOQUANTS[t]; }

  /* ---------- rives automatiques ----------
     Pour chaque tuile d'eau : si la terre est au nord -> rive N, etc., coins si deux côtés.
     Retourne une NOUVELLE grille (l'original n'est pas modifié). */
  function calculeRives(w, h, tuiles) {
    var sortie = tuiles.map(function (l) { return l.slice(); });
    var terre = function (x, y) {
      if (x < 0 || y < 0 || x >= w || y >= h) return true;   // hors carte = terre
      return !estEauOuRive(tuiles[y][x]);
    };
    for (var y = 0; y < h; y++) {
      for (var x = 0; x < w; x++) {
        if (!estEauOuRive(tuiles[y][x])) continue;
        var n = terre(x, y - 1), s = terre(x, y + 1), o = terre(x - 1, y), e = terre(x + 1, y);
        var t;
        if (n && o) t = 21;            // coin haut-gauche
        else if (n && e) t = 23;       // coin haut-droite
        else if (s && o) t = 69;       // coin bas-gauche
        else if (s && e) t = 71;       // coin bas-droite
        else if (n) t = 22;           // rive nord
        else if (s) t = 70;           // rive sud
        else if (o) t = 45;           // rive ouest
        else if (e) t = 47;           // rive est
        else t = [46, 382, 310, 381][(x + y) % 4];   // eau profonde (variantes)
        sortie[y][x] = t;
      }
    }
    return sortie;
  }

  /* ---------- validation d'une zone (JSON venu de l'éditeur ou d'un import) ---------- */
  function validerZone(z) {
    if (!z || typeof z !== "object") throw new Error("la zone doit être un objet JSON");
    var id = String(z.id || "").trim();
    if (!/^[a-zA-Z0-9-]{2,32}$/.test(id)) throw new Error("identifiant invalide (2 à 32 lettres, chiffres ou tirets)");
    var w = z.w, h = z.h;
    if (!Number.isInteger(w) || !Number.isInteger(h) || w < 8 || h < 8 || w > 60 || h > 60)
      throw new Error("taille invalide (entre 8×8 et 60×60)");
    if (!Array.isArray(z.tuiles) || z.tuiles.length !== h) throw new Error("grille de tuiles absente ou hauteur fausse");
    for (var y = 0; y < h; y++) {
      if (!Array.isArray(z.tuiles[y]) || z.tuiles[y].length !== w)
        throw new Error("ligne " + y + " de la grille : largeur fausse");
      for (var x = 0; x < w; x++) {
        var t = z.tuiles[y][x];
        if (!Number.isInteger(t) || t < 0 || t > 575) throw new Error("tuile invalide en (" + x + "," + y + ")");
      }
    }
    var taux = (z.tauxRencontre === undefined) ? 0.12 : z.tauxRencontre;
    if (typeof taux !== "number" || taux < 0 || taux > 1) throw new Error("taux de rencontre invalide (0 à 1)");
    var idsConnus = {};
    (root.MONSTRES_CFG || []).forEach(function (m) { idsConnus[m.id] = 1; });
    var monstres = [];
    (Array.isArray(z.monstres) ? z.monstres : []).forEach(function (m, i) {
      if (!m || !idsConnus[m.id]) throw new Error("monstre inconnu n°" + (i + 1));
      var p = m.poids === undefined ? 10 : m.poids;
      if (typeof p !== "number" || p <= 0) throw new Error("poids invalide pour le monstre " + m.id);
      monstres.push({ id: m.id, poids: p });
    });
    var liens = [];
    (Array.isArray(z.liens) ? z.liens : []).forEach(function (l, i) {
      if (!l || typeof l.zone !== "string" || !l.zone.trim()) throw new Error("lien n°" + (i + 1) + " : sans zone cible");
      if (!Number.isInteger(l.x) || !Number.isInteger(l.y) || l.x < 0 || l.y < 0 || l.x >= w || l.y >= h)
        throw new Error("lien n°" + (i + 1) + " : position hors carte");
      if (estBloquant(z.tuiles[l.y][l.x])) throw new Error("lien n°" + (i + 1) + " : posé sur une tuile bloquante");
      if (!Number.isInteger(l.xArrivee) || !Number.isInteger(l.yArrivee) || l.xArrivee < 0 || l.yArrivee < 0)
        throw new Error("lien n°" + (i + 1) + " : arrivée invalide");
      liens.push({ x: l.x, y: l.y, zone: l.zone.trim(), xArrivee: l.xArrivee, yArrivee: l.yArrivee });
    });
    var depart = z.depart;
    if (!depart || !Number.isInteger(depart.x) || !Number.isInteger(depart.y) ||
        depart.x < 0 || depart.y < 0 || depart.x >= w || depart.y >= h)
      throw new Error("point de départ absent ou hors carte");
    if (estBloquant(z.tuiles[depart.y][depart.x])) throw new Error("le point de départ est sur une tuile bloquante");

    /* PNJ (itération 2, optionnel) : personnage connu, position praticable et libre */
    var pnj = [];
    (Array.isArray(z.pnj) ? z.pnj : []).forEach(function (p, i) {
      if (!p || PERSONNAGES_PNJ.indexOf(p.personnage) < 0)
        throw new Error("PNJ n°" + (i + 1) + " : personnage inconnu (choisir parmi " + PERSONNAGES_PNJ.join(", ") + ")");
      if (!Number.isInteger(p.x) || !Number.isInteger(p.y) || p.x < 0 || p.y < 0 || p.x >= w || p.y >= h)
        throw new Error("PNJ n°" + (i + 1) + " : position hors carte");
      if (estBloquant(z.tuiles[p.y][p.x]))
        throw new Error("PNJ n°" + (i + 1) + " (" + p.personnage + ") : posé sur une tuile bloquante");
      if (p.x === depart.x && p.y === depart.y)
        throw new Error("PNJ n°" + (i + 1) + " : posé sur le point de départ");
      for (var j = 0; j < liens.length; j++) {
        if (liens[j].x === p.x && liens[j].y === p.y)
          throw new Error("PNJ n°" + (i + 1) + " : posé sur un lien (il en bloquerait l'accès)");
      }
      for (var k = 0; k < pnj.length; k++) {
        if (pnj[k].x === p.x && pnj[k].y === p.y)
          throw new Error("PNJ n°" + (i + 1) + " : deux PNJ sur la même tuile");
      }
      var repliques = [];
      (Array.isArray(p.repliques) ? p.repliques : []).forEach(function (r) {
        var t = String(r || "").trim();
        if (t) repliques.push(t.slice(0, 220));
      });
      var action = (p.action === undefined || p.action === null) ? null : p.action;
      if (ACTIONS_PNJ.indexOf(action) < 0)
        throw new Error("PNJ n°" + (i + 1) + " : action inconnue (" + p.action + ")");
      pnj.push({
        personnage: p.personnage, x: p.x, y: p.y,
        dir: (["Down", "Up", "Left", "Right"].indexOf(p.dir) >= 0) ? p.dir : "Down",
        nom: String(p.nom || p.personnage).slice(0, 24),
        repliques: repliques, action: action
      });
    });

    return {
      format: FORMAT, id: id, nom: String(z.nom || id).slice(0, 40),
      w: w, h: h, tuiles: z.tuiles, tauxRencontre: taux,
      monstres: monstres, liens: liens, depart: { x: depart.x, y: depart.y },
      pnj: pnj
    };
  }

  var api = {
    FORMAT: FORMAT, TUILES: TUILES, BLOQUANTS: BLOQUANTS,
    PERSONNAGES_PNJ: PERSONNAGES_PNJ, ACTIONS_PNJ: ACTIONS_PNJ,
    herbeBase: herbeBase, estEauOuRive: estEauOuRive, estBloquant: estBloquant,
    calculeRives: calculeRives, validerZone: validerZone
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.ZonesCore = api;
})(typeof window !== "undefined" ? window : globalThis);

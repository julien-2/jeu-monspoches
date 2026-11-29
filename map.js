/* map.js — registre de zones du jeu (format zones-monspoches/v1).
   La Prairie Miniature est générée ici ; l'éditeur de zones produit des JSON du même format,
   que le jeu charge via les paramètres (P) et que l'itération 2 (village) étendra. */
(function () {
  "use strict";
  var Z = window.ZonesCore;
  var W = 20, H = 15;

  var d = [];
  for (var y = 0; y < H; y++) {
    var ligne = [];
    for (var x = 0; x < W; x++) {
      var bord = (x === 0 || y === 0 || x === W - 1 || y === H - 1);
      ligne.push(bord ? Z.TUILES.BUISSON : Z.herbeBase(x, y));
    }
    d.push(ligne);
  }
  function pose(x, y, t) { d[y][x] = t; }
  function zone(x0, y0, w, h, t) { for (var yy = y0; yy < y0 + h; yy++) for (var xx = x0; xx < x0 + w; xx++) pose(xx, yy, t); }

  /* étang 4×3 en (13,3) : eau brute peinte, rives calculées automatiquement */
  zone(13, 3, 4, 3, Z.TUILES.EAU[0]);
  d = Z.calculeRives(W, H, d);
  zone(12, 6, 5, 1, Z.TUILES.SABLE);            /* plage de sable au sud de l'étang */
  pose(17, 3, Z.TUILES.SABLE); pose(17, 4, Z.TUILES.SABLE); pose(17, 5, Z.TUILES.SABLE);

  /* herbes hautes : 3 plaques + 4 touffes isolées (~31) */
  zone(8, 4, 3, 3, Z.TUILES.HERBE_HAUTE);
  zone(3, 9, 3, 3, Z.TUILES.HERBE_HAUTE);
  zone(13, 9, 3, 3, Z.TUILES.HERBE_HAUTE);
  pose(2, 5, Z.TUILES.HERBE_HAUTE); pose(17, 7, Z.TUILES.HERBE_HAUTE);
  pose(7, 12, Z.TUILES.HERBE_HAUTE); pose(11, 2, Z.TUILES.HERBE_HAUTE);

  /* 7 buissons à baies intérieurs */
  [[3, 3], [6, 12], [16, 8], [4, 7], [10, 3], [17, 12], [8, 9]].forEach(function (p) { pose(p[0], p[1], Z.TUILES.BUISSON); });

  /* départ dégagé + chemin vers le bourg (au nord) */
  pose(10, 8, Z.herbeBase(10, 8));
  pose(10, 1, Z.TUILES.SABLE);            /* entrée du sentier vers le bourg */

  window.ZONES = {};
  window.ZONES.prairie = {
    format: Z.FORMAT,
    id: "prairie",
    nom: "Prairie Miniature",
    w: W, h: H,
    tuiles: d,
    tauxRencontre: 0.12,
    monstres: [
      { id: "m01", poids: 18.33 }, { id: "m02", poids: 18.33 }, { id: "m03", poids: 18.33 },
      { id: "m04", poids: 7 }, { id: "m05", poids: 7 }, { id: "m06", poids: 7 },
      { id: "m07", poids: 7 }, { id: "m08", poids: 7 },
      { id: "m09", poids: 4 }, { id: "m10", poids: 4 }, { id: "m11", poids: 4 }
    ],
    liens: [
      { x: 10, y: 1, zone: "bourg", xArrivee: 10, yArrivee: 12 }
    ],
    depart: { x: 10, y: 8 }
  };

  /* ================= Bourg des Coccinelles (itération 2 : village) =================
     Grille en caractères : A arbre · . herbe · s sable (chemins) · D dalle (place)
     W puits · N panneau · C clôture · T/t/r toit gauche/milieu/droite
     M/P/m mur gauche / porte / mur droite */
  var CARTELLE = {
    "A": Z.TUILES.ARBRE, "s": Z.TUILES.SABLE, "D": Z.TUILES.DALLE,
    "W": Z.TUILES.PUITS, "N": Z.TUILES.PANNEAU, "C": Z.TUILES.CLOTURE,
    "T": Z.TUILES.TOITS[0], "t": Z.TUILES.TOITS[1], "r": Z.TUILES.TOITS[2],
    "M": Z.TUILES.MURS[0], "P": Z.TUILES.PORTE, "m": Z.TUILES.MURS[1]
  };
  var PLAN = [
    "AAAAAAAAAAAAAAAAAAAA",
    "A..................A",
    "A..Ttr......Ttr....A",
    "A..MPm......MPm....A",
    "A.......N..........A",
    "A.......DDDD.......A",
    "A.....CCDWDDCC.....A",
    "A.......DDDD.......A",
    "A.......DDDD.......A",
    "A..Ttr....s...Ttr..A",
    "A..MPm....s...MPm..A",
    "A.ssssssssssssssss.A",
    "A.........s........A",
    "A.........s........A",
    "AAAAAAAAAAAAAAAAAAAA"
  ];
  var VW = PLAN[0].length, VH = PLAN.length;
  var vd = [];
  for (var vy = 0; vy < VH; vy++) {
    var vl = [];
    for (var vx = 0; vx < VW; vx++) {
      var c = PLAN[vy][vx];
      vl.push(CARTELLE[c] !== undefined ? CARTELLE[c] : Z.herbeBase(vx, vy));
    }
    vd.push(vl);
  }

  window.ZONES.bourg = {
    format: Z.FORMAT,
    id: "bourg",
    nom: "Bourg des Coccinelles",
    w: VW, h: VH,
    tuiles: vd,
    tauxRencontre: 0,                    /* le village est un refuge : pas de rencontres */
    monstres: [],
    liens: [
      { x: 10, y: 13, zone: "prairie", xArrivee: 10, yArrivee: 2 }
    ],
    depart: { x: 10, y: 12 },
    pnj: [
      { personnage: "maire", x: 6, y: 4, dir: "Down", nom: "Maire Bonnet",
        repliques: [
          "Bienvenue au Bourg des Coccinelles, jeune dresseur !",
          "La prairie au sud regorge de MonsPoches sauvages… mais ici, tu es en sécurité.",
          "Si tu attrapes ton premier MonsPoche, il te suivra partout comme un petit compagnon !"
        ] },
      { personnage: "marchande", x: 11, y: 4, dir: "Down", nom: "Marchande Pive",
        repliques: [
          "Des baies, des baies, fraîches ce matin !",
          "Elles viennent des buissons de la prairie. Mes favorites sont les rouges !"
        ] },
      { personnage: "enfant", x: 8, y: 7, dir: "Down", nom: "Petit Nel",
        repliques: [
          "J'ai déjà capturé trois MonsPoches ! Et toi ?",
          "Mon secret : répondre aux trois questions sans me tromper. Comme ça, ils sont BRILLANTS ✨ !"
        ] },
      { personnage: "coiffeuse", x: 4, y: 11, dir: "Down", nom: "Coiffeuse Rieuse",
        repliques: [
          "Oh, quelle allure ! Mais on peut toujours faire mieux…",
          "Passe essayer une nouvelle tenue, c'est gratuit pour les dresseurs !"
        ],
        action: "boutique" },
      { personnage: "facteur", x: 17, y: 9, dir: "Left", nom: "Facteur Timoléon",
        repliques: [
          "Ni lettre ni colis aujourd'hui… mais j'ai entendu dire que tu collectionnais les MonsPoches !",
          "Ton album est rangé dans la collection : appuie sur C pour le feuilleter."
        ] },
      { personnage: "marchand", x: 16, y: 6, dir: "Down", nom: "Marchand Olibrius",
        repliques: [
          "Je vends de tout… enfin, quand ma boutique sera construite !",
          "En attendant, va voir la coiffeuse : elle a des tenues superbes."
        ] },
      { personnage: "sportive", x: 2, y: 6, dir: "Right", nom: "Sportive Véloce",
        repliques: [
          "Un petit tour au village pour reprendre des forces ? Bonne idée !",
          "Moi, je retourne courir dans les herbes hautes. Attention aux MonsPoches !"
        ] }
    ]
  };
})();

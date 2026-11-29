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

  /* départ dégagé */
  pose(10, 8, Z.herbeBase(10, 8));

  window.ZONES = {};
  window.ZONES.prairie = {
    format: Z.FORMAT,
    id: "prairie",
    nom: "Prairie Miniature",
    w: W, h: H,
    tuiles: d,
    tauxRencontre: 0.12,
    monstres: [
      { id: "0001", poids: 18.33 }, { id: "0004", poids: 18.33 }, { id: "0007", poids: 18.33 },
      { id: "0002", poids: 7 }, { id: "0005", poids: 7 }, { id: "0008", poids: 7 },
      { id: "0025", poids: 7 }, { id: "0133", poids: 7 },
      { id: "0003", poids: 4 }, { id: "0006", poids: 4 }, { id: "0009", poids: 4 }
    ],
    liens: [],
    depart: { x: 10, y: 8 }
  };
})();

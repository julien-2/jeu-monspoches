/* test-assets.js — vérifie que les PNG générés se décodent SANS bruit.
 *
 * Contexte (bug v2.1.3) : l'encodeur PNG de gen-heros.js et gen-monstres.js
 * appliquait le filtre Sub « en place » (chaque octet était soustrait de
 * l'octet déjà filtré 4 octets avant, au lieu de l'octet ORIGINAL). Le PNG
 * restait valide pour zlib mais tout décodeur standard (navigateur, éditeur
 * d'images) lisait du bruit coloré : 310 couleurs au lieu de 15, alphas
 * intermédiaires, sprites méconnaissables à l'écran.
 *
 * Ce test décode chaque PNG comme le fait un navigateur (défiltrage Sub
 * standard de la norme PNG) et exige : alpha pur 0/255 sur les personnages,
 * palettes petites et stables, dimensions des planches conformes à game.js
 * (TS = 24, Idle 48×48, Walk 96×48, portraits 40×40).
 *
 * Node stdlib uniquement (zlib). Usage : node test-assets.js
 */
"use strict";
var assert = require("assert");
var fs = require("fs");
var path = require("path");
var zlib = require("zlib");

var ASSETS = path.join(__dirname, "assets");

/* ---------- décodage PNG RGBA 8 bits, défiltrage standard (filtre 0-4) ---------- */
function lirePNG(chemin) {
  var brut = fs.readFileSync(chemin);
  assert.ok(brut.length > 8 && brut[0] === 0x89 &&
    brut.slice(1, 8).toString("latin1") === "PNG\r\n\x1a\n",
    "signature PNG de " + chemin);
  var pos = 8, idat = [], w = 0, h = 0, ctype = 0;
  while (pos < brut.length - 8) {
    var len = brut.readUInt32BE(pos), type = brut.slice(pos + 4, pos + 8).toString("ascii");
    var data = brut.slice(pos + 8, pos + 8 + len);
    if (type === "IHDR") {
      w = data.readUInt32BE(0); h = data.readUInt32BE(4);
      assert.strictEqual(data[8], 8, "profondeur 8 bits : " + chemin);
      ctype = data[9];
    } else if (type === "IDAT") idat.push(data);
    pos += 12 + len;
    if (type === "IEND") break;
  }
  assert.strictEqual(ctype, 6, "PNG RGBA (couleur type 6) : " + chemin);
  var comp = Buffer.concat(idat);
  var flux = zlib.inflateSync(comp);
  var bpp = 4, stride = w * bpp;
  var px = Buffer.alloc(h * stride), prev = Buffer.alloc(stride), o = 0;
  for (var y = 0; y < h; y++) {
    var f = flux[o]; o += 1;
    var ligne = flux.slice(o, o + stride); o += stride;
    var d = Buffer.from(ligne);                     /* octets défiltrés de la ligne */
    for (var i = 0; i < stride; i++) {
      var a = i >= bpp ? d[i - bpp] : 0;           /* gauche (défiltré) */
      var b = prev[i];                              /* haut (défiltré) */
      var c = i >= bpp ? prev[i - bpp] : 0;        /* diagonale */
      var v = ligne[i];
      if (f === 0) d[i] = v;
      else if (f === 1) d[i] = (v + a) & 255;       /* Sub : v + octet ORIGINAL à gauche */
      else if (f === 2) d[i] = (v + b) & 255;
      else if (f === 3) d[i] = (v + ((a + b) >> 1)) & 255;
      else if (f === 4) {
        var pa = Math.abs(b - c), pb = Math.abs(a - c), pc = Math.abs(a + b - 2 * c);
        var pr = (pa <= pb && pa <= pc) ? a : (pb <= pc ? b : c);
        d[i] = (v + pr) & 255;
      } else throw new Error("filtre " + f + " inconnu dans " + chemin);
    }
    d.copy(px, y * stride); prev = d;
  }
  return { w: w, h: h, px: px };
}

/* palette + alphas d'une image décodée */
function analyse(img) {
  var couleurs = {}, alphas = {};
  for (var y = 0; y < img.h; y++) {
    for (var x = 0; x < img.w; x++) {
      var o = (y * img.w + x) * 4;
      couleurs[img.px[o] + "," + img.px[o + 1] + "," + img.px[o + 2]] = true;
      alphas[img.px[o + 3]] = true;
    }
  }
  return { couleurs: Object.keys(couleurs).length, alphas: Object.keys(alphas) };
}

/* ---------- harnais ---------- */
var ok = 0;
function verifie(label, fn) {
  fn();
  ok++;
  console.log("test-assets : " + label + " OK");
}

/* ================= 1. planches des 14 personnages : proches, pas du bruit ================= */
verifie("les 126 planches/portraits des personnages se décodent sans bruit (≤ 20 couleurs)", function () {
  var fichiers = fs.readdirSync(ASSETS).filter(function (f) {
    return /^(heros|tenue-\d|pnj-[a-z]+)-(Idle|Walk)-(Down|Up|Left|Right)\.png$/.test(f)
        || /^(heros|tenue-\d|pnj-[a-z]+)-portrait\.png$/.test(f);
  });
  assert.strictEqual(fichiers.length, 126, "14 personnages × (8 planches + 1 portrait)");
  fichiers.forEach(function (f) {
    var img = lirePNG(path.join(ASSETS, f));
    var a = analyse(img);
    assert.ok(a.couleurs <= 20,
      f + " : " + a.couleurs + " couleurs (bruit d'encodage ? le chibi v7 en produit ≤ 15)");
    a.alphas.forEach(function (al) {
      assert.ok(al === "0" || al === "255",
        f + " : alpha intermédiaire " + al + " (le filtre Sub corrompt le canal alpha)");
    });
  });
});

/* ================= 2. dimensions des planches conformes à game.js ================= */
verifie("les planches personnages ont les dimensions attendues (TS = 24)", function () {
  ["heros", "tenue-1", "pnj-maire"].forEach(function (perso) {
    ["Down", "Up", "Left", "Right"].forEach(function (dir) {
      var idle = lirePNG(path.join(ASSETS, perso + "-Idle-" + dir + ".png"));
      assert.strictEqual(idle.w, 48, perso + " Idle 2 frames de 24");
      assert.strictEqual(idle.h, 48, perso + " Idle hauteur 48");
      var walk = lirePNG(path.join(ASSETS, perso + "-Walk-" + dir + ".png"));
      assert.strictEqual(walk.w, 96, perso + " Walk 4 frames de 24");
      assert.strictEqual(walk.h, 48, perso + " Walk hauteur 48");
    });
    var portrait = lirePNG(path.join(ASSETS, perso + "-portrait.png"));
    assert.strictEqual(portrait.w, 40, "portrait 40×40");
    assert.strictEqual(portrait.h, 40, "portrait 40×40");
  });
});

/* ================= 3. le héros : la palette attendue du chibi v7 ================= */
verifie("heros-Idle-Down décodé ressemble bien à l'art généré (peau + casquette)", function () {
  var img = lirePNG(path.join(ASSETS, "heros-Idle-Down.png"));
  var a = analyse(img);
  assert.ok(a.couleurs <= 16, "15 couleurs + marge, trouvé " + a.couleurs);
  assert.ok(a.couleurs >= 8, "assez de couleurs pour un personnage (" + a.couleurs + ")");
  /* la peau #ffe6c5 (GBA: 255,230,197) doit être présente, la casquette rouge aussi */
  var peau = false, rouge = false;
  for (var y = 0; y < img.h && !(peau && rouge); y++) {
    for (var x = 0; x < img.w; x++) {
      var o = (y * img.w + x) * 4;
      if (img.px[o] === 255 && img.px[o + 1] === 230 && img.px[o + 2] === 197) peau = true;
      if (img.px[o] === 230 && img.px[o + 1] === 99 && img.px[o + 2] === 90) rouge = true;
    }
  }
  assert.ok(peau, "teinte de peau du chibi présente (sinon l'image est du bruit)");
  assert.ok(rouge, "casquette rouge #e6635a présente");
});

/* ================= 4. les 11 MonsPoches : palettes propres ================= */
verifie("les planches et portraits des MonsPoches se décodent sans bruit (≤ 20 couleurs)", function () {
  var racine = path.join(ASSETS, "monspoches");
  var especes = fs.readdirSync(racine).filter(function (d) {
    return fs.statSync(path.join(racine, d)).isDirectory();
  });
  assert.strictEqual(especes.length, 11, "11 espèces");
  especes.forEach(function (id) {
    var idle = lirePNG(path.join(racine, id, "Idle-Anim.png"));
    var a = analyse(idle);
    assert.ok(a.couleurs <= 20, id + " Idle : " + a.couleurs + " couleurs (bruit ?)");
    assert.ok(idle.h >= 20 && idle.h <= 40 && idle.w % 2 === 0,
      id + " : planche 2 frames de largeur paire");
    ["Normal", "Happy", "Joyous", "Sad", "Surprised"].forEach(function (emo) {
      var p = lirePNG(path.join(racine, id, "portraits", emo + ".png"));
      var ap = analyse(p);
      assert.ok(ap.couleurs <= 20, id + " portrait " + emo + " : " + ap.couleurs + " couleurs");
      assert.strictEqual(p.w, 40, "portrait 40 de large");
      assert.strictEqual(p.h, 40, "portrait 40 de haut");
    });
  });
});

/* ================= 5. le tileset : intact (37 couleurs, alpha pur) ================= */
verifie("meadow.png (le tileset) reste propre", function () {
  var img = lirePNG(path.join(ASSETS, "meadow.png"));
  assert.strictEqual(img.w, 576, "tileset 576 de large");
  assert.strictEqual(img.h, 576, "tileset 576 de haut");
  var a = analyse(img);
  assert.ok(a.couleurs <= 48, "palette du tileset raisonnable (" + a.couleurs + ")");
  a.alphas.forEach(function (al) {
    assert.ok(al === "0" || al === "255", "alpha pur dans le tileset, trouvé " + al);
  });
});

console.log("test-assets.js : " + ok + " vérifications OK");

/* gen-monstres.js — génère par code les 11 MonsPoches LIBRES DE DROITS du jeu :
   pour chaque espèce : Idle-Anim.png (2 frames, sprites monde) + 5 portraits 40×40
   (Normal, Surprised, Happy, Sad, Joyous) + monsters-config.js (ids, noms, raretés).
   Style pixel art chibi : contour noir, palettes 3 tons, gros yeux, tout original.
   Node stdlib uniquement. Usage : node tools/gen-monstres.js */
"use strict";
const fs = require("fs");
const path = require("path");
const zlib = require("zlib");

const RACINE = path.dirname(__dirname);
const DOSSIER = path.join(RACINE, "assets", "monspoches");

/* ---------- encodeur PNG RGBA (filtre Sub) ---------- */
const CRC = (() => {
  const t = new Int32Array(256);
  for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c; }
  return t;
})();
function crc32(buf) { let c = 0xffffffff; for (let i = 0; i < buf.length; i++) c = CRC[(c ^ buf[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }
function chunk(type, contenu) {
  const t = Buffer.concat([Buffer.from(type, "ascii"), contenu]);
  const len = Buffer.alloc(4); len.writeUInt32BE(contenu.length);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(t));
  return Buffer.concat([len, t, crc]);
}
function ecrirePNG(chemin, w, h, px) {
  const brut = Buffer.alloc((w * 4 + 1) * h);
  let o = 0;
  for (let y = 0; y < h; y++) {
    brut[o++] = 1;
    const ligne = Buffer.alloc(w * 4);
    for (let x = 0; x < w; x++) { const p = px[y][x] || [0, 0, 0, 0]; ligne[x * 4] = p[0]; ligne[x * 4 + 1] = p[1]; ligne[x * 4 + 2] = p[2]; ligne[x * 4 + 3] = p[3]; }
    /* filtre Sub sur les octets ORIGINAUX (cf. bug v2.1.3 : filtrer en place
       sur des octets déjà filtrés corrompait les sprites) */
    const orig = Buffer.from(ligne);
    for (let i = 4; i < w * 4; i++) ligne[i] = (ligne[i] - orig[i - 4]) & 255;
    ligne.copy(brut, o); o += w * 4;
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 6;
  fs.writeFileSync(chemin, Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr), chunk("IDAT", zlib.deflateSync(brut, { level: 9 })), chunk("IEND", Buffer.alloc(0)),
  ]));
}

/* ---------- canvas pixel ---------- */
function canvas(w, h) { return { w, h, px: Array.from({ length: h }, () => Array(w).fill(null)) }; }
function P(c, x, y, col) {
  const xx = Math.round(x), yy = Math.round(y);
  if (xx >= 0 && yy >= 0 && xx < c.w && yy < c.h && col) c.px[yy][xx] = col;
}
function rect(c, x0, y0, w, h, col) { for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) P(c, x, y, col); }
function ellipse(c, cx, cy, rx, ry, col) {
  for (let y = Math.ceil(cy - ry); y <= cy + ry; y++) for (let x = Math.ceil(cx - rx); x <= cx + rx; x++) {
    const dx = (x - cx) / rx, dy = (y - cy) / ry;
    if (dx * dx + dy * dy <= 1) P(c, x, y, col);
  }
}
function disque(c, cx, cy, r, col) { ellipse(c, cx, cy, r, r, col); }
function ligneEpaisse(c, x0, y0, x1, y1, col, ep) {
  const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
  for (let i = 0; i <= n; i++) {
    const x = x0 + (x1 - x0) * i / n, y = y0 + (y1 - y0) * i / n;
    for (let d = 0; d < ep; d++) P(c, x, y + d, col);
  }
}
function contourNoir(c) {
  const op = (x, y) => c.px[y] && c.px[y][x] && c.px[y][x][3] > 0;
  const bord = [];
  for (let y = 0; y < c.h; y++) for (let x = 0; x < c.w; x++) {
    if (op(x, y)) continue;
    if (op(x - 1, y) || op(x + 1, y) || op(x, y - 1) || op(x, y + 1)) bord.push([x, y]);
  }
  bord.forEach(([x, y]) => { c.px[y][x] = NOIR; });
}
function ombreSol(c, cx, y, r) { ellipse(c, cx, y, r, 2, [40, 40, 55, 95]); }

/* ---------- couleurs ---------- */
const NOIR = [24, 20, 30, 255];
const BLANC = [255, 255, 255, 255];
const CREME = [252, 244, 224, 255];
const ROUGE_BOUCHE = [178, 66, 74, 255];
const BLEU_LARME = [108, 168, 235, 255];

/* ---------- primitives de créature (sprites monde) ---------- */
function corps(c, cx, cy, rx, ry, pal, t) {
  const e = t === 1 ? 1 : 0;                       // frame 2 : squash (respire)
  const RX = rx + e, RY = ry - e, CY = cy + e;
  ellipse(c, cx, CY, RX, RY, pal.base);
  for (let y = Math.ceil(CY - RY); y <= CY + RY; y++) for (let x = Math.ceil(cx - RX); x <= cx + RX; x++) {
    const dx = (x - cx) / RX, dy = (y - CY) / RY;
    if (dx * dx + dy * dy <= 1) {
      if (dy > 0.4 && dx > 0.1) P(c, x, y, pal.ombre);
      else if (dy < -0.6 && dx < 0.25) P(c, x, y, pal.clair);
    }
  }
}
function ventre(c, cx, cy, rx, ry, col) { ellipse(c, cx, cy, rx, ry, col); }
function pattes(c, cx, yBas, ec, col, colOmbre) {
  rect(c, cx - ec - 2, yBas, 3, 3, col); rect(c, cx + ec - 1, yBas, 3, 3, col);
  rect(c, cx - ec - 2, yBas + 2, 3, 1, colOmbre); rect(c, cx + ec - 1, yBas + 2, 3, 1, colOmbre);
}
function yeuxMonde(c, cx, cy, ec) {
  for (const sx of [-1, 1]) {
    rect(c, cx + sx * ec - 1, cy - 2, 3, 4, BLANC);
    rect(c, cx + sx * ec - 1, cy - 1, 2, 3, NOIR);
    P(c, cx + sx * ec - 1, cy - 1, BLANC);
  }
}
function boucheMonde(c, cx, cy) {
  rect(c, cx - 2, cy, 5, 1, NOIR);
  P(c, cx - 2, cy + 1, NOIR); P(c, cx + 2, cy + 1, NOIR);
}
function flamme(c, x, y, h, t) {
  const osc = t === 1 ? 1 : 0;
  rect(c, x, y - 1, 3, 2, [255, 168, 44, 255]);
  for (let d = 0; d < h; d++) {
    P(c, x + 1, y - 1 - d, [255, 214, 88, 255]);
    P(c, x + osc, y - d, [255, 190, 60, 255]);
    P(c, x + 2, y - d, [255, 148, 40, 255]);
  }
  P(c, x + 1, y - h, [255, 246, 170, 255]);
}
function feuille(c, x, y, t) {
  const osc = t === 1 ? 1 : 0;
  const v = [64, 138, 66, 255], vc = [104, 182, 100, 255];
  ligneEpaisse(c, x, y, x + 2 + osc, y - 3, v, 2);
  P(c, x + 3 + osc, y - 3, vc); P(c, x + 2 + osc, y - 4, vc);
}
function fleur(c, x, y, t) {
  const osc = t === 1 ? 1 : 0;
  const pf = [240, 146, 184, 255], pc = [255, 232, 130, 255];
  rect(c, x - 1, y + 1, 2, 2, [64, 138, 66, 255]);
  disque(c, x - 3 + osc, y - 1, 2, pf); disque(c, x + 3 + osc, y - 1, 2, pf);
  disque(c, x + osc, y - 4, 2, pf); disque(c, x + osc, y + 2, 2, pf);
  disque(c, x + osc, y - 1, 1, pc);
}
function carapace(c, cx, cy, rx, ry, pal) {
  ellipse(c, cx, cy, rx, ry, pal.carapace);
  for (let y = Math.ceil(cy - ry); y <= cy + ry; y++) for (let x = Math.ceil(cx - rx); x <= cx + rx; x++) {
    const dx = (x - cx) / rx, dy = (y - cy) / ry;
    if (dx * dx + dy * dy <= 1 && dy < -0.45) P(c, x, y, pal.carapaceClaire);
  }
  ellipse(c, cx, cy + ry * 0.25, rx * 0.55, ry * 0.5, pal.carapaceSombre);
  disque(c, cx - rx * 0.3, cy - ry * 0.2, 2, pal.carapaceSombre);
  disque(c, cx + rx * 0.3, cy - ry * 0.2, 2, pal.carapaceSombre);
}
function oreilles(c, cx, cy, ec, h, col, colIn) {
  for (const sx of [-1, 1]) {
    ligneEpaisse(c, cx + sx * (ec - 1), cy, cx + sx * (ec + 2), cy - h, col, 2);
    ligneEpaisse(c, cx + sx * ec, cy - 1, cx + sx * (ec + 1), cy - h + 2, colIn, 1);
  }
}
function cornes(c, cx, cy, ec, col) {
  for (const sx of [-1, 1]) ligneEpaisse(c, cx + sx * ec, cy, cx + sx * (ec + 1), cy - 4, col, 2);
}
function ailes(c, cx, cy, w, col, colS, t) {
  const osc = t === 1 ? 1 : 0;
  for (const sx of [-1, 1]) {
    for (let d = 0; d < w; d++) for (let e = 0; e < 3; e++) {
      P(c, cx + sx * (3 + d), cy - d * 0.4 + e + osc, d % 2 ? colS : col);
    }
    P(c, cx + sx * (3 + w), cy - w * 0.4 - 1 + osc, col);
  }
}
function houppette(c, x, y, t) {
  const osc = t === 1 ? 1 : 0;
  const col = [255, 226, 96, 255];
  const pts = [[x, y + osc], [x - 1, y - 2 + osc], [x + 1, y - 3 + osc], [x - 1, y - 4 + osc], [x + 2, y - 6 + osc], [x, y - 7 + osc]];
  for (let i = 0; i < pts.length - 1; i++) ligneEpaisse(c, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], col, 2);
}
function queueTouffue(c, x, y, col, colS, t) {
  const osc = t === 1 ? 1 : 0;
  disque(c, x + osc, y, 3, col); disque(c, x + 2 + osc, y - 2, 3, col);
  disque(c, x + 1 + osc, y - 4, 2, col); disque(c, x + 2 + osc, y - 2, 2, colS);
  P(c, x + 4 + osc, y, colS); P(c, x + osc, y - 5, col);
}
function rochers(c, cx, cy, t) {
  const osc = t === 1 ? 1 : 0;
  const gris = [140, 140, 152, 255], grisS = [110, 110, 122, 255];
  disque(c, cx - 4, cy - 2 + osc, 3, gris); disque(c, cx + 4, cy - 3, 3, gris);
  disque(c, cx - 1, cy - 5 - osc, 2, gris); disque(c, cx + 4, cy - 3, 1, grisS);
}

/* ---------- portrait standard 40×40 ---------- */
function yeuxPortraits(c, emo) {
  const ouverts = emo === "Normal" || emo === "Surprised" || emo === "Sad";
  if (ouverts) {
    const gy = emo === "Surprised" ? 0 : 1;
    for (const sx of [-1, 1]) {
      ellipse(c, 20 + sx * 7, 21, 4, 5, BLANC);
      rect(c, 20 + sx * 7 - 1, 19 + gy, 3, 4, NOIR);
      rect(c, 20 + sx * 7 - 1, 19 + gy, 2, 2, BLANC);
      P(c, 20 + sx * 7 - 1, 22 + gy, [130, 190, 240, 255]);
    }
    if (emo === "Sad") for (const sx of [-1, 1]) ligneEpaisse(c, 20 + sx * 4, 14, 20 + sx * 9, 16, NOIR, 2);
    if (emo === "Surprised") for (const sx of [-1, 1]) ligneEpaisse(c, 20 + sx * 8, 13, 20 + sx * 4, 14, NOIR, 1);
  } else {
    for (const sx of [-1, 1]) {
      const cx = 20 + sx * 7;
      ligneEpaisse(c, cx - 3, 21, cx - 1, 19, NOIR, 2);
      ligneEpaisse(c, cx - 1, 19, cx + 3, 21, NOIR, 2);
    }
  }
}
function bouchePortrait(c, emo, bec) {
  if (bec) {
    const ouvert = emo === "Surprised" || emo === "Joyous";
    rect(c, 16, 28, 8, ouvert ? 5 : 3, [244, 158, 66, 255]);
    rect(c, 16, 28, 8, 1, [214, 122, 40, 255]);
    if (ouvert) rect(c, 18, 31, 4, 2, ROUGE_BOUCHE);
    return;
  }
  if (emo === "Surprised") { ellipse(c, 20, 29, 2, 3, ROUGE_BOUCHE); rect(c, 19, 27, 2, 2, [90, 30, 36, 255]); }
  else if (emo === "Joyous") { rect(c, 15, 27, 11, 5, NOIR); rect(c, 16, 30, 9, 2, ROUGE_BOUCHE); rect(c, 17, 27, 7, 1, BLANC); }
  else if (emo === "Happy") { ligneEpaisse(c, 16, 28, 20, 30, NOIR, 2); ligneEpaisse(c, 20, 30, 24, 28, NOIR, 2); }
  else if (emo === "Sad") { ligneEpaisse(c, 16, 30, 20, 28, NOIR, 2); ligneEpaisse(c, 20, 28, 24, 30, NOIR, 2); }
  else { rect(c, 17, 29, 7, 2, NOIR); }
}
function portrait(c, esp, emo) {
  /* tête + ombre + features de l'espèce + yeux/bouche standard */
  ellipse(c, 20, 38, 9, 2, [40, 40, 55, 80]);
  ellipse(c, 20, 23, 14, 13, esp.pal.base);
  for (let y = 10; y <= 36; y++) for (let x = 6; x <= 34; x++) {
    const dx = (x - 20) / 14, dy = (y - 23) / 13;
    if (dx * dx + dy * dy <= 1) {
      if (dy > 0.45 && dx > 0.1) P(c, x, y, esp.pal.ombre);
      else if (dy < -0.55 && dx < 0.2) P(c, x, y, esp.pal.clair);
    }
  }
  if (esp.extrasPortrait) esp.extrasPortrait(c, 0);
  yeuxPortraits(c, emo);
  bouchePortrait(c, emo, esp.bec);
  if (emo === "Sad") { rect(c, 12, 24, 2, 4, BLEU_LARME); rect(c, 12, 27, 2, 1, [160, 205, 250, 255]); }
  if (emo === "Joyous" || emo === "Happy") { disque(c, 12, 27, 2, [248, 168, 168, 255]); disque(c, 28, 27, 2, [248, 168, 168, 255]); }
  if (emo === "Joyous") {
    const jaune = [255, 226, 96, 255];
    for (const [x, y] of [[4, 6], [35, 8], [7, 33]]) for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) P(c, x + dx, y + dy, jaune);
  }
}

/* ---------- définition des 11 espèces ---------- */
const ESPECES = [
  {
    id: "m01", nom: "Bourgeon", rarete: "commun", fw: 28, fh: 24, bec: false,
    pal: { base: [98, 178, 106, 255], ombre: [74, 144, 86, 255], clair: [136, 208, 140, 255] },
    dessin(c, t) {
      ombreSol(c, 13, 22, 8);
      corps(c, 13, 13, 9, 8, this.pal, t);
      ventre(c, 13, 16, 4, 3, CREME);
      disque(c, 21, 8, 3, [88, 164, 94, 255]); disque(c, 21, 8, 2, [240, 146, 184, 255]); disque(c, 21, 8, 1, [255, 232, 130, 255]);
      feuille(c, 4, 8, t); feuille(c, 18, 5, t);
      yeuxMonde(c, 13, 11, 3); boucheMonde(c, 13, 15);
      pattes(c, 13, 19, 4, this.pal.ombre, [58, 112, 70, 255]);
    },
    extrasPortrait(c, t) { feuille(c, 8, 16, t); feuille(c, 28, 16, t); disque(c, 20, 7, 3, [88, 164, 94, 255]); disque(c, 20, 7, 1, [255, 232, 130, 255]); },
  },
  {
    id: "m02", nom: "Pyrillon", rarete: "commun", fw: 30, fh: 24, bec: false,
    pal: { base: [238, 142, 76, 255], ombre: [200, 110, 56, 255], clair: [250, 178, 116, 255] },
    dessin(c, t) {
      ombreSol(c, 13, 22, 8);
      corps(c, 13, 12, 8, 8, this.pal, t);
      ventre(c, 13, 15, 4, 3, CREME);
      flamme(c, 26, 14, 6, t);
      oreilles(c, 13, 7, 4, 4, this.pal.base, CREME);
      yeuxMonde(c, 13, 10, 3); boucheMonde(c, 13, 14);
      pattes(c, 13, 18, 4, this.pal.ombre, [160, 86, 44, 255]);
    },
    extrasPortrait(c, t) { oreilles(c, 20, 14, 8, 7, this.pal.base, CREME); flamme(c, 34, 10, 4, t); },
  },
  {
    id: "m03", nom: "Goutelle", rarete: "commun", fw: 28, fh: 24, bec: false,
    pal: { base: [94, 162, 218, 255], ombre: [68, 128, 180, 255], clair: [132, 192, 236, 255],
           carapace: [152, 124, 96, 255], carapaceClaire: [180, 150, 118, 255], carapaceSombre: [124, 100, 76, 255] },
    dessin(c, t) {
      ombreSol(c, 12, 22, 8);
      corps(c, 11, 12, 8, 8, this.pal, t);
      ventre(c, 8, 15, 3, 3, CREME);
      carapace(c, 18, 9, 5, 6, this.pal);
      yeuxMonde(c, 9, 10, 3); boucheMonde(c, 9, 14);
      pattes(c, 11, 18, 4, this.pal.ombre, [52, 100, 146, 255]);
    },
    extrasPortrait(c, t) { carapace(c, 32, 15, 5, 6, this.pal); },
  },
  {
    id: "m04", nom: "Florilègre", rarete: "rare", fw: 34, fh: 30, bec: false,
    pal: { base: [90, 172, 98, 255], ombre: [66, 136, 76, 255], clair: [128, 202, 134, 255] },
    dessin(c, t) {
      ombreSol(c, 15, 28, 9);
      corps(c, 15, 15, 10, 10, this.pal, t);
      ventre(c, 15, 19, 5, 4, CREME);
      fleur(c, 26, 7, t); feuille(c, 6, 11, t); feuille(c, 24, 15, t);
      oreilles(c, 15, 8, 5, 4, this.pal.base, this.pal.clair);
      yeuxMonde(c, 15, 13, 4); boucheMonde(c, 15, 18);
      pattes(c, 15, 23, 5, this.pal.ombre, [52, 106, 62, 255]);
    },
    extrasPortrait(c, t) { fleur(c, 20, 10, t); feuille(c, 6, 20, t); feuille(c, 33, 20, t); },
  },
  {
    id: "m05", nom: "Brasierac", rarete: "rare", fw: 36, fh: 30, bec: false,
    pal: { base: [218, 90, 74, 255], ombre: [180, 68, 56, 255], clair: [242, 132, 110, 255] },
    dessin(c, t) {
      ombreSol(c, 16, 28, 10);
      corps(c, 16, 15, 11, 10, this.pal, t);
      ventre(c, 16, 19, 5, 4, CREME);
      flamme(c, 31, 17, 7, t);
      cornes(c, 16, 7, 7, [255, 222, 150, 255]);
      yeuxMonde(c, 16, 13, 4); boucheMonde(c, 16, 18);
      pattes(c, 16, 23, 5, this.pal.ombre, [140, 52, 44, 255]);
    },
    extrasPortrait(c, t) { cornes(c, 20, 14, 7, [255, 222, 150, 255]); flamme(c, 35, 12, 4, t); },
  },
  {
    id: "m06", nom: "Carapluie", rarete: "rare", fw: 34, fh: 28, bec: false,
    pal: { base: [88, 172, 154, 255], ombre: [64, 138, 122, 255], clair: [126, 204, 184, 255],
           carapace: [124, 142, 162, 255], carapaceClaire: [156, 174, 192, 255], carapaceSombre: [98, 114, 132, 255] },
    dessin(c, t) {
      ombreSol(c, 14, 26, 9);
      corps(c, 13, 13, 9, 9, this.pal, t);
      ventre(c, 10, 16, 4, 4, CREME);
      carapace(c, 22, 11, 6, 8, this.pal);
      yeuxMonde(c, 11, 11, 3); boucheMonde(c, 11, 16);
      pattes(c, 13, 21, 4, this.pal.ombre, [48, 104, 92, 255]);
    },
    extrasPortrait(c, t) { carapace(c, 32, 17, 5, 6, this.pal); },
  },
  {
    id: "m07", nom: "Fulgriotte", rarete: "rare", fw: 30, fh: 26, bec: true,
    pal: { base: [250, 206, 78, 255], ombre: [216, 170, 58, 255], clair: [255, 230, 132, 255] },
    dessin(c, t) {
      ombreSol(c, 14, 24, 8);
      corps(c, 14, 14, 9, 8, this.pal, t);
      ventre(c, 14, 17, 4, 3, [255, 244, 210, 255]);
      houppette(c, 13, 6, t);
      ailes(c, 14, 13, 6, [255, 236, 170, 255], [244, 214, 110, 255], t);
      yeuxMonde(c, 14, 12, 4);
      rect(c, 12, 16, 4, 2, [244, 158, 66, 255]);
      pattes(c, 14, 20, 4, [244, 158, 66, 255], [200, 118, 44, 255]);
    },
    extrasPortrait(c, t) { houppette(c, 19, 13, t); },
  },
  {
    id: "m08", nom: "Zibouline", rarete: "rare", fw: 34, fh: 28, bec: false,
    pal: { base: [174, 120, 84, 255], ombre: [142, 94, 64, 255], clair: [204, 150, 110, 255] },
    dessin(c, t) {
      ombreSol(c, 15, 26, 9);
      corps(c, 15, 14, 10, 9, this.pal, t);
      ventre(c, 15, 17, 5, 4, [248, 234, 214, 255]);
      queueTouffue(c, 27, 16, [174, 120, 84, 255], [142, 94, 64, 255], t);
      oreilles(c, 15, 8, 5, 5, this.pal.base, [248, 234, 214, 255]);
      yeuxMonde(c, 15, 12, 4); boucheMonde(c, 15, 17);
      pattes(c, 15, 21, 5, this.pal.ombre, [108, 70, 46, 255]);
    },
    extrasPortrait(c, t) { oreilles(c, 20, 15, 8, 7, this.pal.base, [248, 234, 214, 255]); },
  },
  {
    id: "m09", nom: "Sylvaure", rarete: "legendaire", fw: 42, fh: 36, bec: false,
    pal: { base: [80, 162, 98, 255], ombre: [58, 126, 76, 255], clair: [118, 194, 130, 255] },
    dessin(c, t) {
      ombreSol(c, 19, 34, 11);
      corps(c, 19, 18, 13, 12, this.pal, t);
      ventre(c, 19, 22, 6, 5, [232, 240, 218, 255]);
      for (const [fx, fy] of [[6, 6], [32, 6], [19, 3]]) fleur(c, fx, fy, t);
      feuille(c, 12, 10, t); feuille(c, 26, 10, t);
      cornes(c, 19, 9, 8, [255, 226, 150, 255]);
      yeuxMonde(c, 19, 16, 5); boucheMonde(c, 19, 22);
      pattes(c, 19, 28, 6, this.pal.ombre, [44, 98, 58, 255]);
    },
    extrasPortrait(c, t) { cornes(c, 20, 13, 7, [255, 226, 150, 255]); fleur(c, 6, 16, t); fleur(c, 34, 16, t); },
  },
  {
    id: "m10", nom: "Pyrosaure", rarete: "legendaire", fw: 42, fh: 36, bec: false,
    pal: { base: [240, 134, 64, 255], ombre: [200, 102, 46, 255], clair: [252, 174, 110, 255] },
    dessin(c, t) {
      ombreSol(c, 19, 34, 11);
      corps(c, 19, 18, 13, 12, this.pal, t);
      ventre(c, 19, 22, 6, 5, [255, 232, 198, 255]);
      ailes(c, 19, 15, 10, [236, 106, 88, 255], [200, 78, 66, 255], t);
      flamme(c, 38, 19, 8, t);
      cornes(c, 19, 9, 8, [255, 226, 150, 255]);
      yeuxMonde(c, 19, 16, 5); boucheMonde(c, 19, 22);
      pattes(c, 19, 28, 6, this.pal.ombre, [156, 74, 32, 255]);
    },
    extrasPortrait(c, t) { cornes(c, 20, 13, 7, [255, 226, 150, 255]); flamme(c, 36, 12, 4, t); },
  },
  {
    id: "m11", nom: "Torrentaume", rarete: "legendaire", fw: 42, fh: 34, bec: false,
    pal: { base: [66, 124, 192, 255], ombre: [48, 94, 154, 255], clair: [102, 160, 222, 255],
           carapace: [98, 110, 130, 255], carapaceClaire: [128, 142, 162, 255], carapaceSombre: [76, 86, 102, 255] },
    dessin(c, t) {
      ombreSol(c, 17, 32, 11);
      corps(c, 16, 16, 11, 11, this.pal, t);
      ventre(c, 13, 20, 5, 4, [230, 240, 248, 255]);
      carapace(c, 30, 13, 8, 10, this.pal);
      rochers(c, 30, 6, t);
      yeuxMonde(c, 13, 13, 4); boucheMonde(c, 13, 19);
      pattes(c, 16, 25, 5, this.pal.ombre, [34, 72, 120, 255]);
    },
    extrasPortrait(c, t) { rochers(c, 20, 9, t); },
  },
];

/* ---------- sortie ---------- */
const EMOTIONS = ["Normal", "Surprised", "Happy", "Sad", "Joyous"];

for (const esp of ESPECES) {
  const dossier = path.join(DOSSIER, esp.id);
  fs.mkdirSync(path.join(dossier, "portraits"), { recursive: true });

  // Idle-Anim.png : 2 frames côte à côte, respiration (squash) sur la frame 2
  const planche = canvas(esp.fw * 2, esp.fh);
  for (let t = 0; t < 2; t++) {
    const f = canvas(esp.fw, esp.fh);
    esp.dessin(f, t);
    contourNoir(f);
    for (let y = 0; y < esp.fh; y++) for (let x = 0; x < esp.fw; x++) {
      planche.px[y][t * esp.fw + x] = f.px[y][x];
    }
  }
  ecrirePNG(path.join(dossier, "Idle-Anim.png"), esp.fw * 2, esp.fh, planche.px);

  // portraits 40×40 par émotion
  for (const emo of EMOTIONS) {
    const p = canvas(40, 40);
    portrait(p, esp, emo);
    contourNoir(p);
    ecrirePNG(path.join(dossier, "portraits", emo + ".png"), 40, 40, p.px);
  }
}

// monsters-config.js (même format que l'ancien pipeline)
const lignes = ["/* monsters-config.js — généré par tools/gen-monstres.js (11 espèces 100 % originales) */",
  "window.MONSTRES_CFG = ["];
for (const esp of ESPECES) {
  lignes.push(" {");
  lignes.push(`  "id": "${esp.id}",`);
  lignes.push(`  "nom": "${esp.nom}",`);
  lignes.push(`  "rarete": "${esp.rarete}",`);
  lignes.push(`  "fw": ${esp.fw},`);
  lignes.push(`  "fh": ${esp.fh},`);
  lignes.push(`  "frames": 2,`);
  lignes.push(`  "durs": [`);
  lignes.push("   24,");
  lignes.push("   24");
  lignes.push("  ]");
  lignes.push(" },");
}
lignes.push("];");
fs.writeFileSync(path.join(RACINE, "monsters-config.js"), lignes.join("\n") + "\n");

console.log(`✅ gen-monstres : ${ESPECES.length} espèces libres (Idle 2 frames + ${EMOTIONS.length} émotions), monsters-config.js régénéré`);

/* gen-heros.js — génère les spritesheets du héros (chibi v7) : 8 PNG dans assets/
   Node stdlib uniquement (PNG encodé à la main, zlib). Usage : node gen-heros.js */
"use strict";
const fs = require("fs");
const path = require("path");
const zlib = require("zlib");
const Chibi = require(path.join(__dirname, "chibi.js"));

/* ---------- encodeur PNG RGBA (filtre Sub) ---------- */
const CRC = (() => {
  const t = new Int32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c;
  }
  return t;
})();
function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC[(c ^ buf[i]) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type, contenu) {
  const t = Buffer.concat([Buffer.from(type, "ascii"), contenu]);
  const len = Buffer.alloc(4);
  len.writeUInt32BE(contenu.length);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(t));
  return Buffer.concat([len, t, crc]);
}
function ecrirePNG(chemin, w, h, px) {
  const brut = Buffer.alloc((w * 4 + 1) * h);
  let o = 0;
  for (let y = 0; y < h; y++) {
    brut[o++] = 1;                                 // filtre Sub
    const ligne = Buffer.alloc(w * 4);
    for (let x = 0; x < w; x++) {
      const [r, g, b, a] = px[y][x];
      ligne[x * 4] = r; ligne[x * 4 + 1] = g; ligne[x * 4 + 2] = b; ligne[x * 4 + 3] = a;
    }
    for (let i = 4; i < w * 4; i++) ligne[i] = (ligne[i] - ligne[i - 4]) & 255;
    ligne.copy(brut, o); o += w * 4;
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; ihdr[9] = 6;                          // RGBA 8 bits
  fs.writeFileSync(chemin, Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", zlib.deflateSync(brut, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]));
}

/* ---------- héros du jeu : casquette rouge, veste sombre, sac (façon Red) ---------- */
const PARAMS = {
  taille: 1,
  cheveux: { style: 0, couleur: 1 },               // court, brun
  haut: { type: 3, couleur: 6 },                   // pull, bleu nuit sombre
  bas: { type: 0, couleur: 1 },                     // pantalon, anthracite
  chapeau: { type: 1, couleur: 0 },                 // casquette rouge
  sac: { actif: true, couleur: 4 },                 // sac vert bouteille
  chaussure: { couleur: 1 },                        // chaussures noires
  yeux: { couleur: 0 },                             // yeux bruns
  lunettes: false,
};

/* ---------- rendu : frames empilées horizontalement ---------- */
const anims = Chibi.anims(Chibi.pal(PARAMS));
const SORTIE = path.join(__dirname, "assets");
fs.mkdirSync(SORTIE, { recursive: true });

let n = 0;
for (const nom of ["Idle", "Walk"]) {
  for (const dir of ["Down", "Up", "Left", "Right"]) {
    const cle = `${nom}-${dir}`;
    const frames = anims[cle];
    if (!frames || !frames.length) throw new Error("animation absente : " + cle);
    const fw = frames[0].w, fh = frames[0].h;
    const px = [];
    for (let y = 0; y < fh; y++) {
      const ligne = [];
      for (let f = 0; f < frames.length; f++) {
        for (let x = 0; x < fw; x++) {
          const c = frames[f].px[y][x];
          ligne.push(c ? [c[0], c[1], c[2], 255] : [0, 0, 0, 0]);
        }
      }
      px.push(ligne);
    }
    ecrirePNG(path.join(SORTIE, `heros-${cle}.png`), fw * frames.length, fh, px);
    n++;
  }
}
console.log(`✅ gen-heros : ${n} spritesheets du héros écrits dans assets/ (Idle 2 frames, Walk 4 frames, 24×48)`);

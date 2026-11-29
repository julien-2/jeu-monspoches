/* gen-heros.js — génère les spritesheets des 14 personnages du jeu (chibi v7) :
   le héros, ses 6 tenues de boutique et les 7 PNJ du Bourg des Coccinelles.
   Sortie : 8 spritesheets par perso dans assets/ (Idle 2 frames, Walk 4 frames,
   24×48, frames horizontales) + un portrait 40×40 + personnages-config.js.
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
    /* filtre Sub : la norme PNG exige la différence avec l'octet ORIGINAL
       situé 4 octets avant ; filtrer « en place » (sur des octets déjà filtrés)
       corrompait toutes les planches (bug v2.1.3, sprites = bruit coloré). */
    const orig = Buffer.from(ligne);
    for (let i = 4; i < w * 4; i++) ligne[i] = (ligne[i] - orig[i - 4]) & 255;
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
function grillePNG(g, chemin) {          // grille Chibi {w,h,px} -> PNG (alpha 0/255)
  const px = [];
  for (let y = 0; y < g.h; y++) {
    const ligne = [];
    for (let x = 0; x < g.w; x++) {
      const c = g.px[y][x];
      ligne.push(c ? [c[0], c[1], c[2], 255] : [0, 0, 0, 0]);
    }
    px.push(ligne);
  }
  ecrirePNG(chemin, g.w, g.h, px);
}

/* ---------- les 14 personnages ----------
   Repères couleurs : HAUTS 0 rouge 1 bleu 2 vert 3 orange 4 violet 5 jaune
     6 bleu nuit 7 gris 8 rose 9 turquoise 10 orange brûlé 11 blanc cassé
   BAS 0 jean 1 anthracite 2 brun 3 beige 4 vert 5 rouge sombre 6 gris 7 blanc cassé
   CHEVEUX 0 noir 1 brun 2 châtain 3 blond 4 doré 5 roux 6 violet 7 bleu 8 gris
   CHAUSSURES 0 marron 1 noir 2 rouge 3 bleu 4 blanc
   chapeaux : 0 rien 1 casquette 2 cowboy 3 melon 4 diadème 5 barrette
     6 couronne 7 bandeau 8 bandana
   hauts : 0 t-shirt 1 robe 2 chemise 3 pull 4 capuche 5 manteau 6 débardeur
   bas : 0 pantalon 1 short 2 jupe 3 salopette 4 survêtement
   cheveux : 0 court 1 épineux 2 mi-long 3 chignon 4 bouclé 5 chauve */
const PERSOS = [
  { cle: "heros", nom: "Dresseur", params: {
    taille: 1, cheveux: { style: 0, couleur: 1 }, haut: { type: 3, couleur: 6 },
    bas: { type: 0, couleur: 1 }, chapeau: { type: 1, couleur: 0 },
    sac: { actif: true, couleur: 4 }, chaussure: { couleur: 1 },
    yeux: { couleur: 0 }, lunettes: false } },
  { cle: "tenue-1", nom: "Aventure", params: {
    taille: 1, cheveux: { style: 0, couleur: 1 }, haut: { type: 5, couleur: 3 },
    bas: { type: 0, couleur: 2 }, chapeau: { type: 2, couleur: 3 },
    sac: { actif: true, couleur: 5 }, chaussure: { couleur: 0 },
    yeux: { couleur: 0 }, lunettes: false } },
  { cle: "tenue-2", nom: "Sport", params: {
    taille: 1, cheveux: { style: 1, couleur: 0 }, haut: { type: 0, couleur: 0 },
    bas: { type: 1, couleur: 1 }, chapeau: { type: 7, couleur: 11 },
    sac: { actif: false, couleur: 4 }, chaussure: { couleur: 4 },
    yeux: { couleur: 2 }, lunettes: false } },
  { cle: "tenue-3", nom: "Chic", params: {
    taille: 1, cheveux: { style: 2, couleur: 0 }, haut: { type: 2, couleur: 11 },
    bas: { type: 0, couleur: 1 }, chapeau: { type: 3, couleur: 1 },
    sac: { actif: false, couleur: 4 }, chaussure: { couleur: 1 },
    yeux: { couleur: 4 }, lunettes: true } },
  { cle: "tenue-4", nom: "Été", params: {
    taille: 1, cheveux: { style: 4, couleur: 3 }, haut: { type: 1, couleur: 5 },
    bas: { type: 2, couleur: 7 }, chapeau: { type: 8, couleur: 3 },
    sac: { actif: false, couleur: 4 }, chaussure: { couleur: 4 },
    yeux: { couleur: 3 }, lunettes: false } },
  { cle: "tenue-5", nom: "Champion", params: {
    taille: 1, cheveux: { style: 1, couleur: 5 }, haut: { type: 4, couleur: 6 },
    bas: { type: 0, couleur: 5 }, chapeau: { type: 6, couleur: 5 },
    sac: { actif: false, couleur: 4 }, chaussure: { couleur: 2 },
    yeux: { couleur: 0 }, lunettes: false } },
  { cle: "tenue-6", nom: "Explorateur", params: {
    taille: 1, cheveux: { style: 0, couleur: 2 }, haut: { type: 0, couleur: 9 },
    bas: { type: 3, couleur: 2 }, chapeau: { type: 1, couleur: 3 },
    sac: { actif: true, couleur: 0 }, chaussure: { couleur: 0 },
    yeux: { couleur: 3 }, lunettes: false } },
  { cle: "pnj-maire", nom: "Maire Bonnet", params: {
    taille: 2, cheveux: { style: 0, couleur: 8 }, haut: { type: 5, couleur: 6 },
    bas: { type: 0, couleur: 1 }, chapeau: { type: 3, couleur: 1 },
    sac: { actif: false, couleur: 4 }, chaussure: { couleur: 1 },
    yeux: { couleur: 4 }, lunettes: true } },
  { cle: "pnj-marchande", nom: "Marchande Pive", params: {
    taille: 1, cheveux: { style: 2, couleur: 4 }, haut: { type: 1, couleur: 8 },
    bas: { type: 2, couleur: 3 }, chapeau: { type: 5, couleur: 5 },
    sac: { actif: false, couleur: 4 }, chaussure: { couleur: 0 },
    yeux: { couleur: 2 }, lunettes: false } },
  { cle: "pnj-enfant", nom: "Petit Nel", params: {
    taille: 0, cheveux: { style: 1, couleur: 3 }, haut: { type: 0, couleur: 2 },
    bas: { type: 1, couleur: 7 }, chapeau: { type: 1, couleur: 1 },
    sac: { actif: false, couleur: 4 }, chaussure: { couleur: 4 },
    yeux: { couleur: 3 }, lunettes: false } },
  { cle: "pnj-coiffeuse", nom: "Coiffeuse Rieuse", params: {
    taille: 1, cheveux: { style: 4, couleur: 5 }, haut: { type: 1, couleur: 11 },
    bas: { type: 2, couleur: 5 }, chapeau: { type: 0, couleur: 4 },
    sac: { actif: false, couleur: 4 }, chaussure: { couleur: 2 },
    yeux: { couleur: 0 }, lunettes: false } },
  { cle: "pnj-facteur", nom: "Facteur Timoléon", params: {
    taille: 1, cheveux: { style: 0, couleur: 0 }, haut: { type: 5, couleur: 1 },
    bas: { type: 0, couleur: 0 }, chapeau: { type: 1, couleur: 1 },
    sac: { actif: true, couleur: 1 }, chaussure: { couleur: 0 },
    yeux: { couleur: 1 }, lunettes: false } },
  { cle: "pnj-marchand", nom: "Marchand Olibrius", params: {
    taille: 2, cheveux: { style: 5, couleur: 0 }, haut: { type: 5, couleur: 10 },
    bas: { type: 0, couleur: 2 }, chapeau: { type: 0, couleur: 4 },
    sac: { actif: false, couleur: 4 }, chaussure: { couleur: 0 },
    yeux: { couleur: 0 }, lunettes: false } },
  { cle: "pnj-sportive", nom: "Sportive Véloce", params: {
    taille: 1, cheveux: { style: 3, couleur: 1 }, haut: { type: 0, couleur: 9 },
    bas: { type: 4, couleur: 6 }, chapeau: { type: 7, couleur: 0 },
    sac: { actif: false, couleur: 4 }, chaussure: { couleur: 4 },
    yeux: { couleur: 2 }, lunettes: false } },
];

/* ---------- rendu : 8 sheets + portrait par personnage ---------- */
const SORTIE = path.join(__dirname, "assets");
fs.mkdirSync(SORTIE, { recursive: true });

let n = 0;
for (const p of PERSOS) {
  const P = Chibi.pal(p.params);
  const anims = Chibi.anims(P);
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
      ecrirePNG(path.join(SORTIE, `${p.cle}-${cle}.png`), fw * frames.length, fh, px);
      n++;
    }
  }
  grillePNG(Chibi.portrait(P), path.join(SORTIE, `${p.cle}-portrait.png`));
  n++;
}

/* ---------- personnages-config.js (consommé par le jeu et les builds) ---------- */
const cfg = "/* GENERATED by gen-heros.js — les 14 personnages du jeu (chibi v7).\n"
  + "   cle : préfixe des fichiers assets/<cle>-*.png ; nom : affiché en jeu. */\n"
  + "window.PERSONNAGES = " + JSON.stringify(PERSOS.map(p => ({ cle: p.cle, nom: p.nom })), null, 2) + ";\n";
fs.writeFileSync(path.join(__dirname, "personnages-config.js"), cfg);

console.log(`✅ gen-heros : ${PERSOS.length} personnages, ${n} fichiers écrits dans assets/ `
  + `(8 sheets 24×48 + portrait 40×40 chacun) + personnages-config.js`);

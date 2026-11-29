
/*
 * chibi.js v7 — moteur de personnages humains procéduraux, style overworld
 * Pokémon Gen 3 (FRLG/RSE, calé sur le sprite style "pok3" de TDSM par
 * Jordan Bunke) : contour noir uniforme, tête ~50 %, corps compact,
 * peau 1 ton + ombre, cheveux 3 tons (base/ombre/rim), entrejambe noir,
 * semelles noires, marche 4 frames pass/contact, palette GBA ≤ 15 couleurs.
 * Canvas 24×48, personnage ancré sur y=47, air au-dessus pour l'overlap.
 * v5 : 6 couleurs d'yeux, 5 couleurs de chaussures, hauts capuche/manteau/
 * débardeur, bas salopette/survêtement.
 * v6 : chapeau paramétrable (rien, casquette, cowboy, melon, diadème,
 * barrette, couronne, bandeau, bandana) × 12 couleurs.
 * Zéro dépendance. API : window.Chibi (navigateur) / module.exports (Node).
 */
(function (root) {
  "use strict";

  /* ---------- palettes ---------- */
  const PEAUX = ["#ffe3c9", "#f0c8a0", "#d99e70", "#a06a48", "#71472f"];
  const CHEVEUX = ["#1e1a1c", "#5c3a24", "#8a5a2c", "#c8912f", "#e8ce6e",
                   "#b03a2e", "#7a4a9e", "#3a6ea8", "#c9c3bd"];
  const HAUTS = ["#e8605c", "#5da8e8", "#6cbf6a", "#e8a13c", "#9e5cc8",
                "#e8d24a", "#4a4e6a", "#8a8f96", "#c95a7e", "#3aa8a0",
                "#e87a3a", "#f0ede4"];
  const BAS = ["#46527a", "#33363e", "#7a5c3a", "#a89a80", "#2e6a4a",
               "#8a3a3a", "#5c5f6a", "#e8e2d2"];
  const STYLES_CHEVEUX = ["court", "épineux", "mi-long", "chignon", "bouclé", "chauve"];
  const TYPES_HAUT = ["t-shirt", "robe", "chemise", "pull", "capuche", "manteau", "débardeur"];
  const TYPES_BAS = ["pantalon", "short", "jupe", "salopette", "survêtement"];
  const TYPES_CHAPEAU = ["rien", "casquette", "cowboy", "melon", "diadème",
                         "barrette", "couronne", "bandeau", "bandana"];
  const COULEURS_YEUX = ["brun", "noir", "bleu", "vert", "gris", "roux"];
  const YEUXX = ["#3c1b05", "#181010", "#2a4a8c", "#2e7a46", "#5a5a66", "#9e4a2c"];
  const CHAUSSURES = ["#422e20", "#181010", "#8c3a30", "#3a5a8c", "#e8e2d2"];
  const COULEURS_CHAUSSURES = ["marron", "noir", "rouge", "bleu", "blanc"];
  const MANCHES = [3, 3, 3, 5, 5, 6, 0];    // longueur de manche par type de haut
  const TAILLES = ["petit", "adulte", "grand"];

  const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  const clamp255 = (v) => Math.max(0, Math.min(255, Math.round(v)));
  const gba = (v) => Math.round(Math.round(v * 31 / 255) * 255 / 31);   // GBA 15 bits
  const gbaC = (c) => [gba(c[0]), gba(c[1]), gba(c[2])];
  const lum = (c, f) => gbaC([clamp255(c[0] * f), clamp255(c[1] * f), clamp255(c[2] * f)]);
  const OMBRE = (c) => lum(c, 0.72);          // 2e ton de chaque matière
  const LUMI = (c) => lum(c, 1.14);           // lumière discrète (cheveux, genoux)
  const NOIR = [0, 0, 0];                     // contour uniforme Gen 3

  /* ---------- toile et primitives ---------- */
  const grid = (w, h) => {
    const px = [];
    for (let y = 0; y < h; y++) px.push(new Array(w).fill(null));
    return { w, h, px };
  };
  const set = (g, x, y, c) => {
    if (x >= 0 && y >= 0 && x < g.w && y < g.h && c) g.px[y][x] = c;
  };
  const get = (g, x, y) => (x < 0 || y < 0 || x >= g.w || y >= g.h ? null : g.px[y][x]);
  const rect = (g, x, y, w, h, c) => {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) set(g, x + i, y + j, c);
  };
  const hline = (g, x, y, w, c) => rect(g, x, y, w, 1, c);
  const vline = (g, x, y, h, c) => rect(g, x, y, 1, h, c);
  function rrect(g, x, y, w, h, r, c) {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const dx = Math.min(i, w - 1 - i), dy = Math.min(j, h - 1 - j);
      if (dx < r && dy < r) {                       // coins circulaires
        const ex = r - 1 - dx, ey2 = r - 1 - dy;
        if (ex * ex + ey2 * ey2 > r * r) continue;
      }
      set(g, x + i, y + j, c);
    }
  }
  function ellipse(g, cx, cy, rx, ry, c) {
    for (let j = -ry; j <= ry; j++) for (let i = -rx; i <= rx; i++)
      if ((i * i) / (rx * rx) + (j * j) / (ry * ry) <= 1.05) set(g, cx + i, cy + j, c);
  }
  function scale2(g) {
    const o = grid(g.w * 2, g.h * 2);
    for (let y = 0; y < g.h; y++) for (let x = 0; x < g.w; x++)
      if (g.px[y][x]) rect(o, x * 2, y * 2, 2, 2, g.px[y][x]);
    return o;
  }
  function mirror(g) {
    const o = grid(g.w, g.h);
    for (let y = 0; y < g.h; y++) for (let x = 0; x < g.w; x++)
      o.px[y][g.w - 1 - x] = g.px[y][x];
    return o;
  }
  function shadeRect(g, x, y, w, h, f) {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const c = get(g, x + i, y + j);
      if (c) set(g, x + i, y + j, lum(c, f));
    }
  }
  // contour noir uniforme (Gen 3) autour de la silhouette
  function outline(g) {
    const o = grid(g.w, g.h);
    for (let y = 0; y < g.h; y++) for (let x = 0; x < g.w; x++) {
      const c = g.px[y][x];
      if (c) { o.px[y][x] = c; continue; }
      const n = [g.px[y - 1] && g.px[y - 1][x], g.px[y + 1] && g.px[y + 1][x],
                 g.px[y][x - 1], g.px[y][x + 1]].filter(Boolean)[0];
      if (n) o.px[y][x] = NOIR;
    }
    return o;
  }

  /* ---------- paramètres ---------- */
  const DEFAULTS = {
    peau: 0, taille: 1,
    cheveux: { style: 0, couleur: 0 },
    haut: { type: 0, couleur: 0 },
    bas: { type: 0, couleur: 0 },
    lunettes: false,
    chapeau: { type: 0, couleur: 4 },
    sac: { actif: false, couleur: 4 },
    chaussure: { couleur: 0 },
    yeux: { couleur: 0 }
  };
  function pal(p) {
    const d = JSON.parse(JSON.stringify(DEFAULTS));
    for (const k of Object.keys(p || {})) {
      if (p[k] && typeof p[k] === "object" && !Array.isArray(p[k])) Object.assign(d[k], p[k]);
      else d[k] = p[k];
    }
    return {
      d, peau: gbaC(hex(PEAUX[d.peau])), cheveux: gbaC(hex(CHEVEUX[d.cheveux.couleur])),
      haut: gbaC(hex(HAUTS[d.haut.couleur])), bas: gbaC(hex(BAS[d.bas.couleur])),
      chapeau: gbaC(hex(HAUTS[d.chapeau.couleur])),
      sac: gbaC(hex(BAS[d.sac.couleur])),
      chaussure: gbaC(hex(CHAUSSURES[d.chaussure.couleur])),
      yeux: gbaC(hex(YEUXX[d.yeux.couleur]))
    };
  }

  /* ---------- proportions (canvas 24×48, personnage y16..47) ----------
     Calé pok3 (réf. jbunke/tdsm) : tête compacte quasi carrée ~12×12,
     front visible ~2 px, yeux 2×2 au tiers bas, épaules = largeur tête,
     corps trapu, semelle noire sur y=47. */
  function mesures(t) {
    const m = { tete: 18, teteH: 12, cou: 30, torse: 31, torseH: 8, jambes: 39, jambeH: 6, pied: 47 };
    if (t === 0) { m.tete = 20; m.teteH = 11; m.cou = 31; m.torse = 32; m.torseH = 7; }
    if (t === 2) { m.tete = 16; m.teteH = 13; m.cou = 29; m.torse = 30; m.torseH = 8; m.jambes = 38; m.jambeH = 7; }
    return m;
  }

  /* ---------- visage et chevelure (vue face) ---------- */
  function coiffeBas(g, P, dy) {
    const m = P.m, c = P.cheveux, st = P.d.cheveux.style;
    if (st === 5) { hline(g, 7, m.tete + dy + 1, 10, LUMI(P.peau)); return; }  // chauve
    // casque compact pok3 : débordant du crâne, frange basse, front ~1 px
    const y0 = m.tete + dy;
    rrect(g, 4, y0 - 2, 16, 9, 6, c);
    hline(g, 6, y0 - 2, 12, OMBRE(c));            // rim supérieur
    shadeRect(g, 4, y0 + 3, 16, 3, 0.72);         // masse inférieure assombrie
    rect(g, 5, y0 + 5, 14, 2, c);                // frange
    for (let x = 6; x <= 17; x += 3) set(g, x, y0 + 7, c);          // dents
    for (let x = 7; x <= 17; x += 3) set(g, x, y0 + 7, OMBRE(P.peau)); // ombre front
    if (st === 1) for (let x = 5; x <= 18; x += 2) set(g, x, y0 - 3, OMBRE(c));  // épineux
    if (st === 2) { rect(g, 4, y0 + 6, 3, 6, c); rect(g, 17, y0 + 6, 3, 6, c); } // mèches
    if (st === 3) { ellipse(g, 11, y0 - 3, 3, 2, c); ellipse(g, 11, y0 - 4, 2, 1, LUMI(c)); }
    if (st === 4) for (let x = 5; x <= 18; x += 3) set(g, x, y0 - 3, c);          // bouclé
  }
  function chapeauBas(g, P, dy, dos) {
    const t = P.d.chapeau.type;
    if (t === 0) return;
    const m = P.m, c = P.chapeau, y0 = m.tete + dy;
    if (t === 1) {                                   // casquette
      rrect(g, 4, y0 - 2, 16, 7, 5, c);
      hline(g, 6, y0 - 2, 12, LUMI(c));
      shadeRect(g, 4, y0 + 3, 16, 2, 0.72);
      if (dos) { hline(g, 6, y0 + 3, 12, OMBRE(c)); return; }   // bandeau arrière
      rect(g, 4, y0 + 5, 16, 2, c);                // visière (bande frontale)
      hline(g, 5, y0 + 6, 14, OMBRE(c));
      return;
    }
    if (t === 2) {                                   // chapeau cowboy
      rect(g, 7, y0 - 5, 10, 3, c);                // couronne
      vline(g, 11, y0 - 5, 3, OMBRE(c));           // pli central
      rect(g, 3, y0 - 2, 18, 2, c);                // large bord
      hline(g, 4, y0 - 1, 16, OMBRE(c));
      return;
    }
    if (t === 3) {                                   // chapeau melon
      rrect(g, 6, y0 - 5, 12, 4, 3, c);
      rect(g, 5, y0 - 1, 14, 2, c);                // petite bordure
      hline(g, 6, y0, 12, OMBRE(c));
      return;
    }
    if (t === 4) {                                   // diadème (invisible de dos)
      if (dos) return;
      set(g, 11, y0 + 3, c); set(g, 10, y0 + 4, c); set(g, 12, y0 + 4, c);
      rect(g, 8, y0 + 5, 8, 1, c);                 // base posée sur la frange
      return;
    }
    if (t === 5) {                                   // barrette
      const bx = dos ? 17 : 6;
      set(g, bx, y0 + 2, c); set(g, bx + 1, y0 + 2, c);
      set(g, bx, y0 + 3, LUMI(c));
      return;
    }
    if (t === 6) {                                   // couronne
      rect(g, 7, y0 - 4, 10, 2, c);                // base
      for (const px of [8, 11, 14]) set(g, px, y0 - 5, c);  // pointes
      set(g, 11, y0 - 6, c);
      return;
    }
    if (t === 7) {                                   // bandeau
      const bx = dos ? 4 : 5, bw = dos ? 16 : 14;
      rect(g, bx, y0 + 2, bw, 2, c);
      hline(g, bx + 1, y0 + 3, bw - 2, OMBRE(c));
      return;
    }
    if (t === 8) {                                   // bandana
      const bx = dos ? 4 : 5, bw = dos ? 16 : 14;
      rect(g, bx, y0 + 2, bw, 2, c);
      hline(g, bx + 1, y0 + 3, bw - 2, OMBRE(c));
      if (dos) { set(g, 11, y0 + 4, c); set(g, 10, y0 + 5, c); set(g, 12, y0 + 5, c); }  // nœud nuque
      return;
    }
  }
  function teteBas(g, P, dy) {
    const m = P.m, pe = P.peau, y0 = m.tete + dy;
    rrect(g, 6, y0, 12, m.teteH, 6, pe);          // crâne compact 12×12
    shadeRect(g, 8, y0 + m.teteH - 2, 8, 1, 0.84); // ombre du menton
    coiffeBas(g, P, dy);
    chapeauBas(g, P, dy, false);
    const ey = y0 + 8;                            // yeux au tiers bas, par-dessus frange
    rect(g, 7, ey, 2, 2, P.yeux); rect(g, 14, ey, 2, 2, P.yeux);
    if (P.d.lunettes) {
      rect(g, 6, ey - 1, 4, 4, NOIR); rect(g, 13, ey - 1, 4, 4, NOIR);
      rect(g, 10, ey, 3, 1, NOIR);
    }
  }

  /* ---------- corps (vue face) ---------- */
  function torseBas(g, P, dy) {
    const m = P.m, c = P.haut, t = P.d.haut.type, cb = P.d.bas.type;
    rect(g, 10, m.cou + dy, 4, m.torse - m.cou, P.peau);          // cou
    set(g, 10, m.cou + dy, OMBRE(P.peau)); set(g, 13, m.cou + dy, OMBRE(P.peau));
    rrect(g, 6, m.torse + dy - 1, 12, m.torseH + 2, 3, c);        // buste arrondi, colle au menton
    shadeRect(g, 6, m.torse + dy + m.torseH, 12, 2, 0.72);        // ombre du bas
    if (t === 2) { vline(g, 11, m.torse + dy + 1, m.torseH, OMBRE(c)); hline(g, 10, m.torse + dy, 4, OMBRE(c)); } // chemise
    if (t === 3) rect(g, 9, m.torse + dy, 6, 2, OMBRE(c));        // pull col roulé
    if (t === 1 && cb === 2) rect(g, 5, m.jambes + dy - 1, 14, 4, c);  // jupe-robe
    if (t === 4) {                                  // capuche : ailes + cordon
      rect(g, 5, m.torse + dy - 2, 2, 5, c); rect(g, 17, m.torse + dy - 2, 2, 5, c);
      rect(g, 8, m.torse + dy, 8, 2, OMBRE(c));
      set(g, 10, m.torse + dy + 1, LUMI(c)); set(g, 13, m.torse + dy + 1, LUMI(c));
    }
    if (t === 5) {                                  // manteau : long, boutonné
      rect(g, 6, m.torse + dy + m.torseH + 1, 12, 3, c);
      vline(g, 11, m.torse + dy + 1, m.torseH + 2, OMBRE(c));
    }
    if (t === 6) {                                  // débardeur : épaules nues, bretelles
      rect(g, 6, m.torse + dy - 1, 5, 3, P.peau);
      rect(g, 13, m.torse + dy - 1, 5, 3, P.peau);
      rect(g, 11, m.torse + dy - 1, 2, 2, P.peau); // décolleté
      set(g, 9, m.torse + dy - 1, c); set(g, 14, m.torse + dy - 1, c);
      set(g, 9, m.torse + dy, c); set(g, 14, m.torse + dy, c);
    }
    if (cb === 3) {                                 // salopette : plastron + bretelles
      rect(g, 9, m.torse + dy + 2, 6, m.torseH, P.bas);
      vline(g, 9, m.torse + dy, 2, P.bas); vline(g, 14, m.torse + dy, 2, P.bas);
    }
  }
  function brasBas(g, P, dy, swing) {
    const m = P.m, c = P.haut, t = P.d.haut.type;
    const manche = MANCHES[t];
    for (const [ax, sw] of [[4, swing], [17, -swing]]) {
      const y0 = m.torse + dy + 1 + sw;
      rect(g, ax, y0, 3, 7, P.peau);
      if (manche > 0) {
        rect(g, ax, y0, 3, manche, c);
        shadeRect(g, ax, y0 + manche - 1, 3, 1, 0.72);
      }
      set(g, ax + 1, y0 + 6, OMBRE(P.peau));       // main ombrée
    }
  }
  function jambesBas(g, P, dy, leve) {
    const m = P.m, c = P.bas, b = P.d.bas.type;
    const robe = P.d.haut.type === 1 && b === 2;
    const y0 = m.jambes + dy;
    const colJ = robe ? P.peau : c;
    const drawLeg = (x, lift, stripe) => {
      rect(g, x, y0, 3, m.jambeH - lift, colJ);
      if (b === 1 && !robe) rect(g, x, y0 + 3 - lift, 3, m.jambeH - 3, P.peau);  // short
      if (b === 4 && stripe) vline(g, stripe, y0, m.jambeH - lift, LUMI(colJ)); // survêtement
      rect(g, x, y0 + m.jambeH - lift, 3, 3, P.chaussure);
      hline(g, x, y0 + m.jambeH - lift + 2, 3, NOIR);            // semelle noire (y47)
    };
    drawLeg(8, leve === "L" ? 1 : 0, 8);
    drawLeg(13, leve === "R" ? 1 : 0, 15);
    rect(g, 11, y0, 2, 3, NOIR);                   // entrejambe noir (Gen 3)
    if (b === 2 && !robe) rect(g, 7, y0 - 1, 10, 3, c);   // jupe
  }

  function frameBas(P, o) {
    o = o || {};
    const g = grid(24, 48);
    const dy = o.bob || 0;
    jambesBas(g, P, dy, o.leve || 0);   // jambes d'abord : robe/jupe recouvre
    torseBas(g, P, dy);
    teteBas(g, P, dy);
    brasBas(g, P, dy, o.swing || 0);
    return outline(g);
  }

  /* ---------- vue de dos ---------- */
  function dosBody(g, P, dy, leve, swing) {
    const m = P.m, ch = P.cheveux, st = P.d.cheveux.style;
    // jambes + corps identiques
    jambesBas(g, P, dy, leve);
    torseBas(g, P, dy);
    if (P.d.haut.type === 4) rect(g, 7, m.torse + dy, 10, 4, P.haut);   // capuche : pan arrière
    // tête : chevelure en casque complet jusqu'à la nuque
    const y0 = m.tete + dy;
    rrect(g, 6, y0, 12, m.teteH, 6, P.peau);
    if (st !== 5) {
      rrect(g, 4, y0 - 2, 16, m.teteH + 2, 6, ch);
      hline(g, 6, y0 - 2, 12, OMBRE(ch));
      shadeRect(g, 4, y0 + m.teteH - 4, 16, 3, 0.72);
      if (st === 2) { rect(g, 4, y0 + 7, 3, 6, ch); rect(g, 17, y0 + 7, 3, 6, ch); }
      if (st === 3) { ellipse(g, 11, y0 - 3, 3, 2, ch); ellipse(g, 11, y0 - 4, 2, 1, LUMI(ch)); }
    } else hline(g, 7, y0 + 1, 10, LUMI(P.peau));
    chapeauBas(g, P, dy, true);
    if (P.d.sac.actif) {                // sac à dos vu de dos
      const sc = P.sac;
      rrect(g, 8, m.torse + dy + 1, 8, 6, 2, sc);
      hline(g, 9, m.torse + dy + 1, 6, LUMI(sc));
      shadeRect(g, 8, m.torse + dy + 5, 8, 2, 0.72);
    }
    brasBas(g, P, dy, swing || 0);
    return outline(g);
  }
  const frameDos = (P, o) => {
    o = o || {};
    const g = grid(24, 48);
    return dosBody(g, P, o.bob || 0, o.leve || 0, o.swing || 0);
  };

  /* ---------- vue de profil (gauche) ---------- */
  function profilBody(g, P, dy, leve, swing) {
    const m = P.m, pe = P.peau, ch = P.cheveux, st = P.d.cheveux.style;
    const y0 = m.tete + dy;
    // jambes : foulée
    const c = P.haut, t = P.d.haut.type, b = P.d.bas.type;
    const robe = t === 1 && b === 2;
    const colJ = (b === 2) ? P.peau : P.bas;
    const yL = m.jambes + dy;
    const drawLeg = (x, lift, stripe) => {
      rect(g, x, yL, 3, m.jambeH - lift, colJ);
      if (b === 1) rect(g, x, yL + 3 - lift, 3, m.jambeH - 3, P.peau);
      if (b === 4 && stripe) vline(g, stripe, yL, m.jambeH - lift, LUMI(colJ));
      rect(g, x, yL + m.jambeH - lift, 3, 3, P.chaussure);
      hline(g, x, yL + m.jambeH - lift + 2, 3, NOIR);
    };
    const s = (leve === "L") ? 1 : (leve === "R") ? -1 : 0;
    drawLeg(8 - s * 2, leve ? 1 : 0, 8 - s * 2);
    drawLeg(12 + s * 2, leve ? 2 : 0, 12 + s * 2);
    // corps étroit de profil
    rect(g, 10, m.cou + dy, 4, m.torse - m.cou, P.peau);
    rect(g, 8, m.torse + dy, 8, m.torseH + 2, c);
    shadeRect(g, 8, m.torse + dy + m.torseH, 8, 2, 0.72);
    vline(g, 8, m.torse + dy, m.torseH, LUMI(c));
    if (t === 4) rect(g, 15, m.torse + dy - 2, 3, 5, c);      // capuche derrière le cou
    if (t === 5) {                                           // manteau : pan long + revers
      rect(g, 8, m.torse + dy + m.torseH, 8, 3, c);
      vline(g, 9, m.torse + dy + 1, m.torseH + 2, OMBRE(c));
    }
    if (b === 3) rect(g, 10, m.torse + dy + 2, 4, 5, P.bas);  // salopette : plastron
    if (robe) rect(g, 7, m.jambes + dy - 1, 10, 4, c);
    if (P.d.sac.actif) { rect(g, 15, m.torse + dy + 2, 2, 5, P.sac); set(g, 15, m.torse + dy + 2, OMBRE(P.sac)); }
    // tête de profil
    rrect(g, 5, y0, 14, m.teteH, 6, pe);
    set(g, 4, y0 + 8, pe);                     // nez
    if (st !== 5) {
      rrect(g, 5, y0 - 2, 14, 9, 5, ch);       // casque
      hline(g, 7, y0 - 2, 10, OMBRE(ch));
      shadeRect(g, 5, y0 + 4, 14, 2, 0.72);
      rect(g, 5, y0 + 5, 6, 2, ch);            // frange devant
      for (let x = 5; x <= 10; x += 3) set(g, x, y0 + 8, OMBRE(pe));
      if (st === 1) for (let x = 7; x <= 17; x += 2) set(g, x, y0 - 3, OMBRE(ch));
      if (st === 2) rect(g, 15, y0 + 6, 4, 7, ch);
      if (st === 3) { ellipse(g, 15, y0 - 3, 3, 2, ch); ellipse(g, 15, y0 - 4, 2, 1, LUMI(ch)); }
      if (st === 4) for (let x = 6; x <= 16; x += 3) set(g, x, y0 - 3, ch);
    } else hline(g, 7, y0 + 2, 10, LUMI(pe));
    const ht = P.d.chapeau.type;
    if (ht !== 0) {
      const cc = P.chapeau;
      if (ht === 1) {                                    // casquette
        rrect(g, 6, y0 - 2, 14, 7, 5, cc);
        hline(g, 8, y0 - 2, 10, LUMI(cc));
        rect(g, 2, y0 + 4, 6, 2, cc);                    // visière devant
        hline(g, 3, y0 + 5, 4, OMBRE(cc));
      } else if (ht === 2) {                             // cowboy
        rect(g, 7, y0 - 5, 10, 3, cc);
        vline(g, 11, y0 - 5, 3, OMBRE(cc));
        rect(g, 2, y0 - 2, 17, 2, cc);                   // bord devant + derrière
        hline(g, 3, y0 - 1, 15, OMBRE(cc));
      } else if (ht === 3) {                             // melon
        rrect(g, 6, y0 - 5, 12, 4, 3, cc);
        rect(g, 4, y0 - 1, 15, 2, cc);
        hline(g, 5, y0, 13, OMBRE(cc));
      } else if (ht === 4) {                             // diadème
        rect(g, 5, y0 + 5, 5, 1, cc);                    // posé sur la frange
      } else if (ht === 5) {                             // barrette
        set(g, 5, y0 + 2, cc); set(g, 6, y0 + 2, cc); set(g, 5, y0 + 3, LUMI(cc));
      } else if (ht === 6) {                             // couronne
        rect(g, 6, y0 - 4, 10, 2, cc);
        for (const px of [8, 12]) set(g, px, y0 - 5, cc);
        set(g, 10, y0 - 6, cc);
      } else if (ht === 7) {                             // bandeau
        rect(g, 5, y0 + 2, 14, 2, cc);
        hline(g, 6, y0 + 3, 12, OMBRE(cc));
      } else {                                           // bandana
        rect(g, 5, y0 + 2, 14, 2, cc);
        hline(g, 6, y0 + 3, 12, OMBRE(cc));
        rect(g, 17, y0 + 4, 2, 2, cc);                   // nœud derrière
        set(g, 16, y0 + 6, cc); set(g, 19, y0 + 6, cc);   // pans
      }
    }
    const ey = y0 + 8;                          // œil par-dessus frange/visière
    rect(g, 7, ey, 2, 2, P.yeux);
    if (P.d.lunettes) rect(g, 6, ey - 1, 4, 3, NOIR);
    // bras unique visible, balance
    const manche = MANCHES[t];
    const ay = m.torse + dy + 1 + (swing || 0);
    rect(g, 9, ay, 3, 7, P.peau);
    if (manche > 0) {
      rect(g, 9, ay, 3, manche, c);
      shadeRect(g, 9, ay + manche - 1, 3, 1, 0.72);
    }
    set(g, 10, ay + 6, OMBRE(P.peau));
    return outline(g);
  }
  const frameProfil = (P, o) => {
    o = o || {};
    const g = grid(24, 48);
    return profilBody(g, P, o.bob || 0, o.leve || 0, o.swing || 0);
  };

  /* ---------- portrait 40×40 (livre / dialogues) ---------- */
  function portrait(P) {
    const g = grid(20, 19);                    // tête puis ×2 → 40×38
    const pe = P.peau;
    rrect(g, 2, 2, 16, 15, 7, pe);             // visage compact
    shadeRect(g, 4, 15, 12, 2, 0.84);
    rect(g, 6, 11, 3, 3, P.yeux); rect(g, 12, 11, 3, 3, P.yeux);
    set(g, 6, 11, lum(P.yeux, 2.4)); set(g, 12, 11, lum(P.yeux, 2.4));   // reflet
    rect(g, 9, 14, 2, 1, [150, 96, 88]);       // bouche discrète
    if (P.d.cheveux.style !== 5) {
      const c = P.cheveux;
      rrect(g, 1, 1, 18, 8, 6, c);
      hline(g, 3, 1, 14, OMBRE(c));
      shadeRect(g, 1, 6, 18, 2, 0.72);
      rect(g, 1, 7, 18, 2, c);
      for (let x = 2; x <= 17; x += 3) set(g, x, 9, c);
      for (let x = 2; x <= 17; x += 3) set(g, x, 10, lum(pe, 0.84));
      if (P.d.cheveux.style === 2) { rect(g, 1, 9, 3, 7, c); rect(g, 16, 9, 3, 7, c); }
      if (P.d.cheveux.style === 3) ellipse(g, 10, 1, 4, 2, c);
      if (P.d.cheveux.style === 4) for (let x = 2; x <= 17; x += 4) set(g, x, 0, c);
    } else hline(g, 4, 3, 12, LUMI(pe));
    const ht = P.d.chapeau.type;
    if (ht !== 0) {
      const c = P.chapeau;
      if (ht === 1) {                                    // casquette
        rrect(g, 1, 1, 18, 6, 4, c);
        hline(g, 3, 1, 14, LUMI(c));
        rect(g, 1, 7, 18, 2, c);
        hline(g, 2, 8, 16, OMBRE(c));
      } else if (ht === 2) {                             // cowboy
        rect(g, 4, 1, 12, 4, c);
        vline(g, 9, 1, 4, OMBRE(c));
        rect(g, 1, 5, 18, 2, c);
        hline(g, 2, 6, 16, OMBRE(c));
      } else if (ht === 3) {                             // melon
        rrect(g, 3, 1, 14, 5, 3, c);
        rect(g, 2, 6, 16, 1, c);
      } else if (ht === 4) {                             // diadème
        set(g, 9, 8, c); set(g, 10, 7, c); set(g, 11, 8, c);
        rect(g, 8, 9, 4, 1, c);
      } else if (ht === 5) {                             // barrette
        set(g, 3, 8, c); set(g, 3, 9, c); set(g, 2, 8, LUMI(c));
      } else if (ht === 6) {                             // couronne
        rect(g, 4, 2, 12, 2, c);
        for (const px of [5, 9, 13]) set(g, px, 1, c);
      } else if (ht === 7) {                             // bandeau
        rect(g, 2, 5, 16, 2, c);
        hline(g, 3, 6, 14, OMBRE(c));
      } else {                                           // bandana
        rect(g, 2, 5, 16, 2, c);
        hline(g, 3, 6, 14, OMBRE(c));
        set(g, 17, 7, c); set(g, 17, 8, c); set(g, 18, 9, c);
      }
    }
    if (P.d.lunettes) {
      rect(g, 5, 10, 5, 4, NOIR); rect(g, 11, 10, 5, 4, NOIR);
      rect(g, 10, 11, 3, 1, NOIR);
    }
    const big = scale2(g);                     // 40×38
    const o = grid(40, 40);
    for (let y = 0; y < big.h; y++) for (let x = 0; x < big.w; x++)
      if (big.px[y][x]) o.px[y][x + 1] = big.px[y][x];
    const t = P.d.haut.type;
    const c = (t === 6) ? P.peau : P.haut;    // débardeur : épaules nues
    rect(o, 16, 32, 8, 6, P.peau);            // cou
    if (t === 4) { rect(o, 1, 31, 5, 4, P.haut); rect(o, 34, 31, 5, 4, P.haut); }  // capuche
    if (t === 5) rect(o, 4, 32, 32, 3, P.haut);                                    // manteau : col
    if (P.d.bas.type === 3) { rect(o, 12, 33, 3, 7, P.bas); rect(o, 25, 33, 3, 7, P.bas); }  // salopette
    rect(o, 3, 36, 34, 4, c);                 // épaules larges
    hline(o, 5, 36, 30, LUMI(c));
    return outline(o);
  }

  /* ---------- ombre au sol ---------- */
  function shadow() {
    const g = grid(24, 48);
    ellipse(g, 11, 45, 8, 2, [30, 26, 36, 110]);
    return g;
  }

  /* ---------- animations : marche 4 frames pass/contact ---------- */
  function anims(P) {
    P = typeof P.d === "undefined" ? pal(P) : P;
    P = { ...P, m: mesures(P.d.taille) };
    const dirDroite = mirror;
    const res = {};
    res["Idle-Down"] = [frameBas(P, {}), frameBas(P, { bob: -1 })];
    res["Idle-Up"] = [frameDos(P, {}), frameDos(P, { bob: -1 })];
    res["Idle-Left"] = [frameProfil(P, {}), frameProfil(P, { bob: -1 })];
    res["Idle-Right"] = [dirDroite(frameProfil(P, {})), dirDroite(frameProfil(P, { bob: -1 }))];
    const PHASES = [
      { bob: 0, leve: 0, swing: 0 },
      { bob: -1, leve: "L", swing: 1 },
      { bob: 0, leve: 0, swing: 0 },
      { bob: -1, leve: "R", swing: -1 }
    ];
    for (const dir of ["Down", "Up", "Left", "Right"]) {
      res["Walk-" + dir] = PHASES.map((ph) => {
        if (dir === "Down") return frameBas(P, ph);
        if (dir === "Up") return frameDos(P, ph);
        const f = frameProfil(P, ph);
        return dir === "Right" ? dirDroite(f) : f;
      });
    }
    return res;
  }

  /* ---------- export ---------- */
  const api = {
    W: 24, H: 48,
    PEAUX, CHEVEUX, HAUTS, BAS, CHAUSSURES, YEUXX,
    COULEURS_YEUX, COULEURS_CHAUSSURES,
    STYLES_CHEVEUX, TYPES_HAUT, TYPES_BAS, TYPES_CHAPEAU, TAILLES, MANCHES,
    DEFAULTS, pal, mesures, anims, portrait, shadow,
    _primitives: { grid, set, get, rect, rrect, ellipse, mirror, scale2, outline, shadeRect }
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.Chibi = api;
})(typeof window !== "undefined" ? window : this);

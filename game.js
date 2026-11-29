/* game.js — MonsPoches itération 2 : scènes Phaser 4 (Monde multi-zones + Combat QCM),
   HUD, collection, paramètres, sons WebAudio de synthèse.
   Nouveautés itération 2 : Bourg des Coccinelles avec PNJ et dialogues (Entrée pour parler),
   compagnon MonsPoche qui suit le héros, boutique de tenues chez la coiffeuse. */
(function () {
  "use strict";
  var L = window.GameLogic, ZC = window.ZonesCore, U = window.ASSET_URLS;
  var TS = 24;                                   // taille d'une tuile (px)
  var SAVE = L.chargeSave();

  /* tenues du héros : index 0 = tenue de dresseur (heros), 1-6 = tenues de la boutique */
  var TENUES = (window.PERSONNAGES || []).filter(function (p) {
    return p.cle === "heros" || /^tenue-\d$/.test(p.cle);
  }).map(function (p) {
    var n = p.cle === "heros" ? 0 : parseInt(p.cle.slice(6), 10);
    return { n: n, cle: p.cle, nom: p.nom };
  }).sort(function (a, b) { return a.n - b.n; });
  function cleTenue(n) { var t = TENUES[n]; return t ? t.cle : "heros"; }

  function $(id) { return document.getElementById(id); }

  /* ================= toast ================= */
  function toast(msg) {
    var t = $("toast");
    t.textContent = msg;
    t.classList.add("visible");
    clearTimeout(toast._h);
    toast._h = setTimeout(function () { t.classList.remove("visible"); }, 2600);
  }

  /* ================= sons (WebAudio de synthèse, aucun fichier) ================= */
  var AC = window.AudioContext || window.webkitAudioContext;
  var audioCtx = null;
  function note(freq, debut, duree, type, volume) {
    var o = audioCtx.createOscillator(), g = audioCtx.createGain();
    o.type = type || "square";
    o.frequency.value = freq;
    g.gain.setValueAtTime(volume, audioCtx.currentTime + debut);
    g.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + debut + duree);
    o.connect(g); g.connect(audioCtx.destination);
    o.start(audioCtx.currentTime + debut);
    o.stop(audioCtx.currentTime + debut + duree + 0.02);
  }
  function son(nom) {
    if (!SAVE.options.son || !AC) return;         // son coupé ou pas d'audio (Node) : silencieux
    try {
      if (!audioCtx) audioCtx = new AC();
      var v = (SAVE.options.volume || 60) / 100 * 0.15;
      if (nom === "rencontre") { note(660, 0, 0.09, "square", v); note(880, 0.09, 0.12, "square", v); }
      else if (nom === "bonne") { note(523, 0, 0.1, "triangle", v); note(784, 0.1, 0.14, "triangle", v); }
      else if (nom === "mauvaise") { note(196, 0, 0.22, "sawtooth", v * 0.8); }
      else if (nom === "capture") { note(523, 0, 0.1, "triangle", v); note(659, 0.1, 0.1, "triangle", v); note(784, 0.2, 0.18, "triangle", v); }
      else if (nom === "brillant") { for (var i = 0; i < 5; i++) note(523 * Math.pow(1.2, i), i * 0.09, 0.12, "triangle", v); }
      else if (nom === "clic") { note(880, 0, 0.05, "square", v * 0.5); }
    } catch (e) { /* l'audio peut être bloqué par le navigateur : on ignore */ }
  }

  /* ================= HUD / collection / stats ================= */
  function especesVues() {
    var v = {};
    SAVE.captures.forEach(function (c) { v[c.id] = 1; });
    return Object.keys(v).length;
  }
  function majHUD() {
    var n = SAVE.captures.length;
    $("hud-captures").textContent = "🎒 " + n + (n > 1 ? " MonsPoches" : " MonsPoche");
    $("hud-especes").textContent = "📖 " + especesVues() + "/11 espèces";
  }
  function majStats() {
    var brillants = SAVE.captures.filter(function (c) { return c.brillant; }).length;
    $("par-stats").textContent = "🎒 " + SAVE.captures.length + " captures · " + especesVues() +
      "/11 espèces · ✨ " + brillants + " brillants · ❓ " + SAVE.vus.length + " questions vues";
  }
  function majCollection() {
    var html = "";
    window.MONSTRES_CFG.forEach(function (m) {
      var prises = SAVE.captures.filter(function (c) { return c.id === m.id; });
      var etoiles = L.RARETES[m.rarete].etoiles;
      if (prises.length) {
        var brillant = prises.some(function (c) { return c.brillant; });
        html += '<div class="col-carte"><img src="' + U["mp-" + m.id + "-Normal"] + '" alt="">' +
          '<div class="col-nom">' + m.nom + (brillant ? " ✨" : "") + '</div>' +
          '<div class="col-etoiles">' + etoiles + "</div></div>";
      } else {
        html += '<div class="col-carte vide"><img src="' + U["mp-" + m.id + "-Normal"] + '" alt="">' +
          '<div class="col-nom">???</div><div class="col-etoiles">' + etoiles + "</div></div>";
      }
    });
    $("collection-liste").innerHTML = html;
  }

  /* ================= thèmes QCM (menu de paramétrage) ================= */
  function majThemes() {
    var doms = SAVE.options.domaines;
    var boutons = document.querySelectorAll(".par-theme");
    for (var i = 0; i < boutons.length; i++) {
      var cle = boutons[i].getAttribute("data-cle");
      boutons[i].classList[(cle && (!doms || doms.indexOf(cle) >= 0)) ? "add" : "remove"]("actif");
    }
  }
  function construitThemes() {
    var cont = $("par-themes");
    cont.innerHTML = "";
    [["Mathématiques"], ["Français"]].forEach(function (m) {
      var et = document.createElement("span");
      et.className = "par-theme matiere";
      et.textContent = m[0];
      cont.appendChild(et);
    });
    L.DOMAINES.forEach(function (dom) {
      var b = document.createElement("button");
      b.className = "par-theme";
      b.textContent = dom.label;
      b.setAttribute("data-cle", dom.cle);
      b.onclick = function () { basculeTheme(dom.cle); son("clic"); };
      cont.appendChild(b);
    });
    majThemes();
  }
  function basculeTheme(cle) {
    var doms = SAVE.options.domaines;
    if (!doms) doms = L.DOMAINES.map(function (d) { return d.cle; });   // tout actif par défaut
    if (doms.indexOf(cle) >= 0) doms = doms.filter(function (c) { return c !== cle; });
    else doms = doms.concat([cle]);
    if (doms.length === L.DOMAINES.length) doms = null;                 // tout coché = tous
    SAVE.options.domaines = doms;
    L.ecritSave(SAVE);
    majThemes();
  }

  /* ================= menu de paramétrage ================= */
  function majVolumeLabel() {
    $("par-volume-val").textContent = $("par-volume").value + "%";
  }
  function brancheParametres(sc) {
    /* zoom */
    var pz = $("par-zoom");
    pz.value = String(SAVE.options.zoom);
    pz.onchange = function () {
      SAVE.options.zoom = parseFloat(pz.value);
      sc.cameras.main.setZoom(SAVE.options.zoom);
      L.ecritSave(SAVE);
      toast("Zoom ×" + SAVE.options.zoom);
    };
    /* son */
    var ps = $("par-son");
    ps.checked = !!SAVE.options.son;
    ps.onchange = function () { SAVE.options.son = ps.checked; L.ecritSave(SAVE); };
    var pv = $("par-volume");
    pv.value = String(SAVE.options.volume || 60);
    majVolumeLabel();
    pv.oninput = majVolumeLabel;
    pv.onchange = function () { SAVE.options.volume = parseInt(pv.value, 10) || 0; L.ecritSave(SAVE); };
    /* sauvegarde : export / import / effacement en 2 clics */
    $("par-export").onclick = function () {
      $("par-json").value = L.exportSave(SAVE);
      $("par-json").select();
      toast("Sauvegarde affichée ci-dessous : copie-la pour la garder");
    };
    $("par-import").onclick = function () {
      try {
        SAVE = L.importSave($("par-json").value);
        L.ecritSave(SAVE);
        pz.value = String(SAVE.options.zoom);
        ps.checked = !!SAVE.options.son;
        var nouvelleTenue = Math.max(0, Math.min(TENUES.length - 1, SAVE.options.tenue || 0));
        if (sc.tenue !== nouvelleTenue) {
          sc.tenue = nouvelleTenue;
          sc.joueur.setTexture(cleTenue(nouvelleTenue) + "-Idle-" + sc.dir);
          sc.joueur.play("T" + nouvelleTenue + "-arret-" + sc.dir);
        }
        sc.spawnCompagnon();
        majThemes(); majHUD(); majStats();
        toast("Sauvegarde importée !");
      } catch (e) {
        toast("Sauvegarde invalide : vérifie le JSON collé");
      }
    };
    var pe = $("par-effacer");
    pe._confirme = false;
    pe.onclick = function () {
      if (pe._confirme) {
        L.effaceSave();
        SAVE = L.chargeSave();
        L.ecritSave(SAVE);                      // repart proprement à zéro
        pe._confirme = false;
        pe.textContent = "Effacer la sauvegarde…";
        construitThemes(); majHUD(); majStats();
        toast("Sauvegarde effacée : nouvelle partie !");
      } else {
        pe._confirme = true;
        pe.textContent = "⚠ Confirmer l'effacement ?";
        clearTimeout(pe._h);
        pe._h = setTimeout(function () {         // désarmement automatique
          pe._confirme = false;
          pe.textContent = "Effacer la sauvegarde…";
        }, 4000);
      }
    };
    /* zones : importer une zone JSON, retour à la prairie */
    $("par-zone-importer").onclick = function () {
      try {
        var z = ZC.validerZone(JSON.parse($("par-zone-json").value));
        window.ZONES[z.id] = z;
        sc.chargerZone(z.id);
        toast("Zone « " + z.nom + " » chargée !");
      } catch (e) {
        toast("Zone invalide : " + e.message);
      }
    };
    $("par-zone-prairie").onclick = function () { sc.chargerZone("prairie"); };
  }

  function ouvreParametres() {
    var p = $("parametres");
    p.hidden = !p.hidden;
    if (!p.hidden) { majStats(); son("clic"); }
  }
  function ouvreCollection() {
    var c = $("collection");
    c.hidden = !c.hidden;
    if (!c.hidden) { majCollection(); son("clic"); }
  }
  function echap() {
    if (!$("boutique").hidden) $("boutique").hidden = true;          // ferme la boutique…
    else if (!$("dialogue").hidden) { $("dialogue").hidden = true; if (SCENE_MOUVEMENT) SCENE_MOUVEMENT.dialoguePnj = null; }
    else if (!$("parametres").hidden) $("parametres").hidden = true; // …le panneau ouvert…
    else if (!$("collection").hidden) $("collection").hidden = true;
    else ouvreParametres();                                          // …ou ouvre les paramètres
  }

  /* ================= PNJ : dialogues (itération 2) ================= */
  var SCENE_MOUVEMENT = null;      // la scène Monde active (pour Échap et le clavier)

  function tenterParler(sc) {
    if (!sc) return;
    if (!$("dialogue").hidden || !$("boutique").hidden || !$("collection").hidden || !$("parametres").hidden) return;
    var d = sc.dir;
    var dx = (d === "Left" ? -1 : d === "Right" ? 1 : 0);
    var dy = (d === "Up" ? -1 : d === "Down" ? 1 : 0);
    var p = L.pnjAt(sc.zone, sc.px + dx, sc.py + dy);
    if (p) ouvreDialogue(sc, p);
  }

  function ouvreDialogue(sc, p) {
    /* le PNJ se tourne vers le héros */
    var vers = { Up: "Down", Down: "Up", Left: "Right", Right: "Left" }[sc.dir] || "Down";
    (sc.spritesPnj || []).forEach(function (s) {
      if (s._pnj === p) s.play("pnj-" + p.personnage + "-arret-" + vers);
    });
    sc.dialoguePnj = { pnj: p, i: 0 };
    $("dialogue-nom").textContent = p.nom;
    $("dialogue-portrait").src = U["pnj-" + p.personnage + "-portrait"];
    afficheReplique(sc);
    $("dialogue").hidden = false;
    son("clic");
  }

  function afficheReplique(sc) {
    var dd = sc.dialoguePnj;
    $("dialogue-texte").textContent = dd.pnj.repliques[dd.i];
    var derniere = (dd.i >= dd.pnj.repliques.length - 1);
    $("dialogue-continuer").textContent = derniere
      ? (dd.pnj.action === "boutique" ? "Voir les tenues 👗 ▶" : "Au revoir ▶")
      : "Continuer ▶";
  }

  function avanceDialogue(sc) {
    var dd = sc.dialoguePnj;
    if (!dd) { $("dialogue").hidden = true; return; }
    dd.i++;
    if (dd.i < dd.pnj.repliques.length) { afficheReplique(sc); return; }
    $("dialogue").hidden = true;
    var p = dd.pnj;
    sc.dialoguePnj = null;
    if (p.action === "boutique") ouvreBoutique(sc);
  }

  /* ================= boutique de tenues (itération 2) ================= */
  function ouvreBoutique(sc) {
    construitBoutique(sc);
    $("boutique").hidden = false;
    son("clic");
  }

  function construitBoutique(sc) {
    var liste = $("boutique-liste");
    liste.innerHTML = "";
    TENUES.forEach(function (t) {
      var b = document.createElement("button");
      b.className = "bout-carte" + ((SAVE.options.tenue || 0) === t.n ? " portee" : "");
      b.innerHTML = '<img src="' + U[t.cle + "-portrait"] + '" alt="">' +
        '<span class="bout-nom">' + t.nom + "</span>" +
        '<span class="bout-etat">' + ((SAVE.options.tenue || 0) === t.n ? "✓ portée" : "essayer") + "</span>";
      b.onclick = function () {
        if ((SAVE.options.tenue || 0) === t.n) return;
        SAVE.options.tenue = t.n;
        L.ecritSave(SAVE);
        sc.tenue = t.n;
        sc.joueur.setTexture(cleTenue(t.n) + "-Idle-" + sc.dir);
        sc.joueur.play("T" + t.n + "-arret-" + sc.dir);
        construitBoutique(sc);                     // rafraîchit les états des cartes
        son("capture");
        toast("Tenue « " + t.nom + " » enfilée ! 👕");
      };
      liste.appendChild(b);
    });
  }

  /* ================= scène Monde ================= */
  var Monde = new Phaser.Class({
    Extends: Phaser.Scene,
    initialize: function Monde() { Phaser.Scene.call(this, { key: "Monde" }); },

    preload: function () {
      var sc = this;
      /* le tileset doit être chargé en spritesheet : une texture « image » n'a que la frame
         __BASE, et add.image(..., numéro) replierait sur le tileset ENTIER (bug itération 2) */
      this.load.spritesheet("meadow", U["meadow"], { frameWidth: TS, frameHeight: TS });
      window.PERSONNAGES.forEach(function (p) {
        ["Idle", "Walk"].forEach(function (a) {
          ["Down", "Up", "Left", "Right"].forEach(function (d) {
            sc.load.spritesheet(p.cle + "-" + a + "-" + d, U[p.cle + "-" + a + "-" + d],
              { frameWidth: TS, frameHeight: 48 });
          });
        });
        sc.load.image(p.cle + "-portrait", U[p.cle + "-portrait"]);
      });
      window.MONSTRES_CFG.forEach(function (m) {
        sc.load.spritesheet("mp-" + m.id + "-idle", U["mp-" + m.id + "-idle"], { frameWidth: m.fw, frameHeight: m.fh });
        ["Normal", "Surprised", "Happy", "Sad", "Joyous"].forEach(function (emo) {
          sc.load.image("mp-" + m.id + "-" + emo, U["mp-" + m.id + "-" + emo]);
        });
      });
    },

    create: function () {
      var sc = this;
      SAVE = L.chargeSave();
      this.tenue = Math.max(0, Math.min(TENUES.length - 1, SAVE.options.tenue || 0));
      SCENE_MOUVEMENT = this;
      this.dialoguePnj = null;

      /* zone de départ : la position sauvegardée si elle existe encore, sinon la prairie */
      this.zoneId = (SAVE.position && window.ZONES[SAVE.position.zone]) ? SAVE.position.zone : "prairie";
      this.zone = window.ZONES[this.zoneId];
      var spawn = (SAVE.position && SAVE.position.zone === this.zoneId) ? SAVE.position : this.zone.depart;
      this.px = spawn.x; this.py = spawn.y;
      this.grace = 0;                 // pas de grâce au lancement
      this.bouge = false;
      this.dir = "Down";

      /* animations de toutes les tenues (une seule fois) */
      if (!this.anims.exists("T0-arret-Down")) {
        TENUES.forEach(function (t) {
          ["Down", "Up", "Left", "Right"].forEach(function (d) {
            sc.anims.create({
              key: "T" + t.n + "-arret-" + d, repeat: -1,
              frames: [0, 1].map(function (f) { return { key: t.cle + "-Idle-" + d, frame: f, duration: 420 }; })
            });
            sc.anims.create({
              key: "T" + t.n + "-marche-" + d, repeat: -1,
              frames: [0, 1, 2, 3].map(function (f) { return { key: t.cle + "-Walk-" + d, frame: f, duration: 140 }; })
            });
          });
        });
      }

      /* animations d'arrêt des PNJ du village : les frames ne sont fiables au rendu
         que posées par le système d'animations (comme le héros), pas au constructeur */
      window.PERSONNAGES.forEach(function (p) {
        if (p.cle.indexOf("pnj-") !== 0) return;
        ["Down", "Up", "Left", "Right"].forEach(function (d) {
          var k = p.cle + "-arret-" + d;
          if (!sc.anims.exists(k)) {
            sc.anims.create({
              key: k, repeat: -1,
              frames: [0, 1].map(function (f) { return { key: p.cle + "-Idle-" + d, frame: f, duration: 420 }; })
            });
          }
        });
      });

      /* carte + PNJ + héros + compagnon */
      this.carte = [];
      this.construitCarte();
      this.construitPnj();
      this.joueur = this.add.sprite(this.px * TS + TS / 2, this.py * TS + TS, cleTenue(this.tenue) + "-Idle-Down").setOrigin(0.5, 1);
      this.joueur.setDepth(10);
      this.joueur.play("T" + this.tenue + "-arret-Down");
      this.spawnCompagnon();

      /* caméra */
      var cam = this.cameras.main;
      cam.setZoom(SAVE.options.zoom);
      cam.startFollow(this.joueur, true);
      cam.setBackgroundColor("#78c04a");

      /* clavier */
      this.cursors = this.input.keyboard.createCursorKeys();
      this.keys = this.input.keyboard.addKeys("W,A,S,D,Z,Q");
      this.input.keyboard.on("keydown-C", ouvreCollection);
      this.input.keyboard.on("keydown-P", ouvreParametres);
      this.input.keyboard.on("keydown-ESC", echap);
      this.input.keyboard.on("keydown-SPACE", function () { tenterParler(sc); });
      this.input.keyboard.on("keydown-ENTER", function () { tenterParler(sc); });
      $("dialogue-continuer").onclick = function () { avanceDialogue(sc); };

      /* retour de combat : un pas de grâce (et le compagnon apparaît dès la 1re capture) */
      this.events.on("wake", function () { sc.grace = L.GRACE_PAS; majHUD(); sc.spawnCompagnon(); });

      /* interface */
      brancheParametres(this);
      construitThemes();
      majHUD();
      if (cam.flash) cam.flash(150, 255, 255, 255);
    },

    /* reconstruit les tuiles de la zone courante */
    construitCarte: function () {
      var sc = this;
      (this.carte || []).forEach(function (img) { img.destroy(); });
      this.carte = [];
      for (var y = 0; y < this.zone.h; y++) {
        for (var x = 0; x < this.zone.w; x++) {
          var img = sc.add.image(x * TS, y * TS, "meadow", sc.zone.tuiles[y][x]).setOrigin(0, 0);
          sc.carte.push(img);
        }
      }
      this.cameras.main.setBounds(0, 0, this.zone.w * TS, this.zone.h * TS);
    },

    /* affiche les PNJ de la zone courante (village, itération 2) */
    construitPnj: function () {
      var sc = this;
      (this.spritesPnj || []).forEach(function (s) { s.destroy(); });
      this.spritesPnj = [];
      (this.zone.pnj || []).forEach(function (p) {
        var dir = p.dir || "Down";
        var s = sc.add.sprite(p.x * TS + TS / 2, p.y * TS + TS,
          "pnj-" + p.personnage + "-Idle-" + dir).setOrigin(0.5, 1);
        s.setDepth(9);
        s._pnj = p;
        s.play("pnj-" + p.personnage + "-arret-" + dir);
        sc.spritesPnj.push(s);
      });
    },

    /* le compagnon (premier MonsPoche capturé) suit le héros */
    spawnCompagnon: function () {
      var sc = this;
      if (this.compagnon) { this.compagnon.destroy(); this.compagnon = null; }
      this.compagnonPos = null;
      var c = SAVE.compagnon;
      if (!c) return;
      var cfg = null;
      window.MONSTRES_CFG.forEach(function (m) { if (m.id === c.id) cfg = m; });
      if (!cfg) return;
      if (!this.anims.exists("cmp-" + cfg.id)) {
        this.anims.create({
          key: "cmp-" + cfg.id, repeat: -1,
          frames: cfg.durs.map(function (dur, i) {
            return { key: "mp-" + cfg.id + "-idle", frame: i, duration: dur * 1000 / 60 };
          })
        });
      }
      /* une tuile libre à côté du héros (on privilégie celle du dessous) */
      var candidats = [[this.px, this.py + 1], [this.px, this.py - 1],
                       [this.px - 1, this.py], [this.px + 1, this.py]];
      var cx = null, cy = null;
      for (var i = 0; i < candidats.length; i++) {
        var x = candidats[i][0], y = candidats[i][1];
        if (L.marchable(x, y, this.zone) && !L.pnjAt(this.zone, x, y)) { cx = x; cy = y; break; }
      }
      if (cx === null) return;                       // pas de place : il réapparaîtra au prochain pas
      this.compagnonPos = { x: cx, y: cy };
      this.compagnon = this.add.sprite(cx * TS + TS / 2, cy * TS + TS, "mp-" + cfg.id + "-idle").setOrigin(0.5, 1);
      this.compagnon.setDepth(9);
      this.compagnon.setScale(1);                   /* entier : le pixel art reste net (0.8 le brouillait) */
      this.compagnon.play("cmp-" + cfg.id);
    },

    /* le compagnon prend la place que le héros quitte */
    suitCompagnon: function (x, y) {
      if (!SAVE.compagnon || L.pnjAt(this.zone, x, y)) {
        if (this.compagnon) { this.compagnonPos = null; this.compagnon.destroy(); this.compagnon = null; }
        return;
      }
      if (!this.compagnon) { this.spawnCompagnon(); return; }
      if (this.compagnonPos && this.compagnonPos.x === x && this.compagnonPos.y === y) return;
      var sc = this;
      this.compagnonPos = { x: x, y: y };
      var bloquer = !L.marchable(x, y, this.zone);
      this.tweens.add({
        targets: this.compagnon,
        x: x * TS + TS / 2, y: bloquer ? this.compagnon.y : y * TS + TS,
        duration: 140,
        onComplete: function () { if (bloquer) sc.spawnCompagnon(); }
      });
    },

    /* charge une zone (import, lien, retour prairie) */
    chargerZone: function (id, x, y) {
      var z = window.ZONES[id];
      if (!z) { toast("Zone inconnue : " + id); return; }
      this.zoneId = id;
      this.zone = z;
      this.px = (x === undefined) ? z.depart.x : x;
      this.py = (y === undefined) ? z.depart.y : y;
      this.grace = L.GRACE_PAS;
      this.construitCarte();
      this.construitPnj();
      this.joueur.setPosition(this.px * TS + TS / 2, this.py * TS + TS);
      this.joueur.setTexture(cleTenue(this.tenue) + "-Idle-Down");
      this.joueur.play("T" + this.tenue + "-arret-Down");
      this.spawnCompagnon();
      SAVE.position = { zone: id, x: this.px, y: this.py };
      L.ecritSave(SAVE);
      toast("📍 " + z.nom);
    },

    update: function () {
      /* les panneaux bloquent la marche (et le panneau QCM appartient au Combat) */
      if (!$("collection").hidden || !$("parametres").hidden || !$("qcm").hidden ||
          !$("dialogue").hidden || !$("boutique").hidden) return;
      var d = null;
      if (this.cursors.up.isDown) d = "Up";
      else if (this.cursors.down.isDown) d = "Down";
      else if (this.cursors.left.isDown) d = "Left";
      else if (this.cursors.right.isDown) d = "Right";
      else if (this.keys.Z.isDown || this.keys.W.isDown) d = "Up";
      else if (this.keys.S.isDown) d = "Down";
      else if (this.keys.Q.isDown || this.keys.A.isDown) d = "Left";
      else if (this.keys.D.isDown) d = "Right";
      if (d) this.tryMove(d);
      else if (this.joueur.anims.currentAnim &&
               this.joueur.anims.currentAnim.key !== "T" + this.tenue + "-arret-" + this.dir) {
        this.joueur.play("T" + this.tenue + "-arret-" + this.dir);
      }
    },

    tryMove: function (d) {
      if (this.bouge) return;
      var sc = this;
      this.dir = d;
      var nx = this.px + (d === "Left" ? -1 : d === "Right" ? 1 : 0);
      var ny = this.py + (d === "Up" ? -1 : d === "Down" ? 1 : 0);
      this.joueur.play("T" + this.tenue + "-arret-" + d);
      var pnj = L.pnjAt(this.zone, nx, ny);
      if (pnj) { ouvreDialogue(this, pnj); return; }  // on se cogne au PNJ : il parle !
      if (!L.marchable(nx, ny, this.zone)) {          // buisson, eau, maison : on ne bouge pas
        return;
      }
      this.bouge = true;
      this.joueur.play("T" + this.tenue + "-marche-" + d);
      this.tweens.add({
        targets: this.joueur,
        x: nx * TS + TS / 2, y: ny * TS + TS,
        duration: 140,
        onComplete: function () {
          sc.suitCompagnon(sc.px, sc.py);             // le compagnon prend l'ancienne tuile
          sc.px = nx; sc.py = ny;
          sc.bouge = false;
          sc.joueur.play("T" + sc.tenue + "-arret-" + d);
          sc.arrivee();
        }
      });
    },

    /* arrivée sur une tuile : d'abord les liens, puis la grâce, puis les rencontres */
    arrivee: function () {
      SAVE.position = { zone: this.zoneId, x: this.px, y: this.py };
      L.ecritSave(SAVE);
      var l = L.lienAt(this.zone, this.px, this.py);
      if (l) { this.emprunteLien(l); return; }
      if (this.grace > 0) { this.grace--; return; }   // un pas de grâce après un combat
      var taux = (this.zone.tauxRencontre === undefined) ? L.TAUX_RENCONTRE_DEFAUT : this.zone.tauxRencontre;
      if (L.herbeHaute(this.px, this.py, this.zone) && Math.random() < taux) this.rencontre();
    },

    emprunteLien: function (l) {
      var sc = this;
      if (!window.ZONES[l.zone]) { toast("Zone inconnue : " + l.zone + " (crée-la puis relie-la)"); return; }
      var cam = this.cameras.main;
      if (cam.fadeOut) cam.fadeOut(300, 0, 0, 0);
      this.time.delayedCall(300, function () {
        sc.chargerZone(l.zone, l.xArrivee, l.yArrivee);
        if (cam.fadeIn) cam.fadeIn(300);
      });
    },

    rencontre: function () {
      var sc = this;
      var m = L.tirageMonstre(Math.random, this.zone);
      if (!m) return;
      this.grace = L.GRACE_PAS;
      son("rencontre");
      var serie = L.echantillonner(window.QCM_BANK, m.niveau, SAVE.vus, Math.random, SAVE.options.domaines);
      var cam = this.cameras.main;
      if (cam.flash) cam.flash(140, 255, 255, 180);
      var excla = this.add.text(this.px * TS + TS / 2, this.py * TS - 6, "!",
        { fontSize: "26px", fontStyle: "bold", color: "#ffd24a", stroke: "#22335c", strokeThickness: 4 })
        .setOrigin(0.5, 1).setDepth(50);
      this.tweens.add({
        targets: excla, scale: { from: 0.4, to: 1.3 }, alpha: { from: 1, to: 0 },
        duration: 340,
        onComplete: function () { excla.destroy(); }
      });
      this.time.delayedCall(340, function () {
        sc.scene.sleep("Monde");
        sc.scene.launch("Combat", { monstre: m, serie: serie });
      });
    }
  });

  /* ================= scène Combat (rencontre + QCM) ================= */
  var Combat = new Phaser.Class({
    Extends: Phaser.Scene,
    initialize: function Combat() { Phaser.Scene.call(this, { key: "Combat" }); },

    init: function (data) {
      this.monstre = data.monstre;
      this.serie = data.serie;
      this.score = 0;
      this.iQuestion = -1;
    },

    create: function () {
      var sc = this;
      var m = this.monstre;
      var cfg = null;
      window.MONSTRES_CFG.forEach(function (c) { if (c.id === m.id) cfg = c; });

      /* panneau QCM */
      $("qcm").hidden = false;
      $("qcm-feedback").hidden = true;

      /* décor : monstre animé + portrait */
      if (!this.anims.exists("mp-" + m.id)) {
        this.anims.create({
          key: "mp-" + m.id, repeat: -1,
          frames: cfg.durs.map(function (dur, i) {
            return { key: "mp-" + m.id + "-idle", frame: i, duration: dur * 1000 / 60 };
          })
        });
      }
      this.add.rectangle(360, 150, 700, 220, 0xffffff, 0.0);   // zone de scène, discrète
      this.spriteMP = this.add.sprite(230, 240, "mp-" + m.id + "-idle").setOrigin(0.5, 1).setScale(3);
      this.spriteMP.play("mp-" + m.id);
      this.portrait = this.add.image(580, 150, "mp-" + m.id + "-Surprised").setScale(2);
      this.portraitEmotion = "Surprised";

      this.clavierOn();
      this.afficheIntro();
    },

    affichePortrait: function (emo) {
      if (this.portraitEmotion === emo) return;
      this.portraitEmotion = emo;
      this.portrait.setTexture("mp-" + this.monstre.id + "-" + emo);
    },

    boutonContinuer: function (texte, fn) {
      var b = $("qcm-continuer");
      b.textContent = texte;
      b.hidden = false;
      b.onclick = function () { b.hidden = true; b.onclick = null; fn(); };
    },

    afficheIntro: function () {
      var sc = this;
      $("qcm-titre").textContent = "⚡ Rencontre : " + this.monstre.nom + " !";
      $("qcm-question").textContent = "Un " + this.monstre.nom + " sauvage surgit des herbes ! " +
        "Réponds juste à au moins 2 questions sur 3 pour le capturer.";
      $("qcm-choix").innerHTML = "";
      $("qcm-feedback").hidden = true;
      this.boutonContinuer("Répondre aux questions ▶", function () { sc.questionSuivante(); });
    },

    questionSuivante: function () {
      this.clavierOn();
      this.iQuestion++;
      if (this.iQuestion >= this.serie.length) { this.fin(); return; }
      var sc = this;
      var q = this.serie[this.iQuestion];
      var dom = null;
      L.DOMAINES.forEach(function (d) { if (d.cle === q.domaine) dom = d; });
      $("qcm-titre").textContent = "Question " + (this.iQuestion + 1) + "/" + this.serie.length +
        (dom ? " · " + dom.label : "");
      $("qcm-question").textContent = q.question;
      var zone = $("qcm-choix");
      zone.innerHTML = "";
      q.choix.forEach(function (txt, i) {
        var b = document.createElement("button");
        b.className = "choix";
        b.textContent = txt;
        b.onclick = function () { sc.reponse(i, b); };
        zone.appendChild(b);
      });
      $("qcm-feedback").hidden = true;
      $("qcm-continuer").hidden = true;
      this.affichePortrait("Normal");
    },

    reponse: function (i, bouton) {
      var sc = this;
      if (!$("qcm-continuer").hidden) return;        // déjà répondu : on ignore les clics en trop
      var q = this.serie[this.iQuestion];
      var bonne = (q.choix[i] === q.reponse);
      var f = $("qcm-feedback");
      f.hidden = false;
      if (bonne) {
        this.score++;
        f.innerHTML = "✅ Bravo ! " + q.explication;
        bouton.classList.add("bonne");
        this.affichePortrait("Happy");
        son("bonne");
      } else {
        f.innerHTML = "❌ Pas tout à fait : " + q.explication;
        bouton.classList.add("mauvaise");
        this.affichePortrait("Sad");
        son("mauvaise");
      }
      this.boutonContinuer("Continuer ▶", function () { sc.questionSuivante(); });
    },

    fin: function () {
      var sc = this;
      var res = L.resultatCapture(this.score);
      L.noteVus(SAVE, this.serie.map(function (q) { return q.id; }));
      $("qcm-titre").textContent = "Score : " + this.score + "/" + this.serie.length;
      $("qcm-choix").innerHTML = "";
      $("qcm-feedback").hidden = true;
      if (res.capture) {
        L.noteCapture(SAVE, this.monstre, res.brillant);
        son(res.brillant ? "brillant" : "capture");
        this.affichePortrait("Joyous");
        $("qcm-question").textContent = "🎉 " + this.monstre.nom + " est capturé !" +
          (res.brillant ? " ✨ BRILLANT ✨" : " Bravo !");
        toast(this.monstre.nom + " rejoint ta collection 🎉");
      } else {
        this.affichePortrait("Sad");
        $("qcm-question").textContent = "💨 Le " + this.monstre.nom +
          " s'est enfui… Retente ta chance, tu y étais presque !";
        toast("Le " + this.monstre.nom + " s'est enfui…");
      }
      L.ecritSave(SAVE);
      majHUD();
      this.boutonContinuer("Retour à l'exploration ▶", function () { sc.retour(); });
    },

    retour: function () {
      this.clavierOff();
      L.ecritSave(SAVE);
      $("qcm").hidden = true;
      var monde = this.scene.get("Monde");
      if (monde) monde.grace = L.GRACE_PAS;           // un pas de grâce en revenant
      this.scene.stop("Combat");
      this.scene.wake("Monde");
    },

    clavierOn: function () {
      var sc = this;
      if (this._clavier) return;                     // un seul écouteur par combat (pas de doublons)
      var TOUCHE_N = { "1": 0, "2": 1, "3": 2, "4": 3,
                       "Digit1": 0, "Digit2": 1, "Digit3": 2, "Digit4": 3,
                       "Numpad1": 0, "Numpad2": 1, "Numpad3": 2, "Numpad4": 3 };
      this._clavier = function (e) {
        var entrer = (e.key === "Enter" || e.key === " " || e.code === "Enter" || e.code === "Space");
        if (entrer && !$("qcm-continuer").hidden) {  // valider : intro, feedback ou résultat
          $("qcm-continuer").click();
          return;
        }
        if (!$("qcm-feedback").hidden) return;        // feedback affiché : les chiffres ne répondent plus
        var n = TOUCHE_N[e.code] !== undefined ? TOUCHE_N[e.code] : TOUCHE_N[e.key];
        if (n !== undefined && $("qcm-choix").children[n]) {
          sc.reponse(n, $("qcm-choix").children[n]);
        }
      };
      document.addEventListener("keydown", this._clavier);
    },

    clavierOff: function () {
      if (this._clavier) {
        document.removeEventListener("keydown", this._clavier);
        this._clavier = null;
      }
    }
  });

  new Phaser.Game({
    type: Phaser.AUTO,
    parent: "jeu",
    width: 720,
    height: 480,
    pixelArt: true,
    backgroundColor: "#78c04a",
    scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
    scene: [Monde, Combat]
  });
})();

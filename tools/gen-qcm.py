#!/usr/bin/env python3
"""gen-qcm.py — génère la banque de questions QCM CE1 (BO 2024) du jeu MonsPoches.

Sortie : qcm-bank.js (window.QCM_BANK = [...]) — déterministe (seed 20261129).
Chaque item : {id, matiere, domaine, niveau (1-3), periodeMin (1-5),
               question, choix [4], reponse, explication}.
Objectifs par domaine (calés sur la banque v1) : nombres-et-calculs 718,
resolution-de-problemes 178, grandeurs-et-mesures 17, geometrie 15,
etude-de-la-langue 37, lexique 21, lecture 14."""
import json
import random
import sys

SEED = 20261129
rng = random.Random(SEED)

PRENOMS = ["Léa", "Tom", "Maëlys", "Noé", "Chloé", "Hugo", "Jade", "Enzo", "Lilou", "Malik",
           "Sarah", "Théo", "Manon", "Rayan", "Zoé", "Nathan", "Inès", "Gabriel", "Louna", "Adam"]
OBJETS = [("billes", "billes"), ("bonbons", "bonbons"), ("cartes", "cartes"), ("coquillages", "coquillages"),
          ("gâteaux", "gâteaux"), ("crayons", "crayons"), ("fleurs", "fleurs"), ("livres", "livres")]
ANIMAUX = ["chat", "chien", "lapin", "poisson", "cheval", "oiseau", "hamster", "tortue"]

VERBES = [("chanter", ["chante", "chantes", "chante", "chantons", "chantez", "chantent"]),
          ("aimer", ["aime", "aimes", "aime", "aimons", "aimez", "aiment"]),
          ("jouer", ["joue", "joues", "joue", "jouons", "jouez", "jouent"]),
          ("parler", ["parle", "parles", "parle", "parlons", "parlez", "parlent"]),
          ("dessiner", ["dessine", "dessines", "dessine", "dessinons", "dessinez", "dessinent"]),
          ("regarder", ["regarde", "regardes", "regarde", "regardons", "regardez", "regardent"]),
          ("écouter", ["écoute", "écoutes", "écoute", "écoutons", "écoutez", "écoutent"]),
          ("travailler", ["travaille", "travailles", "travaille", "travaillons", "travaillez", "travaillent"])]
SALUES = [("je ", 0), ("tu ", 1), ("il ", 2), ("nous ", 3), ("vous ", 4), ("ils ", 5)]
PLURIELS = [("cheval", "chevaux"), ("journal", "journaux"), ("bijou", "bijoux"), ("animal", "animaux"),
            ("jeu", "jeux"), ("oiseau", "oiseaux"), ("voiture", "voitures"), ("pomme", "pommes"),
            ("fleur", "fleurs"), ("bateau", "bateaux"), ("cadeau", "cadeaux"), ("bateau", "bateaux")]
SYNONYMES = [("content", "heureux"), ("copain", "ami"), ("beau", "joli"), ("magasin", "boutique"),
             ("rapide", "vite"), ("maison", "logement"), ("plusieurs", "beaucoup de"), ("propre", "net"),
             ("commencer", "débuter"), ("fini", "terminé")]
CONTRAIRES = [("grand", "petit"), ("chaud", "froid"), ("jour", "nuit"), ("haut", "bas"),
              ("content", "triste"), ("plein", "vide"), ("ouvert", "fermé"), ("devant", "derrière"),
              ("rapide", "lent"), ("fort", "faible"), ("clair", "sombre"), ("monter", "descendre")]

ITEMS = []
VUS = set()
COMPTEURS = {}


def choix_unique(bonne, distracteurs):
    """4 choix distincts contenant la bonne réponse, ordre aléatoire."""
    ds = list(dict.fromkeys(distracteurs))
    ds = [d for d in ds if d != bonne and d is not None]
    assert len(ds) >= 3, f"pas assez de distracteurs pour {bonne} : {ds}"
    pris = rng.sample(ds, 3)
    c = pris + [bonne]
    rng.shuffle(c)
    return c


def ajoute(domaine, matiere, niveau, question, bonne, distracteurs, explication, periodeMin=None):
    if question in VUS:
        return False
    VUS.add(question)
    COMPTEURS[domaine] = COMPTEURS.get(domaine, 0) + 1
    pref = {"nombres-et-calculs": "nc", "resolution-de-problemes": "rp", "grandeurs-et-mesures": "gm",
            "geometrie": "geo", "etude-de-la-langue": "edl", "lexique": "lex", "lecture": "lect"}[domaine]
    if periodeMin is None:
        periodeMin = {1: 1, 2: 3, 3: 5}[niveau]
    ITEMS.append({
        "id": f"{pref}-{COMPTEURS[domaine]:03d}",
        "matiere": matiere,
        "domaine": domaine,
        "niveau": niveau,
        "periodeMin": min(5, max(1, periodeMin)),
        "question": question,
        "choix": choix_unique(bonne, distracteurs),
        "reponse": bonne,
        "explication": explication,
    })
    return True


def nombres_autour(n, k=6):
    vals = set()
    for d in range(1, k + 1):
        vals.add(n + d)
        vals.add(n - d)
        vals.add(n + 10 * d)
        if d <= 3:
            vals.add(n - 10 * d)
    return sorted(v for v in vals if isinstance(v, int) and 0 <= v)


# ---------------- nombres et calculs ----------------
def gen_nc(cible, niveaux):
    faits = 0
    essais = 0
    while faits < cible and essais < cible * 30:
        essais += 1
        nv = rng.choice(niveaux)
        t = rng.choice(["add", "sub", "mul", "div", "dble", "comp", "suite", "diz", "rep"])
        if t == "add":
            if nv == 1:
                a, b = rng.randint(1, 10), rng.randint(1, 10)
            elif nv == 2:
                a, b = rng.randint(11, 60), rng.randint(11, 39)
            else:
                a, b = rng.randint(101, 600), rng.randint(101, 399)
            ok = ajoute("nombres-et-calculs", "mathematiques", nv, f"Combien font {a} + {b} ?",
                        a + b, nombres_autour(a + b), f"{a} + {b} = {a + b}")
        elif t == "sub":
            if nv == 1:
                a, b = rng.randint(5, 20), rng.randint(1, 4)
            elif nv == 2:
                a, b = rng.randint(30, 99), rng.randint(5, 29)
            else:
                a, b = rng.randint(200, 999), rng.randint(50, 199)
            ok = ajoute("nombres-et-calculs", "mathematiques", nv, f"Combien font {a} − {b} ?",
                        a - b, nombres_autour(a - b), f"{a} − {b} = {a - b}")
        elif t == "mul":
            if nv == 1:
                a, b = rng.randint(1, 5), rng.randint(1, 5)
            elif nv == 2:
                a, b = rng.randint(2, 10), rng.randint(2, 10)
            else:
                a, b = rng.randint(2, 10), rng.choice([10, 20, 100])
            ok = ajoute("nombres-et-calculs", "mathematiques", nv, f"Combien font {a} × {b} ?",
                        a * b, nombres_autour(a * b, 8), f"{a} × {b} = {a * b}")
        elif t == "div":
            if nv == 1:
                b = rng.randint(2, 5); q = rng.randint(2, 5)
            elif nv == 2:
                b = rng.randint(2, 9); q = rng.randint(2, 9)
            else:
                b = rng.choice([10, 5, 4, 8]); q = rng.randint(2, 12)
            ok = ajoute("nombres-et-calculs", "mathematiques", nv, f"Combien font {b * q} ÷ {b} ?",
                        q, nombres_autour(q, 4), f"{b * q} ÷ {b} = {q} (car {b} × {q} = {b * q})")
        elif t == "dble":
            if nv == 1:
                a = rng.randint(2, 20); mode = rng.choice(["double", "moitie"])
            elif nv == 2:
                a = rng.choice([22, 24, 26, 28, 30, 32, 34, 36, 38, 40, 44, 46, 48, 50]); mode = rng.choice(["double", "moitie"])
            else:
                a = rng.choice([150, 200, 250, 300, 400, 500, 600, 750, 1000]); mode = rng.choice(["double", "moitie"])
            if mode == "double":
                ok = ajoute("nombres-et-calculs", "mathematiques", nv, f"Quel est le double de {a} ?",
                            a * 2, nombres_autour(a * 2, 6), f"Le double de {a}, c'est {a} × 2 = {a * 2}.")
            else:
                ok = ajoute("nombres-et-calculs", "mathematiques", nv, f"Quelle est la moitié de {a * 2} ?",
                            a, nombres_autour(a, 6), f"La moitié de {a * 2}, c'est {a * 2} ÷ 2 = {a}.")
        elif t == "comp":
            if nv == 1:
                base = rng.randint(10, 50)
            elif nv == 2:
                base = rng.randint(60, 300)
            else:
                base = rng.randint(400, 900)
            c4 = rng.sample(range(max(1, base - 12), base + 13), 4)
            ok = ajoute("nombres-et-calculs", "mathematiques", nv,
                        f"Quel est le plus grand nombre : {c4[0]}, {c4[1]}, {c4[2]} ou {c4[3]} ?",
                        max(c4), c4, "On compare les dizaines, puis les unités : "
                        f"le plus grand est {max(c4)}.")
        elif t == "suite":
            k = rng.choice([2, 3, 5, 10])
            if nv == 1:
                d = rng.randint(1, 9)
            elif nv == 2:
                d = rng.randint(10, 60)
            else:
                d = rng.randint(110, 700)
            ok = ajoute("nombres-et-calculs", "mathematiques", nv,
                        f"Complète la suite : {d}, {d + k}, {d + 2 * k}, … ?",
                        d + 3 * k, nombres_autour(d + 3 * k, 6),
                        f"On ajoute {k} à chaque fois : {d + 2 * k} + {k} = {d + 3 * k}.")
        elif t == "diz":
            if nv == 1:
                n = rng.randint(20, 99)
                q = f"Combien y a-t-il de dizaines dans {n} ?"
                bonne = n // 10
                unite = "10"
            elif nv == 2:
                n = rng.randint(100, 999)
                q = f"Combien y a-t-il de centaines dans {n} ?"
                bonne = n // 100
                unite = "100"
            else:
                n = rng.randint(100, 999)
                q = f"Combien y a-t-il de dizaines dans {n} ?"
                bonne = n // 10
                unite = "10"
            ok = ajoute("nombres-et-calculs", "mathematiques", nv, q, bonne,
                        nombres_autour(bonne, 4),
                        f"{n} = {bonne} × {unite}, donc la réponse est {bonne}.")
        else:  # rep : multiplication répétée
            a, b = rng.randint(2, 6), rng.randint(2, 6)
            if a == b:
                continue
            add = " + ".join([str(b)] * a)
            ok = ajoute("nombres-et-calculs", "mathematiques", nv, f"{a} × {b} = {add} = ?",
                        a * b, nombres_autour(a * b, 6),
                        f"Multiplier, c'est répéter : {a} fois {b} ({add}) = {a * b}.")
        if ok:
            faits += 1
    return faits


# ---------------- problèmes ----------------
def gen_rp(cible, niveaux):
    faits = 0
    essais = 0
    while faits < cible and essais < cible * 30:
        essais += 1
        nv = rng.choice(niveaux)
        prenom = rng.choice(PRENOMS)
        obj, _ = rng.choice(OBJETS)
        t = rng.choice(["gain", "perte", "double", "partage", "total"])
        if t == "gain":
            if nv == 1:
                a, b = rng.randint(3, 10), rng.randint(2, 10)
            elif nv == 2:
                a, b = rng.randint(15, 60), rng.randint(11, 40)
            else:
                a, b = rng.randint(120, 500), rng.randint(50, 300)
            ok = ajoute("resolution-de-problemes", "mathematiques", nv,
                        f"{prenom} a {a} {obj}. Il en gagne {b} à la récré. Combien en a-t-il maintenant ?",
                        a + b, nombres_autour(a + b), f"{a} + {b} = {a + b} {obj}.")
        elif t == "perte":
            if nv == 1:
                a, b = rng.randint(6, 20), rng.randint(2, 5)
            elif nv == 2:
                a, b = rng.randint(30, 90), rng.randint(6, 25)
            else:
                a, b = rng.randint(200, 800), rng.randint(40, 150)
            ok = ajoute("resolution-de-problemes", "mathematiques", nv,
                        f"{prenom} avait {a} {obj}. Il en donne {b} à son copain. Combien lui en reste-t-il ?",
                        a - b, nombres_autour(a - b), f"{a} − {b} = {a - b} {obj}.")
        elif t == "double":
            a = rng.randint(4, 25) if nv == 1 else rng.randint(12, 50)
            ok = ajoute("resolution-de-problemes", "mathematiques", nv,
                        f"{prenom} collectionne les {obj}. Il en a {a}. Son frère en a deux fois plus. "
                        "Combien son frère en a-t-il ?",
                        a * 2, nombres_autour(a * 2, 6), f"Deux fois plus, c'est le double : {a} × 2 = {a * 2}.")
        elif t == "partage":
            b = rng.randint(2, 5)
            q = rng.randint(2, 9)
            ok = ajoute("resolution-de-problemes", "mathematiques", nv,
                        f"{b * q} {obj} sont partagés en {b} sacs égaux. Combien de {obj} dans chaque sac ?",
                        q, nombres_autour(q, 4), f"{b * q} ÷ {b} = {q} {obj} par sac.")
        else:  # total de 2 paquets
            if nv == 1:
                a, b = rng.randint(2, 9), rng.randint(2, 9)
            elif nv == 2:
                a, b = rng.randint(11, 40), rng.randint(11, 40)
            else:
                a, b = rng.randint(110, 400), rng.randint(110, 400)
            ok = ajoute("resolution-de-problemes", "mathematiques", nv,
                        f"Dans la classe, {a} élèves vont à la piscine et {b} autres vont au musée. "
                        "Combien d'élèves sortent en tout ?",
                        a + b, nombres_autour(a + b), f"On ajoute les deux groupes : {a} + {b} = {a + b}.")
        if ok:
            faits += 1
    return faits


# ---------------- grandeurs et mesures ----------------
def gen_gm(cible):
    faits = 0
    essais = 0
    modeles = []
    vus = set()
    while len(modeles) < cible + 10 and essais < 4000:
        essais += 1
        t = rng.choice(["mcm", "hmin", "kg", "cm", "coin"])
        if t == "mcm":
            m = rng.randint(2, 9)
            m_ = (rng.choice([1, 2]), f"Combien de centimètres y a-t-il dans {m} mètres ?",
                  m * 100, nombres_autour(m * 100, 8), f"1 m = 100 cm, donc {m} m = {m * 100} cm.", 3)
        elif t == "hmin":
            h = rng.randint(2, 5)
            m_ = (rng.choice([2, 3]), f"Combien de minutes y a-t-il dans {h} heures ?",
                  h * 60, nombres_autour(h * 60, 8), f"1 h = 60 min, donc {h} h = {h * 60} min.", 4)
        elif t == "kg":
            m_ = (3, "Combien de grammes y a-t-il dans 1 kilogramme ?",
                  1000, [100, 10, 10000, 500, 2000], "1 kg = 1000 g.", 4)
        elif t == "cm":
            m_ = (1, "Avec quelle unité mesure-t-on la longueur d'un crayon ?",
                  "le centimètre (cm)", ["le kilogramme (kg)", "le litre (L)", "l'heure (h)", "le mètre carré"],
                  "Les longueurs courtes se mesurent en centimètres.", 2)
        else:
            m_ = (2, "Quelle unité utilise-t-on pour peser une pomme ?",
                  "le gramme (g)", ["le litre (L)", "le mètre (m)", "l'heure (h)", "le kilomètre (km)"],
                  "La masse des petits objets se pèse en grammes.", 3)
        if m_[1] in vus:
            continue
        vus.add(m_[1])
        modeles.append(m_)
    for nv, q, bonne, ds, expl, p in modeles[:cible]:
        faits += ajoute("grandeurs-et-mesures", "mathematiques", nv, q, bonne, ds, expl, p)
    return faits


# ---------------- géométrie ----------------
def gen_geo(cible):
    modeles = [
        (1, "Combien de côtés a un triangle ?", 3, [4, 5, 2, 6], "Un triangle a 3 côtés (tri = trois).", 2),
        (1, "Combien de sommets a un carré ?", 4, [3, 5, 2, 6], "Un carré a 4 sommets, un à chaque coin.", 2),
        (2, "Comment appelle-t-on un quadrilatère dont les 4 côtés sont égaux ?",
         "un carré", ["un triangle", "un cercle", "un rectangle", "un losange quelconque"],
         "Quatre côtés égaux et quatre angles droits : c'est un carré.", 3),
        (1, "Combien de côtés a un carré ?", 4, [3, 5, 6, 2], "Un carré a 4 côtés de même longueur.", 1),
        (2, "Quelle figure n'a pas de sommet ?", "le cercle",
         ["le carré", "le triangle", "le rectangle", "le pentagone"], "Le cercle est une ligne courbe fermée, sans coin.", 3),
        (3, "Comment s'appelle le segment qui relie le centre du cercle à un point du cercle ?",
         "le rayon", ["le diamètre", "le côté", "le périmètre", "la diagonale"], "Le rayon va du centre au bord du cercle.", 5),
        (2, "Combien de côtés a un pentagone ?", 5, [4, 6, 3, 7], "Penta = cinq : un pentagone a 5 côtés.", 4),
        (3, "Combien de côtés a un hexagone ?", 6, [5, 7, 4, 8], "Hexa = six : un hexagone a 6 côtés.", 5),
        (1, "Un rectangle a-t-il des côtés égaux 2 à 2 ?", "oui", ["non", "parfois", "jamais", "seulement les 4"],
         "Le rectangle a ses côtés opposés de même longueur.", 2),
        (2, "Quelle figure a exactement 3 sommets ?", "le triangle",
         ["le carré", "le cercle", "le rectangle", "l'hexagone"], "Trois côtés, trois sommets : le triangle.", 2),
        (3, "Le diamètre d'un cercle mesure…", "le double du rayon",
         ["la moitié du rayon", "la même chose que le rayon", "le tiers du rayon", "rien à voir"],
         "Le diamètre traverse tout le cercle : c'est 2 rayons.", 5),
        (1, "Comment s'appelle la figure ronde ?", "le cercle",
         ["le carré", "le triangle", "le rectangle", "le losange"], "La figure ronde, c'est le cercle.", 1),
        (2, "Un angle droit se trace avec…", "une équerre", ["un compas", "une règle seule", "une balance", "une horloge"],
         "L'équerre sert à tracer les angles droits.", 3),
        (3, "Combien d'angles droits a un rectangle ?", 4, [2, 3, 0, 1], "Un rectangle a 4 angles droits.", 4),
        (2, "Le plus long côté d'un objet rectangulaire s'appelle…", "la longueur",
         ["la largeur", "le périmètre", "le rayon", "l'aire"], "On distingue la longueur et la largeur d'un rectangle.", 3),
    ]
    faits = 0
    for nv, q, bonne, ds, expl, p in modeles[:cible]:
        faits += ajoute("geometrie", "mathematiques", nv, q, bonne, ds, expl, p)
    return faits


# ---------------- étude de la langue ----------------
def gen_edl(cible):
    faits = 0
    essais = 0
    while faits < cible and essais < cible * 40:
        essais += 1
        t = rng.choice(["conj", "pluriel", "verbe", "accord", "phrase"])
        if t == "conj":
            inf, formes = rng.choice(VERBES)
            sujet, idx = rng.choice(SALUES)
            bonne = formes[idx]
            mauvaises = [f for i, f in enumerate(formes) if i != idx][:5]
            faits += ajoute("etude-de-la-langue", "francais", rng.choice([1, 2, 3]),
                            f"Conjugue au présent : « {sujet}{inf} » → « {sujet}… »",
                            bonne, mauvaises,
                            f"Au présent, {sujet.strip()} {inf} donne « {sujet.strip()} {bonne} ».")
        elif t == "pluriel":
            sing, plur = rng.choice(PLURIELS)
            faits += ajoute("etude-de-la-langue", "francais", rng.choice([2, 3]),
                            f"Quel est le pluriel de « un {sing} » ?",
                            f"des {plur}", [f"des {sing}s", f"des {sing}x", f"des {sing}", f"du {sing}"],
                            f"On dit : des {plur}.")
        elif t == "verbe":
            prenom = rng.choice(PRENOMS)
            inf, formes = rng.choice(VERBES)
            obj, _ = rng.choice(OBJETS)
            verbe = formes[2]
            q = f"Quel est le verbe dans : « {prenom} {verbe} des {obj}. » ?"
            faits += ajoute("etude-de-la-langue", "francais", rng.choice([1, 2]),
                            q, verbe, [prenom, obj, "des", "la"], f"« {verbe} » est le verbe : c'est le mot de l'action.")
        elif t == "accord":
            n = rng.choice([("un", "chat", "noir", "noire"), ("une", "fleur", "rouge", "rouges"),
                            ("une", "maison", "grand", "grande"), ("un", "chien", "joli", "jolie"),
                            ("une", "robe", "vert", "verte"), ("un", "ballon", "petit", "petite")])
            if rng.random() < 0.5:
                det, nom, m, f = n
                faits += ajoute("etude-de-la-langue", "francais", rng.choice([1, 2]),
                                f"Complète : « {det} {nom} … » (adjectif bien accordé)",
                                m if det == "un" else f, [f if det == "un" else m, f"{m}s", f"{f}s"],
                                f"Avec « {det} {nom} », l'adjectif s'accorde : « {det} {nom} {m if det == 'un' else f} ».")
            else:
                det, nom, m, f = n
                bonne = f"{nom}s"
                faits += ajoute("etude-de-la-langue", "francais", rng.choice([2, 3]),
                                f"Quel est le pluriel de « {det} {nom} » ?", bonne,
                                [nom, f"{nom}x", f"l'{nom}", f"{nom}e"], f"Le nom prend un s au pluriel : {det} {nom} → {bonne}.")
        else:  # phrase : majuscule / point
            prenom = rng.choice(PRENOMS)
            animal = rng.choice(ANIMAUX)
            faits += ajoute("etude-de-la-langue", "francais", rng.choice([1, 2]),
                            f"Que manque-t-il au début de la phrase : « {prenom} a un {animal}. » ?",
                            "une majuscule", ["un point", "une virgule", "un verbe", "un espace"],
                            "Toute phrase commence par une majuscule.")
    return faits


# ---------------- lexique ----------------
def gen_lex(cible):
    faits = 0
    essais = 0
    while faits < cible and essais < cible * 40:
        essais += 1
        if rng.random() < 0.5:
            mot, syn = rng.choice(SYNONYMES)
            autres = [m for m, s in SYNONYMES if m != mot]
            distract = [s2 for m2, s2 in SYNONYMES if m2 != mot][:3] + rng.sample(autres, 3)
            faits += ajoute("lexique", "francais", rng.choice([2, 3]),
                            f"Quel est le synonyme (presque le même sens) de « {mot} » ?",
                            syn, distract, f"« {mot} » et « {syn} » ont presque le même sens.")
        else:
            a, b = rng.choice(CONTRAIRES)
            autres = [x for x, _ in CONTRAIRES if x not in (a, b)] + [y for _, y in CONTRAIRES if y not in (a, b)]
            faits += ajoute("lexique", "francais", rng.choice([1, 2, 3]),
                            f"Quel est le contraire de « {a} » ?",
                            b, autres, f"Le contraire de « {a} » est « {b} ».")
    return faits


# ---------------- lecture ----------------
def gen_lect(cible):
    faits = 0
    essais = 0
    while faits < cible and essais < cible * 40:
        essais += 1
        prenom = rng.choice(PRENOMS)
        animal = rng.choice(ANIMAUX)
        couleur = rng.choice(["noir", "blanc", "gris", "tigré", "marron"])
        t = rng.choice(["couleur", "animal", "prenom"])
        if t == "couleur":
            faits += ajoute("lecture", "francais", rng.choice([1, 2]),
                            f"Lis : « {prenom} a un {animal} {couleur}. » De quelle couleur est le {animal} ?",
                            couleur, ["noir", "blanc", "gris", "tigré", "marron", "rouge"],
                            f"Dans la phrase, le {animal} de {prenom} est {couleur}.")
        elif t == "animal":
            faits += ajoute("lecture", "francais", rng.choice([1, 2]),
                            f"Lis : « {prenom} a un {animal} {couleur}. » Quel animal a {prenom} ?",
                            f"un {animal}", [f"un {a}" for a in ANIMAUX if a != animal] + ["un nounours"],
                            f"La phrase dit : {prenom} a un {animal}.")
        else:
            faits += ajoute("lecture", "francais", 1,
                            f"Lis : « {prenom} a un {animal} {couleur}. » Comment s'appelle le maître du {animal} ?",
                            prenom, [p for p in PRENOMS if p != prenom],
                            f"C'est {prenom} qui a le {animal}.")
    return faits


def main():
    nc = gen_nc(718, [1, 2, 3])
    rp = gen_rp(178, [1, 2, 3])
    gm = gen_gm(17)
    geo = gen_geo(15)
    edl = gen_edl(37)
    lex = gen_lex(21)
    lect = gen_lect(14)

    # contrôles qualité
    total = len(ITEMS)
    assert total >= 900, f"banque trop petite : {total}"
    par_niveau = {}
    par_domaine = {}
    for it in ITEMS:
        par_niveau[it["niveau"]] = par_niveau.get(it["niveau"], 0) + 1
        par_domaine[it["domaine"]] = par_domaine.get(it["domaine"], 0) + 1
        assert it["reponse"] in it["choix"], f"réponse absente des choix : {it['id']}"
        assert len(set(map(str, it["choix"]))) == 4, f"choix en double : {it['id']}"
        assert it["explication"], f"explication manquante : {it['id']}"
    for nv in (1, 2, 3):
        for mat in ("mathematiques", "francais"):
            n = sum(1 for it in ITEMS if it["niveau"] == nv and it["matiere"] == mat)
            assert n >= 10, f"pool vide : niveau {nv} {mat} = {n}"

    lignes = ["/* qcm-bank.js — généré par tools/gen-qcm.py (banque CE1 par domaines) */",
              "window.QCM_BANK = ["]
    for it in ITEMS:
        lignes.append(json.dumps(it, ensure_ascii=False, indent=1) + ",")
    lignes.append("];")
    with open("qcm-bank.js", "w", encoding="utf-8") as f:
        f.write("\n".join(lignes) + "\n")

    print(f"✅ qcm-bank.js : {total} items (seed {SEED})")
    print("   domaines :", {k: v for k, v in sorted(par_domaine.items())})
    print("   niveaux  :", {k: v for k, v in sorted(par_niveau.items())})


if __name__ == "__main__":
    main()

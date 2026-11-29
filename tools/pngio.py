# pngio.py — lecteur/écrivain PNG RGBA 8 bits, pur Python (zlib uniquement)
# Gère les filtres PNG 0-4 (None, Sub, Up, Average, Paeth), 1 ou 3 canaux + alpha.
import zlib, struct

def _paeth(a, b, c):
    p = a + b - c
    pa, pb, pc = abs(p - a), abs(p - b), abs(p - c)
    if pa <= pb and pa <= pc: return a
    if pb <= pc: return b
    return c

def lire_png(chemin):
    """Renvoie (largeur, hauteur, pixels) où pixels[y][x] = (r,g,b,a)."""
    donnees = open(chemin, "rb").read()
    assert donnees[:8] == b"\x89PNG\r\n\x1a\n", "pas un PNG"
    pos, w, h, prof, ctype = 8, 0, 0, 0, 0
    idat = b""
    palette = None
    tRNS = None
    while pos < len(donnees):
        ln = struct.unpack(">I", donnees[pos:pos+4])[0]
        typ = donnees[pos+4:pos+8]
        contenu = donnees[pos+8:pos+8+ln]
        pos += 12 + ln
        if typ == b"IHDR":
            w, h, prof, ctype, _, _, _ = struct.unpack(">IIBBBBB", contenu)
        elif typ == b"IDAT":
            idat += contenu
        elif typ == b"PLTE":
            palette = [(contenu[i], contenu[i+1], contenu[i+2]) for i in range(0, len(contenu), 3)]
        elif typ == b"tRNS":
            tRNS = contenu
        elif typ == b"IEND":
            break
    assert prof == 8, f"profondeur {prof} non gérée"
    canaux = {0: 1, 2: 3, 3: 1, 4: 2, 6: 4}[ctype]
    brut = zlib.decompress(idat)
    pas = canaux
    prec = bytearray()
    pixels = []
    i = 0
    for y in range(h):
        filtre = brut[i]; i += 1
        ligne = bytearray(brut[i:i + w * pas]); i += w * pas
        recon = bytearray(w * pas)
        for x in range(w * pas):
            a = recon[x - pas] if x >= pas else 0
            b = prec[x] if prec else 0
            c = prec[x - pas] if (prec and x >= pas) else 0
            v = ligne[x]
            if filtre == 0: r = v
            elif filtre == 1: r = (v + a) & 255
            elif filtre == 2: r = (v + b) & 255
            elif filtre == 3: r = (v + (a + b) // 2) & 255
            elif filtre == 4: r = (v + _paeth(a, b, c)) & 255
            else: raise ValueError(f"filtre {filtre} inconnu")
            recon[x] = r
        prec = recon
        px = []
        for x in range(w):
            o = x * pas
            if ctype == 6:  # RGBA
                px.append((recon[o], recon[o+1], recon[o+2], recon[o+3]))
            elif ctype == 2:  # RGB
                px.append((recon[o], recon[o+1], recon[o+2], 255))
            elif ctype == 0:  # gris
                px.append((recon[o], recon[o], recon[o], 255))
            elif ctype == 3:  # palette
                idx = recon[o]
                pr, pg, pb = palette[idx]
                alpha = tRNS[idx] if (tRNS and idx < len(tRNS)) else 255
                px.append((pr, pg, pb, alpha))
            elif ctype == 4:  # gris + alpha
                px.append((recon[o], recon[o], recon[o], recon[o+1]))
        pixels.append(px)
    return w, h, pixels

def ecrire_png(chemin, w, h, px):
    """px[y][x] = (r,g,b,a) ; filtre Sub par ligne pour bien compresser."""
    brut = b""
    for y in range(h):
        cur = bytearray()
        for x in range(w):
            r, g, b, a = px[y][x]
            cur += bytes((r, g, b, a))
        sub = bytearray(cur)
        for i in range(4, 4 * w):
            sub[i] = (sub[i] - cur[i-4]) & 255
        brut += b"\x01" + bytes(sub)
    def bloc(typ, contenu):
        c = typ + contenu
        return struct.pack(">I", len(contenu)) + c + struct.pack(">I", zlib.crc32(c) & 0xffffffff)
    ihdr = struct.pack(">IIBBBBB", w, h, 8, 6, 0, 0, 0)
    png = b"\x89PNG\r\n\x1a\n" + bloc(b"IHDR", ihdr) + bloc(b"IDAT", zlib.compress(brut, 9)) + bloc(b"IEND", b"")
    open(chemin, "wb").write(png)

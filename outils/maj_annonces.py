"""Met à jour annonces.json avec les annonces d'Alex Buhot et d'Andy Durdon publiées sur maisonssesame.fr.
Usage : python3 outils/maj_annonces.py   (depuis la racine du site)"""
import concurrent.futures as cf, html, json, re, sys, urllib.request, datetime

BASE = "https://www.maisonssesame.fr"
PREFIX = "TM(?:AB|AD)"
# une même référence peut être partagée : on ne garde que les annonces qui citent l'un de ces noms
NOMS = ("BUHOT", "DURDON")
LIST = BASE + "/annonces-global/vente/tous/tout-departement/toute-commune/page/{}"
DEP = {"28": "Eure-et-Loir", "60": "Oise", "75": "Paris", "77": "Seine-et-Marne", "78": "Yvelines", "91": "Essonne",
       "92": "Hauts-de-Seine", "93": "Seine-Saint-Denis", "94": "Val-de-Marne", "95": "Val-d'Oise", "02": "Aisne", "27": "Eure", "45": "Loiret", "89": "Yonne", "10": "Aube", "51": "Marne"}

class Panne(Exception):
    pass

def get(url, need=True):
    """Télécharge une page ; réessaie en cas d'erreur et lève Panne si le site ne répond pas correctement."""
    import time
    err = ""
    for k in range(6):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124 Safari/537.36", "Accept-Language": "fr-FR,fr;q=0.9"})
            with urllib.request.urlopen(req, timeout=40) as r:
                t = r.read().decode("utf-8", "ignore")
            if len(t) > 50000:
                return t
            err = f"page trop courte ({len(t)} octets)"
        except Exception as e:
            err = str(e)
        time.sleep(2 + 3 * k)
    if need:
        raise Panne(f"{url} : {err}")
    return ""

def list_page(p):
    t = get(LIST.format(p))
    return p, set(re.findall(r'(/annonces-global/vente/[^"]*ref=' + PREFIX + r'[0-9A-F]+)', t.replace(BASE, ""))), "ref=TM" in t

def links():
    found, p, step = set(), 1, 8
    with cf.ThreadPoolExecutor(4) as ex:
        while True:
            res = sorted(ex.map(list_page, range(p, p + step)))
            for _, s, _ in res: found |= s
            if sum(1 for _, _, ok in res if not ok) >= 2: break
            p += step
    print("pages lues :", p + step - 1, file=sys.stderr)
    return sorted(found)

def city(s):
    small = {"sur", "la", "le", "les", "en", "de", "du", "des", "sous", "lès", "lez", "d", "l"}
    words = re.split(r"([ \-'])", s.lower())
    return "".join(w if (w in small and i) or w in " -'" else w[:1].upper() + w[1:] for i, w in enumerate(words))

def parse(path):
    t = get(BASE + path, need=False)
    txt = html.unescape(re.sub(r"<[^>]+>", "\n", re.sub(r"<script.*?</script>|<style.*?</style>", "", t, flags=re.S)))
    L = [l.strip() for l in txt.split("\n") if l.strip()]
    body = " ".join(L)
    if not any(n in body.upper() for n in NOMS):
        return None
    m = next((re.match(r"Terrain \+ Maison (.+?) \((\d{4,5})\)$", l) for l in L if re.match(r"Terrain \+ Maison .+ \(\d{4,5}\)$", l)), None)
    if not m:
        print("non lu :", path, file=sys.stderr); return None
    k = L.index("Prix") if "Prix" in L else -1
    prix = int(re.sub(r"\D", "", L[k + 1]) or 0) if k >= 0 else None
    mai = re.search(r"MAISON DE (\d+) ?m", body, re.I) or re.search(r"(\d{2,3}) ?m² habitables", body)
    ter = (re.search(r"terrain (?:à bâtir )?(?:de |d['’]une surface de |d['’]environ )(\d[\d ]{1,5}) ?m²", body, re.I)
           or re.search(r"(\d{3,4}) ?m², MAISONS", body))
    ch = re.search(r"(\d) chambres", body)
    img = re.findall(r'<img src="(/scripts/files/[^"]+\.(?:jpe?g|png|webp))" alt="/"', t, re.I)
    ref = re.search(r"ref=(\w+)", path).group(1)
    return {"id": ref, "type": "tm", "titre": city(m.group(1)), "cp": m.group(2), "dep": m.group(2)[:2],
            "ville": f"{DEP.get(m.group(2)[:2], '')} ({m.group(2)[:2]})".strip(),
            "maison": int(mai.group(1)) if mai else None,
            "terrain": int(ter.group(1).replace(" ", "")) if ter else None,
            "chambres": int(ch.group(1)) if ch else None, "prix": prix,
            "image": BASE + img[0] if img else "", "lien": BASE + path}

if __name__ == "__main__":
    try:
        ls = links()
    except Panne as e:
        sys.exit(f"Site maisonssesame.fr indisponible, annonces non modifiées. {e}")
    print(len(ls), "annonces trouvées", file=sys.stderr)
    with cf.ThreadPoolExecutor(4) as ex:
        ads = [a for a in ex.map(parse, ls) if a]
    ads.sort(key=lambda a: (a["dep"], a["titre"], a["prix"] or 0))
    out = {"exemple": False, "maj": datetime.date.today().isoformat(), "annonces": ads}
    json.dump(out, open("annonces.json", "w"), ensure_ascii=False, separators=(",", ":"))
    print(len(ads), "annonces écrites dans annonces.json", file=sys.stderr)

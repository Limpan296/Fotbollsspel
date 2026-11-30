#!/usr/bin/env python3
"""Bygger fragor_wikidata.json (valfri) till spelet "Fyra alternativ" från Wikidata.

VIKTIGT: Skriptet är skrivet utan tillgång till Wikidata och har därför INTE körts mot
den riktiga tjänsten. Kör det själv (kräver internet, bara Python 3):

    python3 build_wikidata.py --out ../fragor_wikidata.json

Lägg sedan fragor_wikidata.json bredvid index.html. Spelet läser filen om den finns,
slår ihop den med fyra-alternativ.json och tar bort dubbletter. Saknas filen är det inget fel.

Vad som hämtas (bara klubbar som har värdet i Wikidata, inget gissas):
  smeknamn (P1449), grundår (P571), hemmaarena (P115), arenans kapacitet (P1083), arenans stad.
Klubbar väljs via ligorna i LEAGUES (P118). Kontrollera ligornas QID i utskriften ("Ligor")
första gången. Är något fel, ändra LEAGUES. Frågorna får samma format som fyra-alternativ.json:
  {"g","k","q","c","d":[3 st],"e","id"}   (id börjar på 2000001 så att de inte krockar).
Förvirrande svar undviks: distraktorerna väljs bland klubbar från samma land och grundår
inom +-12 år, och dubbla etiketter/likalydande alternativ filtreras bort.
"""
import argparse, json, random, sys, time, urllib.error, urllib.parse, urllib.request

ENDPOINT = "https://query.wikidata.org/sparql"
UA = "Fotbollsspelen-fragebyggare/1.0 (privat quizprojekt)"
# QID för ligorna (verifiera i utskriften första gången).
LEAGUES = {"Q9448": "Premier League", "Q324867": "La Liga", "Q15804": "Serie A", "Q82595": "Bundesliga",
           "Q13394": "Ligue 1", "Q155223": "Eredivisie", "Q182994": "Primeira Liga", "Q221759": "Allsvenskan"}
BASE_ID = 2000001

# Små frågor (en liga och ett faktaslag i taget) går snabbt och slår inte i Wikidatas tidsgräns på 60 s.
# Fyra frågor totalt (en per faktaslag, alla ligor i samma). Wikidata kan begränsa till 1 fråga/minut
# (HTTP 429), så skriptet väntar 65 s mellan frågorna och respekterar Retry-After. Hela körningen tar ca 5 minuter.
LG = "VALUES ?league { %s } ?club wdt:P118 ?league . ?club wdt:P31 wd:Q476028 ."
QUERIES = {
    "klubbar": "SELECT ?club ?clubLabel ?countryLabel WHERE { " + LG + " OPTIONAL { ?club wdt:P17 ?country . } SERVICE wikibase:label { bd:serviceParam wikibase:language \"sv,en\". } }",
    "smeknamn": "SELECT ?club ?clubLabel ?nick WHERE { " + LG + " ?club wdt:P1449 ?nick . FILTER(LANG(?nick) IN (\"sv\",\"en\",\"\")) SERVICE wikibase:label { bd:serviceParam wikibase:language \"sv,en\". } }",
    "grundar": "SELECT ?club ?clubLabel ?inception WHERE { " + LG + " ?club wdt:P571 ?inception . SERVICE wikibase:label { bd:serviceParam wikibase:language \"sv,en\". } }",
    "arenor": "SELECT ?club ?clubLabel ?venueLabel WHERE { " + LG + " ?club wdt:P115 ?venue . SERVICE wikibase:label { bd:serviceParam wikibase:language \"sv,en\". } }",
}
PAUSE = 65

# QLever (publik kopia av Wikidata, ingen 1-fråga/minut-spärr). Saknar Wikidatas etikett-tjänst, så etiketter hämtas med rdfs:label (engelska).
QL_ENDPOINT = "https://qlever.cs.uni-freiburg.de/api/wikidata"
QL_PRE = ("PREFIX wd: <http://www.wikidata.org/entity/> PREFIX wdt: <http://www.wikidata.org/prop/direct/> "
          "PREFIX rdfs: <http://www.w3.org/2000/01/rdf-schema#> ")
QL_LG = "VALUES ?league { %s } ?club wdt:P118 ?league . ?club wdt:P31 wd:Q476028 . ?club rdfs:label ?clubLabel . FILTER(LANG(?clubLabel) = \"en\") "
QL_QUERIES = {
    "klubbar": QL_PRE + "SELECT ?club ?clubLabel ?countryLabel WHERE { " + QL_LG + " OPTIONAL { ?club wdt:P17 ?c . ?c rdfs:label ?countryLabel . FILTER(LANG(?countryLabel) = \"en\") } }",
    "smeknamn": QL_PRE + "SELECT ?club ?clubLabel ?nick WHERE { " + QL_LG + " ?club wdt:P1449 ?nick . FILTER(LANG(?nick) IN (\"sv\", \"en\", \"\")) }",
    "grundar": QL_PRE + "SELECT ?club ?clubLabel ?inception WHERE { " + QL_LG + " ?club wdt:P571 ?inception . }",
    "arenor": QL_PRE + "SELECT ?club ?clubLabel ?venueLabel WHERE { " + QL_LG + " ?club wdt:P115 ?v . ?v rdfs:label ?venueLabel . FILTER(LANG(?venueLabel) = \"en\") }",
}

def run_query(q, endpoint=ENDPOINT, pause=PAUSE):
    url = endpoint + "?" + urllib.parse.urlencode({"query": q, "format": "json"})
    req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept": "application/sparql-results+json"})
    last = None
    for attempt in range(6):
        try:
            with urllib.request.urlopen(req, timeout=120) as r:
                return json.load(r)["results"]["bindings"]
        except urllib.error.HTTPError as e:
            body = ""
            try: body = e.read().decode("utf-8", "replace")[:300]
            except Exception: pass
            last = "HTTP %s %s %s" % (e.code, e.reason, body.replace("\n", " "))
            print("  försök %d: %s" % (attempt + 1, last), file=sys.stderr)
            if e.code in (400, 403): break
            wait = pause
            try: wait = max(wait, int(e.headers.get("Retry-After", "0")) + 5)
            except Exception: pass
            print("  väntar %d s och försöker igen ..." % wait, file=sys.stderr); time.sleep(wait)
        except Exception as e:
            last = repr(e)
            print("  försök %d: %s" % (attempt + 1, last), file=sys.stderr)
            if "CERTIFICATE" in last.upper():
                print("  Tips: Python litar inte på certifikaten. På Mac: kör 'Install Certificates.command' i Python-mappen i Program, eller 'pip3 install certifi'.", file=sys.stderr)
                break
            time.sleep(15)
    return None, last

def check_leagues():
    """Skriver ut vad varje liga-QID faktiskt heter i Wikidata, så att felaktiga ID syns direkt."""
    q = QL_PRE + "SELECT ?l ?label WHERE { VALUES ?l { %s } ?l rdfs:label ?label . FILTER(LANG(?label) = \"en\") }" % " ".join("wd:" + k for k in LEAGUES)
    res = run_query(q, QL_ENDPOINT, 3)
    if isinstance(res, tuple): print("(Kunde inte kontrollera ligorna)"); return
    got = {val(b, "l").rsplit("/", 1)[-1]: val(b, "label") for b in res}
    for k, want in LEAGUES.items():
        print("  %-8s förväntat: %-16s Wikidata säger: %s" % (k, want, got.get(k, "?? (hittades inte)")))

def fetch(source="qlever"):
    ql = source == "qlever"
    queries, endpoint, pause = (QL_QUERIES, QL_ENDPOINT, 3) if ql else (QUERIES, ENDPOINT, PAUSE)
    print("Källa:", "QLever" if ql else "Wikidata Query Service", endpoint)
    if ql: print("Kontroll av liga-ID:"); check_leagues()
    rows, failed, first = [], 0, True
    leagues = " ".join("wd:" + k for k in LEAGUES)
    for kind, tpl in queries.items():
        if not first: time.sleep(pause)
        first = False
        print("Hämtar %s ..." % kind, flush=True)
        res = run_query(tpl % leagues, endpoint, pause)
        if isinstance(res, tuple):
            failed += 1; print("Misslyckades: %s (%s)" % (kind, res[1]), file=sys.stderr); continue
        rows.extend(res); print("  %d rader" % len(res), flush=True)
    if not rows:
        sys.exit("Kunde inte hämta från Wikidata. Se felraderna ovan och skicka dem till mig.")
    if failed: print("Varning: %d delfrågor misslyckades, resten används." % failed, file=sys.stderr)
    return rows

def val(b, k):
    if k not in b: return None
    v = b[k]["value"]
    if v.startswith('"'):          # QLever kan lämna språktaggade värden som "text"@en
        v = v[1:].rsplit('"', 1)[0]
    return v

def is_real_label(s):
    # Wikidata ger QID som etikett när etikett saknas ("Q123"): släng sådana.
    return bool(s) and not (s[0] == "Q" and s[1:].isdigit())

def collect(rows):
    clubs = {}
    for b in rows:
        qid = val(b, "club").rsplit("/", 1)[-1]
        name = val(b, "clubLabel")
        if not is_real_label(name): continue
        c = clubs.setdefault(qid, {"name": name, "country": "", "league": "", "nicks": set(), "years": set(), "venues": {}})
        if not c["country"] and val(b, "countryLabel"): c["country"] = val(b, "countryLabel")
        if not c["league"] and val(b, "leagueLabel"): c["league"] = val(b, "leagueLabel")
        if val(b, "nick"): c["nicks"].add(val(b, "nick").strip())
        if val(b, "inception"):
            y = val(b, "inception").lstrip("+")[:4]
            if y.isdigit(): c["years"].add(int(y))
        v = val(b, "venueLabel")
        if is_real_label(v):
            e = c["venues"].setdefault(v, {"cap": None, "city": ""})
            if val(b, "cap"):
                try: e["cap"] = int(float(val(b, "cap")))
                except ValueError: pass
            if is_real_label(val(b, "venueCityLabel")): e["city"] = val(b, "venueCityLabel")
    return clubs

def uniq_clubs(clubs):
    """Samma etikett på två klubbar gör frågor tvetydiga: behåll bara unika namn."""
    seen = {}
    for q, c in clubs.items(): seen.setdefault(c["name"], []).append(q)
    return {q: c for q, c in clubs.items() if len(seen[c["name"]]) == 1}

def build(clubs, rng):
    clubs = uniq_clubs(clubs)
    out = []
    def add(k, q, c, d, e):
        d = [x for x in dict.fromkeys(d) if x != c]
        if len(d) < 3: return
        out.append({"g": "wikidata-klubbar", "k": k, "q": q, "c": c, "d": d[:3], "e": e, "id": BASE_ID + len(out)})
    allc = list(clubs.values())
    for c in allc:
        same = [x for x in allc if x is not c and x["country"] == c["country"]] or [x for x in allc if x is not c]
        # Grundår: bara klubbar med exakt ett värde. Distraktorer: andra år inom +-12, runt rätt år.
        if len(c["years"]) == 1:
            y = next(iter(c["years"]))
            if 1850 <= y <= 2010:
                cand = [y + d for d in range(-12, 13) if d and 1850 <= y + d <= 2025]
                ds = rng.sample(cand, 3) if len(cand) >= 3 else []
                add("grundar", "Vilket år grundades %s?" % c["name"], str(y), [str(z) for z in ds], "%s grundades %d enligt Wikidata." % (c["name"], y))
        # Smeknamn: klubbar med ett eller flera, fråga "vilken klubb kallas X?" om namnet är unikt.
        for n in sorted(c["nicks"]):
            same_nick = [x for x in allc if n in x["nicks"]]
            if len(same_nick) != 1 or n.lower() == c["name"].lower() or len(n) > 40: continue
            ds = [x["name"] for x in rng.sample(same, min(3, len(same)))]
            add("smeknamn", "Vilken klubb har smeknamnet \"%s\"?" % n, c["name"], ds, "%s har smeknamnet \"%s\" (Wikidata)." % (c["name"], n))
        # Arena: bara om klubben har exakt en hemmaarena i data.
        if len(c["venues"]) == 1:
            v = next(iter(c["venues"]))
            vs = {w for x in same for w in x["venues"]}
            vs.discard(v)
            if len(vs) >= 3:
                add("arena", "Vilken arena spelar %s sina hemmamatcher på?" % c["name"], v, rng.sample(sorted(vs), 3), "%s spelar på %s enligt Wikidata." % (c["name"], v))
    return out

def main():
    ap = argparse.ArgumentParser(); ap.add_argument("--out", default="fragor_wikidata.json")
    ap.add_argument("--source", choices=["qlever", "wikidata"], default="qlever", help="qlever (standard) eller wikidata (Wikidatas egen frågetjänst, kan ge HTTP 429)")
    ap.add_argument("--dump", help="spara råsvaren från Wikidata i en fil (för felsökning)")
    ap.add_argument("--fixture", help="(endast test) läs SPARQL-svar från en JSON-fil i stället för att hämta")
    a = ap.parse_args()
    print("Ligor:", ", ".join("%s=%s" % kv for kv in LEAGUES.items()))
    rows = json.load(open(a.fixture, encoding="utf-8")) if a.fixture else fetch(a.source)
    if a.dump: json.dump(rows, open(a.dump, "w", encoding="utf-8"), ensure_ascii=False)
    clubs = collect(rows)
    print("Klubbar hittade:", len(clubs))
    if len(clubs) > 1500:
        sys.exit("För många klubbar (%d, väntat ca 150-250). Något av liga-ID:na i LEAGUES är troligen fel, se kontrollen ovan. Avbryter." % len(clubs))
    qs = build(clubs, random.Random(42))
    # Ta bort dubbletter (samma fråga + svar).
    seen, final = set(), []
    for q in qs:
        k = q["q"] + "|" + q["c"]
        if k not in seen: seen.add(k); final.append(q)
    json.dump({"source": "Wikidata (CC0)", "built": time.strftime("%Y-%m-%d"), "questions": final}, open(a.out, "w", encoding="utf-8"), ensure_ascii=False, indent=0)
    from collections import Counter
    print("Frågor:", len(final), dict(Counter(q["k"] for q in final)), "->", a.out)

if __name__ == "__main__":
    main()

#!/usr/bin/env python3
"""
Bygger unik.json till spelet "Unika svaret": frågor av typen "Nämn en målvakt som har spelat i Manchester United".
Varje fråga har en lista med giltiga spelare (id ur players.json). Spelet ger poäng för ett svar som ingen annan har.

Frågorna väljs så att det finns uppenbara svar (flera riktigt kända spelare) men också gott om andra kända spelare att hitta på,
så att det är svårt men möjligt att svara unikt.

Användning: python3 build_unik.py UT_MAPP --players players.json --lp lagprocenten.json [--local TM_MAPP]
"""
import argparse, csv, itertools, json, os, random, sys, collections

ap = argparse.ArgumentParser()
ap.add_argument("out"); ap.add_argument("--players", required=True); ap.add_argument("--lp", required=True)
ap.add_argument("--local", default=os.environ.get("TM", "ds/tm/")); ap.add_argument("--seed", type=int, default=20261210)
a = ap.parse_args()
D = a.local.rstrip("/") + "/"

PL = json.load(open(a.players, encoding="utf-8"))["players"]
FAME = {p[0]: (p[3] if len(p) > 3 else 0) for p in PL}
IDS = set(FAME)
LP = json.load(open(a.lp, encoding="utf-8"))["entities"]

POS = {"Goalkeeper": "målvakt", "Defender": "försvarare", "Midfield": "mittfältare", "Attack": "anfallare"}
LAND = {"Brazil": "Brasilien", "Argentina": "Argentina", "France": "Frankrike", "Germany": "Tyskland", "Spain": "Spanien", "Italy": "Italien",
        "England": "England", "Portugal": "Portugal", "Netherlands": "Nederländerna", "Belgium": "Belgien", "Sweden": "Sverige",
        "Denmark": "Danmark", "Norway": "Norge", "Croatia": "Kroatien", "Uruguay": "Uruguay", "Colombia": "Colombia", "Nigeria": "Nigeria",
        "Senegal": "Senegal", "Ghana": "Ghana", "Ivory Coast": "Elfenbenskusten", "Cote d'Ivoire": "Elfenbenskusten", "Serbia": "Serbien",
        "Poland": "Polen", "Scotland": "Skottland", "Wales": "Wales", "Ireland": "Irland", "Switzerland": "Schweiz", "Turkey": "Turkiet",
        "Türkiye": "Turkiet", "Chile": "Chile", "Mexico": "Mexiko", "United States": "USA", "Japan": "Japan", "Czech Republic": "Tjeckien",
        "Austria": "Österrike", "Cameroon": "Kamerun", "Morocco": "Marocko", "Egypt": "Egypten", "Algeria": "Algeriet", "Russia": "Ryssland"}
LIGOR = {"GB1": "Premier League", "ES1": "La Liga", "IT1": "Serie A", "L1": "Bundesliga", "FR1": "Ligue 1", "NL1": "Eredivisie",
         "PO1": "Primeira Liga", "SE1": "Allsvenskan", "TR1": "Süper Lig"}

# profiler: position och förstanamn på landet (flera medborgarskap är skilda med dubbla mellanslag)
pos, land = {}, {}
for r in csv.DictReader(open(D + "player_profiles/player_profiles.csv", encoding="utf-8")):
    try: pid = int(r["player_id"])
    except Exception: continue
    if pid not in IDS: continue
    if r["main_position"] in POS: pos[pid] = r["main_position"]
    c = (r["citizenship"] or "").split("  ")[0].strip()
    if c in LAND: land[pid] = c

# ligor: spelaren har gjort minst ett framträdande
league = collections.defaultdict(set)
for r in csv.DictReader(open(D + "player_performances/player_performances.csv", encoding="utf-8")):
    c = r["competition_id"]
    if c not in LIGOR: continue
    try: pid = int(r["player_id"]); n = float(r["nb_on_pitch"] or 0)
    except Exception: continue
    if pid in IDS and n >= 1: league[c].add(pid)

clubs = {}
for e in LP:
    if e["t"] != "klubb": continue
    s = {e["m"][i] for i in range(0, len(e["m"]), 2)} & IDS
    clubs[e["n"]] = s

def stats(s):
    k = [p for p in s if FAME[p] > 0]
    return len(s), len(k), sum(1 for p in k if FAME[p] >= 40)

def ok(s, kmin=14, kmax=90, obvmin=4):
    n, k, ob = stats(s)
    return n <= 700 and kmin <= k <= kmax and ob >= obvmin

# --- smala frågor: få giltiga spelare, 3-9 riktigt kända. Alla tänker på de kända direkt, men det finns fler att hitta på.
TIER = {e["n"]: e.get("tier") for e in LP if e["t"] == "klubb"}
BIGC = {n for n, t in TIER.items() if t == 1} | {"Newcastle United", "Everton", "Aston Villa", "West Ham United", "Sevilla", "Valencia", "Lazio", "Bayer Leverkusen"}
FAMOUS = 60                      # fame >= 60 räknas som "riktigt känd"
NMIN, NMAX = 8, 60               # giltiga spelare totalt
KMIN, KMAX = 3, 9                # riktigt kända bland dem
OTHERMIN = 5                     # och minst så många mindre kända giltiga att hitta på
def tight(s):
    n = len(s); k = sum(1 for p in s if FAME[p] >= FAMOUS)
    return NMIN <= n <= NMAX and KMIN <= k <= KMAX and n - k >= OTHERMIN
# "en norrman", "en fransman" osv. Andra länder får "en spelare från X".
DEM = {"Brazil": "brasilianare", "Argentina": "argentinare", "France": "fransman", "Germany": "tysk", "Spain": "spanjor", "Italy": "italienare",
       "England": "engelsman", "Portugal": "portugis", "Netherlands": "nederländare", "Belgium": "belgare", "Sweden": "svensk", "Denmark": "dansk",
       "Norway": "norrman", "Croatia": "kroat", "Uruguay": "uruguayare", "Colombia": "colombian", "Poland": "polack", "Scotland": "skotte",
       "Ireland": "irländare", "Switzerland": "schweizare", "Serbia": "serb", "Wales": "walesare", "Austria": "österrikare", "Turkey": "turk"}
def who(c): return "en " + DEM[c] if c in DEM else "en spelare från " + LAND[c]
def whop(c, ps):   # med position: "en spansk försvarare" blir "en försvarare från Spanien"
    return "en %s från %s" % (POS[ps], LAND[c])
cand = collections.defaultdict(list)   # typ -> [(text, set)]
posn = list(POS)
clist = sorted(BIGC)
for c in sorted(set(land.values())):
    cs = {p for p in land if land[p] == c}
    for cn in clist:
        s = cs & clubs.get(cn, set())
        if tight(s): cand["land-klubb"].append(("Nämn %s som har spelat i %s." % (who(c), cn), s))
        for ps in posn:
            s2 = {p for p in s if pos.get(p) == ps}
            if tight(s2): cand["land-pos-klubb"].append(("Nämn %s som har spelat i %s." % (whop(c, ps), cn), s2))
for x, y in itertools.combinations(clist, 2):
    s = clubs.get(x, set()) & clubs.get(y, set())
    if tight(s): cand["par"].append(("Nämn en spelare som har spelat i både %s och %s." % (x, y), s))

# --- handplockade kategorier (priser finns inte i datan). Namn matchas mot players.json; de som inte hittas skrivs ut och hoppas över.
import unicodedata
def norm(t): return "".join(c for c in unicodedata.normalize("NFKD", t.lower()) if not unicodedata.combining(c)).replace("-", " ").replace(".", "").strip()
BYNAME = {}
for p in PL:
    k = norm(p[1])
    if k not in BYNAME or FAME[p[0]] > FAME[BYNAME[k]]: BYNAME[k] = p[0]
LISTS = {
 "Nämn en spelare som har vunnit Ballon d'Or.": "Stanley Matthews,Alfredo Di Stéfano,Raymond Kopa,Omar Sívori,Josef Masopust,Lev Yashin,Denis Law,Eusébio,Florian Albert,Bobby Charlton,George Best,Gianni Rivera,Gerd Müller,Johan Cruyff,Franz Beckenbauer,Oleg Blokhin,Kevin Keegan,Karl-Heinz Rummenigge,Allan Simonsen,Paolo Rossi,Michel Platini,Igor Belanov,Ruud Gullit,Marco van Basten,Lothar Matthäus,Jean-Pierre Papin,Roberto Baggio,Hristo Stoichkov,George Weah,Matthias Sammer,Ronaldo,Zinedine Zidane,Luís Figo,Michael Owen,Rivaldo,Pavel Nedvěd,Andriy Shevchenko,Ronaldinho,Fabio Cannavaro,Kaká,Cristiano Ronaldo,Lionel Messi,Luka Modrić,Karim Benzema,Rodri,Ousmane Dembélé",
 "Nämn en spelare som har vunnit VM med Frankrike.": "Fabien Barthez,Lilian Thuram,Bixente Lizarazu,Marcel Desailly,Laurent Blanc,Frank Leboeuf,Christian Karembeu,Didier Deschamps,Emmanuel Petit,Zinedine Zidane,Youri Djorkaeff,Robert Pires,Patrick Vieira,Stéphane Guivarc'h,Thierry Henry,David Trezeguet,Christophe Dugarry,Hugo Lloris,Steve Mandanda,Alphonse Areola,Benjamin Pavard,Raphaël Varane,Samuel Umtiti,Presnel Kimpembe,Lucas Hernandez,Djibril Sidibé,Benjamin Mendy,Adil Rami,N'Golo Kanté,Paul Pogba,Blaise Matuidi,Corentin Tolisso,Steven Nzonzi,Antoine Griezmann,Kylian Mbappé,Olivier Giroud,Ousmane Dembélé,Nabil Fekir,Thomas Lemar,Florian Thauvin",
 "Nämn en spelare som har vunnit VM med Argentina.": "Emiliano Martínez,Franco Armani,Gerónimo Rulli,Nahuel Molina,Cristian Romero,Nicolás Otamendi,Lisandro Martínez,Nicolás Tagliafico,Marcos Acuña,Gonzalo Montiel,Germán Pezzella,Juan Foyth,Rodrigo De Paul,Leandro Paredes,Alexis Mac Allister,Enzo Fernández,Exequiel Palacios,Alejandro Gómez,Giovani Lo Celso,Guido Rodríguez,Lionel Messi,Ángel Di María,Julián Álvarez,Lautaro Martínez,Paulo Dybala,Ángel Correa,Nicolás González,Thiago Almada,Diego Maradona,Jorge Valdano,Jorge Burruchaga,Daniel Passarella,Mario Kempes",
 "Nämn en spelare som har vunnit VM med Spanien.": "Iker Casillas,Pepe Reina,Víctor Valdés,Sergio Ramos,Gerard Piqué,Carles Puyol,Joan Capdevila,Raúl Albiol,Carlos Marchena,Álvaro Arbeloa,Sergio Busquets,Xavi,Andrés Iniesta,Xabi Alonso,Cesc Fàbregas,David Silva,Jesús Navas,David Villa,Fernando Torres,Fernando Llorente,Juan Mata,Javi Martínez",
 "Nämn en spelare som har vunnit VM med Tyskland.": "Manuel Neuer,Roman Weidenfeller,Ron-Robert Zieler,Philipp Lahm,Jérôme Boateng,Mats Hummels,Benedikt Höwedes,Per Mertesacker,Erik Durm,Matthias Ginter,Toni Kroos,Bastian Schweinsteiger,Sami Khedira,Mesut Özil,Mario Götze,Thomas Müller,Miroslav Klose,Lukas Podolski,André Schürrle,Julian Draxler,Shkodran Mustafi,Christoph Kramer,Kevin Großkreutz,Lothar Matthäus,Jürgen Klinsmann,Andreas Brehme,Rudi Völler,Jürgen Kohler,Oliver Bierhoff,Miroslav Klose",
 "Nämn en spelare som har vunnit VM med Italien.": "Gianluigi Buffon,Angelo Peruzzi,Marco Amelia,Gianluca Zambrotta,Fabio Cannavaro,Marco Materazzi,Alessandro Nesta,Fabio Grosso,Cristian Zaccardo,Andrea Barzagli,Simone Barone,Andrea Pirlo,Gennaro Gattuso,Daniele De Rossi,Simone Perrotta,Mauro Camoranesi,Francesco Totti,Alessandro Del Piero,Luca Toni,Vincenzo Iaquinta,Filippo Inzaghi,Alberto Gilardino,Massimo Oddo,Marco Amelia",
 "Nämn en spelare som har vunnit VM med Brasilien.": "Dida,Cafu,Lúcio,Roque Júnior,Edmílson,Roberto Carlos,Gilberto Silva,Kléberson,Ronaldinho,Rivaldo,Ronaldo,Ricardinho,Juninho Paulista,Denílson,Edílson,Kaká,Belletti,Luizão,Vampeta,Romário,Bebeto,Taffarel,Dunga,Aldair,Mauro Silva,Zinho,Cláudio Taffarel",
}
for text, names in LISTS.items():
    ids, miss = set(), []
    for n in sorted(set(x.strip() for x in names.split(","))):
        i = BYNAME.get(norm(n))
        if i: ids.add(i)
        else: miss.append(n)
    print("lista %-55s hittade %2d, saknas %2d: %s" % (text[:55], len(ids), len(miss), ", ".join(miss)), file=sys.stderr)
    if len(ids) >= 10: cand["lista"].append((text, ids))

CAP = {"land-klubb": 60, "land-pos-klubb": 60, "par": 45, "lista": 20}
rng = random.Random(a.seed)
out, seen = [], set()
for k, lst in cand.items():
    rng.shuffle(lst)
    n = 0
    for text, s in lst:
        key = frozenset(s)
        if key in seen: continue
        seen.add(key); n += 1
        out.append({"i": "u%d" % len(out), "k": k, "t": text, "ids": sorted(s, key=lambda p: -FAME[p])})
        if n >= CAP.get(k, 50): break
    print("%-14s kandidater %4d  valda %3d" % (k, len(lst), n), file=sys.stderr)
rng.shuffle(out)
for i, q in enumerate(out): q["i"] = "u%d" % i
json.dump({"built": __import__("time").strftime("%Y-%m"), "note": "t: frågan, ids: giltiga spelare (id i players.json), mest kända först", "q": out},
          open(os.path.join(a.out, "unik.json"), "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
print("Skrev %d frågor, %d KB" % (len(out), os.path.getsize(os.path.join(a.out, "unik.json")) // 1024), file=sys.stderr)

# Bygger topp10.json: handplockade Topp 10-listor ur Transfermarkt-datan (ds/tm). Kör från mappen med ds/ och fotbollsspelen/.
import sys, os, csv, json, re, collections
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from build_topp10_lib import *
O = load(); st = O["st"]
TMN, SL = {}, {}
for r in csv.DictReader(open(D + "player_profiles/player_profiles.csv", encoding="utf-8")):
    TMN[int(r["player_id"])] = r["player_name"]; SL[int(r["player_id"])] = r["player_slug"]
OVERRIDE = {4257: "Samuel Eto'o", 3540: "John O'Shea", 55769: "Danilo D'Ambrosio"}
def nm(p):
    n = OVERRIDE.get(p) or NAME.get(p) or re.sub(r"\s*\(\d+\)$", "", TMN.get(p) or "") or " ".join(w.capitalize() for w in (SL.get(p) or "").split("-"))
    return n.replace("‎", "").strip()
C = lambda k: collections.Counter(st.get(k, {}))
T = {"Barcelona": 131, "Real Madrid": 418, "Manchester United": 985, "Manchester City": 281, "Liverpool": 31, "Arsenal": 11, "Chelsea": 631, "Bayern München": 27, "AC Milan": 5, "Paris Saint-Germain": 583, "Atlético Madrid": 13}
LIG = {"Barcelona": ("ES1", "La Liga"), "Real Madrid": ("ES1", "La Liga"), "Manchester United": ("GB1", "Premier League"), "Manchester City": ("GB1", "Premier League"), "Liverpool": ("GB1", "Premier League"), "Bayern München": ("L1", "Bundesliga"), "Atlético Madrid": ("ES1", "La Liga")}
NOTE = "Spelare efter år 2000. Källa: Transfermarkt."
Q = []
def add(qid, title, items, unit, note=None):
    items = items[:11]
    assert len(items) >= 10, qid
    assert items[9][1] != items[10][1] if len(items) > 10 else True, "delad tionde plats: " + qid
    Q.append({"id": qid, "t": title, "u": unit, "n": note, "l": [[p, nm(p), v] for p, v in items[:10]]})
def tm(label, club, pid_name):
    return teammates_in(O, INV[pid_name], {T[club]} if club else None).most_common(11)
# --- lagkamrater
for qid, who, club in [("neuer", "Manuel Neuer", None), ("messi", "Lionel Messi", None), ("ronaldo", "Cristiano Ronaldo", "Real Madrid"), ("modric", "Luka Modrić", None), ("rooney", "Wayne Rooney", "Manchester United"),
                       ("beckham", "David Beckham", None), ("lampard", "Frank Lampard", "Chelsea"), ("gerrard", "Steven Gerrard", "Liverpool"), ("kdb", "Kevin De Bruyne", "Manchester City"), ("aguero", "Sergio Agüero", "Manchester City")]:
    add("mate-" + qid, "Spelare som har spelat med " + who + (" i " + club if club else ""), tm(qid, club, who), "", "Rankat efter gemensamma matchminuter. " + NOTE)
# --- liga/CL
add("cl-mal", "Flest mål i Champions League", C("g:CL").most_common(11), "mål", "Källa: Transfermarkt.")
add("cl-straff", "Flest straffmål i Champions League", C("pg:CL").most_common(11), "straffmål", "Källa: Transfermarkt.")
add("pl-assist", "Flest assist i Premier League", C("a:GB1").most_common(11), "assist", NOTE)
add("ll-assist", "Flest assist i La Liga", C("a:ES1").most_common(11), "assist", NOTE)
# --- klubbar
for c in ["Barcelona", "Real Madrid", "Manchester United", "AC Milan", "Paris Saint-Germain"]:
    add("clmal-" + c, "Flest Champions League-mål för " + c, C("gCL:%d" % T[c]).most_common(11), "mål", NOTE)
for c in ["Manchester City", "Chelsea", "Barcelona"]:
    add("classist-" + c, "Flest Champions League-assist för " + c, C("aCL:%d" % T[c]).most_common(11), "assist", NOTE)
for c in ["Barcelona", "Real Madrid", "Manchester United", "Manchester City", "Liverpool", "Bayern München", "Atlético Madrid"]:
    k, ln = LIG[c]
    add("ligamal-" + c, "Flest ligamål för %s (%s)" % (c, ln), C("g%s:%d" % (k, T[c])).most_common(11), "mål", NOTE)
for c in ["Barcelona", "Real Madrid", "Manchester United", "Manchester City", "Bayern München", "AC Milan"]:
    add("matcher-" + c, "Flest matcher för " + c + " (alla tävlingar)", C("apT:%d" % T[c]).most_common(11), "matcher", NOTE)
for c in ["Manchester United", "Liverpool", "Arsenal", "Real Madrid", "Chelsea"]:
    add("assist-" + c, "Flest assist för " + c + " (alla tävlingar)", C("aT:%d" % T[c]).most_common(11), "assist", NOTE)
# --- fler listor (omgång 2)
T.update({"Juventus": 506, "Inter": 46, "Tottenham": 148, "Borussia Dortmund": 16, "Napoli": 6195, "Roma": 12})
LIG.update({"Inter": ("IT1", "Serie A"), "Tottenham": ("GB1", "Premier League"), "Borussia Dortmund": ("L1", "Bundesliga"), "Napoli": ("IT1", "Serie A"), "Roma": ("IT1", "Serie A"), "AC Milan": ("IT1", "Serie A")})
for k, n, kinds in [("GB1", "Premier League", "mal gul pen"), ("ES1", "La Liga", "app pen"), ("IT1", "Serie A", "mal ass pen"), ("L1", "Bundesliga", "mal ass app"), ("FR1", "Ligue 1", "mal ass")]:
    for kd in kinds.split():
        if kd == "mal": add("liga-mal-" + k, "Flest mål i " + n, C("g:" + k).most_common(11), "mål", NOTE)
        if kd == "ass": add("liga-ass-" + k, "Flest assist i " + n, C("a:" + k).most_common(11), "assist", NOTE)
        if kd == "app": add("liga-app-" + k, "Flest matcher i " + n, C("ap:" + k).most_common(11), "matcher", NOTE)
        if kd == "gul": add("liga-gul-" + k, "Flest gula kort i " + n, C("y:" + k).most_common(11), "gula kort", NOTE)
        if kd == "pen": add("liga-pen-" + k, "Flest straffmål i " + n, C("pg:" + k).most_common(11), "straffmål", NOTE)
add("el-mal", "Flest mål i Europa League", C("g:EL").most_common(11), "mål", "Källa: Transfermarkt.")
for c in ["Inter", "Tottenham", "Borussia Dortmund", "Napoli", "Roma", "AC Milan"]:
    k, ln = LIG[c]
    add("ligamal-" + c, "Flest ligamål för %s (%s)" % (c, ln), C("g%s:%d" % (k, T[c])).most_common(11), "mål", NOTE)
for c in ["Liverpool", "Chelsea", "Atlético Madrid", "Tottenham", "Roma", "Napoli"]:
    add("matcher-" + c, "Flest matcher för " + c + " (alla tävlingar)", C("apT:%d" % T[c]).most_common(11), "matcher", NOTE)
for c in ["Barcelona", "Manchester City", "Bayern München", "Tottenham", "Arsenal", "Paris Saint-Germain", "AC Milan", "Borussia Dortmund"]:
    if "assist-" + c not in [q["id"] for q in Q]:   # Arsenal finns sedan tidigare
        add("assist-" + c, "Flest assist för " + c + " (alla tävlingar)", C("aT:%d" % T[c]).most_common(11), "assist", NOTE)
for c in ["Chelsea", "Liverpool", "Juventus", "Bayern München", "Paris Saint-Germain", "Tottenham", "Atlético Madrid", "Manchester City"]:
    add("allamal-" + c, "Flest mål för " + c + " (alla tävlingar)", C("gT:%d" % T[c]).most_common(11), "mål", NOTE)
add("clmal-Chelsea", "Flest Champions League-mål för Chelsea", C("gCL:%d" % T["Chelsea"]).most_common(11), "mål", NOTE)
for qid, who, club in [("iniesta", "Andrés Iniesta", None), ("mbappe", "Kylian Mbappé", None), ("lewandowski", "Robert Lewandowski", None), ("benzema", "Karim Benzema", None), ("ramos", "Sergio Ramos", None), ("henry", "Thierry Henry", None),
                       ("drogba", "Didier Drogba", None), ("kane", "Harry Kane", None), ("hazard", "Eden Hazard", None), ("totti", "Francesco Totti", None), ("muller", "Thomas Müller", None), ("buffon", "Gianluigi Buffon", None)]:
    add("mate-" + qid, "Spelare som har spelat med " + who + (" i " + club if club else ""), tm(qid, club, who), "", "Rankat efter gemensamma matchminuter. " + NOTE)
# --- omgång 3
T.update({"Ajax": 610, "Benfica": 294, "Porto": 720, "Sevilla": 368, "Valencia": 1049, "Bayer Leverkusen": 15, "Lyon": 1041, "Monaco": 162, "Newcastle": 762, "Everton": 29, "Aston Villa": 405, "Lazio": 398, "Atalanta": 800, "Villarreal": 1050, "Sporting": 336, "Marseille": 244, "Leicester": 1003, "Fiorentina": 430, "West Ham": 379})
LIG.update({"Arsenal": ("GB1", "Premier League"), "Chelsea": ("GB1", "Premier League"), "Juventus": ("IT1", "Serie A"), "Lazio": ("IT1", "Serie A"), "Atalanta": ("IT1", "Serie A"), "Fiorentina": ("IT1", "Serie A"), "Bayer Leverkusen": ("L1", "Bundesliga"), "Sevilla": ("ES1", "La Liga"), "Valencia": ("ES1", "La Liga"), "Villarreal": ("ES1", "La Liga"), "Newcastle": ("GB1", "Premier League"), "Everton": ("GB1", "Premier League"), "Aston Villa": ("GB1", "Premier League"), "West Ham": ("GB1", "Premier League"), "Leicester": ("GB1", "Premier League")})
SKIPPED = []
HAVE = {q["id"] for q in Q}
def tryadd(qid, title, items, unit, note=None):
    if qid in HAVE: return
    try:
        add(qid, title, items, unit, note); HAVE.add(qid)
    except AssertionError as e:
        SKIPPED.append(str(e))
for c in ["Barcelona", "Real Madrid", "Manchester United", "Arsenal", "Inter", "AC Milan", "Borussia Dortmund", "Napoli", "Roma", "Ajax", "Benfica", "Porto", "Newcastle", "Everton", "Bayer Leverkusen", "Sevilla", "Valencia", "Lazio", "Atalanta", "Monaco", "Lyon", "Marseille", "Sporting", "Aston Villa", "Leicester", "West Ham", "Fiorentina", "Villarreal"]:
    tryadd("allamal-" + c, "Flest mål för " + c + " (alla tävlingar)", C("gT:%d" % T[c]).most_common(11), "mål", NOTE)
for c in ["Arsenal", "Juventus", "Inter", "Paris Saint-Germain", "Borussia Dortmund", "Ajax", "Benfica", "Porto", "Sevilla", "Lazio", "Atalanta", "Newcastle", "Everton", "Valencia", "Bayer Leverkusen", "Aston Villa", "Monaco", "Lyon", "Marseille", "Sporting", "Fiorentina", "Villarreal", "Leicester", "West Ham"]:
    tryadd("matcher-" + c, "Flest matcher för " + c + " (alla tävlingar)", C("apT:%d" % T[c]).most_common(11), "matcher", NOTE)
for c in ["Juventus", "Inter", "Napoli", "Roma", "Atlético Madrid", "Ajax", "Benfica", "Porto", "Sevilla", "Lazio", "Atalanta", "Newcastle", "Everton", "Bayer Leverkusen", "Valencia", "Aston Villa", "Monaco", "Lyon", "Marseille", "Sporting", "Fiorentina", "Villarreal", "Leicester", "West Ham"]:
    tryadd("assist-" + c, "Flest assist för " + c + " (alla tävlingar)", C("aT:%d" % T[c]).most_common(11), "assist", NOTE)
for c in ["Liverpool", "Bayern München", "Juventus", "Inter", "Arsenal", "Manchester City", "Atlético Madrid", "Borussia Dortmund", "Tottenham", "Napoli", "Roma", "Ajax", "Porto", "Benfica", "Sevilla", "Lyon", "Monaco", "Bayer Leverkusen", "Valencia", "Villarreal", "Sporting", "Lazio", "Marseille"]:
    tryadd("clmal-" + c, "Flest Champions League-mål för " + c, C("gCL:%d" % T[c]).most_common(11), "mål", NOTE)
for c in ["Real Madrid", "Bayern München", "Liverpool", "Manchester United", "Juventus", "Paris Saint-Germain", "Arsenal", "Atlético Madrid", "Inter", "AC Milan", "Borussia Dortmund", "Tottenham", "Ajax", "Porto", "Benfica"]:
    tryadd("classist-" + c, "Flest Champions League-assist för " + c, C("aCL:%d" % T[c]).most_common(11), "assist", NOTE)
for c in ["Arsenal", "Chelsea", "Juventus", "Lazio", "Atalanta", "Fiorentina", "Bayer Leverkusen", "Sevilla", "Valencia", "Villarreal", "Newcastle", "Everton", "Aston Villa", "West Ham", "Leicester", "Inter", "AC Milan", "Roma", "Napoli", "Tottenham", "Borussia Dortmund"]:
    k, ln = LIG[c]
    tryadd("ligamal-" + c, "Flest ligamål för %s (%s)" % (c, ln), C("g%s:%d" % (k, T[c])).most_common(11), "mål", NOTE)
for k, n in [("ES1", "La Liga"), ("IT1", "Serie A"), ("L1", "Bundesliga"), ("FR1", "Ligue 1")]:
    tryadd("liga-gul-" + k, "Flest gula kort i " + n, C("y:" + k).most_common(11), "gula kort", NOTE)
    tryadd("liga-rod-" + k, "Flest röda kort i " + n, C("r:" + k).most_common(11), "röda kort", NOTE)
    tryadd("liga-app-" + k, "Flest matcher i " + n, C("ap:" + k).most_common(11), "matcher", NOTE)
    tryadd("liga-ass-" + k, "Flest assist i " + n, C("a:" + k).most_common(11), "assist", NOTE)
tryadd("liga-rod-GB1", "Flest röda kort i Premier League", C("r:GB1").most_common(11), "röda kort", NOTE)
tryadd("liga-app-GB1", "Flest matcher i Premier League", C("ap:GB1").most_common(11), "matcher", NOTE)
tryadd("el-ass", "Flest assist i Europa League", C("a:EL").most_common(11), "assist", "Källa: Transfermarkt.")
tryadd("cl-ass", "Flest assist i Champions League", C("a:CL").most_common(11), "assist", "Källa: Transfermarkt.")
tryadd("cl-app", "Flest matcher i Champions League", C("ap:CL").most_common(11), "matcher", "Källa: Transfermarkt.")
tryadd("el-app", "Flest matcher i Europa League", C("ap:EL").most_common(11), "matcher", "Källa: Transfermarkt.")
MATES = [("zlatan", "Zlatan Ibrahimović"), ("neymar", "Neymar"), ("suarez", "Luis Suárez"), ("salah", "Mohamed Salah"), ("casillas", "Iker Casillas"), ("xavi", "Xavi"), ("pirlo", "Andrea Pirlo"), ("ribery", "Franck Ribéry"), ("pogba", "Paul Pogba"), ("busquets", "Sergio Busquets"), ("pique", "Gerard Piqué"), ("griezmann", "Antoine Griezmann"), ("kroos", "Toni Kroos"), ("bale", "Gareth Bale"), ("dimaria", "Ángel Di María"), ("aubameyang", "Pierre-Emerick Aubameyang"), ("giroud", "Olivier Giroud"), ("terry", "John Terry"), ("ferdinand", "Rio Ferdinand"), ("scholes", "Paul Scholes"), ("giggs", "Ryan Giggs"), ("alonso", "Xabi Alonso"), ("cavani", "Edinson Cavani"), ("courtois", "Thibaut Courtois"), ("vandijk", "Virgil van Dijk"), ("son", "Heung-min Son"), ("marcelo", "Marcelo"), ("alves", "Dani Alves"), ("higuain", "Gonzalo Higuaín"), ("robben", "Arjen Robben"), ("ronaldinho", "Ronaldinho"), ("puyol", "Carles Puyol"), ("torres", "Fernando Torres"), ("silva", "David Silva"), ("kompany", "Vincent Kompany"), ("ozil", "Mesut Özil"), ("henderson", "Jordan Henderson"), ("firmino", "Roberto Firmino"), ("mane", "Sadio Mané"), ("reus", "Marco Reus"), ("lahm", "Philipp Lahm"), ("schweinsteiger", "Bastian Schweinsteiger"), ("raul", "Raúl"), ("casemiro", "Casemiro"), ("alexis", "Alexis Sánchez"), ("dzeko", "Edin Džeko"), ("dybala", "Paulo Dybala"), ("immobile", "Ciro Immobile"), ("haaland", "Erling Haaland"), ("kdb2", "Kevin De Bruyne")]
for qid, who in MATES:
    if qid == "kdb2" or who not in INV: continue
    try:
        tryadd("mate-" + qid, "Spelare som har spelat med " + who, tm(qid, None, who), "", "Rankat efter gemensamma matchminuter. " + NOTE)
    except Exception as e:
        SKIPPED.append("mate-" + qid + ": " + repr(e)[:80])
print("hoppade över:", len(SKIPPED)); [print("  -", x[:110]) for x in SKIPPED[:60]]
# Rensa bort omgång 3-listor med för få kända namn (nivån ska vara igenkännbar). Röda kort tas bort helt.
try:
    _P = json.load(open(SITE + "/players.json", encoding="utf-8")); _P = _P["players"] if isinstance(_P, dict) else _P
    _F = {p[0]: (p[3] if len(p) > 3 else 0) for p in _P}
    _n0 = len(Q)
    Q[:] = [q for i, q in enumerate(Q) if i < 94 or ("-rod-" not in q["id"] and sum(1 for e in q["l"] if _F.get(e[0], 0) >= 40) >= 4)]
    print("rensade bort", _n0 - len(Q), "listor med för få kända namn; kvar:", len(Q))
except FileNotFoundError:
    print("players.json hittades inte, ingen rensning")
json.dump({"built": __import__("time").strftime("%Y-%m"), "q": Q}, open(SITE + "/topp10.json", "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
print(len(Q), "frågor")
if "-v" in sys.argv:
    for q in Q: print("\n#", q["t"], "\n   ", ", ".join("%d %s%s" % (i + 1, e[1], " (%s)" % e[2] if q["u"] else "") for i, e in enumerate(q["l"])))

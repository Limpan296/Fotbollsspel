#!/usr/bin/env python3
"""
Bygger lpspelare.json till Lågprocenten, läget "Spelare": en känd spelare visas och man skriver en klubb han har spelat i.
Poängen (1-100) bygger på tre saker, och ju högre poäng desto svårare svar:
  - hur okänd klubben är (hur få kända spelare som har spelat där),
  - hur få matcher spelaren gjorde i klubben,
  - hur längesedan spelaren lämnade klubben.

Format: {"built","now","w":[vikter],"p":[[spelar-id,[[klubbindex,matcher,sista år,poäng],...]],...]}
Klubbindex är samma som i players.json (clubNames). Matcher -1 = okänt.

Användning: python3 build_lpspelare.py UT_MAPP --players players.json [--local TM_MAPP] [--minfame 40]
"""
import argparse, csv, collections, json, math, os, re, sys

ap = argparse.ArgumentParser()
ap.add_argument("out"); ap.add_argument("--players", required=True)
ap.add_argument("--local", default=os.environ.get("TM", "ds/tm/")); ap.add_argument("--minfame", type=int, default=100)
ap.add_argument("--now", type=int, default=2025)
a = ap.parse_args()
D = a.local.rstrip("/") + "/"
W_OBSC, W_FEW, W_OLD = 0.55, 0.25, 0.20
STRETCH = 1.35   # de flesta svar hamnar lågt, så skalan dras ut för att de mest okända ska kunna nå 100

PD = json.load(open(a.players, encoding="utf-8"))
CID = PD["clubIds"]; CNAME = PD["clubNames"]; PL = PD["players"]
cidx = {t: i for i, t in enumerate(CID)}
# ungdoms- och akademilag som slank igenom i players.json ska inte räknas som klubbar här
JUNK = re.compile(r"(jugend|\bjgd|junior|juvenil|cadete|infantil|youth|academy|academia|scuola|primavera|reserve|castilla|nachwuchs|\bU-?\d{1,2}\b|\bsub-?\d{2}\b|\bcantera\b|\bmini\b|jeugd|\bjug\b|\byou\b|\bfor\.|\bformação|\bfo\.|\bS\d{2}\b|\bJ\.?$|\bF\.$|\b(MS|ES|HS)$|\bjun\b|\bUniv\b\.?)", re.I)
BAD = {i for i, n in enumerate(CNAME) if JUNK.search(n)}
print("bortfiltrerade klubbnamn:", len(BAD), file=sys.stderr)

# klubbens kändhet = antal kända spelare (fame > 0) som har spelat där
cfame = collections.Counter()
for p in PL:
    if len(p) > 3:
        for c in p[2]: cfame[c] += 1
NMAX = 400.0
def obscurity(c):
    return 1.0 - min(1.0, math.log(1 + cfame[c]) / math.log(1 + NMAX))

CURATED = """
Zinedine Zidane|Ronaldo|Rivaldo|Raúl|Roberto Carlos|Cafu|Paolo Maldini|Alessandro Nesta|Fabio Cannavaro|Gianluigi Buffon|Alessandro Del Piero|Roberto Baggio|Pavel Nedvěd|Clarence Seedorf|Edgar Davids|Dennis Bergkamp|Patrick Kluivert|Ruud Gullit|Marco van Basten|Diego Maradona|Romário|Gabriel Batistuta|Hernán Crespo|Juan Román Riquelme|Javier Zanetti|Hristo Stoichkov|Luís Figo|Rui Costa|Deco|Eric Cantona|Thierry Henry|Patrick Vieira|Robert Pirès|David Trezeguet|Lilian Thuram|Claude Makélélé|Nicolas Anelka|Michael Owen|Steven Gerrard|Frank Lampard|John Terry|Rio Ferdinand|Ashley Cole|David Beckham|Wayne Rooney|Alan Shearer|Peter Schmeichel|Edwin van der Sar|Petr Čech|Iker Casillas|Oliver Kahn|Jens Lehmann|Manuel Neuer|Marc-André ter Stegen|Gianluigi Donnarumma|Thibaut Courtois|Alisson|Ederson|David de Gea|Hugo Lloris|Samuel Eto'o|Didier Drogba|Yaya Touré|Michael Essien|Jay-Jay Okocha|George Weah|Andriy Shevchenko|Zlatan Ibrahimović|Henrik Larsson|Freddie Ljungberg|Tomas Brolin|Martin Dahlin|Olof Mellberg|Alexander Isak|Dejan Kulusevski|Viktor Gyökeres|Victor Lindelöf|Emil Forsberg|Lionel Messi|Cristiano Ronaldo|Neymar|Kylian Mbappé|Erling Haaland|Harry Kane|Mohamed Salah|Kevin De Bruyne|Robert Lewandowski|Karim Benzema|Luka Modrić|Toni Kroos|Vinícius Júnior|Jude Bellingham|Lamine Yamal|Pedri|Rodri|Bukayo Saka|Phil Foden|Declan Rice|Bruno Fernandes|Marcus Rashford|Raheem Sterling|Jadon Sancho|Heung-min Son|Sadio Mané|Virgil van Dijk|Trent Alexander-Arnold|Antoine Griezmann|Ousmane Dembélé|N'Golo Kanté|Paul Pogba|Eden Hazard|Gareth Bale|Luis Suárez|Edinson Cavani|Sergio Agüero|Carlos Tevez|Ángel Di María|Paulo Dybala|Lautaro Martínez|Julián Álvarez|Casemiro|Gabriel Jesus|Philippe Coutinho|Roberto Firmino|Rafael Leão|Victor Osimhen|Khvicha Kvaratskhelia|Sergio Ramos|Gerard Piqué|Sergio Busquets|Jordi Alba|Dani Alves|Marcelo|Thiago Silva|Marquinhos|Raphaël Varane|Antonio Rüdiger|Joshua Kimmich|Thomas Müller|Leroy Sané|Serge Gnabry|İlkay Gündoğan|Marco Reus|Mats Hummels|Mario Götze|Mesut Özil|Bastian Schweinsteiger|Philipp Lahm|Arjen Robben|Franck Ribéry|Robin van Persie|Wesley Sneijder|Memphis Depay|Frenkie de Jong|Matthijs de Ligt|Romelu Lukaku|Jan Vertonghen|Dries Mertens|Cesc Fàbregas|David Silva|Juan Mata|Fernando Torres|David Villa|Xavi|Andrés Iniesta|Xabi Alonso|Santi Cazorla|Álvaro Morata|Jamie Vardy|Riyad Mahrez|Jack Grealish|Mason Mount|Kai Havertz|Timo Werner|Christian Pulisic|Gonzalo Higuaín|Mauro Icardi|Edin Džeko|Mario Mandžukić|Ivan Rakitić|Ivan Perišić|João Félix|Bernardo Silva|Rúben Dias|Diogo Jota|Pepe|Nani|Ricardo Quaresma|Hakan Çalhanoğlu|Dimitar Berbatov|Nemanja Vidić|Shinji Kagawa|Christian Eriksen|Pierre-Emerick Aubameyang|Alexandre Lacazette|Olivier Giroud|Kingsley Coman|Eduardo Camavinga|Samir Nasri|Ronaldinho|Kaká|Andrea Pirlo|Radamel Falcao|Javier Mascherano|Fernando Redondo|Gaizka Mendieta|Michael Ballack|Miroslav Klose|Lukas Podolski|Ruud van Nistelrooy|Roy Keane|Jaap Stam|Gary Neville|Nicolas Otamendi|Emiliano Martínez|Rodrigo De Paul|Enzo Fernández|Alexis Mac Allister|Moisés Caicedo|Cole Palmer|Joško Gvardiol|Martin Ødegaard|Federico Valverde|Rafael Marquez|Hernanes|Oscar|Willian|David Luiz|Fabinho|Thiago Alcântara|Isco|Marco Asensio|Daniel Carvajal|Alphonso Davies|Sandro Tonali|Nicolò Barella|Federico Chiesa|Ciro Immobile|Marco Verratti|Leonardo Bonucci|Giorgio Chiellini|Mario Balotelli|Antonio Cassano|Christian Vieri|Filippo Inzaghi
""".replace("\n", "").split("|")   # handplockade världsstjärnor (S/A-nivå) som alltid kommer med
import unicodedata
def norm(s):
    return "".join(c for c in unicodedata.normalize("NFD", s.lower()) if unicodedata.category(c) not in ("Mn", "Cf")).replace("'", "").strip()
byname = collections.defaultdict(list)
for p in PL: byname[norm(p[1])].append(p)
curated_ids, missing = set(), []
for n in CURATED:
    c = byname.get(norm(n), [])
    if not c: missing.append(n); continue
    best = max(c, key=lambda p: ((p[3] if len(p) > 3 else 0), len(p[2])))
    curated_ids.add(str(best[0]))
print("handplockade:", len(curated_ids), "hittades inte:", missing, file=sys.stderr)
sel = {str(p[0]): p for p in PL if (str(p[0]) in curated_ids) or (len(p) > 3 and p[3] >= a.minfame and len(p[2]) >= 2)}
print("valda spelare:", len(sel), file=sys.stderr)

apps = collections.defaultdict(float)            # (pid, klubbindex) -> matcher
lastseason = {}                                   # (pid, klubbindex) -> sista säsongens slutår
for r in csv.DictReader(open(D + "player_performances/player_performances.csv", encoding="utf-8")):
    pid = r["player_id"]
    if pid not in sel: continue
    ci = cidx.get(int(r["team_id"])) if r["team_id"] else None
    if ci is None: continue
    try: n = float(r["nb_on_pitch"] or 0)
    except Exception: n = 0
    apps[(pid, ci)] += n
    try:
        y = int(r["season_name"][-2:]); y = 2000 + y if y < 60 else 1900 + y
    except Exception: continue
    if y > lastseason.get((pid, ci), 0): lastseason[(pid, ci)] = y

left = {}                                         # (pid, klubbindex) -> senaste avgångsår
for r in csv.DictReader(open(D + "transfer_history/transfer_history.csv", encoding="utf-8")):
    pid = r["player_id"]
    if pid not in sel or not r["from_team_id"] or not r["transfer_date"]: continue
    ci = cidx.get(int(r["from_team_id"]))
    if ci is None: continue
    y = int(r["transfer_date"][:4])
    if y > left.get((pid, ci), 0): left[(pid, ci)] = y

def score(ci, ap_, last):
    few = 0.5 if ap_ < 0 else 1.0 - min(1.0, math.log(1 + ap_) / math.log(1 + 250))
    age = max(0, a.now - last) if last else 0
    old = min(1.0, age / 25.0)
    raw = W_OBSC * obscurity(ci) + W_FEW * few + W_OLD * old
    return max(1, min(100, int(round(raw * 100 * STRETCH))))

rows = []
for pid, p in sel.items():
    cl = []
    for ci in p[2]:
        if ci in BAD: continue
        n = apps.get((pid, ci))
        n = -1 if n is None else int(n)
        last = max(left.get((pid, ci), 0), lastseason.get((pid, ci), 0))
        if (pid, ci) not in left: last = 0 if lastseason.get((pid, ci), 0) >= a.now - 1 else last   # ingen avgång registrerad: räknas som nuvarande om säsongen är ny
        cl.append([ci, n, last, score(ci, n, last)])
    if len(cl) >= 2: rows.append([int(pid), cl])
rows.sort(key=lambda r: -(sel[str(r[0])][3] if len(sel[str(r[0])]) > 3 else 0))
json.dump({"built": __import__("time").strftime("%Y-%m"), "now": a.now, "w": [W_OBSC, W_FEW, W_OLD, STRETCH], "p": rows},
          open(os.path.join(a.out, "lpspelare.json"), "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
print("Skrev %d spelare, %d KB" % (len(rows), os.path.getsize(os.path.join(a.out, "lpspelare.json")) // 1024), file=sys.stderr)

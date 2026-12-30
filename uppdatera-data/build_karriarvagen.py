#!/usr/bin/env python3
"""
Bygger karriarvagen.json till Karriärvägen: en spelares klubbar visas en i taget i kronologisk ordning och man gissar vem det är.

Skriptet behöver ingen Transfermarkt-rådata. Det bygger på tre filer som andra steg redan har skapat:
  - kedja.json      klubbperioder per spelare (klubbindex, början, slut i månader sedan jan 1960), från övergångshistoriken.
                    Bara seniorklubbar ingår (lån räknas, ungdoms- och B-lag räknas inte).
  - players.json    namn, klubbnamn och "fame" (fjärde posten per spelare).
  - lpspelare.json  handplockade världsstjärnor (S/A-nivå) som redan används i Lågprocenten, läget Spelare.

Urval:
  - Känd: med i lpspelare.json, eller fame >= --minfame (standard 90).
  - Minst tre olika seniorklubbar, högst --maxclubs (standard 14).
  - Klubbarna ordnas efter när spelaren kom dit. En klubb som spelaren återvänder till (eller lånas ut från och tillbaka)
    visas bara första gången.
  - Tvetydiga klubblistor tas bort: finns det en annan spelare (fame >= --ambfame, standard 30) som har spelat i alla spelarens klubbar
    passar listan lika bra på honom, och då är spelaren inte med.

Format: {"built","minClubs","players":[[spelar-id,[klubbindex i players.json clubNames, i kronologisk ordning]],...]}

Användning: python3 build_karriarvagen.py UT_MAPP --players players.json --kedja kedja.json --lp lpspelare.json
"""
import argparse, collections, datetime, json, re, sys

ap = argparse.ArgumentParser()
ap.add_argument("out")
ap.add_argument("--players", required=True); ap.add_argument("--kedja", required=True); ap.add_argument("--lp", required=True)
ap.add_argument("--minfame", type=int, default=90); ap.add_argument("--ambfame", type=int, default=30)
ap.add_argument("--minclubs", type=int, default=3); ap.add_argument("--maxclubs", type=int, default=14)
a = ap.parse_args()

PD = json.load(open(a.players, encoding="utf-8"))
KD = json.load(open(a.kedja, encoding="utf-8"))
LP = json.load(open(a.lp, encoding="utf-8"))
NAMES = PD["clubNames"]
PL = {str(p[0]): p for p in PD["players"]}
fame = lambda pid: (PL[pid][3] if len(PL[pid]) > 3 else 0)
# ungdoms- och akademilag som ändå slank igenom ska inte visas som klubbar (samma mönster som i build_lpspelare.py)
JUNK = re.compile(r"(jugend|\bjgd|junior|juvenil|cadete|infantil|youth|academy|academia|scuola|primavera|reserve|castilla|nachwuchs|\bU-?\d{1,2}\b|\bsub-?\d{2}\b|\bcantera\b|\bmini\b|jeugd|\bjug\b)", re.I)


def career(pid):
    s = KD["s"][pid]
    stints = sorted((s[i + 1], s[i + 2], s[i]) for i in range(0, len(s), 3))   # (början, slut, klubb)
    out = []
    for _, _, c in stints:
        if c in out or JUNK.search(NAMES[c]): continue
        out.append(c)
    return out


C = {pid: career(pid) for pid in KD["s"] if pid in PL}
SETS = {pid: frozenset(v) for pid, v in C.items()}
HAVE = collections.defaultdict(set)   # klubb -> spelare som har spelat där
for pid, s in SETS.items():
    for c in s: HAVE[c].add(pid)


def rivals(pid):
    """Andra spelare som har spelat i alla pidens klubbar (och därför passar klubblistan lika bra)."""
    cand = None
    for c in SETS[pid]:
        cand = HAVE[c] if cand is None else cand & HAVE[c]
    return [q for q in cand if q != pid and fame(q) >= a.ambfame]


lp_ids = {str(x[0]) for x in LP["p"]}
known = [pid for pid in C if pid in lp_ids or fame(pid) >= a.minfame]
cand = [pid for pid in known if a.minclubs <= len(C[pid]) <= a.maxclubs]
amb = [pid for pid in cand if rivals(pid)]
amb_set = set(amb)
keep = sorted((pid for pid in cand if pid not in amb_set), key=lambda p: int(p))
print("kända spelare med klubbdata:", len(known), "| minst %d klubbar: %d" % (a.minclubs, len(cand)), "| tvetydiga bortplockade:", len(amb), "| kvar:", len(keep), file=sys.stderr)
print("tvetydiga (exempel):", ", ".join("%s~%s" % (PL[p][1], PL[rivals(p)[0]][1]) for p in amb[:8]), file=sys.stderr)
print("klubbar per spelare:", sorted(collections.Counter(min(len(C[p]), 12) for p in keep).items()), file=sys.stderr)
if len(keep) < 100: sys.exit("För få spelare (%d). Något är fel i indatafilerna." % len(keep))

out = {"built": datetime.date.today().strftime("%Y-%m"), "minClubs": a.minclubs, "players": [[int(p), C[p]] for p in keep]}
path = a.out.rstrip("/") + "/karriarvagen.json"
json.dump(out, open(path, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
print("skrev", path, file=sys.stderr)

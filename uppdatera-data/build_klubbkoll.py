#!/usr/bin/env python3
"""
Bygger klubbkoll.json till spelet Klubbkoll: flervalsfrågor om arenor och smeknamn ("Vilken klubb spelar på Anfield?").
Datan kommer från klubbar_data.py (handskriven, inget API). Även en läsbar klubbar.csv skrivs för granskning.

Användning: python3 build_klubbkoll.py UT_MAPP [--seed N]
"""
import argparse, collections, csv, json, os, random, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from klubbar_data import CLUBS

ap = argparse.ArgumentParser(); ap.add_argument("out"); ap.add_argument("--seed", type=int, default=20261216)
a = ap.parse_args()
rng = random.Random(a.seed)

C = [dict(n=n, land=land, tier=t, stad=stad, arena=ar, smek=sm) for n, land, t, stad, ar, sm in CLUBS]
arena_n = collections.Counter(x for c in C for x in c["arena"])
smek_n = collections.Counter(x for c in C for x in c["smek"])
for c in C: c["smek"] = [s for s in c["smek"] if smek_n[s] == 1]     # delade smeknamn används inte

def others(c, key=None, same_country=True, need=3):
    """3 andra klubbar, helst från samma land och likvärdig nivå."""
    pool = [o for o in C if o is not c and (key is None or o[key])]
    near = [o for o in pool if o["land"] == c["land"]] if same_country else []
    rest = [o for o in pool if o not in near and abs(o["tier"] - c["tier"]) <= 1]
    rng.shuffle(near); rng.shuffle(rest)
    near.sort(key=lambda o: abs(o["tier"] - c["tier"]))
    return (near + rest)[:need]

Q = []
def add(g, k, q, c, d, e, l):
    d = list(dict.fromkeys(d))
    if len(d) < 3 or c in d: return
    Q.append({"id": len(Q) + 1, "g": g, "k": k, "q": q, "c": c, "d": d[:3], "e": e, "l": l})

for c in C:
    l = c["tier"]; ar = c["arena"][0]
    if arena_n[ar] == 1:
        ds = [o["n"] for o in others(c)]
        add("arena", "arena-klubb", "Vilken klubb spelar på %s?" % ar, c["n"], ds, "%s spelar på %s i %s." % (c["n"], ar, c["stad"]), l)
    for s in c["smek"][:2]:
        ds = [o["n"] for o in others(c)]
        add("smeknamn", "smek-klubb", "Vilken klubb kallas \"%s\"?" % s, c["n"], ds, "%s kallas \"%s\"." % (c["n"], s), l)
    ds = [o["arena"][0] for o in others(c) if o["arena"][0] != ar and ar not in o["arena"]]
    add("arena", "klubb-arena", "Vilken arena spelar %s på?" % c["n"], ar, ds, "%s spelar på %s i %s." % (c["n"], ar, c["stad"]), l)
    if c["smek"]:
        pool = [o for o in others(c, "smek", need=8)]
        ds = [o["smek"][0] for o in pool if o["smek"][0] != c["smek"][0]]
        add("smeknamn", "klubb-smek", "Vilket smeknamn har %s?" % c["n"], c["smek"][0], ds, "%s kallas \"%s\"." % (c["n"], c["smek"][0]), l)

rng.shuffle(Q)
for i, q in enumerate(Q): q["id"] = i + 1
json.dump({"source": "Handskriven klubbdata (klubbar_data.py)", "built": __import__("time").strftime("%Y-%m"), "questions": Q},
          open(os.path.join(a.out, "klubbkoll.json"), "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
with open(os.path.join(a.out, "klubbar.csv"), "w", encoding="utf-8", newline="") as f:
    w = csv.writer(f); w.writerow(["klubb", "land", "nivå", "stad", "arena", "smeknamn"])
    for c in C: w.writerow([c["n"], c["land"], c["tier"], c["stad"], " / ".join(c["arena"]), " / ".join(c["smek"])])
cnt = collections.Counter((q["k"], q["l"]) for q in Q)
print("Skrev %d frågor från %d klubbar" % (len(Q), len(C)), dict(collections.Counter(q["k"] for q in Q)), "nivåer", dict(collections.Counter(q["l"] for q in Q)), file=sys.stderr)

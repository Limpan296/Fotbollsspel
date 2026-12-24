# Gemensamma uttag för Topp 10 (läser Transfermarkt-datan i ds/tm). Används av build_topp10.py.
import csv, json, collections, pickle, os
D = os.environ.get("TM", "ds/tm/")
SITE = os.environ.get("SITE", "fotbollsspelen")
PJ = json.load(open(SITE + "/players.json"))
NAME = {p[0]: p[1] for p in PJ["players"]}
CACHE = os.environ.get("T10CACHE", "/tmp/t10cache.pkl")

def load():
    if os.path.exists(CACHE): return pickle.load(open(CACHE, "rb"))
    nat_teams = set()
    nat = collections.defaultdict(lambda: [0, 0])    # pid -> {team: (matches, goals)}
    natd = {}
    for r in csv.DictReader(open(D + "player_national_performances/player_national_performances.csv", encoding="utf-8")):
        nat_teams.add(int(r["team_id"]))
        natd[(int(r["player_id"]), int(r["team_id"]))] = (int(float(r["matches"] or 0)), int(float(r["goals"] or 0)))
    tn = {}
    perf = collections.defaultdict(list)             # (team,season) -> [(pid, minutes, apps)]
    st = collections.defaultdict(collections.Counter)  # stat key -> {pid: n}
    for r in csv.DictReader(open(D + "player_performances/player_performances.csv", encoding="utf-8")):
        tid = int(r["team_id"])
        if tid in nat_teams: continue
        try:
            pid = int(r["player_id"]); mi = int(float(r["minutes_played"] or 0)); ap = int(float(r["nb_on_pitch"] or 0))
            g = int(float(r["goals"] or 0)); a = int(float(r["assists"] or 0))
            y = int(float(r["yellow_cards"] or 0)); rd = int(float(r["direct_red_cards"] or 0)) + int(float(r["second_yellow_cards"] or 0))
            pg = int(float(r["penalty_goals"] or 0))
        except Exception: continue
        perf[(tid, r["season_name"])].append((pid, mi, ap)); tn[tid] = r["team_name"]
        c = r["competition_id"]
        st["g:" + c][pid] += g; st["a:" + c][pid] += a; st["y:" + c][pid] += y; st["r:" + c][pid] += rd; st["pg:" + c][pid] += pg
        st["ap:" + c][pid] += ap
        if c in ("CL", "GB1", "ES1", "IT1", "L1"): st["g%s:%d" % (c, tid)][pid] += g; st["a%s:%d" % (c, tid)][pid] += a
        st["gT:" + str(tid)][pid] += g; st["aT:" + str(tid)][pid] += a; st["apT:" + str(tid)][pid] += ap
        st["comp:" + c][r["competition_name"]] += 1
    mv = collections.defaultdict(float)
    for r in csv.DictReader(open(D + "player_market_value/player_market_value.csv", encoding="utf-8")):
        try: v = float(r["value"]); p = int(r["player_id"])
        except Exception: continue
        if v > mv[p]: mv[p] = v
    fees = []
    for r in csv.DictReader(open(D + "transfer_history/transfer_history.csv", encoding="utf-8")):
        try: f = float(r["transfer_fee"] or 0)
        except Exception: continue
        if f >= 20e6: fees.append((f, int(r["player_id"]), r["from_team_name"], r["to_team_name"], r["season_name"]))
    agg = {}
    for key, L in perf.items():   # summera alla tävlingar per spelare och lagsäsong
        m = collections.Counter()
        for pid, mi, ap in L: m[pid] += mi
        agg[key] = dict(m)
    perf = agg
    obj = dict(perf=dict(perf), st={k: dict(v) for k, v in st.items()}, mv=dict(mv), fees=fees, natd=natd, nat_teams=nat_teams, tn=tn)
    pickle.dump(obj, open(CACHE, "wb")); return obj

def teammates_in(O, pid, teams=None):
    c = collections.Counter()
    for (tid, season), L in O["perf"].items():
        if teams and tid not in teams: continue
        m0 = L.get(pid, 0)
        if m0 <= 0: continue
        for p, mi in L.items():
            if p != pid and mi > 0: c[p] += min(m0, mi)
    return c
def top(counter, n=12): return counter.most_common(n) if isinstance(counter, collections.Counter) else collections.Counter(counter).most_common(n)

def show(O, title, items, n=11):
    print("\n##", title)
    for i, (p, v) in enumerate(items[:n]):
        print(" %2d %-28s %-10s mv=%s%s" % (i + 1, NAME.get(p, "??%s" % p), v, int(O["mv"].get(p, 0) / 1e6), "" if p in NAME else "  <-- SAKNAS i players.json"))

INV = {}
for _id, _n in NAME.items(): INV.setdefault(_n, _id)

def gate(O, items, minmv=15e6):
    """(lägsta marknadsvärde i topp 10, delad 10:e plats, saknas i players.json)"""
    t = items[:10]
    lo = min(O["mv"].get(p, 0) for p, v in t)
    tie = len(items) > 10 and items[10][1] == items[9][1]
    miss = [p for p, v in t if p not in NAME]
    return lo, tie, miss

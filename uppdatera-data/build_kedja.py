#!/usr/bin/env python3
"""
Bygger kedja.json till Spelarkedjan: vilka spelare som har spelat i samma klubb samtidigt.

Datasetets egen lagkamratlista är för tunn (Zlatan har bara 6 lagkamrater där). I stället räknas perioder ut ur övergångshistoriken:
en spelare hör till en klubb från det datum han kom tills han lämnade. Två spelare "har spelat med varandra" om deras perioder i samma
klubb överlappar minst 6 månader. Bara seniorklubbar (A-lag, lån räknas) ingår, inte ungdoms- eller B-lag och inte landslag.

Användning:
  python3 build_kedja.py players.json [utmapp] --local DIR
"""
import csv, json, os, sys, collections, datetime

FILES = {"transfers": "transfer_history/transfer_history.csv", "values": "player_market_value/player_market_value.csv",
         "national": "player_national_performances/player_national_performances.csv"}
MIN_PEAK, MIN_CAPS, START_N, START_MIN_MATES, MIN_MONTHS = 1e6, 40, 100, 50, 6


def rd(local, k): return csv.DictReader(open(os.path.join(local, FILES[k]), encoding="utf-8"))
def mo(s): return (int(s[:4]) - 1960) * 12 + int(s[5:7]) - 1


def main():
    a = sys.argv[1:]
    local = a[a.index("--local") + 1]; del a[a.index("--local"):a.index("--local") + 2]
    PJ = json.load(open(a[0], encoding="utf-8")); out_dir = a[1] if len(a) > 1 else "."
    cids = [str(c) for c in PJ["clubIds"]]; cidx = {c: i for i, c in enumerate(cids)}
    pcl = {str(p[0]): {cids[i] for i in p[2]} for p in PJ["players"]}; name = {str(p[0]): p[1] for p in PJ["players"]}
    peak = collections.defaultdict(float)
    for r in rd(local, "values"):
        if r["player_id"] in pcl:
            try: v = float(r["value"])
            except ValueError: continue
            if v > peak[r["player_id"]]: peak[r["player_id"]] = v
    caps = collections.defaultdict(int)
    for r in rd(local, "national"):
        if r["player_id"] in pcl: caps[r["player_id"]] = max(caps[r["player_id"]], int(r["matches"] or 0))
    ev = collections.defaultdict(list)
    for r in rd(local, "transfers"):
        p = r["player_id"]
        if p in pcl and r["transfer_date"]: ev[p].append((r["transfer_date"], r["from_team_id"], r["to_team_id"]))
    now = mo(datetime.date.today().isoformat()); S = {}
    for p, e in ev.items():
        if peak[p] < MIN_PEAK and caps[p] < MIN_CAPS: continue
        e.sort(); out = []; open_ = {}
        for dt, f, t in e:
            m = mo(dt)
            if f in open_: out.append((f, open_.pop(f), m))
            if t in pcl[p]: open_[t] = m
        for t, s in open_.items(): out.append((t, s, now))
        flat = []
        for t, s, e2 in sorted(out, key=lambda x: x[1]):
            if t in pcl[p] and e2 - s >= 1: flat += [cidx[t], s, e2]
        if flat: S[p] = flat
    by = collections.defaultdict(list)
    for p, f in S.items():
        for i in range(0, len(f), 3): by[f[i]].append((p, f[i + 1], f[i + 2]))
    def mates(p):
        out = set(); f = S[p]
        for i in range(0, len(f), 3):
            for q, s2, e2 in by[f[i]]:
                if q != p and min(f[i + 2], e2) - max(f[i + 1], s2) >= MIN_MONTHS: out.add(q)
        return out
    fame = lambda p: min(peak[p] / 1e6, 150) + 0.5 * caps[p]
    start = []
    for p in sorted(S, key=lambda p: -fame(p))[:400]:
        if len(mates(p)) >= START_MIN_MATES: start.append(int(p))
        if len(start) >= START_N: break
    kp = os.path.join(out_dir, "kanda.json")   # de välkända namnen från Bokstavsjakten får också vara startnamn
    if os.path.exists(kp):
        for w in json.load(open(kp, encoding="utf-8"))["words"]:
            q = str(w[1])
            if q in S and int(q) not in start and len(mates(q)) >= 40: start.append(int(q))
    data = {"built": datetime.date.today().isoformat(), "minMonths": MIN_MONTHS, "start": start, "s": {p: f for p, f in S.items()},
            "note": "s: spelar-id -> [klubbindex, början, slut, ...] i månader sedan jan 1960; klubbindex = plats i players.json clubNames"}
    os.makedirs(out_dir, exist_ok=True); path = os.path.join(out_dir, "kedja.json")
    json.dump(data, open(path, "w", encoding="utf-8"), separators=(",", ":"))
    print("spelare:", len(S), "| startnamn:", len(start), "| fil:", round(os.path.getsize(path) / 1e6, 2), "MB")
    print([name[str(p)] for p in start[:25]])


if __name__ == "__main__":
    main()

#!/usr/bin/env python3
"""
Bygger vemarjag.json (ny version med blandade ledtrådar) för "Vem är jag?".

Samma datakälla som övrigt (github.com/salimt/football-datasets, Transfermarkt), men många fler typer av ledtrådar:
födelseort, seniordebut, lagkamrater, utlåningar, ligor, Champions League, mål/assist/nollor sedan 2000, bästa ligasäsong,
röda kort, marknadsvärde, landslagsdebut, avslut. Ledtråd 1 (10 p) är en svårare uppgift, ledtråd 5 (2 p) nästan en gåva.
Varje fråga kontrolleras mot hela datasetet så att bara en spelare passar på samtliga fem ledtrådar.

Användning:
  python3 build_vemarjag2.py players.json [utmapp] --local DIR
    DIR = mapp med datalake/transfermarkt-filerna (player_profiles/... osv)
"""
import csv, json, os, re, sys, collections, datetime, random

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from build_vemarjag import SV, POS, FOOT, NOT_A_CLUB, ELITE, BIG_NATIONS, EASY_N, MEDIUM_N, sv, first_nat, lst, floor_to

FILES = {
    "profiles": "player_profiles/player_profiles.csv", "national": "player_national_performances/player_national_performances.csv",
    "details": "team_details/team_details.csv", "transfers": "transfer_history/transfer_history.csv",
    "values": "player_market_value/player_market_value.csv", "perf": "player_performances/player_performances.csv",
    "mates": "player_teammates_played_with/player_teammates_played_with.csv",
}
POOL_PLAYERS = 1000      # antal spelare som får frågor
VARIANTS = 2             # frågor per spelare (olika ledtrådar)
MIN_PEAK_VALUE, MIN_CAPS = 25e6, 70
LEAGUES = {"GB1": "Premier League", "ES1": "La Liga", "IT1": "Serie A", "L1": "Bundesliga", "FR1": "Ligue 1", "NL1": "Eredivisie",
           "PO1": "Primeira Liga", "TR1": "Süper Lig", "SC1": "skotska Premiership", "MLS1": "MLS", "BE1": "belgiska ligan", "SE1": "Allsvenskan",
           "DK1": "danska Superligan", "RU1": "ryska Premier League", "GR1": "grekiska ligan", "A1": "österrikiska Bundesliga", "SA1": "Saudi Pro League", "BRA1": "brasilianska Série A"}
LEAGUE_GOAL_IDS = set(LEAGUES) | {"AR1N", "JAP1", "UKR1"}


def path(local, key): return os.path.join(local, FILES[key])
def rd(local, key): return csv.DictReader(open(path(local, key), encoding="utf-8"))
def fl(x):
    try: return float(x)
    except (TypeError, ValueError): return 0.0
def season_year(s):   # "08/09" -> 2008
    y = int(s[:2]); return 1900 + y if y > 60 else 2000 + y


def main():
    a = sys.argv[1:]
    local = a[a.index("--local") + 1]; del a[a.index("--local"):a.index("--local") + 2]
    PJ = json.load(open(a[0], encoding="utf-8")); out_dir = a[1] if len(a) > 1 else "."
    club_ids = [str(c) for c in PJ["clubIds"]]; cname = dict(zip(club_ids, PJ["clubNames"]))
    pclubs = {str(p[0]): {club_ids[i] for i in p[2]} for p in PJ["players"]}; pname = {str(p[0]): p[1] for p in PJ["players"]}
    ccountry = {r["club_id"]: r["country_name"] for r in rd(local, "details") if r["country_name"]}

    prof = {}
    for r in rd(local, "profiles"):
        if r["player_id"] in pclubs and not r["date_of_death"]: prof[r["player_id"]] = r
    peak = collections.defaultdict(float)
    for r in rd(local, "values"):
        if r["player_id"] in prof:
            v = fl(r["value"])
            if v > peak[r["player_id"]]: peak[r["player_id"]] = v
    nat = collections.defaultdict(list)
    for r in rd(local, "national"):
        if r["player_id"] in prof: nat[r["player_id"]].append((r["team_id"], int(r["matches"] or 0), int(r["goals"] or 0), (r["debut"] or "")[:4]))
    votes = collections.defaultdict(collections.Counter)
    for pid, rows in nat.items():
        c = first_nat(prof[pid]["citizenship"])
        if c: votes[max(rows, key=lambda x: x[1])[0]][c] += 1
    team_country = {t: v.most_common(1)[0][0] for t, v in votes.items() if sum(v.values()) >= 3}

    def caps(pid):
        best = (0, 0, None, "")
        cits = [x.strip() for x in re.split(r"\s{2,}", prof[pid]["citizenship"] or "") if x.strip()]
        for t, m, g, d in nat.get(pid, []):
            if team_country.get(t) in cits and m > best[0]: best = (m, g, team_country[t], d)
        return best

    last_club, retire_year, loans, maxfee = {}, {}, collections.defaultdict(set), collections.defaultdict(float)
    for r in rd(local, "transfers"):
        pid = r["player_id"]
        if pid not in prof: continue
        d = r["transfer_date"] or ""
        for side in ("to", "from"):
            t = r[side + "_team_id"]
            if t in pclubs[pid] and (pid not in last_club or d >= last_club[pid][0]): last_club[pid] = (d, t)
        if r["to_team_id"] == "123" and d: retire_year[pid] = max(retire_year.get(pid, 0), int(d[:4]))
        if r["transfer_type"] == "Loan" and r["to_team_id"] in pclubs[pid]: loans[pid].add(r["to_team_id"])
        if r["transfer_type"] == "Transfer": maxfee[pid] = max(maxfee[pid], fl(r["transfer_fee"]))

    # prestationer sedan 2000/01
    P = collections.defaultdict(lambda: {"g": 0, "a": 0, "red": 0, "cs": 0, "cl": 0, "leagues": set(), "first": None, "sg": collections.Counter()})
    for r in rd(local, "perf"):
        pid = r["player_id"]
        if pid not in prof: continue
        x = P[pid]; cid = r["competition_id"]
        g = int(fl(r["goals"])); x["g"] += g; x["a"] += int(fl(r["assists"])); x["red"] += int(fl(r["direct_red_cards"])) + int(fl(r["second_yellow_cards"]))
        x["cs"] += int(fl(r["clean_sheets"]))
        if cid == "CL": x["cl"] += int(fl(r["nb_on_pitch"]))
        if cid in LEAGUES and int(fl(r["nb_on_pitch"])) >= 5: x["leagues"].add(cid)
        if cid in LEAGUE_GOAL_IDS: x["sg"][r["season_name"]] += g
        if r["team_id"] in pclubs[pid]:
            s = r["season_name"]
            if x["first"] is None or season_year(s) < season_year(x["first"]): x["first"] = s

    F = {}
    for pid, r in prof.items():
        pos = POS.get(r["position"]); nation = first_nat(r["citizenship"])
        if not pos or not r["date_of_birth"] or not sv(nation): continue
        cur = r["current_club_id"]; retired = cur == "123" or cur in NOT_A_CLUB
        if retired or cur not in pclubs[pid]:
            lc = last_club.get(pid); cur_club = lc[1] if lc else None
        else: cur_club = cur
        if not cur_club: continue
        m, g, cn, debut = caps(pid); h = fl(r["height"]); x = P.get(pid)
        place = (r["place_of_birth"] or "").strip()
        F[pid] = {"id": int(pid), "name": pname[pid], "nation": nation, "birth": r["country_of_birth"] if sv(r["country_of_birth"]) else None,
                  "place": place if 2 < len(place) < 24 and not re.search(r"[\d(]", place) else "", "year": int(r["date_of_birth"][:4]),
                  "pos": r["position"], "foot": r["foot"] if r["foot"] in FOOT else None, "h": int(h * 100) if 1 < h < 2.3 else (int(h) if 150 < h < 230 else 0),
                  "clubs": pclubs[pid], "n": len(pclubs[pid]), "cur": cur_club, "ret": retired, "caps": m, "ngoals": g, "capsOf": cn, "ndebut": debut,
                  "countries": {ccountry[c] for c in pclubs[pid] if c in ccountry}, "peak": peak.get(pid, 0) / 1e6,
                  "g": x["g"] if x else 0, "a": x["a"] if x else 0, "red": x["red"] if x else 0, "cs": x["cs"] if x else 0, "cl": x["cl"] if x else 0,
                  "leagues": x["leagues"] if x else set(), "first": x["first"] if x else None, "sg": x["sg"] if x else {},
                  "loans": loans.get(pid, set()), "fee": maxfee.get(pid, 0) / 1e6, "retyear": retire_year.get(pid, 0) if retired else 0, "mates": set()}
    print("Spelare:", len(F))

    fame = {}
    for pid, f in F.items():
        f["elite"] = len({c for c in f["clubs"] if int(c) in ELITE})
        fame[pid] = min(f["peak"], 150) + 12 * f["elite"] + f["caps"] * (0.25 if f["nation"] in BIG_NATIONS else 0.06) + (25 if f["nation"] == "Sweden" else 0)
    cand = [p for p, f in F.items() if f["peak"] >= 15 or f["caps"] >= MIN_CAPS or (f["elite"] >= 2 and f["caps"] >= 40)]
    cand.sort(key=lambda p: -fame[p]); cand = cand[:POOL_PLAYERS]
    famous = {p: i for i, p in enumerate(sorted(F, key=lambda p: -fame[p])[:500])}   # rang bland de 500 mest kända
    superfam = {p for p, i in famous.items() if i < 120}
    for r in rd(local, "mates"):
        p, t = r["player_id"], r["teammate_player_id"]
        if p in F and t in famous and t != p: F[p]["mates"].add(t)

    club_pop = collections.Counter(c for f in F.values() for c in f["clubs"])
    by_club = collections.defaultdict(set)
    for pid, f in F.items():
        for c in f["clubs"]: by_club[c].add(pid)
    people = list(F.values())

    def tense(f, a, b): return b if f["ret"] else a
    def fmt_h(h): v = floor_to(h, 5); return "%d,%02d" % (v // 100, v % 100)
    def thr(n, steps):
        for s in steps:
            if n >= s[0]: return floor_to(n, s[1])
        return 0

    # --- ledtrådsgeneratorer: f -> (typ, svårighet, text, predikat) eller None ---
    def g_place(f, rng):
        if not f["place"]: return None
        y, pl = f["year"], f["place"]
        return ("place", "hard", "Jag föddes i %s år %d." % (pl, y), lambda o: o["year"] == y and o["place"] == pl)
    def g_debut(f, rng):
        if not f["first"] or f["year"] < 1986: return None
        s = f["first"]; yr = season_year(s)
        if yr - f["year"] > 24: return None
        return ("debut", "hard", "Jag gjorde min seniordebut säsongen %s i %s." % (s, cname[f["cur"]].strip()) if False else "Jag gjorde min seniordebut i klubbfotbollen säsongen %s." % s, lambda o: o["first"] == s)
    def g_mates(f, rng):
        m = sorted(f["mates"], key=lambda t: famous[t])
        if len(m) < 2: return None
        pick = m[:6]; rng.shuffle(pick); pick = pick[:2]
        names = [F[t]["name"] for t in pick]; ps = set(pick)
        return ("mates", "hard", "Jag har spelat tillsammans med %s." % lst(names), lambda o: ps <= o["mates"])
    def g_retire(f, rng):
        if not f["retyear"] or f["retyear"] < 2000: return None
        y = f["retyear"]; return ("retire", "hard", "Jag lade av med fotbollen %d." % y, lambda o: o["retyear"] == y)
    def g_fee(f, rng):
        t = thr(f["fee"], [(100, 10), (50, 10), (20, 5), (8, 2)])
        if not t: return None
        return ("fee", "hard", "Min dyraste övergång kostade minst %d miljoner euro." % t, lambda o: o["fee"] >= t)
    def g_bestseason(f, rng):
        if not f["sg"]: return None
        s, v = max(f["sg"].items(), key=lambda kv: kv[1]); t = thr(v, [(20, 5), (12, 2), (8, 1)])
        if not t or f["pos"] == "Goalkeeper": return None
        return ("season", "hard", "Säsongen %s gjorde jag minst %d mål i ligan." % (s, t), lambda o: o["sg"].get(s, 0) >= t)
    def g_loan(f, rng):
        if not f["loans"]: return None
        l = sorted(f["loans"], key=lambda c: -club_pop[c])[:2]; ls = set(l)
        return ("loan", "hard", "Jag har varit utlånad till %s." % lst([cname[c].strip() for c in l]), lambda o: ls <= o["loans"])
    def g_natdebut(f, rng):
        if not f["ndebut"] or f["caps"] < 15: return None
        y = f["ndebut"]; has = f["ngoals"] >= 5; t = floor_to(f["ngoals"], 5) if f["ngoals"] >= 10 else f["ngoals"]
        txt = "Jag debuterade i landslaget %s%s." % (y, (" och har gjort minst %d landslagsmål" % t) if has else "")
        return ("natdebut", "hard", txt, lambda o: o["ndebut"] == y and (not has or o["ngoals"] >= t))
    def g_leagues(f, rng):
        l = sorted(f["leagues"]); 
        if len(l) < 2: return None
        rng.shuffle(l); l = l[:3]; ls = set(l)
        return ("leagues", "mid", "Jag har spelat i %s." % lst([LEAGUES[x] for x in l]), lambda o: ls <= o["leagues"])
    def g_cl(f, rng):
        t = thr(f["cl"], [(100, 25), (50, 10), (20, 5), (6, 2)])
        if not t: return None
        return ("cl", "mid", "Jag har spelat minst %d matcher i Champions League." % t, lambda o: o["cl"] >= t)
    def g_goals(f, rng):
        if f["pos"] == "Goalkeeper":
            t = thr(f["cs"], [(200, 50), (100, 25), (40, 10)])
            return ("cs", "mid", "Sedan år 2000 har jag hållit minst %d nollor." % t, lambda o: o["cs"] >= t) if t else None
        t = thr(f["g"], [(300, 50), (150, 25), (60, 10), (25, 5)])
        if not t: return None
        return ("goals", "mid", "Sedan år 2000 har jag gjort minst %d mål i klubbfotbollen." % t, lambda o: o["g"] >= t)
    def g_assists(f, rng):
        t = thr(f["a"], [(100, 25), (50, 10), (25, 5)])
        if not t or f["pos"] == "Goalkeeper": return None
        return ("assists", "mid", "Sedan år 2000 har jag gjort minst %d assist i klubbfotbollen." % t, lambda o: o["a"] >= t)
    def g_peak(f, rng):
        t = thr(f["peak"], [(100, 10), (50, 10), (25, 5), (10, 5)])
        if not t: return None
        return ("peak", "mid", "Mitt högsta marknadsvärde var minst %d miljoner euro." % t, lambda o: o["peak"] >= t)
    def g_red(f, rng):
        if f["red"] < 5: return None
        t = f["red"] if f["red"] < 10 else floor_to(f["red"], 5)
        return ("red", "mid", "Sedan år 2000 har jag fått minst %d röda kort." % t, lambda o: o["red"] >= t)
    def g_posfoot(f, rng):
        bits = ["%s som %s" % (tense(f, "spelar", "spelade"), POS[f["pos"]])]
        if f["foot"]: bits.append(tense(f, "är ", "var ") + FOOT[f["foot"]])
        h = 0
        if f["h"]: h = floor_to(f["h"], 5); bits.append(("är " if not f["ret"] else "var ") + "över %s m lång" % fmt_h(f["h"]))
        txt = "Jag " + (bits[0] + (", " + " och ".join(bits[1:]) if len(bits) > 1 else ""))
        pos, foot = f["pos"], f["foot"]
        return ("posfoot", "mid", txt + ".", lambda o: o["pos"] == pos and (not foot or o["foot"] == foot) and (not h or o["h"] >= h))
    def g_countries(f, rng):
        c = sorted(f["countries"])
        if len(c) < 2 or not all(sv(x) for x in c[:4]): return None
        shown = c[:4]; ss = set(shown)
        return ("countries", "mid", "Jag har %sspelat i %s." % ("bland annat " if len(c) > len(shown) else "", lst([sv(x) for x in shown])), lambda o: ss <= o["countries"])
    def g_nclubs(f, rng):
        if f["n"] < 2: return None
        n = f["n"]; return ("nclubs", "mid", "Jag har representerat %d olika klubbar i seniorfotbollen." % n, lambda o: o["n"] == n)
    def g_year(f, rng):
        y = f["year"]; return ("year", "mid", "Jag är född %d." % y, lambda o: o["year"] == y)

    HARD = [g_place, g_debut, g_mates, g_retire, g_fee, g_bestseason, g_loan, g_natdebut]
    MID = [g_leagues, g_cl, g_goals, g_assists, g_peak, g_red, g_countries, g_nclubs]
    ORDER = {"place": 0, "debut": 1, "retire": 2, "season": 3, "loan": 4, "mates": 5, "natdebut": 6, "fee": 7}   # mest selektiv först

    def final_clue(f, rng, with_mates):
        """Ledtråd 5: nästan en gåva. Land, nuvarande/senaste klubb, landskamper och ev. kända lagkamrater."""
        loc = ("Jag är född i " + sv(f["birth"])) if f["birth"] else ("Jag har medborgarskap i " + sv(f["nation"]))
        parts = ["%s och min %s klubb %s %s." % (loc, "senaste" if f["ret"] else "nuvarande", "var" if f["ret"] else "är", cname[f["cur"]].strip())]
        has_caps = bool(f["caps"] >= 20 and f["capsOf"] and sv(f["capsOf"])); preds = []
        birth, nation, cur = f["birth"], f["nation"], f["cur"]
        preds.append(lambda o: (o["birth"] == birth if birth else o["nation"] == nation) and o["cur"] == cur)
        if has_caps:
            t = floor_to(f["caps"], 10); co = f["capsOf"]
            parts.append("Jag har gjort minst %d landskamper för %s." % (t, sv(co))); preds.append(lambda o: o["caps"] >= t and o["capsOf"] == co)
        if with_mates:
            m = sorted(f["mates"] & superfam, key=lambda t: famous[t])[:4]
            if len(m) >= 2:
                rng.shuffle(m); m = m[:2]; ms = set(m)
                parts.append("Bland mina lagkamrater har %s varit." % lst([F[t]["name"] for t in m])); preds.append(lambda o: ms <= o["mates"])
        return " ".join(parts), (lambda o: all(p(o) for p in preds))

    def build(pid, rng, used_c1):
        f = F[pid]
        hard = [g for g in (gen(f, rng) for gen in HARD) if g]; mid = [g for g in (gen(f, rng) for gen in MID) if g]
        pf = g_posfoot(f, rng); yr = g_year(f, rng)
        pool_h = [g for g in hard if g[0] not in used_c1]
        c1 = None
        if pool_h and rng.random() < 0.7: c1 = rng.choice(pool_h)
        else:
            m1 = [g for g in mid if g[0] in ("cl", "goals", "assists", "peak", "leagues", "cs") and g[0] not in used_c1]
            c1 = rng.choice(m1) if m1 else (rng.choice(pool_h) if pool_h else None)
        if not c1: return None
        rest_h = [g for g in hard if g[0] != c1[0]]; rest_m = [g for g in mid if g[0] != c1[0]]
        c2 = rng.choice(rest_h + rest_m) if (rest_h or rest_m) and rng.random() < 0.8 else None
        c2 = c2 or pf
        rest = [g for g in mid + [pf, yr] if g[0] not in (c1[0], c2[0])]
        c3 = rng.choice(rest) if rest else yr
        if c3[0] == c2[0] or c3[0] == c1[0]: return None
        text5, pred5 = final_clue(f, rng, with_mates=rng.random() < 0.5)
        three = sorted([c1, c2, c3], key=lambda g: ORDER.get(g[0], 20))
        # ledtråd 4: kända klubbar tills bara en passar
        cl = sorted(f["clubs"] - {f["cur"]} if len(f["clubs"]) > 3 else f["clubs"], key=lambda c: (-club_pop[c], c))
        for k in range(min(3, len(cl)), min(6, len(cl)) + 1):
            chosen = cl[:k]
            base = set.intersection(*[by_club[c] for c in chosen])
            preds = [g[3] for g in three] + [pred5]
            match = [p for p in base if all(pr(F[p]) for pr in preds)]
            if len(match) == 1 and match[0] == pid:
                c4 = ("Jag har representerat %s." if len(chosen) > 1 else "Jag har bara representerat %s.") % lst([cname[c].strip() for c in chosen])
                return {"id": f["id"], "name": f["name"], "clues": [c1[2], c2[2], c3[2], c4, text5], "clubs": f["n"], "k": [c1[0], c2[0], c3[0]]}, c1[0]
        return None

    res = []
    kinds = collections.Counter()
    for i, pid in enumerate(cand):
        rng = random.Random(int(pid) * 7919 + 13); used = set(); got = 0
        for attempt in range(14):
            r = build(pid, rng, used)
            if r:
                q, k1 = r; used.add(k1); got += 1; q["_rank"] = i
                res.append(q); kinds[k1] += 1
                if got >= VARIANTS: break
    n = len(res)
    for q in res:
        q["d"] = 1 if q["_rank"] < EASY_N else (2 if q["_rank"] < MEDIUM_N else 3); del q["_rank"]
    print("Frågor:", n, "| spelare:", len({q["id"] for q in res}), "| ledtråd 1:", kinds.most_common())
    print("svårighet:", collections.Counter(q["d"] for q in res))
    for q in res: q.pop("k", None)
    data = {"source": "https://github.com/salimt/football-datasets", "built": datetime.date.today().isoformat(), "questions": res}
    os.makedirs(out_dir, exist_ok=True); p = os.path.join(out_dir, "vemarjag.json")
    json.dump(data, open(p, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    print("fil:", round(os.path.getsize(p) / 1e3), "kB")


if __name__ == "__main__":
    main()

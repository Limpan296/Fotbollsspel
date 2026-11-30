#!/usr/bin/env python3
"""
Bygger hogrelagre.json till spelet "Högre eller lägre?" från github.com/salimt/football-datasets (Transfermarkt).

Varje kategori är en mätbar siffra som räknas ur datasetet för kända spelare:
  - mål, assist, matcher och gula kort per tävling (Champions League, Premier League, LaLiga, Serie A,
    Bundesliga, Ligue 1, Europa League) summerat över hela karriären, samt bästa enskilda säsongen
  - landskamper och landslagsmål (A-landslaget), antal unika seniorklubbar, högsta marknadsvärde,
    dyraste övergången och längd
Siffrorna är Transfermarkts statistik så som den ligger i datasetet. Inga värden uppskattas eller hittas på.
Titlar och individuella utmärkelser finns inte i datasetet och används därför inte.

Användning:
  python3 build_hogrelagre.py players.json [utmapp] [--local DIR]
"""
import csv, json, os, re, sys, collections, datetime, tempfile, urllib.request

REPO = "salimt/football-datasets"
BASE = "https://media.githubusercontent.com/media/%s/main/datalake/transfermarkt/" % REPO
FILES = {
    "profiles": "player_profiles/player_profiles.csv",
    "national": "player_national_performances/player_national_performances.csv",
    "transfers": "transfer_history/transfer_history.csv",
    "values": "player_market_value/player_market_value.csv",
    "perf": "player_performances/player_performances.csv",
}
FAME_N = 700   # så många av de mest kända spelarna kan förekomma i spelet
ELITE = {985, 281, 31, 631, 11, 148, 418, 131, 13, 506, 5, 46, 12, 27, 16, 583, 610, 294, 720, 6195, 244, 1041}
BIG_NATIONS = {"Argentina", "Brazil", "France", "Germany", "Italy", "Spain", "Portugal", "England", "Netherlands", "Belgium", "Croatia", "Uruguay", "Sweden", "Denmark"}
TOP5 = ["GB1", "ES1", "IT1", "L1", "FR1"]
COMP_SV = {"CL": "Champions League", "GB1": "Premier League", "ES1": "LaLiga", "IT1": "Serie A", "L1": "Bundesliga", "FR1": "Ligue 1", "EL": "Europa League"}


def open_csv(key, local):
    if local:
        return open(os.path.join(local, FILES[key]), encoding="utf-8", newline="")
    path = os.path.join(tempfile.gettempdir(), "fotbollsspelen_hl_" + key + ".csv")
    print("Hämtar", FILES[key], "…", flush=True)
    urllib.request.urlretrieve(BASE + FILES[key], path)
    return open(path, encoding="utf-8", newline="")


def num(x):
    try: return float(x)
    except (TypeError, ValueError): return 0.0


def first_nat(c): return (re.split(r"\s{2,}", (c or "").strip())[0] if c else "").strip()


def main():
    args = sys.argv[1:]
    local = None
    if "--local" in args:
        i = args.index("--local"); local = args[i + 1]; del args[i:i + 2]
    PJ = json.load(open(args[0], encoding="utf-8")); out_dir = args[1] if len(args) > 1 else "."
    club_ids = [str(c) for c in PJ["clubIds"]]
    pclubs = {str(p[0]): {club_ids[i] for i in p[2]} for p in PJ["players"]}
    pname = {str(p[0]): p[1] for p in PJ["players"]}

    prof = {}
    with open_csv("profiles", local) as f:
        for r in csv.DictReader(f):
            if r["player_id"] in pclubs and not r["date_of_death"]: prof[r["player_id"]] = r

    peak = collections.defaultdict(float)
    with open_csv("values", local) as f:
        for r in csv.DictReader(f):
            v = num(r["value"])
            if r["player_id"] in prof and v > peak[r["player_id"]]: peak[r["player_id"]] = v

    nat = collections.defaultdict(list)
    with open_csv("national", local) as f:
        for r in csv.DictReader(f):
            if r["player_id"] in prof: nat[r["player_id"]].append((r["team_id"], int(num(r["matches"])), int(num(r["goals"]))))
    votes = collections.defaultdict(collections.Counter)
    for pid, rows in nat.items():
        c = first_nat(prof[pid]["citizenship"])
        if c: votes[max(rows, key=lambda x: x[1])[0]][c] += 1
    team_country = {t: v.most_common(1)[0][0] for t, v in votes.items() if sum(v.values()) >= 3}

    def caps(pid):
        best = (0, 0)
        cits = [x.strip() for x in re.split(r"\s{2,}", prof[pid]["citizenship"] or "") if x.strip()]
        for t, m, g in nat.get(pid, []):
            if team_country.get(t) in cits and m > best[0]: best = (m, g)
        return best

    fee = {}
    with open_csv("transfers", local) as f:
        for r in csv.DictReader(f):
            pid = r["player_id"]
            if pid in prof and r["transfer_type"] == "Transfer":
                v = num(r["transfer_fee"])
                if v > fee.get(pid, 0): fee[pid] = v

    # tävlingsstatistik per spelare
    tot = collections.defaultdict(lambda: collections.defaultdict(lambda: [0.0, 0.0, 0.0, 0.0]))  # pid -> comp -> [mål, assist, matcher, gula]
    season = collections.defaultdict(float)  # (pid, comp, säsong) -> mål
    with open_csv("perf", local) as f:
        for r in csv.DictReader(f):
            pid = r["player_id"]
            if pid not in prof: continue
            c = r["competition_id"]
            if c not in COMP_SV and c not in TOP5: continue
            a = tot[pid][c]
            a[0] += num(r["goals"]); a[1] += num(r["assists"]); a[2] += num(r["nb_on_pitch"]); a[3] += num(r["yellow_cards"])
            season[(pid, c, r["season_name"])] += num(r["goals"])
    best_season = collections.defaultdict(dict)
    for (pid, c, s), g in season.items():
        if g > best_season[pid].get(c, 0): best_season[pid][c] = g

    # kändisfaktor (samma idé som i Vem är jag?)
    fame = {}
    for pid, r in prof.items():
        nation = first_nat(r["citizenship"]); m, g = caps(pid)
        elite = len({c for c in pclubs[pid] if int(c) in ELITE})
        fame[pid] = (min(peak.get(pid, 0) / 1e6, 150) + 12 * elite + m * (0.25 if nation in BIG_NATIONS else 0.06) + (25 if nation == "Sweden" else 0))
    famous = sorted(fame, key=lambda p: -fame[p])[:FAME_N]

    cats = []
    def add(cid, group, question, unit, getter, minv, decimals=0):
        ent = []
        for rank, pid in enumerate(famous):
            v = getter(pid)
            if v is not None and v >= minv: ent.append([int(pid), pname[pid], round(v, decimals) if decimals else int(round(v))])
        cats.append({"id": cid, "g": group, "q": question, "unit": unit, "e": ent})
    T = lambda pid, c, i: tot[pid][c][i] if pid in tot and c in tot[pid] else 0
    for c, sv in COMP_SV.items():
        mg = 8 if c in ("CL", "EL") else 25
        add(c + "_goals", "goals", "Vem har gjort flest mål i %s?" % sv, "mål", lambda p, c=c: T(p, c, 0), mg)
        add(c + "_assists", "assists", "Vem har flest assist i %s?" % sv, "assist", lambda p, c=c: T(p, c, 1), 5 if c in ("CL", "EL") else 15)
    for c in ("CL", "GB1", "ES1", "IT1", "L1", "FR1"):
        add(c + "_apps", "apps", "Vem har spelat flest matcher i %s?" % COMP_SV[c], "matcher", lambda p, c=c: T(p, c, 2), 40 if c == "CL" else 150)
    add("top5_goals", "goals", "Vem har gjort flest mål i de fem stora ligorna (Premier League, LaLiga, Serie A, Bundesliga och Ligue 1)?", "mål", lambda p: sum(T(p, c, 0) for c in TOP5), 60)
    add("top5_assists", "assists", "Vem har flest assist i de fem stora ligorna (Premier League, LaLiga, Serie A, Bundesliga och Ligue 1)?", "assist", lambda p: sum(T(p, c, 1) for c in TOP5), 40)
    for c in ("GB1", "ES1", "IT1", "L1"):
        add(c + "_season", "season", "Vem har gjort flest mål under en enskild säsong i %s?" % COMP_SV[c], "mål", lambda p, c=c: best_season[p].get(c, 0) if p in best_season else 0, 14)
    add("GB1_yellow", "cards", "Vem har fått flest gula kort i Premier League?", "gula kort", lambda p: T(p, "GB1", 3), 25)
    add("ES1_yellow", "cards", "Vem har fått flest gula kort i LaLiga?", "gula kort", lambda p: T(p, "ES1", 3), 25)
    add("caps", "nat", "Vem har spelat flest landskamper?", "landskamper", lambda p: caps(p)[0], 40)
    add("ngoals", "nat", "Vem har gjort flest landslagsmål?", "mål", lambda p: caps(p)[1], 10)
    add("clubs", "career", "Vem har spelat i flest olika klubbar under seniorkarriären?", "klubbar", lambda p: len(pclubs[p]), 5)
    add("peak", "money", "Vem har haft högst marknadsvärde någonsin (enligt Transfermarkt)?", "miljoner euro", lambda p: peak.get(p, 0) / 1e6, 20, 1)
    add("fee", "money", "Vem har varit med om den dyraste övergången (övergångssumma)?", "miljoner euro", lambda p: fee.get(p, 0) / 1e6, 20, 1)
    add("height", "body", "Vem är längst?", "cm", lambda p: (int(num(prof[p]["height"])) if 150 < num(prof[p]["height"]) < 230 else None), 150)
    for c in cats:
        c["e"].sort(key=lambda e: e[2])
        print("%-14s %4d spelare  min %-6s max %s" % (c["id"], len(c["e"]), c["e"][0][2] if c["e"] else "-", c["e"][-1][2] if c["e"] else "-"))
    cats = [c for c in cats if len(c["e"]) >= 30]
    data = {"source": "https://github.com/" + REPO, "built": datetime.date.today().isoformat(), "categories": cats}
    os.makedirs(out_dir, exist_ok=True)
    path = os.path.join(out_dir, "hogrelagre.json")
    with open(path, "w", encoding="utf-8") as f: json.dump(data, f, ensure_ascii=False, separators=(",", ":"))
    print("Kategorier:", len(cats), "| fil:", round(os.path.getsize(path) / 1e3), "kB")


if __name__ == "__main__":
    main()

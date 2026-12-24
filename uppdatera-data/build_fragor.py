#!/usr/bin/env python3
"""
Bygger fyra-alternativ.json: quizfrågor med fyra svarsalternativ (ett rätt, tre trovärdiga distraktorer).

ALLA fakta kommer från datan i github.com/salimt/football-datasets (Transfermarkt): serietabeller per säsong,
tränare, spelarprofiler, övergångar, klubbhistorik och karriärstatistik. Inget uppskattas eller hittas på.
Varje fråga har en förklaring (fältet "e") som visar de faktiska värdena, och varje distraktor är en riktig
klubb/spelare/siffra ur samma data.

Användning:
  python3 build_fragor.py --local DIR [--players players.json] [--hl hogrelagre.json] [--out fyra-alternativ.json]
där DIR är datalake/transfermarkt (samma som build_players_data.py --local).
  python3 build_fragor.py --rate fyra-alternativ.json --players players.json   (sätter bara svårighet "l" 1-3 på ett färdigt bibliotek)
"""
import csv, json, os, random, re, sys, collections, datetime

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from build_vemarjag import SV  # engelska landsnamn -> svenska

CLUBS = json.loads(r'''{"Manchester United": {"id": 985, "c": "EN", "t": 1}, "Manchester City": {"id": 281, "c": "EN", "t": 1}, "Liverpool": {"id": 31, "c": "EN", "t": 1}, "Chelsea": {"id": 631, "c": "EN", "t": 1}, "Arsenal": {"id": 11, "c": "EN", "t": 1}, "Tottenham Hotspur": {"id": 148, "c": "EN", "t": 1}, "Newcastle United": {"id": 762, "c": "EN", "t": 2}, "Everton": {"id": 29, "c": "EN", "t": 2}, "West Ham United": {"id": 379, "c": "EN", "t": 2}, "Aston Villa": {"id": 405, "c": "EN", "t": 2}, "Leicester City": {"id": 1003, "c": "EN", "t": 2}, "Leeds United": {"id": 399, "c": "EN", "t": 2}, "Real Madrid": {"id": 418, "c": "ES", "t": 1}, "FC Barcelona": {"id": 131, "c": "ES", "t": 1}, "Atlético Madrid": {"id": 13, "c": "ES", "t": 1}, "Sevilla": {"id": 368, "c": "ES", "t": 2}, "Valencia": {"id": 1049, "c": "ES", "t": 2}, "Villarreal": {"id": 1050, "c": "ES", "t": 2}, "Real Sociedad": {"id": 681, "c": "ES", "t": 2}, "Athletic Bilbao": {"id": 621, "c": "ES", "t": 2}, "Real Betis": {"id": 150, "c": "ES", "t": 2}, "Juventus": {"id": 506, "c": "IT", "t": 1}, "AC Milan": {"id": 5, "c": "IT", "t": 1}, "Inter": {"id": 46, "c": "IT", "t": 1}, "Napoli": {"id": 6195, "c": "IT", "t": 1}, "AS Roma": {"id": 12, "c": "IT", "t": 1}, "Lazio": {"id": 398, "c": "IT", "t": 2}, "Atalanta": {"id": 800, "c": "IT", "t": 2}, "Fiorentina": {"id": 430, "c": "IT", "t": 2}, "Bayern München": {"id": 27, "c": "DE", "t": 1}, "Borussia Dortmund": {"id": 16, "c": "DE", "t": 1}, "Bayer Leverkusen": {"id": 15, "c": "DE", "t": 2}, "RB Leipzig": {"id": 23826, "c": "DE", "t": 2}, "Schalke 04": {"id": 33, "c": "DE", "t": 2}, "VfL Wolfsburg": {"id": 82, "c": "DE", "t": 2}, "Borussia Mönchengladbach": {"id": 18, "c": "DE", "t": 2}, "Eintracht Frankfurt": {"id": 24, "c": "DE", "t": 2}, "Werder Bremen": {"id": 86, "c": "DE", "t": 2}, "Paris Saint-Germain": {"id": 583, "c": "FR", "t": 1}, "Olympique de Marseille": {"id": 244, "c": "FR", "t": 1}, "Olympique Lyonnais": {"id": 1041, "c": "FR", "t": 1}, "AS Monaco": {"id": 162, "c": "FR", "t": 2}, "Lille": {"id": 1082, "c": "FR", "t": 2}, "Ajax": {"id": 610, "c": "NL", "t": 1}, "Benfica": {"id": 294, "c": "PT", "t": 1}, "FC Porto": {"id": 720, "c": "PT", "t": 1}, "Southampton": {"id": 180, "c": "EN", "t": 3}, "Fulham": {"id": 931, "c": "EN", "t": 3}, "Brighton & Hove Albion": {"id": 1237, "c": "EN", "t": 3}, "Crystal Palace": {"id": 873, "c": "EN", "t": 3}, "Wolverhampton Wanderers": {"id": 543, "c": "EN", "t": 3}, "AFC Bournemouth": {"id": 989, "c": "EN", "t": 3}, "Nottingham Forest": {"id": 703, "c": "EN", "t": 3}, "West Bromwich Albion": {"id": 984, "c": "EN", "t": 3}, "Sunderland": {"id": 289, "c": "EN", "t": 3}, "Stoke City": {"id": 512, "c": "EN", "t": 3}, "Burnley": {"id": 1132, "c": "EN", "t": 3}, "Watford": {"id": 1010, "c": "EN", "t": 3}, "Blackburn Rovers": {"id": 164, "c": "EN", "t": 3}, "Brentford": {"id": 1148, "c": "EN", "t": 3}, "Celtic": {"id": 371, "c": "SC", "t": 3}, "Rangers": {"id": 124, "c": "SC", "t": 3}, "Celta Vigo": {"id": 940, "c": "ES", "t": 3}, "Espanyol": {"id": 714, "c": "ES", "t": 3}, "Getafe": {"id": 3709, "c": "ES", "t": 3}, "Mallorca": {"id": 237, "c": "ES", "t": 3}, "Málaga": {"id": 1084, "c": "ES", "t": 3}, "Deportivo La Coruña": {"id": 897, "c": "ES", "t": 3}, "Real Zaragoza": {"id": 142, "c": "ES", "t": 3}, "Girona": {"id": 12321, "c": "ES", "t": 3}, "Torino": {"id": 416, "c": "IT", "t": 3}, "Sampdoria": {"id": 1038, "c": "IT", "t": 3}, "Udinese": {"id": 410, "c": "IT", "t": 3}, "Bologna": {"id": 1025, "c": "IT", "t": 3}, "Genoa": {"id": 252, "c": "IT", "t": 3}, "Parma": {"id": 130, "c": "IT", "t": 3}, "Cagliari": {"id": 1390, "c": "IT", "t": 3}, "Empoli": {"id": 749, "c": "IT", "t": 3}, "Sassuolo": {"id": 6574, "c": "IT", "t": 3}, "Palermo": {"id": 458, "c": "IT", "t": 3}, "Hoffenheim": {"id": 533, "c": "DE", "t": 3}, "VfB Stuttgart": {"id": 79, "c": "DE", "t": 3}, "Hertha BSC": {"id": 44, "c": "DE", "t": 3}, "Hamburger SV": {"id": 41, "c": "DE", "t": 3}, "Mainz 05": {"id": 39, "c": "DE", "t": 3}, "OGC Nice": {"id": 417, "c": "FR", "t": 3}, "Stade Rennais": {"id": 273, "c": "FR", "t": 3}, "Saint-Étienne": {"id": 618, "c": "FR", "t": 3}, "RC Lens": {"id": 826, "c": "FR", "t": 3}, "Bordeaux": {"id": 40, "c": "FR", "t": 3}, "Nantes": {"id": 995, "c": "FR", "t": 3}, "Sporting CP": {"id": 336, "c": "PT", "t": 3}, "SC Braga": {"id": 1075, "c": "PT", "t": 3}, "PSV Eindhoven": {"id": 383, "c": "NL", "t": 3}, "Feyenoord": {"id": 234, "c": "NL", "t": 3}, "Galatasaray": {"id": 141, "c": "TR", "t": 3}, "Fenerbahçe": {"id": 36, "c": "TR", "t": 3}, "Beşiktaş": {"id": 114, "c": "TR", "t": 3}, "Anderlecht": {"id": 58, "c": "BE", "t": 3}, "Dinamo Zagreb": {"id": 419, "c": "HR", "t": 3}, "Shakhtar Donetsk": {"id": 660, "c": "UA", "t": 3}}''')   # spelets klubbar: id, land och nivå
ID2CLUB = {v["id"]: k for k, v in CLUBS.items()}
LEAGUES = {"GB1": "Premier League", "ES1": "LaLiga", "IT1": "Serie A", "L1": "Bundesliga", "FR1": "Ligue 1", "NL1": "Eredivisie", "PO1": "Primeira Liga"}
FIRST_SEASON, LAST_SEASON = 1992, 2024      # säsongen 2025/26 pågår och används inte
REGION = {}
for reg, names in {
    "vast": "England France Germany Spain Italy Netherlands Belgium Portugal Switzerland Austria Denmark Sweden Norway Scotland Wales Ireland Northern_Ireland Finland Iceland",
    "ost": "Croatia Serbia Poland Czech_Republic Slovakia Hungary Romania Bulgaria Ukraine Russia Bosnia-Herzegovina Slovenia Montenegro North_Macedonia Albania Kosovo Greece Turkey Türkiye Georgia Armenia",
    "sydam": "Brazil Argentina Uruguay Colombia Chile Paraguay Peru Ecuador Venezuela Bolivia",
    "nordam": "United_States Mexico Canada Costa_Rica Jamaica Honduras Panama",
    "afrika": "Nigeria Ghana Senegal Cameroon Cote_d'Ivoire Egypt Morocco Algeria Tunisia DR_Congo Mali Guinea Gabon Togo Burkina_Faso South_Africa Zambia Cape_Verde Guinea-Bissau Gambia Sierra_Leone Angola Benin",
    "asien": "Japan Korea,_South Iran Australia China Saudi_Arabia Israel New_Zealand",
}.items():
    for n in names.split():
        REGION[n.replace("_", " ")] = reg

R = random.Random(20261130)


def read(local, rel):
    with open(os.path.join(local, rel), encoding="utf-8", newline="") as f:
        return list(csv.DictReader(f))


def strip_id(s):
    return re.sub(r"\s*\(\d+\)\s*$", "", s or "").strip()


def sv(c):
    return SV.get(c)


def fmt(v):
    if isinstance(v, float) and abs(v - round(v)) < 1e-9:
        v = int(round(v))
    return str(v).replace(".", ",")


def season_label(sid):
    return "%d/%02d" % (sid, (sid + 1) % 100)


OUT = []
SEEN = set()
GROUPS = collections.Counter()


def add(group, kind, q, correct, dist, expl, pid=None):
    """Lägger till en fråga om den klarar kvalitetskontrollen."""
    opts = [correct] + list(dist)
    if len(dist) != 3 or len(set(o.lower() for o in opts)) != 4 or any(not o for o in opts):
        return False
    key = (q, correct)
    if key in SEEN:
        return False
    SEEN.add(key)
    item = {"g": group, "k": kind, "q": q, "c": correct, "d": list(dist), "e": expl}
    if pid is not None:
        item["p"] = pid
    OUT.append(item)
    GROUPS[group] += 1
    return True


def pick(pool, n, exclude=()):
    pool = [x for x in pool if x not in exclude]
    return R.sample(pool, n) if len(pool) >= n else None


# ------------------------------------------------------------------ serietabeller, tränare, titlar
def league_questions(local):
    rows = read(local, "team_competitions_seasons/team_competitions_seasons.csv")
    seasons = collections.defaultdict(list)
    for r in rows:
        if r["competition_id"] in LEAGUES and r["season_rank"] and r["season_id"].isdigit():
            sid = int(r["season_id"])
            if FIRST_SEASON <= sid <= LAST_SEASON:
                seasons[(r["competition_id"], sid)].append(r)
    good = {}
    for key, rs in seasons.items():
        ranks = sorted(int(r["season_rank"]) for r in rs)
        n = len(rs)
        # komplett säsong: rankning 1..n utan luckor/dubbletter och minst 16 lag
        if n >= 16 and ranks == list(range(1, n + 1)) and all(r["season_points"] and r["season_goals_for"] != "" for r in rs):
            good[key] = sorted(rs, key=lambda r: int(r["season_rank"]))
    print("kompletta liga-säsonger:", len(good), "av", len(seasons))

    def tn(r):
        # samma klubbnamn som i övriga spel när klubben finns där, annars Transfermarkts namn
        return ID2CLUB.get(int(r["club_id"]), r["team_name"])

    champs = {}
    for (comp, sid), rs in sorted(good.items()):
        lg, lab = LEAGUES[comp], season_label(sid)
        champ = rs[0]
        champs[(comp, sid)] = tn(champ)
        top = [tn(r) for r in rs]
        pts = lambda r: int(float(r["season_points"]))
        # vinnare
        d = pick(top[1:6], 3)
        if d:
            add("tabeller", "vinnare", "Vilket lag vann %s säsongen %s?" % (lg, lab), top[0], d,
                "%s vann %s %s med %d poäng. Tvåa blev %s (%d p). Källa: Transfermarkt." % (top[0], lg, lab, pts(rs[0]), top[1], pts(rs[1])))
        # tvåa
        d = pick([top[0]] + top[2:5], 3)
        if d:
            add("tabeller", "tvaa", "Vilket lag slutade tvåa i %s säsongen %s?" % (lg, lab), top[1], d,
                "%s slutade tvåa i %s %s med %d poäng (mästare: %s, %d p). Källa: Transfermarkt." % (top[1], lg, lab, pts(rs[1]), top[0], pts(rs[0])))
        # sist
        d = pick(top[-6:-1], 3)
        if d:
            add("tabeller", "sist", "Vilket lag slutade sist i %s säsongen %s?" % (lg, lab), top[-1], d,
                "%s slutade sist i %s %s med %d poäng. Källa: Transfermarkt." % (top[-1], lg, lab, pts(rs[-1])))
        # mästarens poäng (bara trepoängssäsonger)
        if r_is_three_point(champ) and pts(champ) > 30:
            offs = R.sample([-10, -8, -6, -4, -3, 3, 4, 6, 8, 10], 3)
            vals = [pts(champ) + o for o in offs]
            if min(vals) > 20 and len(set(vals)) == 3:
                add("tabeller", "poang", "Hur många poäng tog %s när de vann %s säsongen %s?" % (tn(champ), lg, lab), str(pts(champ)),
                    [str(v) for v in vals], "%s vann %s %s med %d poäng. Källa: Transfermarkt." % (tn(champ), lg, lab, pts(champ)))
        # flest mål / minst insläppta
        by_gf = sorted(rs, key=lambda r: -int(float(r["season_goals_for"])))
        gf = [int(float(r["season_goals_for"])) for r in by_gf]
        if gf[0] > gf[1] and R.random() < 0.7:
            add("tabeller", "flestmal", "Vilket lag gjorde flest mål i %s säsongen %s?" % (lg, lab), tn(by_gf[0]), [tn(r) for r in by_gf[1:4]],
                "%s gjorde flest mål i %s %s: %d. Därefter %s (%d), %s (%d) och %s (%d). Källa: Transfermarkt." % (
                    tn(by_gf[0]), lg, lab, gf[0], tn(by_gf[1]), gf[1], tn(by_gf[2]), gf[2], tn(by_gf[3]), gf[3]))
        by_ga = sorted(rs, key=lambda r: int(float(r["season_goals_against"])))
        ga = [int(float(r["season_goals_against"])) for r in by_ga]
        if ga[0] < ga[1] and R.random() < 0.7:
            add("tabeller", "minstinslappta", "Vilket lag släppte in minst antal mål i %s säsongen %s?" % (lg, lab), tn(by_ga[0]), [tn(r) for r in by_ga[1:4]],
                "%s släppte in minst mål i %s %s: %d. Därefter %s (%d), %s (%d) och %s (%d). Källa: Transfermarkt." % (
                    tn(by_ga[0]), lg, lab, ga[0], tn(by_ga[1]), ga[1], tn(by_ga[2]), ga[2], tn(by_ga[3]), ga[3]))
        # tränare för mästaren
        mg = [(tn(r), r["season_manager_manager_name"].strip()) for r in rs[:6]]
        if all(m for _, m in mg) and len(set(m for _, m in mg)) == 6 and sid >= 1995:
            d = pick([m for _, m in mg[1:]], 3)
            add("tränare", "mastartranare", "Vem var tränare för %s när laget vann %s säsongen %s?" % (tn(champ), lg, lab), mg[0][1], d,
                "Enligt Transfermarkt var %s tränare för %s när laget vann %s %s (tränaren vid säsongens slut). Källa: Transfermarkt." % (mg[0][1], tn(champ), lg, lab))
            # och omvänt: vilket lag vann ligan med tränaren
    # ligatitlar sedan 2000/01 respektive 1992/93
    for comp, lg in LEAGUES.items():
        for start in (2000, 1992):
            ssn = [s for s in range(start, LAST_SEASON + 1)]
            if not all((comp, s) in champs for s in ssn):
                continue
            cnt = collections.Counter(champs[(comp, s)] for s in ssn)
            names = list(cnt)
            made = 0
            for _ in range(200):
                if made >= 6 or len(names) < 4:
                    break
                four = R.sample(names, 4)
                cs = sorted((cnt[x] for x in four), reverse=True)
                if len(set(cs)) == 4 or (cs[0] > cs[1] and len(set(cs[1:])) >= 2):
                    four.sort(key=lambda x: -cnt[x])
                    if add("titlar", "flesttitlar", "Vilket av dessa lag har vunnit flest ligatitlar i %s sedan säsongen %s?" % (lg, season_label(start)), four[0],
                           four[1:], "Ligatitlar i %s sedan %s: %s. Källa: Transfermarkt." % (lg, season_label(start), ", ".join("%s %d" % (x, cnt[x]) for x in four))):
                        made += 1
            for club, k in cnt.items():
                if k >= 2:
                    offs = [o for o in (-3, -2, -1, 1, 2, 3, 4) if k + o >= 1]
                    vals = R.sample([k + o for o in offs], 3)
                    add("titlar", "antaltitlar", "Hur många gånger har %s vunnit %s sedan säsongen %s?" % (club, lg, season_label(start)), str(k), [str(v) for v in vals],
                        "%s vann %s %d gånger mellan %s och %s. Källa: Transfermarkt." % (club, lg, k, season_label(start), season_label(LAST_SEASON)))


def r_is_three_point(r):
    return r["season_is_two_point_system"] != "True"


# ------------------------------------------------------------------ spelare
def player_questions(local, players_json, hl):
    pdata = json.load(open(players_json, encoding="utf-8"))
    club_ids = pdata["clubIds"]
    famous = {}
    for p in pdata["players"]:
        if len(p) > 3 and p[3] >= 50:
            famous[p[0]] = p
    prof = {}
    for r in read(local, "player_profiles/player_profiles.csv"):
        pid = int(r["player_id"])
        if pid in famous:
            prof[pid] = r
    print("kända spelare med profil:", len(prof))
    cname = lambda pid: famous[pid][1]

    def countries_pool():
        c = collections.Counter(prof[p]["country_of_birth"] for p in prof if prof[p]["country_of_birth"] in SV)
        return [k for k, v in c.items() if v >= 3]

    pool = countries_pool()

    def country_dist(correct, how=3):
        reg = REGION.get(correct)
        same = [c for c in pool if c != correct and REGION.get(c) == reg and reg]
        if len(same) >= how:
            return R.sample(same, how)
        rest = [c for c in pool if c != correct and c not in same]
        return same + R.sample(rest, how - len(same))

    # födelseland, nationalitet, födelseår, födelsestad
    cities = collections.defaultdict(set)
    for pid, r in prof.items():
        if r["place_of_birth"] and r["country_of_birth"]:
            cities[r["country_of_birth"]].add(r["place_of_birth"].strip())
    for pid, r in prof.items():
        nm = cname(pid)
        cb = r["country_of_birth"]
        if cb in SV and len(pool) > 6:
            d = country_dist(cb)
            add("födelseland", "foddland", "I vilket land är %s född?" % nm, sv(cb), [sv(x) for x in d],
                "%s är född i %s%s. Källa: Transfermarkt." % (nm, sv(cb), (" (%s)" % r["place_of_birth"]) if r["place_of_birth"] else ""), pid)
        cit = [x.strip() for x in re.split(r"\s{2,}", r["citizenship"] or "") if x.strip()]
        if len(cit) == 1 and cit[0] in SV and len(pool) > 6:
            d = country_dist(cit[0])
            add("nationalitet", "nationalitet", "Vilket lands medborgare är %s?" % nm, sv(cit[0]), [sv(x) for x in d],
                "%s har medborgarskap i %s enligt Transfermarkt." % (nm, sv(cit[0])), pid)
        if r["date_of_birth"][:4].isdigit():
            y = int(r["date_of_birth"][:4])
            offs = R.sample([-6, -5, -4, -3, -2, -1, 1, 2, 3, 4, 5, 6], 3)
            vals = [y + o for o in offs]
            add("födelseår", "fodelsear", "Vilket år föddes %s?" % nm, str(y), [str(v) for v in vals],
                "%s föddes %s. Källa: Transfermarkt." % (nm, r["date_of_birth"]), pid)
        pl = r["place_of_birth"].strip()
        if pl and cb and pl not in SV and len(cities[cb]) >= 6 and cb in SV:
            others = [c for c in cities[cb] if c != pl and c.lower() != pl.lower()]
            d = pick(others, 3)
            if d and all(c not in SV for c in d):
                add("födelsestad", "fodelsestad", "I vilken stad är %s född?" % nm, pl, d,
                    "%s är född i %s, %s. Källa: Transfermarkt." % (nm, pl, sv(cb)), pid)

    # äldst / yngst av fyra
    ps = [p for p in prof if prof[p]["date_of_birth"]]
    for _ in range(700):
        base = R.choice(ps)
        by = int(prof[base]["date_of_birth"][:4])
        near = [p for p in ps if abs(int(prof[p]["date_of_birth"][:4]) - by) <= 7]
        four = R.sample(near, 4) if len(near) >= 4 else None
        if not four:
            continue
        yrs = [int(prof[p]["date_of_birth"][:4]) for p in four]
        if len(set(yrs)) != 4:
            continue
        old = R.random() < 0.5
        order = sorted(four, key=lambda p: prof[p]["date_of_birth"], reverse=not old)
        add("äldst", "aldst" if old else "yngst", "Vilken av dessa spelare är %s?" % ("äldst" if old else "yngst"), cname(order[0]), [cname(p) for p in order[1:]],
            "Födelsedatum: %s. Källa: Transfermarkt." % ", ".join("%s %s" % (cname(p), prof[p]["date_of_birth"]) for p in sorted(four, key=lambda p: prof[p]["date_of_birth"])), order[0])

    # klubbar: har spelat i / har aldrig spelat i
    elite_ids = {v["id"] for v in CLUBS.values()}
    for pid, p in famous.items():
        mine = {club_ids[ci] for ci in p[2]} & elite_ids
        if len(mine) >= 3:
            mine_n = [ID2CLUB[i] for i in sorted(mine)]
            notmine = [n for n, v in CLUBS.items() if v["id"] not in mine and v["t"] <= 2]
            for _ in range(2):
                c = R.choice(mine_n)
                cc = CLUBS[c]["c"]
                same = [n for n in notmine if CLUBS[n]["c"] == cc]
                d = (R.sample(same, 3) if len(same) >= 3 else (same + R.sample([n for n in notmine if n not in same], 3 - len(same))))
                add("klubbar", "harspelat", "Vilken av dessa klubbar har %s spelat i?" % p[1], c, d,
                    "%s har spelat i %s (enligt Transfermarkt)." % (p[1], ", ".join(mine_n)), pid)
            # aldrig spelat i: kandidat bland klubbar i samma länder som hans klubbar
            ctys = {CLUBS[n]["c"] for n in mine_n}
            cand = [n for n in notmine if CLUBS[n]["c"] in ctys and CLUBS[n]["t"] <= 2]
            if cand:
                x = R.choice(cand)
                d = R.sample(mine_n, 3)
                add("klubbar", "aldrigspelat", "Vilken av dessa klubbar har %s aldrig spelat i?" % p[1], x, d,
                    "%s har spelat i %s men aldrig i %s (enligt Transfermarkt)." % (p[1], ", ".join(mine_n), x), pid)

    # övergångar
    tr = collections.defaultdict(list)
    for r in read(local, "transfer_history/transfer_history.csv"):
        if r["transfer_type"] != "Transfer" or not r["player_id"].isdigit():
            continue
        pid = int(r["player_id"])
        if pid not in famous:
            continue
        try:
            fee = int(float(r["transfer_fee"] or 0))
            fid, tid = int(r["from_team_id"]), int(r["to_team_id"])
        except ValueError:
            continue
        if fee > 0 and fid in ID2CLUB and tid in ID2CLUB and r["transfer_date"][:4].isdigit():
            tr[pid].append((ID2CLUB[fid], ID2CLUB[tid], int(r["transfer_date"][:4]), fee))
    allt = []
    for pid, lst in tr.items():
        seen = set()
        for a, b, y, fee in lst:
            if (a, b, y) in seen:
                continue
            seen.add((a, b, y)); allt.append((pid, a, b, y, fee))
            mine = {club_ids[ci] for ci in famous[pid][2]}
            nm = cname(pid)
            pool_c = [n for n, v in CLUBS.items() if n not in (a, b) and v["id"] not in mine and v["t"] <= 2]
            same = [n for n in pool_c if CLUBS[n]["c"] == CLUBS[a]["c"]]
            d = R.sample(same, 3) if len(same) >= 3 else (same + R.sample([n for n in pool_c if n not in same], 3 - len(same)) if len(pool_c) >= 3 else None)
            if d:
                add("övergångar", "franklubb", "Vilken klubb lämnade %s när han gick till %s %d?" % (nm, b, y), a, d,
                    "%s gick från %s till %s %d för %s miljoner euro (enligt Transfermarkt)." % (nm, a, b, y, fmt(round(fee / 1e6, 1))), pid)
            offs = R.sample([-3, -2, -1, 1, 2, 3], 3)
            add("övergångar", "overgangsar", "Vilket år gick %s från %s till %s?" % (nm, a, b), str(y), [str(y + o) for o in offs],
                "%s gick från %s till %s %d (enligt Transfermarkt)." % (nm, a, b, y), pid)
    big = [t for t in allt if t[4] >= 20_000_000]
    for _ in range(400):
        four = R.sample(big, 4) if len(big) >= 4 else None
        if not four or len({t[0] for t in four}) != 4:
            continue
        fees = sorted((t[4] for t in four), reverse=True)
        if fees[0] < fees[1] * 1.12 or len(set(fees)) != 4:
            continue
        four.sort(key=lambda t: -t[4])
        lab = lambda t: "%s (%s till %s %d)" % (cname(t[0]), t[1], t[2], t[3])
        add("övergångar", "dyrast", "Vilken av dessa övergångar var dyrast?", lab(four[0]), [lab(t) for t in four[1:]],
            "Övergångssummor: %s (miljoner euro, enligt Transfermarkt)." % ", ".join("%s %s" % (cname(t[0]), fmt(round(t[4] / 1e6, 1))) for t in four), four[0][0])

    # statistik: fyra spelare, vem har mest
    for cat in hl["categories"]:
        e = cat["e"]
        desc = e[::-1]    # fallande
        made = 0
        top = min(len(desc) - 4, 70)
        for _ in range(300):
            if made >= 45:
                break
            i = R.randint(0, max(0, top))
            c = desc[i]
            below = [x for x in desc[i + 1:i + 14] if x[2] < c[2]]
            if len(below) < 3:
                continue
            others = R.sample(below[:10], 3) if len(below) >= 3 else None
            if not others:
                continue
            gap = c[2] - max(x[2] for x in others)
            if gap < max(1, 0.04 * c[2]) or min(x[2] for x in others) < 0.55 * c[2]:
                continue
            allfour = sorted([c] + others, key=lambda x: -x[2])
            q = cat["q"].replace("Vem har ", "Vem av dessa spelare har ", 1).replace("Vem är ", "Vem av dessa spelare är ", 1)
            if q == cat["q"]:
                continue
            if add("statistik", cat["id"], q, c[1], [x[1] for x in others],
                   "%s: %s (enligt Transfermarkt)." % (cat["unit"].capitalize(), ", ".join("%s %s" % (x[1], fmt(x[2])) for x in allfour)), c[0]):
                made += 1


# ---------- Svårighetsgrad (uppskattning, inte uppmätt) ----------
# Poäng 0..1 (högre = svårare) av: frågetyp, spelarens berömdhet, hur gammal säsongen är, klubbens storlek och hur nära
# siffriga alternativ ligger. Nivåerna 1/2/3 (lätt/medel/svår) delas sedan så att varje nivå får lika många frågor och
# så att alla kategorier finns på alla nivåer. Det är en grov bedömning, ingen mätning av hur folk faktiskt svarar.
BASE = {"vinnare": .25, "tvaa": .45, "sist": .5, "poang": .65, "flestmal": .45, "minstinslappta": .6, "mastartranare": .6,
        "flesttitlar": .35, "antaltitlar": .5, "foddland": .3, "nationalitet": .3, "fodelsear": .55, "fodelsestad": .6,
        "aldst": .5, "yngst": .5, "harspelat": .35, "aldrigspelat": .5, "franklubb": .4, "overgangsar": .6, "dyrast": .55}


def _num(x):
    d = re.sub(r"[^0-9]", "", x)
    return int(d) if d else None


def rate(questions, players_json):
    fame = {}
    for p in json.load(open(players_json, encoding="utf-8"))["players"]:
        if len(p) > 3:
            fame[p[0]] = p[3]
    names = sorted(CLUBS, key=len, reverse=True)
    raw = {}
    for i, q in enumerate(questions):
        sc = BASE.get(q["k"], .5)
        if q.get("p") in fame:
            sc -= .12 * max(-1, min(1, (fame[q["p"]] - 69) / 30.0))        # mindre känd spelare = svårare
        m = re.search(r"((?:19|20)\d\d)/\d\d", q["q"])
        if m and q["g"] in ("tabeller", "tränare"):
            sc += .15 * (2024 - int(m.group(1))) / 30.0                    # äldre säsong = svårare
        if q["g"] in ("tabeller", "tränare"):
            club = q["c"] if q["c"] in CLUBS else next((n for n in names if n in q["q"]), None)
            if club:
                sc += {1: -.08, 2: 0, 3: .08}.get(CLUBS[club]["t"], 0)     # stor klubb = lättare
        c = _num(q["c"]); ds = [_num(d) for d in q["d"]]
        if c is not None and all(d is not None for d in ds) and q["k"] in ("fodelsear", "overgangsar", "poang"):
            if 1900 <= c <= 2030:
                gap = min(abs(c - d) for d in ds)
                sc += .15 if gap <= 1 else (.08 if gap == 2 else (-.05 if gap >= 4 else 0))   # nära årtal = svårare
            else:
                rel = min(abs(c - d) for d in ds) / max(c, 1.0)
                sc += .1 if rel < .05 else (.05 if rel < .15 else 0)
        raw[i] = sc
    # Blanda absolut poäng med placering inom kategorin, så att nivåerna blir jämna men ändå speglar frågetypen.
    bygrp = collections.defaultdict(list)
    for i, q in enumerate(questions):
        bygrp[q["g"]].append(i)
    final = {}
    rr = random.Random(7)
    for g, idx in bygrp.items():
        order = sorted(idx, key=lambda i: (raw[i], rr.random()))
        for rank, i in enumerate(order):
            final[i] = .5 * raw[i] + .3 * (rank / max(1, len(order) - 1))
    order = sorted(final, key=lambda i: final[i])
    n = len(order)
    for pos, i in enumerate(order):
        questions[i]["l"] = 1 if pos < n / 3 else (2 if pos < 2 * n / 3 else 3)
    return questions


def main():
    a = sys.argv[1:]
    def opt(k, d=None):
        return a[a.index(k) + 1] if k in a else d
    if "--rate" in a:      # sätt svårighetsgrad på ett färdigt bibliotek utan att lotta om frågorna
        src = opt("--rate"); out = opt("--out", src)
        d = json.load(open(src, encoding="utf-8"))
        rate(d["questions"], opt("--players", os.path.join(HERE, "players.json")))
        json.dump(d, open(out, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
        print("Svårighet satt på", len(d["questions"]), "frågor ->", out); return
    local = opt("--local")
    if not local:
        sys.exit("Ange --local DIR (datalake/transfermarkt)")
    players = opt("--players", os.path.join(HERE, "players.json"))
    hlp = opt("--hl", os.path.join(HERE, "hogrelagre.json"))
    out = opt("--out", os.path.join(HERE, "fyra-alternativ.json"))
    league_questions(local)
    player_questions(local, players, json.load(open(hlp, encoding="utf-8")))
    R.shuffle(OUT)
    rate(OUT, players)
    for i, q in enumerate(OUT):
        q["id"] = i + 1
    json.dump({"source": "https://github.com/salimt/football-datasets (Transfermarkt)", "built": datetime.date.today().isoformat(), "questions": OUT},
              open(out, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    print("Frågor:", len(OUT), dict(GROUPS), "| fil:", round(os.path.getsize(out) / 1e6, 2), "MB")


if __name__ == "__main__":
    main()

#!/usr/bin/env python3
"""
Bygger lagprocenten.json till spelet Lågprocenten.

Spelet visar en storklubb eller ett land. Spelaren skriver en spelare som har representerat laget, och ju mindre
känd spelaren är desto fler poäng (1-100) ger svaret. Kändhetsindexet räknas ut här från Transfermarkt-datan
(github.com/salimt/football-datasets), inget är handskrivet per spelare.

Kändhetsindexet (0..1) bygger på fyra signaler som var och en rangordnas mot alla spelare i datasetet:
  1. Högsta marknadsvärde (peak) i player_market_value. Bäst enskild mätare på hur eftertraktad en spelare var.
  2. Landskamper och landslagsmål (bara A-landslag, inte ungdom).
  3. Exponering på stora scener: minuter i Champions League, Europa League och de fem stora ligorna, vägda
     efter klubbens storlek (storklubbar ger mest). Matchminuter är grunden, så en spelare som var med länge
     på hög nivå väger tyngre än en som var med en säsong.
  4. Mål och assist på de scenerna (målskyttar och assistkungar är mer igenkända).
Därefter justeras indexet efter närhet i tiden: aktiva spelare, särskilt unga som just kommit upp, blir mer kända
(de syns hos alla som följer laget nu trots tunn data), medan spelare som slutade för länge sedan blir mindre kända.
Stjärnor påverkas knappt.
Indexet tar mest av marknadsvärde och exponering, och lyfter spelare som är riktigt starka på någon enskild signal
(en landslagsveteran utan klubbmeriter, en ung stjärna med få matcher). Antal klubbar eller antal landskamper
används alltså inte ensamt.

Poängen (1-100) sätts sedan efter hur känd spelaren är jämfört med ALLA som har spelat för just det laget:
mest känd i laget = 1 poäng, minst känd = 100 poäng. Kurvan är böjd så att de riktigt kända hamnar nära 1 och
vanliga trotjänare i mitten, medan 100 kräver en riktig obskyr spelare.

Användning:
  python3 build_lagprocenten.py [utmapp] --players players.json              hämtar data från GitHub
  python3 build_lagprocenten.py [utmapp] --players players.json --local DIR  CSV-filer från DIR (datalake/transfermarkt)
  python3 build_lagprocenten.py ... --explain "Zlatan"                       skriver ut underlagen för spelare vars namn innehåller texten
"""
import csv, json, math, os, sys, collections, datetime, tempfile, urllib.request, bisect, argparse

REPO = "salimt/football-datasets"
BASE = "https://media.githubusercontent.com/media/%s/main/datalake/transfermarkt/" % REPO
FILES = {
    "nat": "player_national_performances/player_national_performances.csv",
    "perf": "player_performances/player_performances.csv",
    "mv": "player_market_value/player_market_value.csv",
    "profiles": "player_profiles/player_profiles.csv",
}

# Klubbar: Transfermarkt-ID, namn i spelet (samma som i Tre klubbar), nivå 1 = största klubbarna.
CLUBS = [
    (985, "Manchester United", 1), (281, "Manchester City", 1), (31, "Liverpool", 1), (631, "Chelsea", 1), (11, "Arsenal", 1),
    (148, "Tottenham Hotspur", 1), (418, "Real Madrid", 1), (131, "FC Barcelona", 1), (13, "Atlético Madrid", 1),
    (506, "Juventus", 1), (5, "AC Milan", 1), (46, "Inter", 1), (6195, "Napoli", 1), (12, "AS Roma", 1),
    (27, "Bayern München", 1), (16, "Borussia Dortmund", 1), (583, "Paris Saint-Germain", 1), (244, "Olympique de Marseille", 1),
    (1041, "Olympique Lyonnais", 1), (610, "Ajax", 1), (294, "Benfica", 1), (720, "FC Porto", 1),
    (762, "Newcastle United", 2), (29, "Everton", 2), (379, "West Ham United", 2), (405, "Aston Villa", 2), (1003, "Leicester City", 2),
    (399, "Leeds United", 2), (368, "Sevilla", 2), (1049, "Valencia", 2), (1050, "Villarreal", 2), (681, "Real Sociedad", 2),
    (621, "Athletic Bilbao", 2), (150, "Real Betis", 2), (398, "Lazio", 2), (800, "Atalanta", 2), (430, "Fiorentina", 2),
    (15, "Bayer Leverkusen", 2), (23826, "RB Leipzig", 2), (33, "Schalke 04", 2), (82, "VfL Wolfsburg", 2),
    (18, "Borussia Mönchengladbach", 2), (24, "Eintracht Frankfurt", 2), (86, "Werder Bremen", 2), (162, "AS Monaco", 2), (1082, "Lille", 2),
    (371, "Celtic", 2), (124, "Rangers", 2), (336, "Sporting CP", 2), (383, "PSV Eindhoven", 2), (234, "Feyenoord", 2),
    (141, "Galatasaray", 2), (36, "Fenerbahçe", 2), (114, "Beşiktaş", 2),
]
# Länder: Transfermarkts ID för A-landslaget (kontrollerat mot kända spelare), svenskt namn, nivå.
NATIONS = [
    (3557, "Sverige", 1), (3437, "Argentina", 1), (3439, "Brasilien", 1), (3262, "Tyskland", 1), (3377, "Frankrike", 1),
    (3299, "England", 1), (3375, "Spanien", 1), (3376, "Italien", 1), (3300, "Portugal", 1), (3379, "Nederländerna", 1),
    (3382, "Belgien", 1), (3556, "Kroatien", 1), (3449, "Uruguay", 1), (3436, "Danmark", 1),
    (3440, "Norge", 2), (3442, "Polen", 2), (3384, "Schweiz", 2), (3383, "Österrike", 2), (3445, "Tjeckien", 2),
    (3380, "Skottland", 2), (3381, "Turkiet", 2), (3378, "Grekland", 2), (3448, "Ryssland", 2), (3438, "Serbien", 2),
    (6303, "Mexiko", 2), (3505, "USA", 2), (3816, "Colombia", 2), (3700, "Chile", 2), (3435, "Japan", 2),
    (3589, "Sydkorea", 2), (3444, "Nigeria", 2), (3441, "Ghana", 2), (3434, "Kamerun", 2), (3499, "Senegal", 2),
    (3591, "Elfenbenskusten", 2), (3575, "Marocko", 2), (3699, "Ukraina", 2), (3468, "Ungern", 2), (3864, "Wales", 2),
    (3433, "Australien", 2), (3446, "Bosnien och Hercegovina", 2), (3503, "Slovakien", 2), (3574, "Island", 2),
    (3443, "Finland", 2), (3614, "Algeriet", 2),
]
BIG5 = {"GB1", "ES1", "IT1", "L1", "FR1"}
COMP_W = {"CL": 1.0, "CLQ": 0.12, "EL": 0.45, "UEFA": 0.45, "ELQ": 0.08, "NL1": 0.15, "PO1": 0.15, "TR1": 0.12, "BE1": 0.12,
          "SC1": 0.10, "BRA1": 0.12, "MLS1": 0.10, "RU1": 0.10, "UKR1": 0.08, "GB2": 0.08, "ES2": 0.05, "IT2": 0.05, "L2": 0.05, "FR2": 0.04,
          "FAC": 0.08, "CDR": 0.08, "CIT": 0.08, "DFB": 0.08, "FRC": 0.08, "CGB": 0.06}
for c in BIG5:
    COMP_W[c] = 0.5


def open_csv(key, local):
    if local:
        return open(os.path.join(local, FILES[key]), encoding="utf-8", newline="")
    path = os.path.join(tempfile.gettempdir(), "fotbollsspelen_lp_" + key + ".csv")
    print("Hämtar", FILES[key], "…", flush=True)
    urllib.request.urlretrieve(BASE + FILES[key], path)
    return open(path, encoding="utf-8", newline="")


def num(x, d=0.0):
    try:
        return float(x)
    except (TypeError, ValueError):
        return d


def clip01(x):
    return max(0.0, min(1.0, x))


def build(players_path, local):
    pj = json.load(open(players_path, encoding="utf-8"))
    ids = pj["clubIds"]
    P = pj["players"]
    pid_of = {p[0]: i for i, p in enumerate(P)}
    club_tier = {c[0]: c[2] for c in CLUBS}

    # --- marknadsvärde (peak)
    mv = collections.defaultdict(float)
    with open_csv("mv", local) as f:
        for r in csv.DictReader(f):
            v = num(r["value"])
            pid = int(r["player_id"])
            if v > mv[pid]:
                mv[pid] = v

    # --- position (målvakter och försvarare gör få mål, så mål och assist väger mindre för dem)
    pos = {}
    born = {}      # födelseår
    ended = {}     # år då karriären tog slut (pensionerad eller klubblös), saknas = aktiv spelare
    with open_csv("profiles", local) as f:
        for r in csv.DictReader(f):
            pid = int(r["player_id"])
            pos[pid] = r["main_position"]
            dob = (r.get("date_of_birth") or "")[:4]
            if dob.isdigit():
                born[pid] = int(dob)
            if r.get("current_club_name") in ("Retired", "Without Club", "Career break", "Unknown", "---") or r.get("current_club_id") in ("123", "515", "75", "2113"):
                yj = (r.get("joined") or "")[:4]
                if yj.isdigit():
                    ended[pid] = int(yj)

    # --- landslag
    rows = []
    team_max = collections.defaultdict(int)
    with open_csv("nat", local) as f:
        for r in csv.DictReader(f):
            m = int(num(r["matches"])); t = int(r["team_id"])
            rows.append((int(r["player_id"]), t, m, int(num(r["goals"]))))
            if m > team_max[t]:
                team_max[t] = m
    nation_ids = {n[0] for n in NATIONS}
    # A-landslag: lag där någon har minst 50 landskamper (ungdomslag når inte dit) samt de kontrollerade ID:na.
    senior = {t for t, m in team_max.items() if m >= 50} | nation_ids
    caps = collections.defaultdict(int); ngoals = collections.defaultdict(int)
    nat_members = collections.defaultdict(set)
    for pid, t, m, g in rows:
        if t in senior:
            caps[pid] += m; ngoals[pid] += g
        if t in nation_ids and m >= 1:
            nat_members[t].add(pid)

    # --- exponering på stora scener
    expo = collections.defaultdict(float); ga = collections.defaultdict(float)
    with open_csv("perf", local) as f:
        for r in csv.DictReader(f):
            w = COMP_W.get(r["competition_id"])
            if not w:
                continue
            pid = int(r["player_id"])
            mins = num(r["minutes_played"], 0.0)
            if mins <= 0:
                mins = num(r["nb_on_pitch"]) * 55.0
            if mins <= 0 and num(r["goals"]) + num(r["assists"]) <= 0:
                continue
            tw = 1.0 + 1.0 * (club_tier.get(int(r["team_id"]), 0) == 1) + 0.4 * (club_tier.get(int(r["team_id"]), 0) == 2)
            expo[pid] += mins * w * tw
            ga[pid] += (num(r["goals"]) + num(r["assists"])) * w * tw

    # --- rangordning per signal mot alla spelare som finns i spelets datafil
    allp = [p[0] for p in P]

    def ranker(vals):
        pos = sorted(v for v in (vals(p) for p in allp) if v > 0)
        n = len(pos)
        def rank(pid):
            v = vals(pid)
            if v <= 0 or n == 0:
                return 0.0
            return bisect.bisect_left(pos, v) / n
        return rank
    r_mv = ranker(lambda p: mv.get(p, 0.0))
    r_caps = ranker(lambda p: caps.get(p, 0) + 3 * ngoals.get(p, 0) ** 0.7)
    r_expo = ranker(lambda p: expo.get(p, 0.0))
    r_ga = ranker(lambda p: ga.get(p, 0.0))

    # Absoluta mått (0..1) kompletterar rangerna: rangerna skiljer de många okända åt, de absoluta måtten
    # skiljer toppen åt (annars hamnar alla stjärnor på 0,99+). Taken är valda så att toppspelare når nära 1.
    def a_mv(pid):
        v = mv.get(pid, 0.0)
        return clip01((math.log10(v) - 5.3) / (8.3 - 5.3)) if v > 0 else 0.0
    def a_caps(pid):
        return clip01(math.log1p(caps.get(pid, 0) + 3 * ngoals.get(pid, 0) ** 0.7) / math.log1p(220))
    def a_expo(pid):
        return clip01(math.log1p(expo.get(pid, 0.0)) / math.log1p(40000))
    def a_ga(pid):
        return clip01(math.log1p(ga.get(pid, 0.0)) / math.log1p(500))

    def comps(pid):
        return {"mv": 0.5 * r_mv(pid) + 0.5 * a_mv(pid), "caps": 0.5 * r_caps(pid) + 0.5 * a_caps(pid),
                "expo": 0.5 * r_expo(pid) + 0.5 * a_expo(pid), "ga": 0.5 * r_ga(pid) + 0.5 * a_ga(pid)}

    # Närhet i tiden: aktiva spelare, särskilt unga som just kommit upp, är kända för alla som följer laget nu även om
    # datan om dem är tunn (lågt marknadsvärde, få matcher). Spelare som slutade för länge sedan är svårare att
    # komma på, så de blir mindre kända (= mer poäng). Stjärnor påverkas knappt (justeringen skalas med f och 1-f).
    NOW = datetime.date.today().year
    def nearness(pid):
        e = ended.get(pid)
        if e is None:
            return 1.0
        return math.exp(-max(0, NOW - e) / 10.0)     # slutade i år = 1, för 10 år sedan = 0,37, för 20 år sedan = 0,14
    def recency_adjust(pid, f):
        n = nearness(pid)
        c = 2 * n - 1                                # +1 aktiv ... -1 för länge sedan
        up, down = 0.25 * max(0.0, c), max(0.0, -c)
        if pid not in ended and pid in born:         # unga aktiva: få matcher och lågt värde är normalt, inte obskyrt
            up = max(up, 0.60 * clip01((24 - (NOW - born[pid])) / 6.0))
        return clip01(f + up * (1 - f) - 1.8 * down * f * (1 - f) ** 2)

    def fame(pid):
        c = comps(pid)
        w_ga = {"Goalkeeper": 0.0, "Defender": 0.06}.get(pos.get(pid, ""), 0.18)
        scale = (1 - w_ga) / 0.80   # fördela resten på övriga signaler i samma proportioner
        base = scale * (0.34 * c["mv"] + 0.24 * c["expo"] + 0.22 * c["caps"]) + w_ga * c["ga"]
        best = max(c["mv"], c["expo"], c["caps"], c["ga"] if w_ga else 0.0)
        # Riktigt stark på en enskild signal lyfter indexet (veteraner, unga stjärnor).
        star = clip01((best - 0.80) / 0.15)
        f = base + 0.35 * star * (1 - base)
        # Mycket högt marknadsvärde ger alltid hög kändhet, oavsett kort karriär.
        mvp = mv.get(pid, 0.0)
        if mvp >= 60e6:
            f = max(f, 0.80 + 0.20 * clip01((math.log10(mvp) - math.log10(60e6)) / (math.log10(200e6) - math.log10(60e6))))
        return recency_adjust(pid, clip01(f))

    # --- medlemmar per lag
    club_members = {}
    cid_idx = {cid: i for i, cid in enumerate(ids)}
    by_club = collections.defaultdict(list)
    for i, p in enumerate(P):
        for ci in p[2]:
            by_club[ids[ci]].append(p[0])
    entities = []
    cache = {}
    def F(pid):
        if pid not in cache:
            cache[pid] = fame(pid)
        return cache[pid]

    def points_for(members):
        # Rangordna medlemmarna efter F: högst F = mest känd = 1 poäng.
        order = sorted(members, key=lambda p: -F(p))
        n = len(order)
        out = []
        i = 0
        while i < n:
            j = i
            while j + 1 < n and abs(F(order[j + 1]) - F(order[i])) < 1e-9:
                j += 1
            mid = (i + j) / 2.0           # lika kändhet ger lika poäng
            r = mid / max(1, n - 1)       # 0 = mest känd, 1 = minst känd
            for k in range(i, j + 1):
                out.append((order[k], r, F(order[k])))
            i = j + 1
        return out

    def curve(r, f):
        # Rangen i laget (r) och kändheten i absolut mening (f) vägs ihop. Absolut kändhet hindrar att en
        # tredjemålvakt i ett litet lag får 1 poäng bara för att laget har få kända spelare.
        r2 = r ** 0.85
        x = 0.6 * r2 + 0.4 * (1 - f)
        # x är 0..1; sprid ut så att toppen verkligen når 1 och botten 100.
        return x

    for cid, name, tier in CLUBS:
        mem = [p for p in by_club.get(cid, []) if p in pid_of]
        entities.append(("c%d" % cid, name, "klubb", tier, mem))
    for tid, name, tier in NATIONS:
        mem = [p for p in nat_members.get(tid, set()) if p in pid_of]
        entities.append(("n%d" % tid, name, "land", tier, mem))

    # Kandidatpoäng per lag: normalisera x inom laget till 1..100 så att varje lag har både 1:or och 100:or.
    out_entities = []
    stats = {}
    for eid, name, kind, tier, mem in entities:
        if len(mem) < 60:
            print("  hoppar över %s (för få spelare: %d)" % (name, len(mem)))
            continue
        pr = points_for(mem)
        xs = [curve(r, f) for _, r, f in pr]
        lo, hi = min(xs), max(xs)
        flat = []
        for (pid, r, f), x in zip(pr, xs):
            pts = 1 + round(99 * (x - lo) / (hi - lo)) if hi > lo else 50
            flat.extend([pid, int(pts)])
        out_entities.append({"id": eid, "n": name, "t": kind, "tier": tier, "m": flat})
        stats[name] = len(mem)
    return out_entities, stats, F, comps, mv, caps, expo, P


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("outdir", nargs="?", default=".")
    ap.add_argument("--players", default="players.json")
    ap.add_argument("--local")
    ap.add_argument("--explain")
    ap.add_argument("--out")
    a = ap.parse_args()
    ents, stats, F, comps, mv, caps, expo, P = build(a.players, a.local)
    if a.explain:
        q = a.explain.lower()
        for p in P:
            if q in p[1].lower():
                c = comps(p[0])
                print("%-28s id=%-7d F=%.3f mv=%.1fM caps=%d expo=%.0f  %s" % (p[1], p[0], F(p[0]), mv.get(p[0], 0) / 1e6, caps.get(p[0], 0), expo.get(p[0], 0), {k: round(v, 2) for k, v in c.items()}))
    out = a.out or os.path.join(a.outdir, "lagprocenten.json")
    data = {"source": "https://github.com/salimt/football-datasets (Transfermarkt)", "built": datetime.date.today().isoformat(), "entities": ents}
    with open(out, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, separators=(",", ":"))
    print("Lag:", len(ents), "spelarposter:", sum(len(e["m"]) // 2 for e in ents), "->", out)


if __name__ == "__main__":
    main()

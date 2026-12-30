#!/usr/bin/env python3
"""
Uppdatera all spel-data med ett kommando (samma sak körs av GitHub-åtgärden "Uppdatera spel-data").

Användning:
  python3 uppdatera.py --data DIR [--spel alla|players,langd,...] [--site MAPP] [--skriv]

  --data   mapp med Transfermarkt-CSV-filerna (datalake/transfermarkt ur github.com/salimt/football-datasets)
  --spel   vilka delar som ska byggas, kommaseparerat. Standard: alla. Delar (i körordning):
           players, langd, mal, lagprocenten, lpspelare, karriarvagen, unik, hogrelagre, kedja, kanda, vemarjag, fyra, topp10
           OBS: byggs players.json om bör allt som beror på den byggas om, så kör helst "alla".
  --site   mappen med index.html (standard: mappen ovanför den här)
  --skriv  kopierar de färdiga och godkända filerna till --site. Utan --skriv görs bara en provkörning.

Allt byggs först i en tillfällig mapp och kontrolleras (giltig JSON, inte tom, inte plötsligt mycket mindre än förra gången).
Faller en kontroll sparas ingenting över de gamla filerna.
"""
import argparse, json, os, shutil, subprocess, sys, tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
# (nyckel, skript, fil som skapas, funktion som ger argumenten)
STEPS = [
    ("players",      "build_players_data.py", "players.json",        lambda W, D: [W, "--local", D]),
    ("langd",        "build_langd.py",        "langd.json",          lambda W, D: [W, "--local", D]),
    ("mal",          "build_mal.py",          "mal.json",            lambda W, D: [W, "--local", D]),
    ("lagprocenten", "build_lagprocenten.py", "lagprocenten.json",   lambda W, D: [W, "--players", W + "/players.json", "--local", D]),
    ("hogrelagre",   "build_hogrelagre.py",   "hogrelagre.json",     lambda W, D: [W + "/players.json", W, "--local", D]),
    ("kedja",        "build_kedja.py",        "kedja.json",          lambda W, D: [W + "/players.json", W, "--local", D]),
    ("lpspelare",    "build_lpspelare.py",    "lpspelare.json",      lambda W, D: [W, "--players", W + "/players.json", "--local", D]),
    ("karriarvagen", "build_karriarvagen.py", "karriarvagen.json",  lambda W, D: [W, "--players", W + "/players.json", "--kedja", W + "/kedja.json", "--lp", W + "/lpspelare.json"]),
    ("unik",         "build_unik.py",         "unik.json",           lambda W, D: [W, "--players", W + "/players.json", "--lp", W + "/lagprocenten.json", "--local", D]),
    ("kanda",        "build_kanda.py",        "kanda.json",          lambda W, D: [W, "--players", W + "/players.json", "--lp", W + "/lagprocenten.json"]),
    ("vemarjag",     "build_vemarjag2.py",    "vemarjag.json",       lambda W, D: [W + "/players.json", W, "--local", D]),
    ("fyra",         "build_fragor.py",       "fyra-alternativ.json", lambda W, D: ["--local", D, "--players", W + "/players.json", "--hl", W + "/hogrelagre.json", "--out", W + "/fyra-alternativ.json"]),
    ("topp10",       "build_topp10.py",       "topp10.json",         lambda W, D: []),
]
MIN_SHARE = 0.5   # nya filen får inte vara mindre än hälften av den gamla


def count(path):
    d = json.load(open(path, encoding="utf-8"))
    if isinstance(d, dict):
        for k in ("questions", "players", "words", "q", "teams", "rows"):
            if k in d and hasattr(d[k], "__len__"): return len(d[k]), k
        return len(d), "nycklar"
    return len(d), "poster"


def main():
    ap = argparse.ArgumentParser(description="Bygger om spelens JSON-filer ur Transfermarkt-datan.")
    ap.add_argument("--data", required=True); ap.add_argument("--spel", default="alla")
    ap.add_argument("--site", default=os.path.dirname(HERE)); ap.add_argument("--skriv", action="store_true")
    a = ap.parse_args()
    data = os.path.abspath(a.data); site = os.path.abspath(a.site)
    ddir = os.path.join(site, "data") if os.path.isdir(os.path.join(site, "data")) else site   # JSON-filerna ligger i data/
    if not os.path.isfile(os.path.join(data, "player_profiles", "player_profiles.csv")):
        sys.exit("Hittar inte player_profiles/player_profiles.csv i " + data + ". Peka --data på datalake/transfermarkt.")
    want = [s[0] for s in STEPS] if a.spel == "alla" else [x.strip() for x in a.spel.split(",") if x.strip()]
    bad = [w for w in want if w not in [s[0] for s in STEPS]]
    if bad: sys.exit("Okänd del: " + ", ".join(bad))
    if "players" in want and len(want) < len(STEPS):
        print("OBS: players.json byggs om men inte allt som beror på den. Kör helst 'alla'.")
    W = tempfile.mkdtemp(prefix="uppdatera_")
    for f in os.listdir(ddir):   # börja från nuvarande filer, så delbyggen har det de behöver
        if f.endswith(".json"): shutil.copy(os.path.join(ddir, f), W)
    env = dict(os.environ, SITE=W, TM=data.rstrip("/") + "/", T10CACHE=os.path.join(W, ".t10cache.pkl"), PYTHONIOENCODING="utf-8")
    ok = True; rapport = []
    for key, script, fil, args in STEPS:
        if key not in want: continue
        print("\n=== " + key + " (" + script + ")", flush=True)
        r = subprocess.run([sys.executable, os.path.join(HERE, script)] + args(W, data), env=env, cwd=W)
        new = os.path.join(W, fil); old = os.path.join(ddir, fil)
        if r.returncode != 0: ok = False; rapport.append((fil, "FEL: skriptet misslyckades")); print("  -> misslyckades"); continue
        try: n, what = count(new)
        except Exception as e: ok = False; rapport.append((fil, "FEL: ogiltig JSON (" + str(e)[:60] + ")")); continue
        if n == 0: ok = False; rapport.append((fil, "FEL: tom fil")); continue
        if os.path.exists(old):
            try: n0 = count(old)[0]
            except Exception: n0 = 0
            if n0 and os.path.getsize(new) < MIN_SHARE * os.path.getsize(old):
                ok = False; rapport.append((fil, "FEL: " + str(os.path.getsize(new)) + " byte mot förra " + str(os.path.getsize(old)) + " (för mycket mindre)")); continue
            rapport.append((fil, "ok: %d %s (förra gången %d)" % (n, what, n0)))
        else: rapport.append((fil, "ok: %d %s (ny)" % (n, what)))
    print("\n=== Resultat")
    for f, t in rapport: print("  %-22s %s" % (f, t))
    if not ok: sys.exit("\nNågot gick fel. Inga filer har ersatts. Arbetsmapp: " + W)
    if a.skriv:
        for key, script, fil, args in STEPS:
            if key in want: shutil.copy(os.path.join(W, fil), os.path.join(ddir, fil))
        print("\nFärdigt: filerna är kopierade till " + site)
    else: print("\nProvkörning klar. Kör med --skriv för att spara filerna i " + ddir + " (arbetsmapp: " + W + ")")


if __name__ == "__main__":
    main()

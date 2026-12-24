#!/usr/bin/env python3
"""
Bygger mal.json till läget "Antal mål" i Femmanalaget.

För varje spelare summeras mål i alla klubblag och alla tävlingar som finns i Transfermarkt-datan
(github.com/salimt/football-datasets, tabellen player_performances). Landslagsmål ingår inte.
Observera: tabellen börjar med säsongen 2000/01, så mål före dess saknas. För spelare som började före
2000 är summan alltså lägre än den verkliga. Inget är påhittat eller uppskattat, det är bara det som finns i datan.

Användning:
  python3 build_mal.py [utmapp]                hämtar data från GitHub
  python3 build_mal.py [utmapp] --local DIR    CSV-filer från DIR (datalake/transfermarkt)
"""
import csv, json, os, sys, collections, datetime, tempfile, urllib.request, argparse

BASE = "https://media.githubusercontent.com/media/salimt/football-datasets/main/datalake/transfermarkt/"
PERF = "player_performances/player_performances.csv"
NAT = "player_national_performances/player_national_performances.csv"


def open_csv(rel, local):
    if local:
        return open(os.path.join(local, rel), encoding="utf-8", newline="")
    path = os.path.join(tempfile.gettempdir(), "fotbollsspelen_mal_" + rel.split("/")[0] + ".csv")
    print("Hämtar", rel, "…", flush=True)
    urllib.request.urlretrieve(BASE + rel, path)
    return open(path, encoding="utf-8", newline="")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("outdir", nargs="?", default=".")
    ap.add_argument("--local")
    a = ap.parse_args()
    with open_csv(NAT, a.local) as f:
        nat_teams = {r["team_id"] for r in csv.DictReader(f)}
    goals = collections.Counter()
    first = {}
    with open_csv(PERF, a.local) as f:
        for r in csv.DictReader(f):
            if r["team_id"] in nat_teams:
                continue
            try:
                g = int(float(r["goals"] or 0))
            except ValueError:
                continue
            if g > 0:
                goals[int(r["player_id"])] += g
    flat = []
    for pid, g in sorted(goals.items()):
        flat.extend([pid, g])
    out = os.path.join(a.outdir, "mal.json")
    data = {"source": "https://github.com/salimt/football-datasets (Transfermarkt, player_performances)",
            "built": datetime.date.today().isoformat(),
            "note": "Mål i klubblag, alla tävlingar, från säsongen 2000/01.", "goals": flat}
    with open(out, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, separators=(",", ":"))
    print("Spelare med mål:", len(goals), "störst:", max(goals.values()), "->", out)


if __name__ == "__main__":
    main()

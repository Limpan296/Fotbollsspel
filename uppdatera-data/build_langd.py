#!/usr/bin/env python3
"""
Bygger langd.json till läget "Längd" i Femmanalaget: spelarens längd i centimeter ur Transfermarkt-datan
(github.com/salimt/football-datasets, tabellen player_profiles). Spelare utan registrerad längd
saknas i filen och ger 0 poäng. Orimliga värden (under 150 eller över 215 cm) tas bort.

Användning:
  python3 build_langd.py [utmapp]                hämtar data från GitHub
  python3 build_langd.py [utmapp] --local DIR    CSV-filer från DIR (datalake/transfermarkt)
"""
import csv, json, os, datetime, tempfile, urllib.request, argparse

BASE = "https://media.githubusercontent.com/media/salimt/football-datasets/main/datalake/transfermarkt/"
PROF = "player_profiles/player_profiles.csv"


def open_csv(rel, local):
    if local:
        return open(os.path.join(local, rel), encoding="utf-8", newline="")
    path = os.path.join(tempfile.gettempdir(), "fotbollsspelen_langd_" + rel.split("/")[0] + ".csv")
    print("Hämtar", rel, "…", flush=True)
    urllib.request.urlretrieve(BASE + rel, path)
    return open(path, encoding="utf-8", newline="")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("outdir", nargs="?", default=".")
    ap.add_argument("--local")
    a = ap.parse_args()
    flat, n = [], 0
    with open_csv(PROF, a.local) as f:
        for r in csv.DictReader(f):
            try:
                h = int(round(float(r["height"] or 0)))
            except ValueError:
                continue
            if 150 <= h <= 215:
                flat.extend([int(r["player_id"]), h]); n += 1
    out = os.path.join(a.outdir, "langd.json")
    data = {"source": "https://github.com/salimt/football-datasets (Transfermarkt, player_profiles)",
            "built": datetime.date.today().isoformat(), "note": "Längd i cm.", "cm": flat}
    with open(out, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, separators=(",", ":"))
    print("Spelare med längd:", n, "->", out)


if __name__ == "__main__":
    main()

#!/usr/bin/env python3
"""
Bygger kanda.json till spelet Bokstavsjakten: kända fotbollsspelare som kan skrivas med ett enda namn
(Rooney, Messi, Zlatan, Neymar). Ordet är efternamnet (eller enordsnamnet) och fungerar bara om ordet pekar ut spelaren
tydligt, enligt samma regel som svaren i övriga spel (ordet är ovanligt eller spelaren är tydligt mest känd med det).
Urvalet är spelare som i Lågprocenten (lagprocenten.json) räknas som riktigt kända i minst ett storlag, alltså som får
högst --maxpoang poäng där och dessutom har ett högt "fame" (--minfame) eller ger 2 poäng eller mindre. Det ger spelare som folk faktiskt känner igen, inte bara dem med högt marknadsvärde.

Användning: python3 build_kanda.py [utmapp] [--players players.json] [--lp lagprocenten.json] [--maxpoang 6] [--max 500]
"""
import json, os, re, sys, argparse, unicodedata, datetime, collections

PARTICLES = {"de", "van", "der", "den", "da", "dos", "das", "di", "del", "della", "von", "el", "al", "le", "la", "bin", "ter", "ten", "mac", "mc", "dal", "do", "du", "st"}
# Ord som urvalet tar med men som få känner igen. Lägg till fler här om något känns för obskyrt.
EXCLUDE = set("GULÁCSI HRADECKY NAGATOMO GUARDADO IWOBI SABITZER LOOKMAN MARMOUSH MUANI ANGUISSA SIGURDSSON ARNAUTOVIC AKINFEEV SAVIC DEST DIGNE OYARZABAL CELSO PAREDES KULUSEVSKI KUBO MAZRAOUI BLIND SIMÃO MANDŽUKIĆ CRISTANTE DIER KOUNDÉ".split())
FIRST_NAME_KNOWN = {"Zlatan Ibrahimović": "Zlatan", "Cristiano Ronaldo": "Ronaldo", "Ronaldo": "Ronaldo"}   # kända på förnamn / smeknamn
NAME_COMMON_MAX, NAME_DOMINANCE, NAME_MIN_FAME = 70, 1.6, 40   # samma regel som i spelet


def norm(s):
    s = unicodedata.normalize("NFD", s.lower())
    s = "".join(c for c in s if unicodedata.category(c) != "Mn")
    return re.sub(r"[^a-z0-9]+", " ", s).split()


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("outdir", nargs="?", default=".")
    ap.add_argument("--players", default="players.json")
    ap.add_argument("--lp", default="lagprocenten.json")
    ap.add_argument("--maxpoang", type=int, default=6)
    ap.add_argument("--minfame", type=int, default=60)   # marknadsvärde/storklubbar, så att inte bara kända i ett litet landslag kommer med
    ap.add_argument("--max", type=int, default=500)
    a = ap.parse_args()
    P = json.load(open(a.players, encoding="utf-8"))["players"]
    fame = lambda p: p[3] if len(p) > 3 and p[3] else 0
    cnt, top = collections.Counter(), {}
    for p in P:
        for t in set(norm(p[1])):
            cnt[t] += 1
            f = fame(p); e = top.setdefault(t, [-1, -1])
            if f > e[0]: e[1] = e[0]; e[0] = f
            elif f > e[1]: e[1] = f
    best = {}
    for e in json.load(open(a.lp, encoding="utf-8"))["entities"]:
        m = e["m"]
        for i in range(0, len(m), 2):
            if m[i] not in best or m[i + 1] < best[m[i]]:
                best[m[i]] = m[i + 1]
    out, seen = [], set()
    cand = [p for p in P if best.get(p[0], 999) <= a.maxpoang and (fame(p) >= a.minfame or best[p[0]] <= 2)]
    for p in sorted(cand, key=lambda p: (best[p[0]], -fame(p))):
        name = p[1]
        toks = name.split()
        if any(t.lower() in PARTICLES for t in toks[:-1]) and len(toks) > 1 and name not in FIRST_NAME_KNOWN:
            continue
        word = FIRST_NAME_KNOWN.get(name) or toks[-1]
        if word.upper() in EXCLUDE:
            continue
        n = norm(word)
        if len(n) != 1:
            continue
        key = n[0]
        L = len(key)
        if L < 4 or L > 11 or key in seen or not word.replace("-", "").isalpha() or "-" in word:
            continue
        c = cnt[key]
        if c > 2:
            e = top[key]; other = e[1] if e[0] == fame(p) else e[0]
            if not (c <= NAME_COMMON_MAX and fame(p) >= NAME_MIN_FAME and fame(p) >= NAME_DOMINANCE * other):
                continue
        seen.add(key)
        out.append([word.upper(), p[0], name, fame(p)])
        if len(out) >= a.max:
            break
    path = os.path.join(a.outdir, "kanda.json")
    json.dump({"source": "players.json (Transfermarkt)", "built": datetime.date.today().isoformat(),
               "note": "[ord, spelar-id, fullständigt namn, kändhet]", "words": out}, open(path, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    print(len(out), "ord ->", path)
    print(" ".join(w[0] for w in out[:120]))


if __name__ == "__main__":
    main()

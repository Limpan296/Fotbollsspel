// Onlinemotorn.
import { remaining } from '../answer.js';
import { FQDEF, KK, me } from '../constants.js';
import { hostPick, shuffle } from './hogre-lagre.js';
import { isFQ, qn } from '../helpers.js';
import {
  S,
  cur,
  fqPool,
  fqQs,
  hSent,
  isHost,
  kkPool,
  net,
  set_fqPool,
  set_hSent,
  set_kkPool,
  set_lastGuessSend,
} from '../state.js';
import { render } from '../views.js';

/* ---------- Fyra alternativ (värden äger rätt svar; frågorna kommer ur det lokala biblioteket) ---------- */


export function loadFQ(g) {
  if (g === KK) {   // Klubbkoll: egen frågefil (arenor och smeknamn), samma format
    if (kkPool) return Promise.resolve(kkPool);
    return fetch("data/klubbkoll.json").then(function (r) { if (!r.ok) throw new Error("kk"); return r.json(); }).then(function (d) { set_kkPool((d.questions || []).filter(function (q) { return q.q && q.c && q.d && q.d.length === 3; })); return kkPool; });
  }
  if (fqPool) return Promise.resolve(fqPool);
  function get(u, must) { return fetch(u).then(function (r) { if (!r.ok) throw new Error("fq"); return r.json(); }).then(function (d) { return d.questions || []; }, function (e) { if (must) throw e; return []; }); }
  // fyra-alternativ.json (Transfermarkt) är obligatorisk; fragor_wikidata.json (valfri, byggs med uppdatera-data/build_wikidata.py) läggs till om den finns.
  return Promise.all([get("data/fyra-alternativ.json", true), get("data/fragor_wikidata.json", false)]).then(function (r) {
    var seen = {}, all = [];
    r[0].concat(r[1]).forEach(function (q) {
      var k = q.q + "|" + q.c;
      if (seen[k] || !q.q || !q.c || !q.d || q.d.length !== 3) return;
      if (!q.l) q.l = FQDEF[q.k] || 2;
      seen[k] = 1; all.push(q);
    });
    set_fqPool(all); return fqPool;
  });
}

export function pickFQ() {
  var rec = [];
  var rkey = S.game === KK ? "klubbkoll-recent" : "fyra-alternativ-recent", pool = S.game === KK ? kkPool : fqPool;
  try { rec = JSON.parse(localStorage.getItem(rkey) || "[]"); if (!Array.isArray(rec)) rec = []; } catch (e) { rec = []; }
  var byG = {};
  pool.forEach(function (q) { (byG[q.g] = byG[q.g] || []).push(q); });
  var groups = Object.keys(byG), out = [], usedG = {}, usedP = {}, n = qn();
  var want = { latt: 1, medel: 2, svar: 3 }[S.level] || 0;   // 0 = Blandad (alla nivåer)
  // Helt slumpmässig kategori för varje fråga (alla kategorier väger lika, ingen kategori två gånger i samma omgång när det går).
  for (var slot = 0; slot < n; slot++) {
    var q = null;
    // Steg 0: ny kategori, rätt nivå, inte nyss spelad. 1: samma kategori får återkomma. 2: nyss spelade tillåts. 3: nivån släpps (om rätt nivå tar slut).
    for (var pass = 0; pass < 4 && !q; pass++) {
      var gs = shuffle(groups.filter(function (g) { return pass > 0 || !usedG[g]; }));
      for (var gi = 0; gi < gs.length && !q; gi++) {
        var c = byG[gs[gi]].filter(function (x) { return (pass > 1 || rec.indexOf(x.id) < 0) && (pass > 2 || !want || x.l === want) && !(x.p != null && usedP[x.p]) && out.every(function (o) { return o.q !== x.q; }); });
        if (c.length) q = c[Math.floor(Math.random() * c.length)];
      }
    }
    if (!q) return null;
    usedG[q.g] = 1; if (q.p != null) usedP[q.p] = 1;
    var opts = shuffle([q.c].concat(q.d));
    out.push({ id: q.id, l: q.l, g: q.g, q: q.q, o: opts, a: opts.indexOf(q.c), e: q.e || "" });
  }
  try { localStorage.setItem(rkey, JSON.stringify(out.map(function (x) { return x.id; }).concat(rec).slice(0, 500))); } catch (e) { /* ignore */ }
  return out;
}

export function toRevealFQ() {
  var f = fqQs[S.qi];
  S.players.forEach(function (p) {
    var c = cur[p.pid], ok = !!c && c.s === f.a;
    (S.hist[p.pid] = S.hist[p.pid] || []).push({ pts: ok ? 1 : 0, s: c ? c.s : -1, ok: ok });
    S.totals[p.pid] = (S.totals[p.pid] || 0) + (ok ? 1 : 0);
  });
  S.reveals[S.qi] = { q: f.q, o: f.o, a: f.a, e: f.e };
  S.phase = "reveal"; S.deadline = 0; S.ready = {};
}

export function fqPickOpt(i) {
  if (!S || S.phase !== "q" || !isFQ() || S.answered[me.pid] || (hSent && hSent.q === S.qi) || remaining() <= 0) return;
  set_hSent({ q: S.qi, s: i });
  if (isHost) hostPick(me.pid, S.qi, i);
  else { set_lastGuessSend(Date.now()); net.send({ t: "pick", pid: me.pid, q: S.qi, s: i }); }
  render();
}

// Onlinemotorn.
import { FS } from '../constants.js';
import { shuffle } from './hogre-lagre.js';
import { toRevealLPS } from './lagprocenten-spelare.js';
import { piOf } from './vem-ar-jag.js';
import { el, poang, qn } from '../helpers.js';
import { S, cur, lpPool, mine, set_lpPool } from '../state.js';

/* ---------- Lågprocenten (kändhetspoängen ligger i lagprocenten.json; värden räknar om poängen och rättar) ---------- */
export function loadLP() {
  if (lpPool) return Promise.resolve(lpPool);
  return fetch("data/lagprocenten.json").then(function (r) { if (!r.ok) throw new Error("lp"); return r.json(); }).then(function (d) {
    var by = {};
    d.entities.forEach(function (e) {
      var map = {};
      for (var i = 0; i < e.m.length; i += 2) map[e.m[i]] = e.m[i + 1];
      e.map = map; e.idx = null; by[e.id] = e;
    });
    set_lpPool({ list: d.entities, by: by });
    return lpPool;
  });
}

export function lpIdx(e) {   // spelarnas platser i players.json för de som har spelat för laget (för namnsökningen)
  if (!e.idx) { e.idx = []; for (var i = 0; i < e.m.length; i += 2) { var pi = piOf(e.m[i]); if (pi != null) e.idx.push(pi); } }
  return e.idx;
}

export function lpScore(eid, pid) {
  var e = lpPool && lpPool.by[eid];
  return e && typeof pid === "number" && e.map[pid] != null ? e.map[pid] : null;
}

export function lpLabel(p) {
  return p <= 5 ? "Superstjärna" : p <= 15 ? "Stjärna" : p <= 30 ? "Välkänd" : p <= 50 ? "Känd" : p <= 70 ? "Lite okänd" : p <= 85 ? "Okänd" : "Lågprocent!";
}

export function pickLP() {
  var rec = [];
  try { rec = JSON.parse(localStorage.getItem("lagprocenten-recent") || "[]"); if (!Array.isArray(rec)) rec = []; } catch (e) { rec = []; }
  var n = qn(), nLand = Math.floor(n / 2) + (n % 2 && Math.random() < 0.5 ? 1 : 0), kinds = [], i;
  for (i = 0; i < n; i++) kinds.push(i < nLand ? "land" : "klubb");
  kinds = shuffle(kinds);
  var used = {}, out = [];
  kinds.forEach(function (k) {
    var c = lpPool.list.filter(function (e) { return e.t === k && !used[e.id]; });
    if (!c.length) c = lpPool.list.filter(function (e) { return !used[e.id]; });
    var w = c.map(function (e) { var r = rec.indexOf(e.id); return (e.tier === 1 ? 2.5 : 1) * (r < 0 ? 1 : Math.max(0.03, Math.pow(Math.min(1, (r + 1) / 60), 1.5))); });
    var x = Math.random() * w.reduce(function (a, b) { return a + b; }, 0), j = 0;
    while (j < c.length - 1 && x >= w[j]) { x -= w[j]; j++; }
    var e2 = c[j]; used[e2.id] = 1;
    out.push({ clubs: [e2.n], k: e2.t, e: e2.id });
  });
  try { localStorage.setItem("lagprocenten-recent", JSON.stringify(out.map(function (q) { return q.e; }).concat(rec.filter(function (x) { return out.every(function (q) { return q.e !== x; }); })).slice(0, 120))); } catch (e) { /* ignore */ }
  return out;
}

export function evalLP(input, q) {
  if (!lpPool) return { err: "Spelardatan laddas fortfarande." };
  var e = lpPool.by[q.e];
  if (!e) return { err: "Frågan saknas. Vänta på nästa." };
  var qt = FS.tokens(input), qf = qt.join(" ");
  if (!qf) return { err: "Skriv en spelare." };
  var inT = FS.bestMatch(qt, qf, lpIdx(e)), hit = inT, any = null;
  if (inT.score < 0.95) {
    any = FS.bestMatch(qt, qf, FS.allIdx());
    if (any.pi >= 0 && (inT.pi < 0 || any.score > inT.score + 0.1)) hit = any;
  }
  if (hit.pi < 0) return { err: FS.nfMsg(input, inT.vague || (any && any.vague)) };
  var p = FS.DB.players[hit.pi], pts = e.map[p[0]];
  if (mine.indexOf(p[0]) >= 0) return { err: p[1] + " har du redan använt. Välj någon annan." };
  if (pts == null) return { err: p[1] + " finns inte bland spelarna som har spelat för " + e.n + " i datan. Försök med någon annan." };
  return { a: { id: p[0], name: p[1], pts: pts, clubs: [], hits: null, club: null } };
}

export function toRevealLP() {
  if (S.questions[S.qi].k === "spelare") { toRevealLPS(); return; }
  var q = S.questions[S.qi], e = lpPool.by[q.e], lo = null, hi = null, i;
  for (i = 0; i < e.m.length; i += 2) {
    if (!lo || e.m[i + 1] < lo[1]) lo = [e.m[i], e.m[i + 1]];
    if (!hi || e.m[i + 1] > hi[1]) hi = [e.m[i], e.m[i + 1]];
  }
  function nm(x) { var pi = piOf(x[0]); return [pi != null ? FS.DB.players[pi][1] : "?", x[1]]; }
  S.players.forEach(function (p) {
    var a = cur[p.pid] || { id: null, name: p.on ? "Svarade inte" : "Frånkopplad", pts: 0 };
    (S.hist[p.pid] = S.hist[p.pid] || []).push(a);
    S.totals[p.pid] = (S.totals[p.pid] || 0) + a.pts;
  });
  S.reveals[S.qi] = { n: e.n, k: e.t, hi: nm(hi), lo: nm(lo), cnt: e.m.length / 2 };
  S.phase = "reveal"; S.deadline = 0; S.ready = {};
}

export function lpCard(prefix, a) {
  var li = el("li", "pick"), head = el("div", "pick-head");
  head.appendChild(el("span", "pick-name", (prefix ? prefix + ": " : "") + a.name));
  head.appendChild(el("span", "pick-pts", poang(a.pts)));
  li.appendChild(head);
  if (a.id != null) {
    var m = el("div", "lp-meter"), f = el("span"); f.style.width = Math.max(2, a.pts) + "%"; m.appendChild(f); li.appendChild(m);
    var ch = el("div", "chips"); ch.appendChild(el("span", "chip hit", lpLabel(a.pts))); li.appendChild(ch);
  }
  return li;
}

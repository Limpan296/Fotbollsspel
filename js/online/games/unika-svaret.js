// Onlinemotorn.
import { FS } from '../constants.js';
import { piOf } from './vem-ar-jag.js';
import { el, qn } from '../helpers.js';
import { S, cur, set_unPool, unPool } from '../state.js';

/* ---------- Unika svaret (frågor i unik.json; värden kontrollerar att spelaren passar och räknar poängen) ---------- */
export function loadUN() {
  if (unPool) return Promise.resolve(unPool);
  return fetch("data/unik.json").then(function (r) { if (!r.ok) throw new Error("un"); return r.json(); }).then(function (d) {
    var by = {};
    d.q.forEach(function (q) { by[q.i] = q; });
    set_unPool({ list: d.q, by: by });
    return unPool;
  });
}

export function unSet(q) { if (!q.set) { q.set = {}; q.ids.forEach(function (id) { q.set[id] = 1; }); } return q.set; }

export function unIdx(q) {
  if (!q.idx) { q.idx = []; q.ids.forEach(function (id) { var pi = piOf(id); if (pi != null) q.idx.push(pi); }); }
  return q.idx;
}

export const UNSHARE = { "land-klubb": 0.35, "land-pos-klubb": 0.20, "par": 0.28, "lista": 0.17 };

 // hur ofta varje frågetyp dras
export function pickUN() {
  var rec = [];
  try { rec = JSON.parse(localStorage.getItem("unika-recent") || "[]"); if (!Array.isArray(rec)) rec = []; } catch (e) { rec = []; }
  var out = [], used = {}, kinds = {}, n = qn(), i;
  for (i = 0; i < n; i++) {
    var c = unPool.list.filter(function (q) { return !used[q.i]; });
    var cntK = {};
    c.forEach(function (q) { cntK[q.k] = (cntK[q.k] || 0) + 1; });
    var w = c.map(function (q) { var r = rec.indexOf(q.i); return (UNSHARE[q.k] || 0.05) / cntK[q.k] * (kinds[q.k] ? 0.25 : 1) * (r < 0 ? 1 : Math.max(0.03, Math.pow(Math.min(1, (r + 1) / 150), 1.5))); });
    var x = Math.random() * w.reduce(function (a, b) { return a + b; }, 0), j = 0;
    while (j < c.length - 1 && x >= w[j]) { x -= w[j]; j++; }
    var q2 = c[j]; used[q2.i] = 1; kinds[q2.k] = 1;
    out.push({ clubs: [q2.t], k: "unik", e: q2.i });
  }
  try { localStorage.setItem("unika-recent", JSON.stringify(out.map(function (q) { return q.e; }).concat(rec.filter(function (x) { return !used[x]; })).slice(0, 250))); } catch (e) { /* ignore */ }
  return out;
}

export function evalUN(input, q) {
  if (!unPool) return { err: "Frågorna laddas fortfarande." };
  var e = unPool.by[q.e];
  if (!e) return { err: "Frågan saknas. Vänta på nästa." };
  var qt = FS.tokens(input), qf = qt.join(" ");
  if (!qf) return { err: "Skriv en spelare." };
  var inT = FS.bestMatch(qt, qf, unIdx(e)), hit = inT, any = null;
  if (inT.score < 0.95) {
    any = FS.bestMatch(qt, qf, FS.allIdx());
    if (any.pi >= 0 && (inT.pi < 0 || any.score > inT.score + 0.1)) hit = any;
  }
  if (hit.pi < 0) return { err: FS.nfMsg(input, inT.vague || (any && any.vague)) };
  var p = FS.DB.players[hit.pi];
  if (!unSet(e)[p[0]]) return { err: p[1] + " passar inte på frågan i datan. Försök med någon annan." };
  return { a: { id: p[0], name: p[1], pts: 0, clubs: [], hits: null, club: null } };
}

export function toRevealUN() {
  var q = S.questions[S.qi], e = unPool.by[q.e], set = unSet(e), cnt = {}, who = {};
  S.players.forEach(function (p) {
    var a = cur[p.pid];
    if (a && a.id != null) { cnt[a.id] = (cnt[a.id] || 0) + 1; (who[a.id] = who[a.id] || []).push(p.name); }
  });
  S.players.forEach(function (p) {
    var a = cur[p.pid], r;
    if (!a || a.id == null) r = { id: null, name: a ? a.name : (p.on ? "Svarade inte" : "Frånkopplad"), pts: a ? 0 : (p.on ? -1 : 0), st: a ? "ogiltigt" : "inget", w: [] };   // inget svar alls: -1 (frånkopplad: 0)
    else if (cnt[a.id] === 1) r = { id: a.id, name: a.name, pts: 3, st: "unik", w: [] };
    else r = { id: a.id, name: a.name, pts: -2, st: "delad", w: who[a.id].filter(function (n) { return n !== p.name; }) };
    (S.hist[p.pid] = S.hist[p.pid] || []).push(r);
    S.totals[p.pid] = (S.totals[p.pid] || 0) + r.pts;
  });
  var left = e.ids.filter(function (id) { return !cnt[id]; }), ex = [];
  for (var i = 0; i < left.length && ex.length < 4; i++) {   // exempel på giltiga svar som ingen skrev (kända först, men inte bara de allra mest uppenbara)
    var pi = piOf(left[Math.min(left.length - 1, i * 2 + 1)]);
    if (pi != null && ex.indexOf(FS.DB.players[pi][1]) < 0) ex.push(FS.DB.players[pi][1]);
  }
  S.reveals[S.qi] = { t: e.t, cnt: e.ids.length, ex: ex };
  S.phase = "reveal"; S.deadline = 0; S.ready = {};
}

export function unCard(prefix, a, qtext) {
  var li = el("li", "pick"), head = el("div", "pick-head");
  head.appendChild(el("span", "pick-name", (prefix ? prefix + ": " : "") + a.name));
  head.appendChild(el("span", "pick-pts" + (a.pts < 0 ? " neg" : ""), (a.pts > 0 ? "+" : a.pts < 0 ? "\u2212" : "") + Math.abs(a.pts) + (Math.abs(a.pts) === 1 ? " poäng" : " poäng")));
  li.appendChild(head);
  var ch = el("div", "chips");
  ch.appendChild(el("span", "chip" + (a.st === "unik" ? " hit" : ""), a.st === "unik" ? "Unikt svar!" : a.st === "delad" ? "Delat med " + a.w.join(", ") : a.st === "ogiltigt" ? "Ogiltigt svar" : "Inget svar"));
  li.appendChild(ch);
  if (qtext) li.appendChild(el("p", "note", qtext));
  return li;
}

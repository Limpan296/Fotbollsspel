// Onlinemotorn.
import { remaining } from '../answer.js';
import { me } from '../constants.js';
import { toReveal } from './vem-ar-jag.js';
import { isFQ, isHL, qn } from '../helpers.js';
import { allAnswered, broadcast } from '../host.js';
import {
  S,
  cur,
  hSent,
  hlPool,
  hlQs,
  isHost,
  net,
  set_hSent,
  set_hlPool,
  set_lastGuessSend,
} from '../state.js';
import { render } from '../views.js';

/* ---------- Högre eller lägre? (värden äger siffrorna och rättar) ---------- */
export function loadHL() {
  if (hlPool) return Promise.resolve(hlPool);
  return fetch("data/hogrelagre.json").then(function (r) { if (!r.ok) throw new Error("hl"); return r.json(); }).then(function (d) { set_hlPool(d.categories); return hlPool; });
}

export function shuffle(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }

export function tryPair(cat, tol, usedPl, duels, avoid) {
  var e = cat.e;
  for (var k = 0; k < 120; k++) {
    var A = e[Math.floor(Math.random() * e.length)];
    if (usedPl[A[0]] || avoid.indexOf(A[0]) >= 0) continue;
    var cand = e.filter(function (B) {
      var d = Math.abs(A[2] - B[2]), m = Math.max(A[2], B[2]);
      return B[0] !== A[0] && d > 0 && d / m <= tol && !usedPl[B[0]] && avoid.indexOf(B[0]) < 0 && duels.indexOf(cat.id + ":" + Math.min(A[0], B[0]) + ":" + Math.max(A[0], B[0])) < 0;
    });
    if (!cand.length) continue;
    var B = cand[Math.floor(Math.random() * cand.length)], two = shuffle([A, B]);
    return { cat: cat.id, g: cat.g, q: cat.q, unit: cat.unit, a: { id: two[0][0], name: two[0][1], v: two[0][2] }, b: { id: two[1][0], name: two[1][1], v: two[1][2] } };
  }
  return null;
}

export function pickHL() {
  var rec = { d: [], p: [] };
  try { rec = JSON.parse(localStorage.getItem("hogre-lagre-recent") || "") || rec; } catch (e) { rec = { d: [], p: [] }; }
  var tols = shuffle([0.10, 0.10, 0.12, 0.25, 0.45]);   // de flesta dueller är jämna, någon tydligare
  var usedPl = {}, usedCat = {}, usedG = {}, out = [];
  for (var slot = 0; slot < qn(); slot++) {
    var q = null;
    for (var pass = 0; pass < 3 && !q; pass++) {
      var cats = shuffle(hlPool.filter(function (c) { return !usedCat[c.id] && (pass > 0 || !usedG[c.g]); }));
      for (var ci = 0; ci < cats.length && !q; ci++) q = tryPair(cats[ci], tols[slot] * (pass === 2 ? 1.6 : 1), usedPl, pass === 0 ? rec.d : [], pass === 0 ? rec.p : []);
    }
    if (!q) return null;
    usedPl[q.a.id] = usedPl[q.b.id] = 1; usedCat[q.cat] = 1; usedG[q.g] = 1; out.push(q);
  }
  try {
    localStorage.setItem("hogre-lagre-recent", JSON.stringify({
      d: out.map(function (q) { return q.cat + ":" + Math.min(q.a.id, q.b.id) + ":" + Math.max(q.a.id, q.b.id); }).concat(rec.d).slice(0, 200),
      p: out.reduce(function (acc, q) { return acc.concat([q.a.id, q.b.id]); }, []).concat(rec.p).slice(0, 60)
    }));
  } catch (e) { /* ignore */ }
  return out;
}

export function hostPick(pid, q, side) {
  if (!isHost || !S || !(isHL() || isFQ()) || S.phase !== "q" || q !== S.qi || cur[pid]) return;
  if (!S.players.some(function (p) { return p.pid === pid; }) || !(side === 0 || side === 1 || (isFQ() && (side === 2 || side === 3)))) return;
  cur[pid] = { s: side }; S.answered[pid] = true;
  if (allAnswered()) toReveal();
  broadcast();
}

export function toRevealHL() {
  var h = hlQs[S.qi], win = h.a.v > h.b.v ? 0 : 1;
  S.players.forEach(function (p) {
    var c = cur[p.pid], ok = !!c && c.s === win;
    (S.hist[p.pid] = S.hist[p.pid] || []).push({ pts: ok ? 1 : 0, s: c ? c.s : -1, ok: ok });
    S.totals[p.pid] = (S.totals[p.pid] || 0) + (ok ? 1 : 0);
  });
  S.reveals[S.qi] = { q: h.q, unit: h.unit, a: { name: h.a.name, v: h.a.v }, b: { name: h.b.name, v: h.b.v }, win: win };
  S.phase = "reveal"; S.deadline = 0; S.ready = {};
}

export function fmtVal(v) { return String(v).replace(".", ","); }

export function hlPickSide(side) {
  if (!S || S.phase !== "q" || !isHL() || S.answered[me.pid] || (hSent && hSent.q === S.qi) || remaining() <= 0) return;
  set_hSent({ q: S.qi, s: side });
  if (isHost) hostPick(me.pid, S.qi, side);
  else { set_lastGuessSend(Date.now()); net.send({ t: "pick", pid: me.pid, q: S.qi, s: side }); }
  render();
}

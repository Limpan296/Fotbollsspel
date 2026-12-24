// Onlinemotorn.
import { FS, QMS } from '../constants.js';
import { sendFb, toReveal } from './vem-ar-jag.js';
import { isBJ, qn } from '../helpers.js';
import { broadcast } from '../host.js';
import { S, bg, bjPool, bjQs, isHost, set_bjPool } from '../state.js';

/* ---------- Bokstavsjakten (värden äger ordet, avslöjar bokstäver med tiden och rättar gissningar) ---------- */
export function loadBJ() {
  if (bjPool) return Promise.resolve(bjPool);
  return fetch("data/kanda.json").then(function (r) { if (!r.ok) throw new Error("bj"); return r.json(); }).then(function (d) { set_bjPool(d.words); return bjPool; });
}

export function pickBJ() {
  var recent = [];
  try { recent = JSON.parse(localStorage.getItem("bokstavsjakten-recent") || "[]"); if (!Array.isArray(recent)) recent = []; } catch (e) { recent = []; }
  var n = bjPool.length, used = {}, out = [], age = {};
  recent.forEach(function (w, i) { if (age[w] == null) age[w] = i; });
  for (var k = 0; k < qn(); k++) {
    var cand = [], w = [], tot = 0;
    bjPool.forEach(function (e, i) {
      if (used[e[0]]) return;
      var a = age[e[0]], f = a == null ? 1 : Math.max(0.03, Math.pow(Math.min(1, (a + 1) / 80), 1.5));
      var wt = f * (1 - 0.5 * i / n);   // de mest kända orden lottas lite oftare
      cand.push(e); w.push(wt); tot += wt;
    });
    var r = Math.random() * tot, j = 0;
    while (j < cand.length - 1 && r >= w[j]) { r -= w[j]; j++; }
    var e = cand[j]; used[e[0]] = 1;
    var L = e[0].length, ord = [];
    for (var p = 1; p < L; p++) ord.push(p);
    for (var x = ord.length - 1; x > 0; x--) { var y = Math.floor(Math.random() * (x + 1)), t = ord[x]; ord[x] = ord[y]; ord[y] = t; }
    out.push({ disp: e[0], id: e[1], name: e[2], ord: ord, norm: FS.tokens(e[0])[0] || e[0].toLowerCase() });
  }
  try { localStorage.setItem("bokstavsjakten-recent", JSON.stringify(out.map(function (q) { return q.disp; }).concat(recent).slice(0, 120))); } catch (e2) { /* ignore */ }
  return out;
}

// Ordet visas med * för gömda bokstäver. Första bokstaven syns alltid. Från början syns cirka 30 % och en bokstav till avslöjas
// på jämna avstånd under hela tiden, men aldrig alla: en bokstav är gömd tills tiden går ut.
export function bjMask(qi, elapsed) {
  var q = bjQs[qi]; if (!q) return "";
  var L = q.disp.length, r0 = Math.max(1, Math.round(L * 0.3)), steps = Math.max(0, L - 1 - r0);
  var extra = Math.min(steps, Math.max(0, Math.floor(elapsed / QMS * (steps + 1))));
  var show = {}; show[0] = 1;
  for (var i = 0; i < r0 - 1 + extra; i++) show[q.ord[i]] = 1;
  var m = ""; for (var c = 0; c < L; c++) m += show[c] ? q.disp.charAt(c) : "*";
  return m;
}

export function lev(a, b) {
  var prev = [], i, j;
  for (j = 0; j <= b.length; j++) prev[j] = j;
  for (i = 1; i <= a.length; i++) {
    var cur2 = [i];
    for (j = 1; j <= b.length; j++) cur2[j] = Math.min(prev[j] + 1, cur2[j - 1] + 1, prev[j - 1] + (a.charAt(i - 1) === b.charAt(j - 1) ? 0 : 1));
    prev = cur2;
  }
  return prev[b.length];
}

// Rätt om något ord i svaret är ordet (även som en del av hela namnet, "Wayne Rooney"). Små stavfel går bra från 5 bokstäver.
export function bjJudge(text, q) {
  var tt = FS.tokens(text), t = q.norm;
  for (var i = 0; i < tt.length; i++) {
    if (tt[i] === t) return true;
    var d = t.length >= 9 ? 2 : (t.length >= 5 ? 1 : 0);
    if (d && Math.abs(tt[i].length - t.length) <= d && lev(tt[i], t) <= d) return true;
  }
  return false;
}

export function hostBJGuess(pid, q, c, text) {
  if (!isHost || !S || !isBJ() || S.phase !== "q" || q !== S.qi) return;
  if (!S.players.some(function (p) { return p.pid === pid; })) return;
  var g = bg[pid] || (bg[pid] = { c: 0, ok: false, pts: 0 });
  if (S.solved[pid] != null) { sendFb(pid, q, c, true, S.solved[pid]); return; }
  if (c <= g.c) { if (c === g.c) sendFb(pid, q, c, g.ok, g.pts); return; }   // dubblett (meddelanden kan skickas om)
  var left = S.deadline - Date.now();
  if (left <= 0) return;
  var ok = bjJudge(String(text || "").slice(0, 60), bjQs[S.qi]);
  var pts = ok ? Math.max(1, Math.min(30, Math.ceil(30 * left / QMS))) : 0;   // en poäng per sekund som är kvar
  g.c = c; g.ok = ok; g.pts = pts;
  if (ok) S.solved[pid] = pts;
  sendFb(pid, q, c, ok, pts);
  bjCheck();
  broadcast();
}

export function bjCheck() {
  if (!isHost || !S || S.phase !== "q" || !isBJ()) return;
  var open = S.players.filter(function (p) { return p.on && S.solved[p.pid] == null; });
  if (!open.length) { toReveal(); }
}

export function toRevealBJ() {
  var qa = bjQs[S.qi];
  S.players.forEach(function (p) {
    var pts = S.solved[p.pid] != null ? S.solved[p.pid] : 0;
    (S.hist[p.pid] = S.hist[p.pid] || []).push({ pts: pts, ok: pts > 0 });
    S.totals[p.pid] = (S.totals[p.pid] || 0) + pts;
  });
  S.reveals[S.qi] = { w: qa.disp, name: qa.name };
  S.phase = "reveal"; S.deadline = 0; S.mask = ""; S.ready = {};
}

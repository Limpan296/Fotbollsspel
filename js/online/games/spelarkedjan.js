// Onlinemotorn.
import { DRAW_MS, FS, SC_MS } from '../constants.js';
import { loadBJ } from './bokstavsjakten.js';
import { t10Begin } from './topp10.js';
import { piOf } from './vem-ar-jag.js';
import { scSur, scm } from '../helpers.js';
import { broadcast } from '../host.js';
import {
  S,
  bjPool,
  scData,
  scIdx,
  set_scData,
  set_scIdx,
  set_scSeen,
  set_t10Data,
  t10Data,
} from '../state.js';

/* ---------- Spelarkedjan (värden äger kedjan och rättar; "spelat med" = samma klubb samtidigt, minst 6 månader) ---------- */
export function loadSC() {
  if (scm() === "topp10") {
    if (t10Data) return Promise.resolve(t10Data);
    return fetch("data/topp10.json").then(function (r) { if (!r.ok) throw new Error("t10"); return r.json(); }).then(function (d) { set_t10Data(d.q); return t10Data; });
  }
  if (scm() === "bokstav") return loadBJ().then(function () { return {}; });   // bokstavsläget använder de välkända namnen i kanda.json
  if (scData) return Promise.resolve(scData);
  return fetch("data/kedja.json").then(function (r) { if (!r.ok) throw new Error("sc"); return r.json(); }).then(function (d) { set_scData(d); set_scIdx(null); return d; });
}

export function scIdxList() {
  if (!scIdx) { set_scIdx([]); Object.keys(scData.s).forEach(function (id) { var pi = piOf(+id); if (pi != null) scIdx.push(pi); }); }
  return scIdx;
}

// Klubbindex där de två överlappade längst (minst minMonths månader), annars -1
export function scPair(a, b) {
  var fa = scData.s[a], fb = scData.s[b], best = -1, bm = (scData.minMonths || 6) - 1;
  if (!fa || !fb) return -1;
  for (var i = 0; i < fa.length; i += 3) for (var j = 0; j < fb.length; j += 3) {
    if (fa[i] !== fb[j]) continue;
    var m = Math.min(fa[i + 2], fb[j + 2]) - Math.max(fa[i + 1], fb[j + 1]);
    if (m > bm) { bm = m; best = fa[i]; }
  }
  return best;
}

export function scNext(pid) {
  var o = S.sc.order, i = o.indexOf(pid);
  for (var k = 1; k <= o.length; k++) { var q = o[(i + k) % o.length]; if (S.sc.lives[q] > 0) return q; }
  return pid;
}

export function scName(pid) { var p = S.players.filter(function (x) { return x.pid === pid; })[0]; return p ? p.name : "Spelare"; }

export function scDrawStart() {   // lottning av vem som börjar: tiden för första turen startar när animationen är klar
  if (S.sc.order.length < 2) return;   // ensam: ingen lottning
  S.sc.drawId = Date.now(); S.sc.drawMs = DRAW_MS; S.sc.drawEnd = Date.now() + DRAW_MS;
  if (S.deadline) S.deadline += DRAW_MS;
}

export function scDeadline() { return S.sc && S.sc.timer === false ? 0 : Date.now() + SC_MS; }

export function scBegin() {
  var on = S.players.filter(function (p) { return p.on; }).map(function (p) { return p.pid; });
  for (var x = on.length - 1; x > 0; x--) { var y = Math.floor(Math.random() * (x + 1)), t = on[x]; on[x] = on[y]; on[y] = t; }
  var mode = scm(), recent = [], start;
  if (mode === "topp10") { t10Begin(on); return; }
  try { recent = JSON.parse(localStorage.getItem("spelarkedjan-recent-" + mode) || "[]"); if (!Array.isArray(recent)) recent = []; } catch (e) { recent = []; }
  if (mode === "bokstav") {
    var pw = bjPool.filter(function (w) { return recent.indexOf(w[1]) < 0; }); if (!pw.length) pw = bjPool;
    var w = pw[Math.floor(Math.random() * pw.length)], nm = w[0].charAt(0) + w[0].slice(1).toLowerCase();
    start = { id: w[1], name: nm, by: null, club: null, endL: scSur(nm).end.toUpperCase() }; recent = [w[1]].concat(recent);
  } else {
    var pool = scData.start.filter(function (id) { return recent.indexOf(id) < 0 && piOf(id) != null; });
    if (!pool.length) pool = scData.start.filter(function (id) { return piOf(id) != null; });
    var sid = pool[Math.floor(Math.random() * pool.length)];
    start = { id: sid, name: FS.DB.players[piOf(sid)][1], by: null, club: null }; recent = [sid].concat(recent);
  }
  try { localStorage.setItem("spelarkedjan-recent-" + mode, JSON.stringify(recent.slice(0, 60))); } catch (e2) { /* ignore */ }
  var lives = {}; on.forEach(function (p) { lives[p] = 3; });
  var timer = S.timerOff !== true;
  S.sc = { mode: mode, timer: timer, chain: [start], order: on, turn: on[0], lives: lives, out: [], goals: {}, note: scName(on[0]) + " börjar!", winner: null, place: [] };
  set_scSeen({}); S.qi = 0; S.phase = "q"; S.deadline = scDeadline(); S.solved = {}; S.ready = {};
  scDrawStart();
  broadcast();
}

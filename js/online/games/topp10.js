// Onlinemotorn.
import { FS } from '../constants.js';
import { scDeadline, scDrawStart, scIdxList, scName, scNext, scPair } from './spelarkedjan.js';
import { sendFb } from './vem-ar-jag.js';
import { isSC, scSur } from '../helpers.js';
import { broadcast, recordMatch } from '../host.js';
import {
  S,
  isHost,
  scData,
  scSeen,
  set_scSeen,
  set_t10Cur,
  set_t10Prep,
  t10Cur,
  t10Data,
  t10Prep,
} from '../state.js';

/* ---------- Topp 10: värden håller hela listan, klienterna ser bara de avslöjade platserna ---------- */
export const T10_PART = { van: 1, von: 1, de: 1, der: 1, den: 1, di: 1, da: 1, dos: 1, das: 1, do: 1, du: 1, le: 1, la: 1, al: 1, el: 1, bin: 1, ben: 1, ter: 1, ten: 1, del: 1, della: 1, dal: 1, af: 1 };

export const T10_SUF = { jr: 1, junior: 1, filho: 1, neto: 1, sr: 1 };

export function t10Tok(t) {
  return String(t).toLowerCase().replace(/\u00f8/g, "o").replace(/\u0142/g, "l").replace(/\u0111/g, "d").replace(/\u00df/g, "ss").replace(/\u00e6/g, "ae").replace(/\u0153/g, "oe").replace(/\u0131/g, "i")
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/['\u2019`\u00b4.]/g, "").replace(/[^a-z0-9]+/g, " ").trim().split(" ").filter(Boolean);
}

export function t10Dist(a, b) {   // Damerau-Levenshtein (OSA)
  var m = a.length, n = b.length, d = [], i, j;
  for (i = 0; i <= m; i++) { d[i] = [i]; }
  for (j = 0; j <= n; j++) d[0][j] = j;
  for (i = 1; i <= m; i++) for (j = 1; j <= n; j++) {
    var c = a.charAt(i - 1) === b.charAt(j - 1) ? 0 : 1;
    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + c);
    if (i > 1 && j > 1 && a.charAt(i - 1) === b.charAt(j - 2) && a.charAt(i - 2) === b.charAt(j - 1)) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
  }
  return d[m][n];
}

export function t10Fz(a, b) { if (a === b) return true; var L = Math.max(a.length, b.length); if (L < 5) return false; return t10Dist(a, b) <= (L >= 9 ? 2 : 1); }

export function t10Prepare(list) {
  return list.map(function (e) {
    var t = t10Tok(e[1]), core = t.slice(); while (core.length > 1 && T10_SUF[core[core.length - 1]]) core.pop();
    return { t: t, core: core, full: t.join(" "), cf: core.join(" "), sur: core[core.length - 1], first: core[0], suf: core.length < t.length };
  });
}

// Index på listan som texten motsvarar. {i} = träff, {amb:true} = flera möjliga, annars null
export function t10Match(text, prep, found) {
  var q = t10Tok(text); if (!q.length) return null;
  var qf = q.join(" "), sc = prep.map(function (e) {
    if (q.length === 1 && e.core.length === 1) return q[0] === e.core[0] ? 1.9 : (t10Fz(q[0], e.core[0]) ? 1.6 : 0);   // enordsnamn (Raúl, Xavi). Cristiano Ronaldo slår "Ronaldo" när båda finns.
    if (qf === e.full || qf === e.cf) return 3;
    if (q.length === 1) {
      var w = q[0];
      if (w === e.sur) return 2;
      if (e.suf && w === e.first) return 2;
      return t10Fz(w, e.sur) ? 1.5 : 0;
    }
    if (q.every(function (w) { return e.t.indexOf(w) >= 0; })) return 2.5;
    var ql = q[q.length - 1]; if (T10_PART[ql]) return 0;
    var qs = q[q.length - 1], qfst = q[0];
    if ((qs === e.sur || t10Fz(qs, e.sur)) && (qfst.charAt(0) === e.first.charAt(0))) return qs === e.sur ? 2 : 1.5;
    return 0;
  });
  var best = Math.max.apply(null, sc); if (best <= 0) return null;
  var c = [], i;
  for (i = 0; i < sc.length; i++) if (sc[i] >= Math.max(1.5, best - 0.6)) c.push(i);
  var un = c.filter(function (k) { return !found[k]; });
  if (un.length === 1) return { i: un[0] };
  if (un.length === 0) return { i: c.sort(function (a, b) { return sc[b] - sc[a]; })[0] };
  un.sort(function (a, b) { return sc[b] - sc[a]; });
  if (sc[un[0]] > sc[un[1]]) return { i: un[0] };
  return { amb: true };
}

export function t10Pick() {
  var recent = [];
  try { recent = JSON.parse(localStorage.getItem("topp10-recent") || "[]"); if (!Array.isArray(recent)) recent = []; } catch (e) { recent = []; }
  var used = S.sc && S.sc.usedQ ? S.sc.usedQ : [];
  var pool = t10Data.filter(function (q) { return used.indexOf(q.id) < 0 && recent.indexOf(q.id) < 0; });
  if (!pool.length) pool = t10Data.filter(function (q) { return used.indexOf(q.id) < 0; });
  if (!pool.length) pool = t10Data;
  var q = pool[Math.floor(Math.random() * pool.length)];
  try { localStorage.setItem("topp10-recent", JSON.stringify([q.id].concat(recent).slice(0, 30))); } catch (e2) { /* ignore */ }
  return q;
}

export function t10Load(q) {   // gör frågan aktuell på värden
  set_t10Cur(q); set_t10Prep(t10Prepare(q.l));
  S.sc.title = q.t; S.sc.unit = q.u || ""; S.sc.qnote = q.n || ""; S.sc.slots = q.l.map(function () { return null; });
  S.sc.usedQ = (S.sc.usedQ || []).concat([q.id]); S.sc.qno = (S.sc.qno || 0) + 1;
}

export function t10Begin(on) {
  var lives = {}; on.forEach(function (p) { lives[p] = 3; });
  S.sc = { mode: "topp10", timer: S.timerOff !== true, chain: [], order: on, turn: on[0], lives: lives, out: [], goals: {}, note: scName(on[0]) + " börjar!", winner: null, place: [], usedQ: [], qno: 0, done: 0 };
  t10Load(t10Pick());
  set_scSeen({}); S.qi = 0; S.phase = "q"; S.deadline = scDeadline(); S.solved = {}; S.ready = {};
  scDrawStart();
  broadcast();
}

export function t10Judge(pid, text) {
  var sc = S.sc;
  var found = sc.slots.map(function (x) { return !!x; });
  var m = t10Match(text, t10Prep, found);
  if (m && m.amb) return { msg: "Flera spelare på listan har det namnet. Skriv både förnamn och efternamn." };
  if (m) {
    if (sc.slots[m.i]) return { msg: t10Cur.l[m.i][1] + " är redan hittad. Välj någon annan." };
    return { ok: true, i: m.i };
  }
  var qt = FS.tokens(text), qf = qt.join(" ");
  if (!qf) return { msg: "Skriv en spelare." };
  var h = FS.bestMatch(qt, qf, FS.allIdx());
  if (h.pi < 0) return { msg: FS.nfMsg(text, h.vague) };
  var id = FS.DB.players[h.pi][0], j;
  for (j = 0; j < t10Cur.l.length; j++) if (t10Cur.l[j][0] === id) { if (sc.slots[j]) return { msg: t10Cur.l[j][1] + " är redan hittad. Välj någon annan." }; return { ok: true, i: j }; }
  return { lose: true, g: FS.DB.players[h.pi][1], msg: FS.DB.players[h.pi][1] + " finns inte på listan. Du förlorar ett liv." };
}

export function t10Accept(pid, i) {
  var sc = S.sc, e = t10Cur.l[i];
  sc.slots[i] = { name: e[1], val: e[2], by: scName(pid) };
  sc.ev = { ok: true, by: scName(pid), g: e[1], n: ((sc.ev && sc.ev.n) || 0) + 1 };
  sc.chain.push({ id: e[0], name: e[1], by: scName(pid), club: null, rk: i + 1, qt: sc.title });
  sc.goals[pid] = (sc.goals[pid] || 0) + 1;
  sc.note = "";
  if (sc.slots.every(function (x) { return !!x; })) {   // listan är full: ny fråga
    sc.done = (sc.done || 0) + 1;
    t10Load(t10Pick());
    sc.note = "Listan är klar! Här kommer en ny.";
  }
  sc.turn = scNext(pid); S.deadline = scDeadline();
}

export function scJudge(pid, text) {
  var sc = S.sc;
  if (sc.turn !== pid) return { msg: "Det är inte din tur." };
  if (sc.timer !== false && Date.now() >= S.deadline) return { msg: "Tiden är ute." };
  if (sc.mode === "topp10") return t10Judge(pid, text);
  var qt = FS.tokens(text), qf = qt.join(" ");
  if (!qf) return { msg: "Skriv en spelare." };
  if (sc.mode === "bokstav") {
    var h2 = FS.bestMatch(qt, qf, FS.allIdx());
    if (h2.pi < 0) return { msg: FS.nfMsg(text, h2.vague) };
    var p2 = FS.DB.players[h2.pi];
    if (sc.chain.some(function (c) { return c.id === p2[0]; })) return { msg: p2[1] + " har redan använts i kedjan. Välj någon annan." };
    var need = sc.chain[sc.chain.length - 1].endL.toLowerCase(), sr = scSur(p2[1]);
    if (!sr.starts[need]) return { msg: p2[1] + ": efternamnet börjar på " + sr.first.toUpperCase() + ", men det ska börja på " + need.toUpperCase() + ". Försök igen!" };
    return { ok: true, id: p2[0], name: p2[1], club: null, endL: sr.end.toUpperCase() };
  }
  var inT = FS.bestMatch(qt, qf, scIdxList()), hit = inT, any = null;
  if (inT.score < 0.95) {
    any = FS.bestMatch(qt, qf, FS.allIdx());
    if (any.pi >= 0 && (inT.pi < 0 || any.score > inT.score + 0.1)) hit = any;
  }
  if (hit.pi < 0) return { msg: FS.nfMsg(text, inT.vague || (any && any.vague)) };
  var p = FS.DB.players[hit.pi], id = p[0];
  if (!scData.s[id]) return { msg: p[1] + " finns inte med i Spelarkedjan (för okänd i datan). Försök med någon annan." };
  if (sc.chain.some(function (c) { return c.id === id; })) return { msg: p[1] + " har redan använts i kedjan. Välj någon annan." };
  var last = sc.chain[sc.chain.length - 1], club = scPair(last.id, id);
  if (club < 0) return { msg: p[1] + " har inte spelat med " + last.name + " i samma klubb. Försök igen!" };
  return { ok: true, id: id, name: p[1], club: FS.DB.clubNames[club] };
}

export function hostSCGuess(pid, q, c, text) {
  if (!isHost || !S || !isSC() || S.phase !== "q" || q !== S.qi || !S.sc) return;
  if (S.sc.drawEnd && Date.now() < S.sc.drawEnd) return;   // lottningen pågår
  if (S.sc.lives[pid] == null) return;
  var seen = scSeen[pid];
  if (seen && c <= seen.c) { if (c === seen.c) sendFb(pid, q, c, seen.ok, 0, seen.msg); return; }   // dubblett (meddelanden kan skickas om)
  if (S.sc.lives[pid] <= 0) { sendFb(pid, q, c, false, 0, "Du är ute."); return; }
  if (text === "__PASS__") {
    scSeen[pid] = { c: c, ok: true, msg: "" };
    if (S.sc.turn === pid) { sendFb(pid, q, c, true, 0, ""); scLose(pid, "passade"); }
    else sendFb(pid, q, c, false, 0, "Det är inte din tur.");
    return;
  }
  var r = scJudge(pid, String(text || "").slice(0, 60));
  scSeen[pid] = { c: c, ok: !!r.ok, msg: r.msg || "" };
  if (S.sc.mode === "topp10" && r.ok) {
    t10Accept(pid, r.i);
    sendFb(pid, q, c, true, 0, "");
    broadcast();
    return;
  }
  if (r.lose) {
    if (S.sc.mode === "topp10" && r.g) S.sc.ev = { ok: false, by: scName(pid), g: r.g, n: ((S.sc.ev && S.sc.ev.n) || 0) + 1 };
    sendFb(pid, q, c, false, 0, r.msg); scLose(pid, "fel"); return;
  }
  if (r.ok) {
    S.sc.chain.push({ id: r.id, name: r.name, by: scName(pid), club: r.club, endL: r.endL || null });
    S.sc.goals[pid] = (S.sc.goals[pid] || 0) + 1;
    S.sc.note = "";
    S.sc.turn = scNext(pid); S.deadline = scDeadline();
  }
  sendFb(pid, q, c, !!r.ok, 0, r.msg);
  broadcast();
}

export function scTimeout() { scLose(S.sc.turn, "tid"); }

export function scLose(t, why) {
  var sc = S.sc;
  sc.lives[t] = Math.max(0, sc.lives[t] - 1);
  sc.note = scName(t) + (why === "passade" ? " passade" : (why === "lämnade" ? " är frånkopplad" : (why === "fel" ? " svarade fel" : " hann inte svara"))) + " och förlorade ett liv" + (sc.lives[t] <= 0 ? " och är ute." : ".");
  if (sc.lives[t] <= 0) sc.out.push(t);
  var alive = sc.order.filter(function (p) { return sc.lives[p] > 0; });
  if (alive.length <= (sc.order.length === 1 ? 0 : 1)) { scFinish(alive[0] || t); return; }
  sc.turn = scNext(t); S.deadline = scDeadline();
  broadcast();
}

export function scCheck() {   // om alla utom en har lämnat matchen vinner den som är kvar
  if (!S.sc || S.phase !== "q") return;
  var alive = S.sc.order.filter(function (p) { return S.sc.lives[p] > 0; });
  var onl = alive.filter(function (pid) { return S.players.some(function (p) { return p.pid === pid && p.on; }); });
  if (alive.length > 1 && onl.length <= 1) scFinish(onl[0] || alive[0]);
}

export function scFinish(w) {
  var sc = S.sc;
  var rest = sc.order.filter(function (p) { return p !== w && sc.lives[p] > 0; });
  if (sc.mode === "topp10" && t10Cur) t10Cur.l.forEach(function (e, i) { if (!sc.slots[i]) sc.slots[i] = { name: e[1], val: e[2], by: null, missed: true }; });
  sc.winner = w; sc.place = [w].concat(rest, sc.out.slice().reverse().filter(function (p) { return p !== w; }));
  S.players.forEach(function (p) { S.totals[p.pid] = sc.goals[p.pid] || 0; });
  S.phase = "final"; S.ready = {}; S.deadline = 0;
  recordMatch();
  broadcast();
}

// Onlinemotorn.
import { remaining } from '../answer.js';
import { PSY_VMS, me } from '../constants.js';
import { toReveal } from './vem-ar-jag.js';
import { el, psyVoting, qn, tOff } from '../helpers.js';
import { allAnswered, broadcast } from '../host.js';
import {
  S,
  cur,
  isHost,
  net,
  psyAuth,
  psyPool,
  psyVotes,
  set_lastVoteSend,
  set_psyAuth,
  set_psyPool,
  set_psyVotes,
  set_vP,
  vP,
} from '../state.js';
import { nameOf, render } from '../views.js';

/* ---------- Fyll i luckan (frågor i psyk.json; alla skriver ett svar, svaren visas anonymt, alla röstar, en röst är en poäng) ---------- */
export function loadPSY() {
  if (psyPool) return Promise.resolve(psyPool);
  return fetch("data/psyk.json").then(function (r) { if (!r.ok) throw new Error("psy"); return r.json(); }).then(function (d) {
    set_psyPool((d.questions || []).filter(function (t) { return typeof t === "string" && t.indexOf("___") >= 0; }));
    if (psyPool.length < 5) throw new Error("psy");
    return psyPool;
  });
}

export function pickPSY() {
  var rec; try { rec = JSON.parse(localStorage.getItem("psyk-recent") || "[]"); if (!Array.isArray(rec)) rec = []; } catch (e) { rec = []; }
  var idx = psyPool.map(function (_, i) { return i; }).filter(function (i) { return rec.indexOf(i) < 0; });
  if (idx.length < qn()) idx = psyPool.map(function (_, i) { return i; });
  for (var i = idx.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = idx[i]; idx[i] = idx[j]; idx[j] = t; }
  var out = idx.slice(0, qn());
  try { localStorage.setItem("psyk-recent", JSON.stringify(out.concat(rec).slice(0, Math.max(0, psyPool.length - 12)))); } catch (e) { /* ignore */ }
  return out.map(function (i) { return { q: psyPool[i] }; });
}

// Värden samlar svaren, slumpar ordningen och döljer vem som skrev vad tills alla har röstat (psyAuth och psyVotes finns bara hos värden).
export function psyStartVote() {
  var list = S.players.filter(function (p) { return cur[p.pid] && cur[p.pid].name; }).map(function (p) { return { pid: p.pid, t: cur[p.pid].name }; });
  var merged = [], seen = {};
  list.forEach(function (x) {   // samma svar skrivet av flera visas en gång, och rösterna går till alla som skrev det
    var k = x.t.toLowerCase();
    if (seen[k] != null) merged[seen[k]].pids.push(x.pid); else { seen[k] = merged.length; merged.push({ t: x.t, pids: [x.pid] }); }
  });
  for (var i = merged.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), tmp = merged[i]; merged[i] = merged[j]; merged[j] = tmp; }
  set_psyAuth(merged.map(function (m) { return m.pids; })); set_psyVotes({});
  S.psy = { st: "vote", opts: merged.map(function (m) { return m.t; }) };
  S.answered = {};
  if (merged.length < 2) { toRevealPSY(); return; }   // det går inte att rösta på färre än två svar
  S.deadline = tOff() ? 0 : Date.now() + PSY_VMS;
}

export function hostVote(pid, q, i) {
  if (!isHost || !S || S.phase !== "q" || !psyVoting() || q !== S.qi) return;
  if (!S.players.some(function (p) { return p.pid === pid; }) || psyVotes[pid] != null) return;
  if (typeof i !== "number" || i < 0 || i >= psyAuth.length || psyAuth[i].indexOf(pid) >= 0) return;
  psyVotes[pid] = i; S.answered[pid] = true;
  if (allAnswered()) toReveal();
  broadcast();
}

export function toRevealPSY() {
  var votes = psyAuth.map(function () { return []; });
  S.players.forEach(function (p) { var i = psyVotes[p.pid]; if (i != null && votes[i]) votes[i].push(p.name); });
  var items = S.psy.opts.map(function (t, i) { return { t: t, by: psyAuth[i].map(nameOf), v: votes[i].length, from: votes[i] }; });
  S.players.forEach(function (p) {
    var k = -1; psyAuth.forEach(function (a, i) { if (a.indexOf(p.pid) >= 0) k = i; });
    var a = k < 0 ? { id: null, name: p.on ? "Svarade inte" : "Frånkopplad", pts: 0, v: 0, none: true } : { id: null, name: S.psy.opts[k], pts: votes[k].length, v: votes[k].length };
    (S.hist[p.pid] = S.hist[p.pid] || []).push(a);
    S.totals[p.pid] = (S.totals[p.pid] || 0) + a.pts;
  });
  var order = items.map(function (x, i) { return i; }).sort(function (a, b) { return items[b].v - items[a].v || a - b; });
  S.reveals[S.qi] = { q: S.questions[S.qi].q, items: order.map(function (i) { return items[i]; }) };
  S.psy = { st: "done" }; S.phase = "reveal"; S.deadline = 0; S.ready = {};
}

export function psyCard(prefix, a, qtext, rv) {
  var li = el("li", "pick"), head = el("div", "pick-head");
  head.appendChild(el("span", "pick-name", (prefix ? prefix + ": " : "") + (a.none ? a.name : "\u201d" + a.name + "\u201d")));
  head.appendChild(el("span", "pick-pts", a.pts + (a.pts === 1 ? " röst" : " röster")));
  li.appendChild(head);
  if (qtext) li.appendChild(el("p", "note", qtext));
  return li;
}

export function psyPick(i) {
  if (!psyVoting() || S.answered[me.pid] || (vP && vP.q === S.qi) || (remaining() <= 0 && !tOff())) return;
  set_vP({ q: S.qi, i: i }); set_lastVoteSend(Date.now());
  if (isHost) hostVote(me.pid, S.qi, i); else net.send({ t: "vote", pid: me.pid, q: S.qi, i: i });
  render();
}

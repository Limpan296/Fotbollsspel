// Onlinemotorn.
import { onFb } from '../answer.js';
import { CFG, CLUE_MS, FEM, FS, INTRO_MS, LEVELS, MAR, QMS, TRE, me } from '../constants.js';
import { bjMask, hostBJGuess, toRevealBJ } from './bokstavsjakten.js';
import { psyStartVote, toRevealPSY } from './fyll-i-luckan.js';
import { toRevealFQ } from './fyra-alternativ.js';
import { toRevealHL } from './hogre-lagre.js';
import { lpScore, toRevealLP } from './lagprocenten.js';
import { lpsRow } from './lagprocenten-spelare.js';
import { scBegin } from './spelarkedjan.js';
import { hostSCGuess, scLose, scTimeout } from './topp10.js';
import { toRevealUN, unSet } from './unika-svaret.js';
import {
  cg,
  femDef,
  isBJ,
  isFQ,
  isHL,
  isLP,
  isPSY,
  isSC,
  isUN,
  isVaj,
  psyNorm,
  qms,
  qn,
  tOff,
} from '../helpers.js';
import { allAnswered, broadcast } from '../host.js';
import {
  S,
  cur,
  idIndex,
  isHost,
  net,
  set_bg,
  set_cur,
  set_idIndex,
  set_psyAuth,
  set_psyVotes,
  set_vajPool,
  set_vg,
  unPool,
  vajPool,
  vajQs,
  vg,
} from '../state.js';

/* ---------- Vem är jag? (värden äger svaren och bedömer gissningar) ---------- */
export function loadVaj() {
  if (vajPool) return Promise.resolve(vajPool);
  return fetch("data/vemarjag.json").then(function (r) { if (!r.ok) throw new Error("vaj"); return r.json(); }).then(function (d) { set_vajPool(d.questions); return vajPool; });
}

export function pickVaj() {
  var recent = [];
  try { recent = JSON.parse(localStorage.getItem("vem-ar-jag-recent") || "[]"); } catch (e) { recent = []; }
  var used = {}, out = [];
  (LEVELS[S.level] || LEVELS.latt).tiers.slice(5 - qn()).forEach(function (d) {   // svårighetsgradens frågenivåer
    var c = vajPool.filter(function (q) { return q.d === d && !used[q.id] && recent.indexOf(q.id) < 0; });
    if (!c.length) c = vajPool.filter(function (q) { return q.d === d && !used[q.id]; });
    if (!c.length) c = vajPool.filter(function (q) { return !used[q.id]; });
    var q = c[Math.floor(Math.random() * c.length)]; used[q.id] = 1; out.push(q);
  });
  try { localStorage.setItem("vem-ar-jag-recent", JSON.stringify(out.map(function (q) { return q.id; }).concat(recent).slice(0, 60))); } catch (e) { /* ignore */ }
  return out;
}

export function piOf(id) {
  if (!idIndex) { set_idIndex({}); FS.DB.players.forEach(function (p, i) { idIndex[p[0]] = i; }); }
  return idIndex[id];
}

export function judge(text, ans) {
  var qt = FS.tokens(text), qf = qt.join(" ");
  if (!qf) return false;
  var D = FS.DB, pi = piOf(ans.id), target = D.players[pi];
  if (!target) return false;
  var tt = FS.tokens(target[1]), tn = tt.join(" ");
  if (qf === tn) return true;                          // exakt namn (även enordsnamn som "Willian")
  if (qt.length === 1 && tt.length > 1 && qf === tt[tt.length - 1]) return true;   // enbart efternamn
  var g = FS.bestMatch(qt, qf, FS.allIdx());           // samma tolerans som övriga spel (stavfel, efternamn, smeknamn)
  if (g.pi >= 0) { var gp = D.players[g.pi]; if (gp[0] === ans.id || FS.tokens(gp[1]).join(" ") === tn) return true; }
  if (qt.length >= 2) { var d = FS.bestMatch(qt, qf, [pi]); if (d.pi >= 0 && d.score >= 0.85) return true; }  // t.ex. mellannamn
  return false;
}

export function sendFb(pid, q, c, ok, pts, msg) {
  var m = { t: "fb", pid: pid, q: q, c: c, ok: ok, pts: pts };
  if (msg) m.msg = String(msg).slice(0, 160);
  if (pid === me.pid) onFb(m); else if (net) net.send(m);
}

export function hostGuess(pid, q, c, text) {
  if (isHost && S && isBJ()) { hostBJGuess(pid, q, c, text); return; }
  if (isHost && S && isSC()) { hostSCGuess(pid, q, c, text); return; }
  if (!isHost || !S || !isVaj() || S.phase !== "q" || q !== S.qi) return;
  if (!S.players.some(function (p) { return p.pid === pid; })) return;
  var g = vg[pid];
  if (g && g.ci === c) { sendFb(pid, q, c, g.ok, g.pts); return; }   // dubblett: kvittera igen
  if (c !== S.ci || S.solved[pid] != null) return;
  var ok = judge(String(text || "").slice(0, 60), vajQs[S.qi]);
  var pts = ok ? 10 - 2 * c : 0;
  vg[pid] = { ci: c, ok: ok, pts: pts };
  S.guessed[pid] = true;
  if (ok) S.solved[pid] = pts;
  sendFb(pid, q, c, ok, pts);
  vajCheck();
  broadcast();
}

export function vajCheck() {
  if (!isHost || !S || S.phase !== "q" || !isVaj()) return;
  var open = S.players.filter(function (p) { return p.on && S.solved[p.pid] == null; });
  if (!open.length) finishQ();
  else if (open.every(function (p) { return S.guessed[p.pid]; })) advanceClue();
}

export function advanceClue() {
  if (S.ci >= 4) { finishQ(); return; }
  S.ci += 1; S.clues.push(vajQs[S.qi].clues[S.ci]); S.clueEnd = Date.now() + CLUE_MS; S.guessed = {};
}

export function finishQ() {
  var qa = vajQs[S.qi];
  S.players.forEach(function (p) {
    var pts = S.solved[p.pid] != null ? S.solved[p.pid] : 0;
    (S.hist[p.pid] = S.hist[p.pid] || []).push({ pts: pts, clue: pts ? (10 - pts) / 2 : -1 });
    S.totals[p.pid] = (S.totals[p.pid] || 0) + pts;
  });
  S.reveals[S.qi] = { name: qa.name, clues: qa.clues };
  S.phase = "reveal"; S.deadline = 0; S.clueEnd = 0; S.ready = {};
}

export function startIntro(qi) {
  set_cur({}); S.answered = {}; S.qi = qi; S.phase = "intro"; S.ready = {}; S.note = ""; var kick = (qi === 0 && (S.game !== MAR || S.stage === 0) && window.FSKick) ? FSKick.total() : 0;   // avspark: "Fråga 1" visas lika länge som förut, efter animationen
  S.introUntil = Date.now() + kick + (S.game === MAR && qi === 0 ? Math.max(INTRO_MS, CFG.stageIntroMs || 8000) : INTRO_MS);
}

export function openQuestion() {
  set_cur({}); S.answered = {}; S.phase = "q"; S.ready = {};
  if (isPSY()) { set_psyAuth([]); set_psyVotes({}); S.psy = { st: "ans" }; }
  if (isSC()) { scBegin(); return; }
  if (isVaj()) { set_vg({}); S.ci = 0; S.clues = [vajQs[S.qi].clues[0]]; S.clueEnd = Date.now() + CLUE_MS; S.guessed = {}; S.solved = {}; }
  else S.deadline = tOff() ? 0 : Date.now() + qms();
  if (isBJ()) { set_bg({}); S.solved = {}; S.mask = bjMask(S.qi, 0); }
  broadcast();
}

export function hostAnswer(pid, q, a) {
  if (!isHost || !S || S.phase !== "q" || q !== S.qi || cur[pid]) return;
  if (!S.players.some(function (p) { return p.pid === pid; })) return;
  if (!a || typeof a !== "object") return;
  if (isPSY()) {   // fritext: värden sparar svaret hos sig och visar det anonymt i omröstningen
    if (!S.psy || S.psy.st !== "ans") return;
    var pt = psyNorm(a.name);
    if (!pt) return;
    cur[pid] = { id: null, name: pt, pts: 0 };
    S.answered[pid] = true;
    if (allAnswered()) toReveal();
    broadcast();
    return;
  }
  if (isUN()) {   // värden kontrollerar att spelaren finns i frågans lista
    var uq = unPool && unPool.by[S.questions[S.qi].e], ui = typeof a.id === "number" ? piOf(a.id) : null;
    cur[pid] = uq && ui != null && unSet(uq)[a.id] ? { id: a.id, name: FS.DB.players[ui][1], pts: 0 } : { id: null, name: "Ogiltigt svar", pts: 0 };
    S.answered[pid] = true;
    if (allAnswered()) toReveal();
    broadcast();
    return;
  }
  if (isLP() && S.questions[S.qi].k === "spelare") {   // klubbläget: värden kontrollerar att spelaren har spelat i klubben och räknar poängen
    var sr = lpsRow(S.questions[S.qi].e), sc2 = sr && typeof a.id === "number" ? sr.map[a.id] : null;
    cur[pid] = sc2 ? { id: a.id, name: FS.DB.clubNames[a.id], pts: sc2[2], apps: sc2[0], last: sc2[1] } : { id: null, name: "Ogiltigt svar", pts: 0 };
    S.answered[pid] = true;
    if (allAnswered()) toReveal();
    broadcast();
    return;
  }
  if (isLP()) {   // värden räknar om poängen ur sin egen data, så ett skickat poängvärde litas aldrig på
    var lpts = lpScore(S.questions[S.qi].e, a.id), lpi = typeof a.id === "number" ? piOf(a.id) : null;
    cur[pid] = lpts == null || lpi == null ? { id: null, name: "Ogiltigt svar", pts: 0 } : { id: a.id, name: FS.DB.players[lpi][1], pts: lpts };
    S.answered[pid] = true;
    if (allAnswered()) toReveal();
    broadcast();
    return;
  }
  if (cg() === FEM) {   // värden räknar om poängen ur sin egen data och kontrollerar att spelaren spelat i klubben
    var fq = S.questions[S.qi], fi = typeof a.id === "number" ? piOf(a.id) : null, fp = fi == null ? null : FS.DB.players[fi];
    var fok = fp && fq && fq.clubs && FS.DB.quizIdx[fq.clubs[0]] != null && fp[2].indexOf(FS.DB.quizIdx[fq.clubs[0]]) >= 0;
    var fcl = fok ? fp[2].map(function (c) { return FS.DB.clubNames[c]; }) : [];
    cur[pid] = fok ? { id: a.id, name: fp[1], pts: Math.max(0, Math.min(femDef().maxPick, femDef().pts({ id: a.id, name: fp[1], clubs: fcl }))), clubs: fcl.slice(0, 40), hits: null, club: fq.clubs[0] }
      : { id: null, name: "Ogiltigt svar", pts: 0, clubs: [], hits: null, club: fq && fq.clubs ? fq.clubs[0] : null };
    S.answered[pid] = true;
    if (allAnswered()) toReveal();
    broadcast();
    return;
  }
  cur[pid] = {
    id: typeof a.id === "number" ? a.id : null,
    name: String(a.name || "").slice(0, 60),
    pts: Math.max(0, Math.min(20, parseInt(a.pts, 10) || 0)),
    clubs: (Array.isArray(a.clubs) ? a.clubs : []).slice(0, 25).map(function (c) { return String(c).slice(0, 40); }),
    hits: Array.isArray(a.hits) ? a.hits.slice(0, 3).map(Boolean) : null,
    club: a.club ? String(a.club).slice(0, 40) : null
  };
  S.answered[pid] = true;
  if (allAnswered()) toReveal();
  broadcast();
}

export function toReveal() {
  if (isPSY()) { if (S.psy && S.psy.st === "ans") psyStartVote(); else toRevealPSY(); return; }
  if (isHL()) { toRevealHL(); return; }
  if (isFQ()) { toRevealFQ(); return; }
  if (isLP()) { toRevealLP(); return; }
  if (isUN()) { toRevealUN(); return; }
  if (isBJ()) { toRevealBJ(); return; }
  var q = S.questions[S.qi], tre = cg() === TRE;
  S.players.forEach(function (p) {
    var a = cur[p.pid] || { id: null, name: p.on ? "Svarade inte" : "Frånkopplad", pts: 0, clubs: tre ? q.clubs : [], hits: tre ? [false, false, false] : null, club: q.clubs[0] };
    (S.hist[p.pid] = S.hist[p.pid] || []).push(a);
    S.totals[p.pid] = (S.totals[p.pid] || 0) + a.pts;
  });
  S.phase = "reveal"; S.deadline = 0; S.ready = {};
}

export function hostTick() {
  if (!isHost || !S) return;
  if (S.phase === "q") {
    if (isSC()) {
      if (S.sc.timer !== false) { if (Date.now() >= S.deadline) scTimeout(); }
      else if (!S.players.some(function (p) { return p.pid === S.sc.turn && p.on; })) scLose(S.sc.turn, "lämnade");   // utan timer går matchen vidare om den som står på tur har lämnat
    }
    else if (isBJ()) {
      var bm = bjMask(S.qi, QMS - (S.deadline - Date.now()));
      if (Date.now() >= S.deadline) { toReveal(); broadcast(); }
      else if (bm !== S.mask) { S.mask = bm; broadcast(); }
    }
    else if (isVaj()) { if (Date.now() >= S.clueEnd) { advanceClue(); broadcast(); } }
    else if (!tOff() && Date.now() >= S.deadline) { toReveal(); broadcast(); }
  }
  else if (S.phase === "intro" && Date.now() >= S.introUntil) openQuestion();
}

// Onlinemotorn.
import { configure } from './boot.js';
import {
  BJ,
  FEM,
  FQ,
  FS,
  GAMES,
  HL,
  KK,
  LP,
  MAR,
  MAXP,
  PSY,
  SC,
  STAGES,
  T10,
  UN,
  VAJ,
  me,
} from './constants.js';
import { bjCheck, loadBJ, pickBJ } from './games/bokstavsjakten.js';
import { loadPSY, pickPSY } from './games/fyll-i-luckan.js';
import { loadFQ, pickFQ } from './games/fyra-alternativ.js';
import { loadHL, pickHL } from './games/hogre-lagre.js';
import { loadLP, pickLP } from './games/lagprocenten.js';
import { loadLPS, pickLPS } from './games/lagprocenten-spelare.js';
import { loadSC } from './games/spelarkedjan.js';
import { scCheck } from './games/topp10.js';
import { loadUN, pickUN } from './games/unika-svaret.js';
import { loadVaj, pickVaj, startIntro, toReveal, vajCheck } from './games/vem-ar-jag.js';
import {
  cg,
  femDef,
  isBJ,
  isSC,
  isVaj,
  lpSp,
  lpm,
  minPlayers,
  psyVoting,
  qn,
  readName,
  tOff,
} from './helpers.js';
import {
  S,
  bjQs,
  cur,
  fqQs,
  gameKey,
  hlQs,
  isHost,
  local,
  mine,
  net,
  presence,
  psyVotes,
  roundG,
  set_bjQs,
  set_cur,
  set_fqQs,
  set_gameKey,
  set_hlQs,
  set_localReady,
  set_mine,
  set_myRound,
  set_roundG,
  set_starting,
  set_usedPrior,
  set_vajQs,
  solo,
  starting,
  usedPrior,
  vajQs,
} from './state.js';
import { render } from './views.js';

/* ---------- Värdens logik (värden äger spelets tillstånd) ---------- */
export function broadcast() {
  if (!isHost || !net || !S) return;
  net.send({ t: "state", s: S, now: Date.now() });
  render();
}

export function hostSync() {
  if (!isHost || !S) return;
  var by = {}; presence.forEach(function (m) { by[m.pid] = m; });
  if (S.phase === "lobby") {
    var list = presence.slice();
    if (!by[me.pid]) list.push({ pid: me.pid, name: readName() || "Värd", isHost: true, joinedAt: 0, key: window.FSH2H ? FSH2H.key() : "" });
    list.sort(function (a, b) { return (a.joinedAt || 0) - (b.joinedAt || 0); });
    var seen = {};
    S.players = list.slice(0, MAXP).map(function (m) {
      var nm = String(m.name || "Spelare").slice(0, 20), base = nm, i = 2;
      while (seen[nm.toLowerCase()]) nm = base + " " + (i++);
      seen[nm.toLowerCase()] = 1;
      return { pid: m.pid, name: nm, host: !!m.isHost, on: true, key: /^[ud]:[A-Za-z0-9_-]{8,64}$/.test(m.key || "") ? m.key : "" };
    });
  } else {
    S.players.forEach(function (p) { p.on = p.pid === me.pid || !!by[p.pid]; });
    if (S.phase === "q") { if (isVaj()) vajCheck(); else if (isBJ()) bjCheck(); else if (isSC()) scCheck(); else if (allAnswered()) toReveal(); }
    else maybeAdvance();
  }
  if (S.phase === "lobby") maybeAdvance();
  broadcast();
}

export function allAnswered() {
  var on = S.players.filter(function (p) { return p.on; });
  if (psyVoting()) return on.every(function (p) { return psyVotes[p.pid] != null; });
  return on.every(function (p) { return cur[p.pid]; });
}

export function phaseKey() { return S.phase + ":" + S.round + ":" + S.qi; }

export function readyAll() {
  var on = S.players.filter(function (p) { return p.on; });
  var need = S.phase === "reveal" ? 1 : minPlayers();
  return on.length >= need && on.every(function (p) { return S.ready[p.pid]; });
}

export function hostReady(pid, key) {
  if (!isHost || !S || key !== phaseKey()) return;
  if (!S.players.some(function (p) { return p.pid === pid; })) return;
  S.ready[pid] = true;
  maybeAdvance();
  broadcast();
}

export function maybeAdvance() {
  if (!isHost || !S || !readyAll()) return;
  if (S.phase === "lobby" || S.phase === "final") startMatch();
  else if (S.phase === "reveal") {
    if (S.qi + 1 < qn()) startIntro(S.qi + 1);
    else {
      if (S.game === MAR) {   // spara omgångens poäng och räkna ihop totalen
        S.stageRes[S.stage] = { g: cg(), t: JSON.parse(JSON.stringify(S.totals)) };
        S.cum = {};
        S.stageRes.forEach(function (r) { Object.keys(r.t).forEach(function (k) { S.cum[k] = (S.cum[k] || 0) + r.t[k]; }); });
      }
      S.phase = "final"; S.ready = {};
      recordResult(); recordMatch();
    }
  }
}

// Värden skickar vinnarnas resultat automatiskt när omgången är klar (Maraton: när hela Maraton är klar).
export function recordResult() {
  if (!isHost || !S || !window.FSRec || !FSRec.enabled || S.recFor === S.round || tOff() || S.game === UN || S.game === KK || S.game === PSY || lpSp()) return;
  if (S.game === MAR && S.stage !== STAGES.length - 1) return;
  var src = S.game === MAR ? S.cum : S.totals, top = 0, round = S.round, g = S.game, qnv = qn(), lv = S.level;
  S.players.forEach(function (p) { top = Math.max(top, src[p.pid] || 0); });
  S.recFor = round;
  if (top < 1) return;
  var names = S.players.filter(function (p) { return (src[p.pid] || 0) === top; }).map(function (p) { return p.name; });
  FSRec.report(g === FEM ? femDef().recGame : g, qnv, lv, names, top).then(function (i) {
    if (!S || S.round !== round || S.game !== g) return;
    S.rec = { st: i.st, names: i.names, points: i.points, prev: i.prev, rec: i.rec, err: i.err };
    broadcast(); render();
  });
}

// Inbördes möten: värden skickar matchens placeringar (1 = vinnare, lika plats = oavgjort) när matchen är klar. Namn och id kommer från spelarna i matchen.
export function recordMatch() {
  if (!isHost || solo || local || !S || S.h2hFor === S.round || !window.FSH2H || !FSH2H.enabled()) return;
  if (S.game === MAR && S.stage !== STAGES.length - 1) return;
  S.h2hFor = S.round;
  var ps = S.players.filter(function (p) { return p.key; }), seen = {}, place = {};
  ps.forEach(function (p) { seen[p.key] = 1; });
  if (Object.keys(seen).length < 2 || Object.keys(seen).length !== ps.length) return;
  if (S.sc && S.sc.place && S.sc.place.length && (S.game === SC || S.game === T10)) {   // sist kvar vinner: ingen delad placering
    S.sc.place.forEach(function (pid, i) { place[pid] = i + 1; });
    ps.forEach(function (p) { if (!place[p.pid]) place[p.pid] = ps.length; });
  } else {
    var src = S.game === MAR ? S.cum : S.totals;
    ps.forEach(function (p) { var a = 1; ps.forEach(function (q) { if ((src[q.pid] || 0) > (src[p.pid] || 0)) a++; }); place[p.pid] = Math.min(a, 8); });
  }
  var round = S.round, g = S.game, id = FSH2H.newId();
  FSH2H.submit(id, g, qn(), ps.map(function (p) { return { key: p.key, name: p.name, place: place[p.pid] }; })).then(function (r) {
    if (!S || S.round !== round || S.game !== g || (r !== "ok" && r !== "dup")) return;
    S.h2h = id; broadcast(); render();
  });
}

// Byt spel (i lobbyn före start eller efter en match) men behåll lobbyn och spelarna. Allt nollställs som vid en ny match (poäng, omgång, nivå), spelarna får klicka Redo igen.
export function hostSwitchGame(g) {
  if (!isHost || solo || !S || (S.phase !== "final" && S.phase !== "lobby") || !GAMES[g] || (window.FS_HIDDEN || []).indexOf(g) >= 0 || g === S.game) return;
  if (S.phase === "final" && S.game === MAR && S.stage !== STAGES.length - 1) return;     // mitt i en Maraton byter man inte spel
  set_gameKey(g); S.game = g;
  S.level = (g === FQ || g === KK) ? "blandad" : "latt";
  S.phase = "lobby"; S.round += 1; S.stage = 0; S.cum = {}; S.stageRes = []; S.qi = 0; S.questions = []; S.deadline = 0;
  S.answered = {}; S.hist = {}; S.totals = {}; S.ready = {}; S.reveals = []; S.rec = null; S.note = ""; S.introUntil = 0; S.ci = 0; S.clues = []; S.clueEnd = 0; S.guessed = {}; S.solved = {}; S.mask = ""; S.sc = null;
  set_cur({}); set_mine([]); set_usedPrior([]); set_myRound(S.round); set_roundG(cg()); set_localReady("");
  configure(); broadcast(); render();
}

export function startMatch() {
  if (starting) return;
  set_starting(true);
  var nextStage = 0;
  if (S.game === MAR && S.phase === "final") nextStage = S.stage + 1 < STAGES.length ? S.stage + 1 : 0;
  var g = S.game === MAR ? STAGES[nextStage] : gameKey;
  Promise.all([FS.ready, (g === SC || g === T10) ? loadSC() : g === BJ ? loadBJ() : g === VAJ ? loadVaj() : (g === HL ? loadHL() : ((g === FQ || g === KK) ? loadFQ(g) : (g === LP ? (lpm() === "spelare" ? loadLPS() : loadLP()) : g === UN ? loadUN() : g === PSY ? loadPSY() : (g === FEM && femDef().load ? femDef().load() : null))))]).then(function () {
    set_starting(false);
    if (!isHost || !S || !FS.DB || (S.phase !== "lobby" && S.phase !== "final")) return;
    var qs;
    if (g === SC || g === T10) qs = [{}];
    else if (g === BJ) { set_bjQs(pickBJ()); qs = bjQs.map(function () { return {}; }); }
    else if (g === VAJ) { set_vajQs(pickVaj()); qs = vajQs.map(function () { return {}; }); }
    else if (g === HL) {
      var hp = pickHL();
      if (!hp) { S.note = "Hittade inga bra dueller. Försök igen."; S.ready = {}; broadcast(); return; }
      set_hlQs(hp); qs = hlQs.map(function (h) { return { q: h.q, a: h.a.name, b: h.b.name }; });
    }
    else if (g === FQ || g === KK) {
      var fp = pickFQ();
      if (!fp) { S.note = "Kunde inte välja frågor. Försök igen."; S.ready = {}; broadcast(); return; }
      set_fqQs(fp); qs = fqQs.map(function (f) { return { q: f.q, o: f.o }; });
    }
    else if (g === LP) { qs = lpm() === "spelare" ? pickLPS() : pickLP(); }
    else if (g === UN) { qs = pickUN(); }
    else if (g === PSY) { qs = pickPSY(); }
    else if (g === FEM) qs = FS.dealFive(qn()).map(function (c) { return { clubs: [c] }; });
    else qs = FS.makeTriples(qn()).map(function (t) { return { clubs: t }; });
    if (S.phase === "final") {
      if (roundG === FEM) set_usedPrior(usedPrior.concat(mine));
      set_mine([]); S.round += 1; set_myRound(S.round);
      if (S.game === MAR) { if (nextStage === 0) { S.stageRes = []; S.cum = {}; } S.stage = nextStage; }
    }
    set_roundG(g); S.reveals = []; S.rec = null;
    S.questions = qs; S.hist = {}; S.totals = {};
    startIntro(0);
    broadcast();
  }, function () {
    set_starting(false);
    if (S) { S.note = "Kunde inte ladda spelets data. Försök igen."; S.ready = {}; broadcast(); }
  });
}

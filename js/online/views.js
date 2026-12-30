// Onlinemotorn.
import { bjBusy, bjMsg, remaining, vajMsg } from './answer.js';
import {
  $,
  CLUE_MS,
  FEM,
  FQ,
  FQHINT,
  FS,
  GAMES,
  INTRO_MS,
  KK,
  LEVELS,
  LP,
  LPHINT,
  LPSHINT,
  LP_MODES,
  LP_ORDER,
  MAR,
  MAXP,
  PSY,
  PSYHINT,
  QMS,
  SC,
  SC_MODES,
  SC_MS,
  SC_ORDER,
  STAGES,
  T10,
  TRE,
  UN,
  UNHINT,
  VAJ,
  me,
} from './constants.js';
import { hostBJGuess } from './games/bokstavsjakten.js';
import { psyCard, psyPick } from './games/fyll-i-luckan.js';
import { fqPickOpt } from './games/fyra-alternativ.js';
import { fmtVal, hlPickSide } from './games/hogre-lagre.js';
import { lpCard } from './games/lagprocenten.js';
import { lpsCard } from './games/lagprocenten-spelare.js';
import { scName } from './games/spelarkedjan.js';
import { hostSCGuess } from './games/topp10.js';
import { unCard } from './games/unika-svaret.js';
import {
  cg,
  clear,
  el,
  femDef,
  fm,
  isBJ,
  isFQ,
  isHL,
  isLP,
  isPSY,
  isSC,
  isT10,
  isUN,
  isVaj,
  lpSp,
  lpm,
  minPlayers,
  mp,
  poang,
  psyVoting,
  qms,
  qn,
  recGame,
  scm,
  setMsg,
  stageDesc,
  stageTitle,
  tOff,
  timerGame,
} from './helpers.js';
import { broadcast, hostReady, hostSwitchGame, phaseKey } from './host.js';
import { duTag, lockMenu, lsync, poss } from './session.js';
import {
  S,
  offset,
  answeredQ,
  bjFb,
  bjSent,
  buzzPrev,
  cur,
  drawSeen,
  hSent,
  isHost,
  lastGuessSend,
  lastQ,
  lastReadyResend,
  lastResend,
  lastVoteSend,
  local,
  localReady,
  mine,
  net,
  pendingAns,
  psyMine,
  scArm,
  selPid,
  set_answeredQ,
  set_bjFb,
  set_bjSent,
  set_bjSeq,
  set_buzzPrev,
  set_drawSeen,
  set_hSent,
  set_lastGuessSend,
  set_lastQ,
  set_lastReadyResend,
  set_lastResend,
  set_lastVoteSend,
  set_localReady,
  set_pendingAns,
  set_psyMine,
  set_selPid,
  set_tickTimer,
  set_vFb,
  set_vP,
  set_vSent,
  skipArm,
  solo,
  tickTimer,
  vFb,
  vP,
  vSent,
} from './state.js';

/* ---------- Vyer ---------- */
export function showRoom() { $("ol-menu").hidden = true; $("ol-room").hidden = false; }

export function showMenu() { $("ol-menu").hidden = false; $("ol-room").hidden = true; lockMenu(false); }

export function startTick() { if (!tickTimer) set_tickTimer(setInterval(tick, 100)); }

export function myReady() { return !!S && (!!S.ready[me.pid] || localReady === phaseKey()); }

export function sendReady() {
  if (!S || S.phase === "q" || S.phase === "intro" || myReady()) return;
  if (local && S.players.length < minPlayers()) return;
  set_localReady(phaseKey());
  if (local) { var k = localReady; S.players.forEach(function (p) { hostReady(p.pid, k); }); }
  else if (isHost) hostReady(me.pid, localReady);
  else { set_lastReadyResend(Date.now()); net.send({ t: "ready", pid: me.pid, k: localReady }); }
  render();
}

var sfxRevKey = "";   // vilken fråga facit-plinget redan spelats för

export function tick() {
  lsync();
  if (!S) return;
  if (!isHost && localReady === phaseKey() && !S.ready[me.pid] && Date.now() - lastReadyResend > 1500) {
    set_lastReadyResend(Date.now()); net.send({ t: "ready", pid: me.pid, k: localReady });
  }
  if (S.phase !== "q") { if (window.FSSfx) FSSfx.end(); return; }
  if (!isSC()) $("ol-timer").hidden = tOff();
  var vj = isVaj(), left = Math.max(0, remaining());
  if (isPSY()) {
    var pvote = psyVoting(), pdone = pvote ? (!!S.answered[me.pid] || !!(vP && vP.q === S.qi) || (left <= 0 && !tOff())) : (left <= 0 || answeredQ === S.qi || !!S.answered[me.pid]);
    $("ol-timerFill").style.width = tOff() ? "100%" : (left / qms() * 100) + "%";
    $("ol-timerNum").textContent = String(Math.ceil(left / 1000));
    $("ol-timer").classList.toggle("low", left <= 10000);
    if (window.FSSfx) FSSfx.tick(left, pvote ? !(S.answered[me.pid] || (vP && vP.q === S.qi)) : !(answeredQ === S.qi || S.answered[me.pid]));
    if (pvote) {
      Array.prototype.forEach.call($("ol-fqOpts").querySelectorAll("button"), function (b) { b.disabled = pdone || b.getAttribute("data-own") === "1"; });
      if (!isHost && vP && vP.q === S.qi && !S.answered[me.pid] && Date.now() - lastVoteSend > 1500) { set_lastVoteSend(Date.now()); net.send({ t: "vote", pid: me.pid, q: vP.q, i: vP.i }); }
    } else {
      $("ol-player").disabled = pdone; $("ol-go").disabled = pdone;
      if (!isHost && pendingAns && pendingAns.q === S.qi && !S.answered[me.pid] && Date.now() - lastResend > 1500) { set_lastResend(Date.now()); net.send({ t: "ans", pid: me.pid, q: pendingAns.q, a: pendingAns.a }); }
    }
    return;
  }
  if (isHL() || isFQ()) {
    $("ol-timerFill").style.width = (left / qms() * 100) + "%";
    $("ol-timerNum").textContent = String(Math.ceil(left / 1000));
    $("ol-timer").classList.toggle("low", left <= 10000);
    if (window.FSSfx) FSSfx.tick(left, !(S.answered[me.pid] || (hSent && hSent.q === S.qi)));
    var hdone = left <= 0 || !!S.answered[me.pid] || !!(hSent && hSent.q === S.qi);
    Array.prototype.forEach.call($(isFQ() ? "ol-fqOpts" : "ol-hlCards").querySelectorAll("button"), function (b) { b.disabled = hdone; });
    if (!isHost && hSent && hSent.q === S.qi && !S.answered[me.pid] && Date.now() - lastGuessSend > 1500) {
      set_lastGuessSend(Date.now()); net.send({ t: "pick", pid: me.pid, q: hSent.q, s: hSent.s });
    }
    return;
  }
  if (isSC()) {
    var noT = !!(S.sc && S.sc.timer === false);
    $("ol-timer").hidden = noT;
    if (noT) left = 1e6; else if (left > SC_MS) left = SC_MS;
    $("ol-timerFill").style.width = (left / SC_MS * 100) + "%";
    $("ol-timerNum").textContent = String(Math.ceil(left / 1000));
    $("ol-timer").classList.toggle("low", left <= 5000);
    var myTurn = !!(S.sc && S.sc.turn === me.pid && S.sc.lives[me.pid] > 0);
    if (window.FSSfx) FSSfx.tick(left, myTurn && !bjBusy());
    var sl = !myTurn || left <= 0 || bjBusy() || scDrawing() || !!(bjFb && !bjFb.ok && Date.now() - bjFb.t < 700);
    $("ol-player").disabled = sl; $("ol-go").disabled = sl;
    if (bjBusy() && Date.now() - bjSent.t > 1500) {   // skicka om gissningen tills värden kvitterat
      bjSent.t = Date.now();
      if (isHost) hostSCGuess(me.pid, bjSent.q, bjSent.c, bjSent.text);
      else net.send({ t: "guess", pid: me.pid, q: bjSent.q, c: bjSent.c, text: bjSent.text });
    }
    if (!sl && document.activeElement !== $("ol-player")) { try { $("ol-player").focus({ preventScroll: true }); } catch (e) { /* ignore */ } }
    return;
  }
  $("ol-timerFill").style.width = (left / (vj ? CLUE_MS : qms()) * 100) + "%";
  $("ol-timerNum").textContent = String(Math.ceil(left / 1000));
  $("ol-timer").classList.toggle("low", left <= (vj ? 5000 : 10000));
  if (isBJ()) {
    if (window.FSSfx) FSSfx.tick(left, S.solved[me.pid] == null && !bjBusy());
    var bl = left <= 0 || S.solved[me.pid] != null || bjBusy() || !!(bjFb && Date.now() - bjFb.t < 700);
    $("ol-player").disabled = bl; $("ol-go").disabled = bl;
    if (bjBusy() && Date.now() - bjSent.t > 1500) {   // skicka om gissningen tills värden kvitterat
      bjSent.t = Date.now();
      if (isHost) hostBJGuess(me.pid, bjSent.q, bjSent.c, bjSent.text);
      else net.send({ t: "guess", pid: me.pid, q: bjSent.q, c: bjSent.c, text: bjSent.text });
    }
    if (!bl && document.activeElement !== $("ol-player") && !$("ol-form").hidden && bjFb && !bjFb.ok) { try { $("ol-player").focus({ preventScroll: true }); } catch (e) { /* ignore */ } }
    return;
  }
  if (window.FSSfx) FSSfx.tick(left, vj ? (S.ci >= 4 && S.solved[me.pid] == null && !S.guessed[me.pid] && !(vSent && vSent.q === S.qi && vSent.c === S.ci)) : !(answeredQ === S.qi || S.answered[me.pid]));
  var locked = vj ? (left <= 0 || S.solved[me.pid] != null || !!S.guessed[me.pid] || !!(vSent && vSent.q === S.qi && vSent.c === S.ci))
                  : (left <= 0 || answeredQ === S.qi || !!S.answered[me.pid]);
  $("ol-player").disabled = locked; $("ol-go").disabled = locked;
  if (vj) {   // skicka om gissningen tills värden kvitterat (meddelanden kan tappas)
    if (!isHost && vSent && vSent.q === S.qi && vSent.c === S.ci && !(vFb && vFb.q === S.qi && vFb.c === S.ci) && Date.now() - lastGuessSend > 1500) {
      set_lastGuessSend(Date.now()); net.send({ t: "guess", pid: me.pid, q: S.qi, c: S.ci, text: vSent.text });
    }
    return;
  }
  // Skicka om svaret om värden inte har kvitterat (meddelanden kan tappas).
  if (!isHost && pendingAns && pendingAns.q === S.qi && !S.answered[me.pid] && Date.now() - lastResend > 1500) {
    set_lastResend(Date.now()); net.send({ t: "ans", pid: me.pid, q: pendingAns.q, a: pendingAns.a });
  }
}

export function marRanking() {
  return S.players.map(function (p, i) { return { i: i, p: p, t: S.cum[p.pid] || 0 }; }).sort(function (a, b) { return b.t - a.t || a.i - b.i; });
}

export function nameOf(pid) { var p = S.players.filter(function (x) { return x.pid === pid; })[0]; return p ? p.name : "?"; }

export function clubCards(box, q) { clear(box); q.clubs.forEach(function (c) { box.appendChild(el("div", "t3-club", c)); }); }

export function ranking() {
  return S.players.map(function (p, i) { return { i: i, p: p, t: S.totals[p.pid] || 0 }; }).sort(function (a, b) { return b.t - a.t || a.i - b.i; });
}

export function boardRows(ol, rows, selectable) {
  clear(ol);
  var top = rows.length ? rows[0].t : 0, rank = 0, last = null;
  rows.forEach(function (r, idx) {
    if (r.t !== last) { rank = idx + 1; last = r.t; }
    var li = document.createElement("li");
    var b = el("button", "rowbtn" + (r.t === top && selectable ? " top" : ""));
    b.type = "button";
    b.appendChild(el("span", "rank", String(rank)));
    b.appendChild(el("span", "rname", r.p.name + (r.p.pid === me.pid ? duTag() : "")));
    b.appendChild(el("span", "rscore", String(r.t)));
    if (selectable) {
      b.setAttribute("aria-pressed", selPid === r.p.pid ? "true" : "false");
      b.addEventListener("click", function () { set_selPid(r.p.pid); render(); });
    } else { b.disabled = true; b.style.cursor = "default"; b.style.opacity = "1"; }
    li.appendChild(b); ol.appendChild(li);
  });
}

export function chipsFor(a, q) {
  var chips = el("div", "chips");
  if (a.hits && q) a.hits.forEach(function (h, i) { chips.appendChild(el("span", "chip " + (h ? "hit" : "miss"), q.clubs[i])); });
  else (a.clubs || []).forEach(function (c) { chips.appendChild(el("span", "chip" + (a.club && c === a.club ? " hit" : ""), c)); });
  return chips;
}

export function answerCard(p, a, q) {
  var li = el("li", "pick"), head = el("div", "pick-head");
  head.appendChild(el("span", "pick-name", p.name + (p.pid === me.pid ? duTag() : "") + ": " + a.name));
  head.appendChild(el("span", "pick-pts", a.id == null ? "0 poäng" : (cg() === TRE ? poang(a.pts) : femDef().unit(a.pts))));
  li.appendChild(head); li.appendChild(chipsFor(a, q)); return li;
}

export function hlCard(p, a, rv) {
  var li = el("li", "pick"), head = el("div", "pick-head");
  head.appendChild(el("span", "pick-name", rv && p.pid ? p.name + (p.pid === me.pid ? duTag() : "") : p.name));
  head.appendChild(el("span", "pick-pts", a.s < 0 ? "Svarade inte" : (a.ok ? "Rätt \u2713" : "Fel")));
  var chips = el("div", "chips");
  chips.appendChild(el("span", "chip" + (a.ok ? " hit" : ""), a.s < 0 ? "Inget val" : "Valde " + (a.s === 0 ? rv.a.name : rv.b.name)));
  li.appendChild(head); li.appendChild(chips); return li;
}

export function renderSCFinal(pk) {
  var sc = S.sc, byp = {}; S.players.forEach(function (p) { byp[p.pid] = p; });
  var w = byp[sc.winner];
  $("ol-winner").textContent = w && sc.order.length > 1 ? w.name + " vinner" : "Matchen är slut";
  if (sc.mode === "topp10") $("ol-winnerNote").textContent = (sc.done || 0) + (sc.done === 1 ? " lista" : " listor") + " klarades och " + sc.chain.length + (sc.chain.length === 1 ? " spelare" : " spelare") + " hittades.";
  else $("ol-winnerNote").textContent = "Kedjan blev " + (sc.chain.length - 1) + (sc.chain.length === 2 ? " länk" : " länkar") + " lång.";
  var lb = $("ol-leaderboard"); clear(lb);
  sc.place.forEach(function (pid, i) {
    var p = byp[pid]; if (!p) return;
    var li = document.createElement("li"), b = el("button", "rowbtn" + (i === 0 ? " top" : ""));
    b.type = "button"; b.disabled = true; b.style.cursor = "default"; b.style.opacity = "1";
    b.appendChild(el("span", "rank", String(i + 1)));
    b.appendChild(el("span", "rname", p.name + (pid === me.pid ? duTag() : "")));
    b.appendChild(el("span", "rscore", (sc.goals[pid] || 0) + (sc.goals[pid] === 1 ? " svar" : " svar")));
    li.appendChild(b); lb.appendChild(li);
  });
  if (sc.mode === "topp10") {
    var hl = el("li", "pick"), hh = el("div", "pick-head");
    hh.appendChild(el("span", "pick-name", sc.title)); hl.appendChild(hh);
    var ol2 = el("ol", "t10-list"); t10Rows(ol2, sc); hl.appendChild(ol2); pk.appendChild(hl);
    return;
  }
  sc.chain.forEach(function (c, i) {
    var li = el("li", "pick"), hd = el("div", "pick-head");
    hd.appendChild(el("span", "pick-name", c.name));
    hd.appendChild(el("span", "pick-pts", c.by ? c.by : "Start"));
    li.appendChild(hd);
    if (i > 0) { var ch = el("div", "chips"); ch.appendChild(el("span", "chip", sc.mode === "bokstav" ? "Efternamn börjar på " + sc.chain[i - 1].endL : "Spelade med " + sc.chain[i - 1].name + " i " + c.club)); li.appendChild(ch); }
    pk.appendChild(li);
  });
}

export function t10Rows(ol, sc) {
  clear(ol);
  sc.slots.forEach(function (x, i) {
    var li = el("li", "t10-row" + (x ? (x.missed ? " missed" : " hit") : " empty"));
    li.appendChild(el("span", "rk", "#" + (i + 1)));
    li.appendChild(el("span", "nm", x ? x.name : "\u2022 \u2022 \u2022"));
    if (x && x.val != null && sc.unit) li.appendChild(el("span", "val", String(x.val)));
    if (x && x.by) li.appendChild(el("span", "by", x.by));
    ol.appendChild(li);
  });
}

export function scFresh(sc) {   // inget har hänt än i matchen
  var any = sc.mode === "topp10" ? sc.chain.length > 0 : sc.chain.length > 1;
  return !any && sc.order.every(function (p) { return sc.lives[p] === 3; });
}

export function scDrawing() {
  var sc = S && S.sc;
  return !!(sc && sc.drawId && drawSeen.id === sc.drawId && drawSeen.on && Date.now() - drawSeen.t < sc.drawMs);
}

export function scDrawRun(sc) {   // en roulette över spelarkorten som saktar in och landar på den som börjar
  var n = sc.order.length, w = sc.order.indexOf(sc.turn), k = n * 2 + ((w - 0 + n) % n) + (n < 3 ? n : 0), total = 3000, steps = [], t = 0, i;
  var wsum = 0, ws = []; for (i = 0; i < k; i++) { ws.push(Math.pow(1.13, i)); wsum += ws[i]; }
  for (i = 0; i < k; i++) { t += ws[i] / wsum * total; steps.push(t); }
  var id = sc.drawId;
  steps.forEach(function (at, j) {
    setTimeout(function () {
      if (!S || !S.sc || S.sc.drawId !== id) return;
      var lis = $("ol-scPlayers").children;
      Array.prototype.forEach.call(lis, function (li) { li.classList.remove("spin"); });
      drawSeen.cur = (j + 1) % n;
      if (lis[drawSeen.cur]) lis[drawSeen.cur].classList.add("spin");
    }, at);
  });
  setTimeout(function () { if (S && S.sc && S.sc.drawId === id) { var a = $("ol-scAsk"); var wt = "\ud83c\udfb2 " + (!local && sc.turn === me.pid ? "Du börjar!" : scName(sc.turn) + " börjar!"); a.classList.add("winner"); a.setAttribute("data-w", wt); a.textContent = wt; drawSeen.cur = sc.order.indexOf(sc.turn); var sp = $("ol-scPlayers").children[drawSeen.cur]; if (sp) sp.classList.add("spin"); } }, total + 150);
  setTimeout(function () { var a = $("ol-scAsk"); a.classList.remove("winner"); if (S && S.sc && S.sc.drawId === id) renderSC(); }, sc.drawMs + 100);
}

export function renderSC() {
  renderSC0();
  var sc = S.sc;
  if (!sc || !sc.drawId) return;
  if (drawSeen.id !== sc.drawId) set_drawSeen({ id: sc.drawId, t: Date.now(), on: false, cur: -1 });
  if (!drawSeen.on && scFresh(sc) && Date.now() - drawSeen.t < 1000) { drawSeen.on = true; drawSeen.t = Date.now(); scDrawRun(sc); }
  if (scDrawing()) {
    var a = $("ol-scAsk");
    Array.prototype.forEach.call($("ol-scPlayers").children, function (li) { li.classList.remove("turn"); });
    var cur = $("ol-scPlayers").children[drawSeen.cur]; if (cur) cur.classList.add("spin");
    if (a.classList.contains("winner")) a.textContent = a.getAttribute("data-w") || a.textContent;
    else { clear(a); a.appendChild(el("span", "sc-dice", "\ud83c\udfb2")); a.appendChild(document.createTextNode(" Lottar vem som börjar ...")); }
    $("ol-scPass").hidden = true; $("ol-scNote").textContent = "";
  } else $("ol-scAsk").classList.remove("winner");
}

export function renderSC0() {
  var sc = S.sc, byp = {}; S.players.forEach(function (p) { byp[p.pid] = p; });
  $("ol-t10").hidden = sc.mode !== "topp10";
  $("ol-q").classList.toggle("t10", sc.mode === "topp10");
  if (sc.mode === "topp10") {
    var found = sc.slots.filter(function (x) { return !!x; }).length;
    $("ol-roundLabel").textContent = "Topp 10 · lista " + (sc.qno || 1) + " · " + found + " av 10 hittade";
  } else $("ol-roundLabel").textContent = "Spelarkedjan · " + (sc.chain.length - 1) + (sc.chain.length === 2 ? " länk" : " länkar");
  var ul = $("ol-scPlayers"); clear(ul);
  sc.order.forEach(function (pid) {
    var p = byp[pid]; if (!p) return;
    var lv = sc.lives[pid] || 0, li = el("li", "sc-p" + (pid === sc.turn ? " turn" : "") + (lv <= 0 ? " out" : ""));
    li.appendChild(el("span", "n", p.name + (pid === me.pid ? duTag() : "")));
    var h = el("span", "sc-h"); h.setAttribute("aria-label", lv + " liv kvar");
    for (var i = 0; i < 3; i++) h.appendChild(el("span", i < lv ? "on" : "off", "\u2665"));
    li.appendChild(h); ul.appendChild(li);
  });
  var tp = byp[sc.turn], mineTurn = sc.turn === me.pid, last = sc.chain[sc.chain.length - 1];
  var bok = sc.mode === "bokstav";
  if (sc.mode === "topp10") {
    $("ol-scAsk").textContent = mineTurn && (!local || S.players.length === 1) ? "Din tur! Skriv en spelare på listan." : (tp ? poss(tp.name) + " tur." : "");
    $("ol-scLast").textContent = sc.title;
    $("ol-scTrail").textContent = sc.qnote || "";
    t10Rows($("ol-t10"), sc);
    var ev = sc.ev, evEl = $("ol-t10Ev");
    evEl.hidden = !ev; evEl.className = "t10-ev" + (ev ? (ev.ok ? " ok" : " bad") : "");
    evEl.textContent = ev ? ev.by + (ev.ok ? " skrev " : " gissade på ") + ev.g + "." : "";
    var pb0 = $("ol-scPass"), canPass0 = mineTurn && sc.lives[me.pid] > 0;
    pb0.hidden = !canPass0; pb0.disabled = bjBusy();
    pb0.textContent = scArm && Date.now() - scArm < 3000 ? "Tryck igen för att passa" : "Passa (tappar ett liv)";
    $("ol-scNote").textContent = sc.note || (sc.lives[me.pid] <= 0 ? "Du är ute. Titta på!" : "");
    return;
  }
  $("ol-scAsk").textContent = (mineTurn && (!local || S.players.length === 1) ? "Din tur! " : (tp ? poss(tp.name) + " tur. " : "")) + (bok ? "Skriv en spelare vars efternamn börjar på" : "Skriv någon som har spelat med");
  $("ol-scLast").textContent = bok ? last.endL : last.name;
  var pb = $("ol-scPass"), canPass = mineTurn && sc.lives[me.pid] > 0;
  pb.hidden = !canPass; pb.disabled = bjBusy();
  pb.textContent = scArm && Date.now() - scArm < 3000 ? "Tryck igen för att passa" : "Passa (tappar ett liv)";
  var tr = sc.chain.slice(-5).map(function (c) { return c.name + (c.club ? " (" + c.club + ")" : ""); }).join(" \u2192 ");
  $("ol-scTrail").textContent = sc.chain.length > 1 ? tr : "";
  $("ol-scNote").textContent = sc.note || (sc.lives[me.pid] <= 0 ? "Du är ute. Titta på!" : "");
}

export function bjCard(title, a) {
  var li = el("li", "pick"), head = el("div", "pick-head");
  head.appendChild(el("span", "pick-name", title));
  head.appendChild(el("span", "pick-pts", poang(a.pts)));
  var chips = el("div", "chips");
  chips.appendChild(el("span", "chip" + (a.ok ? " hit" : ""), a.ok ? "Rätt efter " + (30 - a.pts) + " s" : "Ingen rätt"));
  li.appendChild(head); li.appendChild(chips); return li;
}

export function vajCard(p, a, rv) {
  var li = el("li", "pick"), head = el("div", "pick-head");
  head.appendChild(el("span", "pick-name", rv ? "Fråga: " + rv.name : p.name + (p.pid === me.pid ? duTag() : "")));
  head.appendChild(el("span", "pick-pts", poang(a.pts)));
  var chips = el("div", "chips");
  chips.appendChild(el("span", "chip" + (a.pts ? " hit" : ""), a.pts ? "Rätt på ledtråd " + (a.clue + 1) : "Ingen rätt"));
  li.appendChild(head); li.appendChild(chips); return li;
}

export function renderLevel(parent, before) {
  var box = $("ol-level"), show = S.game === MAR ? (S.phase === "lobby" || (S.phase === "final" && S.stage === 1)) : ((isVaj() || isFQ()) && (S.phase === "lobby" || S.phase === "final"));
  box.hidden = !show;
  if (!show) return;
  parent.insertBefore(box, before);
  var row = $("ol-levelBtns"); clear(row);
  Object.keys(LEVELS).forEach(function (k) {
    var b = el("button", S.level === k ? "" : "ghost", LEVELS[k].label);
    b.type = "button"; b.setAttribute("aria-pressed", S.level === k ? "true" : "false");
    b.disabled = !isHost;
    b.addEventListener("click", function () { if (isHost && (S.phase === "lobby" || S.phase === "final")) { S.level = k; broadcast(); } });
    row.appendChild(b);
  });
  $("ol-levelHint").textContent = (isFQ() ? (FQHINT[S.level] || FQHINT.blandad) : (LEVELS[S.level] || LEVELS.latt).hint) + (isHost ? "" : " Värden väljer.");
}

export function renderMode(parent, before) {
  var sg = S.game === SC, lg = S.game === LP, box = $("ol-mode"), show = (S.game === FEM || sg || lg) && (S.phase === "lobby" || S.phase === "final");
  box.hidden = !show;
  if (!show) return;
  parent.insertBefore(box, before);
  var row = $("ol-modeBtns"); clear(row);
  var keys = sg ? SC_ORDER : lg ? LP_ORDER : FS.femOrder, cur = sg ? scm() : lg ? lpm() : fm();
  keys.forEach(function (k) {
    var m = sg ? SC_MODES[k] : lg ? LP_MODES[k] : FS.femModes[k];
    var b = el("button", cur === k ? "" : "ghost", m.name);
    b.type = "button"; b.setAttribute("aria-pressed", cur === k ? "true" : "false");
    b.disabled = !isHost;
    b.addEventListener("click", function () {
      if (!isHost || !(S.phase === "lobby" || S.phase === "final") || cur === k) return;
      if (sg) S.scMode = k; else if (lg) S.lpMode = k; else { S.mode = k; if (m.load) m.load().catch(function () { /* startMatch visar felet */ }); }
      broadcast(); render();
    });
    row.appendChild(b);
  });
  $("ol-modeHint").textContent = (sg ? SC_MODES[cur].desc : lg ? LP_MODES[cur].desc : femDef().desc) + (isHost ? "" : " Värden väljer.");
}

export function renderTimerOpt(parent, before) {
  var box = $("ol-sctimer"), show = timerGame() && (S.phase === "lobby" || S.phase === "final");
  box.hidden = !show;
  if (!show) return;
  parent.insertBefore(box, before);
  var row = $("ol-sctBtns"), on = S.timerOff !== true; clear(row);
  [[true, "Med timer"], [false, "Utan timer"]].forEach(function (o) {
    var b = el("button", on === o[0] ? "" : "ghost", o[1]);
    b.type = "button"; b.setAttribute("aria-pressed", on === o[0] ? "true" : "false"); b.disabled = !isHost;
    b.addEventListener("click", function () { if (isHost && (S.phase === "lobby" || S.phase === "final") && on !== o[0]) { S.timerOff = !o[0]; broadcast(); render(); } });
    row.appendChild(b);
  });
  var hint;
  if (S.game === SC || S.game === T10) hint = (on ? Math.round(SC_MS / 1000) + " sekunder per tur. Går tiden ut förlorar man ett liv. " : "Ingen tidsgräns. ") + "Den som inte kan svara kan passa och förlorar då ett liv.";
  else hint = on ? Math.round(qms() / 1000) + " sekunder per fråga." : (solo ? "Ingen tidsgräns. Du kan hoppa över en fråga." : "Ingen tidsgräns. Värden kan gå vidare om någon fastnar.") + " Rekord sparas inte utan timer.";
  $("ol-sctHint").textContent = hint + (isHost ? "" : " Värden väljer.");
}

export function renderRec(parent, before) {
  var box = $("ol-rec");
  var show = window.FSRec && FSRec.enabled && !isSC() && S.game !== UN && S.game !== KK && S.game !== PSY && !lpSp() && !tOff() && (S.phase === "lobby" || S.phase === "final") && (S.game !== MAR || S.phase === "lobby" || S.stage === STAGES.length - 1);
  box.hidden = !show;
  if (!show) return;
  parent.insertBefore(box, before);
  FSRec.ensure(function () { if (S) render(); });
  var lv = S.game === VAJ || S.game === FQ || S.game === MAR;
  var what = " (" + qn() + (qn() === 1 ? " omgång" : " omgångar") + (lv ? ", " + (LEVELS[S.level] || LEVELS.latt).label : "") + ")";
  var r = S.phase === "final" && S.rec && S.rec.rec ? S.rec.rec : FSRec.get(recGame(), qn(), S.level);   // värden skickar med färskt rekord efter avslut
  var t = r ? "Rekord" + what + ": " + FSRec.describe(r) : "Inget rekord ännu" + what + ". Sätt det första!";
  var mine = S.players.filter(function (p) { return p.pid === me.pid; })[0];
  if (solo && mine && FSRec.skip(mine.name)) t += " Skriv ditt namn innan du startar om du vill spara rekord.";
  if (FSRec.error()) t = "Rekord kunde inte läsas från databasen: " + FSRec.error() + ". Har du kört rekord.sql?";
  $("ol-recLine").textContent = t;
}

var h2hId = "", h2hRows = null;   // inbördes möten: svaret hämtas en gång per avslutad match
function plural(n, one, many) { return n + " " + (n === 1 ? one : many); }
export function renderH2H() {
  var box = $("ol-h2h"), mine = null, others = [];
  if (S && S.phase === "final" && S.h2h && S.h2hFor === S.round && !solo && !local && window.FSH2H) {
    S.players.forEach(function (p) { if (p.pid === me.pid) mine = p; });
    if (mine && mine.key) others = S.players.filter(function (p) { return p.key && p.pid !== me.pid && p.key !== mine.key; });
  }
  if (!others.length) { box.hidden = true; return; }
  if (h2hId !== S.h2h) {
    h2hId = S.h2h; h2hRows = null;
    var want = S.h2h;
    FSH2H.fetch(mine.key, others.map(function (p) { return p.key; })).then(function (rows) { if (h2hId === want) { h2hRows = rows || []; render(); } });
  }
  if (!h2hRows) { box.hidden = true; return; }
  var ul = $("ol-h2hList"); clear(ul);
  others.forEach(function (o) {
    var w = 0, d = 0, l = 0;
    h2hRows.forEach(function (r) { if (r.opp === o.key) { w += r.w; d += r.d; l += r.l; } });
    if (w + d + l === 0) return;
    var li = el("li", "h2h-row");
    li.appendChild(el("span", "h2h-side" + (w > l ? " lead" : ""), mine.name + ": " + plural(w, "vinst", "vinster")));
    li.appendChild(el("span", "h2h-mid", plural(d, "oavgjord", "oavgjorda")));
    li.appendChild(el("span", "h2h-side" + (l > w ? " lead" : ""), o.name + ": " + plural(l, "vinst", "vinster")));
    ul.appendChild(li);
  });
  box.hidden = !ul.children.length;
}

var switchOpen = false;   // lobbyn: listan med spel är hopfälld tills värden trycker "Byt spel"
export function toggleSwitch() { switchOpen = !switchOpen; render(); }
export function renderSwitch(parent, before) {
  var lobby = S.phase === "lobby";
  var box = $("ol-switch"), show = !solo && !local && ((S.phase === "final" && (S.game !== MAR || S.stage === STAGES.length - 1)) || (lobby && isHost && S.game !== MAR));
  box.hidden = !show;
  if (!show) { switchOpen = false; return; }
  parent.insertBefore(box, before);
  var open = !lobby || switchOpen;
  $("ol-switchHead").hidden = lobby;
  $("ol-switchToggleRow").hidden = !lobby;
  var tg = $("ol-switchToggle"); tg.textContent = switchOpen ? "Dölj spel" : "Byt spel"; tg.setAttribute("aria-expanded", switchOpen ? "true" : "false");
  var row = $("ol-switchBtns"); clear(row); row.hidden = !open;
  if (open) Object.keys(GAMES).forEach(function (k) {
    if (k === S.game || (window.FS_HIDDEN || []).indexOf(k) >= 0) return;
    var b = el("button", "ghost", GAMES[k].title.replace(/ online$/, ""));
    b.type = "button"; b.disabled = !isHost;
    b.addEventListener("click", function () { switchOpen = false; hostSwitchGame(k); });
    row.appendChild(b);
  });
  $("ol-switchHint").hidden = !open;
  $("ol-switchHint").textContent = isHost ? (lobby ? "Spelarna ligger kvar i lobbyn. Alla får klicka Redo igen när spelet är valt." : "Du behåller lobbyn och spelarna. Alla klickar Redo igen när spelet är valt.") : "Värden kan byta spel.";
}

export function renderQn(parent, before) {
  var box = $("ol-qn"), show = S.game === MAR ? (S.phase === "lobby" || (S.phase === "final" && S.stage === STAGES.length - 1)) : (!isSC() && (S.phase === "lobby" || S.phase === "final"));   // i Femmanalaget är antal omgångar = antal spelare i laget
  box.hidden = !show;
  if (!show) return;
  parent.insertBefore(box, before);
  var row = $("ol-qnBtns"); clear(row);
  [1, 2, 3, 4, 5].forEach(function (k) {
    var b = el("button", qn() === k ? "" : "ghost", String(k));
    b.type = "button"; b.setAttribute("aria-pressed", qn() === k ? "true" : "false");
    b.disabled = !isHost;
    b.addEventListener("click", function () { if (isHost && (S.phase === "lobby" || S.phase === "final")) { S.qn = k; broadcast(); } });
    row.appendChild(b);
  });
  $("ol-qnLabel").textContent = S.game === MAR ? "Frågor per spel" : "Antal omgångar";
  if (S.game !== MAR) { $("ol-qnHint").textContent = qn() + (qn() === 1 ? " omgång" : " omgångar") + (S.game === FEM ? ", laget blir " + qn() + (qn() === 1 ? " spelare" : " spelare") : "") + (isHost ? "" : ". Värden väljer."); return; }
  $("ol-qnHint").textContent = qn() + (qn() === 1 ? " fråga" : " frågor") + " per spel, " + (qn() * STAGES.length) + " totalt. I Femmanalaget blir laget " + qn() + " spelare." + (isHost ? "" : " Värden väljer.");
}

export function renderClues() {
  var box = $("ol-clues"); clear(box);
  for (var i = 0; i < 5; i++) {
    var shown = i < S.clues.length, now = i === S.ci;
    var d = el("div", "clue" + (now ? " now" : (shown ? " old" : " locked")));
    d.appendChild(el("div", "cpts", (10 - 2 * i) + " p"));
    var body = el("div", "cbody");
    body.appendChild(el("div", "eyebrow", "Ledtråd " + (i + 1) + (shown ? "" : " · låst")));
    if (shown) body.appendChild(el("p", null, S.clues[i]));
    d.appendChild(body); box.appendChild(d);
  }
}

export function waitText(base) {
  if (S.note) return S.note;
  if (solo || local) return "";
  var w = S.players.filter(function (p) { return p.on && !S.ready[p.pid]; }).map(function (p) { return p.name; });
  return w.length ? "Väntar på: " + w.join(", ") + "." : base;
}

// Vibrera när det blir din tur (Android/Chrome m.fl. Safari på iPhone saknar stöd för webbvibration). Inte vid spel på en enhet.


export function turnBuzz() {
  var mineTurn = !!(S && S.phase === "q" && isSC() && S.sc && !solo && !local && S.players.length > 1 && S.sc.lives[me.pid] > 0 && S.sc.turn === me.pid);
  var inPlay = !!(S && S.phase === "q" && isSC() && S.sc && !solo && !local);
  if (!inPlay) { set_buzzPrev(null); return; }
  if (scDrawing()) return;   // vänta tills lottningen är klar
  if (mineTurn && !buzzPrev) {
    try { if (navigator.vibrate) navigator.vibrate([220, 90, 220]); } catch (e) { /* ingen vibration */ }
    window.__buzzCount = (window.__buzzCount || 0) + 1;
  }
  set_buzzPrev(mineTurn);
}

export function render() { render1(); try { turnBuzz(); } catch (e) { /* vibration är bara en extra */ } }

var kickKey = "";   // en avspark per matchstart (introUntil är unik för varje start)
function kickCheck() {
  if (!window.FSKick || S.phase !== "intro" || S.qi !== 0 || (S.game === MAR && S.stage !== 0)) return;
  var k = S.code + ":" + S.round + ":" + S.stage + ":" + S.introUntil;
  if (k === kickKey) return; kickKey = k;
  if (FSKick.total() && S.introUntil - (Date.now() + offset) > INTRO_MS + FSKick.total() * 0.5) FSKick.play();   // hoppa över vid sen anslutning
}

export function render1() {
  if (!S) return;
  lsync();
  kickCheck();
  $("ol-leave").textContent = (solo || local) ? "Avsluta" : "Lämna matchen";
  var ph = S.phase;
  $("ol-lede").hidden = isSC() && (ph === "q" || ph === "final");
  $("view-online").classList.toggle("t10-play", isT10() && ph === "q");   // spara plats så att allt syns utan att skrolla
  ["lobby", "intro", "q", "reveal", "final"].forEach(function (k) { $("ol-" + k).hidden = k !== ph; });

  if (ph === "lobby") {
    $("ol-codeShow").textContent = S.code;
    var ul = $("ol-players"); clear(ul);
    S.players.forEach(function (p) {
      var li = el("li", "pick"), h = el("div", "pick-head");
      h.appendChild(el("span", "pick-name", p.name + (p.pid === me.pid ? duTag() : "")));
      if (!local) h.appendChild(el("span", "tag" + (S.ready[p.pid] ? " ok" : ""), S.ready[p.pid] ? "Redo" : "Väntar"));
      li.appendChild(h); ul.appendChild(li);
    });
    $("ol-count").textContent = S.players.length + " av " + MAXP + " spelare";
    var enough = S.players.length >= minPlayers();
    $("ol-invite").hidden = solo || local; $("ol-count").hidden = solo || local;
    $("ol-ready").disabled = local ? !enough : myReady();
    $("ol-ready").textContent = local ? "Starta" : (myReady() ? "Redo \u2713" : "Redo");
    $("ol-wait").textContent = !enough ? "Väntar på fler spelare. Minst " + minPlayers() + " behövs." : waitText("Spelet startar när alla är redo.");
    set_lastQ(-1); set_answeredQ(-1); set_pendingAns(null); set_selPid(null); set_vSent(null); set_vFb(null); set_bjSent(null); set_bjFb(null);
    renderSwitch($("ol-lobby"), $("ol-wait")); renderMode($("ol-lobby"), $("ol-wait")); renderTimerOpt($("ol-lobby"), $("ol-wait")); renderLevel($("ol-lobby"), $("ol-wait")); renderQn($("ol-lobby"), $("ol-wait")); renderRec($("ol-lobby"), $("ol-wait"));
  }

  if (ph === "intro") {
    $("ol-introText").textContent = mp() + (S.game === MAR ? stageTitle(cg()) + " · " : "") + "Fråga " + (S.qi + 1) + " av " + qn();
    if (isSC()) $("ol-introText").textContent = isT10() ? "Topp 10: gör dig redo" : "Spelarkedjan: gör dig redo";
    set_selPid(null);
    var idn = $("ol-introDesc"); idn.hidden = !(S.game === MAR && S.qi === 0);
    if (!idn.hidden) idn.textContent = stageDesc(cg(), qn());
  }

  if (ph === "q") {
    var who = $("ol-who"); clear(who);
    $("ol-clubs").hidden = isVaj() || isHL() || isFQ() || isPSY() || isBJ() || isSC(); $("ol-bj").hidden = !isBJ(); $("ol-sc").hidden = !isSC(); $("ol-fq").hidden = !(isFQ() || isPSY()); $("ol-clues").hidden = !isVaj(); $("ol-vcount").hidden = !(isVaj() || isBJ());
    $("ol-hl").hidden = !isHL(); $("ol-form").hidden = isHL() || isFQ() || psyVoting();
    $("ol-playerLbl").textContent = lpSp() ? "Klubb" : isPSY() ? "Ditt svar" : "Spelare";
    $("ol-player").placeholder = (isVaj() || isBJ()) ? "Skriv spelarens namn" : (lpSp() ? "Skriv en klubb" : (isLP() || isUN()) ? "Skriv en spelare" : isPSY() ? "Fyll i luckan" : "t.ex. Zlatan");
    var hintTxt = lpSp() ? LPSHINT : isLP() ? LPHINT : isUN() ? UNHINT : isPSY() ? PSYHINT : (cg() === FEM ? femDef().onlineHint : "");
    $("ol-lpHint").hidden = !hintTxt || psyVoting(); if (hintTxt) $("ol-lpHint").textContent = hintTxt;
    if (isHL()) {
      var hq = S.questions[S.qi];
      $("ol-roundLabel").textContent = mp() + "Fråga " + (S.qi + 1) + " av " + qn();
      $("ol-hlQ").textContent = hq.q;
      var cards = $("ol-hlCards"), ckey = S.round + ":" + S.qi;
      if (cards.getAttribute("data-k") !== ckey) {   // bygg korten en gång per fråga så att ett tryck aldrig försvinner när tillståndet uppdateras
        clear(cards); cards.setAttribute("data-k", ckey);
        [hq.a, hq.b].forEach(function (nm, i) {
          var b = el("button", "hl-card"); b.type = "button";
          b.appendChild(el("div", "hl-av", nm.replace(/[^A-Za-zÀ-ÖØ-öø-ÿ ]/g, "").split(" ").filter(Boolean).slice(0, 2).map(function (w) { return w.charAt(0); }).join("").toUpperCase()));
          b.appendChild(el("div", "hl-name", nm));
          b.addEventListener("click", function () { hlPickSide(i); });
          cards.appendChild(b);
        });
      }
      Array.prototype.forEach.call(cards.querySelectorAll("button"), function (b, i) {
        b.setAttribute("aria-pressed", hSent && hSent.q === S.qi && hSent.s === i ? "true" : "false");
      });
      S.players.forEach(function (p) { who.appendChild(el("span", "chip" + (S.answered[p.pid] ? " hit" : ""), p.name + (S.answered[p.pid] ? " ✓" : (p.on ? " …" : " (frånkopplad)")))); });
      $("ol-vcount").hidden = false;
      var onl2 = S.players.filter(function (p) { return p.on; });
      $("ol-vcount").textContent = onl2.filter(function (p) { return S.answered[p.pid]; }).length + " av " + onl2.length + " har svarat.";
    } else if (isFQ()) {
      var fq = S.questions[S.qi], fkey = S.round + ":" + S.qi, fbox = $("ol-fqOpts");
      $("ol-roundLabel").textContent = mp() + "Fråga " + (S.qi + 1) + " av " + qn();
      $("ol-fqQ").textContent = fq.q;
      if (fbox.getAttribute("data-k") !== fkey) {   // bygg alternativen en gång per fråga så att ett tryck aldrig försvinner när tillståndet uppdateras
        clear(fbox); fbox.setAttribute("data-k", fkey);
        fq.o.forEach(function (t, i) {
          var b = el("button", "fq-opt"); b.type = "button";
          b.appendChild(el("span", "fq-l", "ABCD".charAt(i))); b.appendChild(el("span", "fq-t", t));
          b.addEventListener("click", function () { fqPickOpt(i); });
          fbox.appendChild(b);
        });
      }
      Array.prototype.forEach.call(fbox.querySelectorAll("button"), function (b, i) {
        b.setAttribute("aria-pressed", hSent && hSent.q === S.qi && hSent.s === i ? "true" : "false");
      });
      S.players.forEach(function (p) { who.appendChild(el("span", "chip" + (S.answered[p.pid] ? " hit" : ""), p.name + (S.answered[p.pid] ? " ✓" : (p.on ? " …" : " (frånkopplad)")))); });
      $("ol-vcount").hidden = false;
      var onl3 = S.players.filter(function (p) { return p.on; });
      $("ol-vcount").textContent = onl3.filter(function (p) { return S.answered[p.pid]; }).length + " av " + onl3.length + " har svarat.";
    } else if (isPSY()) {
      var pv = psyVoting(), pbox = $("ol-fqOpts"), pkey = S.round + ":" + S.qi + ":" + (pv ? "v" : "a");
      $("ol-roundLabel").textContent = mp() + "Fråga " + (S.qi + 1) + " av " + qn() + (pv ? " · rösta" : " · fyll i luckan");
      $("ol-fqQ").textContent = S.questions[S.qi].q;
      pbox.hidden = !pv; $("ol-fqHint").hidden = !pv; $("ol-fqHint").textContent = "Tryck på svaret du tycker är bäst eller roligast. Du kan inte rösta på ditt eget och inte ändra ditt val.";
      if (pv && pbox.getAttribute("data-k") !== pkey) {   // bygg alternativen en gång per fråga så att ett tryck aldrig försvinner när tillståndet uppdateras
        clear(pbox); pbox.setAttribute("data-k", pkey);
        S.psy.opts.forEach(function (t, i) {
          var own = psyMine && t.toLowerCase() === psyMine, b = el("button", "fq-opt psy-opt"); b.type = "button"; b.setAttribute("data-own", own ? "1" : "0");
          b.style.animationDelay = (i * 0.6) + "s";   // svaren dyker upp ett i taget
          b.appendChild(el("span", "fq-l", "ABCDEFGH".charAt(i))); b.appendChild(el("span", "fq-t", t));
          if (own) b.appendChild(el("span", "tag", "Ditt svar"));
          b.addEventListener("click", function () { psyPick(i); });
          pbox.appendChild(b);
        });
      }
      if (pv) Array.prototype.forEach.call(pbox.querySelectorAll("button"), function (b, i) { b.setAttribute("aria-pressed", vP && vP.q === S.qi && vP.i === i ? "true" : "false"); });
      S.players.forEach(function (p) { who.appendChild(el("span", "chip" + (S.answered[p.pid] ? " hit" : ""), p.name + (S.answered[p.pid] ? " ✓" : (p.on ? " …" : " (frånkopplad)")))); });
      $("ol-vcount").hidden = false;
      var onp = S.players.filter(function (p) { return p.on; });
      $("ol-vcount").textContent = onp.filter(function (p) { return S.answered[p.pid]; }).length + " av " + onp.length + (pv ? " har röstat." : " har svarat.");
    } else if (isSC()) {
      if (S.sc) renderSC();
    } else if (isBJ()) {
      $("ol-roundLabel").textContent = mp() + "Fråga " + (S.qi + 1) + " av " + qn() + " · " + S.mask.length + " bokstäver";
      var tb = $("ol-bjTiles"), mk = S.mask || "", shownNow = 0;
      if (tb.getAttribute("data-m") !== S.round + ":" + S.qi + ":" + mk) {
        clear(tb); tb.setAttribute("data-m", S.round + ":" + S.qi + ":" + mk);
        for (var bi = 0; bi < mk.length; bi++) { var hid = mk.charAt(bi) === "*"; tb.appendChild(el("span", "bj-tile " + (hid ? "hid" : "show"), mk.charAt(bi))); }
        tb.setAttribute("aria-label", mk.split("").join(" "));
      }
      $("ol-bjPts").textContent = "Just nu: " + Math.max(1, Math.min(30, Math.ceil(30 * Math.max(0, remaining()) / QMS))) + " poäng";
      var onb = S.players.filter(function (p) { return p.on; }), nb = onb.filter(function (p) { return S.solved[p.pid] != null; }).length;
      $("ol-vcount").textContent = nb + " av " + onb.length + " har svarat rätt.";
      S.players.forEach(function (p) {
        var sv = S.solved[p.pid] != null;
        who.appendChild(el("span", "chip" + (sv ? " hit" : ""), p.name + (sv ? " · rätt ✓ " + S.solved[p.pid] + " p" : (p.on ? " …" : " (frånkopplad)"))));
      });
    } else if (isVaj()) {
      $("ol-roundLabel").textContent = mp() + "Fråga " + (S.qi + 1) + " av " + qn() + " · Ledtråd " + (S.ci + 1) + " av 5 · " + (10 - 2 * S.ci) + " poäng";
      renderClues();
      var onl = S.players.filter(function (p) { return p.on; }), nd = onl.filter(function (p) { return S.guessed[p.pid] || S.solved[p.pid] != null; }).length;
      $("ol-vcount").textContent = nd + " av " + onl.length + " har svarat på den här ledtråden.";
      S.players.forEach(function (p) {
        var sv = S.solved[p.pid] != null, gd = !!S.guessed[p.pid];
        who.appendChild(el("span", "chip" + (sv || gd ? " hit" : ""), p.name + (sv ? " · rätt ✓" : (gd ? " ✓" : (p.on ? " …" : " (frånkopplad)")))));
      });
    } else {
      var q = S.questions[S.qi];
      $("ol-roundLabel").textContent = mp() + "Fråga " + (S.qi + 1) + " av " + qn() + (isLP() ? " · " + (q.k === "land" ? "Land" : q.k === "spelare" ? "Spelare" : "Klubb") : "");
      clubCards($("ol-clubs"), q);
      S.players.forEach(function (p) { who.appendChild(el("span", "chip" + (S.answered[p.pid] ? " hit" : ""), p.name + (S.answered[p.pid] ? " ✓" : (p.on ? " …" : " (frånkopplad)")))); });
    }
    if (S.round + ":" + S.qi !== lastQ) { set_lastQ(S.round + ":" + S.qi); set_vSent(null); set_vFb(null); set_vP(null); set_psyMine(""); set_bjSent(null); set_bjFb(null); set_bjSeq(0); $("ol-bjTiles").removeAttribute("data-m"); set_hSent(null); $("ol-hlCards").removeAttribute("data-k"); $("ol-fqOpts").removeAttribute("data-k"); set_answeredQ(-1); set_pendingAns(null); $("ol-player").value = ""; setMsg("", ""); $("ol-player").disabled = false; $("ol-go").disabled = false; if (!$("ol-room").hidden) $("ol-player").focus({ preventScroll: true }); }
    if (isVaj()) vajMsg();
    if (isBJ() || isSC()) bjMsg();
    var skb = $("ol-skipQ"); skb.hidden = !(isHost && tOff()); skb.textContent = skipArm && Date.now() - skipArm < 3000 ? "Tryck igen för att gå vidare" : (solo ? "Hoppa över frågan (0 poäng)" : "Gå vidare, visa svaren");
    if (isPSY()) setMsg(psyVoting() ? (vP && vP.q === S.qi ? "Din röst är inskickad. Väntar på de andra." : "") : (psyMine ? "Svaret är inskickat. Väntar på de andra." : ""), (psyVoting() ? (vP && vP.q === S.qi) : !!psyMine) ? "ok" : "");
    if (isFQ()) {
      var chf = hSent && hSent.q === S.qi ? S.questions[S.qi].o[hSent.s] : null;
      setMsg(chf ? "Du valde " + chf + ". Väntar på de andra." : "", chf ? "ok" : "");
    }
    if (isHL()) {
      var ch = hSent && hSent.q === S.qi ? (hSent.s === 0 ? S.questions[S.qi].a : S.questions[S.qi].b) : null;
      setMsg(ch ? "Du valde " + ch + ". Väntar på de andra." : "", ch ? "ok" : "");
    }
    tick();
  }

  if (ph === "reveal") {
    var rq = S.questions[S.qi];
    if ((isHL() || isFQ()) && window.FSSfx) {
      var sk = S.game + ":" + S.qi + ":" + (S.id || ""), mh = (S.hist[me.pid] || [])[S.qi];
      if (sfxRevKey !== sk) { sfxRevKey = sk; if (mh && mh.ok) FSSfx.ding(); else if (mh && mh.s >= 0) FSSfx.buzz(); }
    }
    $("ol-revealLabel").textContent = mp() + "Fråga " + (S.qi + 1) + " av " + qn() + " · svar";
    var al = $("ol-answers"); clear(al);
    $("ol-hlReveal").hidden = !isHL(); $("ol-fqReveal").hidden = !isFQ(); $("ol-revealClubs").hidden = isHL() || isFQ(); $("ol-readyList").hidden = !(isHL() || isFQ() || S.game === MAR) || solo;
    if (isHL()) {
      var hv = S.reveals[S.qi], hr = $("ol-hlReveal"); clear(hr);
      hr.appendChild(el("p", "hl-q", hv.q));
      var pair = el("div", "hl-pair");
      [hv.a, hv.b].forEach(function (x, i) {
        var c = el("div", "hl-card " + (i === hv.win ? "win" : "lose"));
        c.appendChild(el("div", "hl-name", x.name));
        c.appendChild(el("div", "hl-val", fmtVal(x.v)));
        c.appendChild(el("div", "hl-unit", hv.unit));
        if (i === hv.win) c.appendChild(el("span", "tag ok", "Rätt svar \u2713"));
        pair.appendChild(c);
      });
      hr.appendChild(pair);
      hr.appendChild(el("p", "note", "Statistik enligt Transfermarkt."));
      S.players.forEach(function (p) { var a = (S.hist[p.pid] || [])[S.qi]; if (a) al.appendChild(hlCard(p, a, hv)); });
    } else if (isFQ()) {
      var fv = S.reveals[S.qi], fr = $("ol-fqReveal"); clear(fr);
      fr.appendChild(el("p", "hl-q", fv.q));
      var fg = el("div", "fq-grid");
      fv.o.forEach(function (t, i) {
        var d = el("div", "fq-opt " + (i === fv.a ? "win" : "lose"));
        d.appendChild(el("span", "fq-l", i === fv.a ? "\u2713" : "ABCD".charAt(i))); d.appendChild(el("span", "fq-t", t));
        fg.appendChild(d);
      });
      fr.appendChild(fg);
      fr.appendChild(el("p", "note", "Rätt svar: " + fv.o[fv.a] + ". " + fv.e));
      S.players.forEach(function (p) {
        var a = (S.hist[p.pid] || [])[S.qi]; if (!a) return;
        var li = el("li", "pick"), hd = el("div", "pick-head");
        hd.appendChild(el("span", "pick-name", p.name + (p.pid === me.pid ? duTag() : "")));
        hd.appendChild(el("span", "pick-pts", a.s < 0 ? "Svarade inte" : (a.ok ? "Rätt \u2713" : "Fel")));
        li.appendChild(hd);
        var chs = el("div", "chips"); chs.appendChild(el("span", "chip" + (a.ok ? " hit" : ""), a.s < 0 ? "Inget val" : "Valde " + fv.o[a.s]));
        li.appendChild(chs); al.appendChild(li);
      });
    } else if (isVaj()) {
      var rv = S.reveals[S.qi], rc = $("ol-revealClubs"); clear(rc); rc.appendChild(el("div", "t3-club", rv.name));
      S.players.forEach(function (p) { var a = (S.hist[p.pid] || [])[S.qi]; if (a) al.appendChild(vajCard(p, a, null)); });
      var rl = el("li", "pick"); rl.appendChild(el("div", "eyebrow", "Ledtrådarna"));
      rv.clues.forEach(function (c, i) { rl.appendChild(el("p", "note", (i + 1) + ". " + c + " (" + (10 - 2 * i) + " p)")); });
      al.appendChild(rl);
    } else if (isBJ()) {
      var bv = S.reveals[S.qi], bc = $("ol-revealClubs"); clear(bc); bc.appendChild(el("div", "t3-club", bv.w));
      S.players.forEach(function (p) { var a = (S.hist[p.pid] || [])[S.qi]; if (a) al.appendChild(bjCard(p.name + (p.pid === me.pid ? duTag() : ""), a)); });
      var bl2 = el("li", "pick"); bl2.appendChild(el("div", "eyebrow", "Spelaren")); bl2.appendChild(el("p", "note", bv.name + "."));
      al.appendChild(bl2);
    } else if (isPSY()) {
      var pr = S.reveals[S.qi], prc = $("ol-revealClubs"); clear(prc); prc.appendChild(el("div", "t3-club", pr.q));
      pr.items.forEach(function (x, i) {
        var li = el("li", "pick"), hd = el("div", "pick-head");
        hd.appendChild(el("span", "pick-name", "\u201d" + x.t + "\u201d"));
        hd.appendChild(el("span", "pick-pts", x.v + (x.v === 1 ? " röst" : " röster")));
        li.appendChild(hd);
        var ch = el("div", "chips");
        ch.appendChild(el("span", "chip" + (i === 0 && x.v > 0 ? " hit" : ""), "Skrevs av " + x.by.join(" & ")));
        ch.appendChild(el("span", "chip", x.v ? "Röster från " + x.from.join(", ") : "Inga röster"));
        li.appendChild(ch); al.appendChild(li);
      });
      var nr = S.players.filter(function (p) { return ((S.hist[p.pid] || [])[S.qi] || {}).none; }).map(function (p) { return p.name; });
      if (nr.length) { var nl = el("li", "pick"); nl.appendChild(el("p", "note", "Svarade inte: " + nr.join(", ") + ".")); al.appendChild(nl); }
      if (!pr.items.length) { var el0 = el("li", "pick"); el0.appendChild(el("p", "note", "För få svar för att rösta den här gången.")); al.appendChild(el0); }
    } else if (isUN()) {
      var unv = S.reveals[S.qi], unc = $("ol-revealClubs"); clear(unc); unc.appendChild(el("div", "t3-club", unv.t));
      S.players.forEach(function (p) { var a = (S.hist[p.pid] || [])[S.qi]; if (a) al.appendChild(unCard(p.name + (p.pid === me.pid ? duTag() : ""), a)); });
      var unl = el("li", "pick"); unl.appendChild(el("div", "eyebrow", "Fler giltiga svar"));
      unl.appendChild(el("p", "note", (unv.ex.length ? "Till exempel " + unv.ex.join(", ") + ". " : "") + "Det fanns " + unv.cnt + " spelare som passade i datan."));
      al.appendChild(unl);
    } else if (isLP() && S.reveals[S.qi].k === "spelare") {
      var lsv = S.reveals[S.qi], lsc = $("ol-revealClubs"); clear(lsc); lsc.appendChild(el("div", "t3-club", lsv.n));
      S.players.forEach(function (p) { var a = (S.hist[p.pid] || [])[S.qi]; if (a) al.appendChild(lpsCard(p.name + (p.pid === me.pid ? duTag() : ""), a)); });
      var lsl = el("li", "pick"); lsl.appendChild(el("div", "eyebrow", "Klubbarna för " + lsv.n));
      lsl.appendChild(el("p", "note", lsv.list.map(function (x) { return x[0] + " (" + x[1] + " p)"; }).join(", ") + "."));
      al.appendChild(lsl);
    } else if (isLP()) {
      var lpv = S.reveals[S.qi], lpc = $("ol-revealClubs"); clear(lpc); lpc.appendChild(el("div", "t3-club", lpv.n));
      S.players.forEach(function (p) { var a = (S.hist[p.pid] || [])[S.qi]; if (a) al.appendChild(lpCard(p.name + (p.pid === me.pid ? duTag() : ""), a)); });
      var lpl = el("li", "pick"); lpl.appendChild(el("div", "eyebrow", "Skalan för " + lpv.n));
      lpl.appendChild(el("p", "note", "Mest känd: " + lpv.lo[0] + " (" + lpv.lo[1] + " p). Mest okänd: " + lpv.hi[0] + " (" + lpv.hi[1] + " p). Poängen jämför spelarna som har spelat för laget i datan (" + lpv.cnt + " st)."));
      al.appendChild(lpl);
    } else {
      clubCards($("ol-revealClubs"), rq);
      S.players.forEach(function (p) { var a = (S.hist[p.pid] || [])[S.qi]; if (a) al.appendChild(answerCard(p, a, rq)); });
    }
    if (isHL() || isFQ() || S.game === MAR) {
      var rl2 = $("ol-readyList"); clear(rl2);
      S.players.forEach(function (p) {
        var li = el("li", "pick"), hd = el("div", "pick-head");
        hd.appendChild(el("span", "pick-name", p.name + (p.pid === me.pid ? duTag() : "")));
        hd.appendChild(el("span", "tag" + (S.ready[p.pid] ? " ok" : ""), S.ready[p.pid] ? "Redo \u2713" : "Väntar"));
        li.appendChild(hd); rl2.appendChild(li);
      });
    }
    boardRows($("ol-standings"), ranking(), false);
    var last = S.qi + 1 >= qn();
    $("ol-next").disabled = myReady();
    $("ol-next").textContent = myReady() ? "Redo \u2713" : ((isHL() || isFQ() || S.game === MAR) ? (last ? "REDO FÖR RESULTAT" : "REDO FÖR NÄSTA FRÅGA") : (last ? "Redo för resultat" : "Redo för nästa fråga"));
    $("ol-revealWait").textContent = waitText(last ? "Resultatet visas när alla är redo." : "Nästa fråga kommer när alla är redo.");
  }

  if (ph === "final") {
    var mar = S.game === MAR, lastStage = mar && S.stage === STAGES.length - 1;
    var rows = mar ? marRanking() : ranking(), top = rows[0].t, winners = rows.filter(function (r) { return r.t === top; });
    if (mar && !lastStage) {
      $("ol-winner").textContent = "Spel " + (S.stage + 1) + " av " + STAGES.length + " klart";
      var mine1 = S.totals[me.pid] || 0;
      $("ol-winnerNote").textContent = stageTitle(cg()) + (solo ? " \u2013 du fick " + poang(mine1) + ". " : " \u00b7 ") + "Ställning efter " + (S.stage + 1) + " av " + STAGES.length + " spel. Härnäst: " + stageTitle(STAGES[S.stage + 1]) + ". " + stageDesc(STAGES[S.stage + 1], qn());
    }
    else if (solo && mar) { $("ol-winner").textContent = top + " poäng"; $("ol-winnerNote").textContent = "Du fick " + top + " poäng totalt i Maraton."; }
    else if (solo) { $("ol-winner").textContent = top + " poäng"; $("ol-winnerNote").textContent = "Du fick " + top + " av " + ((isHL() || isFQ()) ? qn() : (isLP() ? qn() * 100 : (isBJ() ? qn() * 30 : qn() * 10))) + " möjliga poäng."; }
    else if (winners.length === 1) { $("ol-winner").textContent = winners[0].p.name + " vinner"; $("ol-winnerNote").textContent = top + " poäng."; }
    else { $("ol-winner").textContent = "Delad seger"; $("ol-winnerNote").textContent = winners.map(function (w) { return w.p.name; }).join(", ") + " har " + top + " poäng vardera."; }
    if (!selPid || !S.players.some(function (p) { return p.pid === selPid; })) set_selPid(winners[0].p.pid);
    boardRows($("ol-leaderboard"), rows, true);
    var pk = $("ol-picks"); clear(pk);
    if (isSC() && S.sc) renderSCFinal(pk);
    var sp = S.players.filter(function (p) { return p.pid === selPid; })[0];
    (S.hist[selPid] || []).forEach(function (a, i) {
      if (isFQ()) {
        var rvf = S.reveals[i], lif = el("li", "pick"), hdf = el("div", "pick-head");
        hdf.appendChild(el("span", "pick-name", "Fråga " + (i + 1)));
        hdf.appendChild(el("span", "pick-pts", a.s < 0 ? "Inget svar" : (a.ok ? "Rätt \u2713" : "Fel")));
        lif.appendChild(hdf);
        lif.appendChild(el("p", "note", rvf.q + " Rätt svar: " + rvf.o[rvf.a] + (a.s >= 0 && !a.ok ? ". Du valde " + rvf.o[a.s] : "") + "."));
        pk.appendChild(lif);
      } else if (isHL()) {
        var rvh = S.reveals[i], li2 = el("li", "pick"), hd2 = el("div", "pick-head");
        hd2.appendChild(el("span", "pick-name", rvh.a.name + " mot " + rvh.b.name));
        hd2.appendChild(el("span", "pick-pts", a.s < 0 ? "Inget svar" : (a.ok ? "Rätt \u2713" : "Fel")));
        li2.appendChild(hd2);
        var ch2 = el("div", "chips"); ch2.appendChild(el("span", "chip", rvh.q.replace(/^Vem /, "").replace(/\?$/, "") + ": " + fmtVal(rvh.a.v) + " mot " + fmtVal(rvh.b.v) + " " + rvh.unit));
        li2.appendChild(ch2); pk.appendChild(li2);
      } else if (isBJ()) pk.appendChild(bjCard(S.reveals[i].w + " (" + S.reveals[i].name + ")", a));
      else if (isLP() && S.reveals[i].k === "spelare") pk.appendChild(lpsCard(S.reveals[i].n, a));
      else if (isLP()) pk.appendChild(lpCard(S.reveals[i].n, a));
      else if (isUN()) pk.appendChild(unCard("Fråga " + (i + 1), a, S.reveals[i].t));
      else if (isPSY()) pk.appendChild(psyCard("Fråga " + (i + 1), a, S.reveals[i].q));
      else pk.appendChild(isVaj() ? vajCard(sp, a, S.reveals[i]) : answerCard(sp, a, S.questions[i]));
    });
    var ms = $("ol-marSum"); ms.hidden = !mar; $("ol-marSumHead").hidden = !mar; clear(ms);
    if (mar) {
      rows.forEach(function (r) {
        var li3 = el("li", "pick"), h3 = el("div", "pick-head");
        h3.appendChild(el("span", "pick-name", r.p.name + (r.p.pid === me.pid ? duTag() : "")));
        h3.appendChild(el("span", "pick-pts", poang(r.t)));
        li3.appendChild(h3);
        var c3 = el("div", "chips");
        S.stageRes.forEach(function (sr) { c3.appendChild(el("span", "chip", stageTitle(sr.g) + " " + (sr.t[r.p.pid] || 0))); });
        li3.appendChild(c3); ms.appendChild(li3);
      });
    }
    $("ol-again").disabled = myReady();
    $("ol-again").textContent = myReady() ? "Redo \u2713" : (isSC() ? "Spela igen" : mar ? (lastStage ? "Redo för ny Maraton" : "REDO FÖR NÄSTA SPEL") : "Redo för ny omgång");
    $("ol-finalWait").textContent = waitText(mar ? (lastStage ? "Ny Maraton startar när alla är redo." : "Nästa spel startar när alla är redo.") : "Ny omgång startar när alla är redo.");
    if (isSC()) $("ol-finalWait").textContent = waitText("Ny match startar när alla är redo.");
    renderSwitch($("ol-final"), $("ol-finalWait")); renderMode($("ol-final"), $("ol-finalWait")); renderTimerOpt($("ol-final"), $("ol-finalWait")); renderLevel($("ol-final"), $("ol-finalWait")); renderQn($("ol-final"), $("ol-finalWait")); renderRec($("ol-final"), $("ol-finalWait")); renderH2H();
    var rb = $("ol-recBanner"), rbt = window.FSRec ? FSRec.banner(S.rec) : ""; rb.textContent = rbt; rb.hidden = !rbt; if (window.FSRec) FSRec.celebrate(S.rec, rb);
  }
}

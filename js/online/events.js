// Onlinemotorn.
import { onFb } from './answer.js';
import { configure } from './boot.js';
import { $, FEM, GAMES, LP, MAXP, UN, me } from './constants.js';
import { hostVote } from './games/fyll-i-luckan.js';
import { hostPick } from './games/hogre-lagre.js';
import { loadLP } from './games/lagprocenten.js';
import { loadLPS } from './games/lagprocenten-spelare.js';
import { loadUN } from './games/unika-svaret.js';
import { hostAnswer, hostGuess } from './games/vem-ar-jag.js';
import { cg, femDef, lpm } from './helpers.js';
import { broadcast, hostReady, hostSync } from './host.js';
import { fail } from './session.js';
import {
  S,
  gameKey,
  helloSent,
  hostGoneTimer,
  isHost,
  joinTimer,
  joined,
  lpPool,
  lpsPool,
  mine,
  myRound,
  net,
  roundG,
  set_S,
  set_gameKey,
  set_helloSent,
  set_hostGoneTimer,
  set_joinTimer,
  set_joined,
  set_mine,
  set_myRound,
  set_offset,
  set_presence,
  set_roundG,
  set_usedPrior,
  unPool,
  usedPrior,
} from './state.js';
import { render, showRoom, startTick } from './views.js';

/* ---------- Nätverkshändelser ---------- */
export function onPresence(list) {
  set_presence(list);
  if (isHost) { hostSync(); return; }
  if (!net) return;
  var hostHere = list.some(function (m) { return m.isHost; });
  if (!joined) {
    if (list.length > MAXP) { fail("Matchen är full."); return; }
    if (hostHere && !helloSent) { set_helloSent(true); net.send({ t: "hello", pid: me.pid }); }
    return;
  }
  if (!hostHere) {
    if (!hostGoneTimer) set_hostGoneTimer(setTimeout(function () { set_hostGoneTimer(null); if (net && !isHost) { fail("Värden lämnade matchen."); } }, 6000));
  } else if (hostGoneTimer) { clearTimeout(hostGoneTimer); set_hostGoneTimer(null); }
}

export function onMessage(p) {
  if (!p || typeof p !== "object") return;
  if (p.t === "state" && !isHost) { set_S(p.s); set_offset(p.now - Date.now()); onState(); }
  else if (p.t === "ans" && isHost) hostAnswer(p.pid, p.q, p.a);
  else if (p.t === "ready" && isHost) hostReady(p.pid, p.k);
  else if (p.t === "pick" && isHost) hostPick(p.pid, p.q, p.s);
  else if (p.t === "vote" && isHost) hostVote(p.pid, p.q, p.i);
  else if (p.t === "guess" && isHost) hostGuess(p.pid, p.q, p.c, p.text);
  else if (p.t === "fb" && !isHost && p.pid === me.pid) onFb(p);
  else if (p.t === "hello" && isHost) broadcast();
}

export function onState() {
  if (!S) return;
  if (!joined) {
    if (S.game !== gameKey) {
      // Den som går med väljer inget spel: värdens spel gäller. (Från "Gå med i match"; gamla länkar med ett spel i adressen kräver samma spel som förut.)
      if ($("view-online").classList.contains("join-only") && GAMES[S.game]) { set_gameKey(S.game); configure(); }
      else { fail("Koden gäller ett annat spel."); return; }
    }
    if (S.phase !== "lobby" && !S.players.some(function (p) { return p.pid === me.pid; })) { fail("Matchen har redan startat."); return; }
    if (joinTimer) { clearTimeout(joinTimer); set_joinTimer(null); }
    set_joined(true); set_myRound(S.round); set_roundG(cg()); showRoom(); startTick();
  }
  if (S.game !== gameKey && GAMES[S.game]) { set_gameKey(S.game); configure(); }   // värden bytte spel
  if (S.round !== myRound) {
    if (roundG === FEM) set_usedPrior(usedPrior.concat(mine));
    set_mine([]); set_myRound(S.round);
  }
  set_roundG(cg());
  if (S.game === FEM && femDef().load) femDef().load().then(function () { render(); }, function () { /* värden räknar poängen */ });
  if (S.game === UN && !unPool) loadUN().then(function () { render(); }, function () { /* visas när första frågan kommer */ });
  if (S.game === LP && lpm() === "spelare" && !lpsPool) loadLPS().then(function () { render(); }, function () { /* visas när första frågan kommer */ });
  if (S.game === LP && lpm() !== "spelare" && !lpPool) loadLP().then(function () { render(); }, function () { /* visas när första frågan kommer */ });
  render();
}

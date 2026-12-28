// Onlinemotorn.
import { leave } from './boot.js';
import { $, BJ, FQ, HL, KK, LP, MAR, MAXP, Q, SC, T10, VAJ, me } from './constants.js';
import { hostTick } from './games/vem-ar-jag.js';
import { cg, menuMsg, readName, rnd } from './helpers.js';
import { hostSync } from './host.js';
import {
  S,
  gameKey,
  isHost,
  joined,
  local,
  net,
  presence,
  set_S,
  set_cur,
  set_hbTimer,
  set_helloSent,
  set_hostTimer,
  set_isHost,
  set_joinTimer,
  set_joined,
  set_local,
  set_mine,
  set_myRound,
  set_net,
  set_offset,
  set_origPid,
  set_presence,
  set_roundG,
  set_solo,
  set_usedPrior,
} from './state.js';
import { handlers, openChannel } from './transport.js';
import { showRoom, startTick } from './views.js';

/* ---------- Skapa och gå med ---------- */
export function createMatch() {
  var name = readName();
  if (!name) { menuMsg("Skriv ditt namn först.", "err"); return; }
  saveName(name); menuMsg("Skapar match…", "busy"); lockMenu(true);
  var tries = 0;
  (function attempt() {
    var code = rnd(5);
    var meta = { pid: me.pid, name: name, isHost: true, joinedAt: Date.now(), key: h2hKey() };
    set_presence([]);
    openChannel(code, meta, handlers()).then(function (conn) {
      set_net(conn);
      setTimeout(function () {
        var other = presence.filter(function (m) { return m.isHost && m.pid !== me.pid; });
        if (other.length && tries < 3) { tries++; conn.leave(); set_net(null); attempt(); }
        else if (other.length) { fail("Kunde inte skapa en unik matchkod. Försök igen."); }
        else initHost(code);
      }, 700);
    }).catch(function () { fail("Kunde inte ansluta till onlinetjänsten. Kontrollera internet och inställningarna."); });
  })();
}

export function joinMatch() {
  var name = readName();
  var code = ($("ol-code").value || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (!name) { menuMsg("Skriv ditt namn först.", "err"); return; }
  if (code.length !== 5) { menuMsg("Koden har 5 tecken.", "err"); return; }
  saveName(name); menuMsg("Ansluter…", "busy"); lockMenu(true);
  set_presence([]); set_helloSent(false); set_joined(false); set_isHost(false); set_S(null);
  var meta = { pid: me.pid, name: name, isHost: false, joinedAt: Date.now(), key: h2hKey() };
  openChannel(code, meta, handlers()).then(function (conn) {
    set_net(conn);
    set_joinTimer(setTimeout(function () { if (!joined) fail("Hittade ingen match med koden " + code + "."); }, 5000));
  }).catch(function () { fail("Kunde inte ansluta till onlinetjänsten. Kontrollera internet och inställningarna."); });
}

export function saveName(n) { try { localStorage.setItem("fs-name", n); } catch (e) { /* ignore */ } }

export function lockMenu(on) { $("ol-create").disabled = on; $("ol-join").disabled = on; }

export function fail(msg) { leave(); menuMsg(msg, "err"); }

export function poss(n) { return /[sxz]$/i.test(n) ? n : n + "s"; }

export function duTag() { return local ? "" : " (du)"; }

export function lsync() { if (local && S && S.sc && S.sc.turn && S.players.some(function (p) { return p.pid === S.sc.turn; })) me.pid = S.sc.turn; }

 // Solo i Spelarkedjan och Topp 10: en spelare, men samma spelmotor som online (lokalt läge utan nätverk)
export function startLocal() {
  if (gameKey !== SC && gameKey !== T10) return;
  if (!readName()) $("ol-name").value = "Du";
  var name = readName().slice(0, 20);
  saveName(name);
  set_local(true); set_origPid(me.pid); set_helloSent(false);
  set_presence([{ pid: me.pid, name: name, isHost: true, joinedAt: 0 }]);
  set_net({ send: function () { /* ingen nätverkstrafik när man spelar själv */ }, leave: function () { /* inget att stänga */ } });
  initHost("LOKAL");
}

export function startSolo() {
  if (gameKey !== VAJ && gameKey !== HL && gameKey !== MAR && gameKey !== FQ && gameKey !== KK && gameKey !== LP && gameKey !== BJ) return;
  if (!readName()) $("ol-name").value = "Du";
  saveName(readName());
  set_solo(true); set_presence([]); set_helloSent(false);
  set_net({ send: function () { /* ingen nätverkstrafik när man spelar själv */ }, leave: function () { /* inget att stänga */ } });
  initHost("SOLO");
}

export function initHost(code) {
  set_isHost(true); set_joined(true); set_offset(0); set_cur({});
  set_S({ game: gameKey, qn: Q, stage: 0, cum: {}, stageRes: [], code: code, round: 1, phase: "lobby", players: [], qi: 0, questions: [], deadline: 0, answered: {}, hist: {}, totals: {}, ready: {}, introUntil: 0, ci: 0, clues: [], clueEnd: 0, guessed: {}, solved: {}, mask: "", reveals: [], note: "", level: gameKey === FQ ? "blandad" : "latt", mode: "klubbar" });
  set_myRound(1); set_mine([]); set_usedPrior([]); set_roundG(cg());
  set_hbTimer(setInterval(function () { if (isHost && net) net.send({ t: "state", s: S, now: Date.now() }); }, 3000));
  set_hostTimer(setInterval(hostTick, 250));
  showRoom(); hostSync();
  startTick();
}

function h2hKey() { try { return window.FSH2H ? FSH2H.key() : ""; } catch (e) { return ""; } }

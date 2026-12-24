// Onlinemotorn.
import { submit } from './answer.js';
import { $, AVAILABLE, BJ, FQ, GAMES, HL, KK, LP, MAR, SC, T10, VAJ, me } from './constants.js';
import { menuMsg } from './helpers.js';
import { addLocalInput, createMatch, joinMatch, localInputs, startLocal, startSolo } from './session.js';
import {
  S,
  gameKey,
  hbTimer,
  hostGoneTimer,
  hostTimer,
  joinTimer,
  local,
  net,
  origPid,
  set_S,
  set_answeredQ,
  set_cur,
  set_fqQs,
  set_gameKey,
  set_hSent,
  set_hbTimer,
  set_helloSent,
  set_hlQs,
  set_hostGoneTimer,
  set_hostTimer,
  set_isHost,
  set_joinTimer,
  set_joined,
  set_lastQ,
  set_local,
  set_localReady,
  set_mine,
  set_net,
  set_origPid,
  set_pendingAns,
  set_presence,
  set_roundG,
  set_solo,
  set_starting,
  set_tickTimer,
  set_usedPrior,
  set_vFb,
  set_vSent,
  set_vajQs,
  set_vg,
  tickTimer,
} from './state.js';
import { render, sendReady, showMenu, toggleSwitch } from './views.js';

/* ---------- Lämna, kopiera, uppstart ---------- */
export function leave() {
  [hbTimer, hostTimer, tickTimer].forEach(function (t) { if (t) clearInterval(t); });
  [hostGoneTimer, joinTimer].forEach(function (t) { if (t) clearTimeout(t); });
  set_hbTimer(set_hostTimer(set_tickTimer(set_hostGoneTimer(set_joinTimer(null)))));
  if (net) { try { net.leave(); } catch (e) { /* ignore */ } }
  if (local && origPid) me.pid = origPid; set_local(false); set_origPid(null); set_net(null); set_solo(false); set_S(null); set_roundG(null); set_isHost(false); set_joined(false); set_presence([]); set_cur({}); set_mine([]); set_usedPrior([]); set_lastQ(-1); set_answeredQ(-1); set_pendingAns(null); set_helloSent(false); set_starting(false); set_localReady(""); set_vSent(null); set_vFb(null); set_vg({}); set_vajQs([]); set_hSent(null); set_hlQs([]); set_fqQs([]);
  showMenu();
  if ($("view-online").classList.contains("join-only")) joinView();
}

export const JOINKEY = "femmanalaget";

export function joinView() {   // "Gå med i match": inget spel är valt, värdens spel tas över när matchen hittas
  set_gameKey(JOINKEY); configure();
  $("ol-title").textContent = "Gå med i match";
  $("ol-lede").textContent = "Skriv in koden du fått av värden. Värden väljer spel, så du behöver bara gå med.";
  $("ol-title").style.textTransform = "";
}

export function copy(text, label) {
  var done = function () { menuMsg("", ""); var b = $("ol-copyCode"); void b; };
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, function () { window.prompt && void 0; });
  var w = $("ol-wait"); var old = w.textContent; w.textContent = label + ": " + text; setTimeout(function () { if (S && S.phase === "lobby") render(); else w.textContent = old; }, 2500);
}

export function configure() {
  var g = GAMES[gameKey];
  $("ol-title").textContent = g.title; $("ol-lede").textContent = g.lede.replace(/\s*(Du kan )?[Ss]pela själv eller skapa en onlinematch med upp till 8 spelare\./, "").trim();
  $("ol-title").style.textTransform = gameKey === VAJ ? "uppercase" : "";
  $("ol-offline").parentNode.hidden = !g.offline; if (g.offline) $("ol-offline").setAttribute("href", g.offline);
  var off = !AVAILABLE;
  $("ol-notice").hidden = !off;
  $("ol-notice").textContent = "Onlineläget är inte aktiverat här. Det kräver att sidan är publicerad med en Supabase-konfiguration (se README)." + " Du kan spela offline i stället.";
  if (gameKey === SC || gameKey === T10) localInputs();
  $("ol-soloRow").hidden = ! (gameKey === VAJ || gameKey === HL || gameKey === MAR || gameKey === FQ || gameKey === KK || gameKey === LP || gameKey === BJ);
  $("ol-create").disabled = off; $("ol-join").disabled = off;
  try { if (!$("ol-name").value) $("ol-name").value = localStorage.getItem("fs-name") || ""; } catch (e) { /* ignore */ }
  try { var j = new URLSearchParams(location.search).get("join"); if (j && !$("ol-code").value) $("ol-code").value = j.toUpperCase().slice(0, 5); } catch (e) { /* ignore */ }
}

$("ol-solo").addEventListener("click", startSolo);

$("ol-local").addEventListener("click", startLocal);

$("ol-localAdd").addEventListener("click", function () { addLocalInput(""); });

$("ol-create").addEventListener("click", createMatch);

$("ol-join").addEventListener("click", joinMatch);

$("ol-code").addEventListener("keydown", function (e) { if (e.key === "Enter") joinMatch(); });

$("ol-ready").addEventListener("click", sendReady);

$("ol-next").addEventListener("click", sendReady);

$("ol-again").addEventListener("click", sendReady);

$("ol-leave").addEventListener("click", leave);

$("ol-form").addEventListener("submit", function (e) { e.preventDefault(); submit($("ol-player").value.trim()); });

$("ol-switchToggle").addEventListener("click", function () { toggleSwitch(); });
$("ol-copyCode").addEventListener("click", function () { if (S) copy(S.code, "Kod"); });

$("ol-copyLink").addEventListener("click", function () {
  if (!S) return;
  var url = location.origin + location.pathname + "?join=" + S.code + "#online-ga-med";
  copy(url, "Länk");
});

window.addEventListener("fs-route", function (e) {
  var n = (e.detail && e.detail.name) || "";
  if (n === "online-ga-med") {
    if (net) leave();
    joinView();
  } else if (n.indexOf("online-") === 0 && GAMES[n.slice(7)] && (window.FS_HIDDEN || []).indexOf(n.slice(7)) < 0) {
    var g = n.slice(7);
    if (net && gameKey !== g) leave();
    set_gameKey(g); configure();
  } else if (net) leave();
});

Array.prototype.forEach.call(document.querySelectorAll(".online-row"), function (r) { r.hidden = !AVAILABLE; });

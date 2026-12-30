// Karriärvägen (Solo: en spelare). En spelares klubbar visas en i taget, äldsta först. Gissa vem det är så tidigt du kan.
// Logiken (urval, poäng, bedömning) ligger i karriarvagen-core.js så att ett onlineläge kan återanvända den.
import { ROUNDS, MAX_POINTS, points, load, pick, judge } from './karriarvagen-core.js';

var FS = window.FS;
var $ = function (id) { return document.getElementById(id); };
// phase: setup | play (gissa) | reveal (svaret visas efter en omgång) | results
var state = { phase: "setup", players: [], rounds: [], cur: 0 };

function el(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; }
function clear(n) { n.textContent = ""; }
function total() { return state.rounds.reduce(function (s, r) { return s + (r.pts || 0); }, 0); }
function setMsg(text, cls) { var m = $("ka-msg"); m.textContent = text; m.className = "msg" + (cls ? " " + cls : ""); }
function storedName() { try { return localStorage.getItem("fs-name") || ""; } catch (e) { return ""; } }   // samma namn som i övriga spel
function rememberName(n) { if (n && n !== "Du") { try { localStorage.setItem("fs-name", n); } catch (e) { /* ignore */ } } }
function plural(n, one, many) { return n + " " + (n === 1 ? one : many); }

/* ---------- Start ---------- */
function buildName() {
  var inp = $("ka-name");
  if (!inp.value) inp.value = state.players[0] ? state.players[0].name : storedName();
}
function startGame(name) {
  name = (name || "").trim() || "Du";
  rememberName(name);
  var rounds = pick(ROUNDS).map(function (q) { return { id: q.id, name: q.name, clubs: q.clubs, shown: 1, wrong: [], pts: null, done: false, gaveUp: false }; });
  state.players = [{ name: name }];   // ny matris per spel: rekordet skickas en gång per spelomgång (se FSRec.offline)
  state.rounds = rounds; state.cur = 0; state.phase = "play";
  $("ka-guess").value = ""; setMsg("", "");
  // Spelvyn byts in direkt under avsparkens heltäckande lager, så att startvyn aldrig blinkar fram när lagret tonar ut.
  show(); renderAll();
  var begin = function () { $("ka-guess").focus({ preventScroll: true }); };
  if (window.FSKick) FSKick.play(begin); else begin();
}
$("ka-start").addEventListener("click", function () {
  var name = $("ka-name").value;
  Promise.all([FS.ready, load()]).then(function () { if (FS.DB) startGame(name); }).catch(function () { $("ka-notice").hidden = false; });
});
$("ka-again").addEventListener("click", function () { startGame(state.players[0].name); });
$("ka-fresh").addEventListener("click", function () { state.phase = "setup"; show(); buildName(); });

/* ---------- Under en omgång ---------- */
function round() { return state.rounds[state.cur]; }
$("ka-more").addEventListener("click", function () {
  var r = round();
  if (state.phase !== "play" || !r) return;
  if (r.shown < r.clubs.length) { r.shown += 1; setMsg("", ""); renderAll(true); $("ka-guess").focus({ preventScroll: true }); }
  else giveUp();   // sista klubben är redan framme: knappen visar svaret (0 poäng)
});
$("ka-giveup").addEventListener("click", function () { if (state.phase === "play") giveUp(); });
function giveUp() { var r = round(); r.pts = 0; r.done = true; r.gaveUp = true; state.phase = "reveal"; show(); renderAll(); }

$("ka-form").addEventListener("submit", function (e) {
  e.preventDefault();
  var r = round(), text = $("ka-guess").value.trim();
  if (state.phase !== "play" || !r || !FS.DB || !text) return;
  var j = judge(text, r.id);
  if (j.ok) {
    if (window.FSSfx) FSSfx.ding();
    r.pts = points(r.shown); r.done = true; state.phase = "reveal"; $("ka-guess").value = ""; show(); renderAll(); return;
  }
  if (!j.found) { setMsg(FS.nfMsg(text, j.vague), "err"); if (window.FSSfx) FSSfx.buzz(); return; }
  if (r.wrong.indexOf(j.name) < 0) r.wrong.push(j.name);   // en fel gissning kostar inget och ger ingen ny klubb
  if (window.FSSfx) FSSfx.buzz(); 
  setMsg("Det är inte " + j.name + ". Gissa igen, eller visa nästa klubb.", "err");
  $("ka-guess").value = ""; renderAll(); $("ka-guess").focus({ preventScroll: true });
});
$("ka-next").addEventListener("click", function () {
  if (state.cur >= ROUNDS - 1 || state.cur >= state.rounds.length - 1) state.phase = "results";
  else { state.cur += 1; state.phase = "play"; }
  $("ka-guess").value = ""; setMsg("", ""); show(); renderAll();
  if (state.phase === "play") $("ka-guess").focus({ preventScroll: true });
});

/* ---------- Vyer ---------- */
function show() {
  var ph = state.phase;
  $("ka-setup").hidden = ph !== "setup";
  $("ka-game").hidden = ph === "setup";
  $("ka-playBox").hidden = ph !== "play";
  $("ka-revealBox").hidden = ph !== "reveal";
  $("ka-resultsBox").hidden = ph !== "results";
}
function drawPath(box, r, upTo, markNew) {
  clear(box);
  r.clubs.forEach(function (c, i) {
    if (i >= upTo) return;
    var li = el("li", "ka-club" + (markNew && i === upTo - 1 ? " new" : "") + (i >= r.shown ? " unseen" : ""));
    li.appendChild(el("span", "ka-n", String(i + 1)));
    li.appendChild(el("span", null, c));
    box.appendChild(li);
  });
}
function renderAll(markNew) {
  var ph = state.phase, r = round();
  if (ph === "play" && r) {
    $("ka-roundLabel").textContent = "Omgång " + (state.cur + 1) + " av " + ROUNDS;
    $("ka-worth").textContent = "Rätt gissning nu: " + plural(points(r.shown), "poäng", "poäng");
    drawPath($("ka-path"), r, r.shown, markNew);
    var last = r.shown >= r.clubs.length;
    $("ka-more").textContent = last ? "Visa svaret (0 poäng)" : "Visa nästa klubb";
    $("ka-more").classList.toggle("ghost", last);
    $("ka-giveup").hidden = last;   // på sista klubben gör "Visa svaret" samma sak
    var w = $("ka-wrong"); clear(w); w.hidden = !r.wrong.length;
    r.wrong.forEach(function (n) { w.appendChild(el("span", "chip miss", n)); });
  }
  if (ph === "reveal" && r) {
    $("ka-revLabel").textContent = "Omgång " + (state.cur + 1) + " av " + ROUNDS;
    $("ka-revTitle").textContent = r.gaveUp ? "Svaret var " + r.name : "Rätt! " + r.name;
    $("ka-revTitle").className = "big " + (r.gaveUp ? "ka-lost" : "ka-won");
    $("ka-revPts").textContent = r.gaveUp ? "0 poäng" : plural(r.pts, "poäng", "poäng") + " med " + plural(r.shown, "klubb", "klubbar") + " visade";
    var full = $("ka-revPath"); clear(full);
    r.clubs.forEach(function (c, i) {
      var li = el("li", "ka-club" + (i >= r.shown ? " unseen" : ""));
      li.appendChild(el("span", "ka-n", String(i + 1))); li.appendChild(el("span", null, c)); full.appendChild(li);
    });
    $("ka-revNote").hidden = r.shown >= r.clubs.length;
    $("ka-next").textContent = state.cur >= state.rounds.length - 1 ? "Se resultatet" : "Nästa omgång";
  }
  if (ph === "results") {
    var t = total();
    $("ka-winner").textContent = t + " poäng";
    $("ka-winnerNote").textContent = "Max är " + (ROUNDS * MAX_POINTS) + " poäng.";
    var ul = $("ka-rounds"); clear(ul);
    state.rounds.forEach(function (x) {
      var li = el("li", "pick"), head = el("div", "pick-head");
      head.appendChild(el("span", "pick-name", x.name));
      head.appendChild(el("span", "pick-pts", String(x.pts || 0)));
      li.appendChild(head);
      li.appendChild(el("div", "hint", x.gaveUp ? "Gav upp efter " + plural(x.shown, "klubb", "klubbar") : "Rätt med " + plural(x.shown, "klubb", "klubbar") + " visade"));
      ul.appendChild(li);
    });
    if (window.FSRec) FSRec.offline(state, "karriarvagen", ROUNDS, [state.players[0].name], t, "ka-recLine");
  }
  $("ka-total").textContent = String(total());
  $("ka-totalBar").hidden = ph === "setup";
}

window.addEventListener("fs-route", function (e) { if (e.detail && e.detail.name === "karriarvagen") buildName(); });
window.addEventListener("hashchange", function () {
  // Lämnar man spelet börjar det om från startvyn.
  if (location.hash !== "#karriarvagen") { state.phase = "setup"; show(); }
});
// bara för automatiska tester (samma villkor som övriga testkrokar)
var CFG = window.FS_CONFIG || {};
if (CFG.mock || CFG.testHook) window.__ka = function () { return state; };
buildName(); show();
FS.ready.catch(function () { $("ka-notice").hidden = false; });

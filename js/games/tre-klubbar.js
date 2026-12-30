// Tre klubbar (Solo: en spelare).
var FS = window.FS;
var $ = function (id) { return document.getElementById(id); };
var Q = 5, QUESTION_MS = 30000, FALLBACK = ["Ajax", "Manchester United", "Paris Saint-Germain"];
var state = { phase: "setup", players: [], cur: 0, sel: 0 };
var saved = [], timerId = null, deadline = 0;

function el(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; }
function clear(n) { n.textContent = ""; }
function tot(p) { return p.picks.reduce(function (s, x) { return s + x.pts; }, 0); }
function poang(n) { return n + (n === 1 ? " poäng" : " poäng"); }
function setMsg(text, cls) { var m = $("t3-msg"); m.textContent = text; m.className = "msg" + (cls ? " " + cls : ""); }
function readRecent() {
  try { var r = JSON.parse(localStorage.getItem("tre-klubbar-recent") || "[]"); return Array.isArray(r) ? r : []; } catch (e) { return []; }
}
function writeRecent(list) { try { localStorage.setItem("tre-klubbar-recent", JSON.stringify(list.slice(0, 120))); } catch (e) { /* ignore */ } }

/* ---------- Inställningar ---------- */
function storedName() { try { return localStorage.getItem("fs-name") || ""; } catch (e) { return ""; } }   // samma namn som i onlinespelen
function rememberName(n) { if (n && n !== "Du") { try { localStorage.setItem("fs-name", n); } catch (e) { /* ignore */ } } }
// Solo: alltid en spelare (valet av antal spelare är dolt i sidan).
function buildCount() {
  var s = $("t3-count"), o = document.createElement("option"); o.value = 1; o.textContent = 1; s.appendChild(o);
  s.value = "1";
}
function buildNames() {
  var n = parseInt($("t3-count").value, 10) || 1, box = $("t3-names"), old = [];
  Array.prototype.forEach.call(box.querySelectorAll("input"), function (inp) { old.push(inp.value); });
  clear(box);
  $("t3-modeBox").hidden = n < 2;
  for (var i = 0; i < n; i++) {
    var wrap = el("div", "name-field");
    var lab = el("label", null, n === 1 ? "Ditt namn" : "Namn, spelare " + (i + 1));
    lab.setAttribute("for", "t3-name" + i);
    var inp = document.createElement("input");
    inp.type = "text"; inp.id = "t3-name" + i; inp.maxLength = 24; inp.autocomplete = "off";
    inp.placeholder = "Ditt namn";
    inp.value = old[i] ? old[i] : (saved[i] || storedName());
    wrap.appendChild(lab); wrap.appendChild(inp); box.appendChild(wrap);
  }
}
function readNames() {
  var out = [], n = parseInt($("t3-count").value, 10) || 1;
  for (var i = 0; i < n; i++) out.push(($("t3-name" + i).value || "").trim() || "Du");
  return out;
}

/* ---------- Klubbar: tre per fråga, minst en spelare har spelat i alla tre ---------- */
function clubSet(name) {
  var DB = FS.DB; DB.t3sets = DB.t3sets || {};
  if (!DB.t3sets[name]) DB.t3sets[name] = new Set(DB.byClub[DB.quizIdx[name]] || []);
  return DB.t3sets[name];
}
// Kända spelare har fältet fame (fjärde posten i players.json). KÄND = högsta marknadsvärde och storklubbar motsvarande minst 25.
var KAND = 25;
function tripleStats(t) {
  var sets = [clubSet(t[0]), clubSet(t[1]), clubSet(t[2])], P = FS.DB.players, cnt = {}, st = { c: 0, fc: 0, f2: 0 };
  sets.forEach(function (s) { s.forEach(function (pi) { cnt[pi] = (cnt[pi] || 0) + 1; }); });
  Object.keys(cnt).forEach(function (k) {
    var n = cnt[k], fm = P[k][3] || 0;
    if (n === 3) { st.c++; if (fm >= KAND) st.fc++; }
    if (n >= 2 && fm >= KAND) st.f2++;
  });
  return st;
}
function commonCount(t) { return tripleStats(t).c; }
// Tre klubbar: helst en känd spelare som spelat i alla tre och många kända spelare som spelat i minst två av dem.
// Slappnar av stegvis om inget hittas, så att en fråga alltid går att bilda.
function makeTriple(use, recent, taken) {
  var passes = [[900, function (s) { return s.fc >= 1 && s.f2 >= 8; }], [600, function (s) { return s.fc >= 1; }], [600, function (s) { return s.c >= 1; }]];
  for (var p = 0; p < passes.length; p++) {
    for (var i = 0; i < passes[p][0]; i++) {
      var t = FS.pickN(use, recent, 3, FS.TIER_TRE), key = t.slice().sort().join("|");
      if (taken[key]) continue;
      if (passes[p][1](tripleStats(t))) { taken[key] = 1; return t; }
    }
  }
  return FALLBACK.slice();
}
// Delas med onlineläget: fem trior med minst en gemensam spelare, utan upprepningar.
FS.lookupTriple = lookup;
FS.makeTriples = function (n) {
  var recent = readRecent(), use = {}, taken = {}, out = [], dealt = [];
  for (var q = 0; q < (n || Q); q++) {
    var t = makeTriple(use, recent, taken);
    t.forEach(function (c) { use[c] = (use[c] || 0) + 1; if (dealt.indexOf(c) < 0) dealt.push(c); });
    out.push(t);
  }
  writeRecent(dealt.concat(recent.filter(function (c) { return dealt.indexOf(c) < 0; })));
  return out;
};

function startGame(names) {
  saved = names.slice(); rememberName(names[0]);
  var recent = readRecent(), use = {}, dealt = [], taken = {};
  var own = names.length > 1 && $("t3-clubmode").value === "own";
  function makeSet() {
    var set = [];
    for (var q = 0; q < Q; q++) {
      var t = makeTriple(use, recent, taken);
      t.forEach(function (c) { use[c] = (use[c] || 0) + 1; if (dealt.indexOf(c) < 0) dealt.push(c); });
      set.push(t);
    }
    return set;
  }
  var shared = own ? null : makeSet();
  state.players = names.map(function (n) { return { name: n, picks: [], sets: own ? makeSet() : shared }; });
  writeRecent(dealt.concat(recent.filter(function (c) { return dealt.indexOf(c) < 0; })));
  state.timerOff = $("t3-timerMode").value === "off";
  state.cur = 0; state.sel = 0; state.phase = "play";
  $("t3-player").value = ""; setMsg("", "");
  // Spelvyn byts in direkt under avsparkens heltäckande lager, så att setup-skärmen aldrig blinkar fram när lagret tonar ut. Timern startar först efter avsparken.
  stopTimer(); $("t3-timer").hidden = true; $("t3-skip").hidden = true;
  show(); renderAll();
  var begin = function () { startTimer(); $("t3-player").focus({ preventScroll: true }); };
  if (window.FSKick) FSKick.play(begin); else begin();
}

$("t3-count").addEventListener("change", buildNames);
window.addEventListener("fs-route", function (e) { if (e.detail && e.detail.name === "tre-klubbar") buildNames(); });
$("t3-start").addEventListener("click", function () {
  var names = readNames();
  FS.ready.then(function () { if (FS.DB) startGame(names); }).catch(function () { /* meddelande visas redan */ });
});
$("t3-again").addEventListener("click", function () { startGame(state.players.map(function (p) { return p.name; })); });
$("t3-fresh").addEventListener("click", function () {
  state.phase = "setup"; show();
  $("t3-count").value = "1";
  buildNames();
});
$("t3-next").addEventListener("click", function () {
  state.cur += 1; state.phase = "play";
  $("t3-player").value = ""; setMsg("", "");
  show(); renderAll(); startTimer();
  $("t3-player").focus({ preventScroll: true });
});

/* ---------- Timer ---------- */
function stopTimer() { if (timerId) { clearInterval(timerId); timerId = null; } if (window.FSSfx) FSSfx.reset(); }
function drawTimer() {
  var left = Math.max(0, deadline - Date.now());
  $("t3-timerFill").style.width = (left / QUESTION_MS * 100) + "%";
  $("t3-timerNum").textContent = String(Math.ceil(left / 1000));
  $("t3-timer").classList.toggle("low", left <= 10000);
  if (window.FSSfx && !state.timerOff) FSSfx.tick(left, true);   // tickar de sista 10 s, visselpipa när tiden tar slut
  return left;
}
function startTimer() {
  stopTimer();
  if (state.phase !== "play") return;
  $("t3-timer").hidden = !!state.timerOff; $("t3-skip").hidden = !state.timerOff;
  if (state.timerOff) return;   // utan timer: ingen tidsgräns, man kan hoppa över
  deadline = Date.now() + QUESTION_MS;
  drawTimer();
  timerId = setInterval(function () { if (drawTimer() <= 0) onTimeout(); }, 100);
}
function advance() {
  var me = state.players[state.cur];
  if (me.picks.length >= Q) {
    if (state.cur >= state.players.length - 1) {
      state.phase = "results";
      var best = 0, bi = 0;
      state.players.forEach(function (p, i) { if (tot(p) > best) { best = tot(p); bi = i; } });
      state.sel = bi;
    } else state.phase = "between";
  }
  show(); renderAll(); startTimer();
}
function onTimeout(skipped) {
  stopTimer();
  var me = state.players[state.cur];
  if (state.phase !== "play" || !me) return;
  me.picks.push({ id: null, name: skipped ? "Hoppade över" : "Tiden gick ut", pts: 0, clubs: me.sets[me.picks.length], hits: [false, false, false] });
  $("t3-player").value = "";
  advance();
  if (state.phase === "play") { setMsg(skipped ? "Hoppade över. Nästa fråga." : "Tiden gick ut. Nästa fråga.", "err"); $("t3-player").focus({ preventScroll: true }); } else setMsg("", "");
}
$("t3-skip").addEventListener("click", function () { if (state.timerOff && state.phase === "play") onTimeout(true); });

/* ---------- Uppslagning ---------- */
function lookup(input, triple) {
  var DB = FS.DB, qt = FS.tokens(input), qf = qt.join(" ");
  if (!qf) return { found: false };
  var idx = triple.map(function (c) { return DB.quizIdx[c]; });
  var seen = {}, cand = [];
  idx.forEach(function (ci) { (DB.byClub[ci] || []).forEach(function (pi) { if (!seen[pi]) { seen[pi] = 1; cand.push(pi); } }); });
  cand.sort(function (a, b) { return a - b; }); // lägre index = mer känd spelare vid lika träff
  var inClubs = FS.bestMatch(qt, qf, cand), hit = inClubs, any = null;
  if (inClubs.score < 0.95) {
    any = FS.bestMatch(qt, qf, FS.allIdx());
    if (any.pi >= 0 && (inClubs.pi < 0 || any.score > inClubs.score + 0.1)) hit = any;
  }
  if (hit.pi < 0) return { found: false, vague: !!(inClubs.vague || (any && any.vague)) };
  var p = DB.players[hit.pi];
  var hits = idx.map(function (ci) { return p[2].indexOf(ci) >= 0; });
  return { found: true, id: p[0], name: p[1], hits: hits, pts: hits.filter(Boolean).length };
}

$("t3-form").addEventListener("submit", function (e) {
  e.preventDefault();
  var me = state.players[state.cur];
  if (state.phase !== "play" || !me || me.picks.length >= Q || !FS.DB) return;
  var input = $("t3-player").value.trim();
  if (!input) return;
  var triple = me.sets[me.picks.length];
  var a = lookup(input, triple);
  if (!a.found) { setMsg(FS.nfMsg(input, a.vague), "err"); if (window.FSSfx) FSSfx.buzz(); return; }
  if (me.picks.some(function (p) { return p.id === a.id; })) { setMsg(a.name + " har du redan använt. Välj någon annan.", "err"); if (window.FSSfx) FSSfx.buzz(); return; }
  if (a.pts === 0) { setMsg(a.name + " har inte spelat i någon av klubbarna. Försök med någon annan.", "err"); if (window.FSSfx) FSSfx.buzz(); return; }
  if (window.FSSfx) FSSfx.ding();
  me.picks.push({ id: a.id, name: a.name, pts: a.pts, clubs: triple, hits: a.hits });
  $("t3-player").value = "";
  advance();
  if (state.phase === "play") { setMsg(a.name + ": " + poang(a.pts) + ".", "ok"); $("t3-player").focus({ preventScroll: true }); } else setMsg("", "");
});

/* ---------- Vyer ---------- */
function show() {
  var ph = state.phase;
  if (ph !== "play") stopTimer();
  $("t3-setup").hidden = ph !== "setup";
  $("t3-game").hidden = ph === "setup";
  $("t3-playBox").hidden = ph !== "play";
  $("t3-betweenBox").hidden = ph !== "between";
  $("t3-resultsBox").hidden = ph !== "results";
}
function ranking() {
  return state.players.map(function (p, i) { return { i: i, p: p, t: tot(p) }; })
    .sort(function (a, b) { return b.t - a.t || a.i - b.i; });
}
function boardRows(ol, rows, selectable) {
  clear(ol);
  var topScore = rows.length ? rows[0].t : 0, rank = 0, last = null;
  rows.forEach(function (r, idx) {
    if (r.t !== last) { rank = idx + 1; last = r.t; }
    var li = document.createElement("li");
    var b = el("button", "rowbtn" + (r.t === topScore && selectable ? " top" : ""));
    b.type = "button";
    b.appendChild(el("span", "rank", String(rank)));
    b.appendChild(el("span", "rname", r.p.name));
    b.appendChild(el("span", "rscore", String(r.t)));
    if (selectable) {
      b.setAttribute("aria-pressed", state.sel === r.i ? "true" : "false");
      b.addEventListener("click", function () { state.sel = r.i; renderAll(); });
    } else { b.disabled = true; b.style.cursor = "default"; b.style.opacity = "1"; }
    li.appendChild(b); ol.appendChild(li);
  });
}
function renderAll() {
  var ph = state.phase, p = state.players[ph === "results" ? state.sel : state.cur];
  if (!p) return;
  if (ph === "play") {
    var n = p.picks.length, multi = state.players.length > 1;
    $("t3-roundLabel").textContent = (multi ? p.name + " · " : "") + "fråga " + Math.min(n + 1, Q) + " av " + Q;
    var box = $("t3-clubs"); clear(box);
    p.sets[Math.min(n, Q - 1)].forEach(function (c) { box.appendChild(el("div", "t3-club", c)); });
  }
  if (ph === "between") {
    var next = state.players[state.cur + 1];
    $("t3-betweenScore").textContent = p.name + ": " + tot(p) + " poäng";
    $("t3-betweenText").textContent = "Lämna över enheten till " + next.name + ".";
    $("t3-next").textContent = "Nästa: " + next.name;
    boardRows($("t3-standings"), ranking(), false);
  }
  if (ph === "results") {
    var rows = ranking(), topScore = rows[0].t;
    var winners = rows.filter(function (r) { return r.t === topScore; });
    if (state.players.length === 1) { $("t3-winner").textContent = topScore + " poäng"; $("t3-winnerNote").textContent = "Max är " + (Q * 3) + " poäng."; }
    else if (winners.length === 1) { $("t3-winner").textContent = winners[0].p.name + " vinner"; $("t3-winnerNote").textContent = topScore + " poäng."; }
    else { $("t3-winner").textContent = "Delad seger"; $("t3-winnerNote").textContent = winners.map(function (w) { return w.p.name; }).join(", ") + " har " + topScore + " poäng vardera."; }
    boardRows($("t3-leaderboard"), rows, true);
    if (window.FSRec) FSRec.offline(state, "tre-klubbar", Q, winners.map(function (w) { return w.p.name; }), topScore, "t3-recLine");
  }
  $("t3-totalLabel").textContent = state.players.length > 1 ? "Totalt, " + p.name : "Totalt";
  $("t3-total").textContent = String(tot(p));
  var ul = $("t3-picks"); clear(ul);
  p.picks.forEach(function (pk) {
    var li = el("li", "pick"), head = el("div", "pick-head");
    head.appendChild(el("span", "pick-name", pk.name));
    head.appendChild(el("span", "pick-pts", poang(pk.pts)));
    li.appendChild(head);
    var chips = el("div", "chips");
    pk.clubs.forEach(function (c, i) { chips.appendChild(el("span", "chip " + (pk.hits[i] ? "hit" : "miss"), c)); });
    li.appendChild(chips); ul.appendChild(li);
  });
}

window.addEventListener("hashchange", function () {
  // Lämnar man spelet börjar det om från startvyn, så att timern inte rullar i bakgrunden.
  if (location.hash !== "#tre-klubbar") { state.phase = "setup"; show(); }
});
buildCount(); buildNames(); show();
FS.ready.catch(function () { $("t3-notice").hidden = false; });

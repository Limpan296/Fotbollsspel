// Avsparksanimation före varje matchstart (window.FSKick). Ren CSS-animation, en visselpipa från Web Audio och ingen påverkan på spelets logik.
// play(cb): visar sekvensen (1,4 s: ca 1 s avspark och en liten paus) och anropar cb när den är klar eller när man trycker på skärmen. Med "minska rörelse" anropas cb direkt.
var DUR = 1400, SKEY = "fs-sound";
var ctx = null, active = null, queue = [];

function reduced() { try { return !!(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches); } catch (e) { return false; } }
// Hur länge sekvensen tar. Värden lägger till tiden på första introt, så att "Fråga 1" visas lika länge som förut. 0 när den hoppas över.
function total() { if (reduced() || window.FS_NOKICK) return 0; return (window.FS_CONFIG && window.FS_CONFIG.kickMs) || DUR; }
function soundOn() { try { return localStorage.getItem(SKEY) !== "off"; } catch (e) { return true; } }
function setSound(on) { try { localStorage.setItem(SKEY, on ? "on" : "off"); } catch (e) { /* ignore */ } }

// På iPhone tystas webbljud av ringsignalsknappen (tyst läge). Ljudeffekterna ska höras även då, så att man kan slippa tangentbordsklicken med
// tyst läge och ändå höra spelet. Det styrs med "Ljud: på/av" i sidfoten. Nyare Safari har navigator.audioSession, äldre får en ljudlös slinga.
var silent = null, SILENT = "data:audio/wav;base64,UklGRkQDAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YSADAACAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgA==";
function playback(on) {
  try {
    if (navigator.audioSession) { navigator.audioSession.type = on ? "playback" : "auto"; return; }
    if (!on) { if (silent) silent.pause(); return; }
    if (!silent) { silent = new Audio(SILENT); silent.loop = true; silent.setAttribute("playsinline", ""); }
    var pr = silent.play(); if (pr && pr.catch) pr.catch(function () { /* kräver tryckning, prövas igen vid nästa */ });
  } catch (e) { /* ignore */ }
}

// Webbläsare tillåter ljud först efter en tryckning, så ljudet "väcks" vid första tryck på sidan.
function unlock() {
  try {
    playback(soundOn());
    var AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    if (!ctx) ctx = new AC();
    if (ctx.state === "suspended") ctx.resume();
  } catch (e) { /* inget ljud */ }
}
["pointerdown", "touchend", "keydown", "click"].forEach(function (ev) { document.addEventListener(ev, unlock, { passive: true }); });

// Ljudkontexten delas med ljudeffekterna i sfx.js. Ger null när ljudet är av eller inte upplåst ännu.
function audio() { if (!soundOn()) return null; unlock(); return ctx && ctx.state === "running" ? ctx : null; }

// Visselpipa: en oscillator runt 2200 Hz med lite vibrato, cirka 0,4 s.
function whistle() {
  if (!soundOn()) return;
  try {
    unlock(); if (!ctx || ctx.state !== "running") return;
    var t = ctx.currentTime, osc = ctx.createOscillator(), g = ctx.createGain(), lfo = ctx.createOscillator(), depth = ctx.createGain();
    osc.type = "sine"; osc.frequency.value = 2200;
    lfo.type = "sine"; lfo.frequency.value = 26; depth.gain.value = 70;
    lfo.connect(depth); depth.connect(osc.frequency);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.22, t + 0.03);
    g.gain.setValueAtTime(0.22, t + 0.3); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.4);
    osc.connect(g); g.connect(ctx.destination);
    osc.start(t); lfo.start(t); osc.stop(t + 0.42); lfo.stop(t + 0.42);
  } catch (e) { /* inget ljud */ }
}

var BALL = '<svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="47" fill="#fff" stroke="#1b1b1b" stroke-width="3"/>' +
  '<polygon points="50,33 66,45 60,64 40,64 34,45" fill="#1b1b1b"/>' +
  '<path d="M50 33 L50 8 M66 45 L90 37 M60 64 L74 85 M40 64 L26 85 M34 45 L10 37" stroke="#1b1b1b" stroke-width="3" fill="none"/></svg>';

function finish() {
  if (!active) return;
  var a = active; active = null;
  clearTimeout(a.timer); document.removeEventListener("keydown", a.key, true);
  if (a.node.parentNode) a.node.parentNode.removeChild(a.node);
  var cbs = a.cbs.concat(queue); queue = [];
  cbs.forEach(function (f) { try { f(); } catch (e) { console.error(e); } });
}

function play(cb) {
  if (reduced() || window.FS_NOKICK) { if (cb) cb(); return; }
  if (active) { if (cb) active.cbs.push(cb); return; }
  var node = document.createElement("div");
  node.className = "kickoff"; node.setAttribute("aria-hidden", "true");
  node.innerHTML = '<div class="kick-circle"></div><div class="kick-line"></div><div class="kick-spot"></div>' +
    '<div class="kick-ball">' + BALL + '</div><div class="kick-text">AVSPARK!</div>';
  var dur = (window.FS_CONFIG && window.FS_CONFIG.kickMs) || DUR;
  node.style.setProperty("--kick-dur", dur + "ms");
  var key = function (e) { if (e.key === "Enter" || e.key === " " || e.key === "Escape") { e.preventDefault(); finish(); } };
  active = { node: node, cbs: cb ? [cb] : [], key: key, timer: setTimeout(finish, dur + 60) };
  node.addEventListener("pointerdown", function (e) { e.preventDefault(); finish(); });
  document.addEventListener("keydown", key, true);
  document.body.appendChild(node);
  setTimeout(whistle, dur * 0.15);
}

// Ljud på/av i sidfoten, valet sparas i webbläsaren.
function wireToggle() {
  var b = document.getElementById("soundToggle"); if (!b) return;
  function label() { var on = soundOn(); b.textContent = "Ljud: " + (on ? "på" : "av"); b.setAttribute("aria-pressed", on ? "true" : "false"); }
  b.addEventListener("click", function () { var on = !soundOn(); setSound(on); playback(on); label(); if (on) whistle(); });
  label();
}
wireToggle();
window.FSKick = { play: play, whistle: whistle, soundOn: soundOn, total: total, audio: audio };

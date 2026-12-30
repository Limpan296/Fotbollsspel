// Ljudeffekter (window.FSSfx), syntetiserade med Web Audio. Inga ljudfiler.
// Ljudkontexten, upplåsningen (första tryck, så att det fungerar på iPhone) och "Ljud: på/av" delas med avsparkens visselpipa (FSKick.audio).
//
//   ding()            rätt svar: två toner uppåt
//   buzz()            fel svar: kort, svag buzzer
//   tick(left, aktiv) anropas av spelets timer ofta (ca 10 gånger i sekunden) med återstående ms och om spelaren fortfarande har något att göra:
//                     tickar en gång per sekund de sista 10 sekunderna (högre ton de sista 3) och blåser en dubbel visselpipa när tiden tar slut
//   reset()           stoppar tickandet utan ljud (spelaren svarade, nästa fråga börjar)
//   end()             anropas när frågan är slut. Gick tiden precis ut (värden hann före klienten) blåses visslan
//   fanfare()         nytt rekord: glatt arpeggio, ställs i kö efter ett ljud som redan låter
//
// Allt schemaläggs på ljudklockan och varje ljud är kort, så inget kan fastna. Två ljud låter aldrig samtidigt:
// pling och timeout-vissla hoppar över varandra, tickandet vänter på andra ljud, fanfaren spelas efter dem.
var busyUntil = 0;   // ljudklockans tid då pling, visselpipa eller fanfar tystnar
var tickUntil = 0;   // samma för ett enskilt tick
var lastFanfare = 0;
var run = null;      // pågående nedräkning: { sec, whistled, last, active, at }

function audio() {
  try { return window.FSKick && FSKick.audio ? FSKick.audio() : null; } catch (e) { return null; }
}

// En ton med mjuk början och utklingning.
function note(c, type, freq, t, dur, peak, attack) {
  var osc = c.createOscillator(), g = c.createGain(), a = attack || 0.008;
  osc.type = type; osc.frequency.value = freq;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + a);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g); g.connect(c.destination);
  osc.start(t); osc.stop(t + dur + 0.02);
}

// Rätt svar: två korta toner uppåt (B5 och E6).
function ding() {
  try {
    var c = audio(); if (!c) return;
    var t = c.currentTime; if (t < busyUntil) return;
    note(c, "sine", 988, t, 0.14, 0.17);
    note(c, "sine", 1319, t + 0.1, 0.26, 0.17);
    note(c, "triangle", 2638, t + 0.1, 0.12, 0.04);   // lite glans på den övre tonen
    busyUntil = t + 0.38;
  } catch (e) { /* inget ljud */ }
}

// Ett tick. De sista tre sekunderna är tonen högre och lite starkare.
function tickSound(high) {
  try {
    var c = audio(); if (!c) return;
    var t = c.currentTime; if (t < busyUntil || t < tickUntil) return;
    note(c, "triangle", high ? 1500 : 1000, t, 0.04, high ? 0.11 : 0.06, 0.002);
    tickUntil = t + 0.06;
  } catch (e) { /* inget ljud */ }
}

// Tiden är slut: dubbel visselpipa (högre och längre än avsparkens enkla).
function blast(c, t, dur) {
  var osc = c.createOscillator(), g = c.createGain(), lfo = c.createOscillator(), depth = c.createGain();
  osc.type = "sine"; osc.frequency.value = 2400;
  lfo.type = "sine"; lfo.frequency.value = 24; depth.gain.value = 60;
  lfo.connect(depth); depth.connect(osc.frequency);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.2, t + 0.025);
  g.gain.setValueAtTime(0.2, t + dur - 0.06); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g); g.connect(c.destination);
  osc.start(t); lfo.start(t); osc.stop(t + dur + 0.02); lfo.stop(t + dur + 0.02);
}
function timeoutWhistle() {
  try {
    var c = audio(); if (!c) return;
    var t = c.currentTime; if (t < busyUntil) return;
    blast(c, t, 0.28); blast(c, t + 0.4, 0.34);
    busyUntil = t + 0.78;
  } catch (e) { /* inget ljud */ }
}

// Fel svar: en kort, svag buzzer (två lätt ojämna sågtandstoner). Hoppar över om ett annat ljud låter.
function buzz() {
  try {
    var c = audio(); if (!c) return;
    var t = c.currentTime; if (t < busyUntil) return;
    note(c, "sawtooth", 150, t, 0.2, 0.07, 0.01);
    note(c, "sawtooth", 158, t, 0.2, 0.05, 0.01);
    busyUntil = t + 0.22;
  } catch (e) { /* inget ljud */ }
}

// Nytt rekord: arpeggio uppåt (C-dur) och en avslutande ackordstopp.
function fanfare() {
  try {
    var c = audio(); if (!c) return;
    var now = Date.now(); if (now - lastFanfare < 2500) return; lastFanfare = now;
    var t = Math.max(c.currentTime, busyUntil) + 0.03;
    [523.25, 659.25, 783.99, 1046.5].forEach(function (f, i) { note(c, "triangle", f, t + i * 0.1, 0.22, 0.13); });
    [783.99, 1046.5, 1318.51].forEach(function (f) { note(c, "triangle", f, t + 0.4, 0.55, 0.08, 0.012); });
    busyUntil = t + 0.98;
  } catch (e) { /* inget ljud */ }
}

// Nedräkningen. "left" är återstående ms (stora tal, till exempel 1e6, betyder ingen tidsgräns). "active": spelaren har fortfarande något att göra.
function tick(left, active) {
  var now = Date.now();
  if (!run || left > run.last + 600) run = { sec: null, whistled: false, last: left, active: !!active, at: now };   // ny fråga eller tur: tiden hoppade upp
  var r = run; r.at = now;
  if (!active) {
    // Svarade man först alldeles i slutet vinner pling (se ding), annars blåser visslan om tiden precis gick ut.
    if (r.active && r.last <= 300 && !r.whistled) { r.whistled = true; timeoutWhistle(); }
    r.active = false; r.last = left; return;
  }
  r.active = true; r.last = left;
  if (left <= 0) { if (!r.whistled) { r.whistled = true; timeoutWhistle(); } return; }
  if (left <= 10000) {
    var s = Math.ceil(left / 1000);
    if (s !== r.sec) { r.sec = s; tickSound(s <= 3); }
  }
}
function reset() { run = null; }
// Frågan är slut. Hann värden gå vidare före klientens egen nedräkning (senaste mätningen var inom 0,3 s från noll) blåses visslan nu.
function end() {
  var r = run; run = null;
  if (r && r.active && !r.whistled && r.last <= 300 && Date.now() - r.at < 600) timeoutWhistle();
}

window.FSSfx = { ding: ding, buzz: buzz, tick: tick, reset: reset, end: end, fanfare: fanfare };

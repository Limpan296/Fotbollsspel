// Rekord: sparas automatiskt när en omgång är klar (se supabase/rekord.sql). Exponeras som window.FSRec.
var CFG = window.FS_CONFIG || {};
var enabled = !!(CFG.mock || (CFG.supabaseUrl && CFG.supabaseKey));
var LVL = { "vem-ar-jag": 1, "fyra-alternativ": 1, "maraton": 1 };
var SRC = "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.js";
var cache = {}, lastLoad = 0, client = null, MK = "fs-mock-results", loadErr = "";
function key(g, qn, lv) { return g + "|" + qn + "|" + (LVL[g] ? lv : "-"); }
function client_() {
  return new Promise(function (res, rej) {
    if (client) return res(client);
    function mk() { try { client = window.supabase.createClient(CFG.supabaseUrl, CFG.supabaseKey, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } }); res(client); } catch (e) { rej(e); } }
    if (window.supabase) return mk();
    var s = document.createElement("script"); s.src = SRC; s.onload = mk; s.onerror = function () { rej(new Error("lib")); }; document.head.appendChild(s);
  });
}
// Testläge (bara med FS_CONFIG.mock): samma regler som i databasen men lagrade i webbläsaren.
function mockRows() { try { return JSON.parse(localStorage.getItem(MK) || "[]"); } catch (e) { return []; } }
function mockLoad() {
  var best = {};
  mockRows().forEach(function (r) { var k = key(r.game, r.qn, r.level); if (!best[k] || r.points > best[k].points) best[k] = { points: r.points, names: [r.name] }; else if (r.points === best[k].points && best[k].names.indexOf(r.name) < 0) best[k].names.push(r.name); });
  return best;
}
function mockSubmit(g, qn, lv, name, pts) {
  var k = key(g, qn, lv), rows = mockRows(), best = mockLoad()[k];
  var st = !best || pts > best.points ? "new" : (pts === best.points ? (best.names.indexOf(name) >= 0 ? "same" : "tie") : "no");
  if (st === "new" || st === "tie") { rows.push({ game: g, qn: qn, level: LVL[g] ? lv : "-", name: name, points: pts }); try { localStorage.setItem(MK, JSON.stringify(rows)); } catch (e) { /* ignore */ } }
  return st;
}
function load(force) {
  if (!enabled) return Promise.resolve(cache);
  if (CFG.mock) { cache = mockLoad(); lastLoad = Date.now(); return Promise.resolve(cache); }
  return client_().then(function (c) { return c.from("records").select("game,qn,level,points,names"); }).then(function (r) {
    if (r && r.error) { loadErr = r.error.message || "okänt fel"; console.warn("Rekord: kunde inte läsa vyn records:", r.error); return cache; }
    loadErr = "";
    if (r && r.data) { var m = {}; r.data.forEach(function (x) { m[key(x.game, x.qn, x.level)] = { points: x.points, names: x.names || [] }; }); cache = m; lastLoad = Date.now(); }
    return cache;
  }, function (e) { loadErr = (e && e.message) || "kunde inte nå Supabase"; console.warn("Rekord: kunde inte läsa:", e); return cache; });
}
function submit(g, qn, lv, name, pts) {
  if (!enabled) return Promise.resolve("off");
  if (CFG.mock) return Promise.resolve(mockSubmit(g, qn, lv, name, pts));
  return client_().then(function (c) { return c.rpc("submit_result", { p_game: g, p_qn: qn, p_level: LVL[g] ? lv : null, p_name: name, p_points: pts }); })
    .then(function (r) {
      if (r && !r.error && typeof r.data === "string") return r.data;
      console.warn("Rekord: submit_result misslyckades:", r && r.error); return "error:" + ((r && r.error && r.error.message) || "okänt fel");
    }, function (e) { console.warn("Rekord: submit_result misslyckades:", e); return "error:" + ((e && e.message) || "kunde inte nå Supabase"); });
}
function skip(n) { return !n || n === "Du" || /^Spelare \d+$/.test(n); }   // standardnamn sparas inte
function get(g, qn, lv) { return cache[key(g, qn, lv)] || null; }
function describe(r) { return r.names.join(" & ") + ", " + r.points + " p"; }
// Rapportera vinnarna. Svar: { st: "new"|"tie"|null, names, points, prev, rec }
function report(g, qn, lv, names, pts) {
  var valid = names.filter(function (n) { return !skip(n); });
  return load().then(function () {
    var prev = get(g, qn, lv); prev = prev ? { points: prev.points, names: prev.names.slice() } : null;
    if (!enabled || !valid.length || pts < 1) return { st: null, names: [], points: pts, prev: prev, rec: prev };
    var st = null, hit = [], err = "";
    return valid.reduce(function (p, n) {
      return p.then(function () { return submit(g, qn, lv, n, pts).then(function (r) { if (r === "limit") err = "för många försök, vänta en stund"; else if (r === "invalid") err = "databasen godkände inte värdena"; else if (r.indexOf("error:") === 0) err = r.slice(6); if (r === "new") { st = "new"; hit.push(n); } else if (r === "tie") { if (st !== "new") st = "tie"; hit.push(n); } }); });
    }, Promise.resolve()).then(function () { return load(true); }).then(function () { return { st: st, names: hit, points: pts, prev: prev, rec: get(g, qn, lv), err: err }; });
  });
}
function banner(i) {
  if (i && i.err) return "Rekordet kunde inte sparas: " + i.err + ".";
  if (!i || !i.st) return "";
  var t = (i.st === "new" ? "Nytt rekord! " : "Delar rekordet! ") + i.names.join(" & ") + ", " + i.points + " p";
  return t + (i.st === "new" && i.prev ? " (förra rekordet: " + describe(i.prev) + ")" : "") + ".";
}
// Nytt rekord: tydligare banner och konfettiregn, en gång per rekord (online kan rita om slutvyn flera gånger).
var lastFx = "";
function confetti() {
  try {
    if (window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    var old = document.querySelector(".fx-confetti"); if (old) old.remove();
    var c = document.createElement("canvas"); c.className = "fx-confetti"; c.setAttribute("aria-hidden", "true");
    var dpr = Math.min(window.devicePixelRatio || 1, 2), W = window.innerWidth, H = window.innerHeight;
    c.width = W * dpr; c.height = H * dpr; document.body.appendChild(c);
    var x = c.getContext("2d"); x.scale(dpr, dpr);
    var cols = ["#f5c518", "#e63946", "#2a9d8f", "#4cc9f0", "#f72585", "#ffffff", "#7bd389"], P = [], i;
    for (i = 0; i < 170; i++) P.push({ x: Math.random() * W, y: -20 - Math.random() * H * 0.7, w: 6 + Math.random() * 6, h: 9 + Math.random() * 7, vy: 2.2 + Math.random() * 3.2, vx: -1.2 + Math.random() * 2.4, r: Math.random() * 6.28, vr: -0.2 + Math.random() * 0.4, ph: Math.random() * 6.28, col: cols[i % cols.length] });
    var t0 = Date.now(), DUR = 4200;
    (function frame() {
      var el = Date.now() - t0; x.clearRect(0, 0, W, H);
      P.forEach(function (q) {
        q.x += q.vx + Math.sin(q.ph + el / 400) * 0.7; q.y += q.vy; q.r += q.vr;
        x.save(); x.translate(q.x, q.y); x.rotate(q.r); x.globalAlpha = Math.max(0, Math.min(1, (DUR - el) / 900));
        x.fillStyle = q.col; x.fillRect(-q.w / 2, -q.h / 2, q.w, q.h * (0.5 + 0.5 * Math.abs(Math.sin(q.ph + el / 150)))); x.restore();
      });
      if (el < DUR) requestAnimationFrame(frame); else c.remove();
    })();
    if (navigator.vibrate) navigator.vibrate([60, 40, 60]);
  } catch (e) {}
}
function celebrate(i, el) {
  var isNew = !!(i && i.st === "new" && !i.err);
  if (el) el.classList.toggle("new", isNew);
  if (!isNew) return;
  var k = [i.points, (i.names || []).join(",")].join("|");
  if (k === lastFx) return;
  lastFx = k; confetti();
  if (window.FSSfx) FSSfx.fanfare();
}
// Offline (en enhet): skicka och visa i elementet elId. Görs en gång per spelomgång (holder.players byts vid nytt spel).
function offline(holder, g, qn, names, pts, elId) {
  if (!enabled || holder.recFor === holder.players) return;
  holder.recFor = holder.players;
  report(g, qn, null, names, pts).then(function (i) {
    var e = document.getElementById(elId); if (!e) return;
    var t = banner(i) || (i.rec ? "Rekord: " + describe(i.rec) : "");
    e.textContent = t; e.hidden = !t; celebrate(i, e);
  });
}
function ensure(cb) { if (enabled && Date.now() - lastLoad > 20000) { lastLoad = Date.now(); load().then(function () { if (cb) cb(); }); } }
window.FSRec = { celebrate: celebrate, error: function () { return loadErr; }, enabled: enabled, key: key, load: load, get: get, report: report, banner: banner, describe: describe, offline: offline, skip: skip, ensure: ensure,
  rpc: function (fn, args) { return client_().then(function (c) { return c.rpc(fn, args); }); } };

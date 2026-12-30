// Karriärvägen: spelets logik utan gränssnitt (data, urval, poäng och bedömning av gissningar).
// Solo-vyn ligger i karriarvagen.js. Ett onlineläge senare kan återanvända den här filen: det behöver bara ett eget gränssnitt och
// en värd som äger svaret (se pick() för en omgång och judge() för en gissning).
export var ROUNDS = 5;
export var MAX_POINTS = 100, STEP = 15, MIN_POINTS = 10;   // 100 poäng på första klubben, 15 mindre för varje klubb till, aldrig under 10

// Poäng för en rätt gissning när "shown" klubbar visas.
export function points(shown) { return Math.max(MIN_POINTS, MAX_POINTS - STEP * (shown - 1)); }

var pool = null, idIndex = null;
var RECENT_KEY = "karriarvagen-recent", RECENT_MAX = 120;

export function load() {
  if (pool) return Promise.resolve(pool);
  return fetch("data/karriarvagen.json").then(function (r) { if (!r.ok) throw new Error("karriarvagen"); return r.json(); })
    .then(function (d) { pool = d.players; return pool; });
}

// Klubbnamn utan tillägg som "(- 2025)".
export function cleanClub(name) { return String(name).replace(/\s*\([^)]*\)\s*$/, ""); }

function indexOf(id) {
  var D = window.FS.DB;
  if (!idIndex) { idIndex = {}; D.players.forEach(function (p, i) { idIndex[p[0]] = i; }); }
  return idIndex[id];
}
function readRecent() { try { var r = JSON.parse(localStorage.getItem(RECENT_KEY) || "[]"); return Array.isArray(r) ? r : []; } catch (e) { return []; } }
function writeRecent(l) { try { localStorage.setItem(RECENT_KEY, JSON.stringify(l.slice(0, RECENT_MAX))); } catch (e) { /* ignore */ } }

// n omgångar med olika spelare, helst sådana som inte kommit på ett tag. Kräver att load() och FS.ready är klara.
// Svar: [{ id, name, clubs: [klubbnamn i kronologisk ordning] }]
export function pick(n) {
  var D = window.FS.DB, recent = readRecent(), out = [], used = {};
  var fresh = pool.filter(function (p) { return recent.indexOf(p[0]) < 0; });
  var src = fresh.length >= n ? fresh : pool;
  while (out.length < n && src.length) {
    var i = Math.floor(Math.random() * src.length), p = src.splice(i, 1)[0];
    if (used[p[0]]) continue;
    used[p[0]] = 1;
    var pi = indexOf(p[0]);
    if (pi == null) continue;   // spelaren finns inte i players.json (ska inte hända)
    out.push({ id: p[0], name: D.players[pi][1], clubs: p[1].map(function (c) { return cleanClub(D.clubNames[c]); }) });
  }
  writeRecent(out.map(function (q) { return q.id; }).concat(recent));
  return out;
}

// Bedömer en gissning med samma tolerans som övriga spel (efternamn, smeknamn, stavfel).
// Svar: { ok: true } | { ok: false, found: true, name } (en annan spelare) | { ok: false, found: false, vague }
export function judge(text, id) {
  var FS = window.FS, D = FS.DB, qt = FS.tokens(text), qf = qt.join(" ");
  if (!qf) return { ok: false, found: false };
  var pi = indexOf(id), target = D.players[pi];
  var tt = FS.tokens(target[1]), tn = tt.join(" ");
  if (qf === tn) return { ok: true };                                                  // exakt namn (även enordsnamn som "Willian")
  if (qt.length === 1 && tt.length > 1 && qf === tt[tt.length - 1]) return { ok: true };   // enbart efternamn
  var g = FS.bestMatch(qt, qf, FS.allIdx());
  if (g.pi >= 0) {
    var gp = D.players[g.pi];
    if (gp[0] === id || FS.tokens(gp[1]).join(" ") === tn) return { ok: true };
  }
  if (qt.length >= 2) { var d = FS.bestMatch(qt, qf, [pi]); if (d.pi >= 0 && d.score >= 0.85) return { ok: true }; }   // t.ex. mellannamn
  if (g.pi >= 0) return { ok: false, found: true, name: D.players[g.pi][1] };
  return { ok: false, found: false, vague: !!g.vague };
}

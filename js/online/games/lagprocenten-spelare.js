// Onlinemotorn.
import { FS } from '../constants.js';
import { lev } from './bokstavsjakten.js';
import { lpCard } from './lagprocenten.js';
import { piOf } from './vem-ar-jag.js';
import { el, qn } from '../helpers.js';
import { S, allClubIdx, cur, lpsPool, set_allClubIdx, set_lpsPool } from '../state.js';

/* ---------- Lågprocenten, läget Spelare (lpspelare.json: klubbar per spelare med färdiga poäng) ---------- */


export function loadLPS() {
  if (lpsPool) return Promise.resolve(lpsPool);
  return fetch("data/lpspelare.json").then(function (r) { if (!r.ok) throw new Error("lps"); return r.json(); }).then(function (d) {
    var by = {};
    d.p.forEach(function (r) {
      var map = {};
      r[1].forEach(function (c) { map[c[0]] = [c[1], c[2], c[3]]; });   // klubbindex -> [matcher, sista år, poäng]
      by[r[0]] = { id: r[0], c: r[1], map: map };
    });
    set_lpsPool({ list: d.p.map(function (r) { return by[r[0]]; }), by: by, now: d.now });
    return lpsPool;
  });
}

export function lpsRow(pid) { return lpsPool && lpsPool.by[pid]; }

// klubbnamn: gemener utan accenter, utan lagtyp-ord (FC, AC ...), med några vanliga smeknamn
export const CGEN = { fc: 1, cf: 1, ac: 1, as: 1, sc: 1, sv: 1, ssc: 1, afc: 1, club: 1, de: 1, del: 1, la: 1, le: 1, el: 1, calcio: 1, fk: 1, sk: 1, bk: 1, "if": 1, ik: 1, cd: 1, ud: 1, rc: 1, rcd: 1, ca: 1, cr: 1, cs: 1, sl: 1, sd: 1, us: 1, uc: 1, vfl: 1, vfb: 1, tsv: 1, fsv: 1, the: 1, "1": 1, "04": 1, "05": 1, "09": 1 };

export const CSYN = { munchen: "munich", koln: "cologne", milano: "milan", internazionale: "inter", lisboa: "lisbon", wien: "vienna", utd: "united", man: "manchester", spurs: "tottenham", barca: "barcelona", juve: "juventus", psg: "paris", bvb: "dortmund", gladbach: "monchengladbach", wolves: "wolverhampton", atleti: "atletico", sporting: "sporting" };

export function cTokens(str, drop) {
  var t = String(str).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/ß/g, "ss").replace(/[^a-z0-9]+/g, " ").trim().split(" ").filter(Boolean);
  var out = t.map(function (w) { return CSYN[w] || w; });
  var kept = drop ? out.filter(function (w) { return !CGEN[w]; }) : out;
  return kept.length ? kept : out;
}

export function tokSim(x, y) {
  if (x === y) return 1;
  if (x.length >= 4 && (y.indexOf(x) === 0 || x.indexOf(y) === 0) && Math.min(x.length, y.length) >= 4) return 0.9;
  var l = Math.max(x.length, y.length);
  if (l >= 5 && lev(x, y) <= (l >= 8 ? 2 : 1)) return 0.88;
  return 0;
}

export function clubScore(inT, name) {
  var ct = cTokens(name, true), tot = 0, i, j, best;
  for (i = 0; i < inT.length; i++) {
    best = 0;
    for (j = 0; j < ct.length; j++) { var v = tokSim(inT[i], ct[j]); if (v > best) best = v; }
    if (best < 0.85) return 0;
    tot += best;
  }
  return tot / inT.length * (0.8 + 0.2 * Math.min(1, inT.length / ct.length));
}

export function bestClub(inT, idxs) {
  var best = -1, sc = 0, tie = false, i;
  for (i = 0; i < idxs.length; i++) {
    var v = clubScore(inT, FS.DB.clubNames[idxs[i]]);
    if (v > sc + 1e-9) { sc = v; best = idxs[i]; tie = false; }
    else if (v > 0 && Math.abs(v - sc) < 1e-9) tie = true;
  }
  return { ci: best, score: sc, tie: tie };
}

export function pickLPS() {
  var rec = [];
  try { rec = JSON.parse(localStorage.getItem("lagprocenten-spelare-recent") || "[]"); if (!Array.isArray(rec)) rec = []; } catch (e) { rec = []; }
  var n = qn(), used = {}, out = [], i;
  for (i = 0; i < n; i++) {
    var c = lpsPool.list.filter(function (r) { return !used[r.id]; });
    var w = c.map(function (r) { var rr = rec.indexOf(r.id); return (rr < 0 ? 1 : Math.max(0.03, Math.pow(Math.min(1, (rr + 1) / 150), 1.5))); });
    var x = Math.random() * w.reduce(function (a, b) { return a + b; }, 0), j = 0;
    while (j < c.length - 1 && x >= w[j]) { x -= w[j]; j++; }
    var r2 = c[j]; used[r2.id] = 1;
    out.push({ clubs: [FS.DB.players[piOf(r2.id)][1]], k: "spelare", e: r2.id });
  }
  try { localStorage.setItem("lagprocenten-spelare-recent", JSON.stringify(out.map(function (q) { return q.e; }).concat(rec.filter(function (x) { return !used[x]; })).slice(0, 300))); } catch (e) { /* ignore */ }
  return out;
}

export function evalLPS(input, q) {
  if (!lpsPool) return { err: "Spelardatan laddas fortfarande." };
  var r = lpsRow(q.e);
  if (!r) return { err: "Frågan saknas. Vänta på nästa." };
  var inT = cTokens(input, true);
  if (inT.join("").length < 3) return { err: "Skriv hela klubbnamnet." };
  var mine2 = bestClub(inT, r.c.map(function (c) { return c[0]; }));
  if (mine2.ci >= 0 && mine2.tie && inT.length === 1) return { err: "Flera av klubbarna passar. Skriv hela klubbnamnet." };
  if (mine2.ci < 0) {
    if (!allClubIdx) { set_allClubIdx([]); for (var k = 0; k < FS.DB.clubNames.length; k++) allClubIdx.push(k); }
    var any = bestClub(inT, allClubIdx);
    if (any.ci >= 0 && !any.tie && any.score >= 0.95) return { err: q.clubs[0] + " har inte spelat i " + FS.DB.clubNames[any.ci] + " enligt datan. Försök med någon annan klubb." };
    return { err: q.clubs[0] + " har inte spelat i någon klubb som heter \"" + input.trim().slice(0, 40) + "\" enligt datan. Försök igen." };
  }
  var row = r.map[mine2.ci];
  return { a: { id: mine2.ci, name: FS.DB.clubNames[mine2.ci], pts: row[2], apps: row[0], last: row[1], clubs: [], hits: null, club: null } };
}

export function toRevealLPS() {
  var q = S.questions[S.qi], r = lpsRow(q.e);
  S.players.forEach(function (p) {
    var a = cur[p.pid] || { id: null, name: p.on ? "Svarade inte" : "Frånkopplad", pts: 0 };
    (S.hist[p.pid] = S.hist[p.pid] || []).push(a);
    S.totals[p.pid] = (S.totals[p.pid] || 0) + a.pts;
  });
  var list = r.c.slice().sort(function (x, y) { return y[3] - x[3]; }).map(function (c) { return [FS.DB.clubNames[c[0]], c[3]]; });
  S.reveals[S.qi] = { n: q.clubs[0], k: "spelare", list: list };
  S.phase = "reveal"; S.deadline = 0; S.ready = {};
}

export function lpsCard(prefix, a) {
  var li = lpCard(prefix, a);
  if (a.id != null) {
    var bits = [];
    if (a.apps != null && a.apps >= 0) bits.push(a.apps + (a.apps === 1 ? " match" : " matcher"));
    if (a.last) bits.push("lämnade " + a.last);
    if (bits.length) { var ch = li.querySelector(".chips"); if (ch) ch.appendChild(el("span", "chip", bits.join(" · "))); }
  }
  return li;
}

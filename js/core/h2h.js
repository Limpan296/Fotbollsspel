// Inbördes möten: vinster, oavgjorda och förluster mellan spelare (se supabase/inbordes.sql). Exponeras som window.FSH2H.
// En spelare känns igen på ett slumpat id i webbläsaren (d:...) eller, när man är inloggad, på kontots id (u:...). Aldrig på IP eller namn.
var CFG = window.FS_CONFIG || {};
var MK = "fs-mock-matches", tmp = "";
function rnd(n) {
  var a = new Uint8Array(n), s = "", i;
  try { crypto.getRandomValues(a); } catch (e) { for (i = 0; i < n; i++) a[i] = Math.floor(Math.random() * 256); }
  for (i = 0; i < n; i++) s += (a[i] + 256).toString(16).slice(1);
  return s;
}
function newId() {
  try { if (crypto.randomUUID) return crypto.randomUUID(); } catch (e) { /* ignore */ }
  var h = rnd(16); return h.slice(0, 8) + "-" + h.slice(8, 12) + "-4" + h.slice(13, 16) + "-a" + h.slice(17, 20) + "-" + h.slice(20, 32);
}
function deviceId() {
  var st; try { st = CFG.mock ? sessionStorage : localStorage; } catch (e) { return tmp || (tmp = rnd(12)); }   // testläge: ett id per flik
  try { var d = st.getItem("fs-did"); if (!d || !/^[a-f0-9]{12,}$/.test(d)) { d = rnd(12); st.setItem("fs-did", d); } return d; } catch (e) { return tmp || (tmp = rnd(12)); }
}
function key() {
  var u = window.FSAuth && FSAuth.user && FSAuth.user();
  if (u && u.id && /^[A-Za-z0-9_-]{8,64}$/.test(String(u.id))) return "u:" + u.id;
  return "d:" + deviceId();
}
function enabled() { return !!(window.FSRec && FSRec.enabled); }
function mockRows() { try { return JSON.parse(localStorage.getItem(MK) || "[]"); } catch (e) { return []; } }
// players: [{ key, name, place }]  place 1 = vinnare, lika plats = oavgjort
function submit(id, game, qn, players) {
  if (!enabled()) return Promise.resolve("off");
  if (CFG.mock) {
    var rows = mockRows();
    if (rows.some(function (r) { return r.id === id; })) return Promise.resolve("dup");
    rows.push({ id: id, game: game, at: Date.now(), players: players });
    try { localStorage.setItem(MK, JSON.stringify(rows)); } catch (e) { /* ignore */ }
    return Promise.resolve("ok");
  }
  return FSRec.rpc("submit_match", { p_id: id, p_game: game, p_qn: qn, p_players: players }).then(function (r) {
    if (r && !r.error && typeof r.data === "string") return r.data;
    console.warn("Inbördes möten: submit_match misslyckades:", r && r.error); return "error";
  }, function (e) { console.warn("Inbördes möten: submit_match misslyckades:", e); return "error"; });
}
// Mina möten mot opps (lista med id). Svar: [{ opp, name, game, w, d, l }] sett från mig.
function fetchMine(me, opps) {
  if (!enabled() || !opps.length) return Promise.resolve([]);
  if (CFG.mock) {
    var acc = {};
    mockRows().forEach(function (m) {
      var mine = m.players.filter(function (p) { return p.key === me; })[0]; if (!mine) return;
      m.players.forEach(function (o) {
        if (o.key === me || opps.indexOf(o.key) < 0) return;
        var k = o.key + "|" + m.game, a = acc[k] || (acc[k] = { opp: o.key, name: o.name, game: m.game, w: 0, d: 0, l: 0 });
        a.name = o.name; if (mine.place < o.place) a.w++; else if (mine.place === o.place) a.d++; else a.l++;
      });
    });
    return Promise.resolve(Object.keys(acc).map(function (k) { return acc[k]; }));
  }
  return FSRec.rpc("head2head", { p_key: me, p_opps: opps }).then(function (r) {
    if (!r || r.error || !r.data) { console.warn("Inbördes möten: head2head misslyckades:", r && r.error); return []; }
    return r.data.map(function (x) { return { opp: x.opp_key, name: x.opp_name, game: x.game, w: x.wins, d: x.draws, l: x.losses }; });
  }, function (e) { console.warn("Inbördes möten: head2head misslyckades:", e); return []; });
}
window.FSH2H = { key: key, enabled: enabled, newId: newId, submit: submit, fetch: fetchMine };

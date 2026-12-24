// Onlinemotorn.
import { CFG, SUPA_SRC } from './constants.js';
import { onMessage, onPresence } from './events.js';

/* ---------- Transport: Supabase Realtime (broadcast + presence), eller testtransport ---------- */
export function loadLib() {
  return new Promise(function (res, rej) {
    if (window.supabase) return res();
    var s = document.createElement("script");
    s.src = SUPA_SRC; s.onload = function () { res(); }; s.onerror = function () { rej(new Error("lib")); };
    document.head.appendChild(s);
  });
}

export function openSupabase(code, meta, h) {
  return loadLib().then(function () {
    return new Promise(function (resolve, reject) {
      var client = window.supabase.createClient(CFG.supabaseUrl, CFG.supabaseKey, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });
      var ch = client.channel("fs-" + code, { config: { broadcast: { self: false }, presence: { key: meta.pid } } });
      var done = false;
      ch.on("broadcast", { event: "m" }, function (m) { h.onMessage(m.payload); });
      ch.on("presence", { event: "sync" }, function () {
        var st = ch.presenceState(), list = [];
        Object.keys(st).forEach(function (k) { if (st[k] && st[k][0]) list.push(st[k][0]); });
        h.onPresence(list);
      });
      ch.subscribe(function (status) {
        if (status === "SUBSCRIBED" && !done) {
          done = true; ch.track(meta);
          resolve({
            send: function (p) { ch.send({ type: "broadcast", event: "m", payload: p }); },
            leave: function () { try { ch.untrack(); client.removeChannel(ch); } catch (e) { /* ignore */ } }
          });
        } else if ((status === "CHANNEL_ERROR" || status === "TIMED_OUT") && !done) { done = true; reject(new Error(status)); }
      });
    });
  });
}

// Testtransport för flera flikar i samma webbläsare (aktiveras med FS_CONFIG.mock).
export function openMock(code, meta, h) {
  return new Promise(function (resolve) {
    var bc = new BroadcastChannel("fs-mock-" + code), peers = {};
    function emit() {
      var now = Date.now(), list = [];
      Object.keys(peers).forEach(function (k) { if (now - peers[k].seen > 2500) delete peers[k]; else list.push(peers[k].meta); });
      h.onPresence(list);
    }
    function beat() { peers[meta.pid] = { meta: meta, seen: Date.now() }; bc.postMessage({ k: "hb", meta: meta }); }
    bc.onmessage = function (e) {
      var d = e.data;
      if (d.k === "hb") { var isNew = !peers[d.meta.pid]; peers[d.meta.pid] = { meta: d.meta, seen: Date.now() }; if (isNew) { beat(); emit(); } }
      else if (d.k === "bye") { delete peers[d.pid]; emit(); }
      else if (d.k === "m") h.onMessage(d.payload);
    };
    var iv = setInterval(function () { beat(); emit(); }, 800);
    beat(); emit();
    resolve({
      send: function (p) { bc.postMessage({ k: "m", payload: JSON.parse(JSON.stringify(p)) }); },
      leave: function () { clearInterval(iv); try { bc.postMessage({ k: "bye", pid: meta.pid }); bc.close(); } catch (e) { /* ignore */ } }
    });
  });
}

export function openChannel(code, meta, h) { return CFG.mock ? openMock(code, meta, h) : openSupabase(code, meta, h); }

export function handlers() { return { onPresence: onPresence, onMessage: onMessage }; }

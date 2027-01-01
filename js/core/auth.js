// Inloggning med Google (Supabase Auth). Av som standard: slås på med login: true i config.js. Gäster kan spela som vanligt.
export function initAuth() {
  var CFG = window.FS_CONFIG || {};
  var box = document.getElementById("acct");
  if (!box || !CFG.login || !(CFG.mock || (CFG.supabaseUrl && CFG.supabaseKey))) return;
  var SRC = "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.js";
  var client = null, user = null, plan = "free", MU = "fs-mock-user", listeners = [];
  var G = '<svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.9 6.1C12.4 13.6 17.7 9.5 24 9.5z"/><path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.6 5.9c4.4-4.1 7-10.1 7-17.6z"/><path fill="#FBBC05" d="M10.5 28.7c-.5-1.5-.8-3-.8-4.7s.3-3.2.8-4.7l-7.9-6.1C.9 16.4 0 20.1 0 24s.9 7.6 2.6 10.8l7.9-6.1z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.6-5.9c-2.1 1.4-4.9 2.3-8.3 2.3-6.3 0-11.6-4.1-13.5-9.8l-7.9 6.1C6.5 42.6 14.6 48 24 48z"/></svg>';
  function lib() {
    return new Promise(function (res, rej) {
      if (window.supabase) return res();
      var s = document.createElement("script"); s.src = SRC; s.onload = function () { res(); }; s.onerror = function () { rej(new Error("lib")); }; document.head.appendChild(s);
    });
  }
  function firstName(u) {
    var m = (u && u.user_metadata) || {};
    return String(m.name || m.full_name || String((u && u.email) || "").split("@")[0] || "Spelare").trim().split(" ")[0].slice(0, 20);
  }
  function el(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; }
  function render() {
    box.textContent = ""; box.hidden = false;
    if (user) {
      box.appendChild(el("span", "acct-name", firstName(user)));
      if (plan === "paid") box.appendChild(el("span", "acct-badge", "Premium"));
      var out = el("button", null, "Logga ut"); out.type = "button"; out.addEventListener("click", signOut); box.appendChild(out);
    } else {
      var b = el("button"); b.type = "button"; b.innerHTML = G; b.appendChild(document.createTextNode("Logga in med Google")); b.addEventListener("click", signIn); box.appendChild(b);
    }
  }
  function prefill() {
    var n = document.getElementById("ol-name");
    if (!user || !n) return;
    var saved = ""; try { saved = localStorage.getItem("fs-name") || ""; } catch (e) { /* ignore */ }
    if (!saved && !n.value) { n.value = firstName(user); try { localStorage.setItem("fs-name", n.value); } catch (e) { /* ignore */ } }
  }
  function setUser(u) {
    user = u || null; plan = "free"; render(); prefill();
    listeners.forEach(function (f) { try { f(user, plan); } catch (e) { /* ignore */ } });
    if (user && client) client.from("profiles").select("plan").eq("id", user.id).maybeSingle().then(function (r) {
      if (r && r.data && r.data.plan) { plan = r.data.plan; render(); listeners.forEach(function (f) { try { f(user, plan); } catch (e) { /* ignore */ } }); }
    }, function () { /* tabellen saknas: gratis */ });
  }
  function signIn() {
    if (CFG.mock) { var u = { id: "mock-1", email: "test@example.com", user_metadata: { full_name: "Test Testsson" } }; try { localStorage.setItem(MU, JSON.stringify(u)); } catch (e) { /* ignore */ } setUser(u); return; }
    if (!client) return;
    client.auth.signInWithOAuth({ provider: "google", options: { redirectTo: location.origin + location.pathname } }).then(function (r) {
      if (r && r.error) box.title = "Inloggningen kunde inte startas: " + r.error.message;
    });
  }
  function signOut() {
    if (CFG.mock) { try { localStorage.removeItem(MU); } catch (e) { /* ignore */ } setUser(null); return; }
    if (client) client.auth.signOut().then(function () { setUser(null); });
  }
  // Raderar kontot: profilen, kopplingen till inbördes möten och inloggningen (funktionen delete_my_account i supabase/konto-radering.sql).
  function deleteAccount() {
    if (!user) return Promise.resolve({ ok: false, error: "Du är inte inloggad" });
    if (CFG.mock) {
      try {
        var rows = JSON.parse(localStorage.getItem("fs-mock-matches") || "[]");
        rows.forEach(function (r) { r.players = (r.players || []).filter(function (p) { return p.key !== "u:" + user.id; }); });
        localStorage.setItem("fs-mock-matches", JSON.stringify(rows));
        localStorage.removeItem(MU);
      } catch (e) { /* ignore */ }
      setUser(null); return Promise.resolve({ ok: true });
    }
    if (!client) return Promise.resolve({ ok: false, error: "inloggningen är inte laddad" });
    return client.rpc("delete_my_account").then(function (r) {
      if (r && r.error) return { ok: false, error: r.error.message };
      if (r && r.data !== "ok") return { ok: false, error: "databasen svarade " + r.data };
      var done = function () { setUser(null); return { ok: true }; };
      return client.auth.signOut({ scope: "local" }).then(done, done);   // kontot finns inte längre, så bara den lokala sessionen rensas
    }, function (e) { return { ok: false, error: String((e && e.message) || e) }; });
  }
  window.FSAuth = { user: function () { return user; }, plan: function () { return plan; }, onChange: function (f) { listeners.push(f); }, deleteAccount: deleteAccount };
  if (CFG.mock) { var mu = null; try { mu = JSON.parse(localStorage.getItem(MU) || "null"); } catch (e) { /* ignore */ } setUser(mu); return; }
  render();
  lib().then(function () {
    // PKCE: koden kommer som ?code=... i adressen, så #-adresserna som spelen använder rubbas inte.
    client = window.supabase.createClient(CFG.supabaseUrl, CFG.supabaseKey, { auth: { flowType: "pkce", persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } });
    client.auth.onAuthStateChange(function (ev, sess) {
      setUser(sess && sess.user);
      if (/[?&](code|error)=/.test(location.search)) { try { history.replaceState(null, "", location.pathname + location.hash); } catch (e) { /* ignore */ } }
    });
    client.auth.getSession().then(function (r) { setUser(r && r.data && r.data.session && r.data.session.user); });
  }, function () { /* biblioteket kunde inte laddas: knappen finns kvar men gör inget */ });
}

initAuth();

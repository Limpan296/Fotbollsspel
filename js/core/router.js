// Hash-router och High score-sidan. Nytt spel: lägg till ett kort i #home och en vy med id "view-<namn>".
// Enkel hash-router: #femmanalaget visar spelet, allt annat visar startsidan.
// Nytt spel: lägg till ett kort i #home och en vy med id "view-<namn>".
var views = ["femmanalaget", "tre-klubbar", "karriarvagen", "online"];   // karriarvagen: bara Solo, egen vy (inte onlinemotorn)
var HID = window.FS_HIDDEN || [];
var SOLO_LEDE = {   // spel som annars beskrivs för flera spelare
  spelarkedjan: "Ett känt namn visas. Skriv nästa spelare: antingen en lagkamrat från samma klubb samtidigt, eller en vars efternamn börjar på sista bokstaven. Du väljer läge innan du startar och har tre liv.",
  topp10: "En fråga med en dold topp 10-lista, till exempel spelare som har spelat med Manuel Neuer. Skriv spelare som finns på listan. Fel svar kostar ett liv och du har tre liv."
};
var ONLINE_ONLY = ["unika-svaret", "fyll-i-luckan"];   // spel som inte går att spela ensam eller på en enhet: göms i Solo-läget (kortet har attributet data-online-only)
var GAMEKEYS = "femmanalaget|tre-klubbar|vem-ar-jag|hogre-lagre|fyra-alternativ|klubbkoll|lagprocenten|unika-svaret|fyll-i-luckan|bokstavsjakten|spelarkedjan|topp10|maraton".split("|").filter(function (g) { return HID.indexOf(g) < 0; }).join("|");
// gömda spel: ta bort kortet och räkna om "4 spel" på Maraton-kortet
Array.prototype.slice.call(document.querySelectorAll("#games a.game-card")).forEach(function (a) {
  var key = (a.getAttribute("data-on") || "").replace(/^#online-/, "");
  if (HID.indexOf(key) >= 0) a.parentNode.removeChild(a);
  else if (key === "maraton") {
    var n = 4 - HID.filter(function (g) { return g === "hogre-lagre"; }).length;
    ["data-moff", "data-mon"].forEach(function (at) { a.setAttribute(at, (a.getAttribute(at) || "").replace("4 spel", n + " spel")); });
    var e = a.querySelector(".eyebrow"); if (e) e.textContent = e.textContent.replace("4 spel", n + " spel");
  }
});
var $ = function (id) { return document.getElementById(id); };
// ---- High score: bästa resultat per spel, läst ur samma vy (records) som rekordraden i lobbyn. Inget skrivs härifrån.
var HS_LV = [["latt", "Lätt"], ["medel", "Medel"], ["svar", "Svår"], ["blandad", "Blandad"]];
var HS_GAMES = [
  { key: "femmanalaget", name: "Femmanalaget", tabs: [{ g: "femmanalaget", l: "Klubbar", u: "p" }, { g: "femmanalaget-mal", l: "Antal mål", u: "mål" }, { g: "femmanalaget-langd", l: "Längd", u: "cm" }] },
  { key: "tre-klubbar", name: "Tre klubbar", tabs: [{ g: "tre-klubbar", u: "p" }] },
  { key: "karriarvagen", name: "Karriärvägen", tabs: [{ g: "karriarvagen", u: "p" }] },
  { key: "vem-ar-jag", name: "Vem är jag?", tabs: HS_LV.map(function (x) { return { g: "vem-ar-jag", lv: x[0], l: x[1], u: "p" }; }) },
  { key: "hogre-lagre", name: "Högre eller lägre?", tabs: [{ g: "hogre-lagre", u: "p" }] },
  { key: "fyra-alternativ", name: "Fyra alternativ", tabs: HS_LV.map(function (x) { return { g: "fyra-alternativ", lv: x[0], l: x[1], u: "p" }; }) },
  { key: "lagprocenten", name: "Lågprocenten", tabs: [{ g: "lagprocenten", u: "p" }] },
  { key: "bokstavsjakten", name: "Bokstavsjakten", tabs: [{ g: "bokstavsjakten", u: "p" }] },
  { key: "maraton", name: "Maraton", tabs: HS_LV.map(function (x) { return { g: "maraton", lv: x[0], l: x[1], u: "p" }; }) }
].filter(function (g) { return (window.FS_HIDDEN || []).indexOf(g.key) < 0; });
var hsSel = {}, hsOpen = {}, hsLoadId = 0;
function hsEl(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; }
function hsRec(t, qn) { return window.FSRec ? FSRec.get(t.g, qn, t.lv || null) : null; }
function hsDraw() {
  var box = $("hsList"); box.textContent = "";
  HS_GAMES.forEach(function (g) {
    var ti = Math.min(hsSel[g.key] || 0, g.tabs.length - 1), t = g.tabs[ti], card = hsEl("section", "hs-card"), head = hsEl("div", "hs-head");
    head.appendChild(hsEl("h2", null, g.name));
    if (g.tabs.length > 1) {
      var tabs = hsEl("div", "hs-tabs");
      g.tabs.forEach(function (x, i) {
        var b = hsEl("button", null, x.l); b.type = "button"; b.setAttribute("aria-pressed", i === ti ? "true" : "false");
        b.addEventListener("click", function () { hsSel[g.key] = i; hsDraw(); });
        tabs.appendChild(b);
      });
      head.appendChild(tabs);
    }
    card.appendChild(head);
    var best = null, bq = 0, q;
    for (q = 5; q >= 1; q--) { var r = hsRec(t, q); if (r) { best = r; bq = q; break; } }   // visar 5 omgångar om det finns, annars närmast lägre
    if (best) {
      var main = hsEl("div", "hs-main"), pts = hsEl("div", "hs-pts", String(best.points)); pts.appendChild(hsEl("small", null, t.u));
      var who = hsEl("div", "hs-who"); who.appendChild(hsEl("b", null, best.names.join(" & "))); who.appendChild(hsEl("span", null, bq + (bq === 1 ? " omgång" : " omgångar") + (best.names.length > 1 ? " · delat rekord" : "")));
      main.appendChild(pts); main.appendChild(who); card.appendChild(main);
      var k = g.key + "|" + ti, more = hsEl("button", "hs-more", hsOpen[k] ? "Dölj omgångar" : "Visa alla omgångar"); more.type = "button";
      more.addEventListener("click", function () { hsOpen[k] = !hsOpen[k]; hsDraw(); });
      card.appendChild(more);
      if (hsOpen[k]) {
        var rows = hsEl("div", "hs-rows");
        for (q = 5; q >= 1; q--) {
          var rr = hsRec(t, q), row = hsEl("div", "hs-row");
          row.appendChild(hsEl("span", null, q + (q === 1 ? " omgång" : " omgångar")));
          row.appendChild(hsEl("span", null, rr ? rr.points + " " + t.u + " · " + rr.names.join(" & ") : "–"));
          rows.appendChild(row);
        }
        card.appendChild(rows);
      }
    } else card.appendChild(hsEl("p", "hs-empty", "Inget rekord ännu. Sätt det första!"));
    box.appendChild(card);
  });
}
function renderHS() {
  var note = $("hsNote"), id = ++hsLoadId;
  if (!window.FSRec || !FSRec.enabled) { $("hsList").textContent = ""; note.textContent = "Rekord är inte påslagna eftersom Supabase saknas i config.js."; return; }
  note.textContent = "Hämtar rekord …";
  hsDraw();
  FSRec.load(true).then(function () {
    if (id !== hsLoadId) return;
    note.textContent = FSRec.error() ? "Rekord kunde inte läsas från databasen: " + FSRec.error() + "." : "Spelarkedjan, Topp 10, Unika svaret, Klubbkoll, Fyll i luckan och Lågprocentens spelarläge har inga rekord.";
    hsDraw();
  });
}
// Adresser: #solo och #online visar spelvalet för respektive läge. #solo-<spel> öppnar ett spel som spelas själv (gamla #offline-länkar skickas hit)
// (samma vy som #online-<spel>, men utan skapa/gå med). Spelen och onlinelogiken är oförändrade.
function route() {
  var name = location.hash.replace(/^#/, "");
  if (/^offline(-|$)/.test(name)) { location.replace("#solo" + name.slice(7)); return; }   // gamla länkar
  var m = new RegExp("^(online|solo)-(" + GAMEKEYS + ")$").exec(name);
  var joinLink = false;
  try { joinLink = !!(m && m[1] === "online" && new URLSearchParams(location.search).get("join")); } catch (e) { /* ignore */ }
  var join = name === "online-ga-med" || joinLink;            // gamla delningslänkar (?join=KOD#online-<spel>) öppnar också "Gå med"
  var hub = name === "online";                                // Online: skapa match eller gå med
  var hs = name === "highscore";                              // High score: bästa resultat per spel
  var pv = name === "integritet";                             // Integritet: vad som sparas och hur man får det raderat
  var mode = name === "solo" ? "solo" : (name === "online-skapa" ? "online" : null);   // spelväljaren (svep)
  var view = join ? "online" : (m ? "online" : (mode || hub ? null : name));
  var active = views.indexOf(view) >= 0 && HID.indexOf(view) < 0 ? view : null;
  $("home").hidden = !!active;
  $("modes").hidden = !!(mode || hub || hs || pv); $("hub").hidden = !hub; $("gamesBox").hidden = !mode; $("hs").hidden = !hs; $("privacy").hidden = !pv;
  if (pv) window.dispatchEvent(new CustomEvent("fs-privacy"));
  if (hs) renderHS();
  $("home-lede").textContent = mode === "solo" ? "Solo: spela själv. Svep och välj spel." : (mode === "online" ? "Skapa match: du är värd och väljer spel. Svep och välj." : (hs ? "High score: bästa resultatet i varje spel." : pv ? "Vad som sparas om dig och hur du får det raderat." : hub ? "Online: skapa en match eller gå med i en." : "Hur vill ni spela?"));
  if (m && m[1] === "solo" && ONLINE_ONLY.indexOf(m[2]) >= 0) { location.replace("#solo"); return; }   // spel som bara finns online öppnas aldrig i Solo
  if (mode) {
    carDots.textContent = ""; carBuilt = false;   // antalet kort skiljer sig mellan Solo och online, så prickarna byggs om
    Array.prototype.forEach.call(document.querySelectorAll("#games a.game-card"), function (a) {
      a.hidden = (mode === "solo" && a.hasAttribute("data-online-only")) || (mode === "online" && a.hasAttribute("data-solo-only"));
      a.setAttribute("href", a.getAttribute("data-" + (mode === "solo" ? "off" : "on")));
      var e = a.querySelector(".game-meta .eyebrow"); if (e) e.textContent = a.getAttribute("data-m" + (mode === "solo" ? "off" : "on"));
    });
    $("gamesBack").setAttribute("href", mode === "online" ? "#online" : "#start");
    $("gamesBack").textContent = mode === "online" ? "\u2190 Skapa eller gå med" : "\u2190 Solo eller online";
  }
  views.forEach(function (v) { $("view-" + v).hidden = v !== active; });
  var back = join ? "#online" : (mode === "solo" || (m && m[1] === "solo") || name === "femmanalaget" || name === "tre-klubbar" || name === "karriarvagen" ? "#solo" : (m ? "#online-skapa" : "#online"));
  Array.prototype.forEach.call(document.querySelectorAll(".topbar .back"), function (a) { if (a.parentNode.parentNode.id !== "gamesBox" && a.parentNode.parentNode.id !== "hub" && a.parentNode.parentNode.id !== "hs") a.setAttribute("href", back); });
  $("view-online").classList.toggle("solo-only", !!m && m[1] === "solo");
  $("view-online").classList.toggle("local-only", !!m && m[1] === "solo" && (m[2] === "spelarkedjan" || m[2] === "topp10"));
  $("view-online").classList.toggle("join-only", join);
  $("view-online").classList.toggle("create-only", !!m && m[1] === "online" && !join);
  window.dispatchEvent(new CustomEvent("fs-route", { detail: { name: join ? "online-ga-med" : (m ? "online-" + m[2] : name) } }));
  if (m && m[1] === "solo") { var lede = $("ol-lede"); lede.textContent = lede.textContent.replace(/\s*(Du kan )?[Ss]pela själv eller skapa en onlinematch med upp till 8 spelare\./, "").trim(); }
  if (m && m[1] === "solo" && SOLO_LEDE[m[2]]) $("ol-lede").textContent = SOLO_LEDE[m[2]];
  if (m && m[1] === "online" && !join) { var l2 = $("ol-lede"); l2.textContent = l2.textContent.replace(/\s*(Du kan )?[Ss]pela själv eller skapa en onlinematch med upp till 8 spelare\./, "").trim(); }
  window.scrollTo(0, 0);
  if (mode) { $("games").scrollLeft = 0; carUpdate(); }
}
// ---- Svepbar spelväljare: scroll-snap i sidled, prickar, pilar (dator) och tangentbord
var carDots = $("carDots"), carBuilt = false;
function cards() { return Array.prototype.slice.call($("games").children).filter(function (c) { return !c.classList.contains("soon") && !c.hidden; }); }
function carIndex() {
  var box = $("games"), c = box.scrollLeft + box.clientWidth / 2, best = 0, bd = 1e9;
  cards().forEach(function (el, i) { var d = Math.abs(el.offsetLeft + el.offsetWidth / 2 - c); if (d < bd) { bd = d; best = i; } });
  return best;
}
function carGo(i) {
  var cs = cards(); i = Math.max(0, Math.min(cs.length - 1, i)); var box = $("games"), el = cs[i];
  box.scrollTo({ left: el.offsetLeft + el.offsetWidth / 2 - box.clientWidth / 2, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
}
function carUpdate() {
  var cs = cards(); if (!cs.length || $("gamesBox").hidden) return;
  if (!carBuilt) {
    carBuilt = true;
    cs.forEach(function (c, i) { var b = document.createElement("button"); b.type = "button"; b.setAttribute("aria-label", "Gå till spel " + (i + 1)); b.addEventListener("click", function () { carGo(i); }); carDots.appendChild(b); });
  }
  var cur = carIndex();
  cs.forEach(function (c, i) { c.classList.toggle("is-active", i === cur); });
  Array.prototype.forEach.call(carDots.children, function (b, i) { if (i === cur) b.setAttribute("aria-current", "true"); else b.removeAttribute("aria-current"); });
  $("carPrev").disabled = cur === 0; $("carNext").disabled = cur === cs.length - 1;
}
var carTick = false;
$("games").addEventListener("scroll", function () { if (carTick) return; carTick = true; requestAnimationFrame(function () { carTick = false; carUpdate(); }); }, { passive: true });
$("carPrev").addEventListener("click", function () { carGo(carIndex() - 1); });
$("carNext").addEventListener("click", function () { carGo(carIndex() + 1); });
$("games").addEventListener("keydown", function (e) {
  if (e.key === "ArrowRight") { e.preventDefault(); carGo(carIndex() + 1); } else if (e.key === "ArrowLeft") { e.preventDefault(); carGo(carIndex() - 1); }
});
window.addEventListener("resize", carUpdate);
window.addEventListener("hashchange", route);
route();

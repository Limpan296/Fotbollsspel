// Integritetssidan (#integritet): fyller i kontaktuppgifterna från settings.js, visar spelar-id, rensar lokalt sparad data och raderar konto.
var $ = function (id) { return document.getElementById(id); };
var CFG = window.FS_CONFIG || {};
var P = window.FS_PRIVACY || {};
// Bara sidans egna nycklar: localStorage delas med alla sidor på samma domän, så allt får inte rensas.
var OURS = /^(fs-|femmanalaget-|tre-klubbar-|karriarvagen-|vem-ar-jag-|hogre-lagre-|fyra-alternativ-|klubbkoll-|lagprocenten-|unika-|bokstavsjakten-|spelarkedjan-|topp10-|psyk-)|^sb-.*-auth-token/;

function fill() {
  Array.prototype.forEach.call(document.querySelectorAll("[data-priv]"), function (n) {
    var k = n.getAttribute("data-priv"), v = k === "mail" ? P.email : (k === "controller" ? P.controller : P.region);
    v = String(v || "");
    n.classList.toggle("todo", /^\[FYLL I/.test(v) || !v);
    if (!v) v = "[FYLL I i js/settings.js]";
    n.textContent = v;
    if (k === "mail" && !/^\[FYLL I/.test(v)) { n.setAttribute("href", "mailto:" + v); }
  });
}
function accountBox() {
  var u = window.FSAuth && FSAuth.user && FSAuth.user();
  $("privAcct").hidden = !u;
  if (u) {
    var m = u.user_metadata || {};
    $("privWho").textContent = String(m.name || m.full_name || u.email || "ditt konto");
  } else { $("privConfirm").hidden = true; $("privDel").hidden = false; }
}
function ownKeys(st) { var out = []; try { for (var i = 0; i < st.length; i++) { var k = st.key(i); if (OURS.test(k)) out.push(k); } } catch (e) { /* ignore */ } return out; }

$("privShowId").addEventListener("click", function () {
  var id = ""; try { id = window.FSH2H ? FSH2H.key() : ""; } catch (e) { /* ignore */ }
  $("privId").textContent = id ? "Ditt spelar-id: " + id + ". Skriv till oss med det om du vill att dina inbördes möten ska tas bort. Rensar du webbläsaren får du ett nytt id." : "Inget spelar-id kunde skapas i den här webbläsaren.";
});
$("privClear").addEventListener("click", function () {
  var n = 0;
  [localStorage, sessionStorage].forEach(function (st) { ownKeys(st).forEach(function (k) { try { st.removeItem(k); n++; } catch (e) { /* ignore */ } }); });
  $("privClearMsg").textContent = "Klart. " + n + " sparade värden togs bort från den här webbläsaren, och du loggas ut här. Det som redan finns hos oss raderas enligt Dina rättigheter ovan.";
  setTimeout(function () { location.reload(); }, 1800);
});
$("privDel").addEventListener("click", function () { $("privConfirm").hidden = false; $("privDel").hidden = true; $("privDelMsg").textContent = ""; });
$("privDelNo").addEventListener("click", function () { $("privConfirm").hidden = true; $("privDel").hidden = false; });
$("privDelYes").addEventListener("click", function () {
  if (!window.FSAuth || !FSAuth.deleteAccount) return;
  var yes = $("privDelYes"), no = $("privDelNo"); yes.disabled = true; no.disabled = true; $("privDelMsg").textContent = "Raderar …";
  FSAuth.deleteAccount().then(function (r) {
    yes.disabled = false; no.disabled = false;
    if (r && r.ok) { $("privConfirm").hidden = true; $("privDel").hidden = false; $("privDelMsg").textContent = "Ditt konto är raderat och du är utloggad."; }
    else { $("privDelMsg").textContent = "Kontot kunde inte raderas" + (r && r.error ? ": " + r.error : "") + ". Försök igen, eller skriv till oss så gör vi det."; }
  });
});
window.addEventListener("fs-privacy", function () { fill(); accountBox(); });
if (window.FSAuth && FSAuth.onChange) FSAuth.onChange(function () { accountBox(); });
else window.addEventListener("load", function () { if (window.FSAuth && FSAuth.onChange) FSAuth.onChange(accountBox); });
fill();

// Femmanalaget och delad data: klubblistor, uppslagning och toleranta namnsökning. Exponeras som window.FS.
var CLUBS = ["Manchester United","Manchester City","Liverpool","Chelsea","Arsenal","Tottenham Hotspur",
  "Newcastle United","Everton","West Ham United","Aston Villa","Leicester City","Leeds United",
  "Real Madrid","FC Barcelona","Atlético Madrid","Sevilla","Valencia","Villarreal","Real Sociedad","Athletic Bilbao","Real Betis",
  "Juventus","AC Milan","Inter","Napoli","AS Roma","Lazio","Atalanta","Fiorentina",
  "Bayern München","Borussia Dortmund","Bayer Leverkusen","RB Leipzig","Schalke 04","VfL Wolfsburg","Borussia Mönchengladbach","Eintracht Frankfurt","Werder Bremen",
  "Paris Saint-Germain","Olympique de Marseille","Olympique Lyonnais","AS Monaco","Lille",
  "Ajax","Benfica","FC Porto"];
// Fler klubbar (nivå 3) så att lottningen blir mer utspridd. Nivå 1 = storklubbar, nivå 2 = övriga stora klubbar, nivå 3 = fler välkända klubbar.
var EXTRA_CLUBS = ["Southampton", "Fulham", "Brighton & Hove Albion", "Crystal Palace", "Wolverhampton Wanderers", "AFC Bournemouth", "Nottingham Forest", "West Bromwich Albion", "Sunderland", "Stoke City", "Burnley", "Watford", "Blackburn Rovers", "Brentford", "Celtic", "Rangers", "Celta Vigo", "Espanyol", "Getafe", "Mallorca", "Málaga", "Deportivo La Coruña", "Real Zaragoza", "Girona", "Torino", "Sampdoria", "Udinese", "Bologna", "Genoa", "Parma", "Cagliari", "Empoli", "Sassuolo", "Palermo", "Hoffenheim", "VfB Stuttgart", "Hertha BSC", "Hamburger SV", "Mainz 05", "OGC Nice", "Stade Rennais", "Saint-Étienne", "RC Lens", "Bordeaux", "Nantes", "Sporting CP", "SC Braga", "PSV Eindhoven", "Feyenoord", "Galatasaray", "Fenerbahçe", "Beşiktaş", "Anderlecht", "Dinamo Zagreb", "Shakhtar Donetsk"];
var ELITE_IDS = [985,281,31,631,11,148,418,131,13,506,5,46,12,27,16,583,610,294,720,6195,244,1041];
var COUNTRY = {"Manchester United":"EN","Manchester City":"EN","Liverpool":"EN","Chelsea":"EN","Arsenal":"EN","Tottenham Hotspur":"EN",
  "Newcastle United":"EN","Everton":"EN","West Ham United":"EN","Aston Villa":"EN","Leicester City":"EN","Leeds United":"EN",
  "Real Madrid":"ES","FC Barcelona":"ES","Atlético Madrid":"ES","Sevilla":"ES","Valencia":"ES","Villarreal":"ES","Real Sociedad":"ES","Athletic Bilbao":"ES","Real Betis":"ES",
  "Juventus":"IT","AC Milan":"IT","Inter":"IT","Napoli":"IT","AS Roma":"IT","Lazio":"IT","Atalanta":"IT","Fiorentina":"IT",
  "Bayern München":"DE","Borussia Dortmund":"DE","Bayer Leverkusen":"DE","RB Leipzig":"DE","Schalke 04":"DE","VfL Wolfsburg":"DE","Borussia Mönchengladbach":"DE","Eintracht Frankfurt":"DE","Werder Bremen":"DE",
  "Paris Saint-Germain":"FR","Olympique de Marseille":"FR","Olympique Lyonnais":"FR","AS Monaco":"FR","Lille":"FR",
  "Ajax":"NL","Benfica":"PT","FC Porto":"PT",
  "Southampton":"EN","Fulham":"EN","Brighton & Hove Albion":"EN","Crystal Palace":"EN","Wolverhampton Wanderers":"EN","AFC Bournemouth":"EN","Nottingham Forest":"EN","West Bromwich Albion":"EN","Sunderland":"EN","Stoke City":"EN","Burnley":"EN","Watford":"EN","Blackburn Rovers":"EN","Brentford":"EN","Celtic":"SC","Rangers":"SC","Celta Vigo":"ES","Espanyol":"ES","Getafe":"ES","Mallorca":"ES","Málaga":"ES","Deportivo La Coruña":"ES","Real Zaragoza":"ES","Girona":"ES","Torino":"IT","Sampdoria":"IT","Udinese":"IT","Bologna":"IT","Genoa":"IT","Parma":"IT","Cagliari":"IT","Empoli":"IT","Sassuolo":"IT","Palermo":"IT","Hoffenheim":"DE","VfB Stuttgart":"DE","Hertha BSC":"DE","Hamburger SV":"DE","Mainz 05":"DE","OGC Nice":"FR","Stade Rennais":"FR","Saint-Étienne":"FR","RC Lens":"FR","Bordeaux":"FR","Nantes":"FR","Sporting CP":"PT","SC Braga":"PT","PSV Eindhoven":"NL","Feyenoord":"NL","Galatasaray":"TR","Fenerbahçe":"TR","Beşiktaş":"TR","Anderlecht":"BE","Dinamo Zagreb":"HR","Shakhtar Donetsk":"UA"};
var QUESTION_MS = 30000;
var SLOTS = [
  { x: 180, y: 440 },
  { x: 95,  y: 335 },
  { x: 265, y: 335 },
  { x: 180, y: 225 },
  { x: 180, y: 105 }
];
var NS = "http://www.w3.org/2000/svg";
var $ = function (id) { return document.getElementById(id); };
var state = { phase: "mode", players: [], cur: 0, sel: 0, busy: false, mode: "klubbar" };
var savedNames = [];

/* ---------- Lägen i Femmanalaget ----------
   Fler lägen läggs till här: ett objekt i FEM_MODES och ett id i FEM_ORDER. Lägesväljaren, beskrivningen, poängen,
   enheten ("lag", "mål"), rekordnyckeln och onlineläget bygger på registret.
     name, desc     visas i lägesväljaren (desc också i startvyn)
     lede, hint     text under rubriken och under klubbnamnet
     unit(n)        enhet för n poäng, t.ex. "3 lag"
     pts(a)         poäng för ett giltigt svar a ({id,name,clubs}); får läsa data som load() hämtat
     load()         valfri: returnerar ett Promise som hämtar extra data (i onlineläget läses det in hos alla)
     recGame        spelnyckel för rekord (SQL-funktionen submit_result måste känna igen den, se rekord.sql)
     best           localStorage-nyckel för "ditt bästa hittills"
     maxPick        högsta poäng per spelare som onlinevärden godtar */
var FLAT = {};   // inlästa tabeller: filnamn -> {spelar-id: värde}
function loadFlat(file, key) {
  var e = FLAT[file] || (FLAT[file] = { map: null, p: null });
  if (e.map) return Promise.resolve(e.map);
  if (!e.p) e.p = fetch("data/" + file).then(function (r) {
    if (!r.ok) throw new Error("http " + r.status);
    return r.json();
  }).then(function (d) {
    var m = {}, g = d[key] || [];
    for (var i = 0; i + 1 < g.length; i += 2) m[g[i]] = g[i + 1];
    e.map = m; return m;
  }).catch(function (er) { e.p = null; throw er; });
  return e.p;
}
function flatOf(file, id) { var e = FLAT[file]; return (e && e.map && e.map[id]) || 0; }
function loadGoals() { return loadFlat("mal.json", "goals"); }
function goalsOf(id) { return flatOf("mal.json", id); }
function loadHeights() { return loadFlat("langd.json", "cm"); }
function heightOf(id) { return flatOf("langd.json", id); }
var FEM_MODES = {
  klubbar: {
    id: "klubbar", name: "Klubbar",
    desc: "Du får en klubb i taget. Skriv en spelare som har spelat i klubben och få ett poäng för varje seniorklubb spelaren har representerat. Spelare som har bytt klubb många gånger ger mest.",
    lede: "Bygg ett lag med fem spelare. Varje runda visas en storklubb. Skriv en spelare som har spelat i den klubbens A-lag och få ett poäng för varje seniorklubb spelaren har representerat. Du har 30 sekunder på dig per klubb. Flest poäng efter fem spelare vinner.",
    hint: "Spelaren ska ha spelat i A-laget i den här klubben. Stavfel gör inget.",
    word: "poäng", rule: "Du får ett poäng för varje klubb spelaren har representerat.",
    unit: function (n) { return n + " lag"; },
    pts: function (a) { return a.clubs.length; },
    onlineHint: "", load: null, recGame: "femmanalaget", best: "femmanalaget-best", maxPick: 40
  },
  mal: {
    id: "mal", name: "Antal mål",
    desc: "Du får en klubb i taget. Skriv en spelare som har spelat i klubben och få lika många poäng som spelaren har gjort mål i sin karriär, för alla klubbar tillsammans. Mål räknas för klubblag från säsongen 2000/01 och framåt.",
    lede: "Bygg ett lag med fem spelare. Varje runda visas en storklubb. Skriv en spelare som har spelat i den klubbens A-lag och få ett poäng för varje mål spelaren har gjort för sina klubbar. Du har 30 sekunder på dig per klubb. Flest mål efter fem spelare vinner.",
    hint: "Spelaren ska ha spelat i A-laget i den här klubben. Alla mål i alla klubbar räknas, från säsongen 2000/01.",
    word: "mål", rule: "Du får ett poäng för varje mål spelaren har gjort för sina klubbar.",
    unit: function (n) { return n + " mål"; },
    pts: function (a) { return goalsOf(a.id); },
    onlineHint: "Du får ett poäng för varje mål spelaren har gjort för sina klubbar, alla klubbar och tävlingar från säsongen 2000/01.", load: loadGoals, recGame: "femmanalaget-mal", best: "femmanalaget-best-mal", maxPick: 1000
  }
};
FEM_MODES.langd = {
  id: "langd", name: "Längd",
  desc: "Du får en klubb i taget. Skriv en spelare som har spelat i klubben och få lika många poäng som spelaren är lång i centimeter. Längre spelare ger fler poäng. Spelare utan registrerad längd ger 0.",
  lede: "Bygg ett lag med fem spelare. Varje runda visas en storklubb. Skriv en spelare som har spelat i den klubbens A-lag och få ett poäng för varje centimeter spelaren är lång. Du har 30 sekunder på dig per klubb. Flest centimeter efter fem spelare vinner.",
  hint: "Spelaren ska ha spelat i A-laget i den här klubben. Längre spelare ger fler poäng.",
  word: "cm", rule: "Du får ett poäng för varje centimeter spelaren är lång.",
  unit: function (n) { return n + " cm"; },
  pts: function (a) { return heightOf(a.id); },
  missing: function (a) { var e = FLAT["langd.json"]; return !!(e && e.map && !e.map[a.id]); },   // spelare utan registrerad längd räknas inte, man får gissa igen
  missingMsg: function (n) { return "Längd saknas för " + n + ". Försök med någon annan spelare."; },
  onlineHint: "Du får ett poäng för varje centimeter spelaren är lång. Längre spelare ger fler poäng.",
  load: loadHeights, recGame: "femmanalaget-langd", best: "femmanalaget-best-langd", maxPick: 215
};
var FEM_ORDER = ["klubbar", "mal", "langd"];
function modeDef() { return FEM_MODES[state.mode] || FEM_MODES.klubbar; }

function norm(s) {
  return String(s).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "")
    .replace(/\b(fc|cf|afc|ac|as|sc|sv|fk|if|cd|ud|rc|ssc|vfl|vfb|1\.|club|de|the)\b/g, "")
    .replace(/[^a-z0-9]+/g, "");
}
function tot(p) { return p.picks.reduce(function (s, x) { return s + (x.pts || 0); }, 0); }
function lag(n) { return modeDef().unit(n); }
function clear(n) { n.textContent = ""; }
function el(tag, cls, text) {
  var n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
}
function setMsg(text, cls) {
  var m = $("msg"); m.textContent = text; m.className = "msg" + (cls ? " " + cls : "");
}
function shuffle(a) {
  a = a.slice();
  for (var i = a.length - 1; i > 0; i--) {
    var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t;
  }
  return a;
}

/* ---------- Inställningar ---------- */
function storedName() { try { return localStorage.getItem("fs-name") || ""; } catch (e) { return ""; } }   // samma namn som i onlinespelen
function rememberName(n) { if (n && n !== "Du") { try { localStorage.setItem("fs-name", n); } catch (e) { /* ignore */ } } }
// Solo: alltid en spelare (valet av antal spelare är dolt i sidan).
function buildCount() {
  var s = $("count"), o = document.createElement("option"); o.value = 1; o.textContent = 1; s.appendChild(o);
  s.value = "1";
}
function buildNames() {
  var n = parseInt($("count").value, 10) || 1;
  var box = $("names");
  var old = [];
  Array.prototype.forEach.call(box.querySelectorAll("input"), function (inp) { old.push(inp.value); });
  clear(box);
  $("modeBox").hidden = n < 2;
  for (var i = 0; i < n; i++) {
    var wrap = el("div", "name-field");
    var lab = el("label", null, n === 1 ? "Ditt namn" : "Namn, spelare " + (i + 1));
    lab.setAttribute("for", "name" + i);
    var inp = document.createElement("input");
    inp.type = "text"; inp.id = "name" + i; inp.maxLength = 24; inp.autocomplete = "off";
    inp.placeholder = "Ditt namn";
    inp.value = old[i] ? old[i] : (savedNames[i] || storedName());
    wrap.appendChild(lab); wrap.appendChild(inp); box.appendChild(wrap);
  }
}
function readNames() {
  var out = [];
  var n = parseInt($("count").value, 10) || 1;
  for (var i = 0; i < n; i++) {
    var v = ($("name" + i).value || "").trim();
    out.push(v || "Du");
  }
  return out;
}

// Väljer fem klubbar: viktat slumpurval som undvikit klubbar från senaste omgångarna
// och klubbar som redan delats ut i den här omgången, med högst två klubbar per land.
function readRecent() {
  try { var r = JSON.parse(localStorage.getItem("femmanalaget-recent") || "[]"); return Array.isArray(r) ? r : []; } catch (e) { return []; }
}
function writeRecent(list) {
  try { localStorage.setItem("femmanalaget-recent", JSON.stringify(list.slice(0, 120))); } catch (e) { /* ignore */ }
}
// Lottar n klubbar. Först slumpas en nivå (storklubb / stor klubb / fler välkända klubbar, olika sannolikhet per spel), sedan en klubb
// på den nivån. Klubbar som delats ut nyligen (recent, med upprepningar) och i den här omgången (use) får mycket lägre vikt,
// och högst två klubbar per land i samma lottning.
var TIER_FEM = [0.45, 0.40, 0.15], TIER_TRE = [0.45, 0.45, 0.10];
var FRESH_H = 80;   // så många lottade klubbar bakåt räknas en klubb som "nyligen använd" (vikten växer gradvis från nästan 0 till 1)
function freshness(age) { return age == null ? 1 : Math.max(0.03, Math.pow(Math.min(1, (age + 1) / FRESH_H), 1.5)); }
function pickFive(use, recent, n, probs) {
  n = n || 5; probs = probs || TIER_FEM;
  var out = [], perCountry = {}, age = {};
  recent.forEach(function (c, i) { if (age[c] == null) age[c] = i; });   // 0 = lottades senast
  while (out.length < n) {
    var r = Math.random(), t = r < probs[0] ? 1 : (r < probs[0] + probs[1] ? 2 : 3);
    var free = function (c) { return out.indexOf(c) < 0 && (perCountry[COUNTRY[c]] || 0) < 2; };
    var cand = CLUBS.filter(function (c) { return TIER[c] === t && free(c); });
    if (!cand.length) cand = CLUBS.filter(free);
    if (!cand.length) cand = CLUBS.filter(function (c) { return out.indexOf(c) < 0; });
    var w = cand.map(function (c) { return freshness(age[c]) / (1 + 4 * (use[c] || 0)); });
    var x = Math.random() * w.reduce(function (a, b) { return a + b; }, 0), k = 0;
    while (k < cand.length - 1 && x >= w[k]) { x -= w[k]; k++; }
    out.push(cand[k]); perCountry[COUNTRY[cand[k]]] = (perCountry[COUNTRY[cand[k]]] || 0) + 1;
  }
  return out;
}
// Delas med onlineläget: lottar klubbar med samma minne av senaste omgångar som offline (värdens webbläsare).
function dealFive(n) {
  var recent = readRecent(), out = pickFive({}, recent, n);
  writeRecent(out.concat(recent.filter(function (c) { return out.indexOf(c) < 0; })));
  return out;
}

/* ---------- Timer ---------- */
var timerId = null, deadline = 0;
function stopTimer() { if (timerId) { clearInterval(timerId); timerId = null; } if (window.FSSfx) FSSfx.reset(); }
function drawTimer() {
  var left = Math.max(0, deadline - Date.now());
  $("timerFill").style.width = (left / QUESTION_MS * 100) + "%";
  $("timerNum").textContent = String(Math.ceil(left / 1000));
  $("timer").classList.toggle("low", left <= 10000);
  if (window.FSSfx && !state.timerOff) FSSfx.tick(left, true);   // tickar de sista 10 s, visselpipa när tiden tar slut
  return left;
}
function startTimer() {
  stopTimer();
  if (state.phase !== "play") return;
  $("timer").hidden = !!state.timerOff; $("skip").hidden = !state.timerOff;
  if (state.timerOff) return;   // utan timer: ingen tidsgräns, man kan hoppa över
  deadline = Date.now() + QUESTION_MS;
  drawTimer();
  timerId = setInterval(function () { if (drawTimer() <= 0) onTimeout(); }, 100);
}
function onTimeout(skipped) {
  stopTimer();
  var me = state.players[state.cur];
  if (state.phase !== "play" || !me) return;
  me.picks.push({ id: null, name: skipped ? "Hoppade över" : "Tiden gick ut", clubs: [], pts: 0, club: me.clubs[me.picks.length] });
  $("player").value = "";
  if (me.picks.length >= 5) finishTeam();
  show(); renderAll(); startTimer();
  if (state.phase === "play") { setMsg(skipped ? "Hoppade över. Nästa klubb." : "Tiden gick ut. Nästa klubb.", "err"); $("player").focus({ preventScroll: true }); } else setMsg("", "");
}
$("skip").addEventListener("click", function () { if (state.timerOff && state.phase === "play") onTimeout(true); });

// Spelare (efter spelar-ID) som varje deltagare redan har använt i tidigare omgångar med samma grupp.
// Nollställs när man startar med nya spelare. Varje deltagare har sin egen lista.
var usedBy = {};
function usedKey(name) { return String(name).trim().toLowerCase(); }

function startGame(names, keepHistory) {
  if (!keepHistory) usedBy = {};
  rememberName(names[0]);
  savedNames = names.slice();
  var recent = readRecent(), use = {}, dealt = [];
  var own = names.length > 1 && $("clubmode").value === "own";
  var shared = own ? null : pickFive(use, recent);
  state.players = names.map(function (n) {
    var cl = own ? pickFive(use, recent) : shared;
    cl.forEach(function (c) { use[c] = (use[c] || 0) + 1; if (dealt.indexOf(c) < 0) dealt.push(c); });
    return { name: n, picks: [], clubs: cl, prior: (usedBy[usedKey(n)] || []).slice() };
  });
  writeRecent(dealt.concat(recent.filter(function (c) { return dealt.indexOf(c) < 0; })));
  state.timerOff = $("timerMode").value === "off";
  state.cur = 0; state.sel = 0; state.phase = "play"; state.busy = false;
  $("player").value = ""; setMsg("", "");
  // Spelvyn byts in direkt under avsparkens heltäckande lager, så att "Ny omgång" aldrig blinkar fram när lagret tonar ut. Timern startar först efter avsparken.
  stopTimer(); $("timer").hidden = true; $("skip").hidden = true;
  show(); renderAll();
  var begin = function () { startTimer(); $("player").focus({ preventScroll: true }); };
  if (window.FSKick) FSKick.play(begin); else begin();
}

$("count").addEventListener("change", buildNames);
window.addEventListener("fs-route", function (e) { if (e.detail && e.detail.name === "femmanalaget") buildNames(); });   // fyller i sparat namn, till exempel efter inloggning
$("start").addEventListener("click", function () { startGame(readNames()); });
$("again").addEventListener("click", function () { startGame(state.players.map(function (p) { return p.name; }), true); });
$("fresh").addEventListener("click", function () {
  state.phase = "setup"; applyMode(); show();
  $("count").value = "1";
  buildNames();
});
$("next").addEventListener("click", function () {
  state.cur += 1; state.phase = "play";
  $("player").value = ""; setMsg("", "");
  show(); renderAll(); startTimer();
  $("player").focus({ preventScroll: true });
});

/* ---------- Uppslagning (data från github.com/salimt/football-datasets) ---------- */
// Transfermarkt-ID för de 20 quizklubbarna.
var CLUB_IDS = {"Manchester United":985,"Manchester City":281,"Liverpool":31,"Chelsea":631,"Arsenal":11,"Tottenham Hotspur":148,
  "Newcastle United":762,"Everton":29,"West Ham United":379,"Aston Villa":405,"Leicester City":1003,"Leeds United":399,
  "Real Madrid":418,"FC Barcelona":131,"Atlético Madrid":13,"Sevilla":368,"Valencia":1049,"Villarreal":1050,"Real Sociedad":681,"Athletic Bilbao":621,"Real Betis":150,
  "Juventus":506,"AC Milan":5,"Inter":46,"Napoli":6195,"AS Roma":12,"Lazio":398,"Atalanta":800,"Fiorentina":430,
  "Bayern München":27,"Borussia Dortmund":16,"Bayer Leverkusen":15,"RB Leipzig":23826,"Schalke 04":33,"VfL Wolfsburg":82,"Borussia Mönchengladbach":18,"Eintracht Frankfurt":24,"Werder Bremen":86,
  "Paris Saint-Germain":583,"Olympique de Marseille":244,"Olympique Lyonnais":1041,"AS Monaco":162,"Lille":1082,
  "Ajax":610,"Benfica":294,"FC Porto":720,
  "Southampton":180,"Fulham":931,"Brighton & Hove Albion":1237,"Crystal Palace":873,"Wolverhampton Wanderers":543,"AFC Bournemouth":989,"Nottingham Forest":703,"West Bromwich Albion":984,"Sunderland":289,"Stoke City":512,"Burnley":1132,"Watford":1010,"Blackburn Rovers":164,"Brentford":1148,"Celtic":371,"Rangers":124,"Celta Vigo":940,"Espanyol":714,"Getafe":3709,"Mallorca":237,"Málaga":1084,"Deportivo La Coruña":897,"Real Zaragoza":142,"Girona":12321,"Torino":416,"Sampdoria":1038,"Udinese":410,"Bologna":1025,"Genoa":252,"Parma":130,"Cagliari":1390,"Empoli":749,"Sassuolo":6574,"Palermo":458,"Hoffenheim":533,"VfB Stuttgart":79,"Hertha BSC":44,"Hamburger SV":41,"Mainz 05":39,"OGC Nice":417,"Stade Rennais":273,"Saint-Étienne":618,"RC Lens":826,"Bordeaux":40,"Nantes":995,"Sporting CP":336,"SC Braga":1075,"PSV Eindhoven":383,"Feyenoord":234,"Galatasaray":141,"Fenerbahçe":36,"Beşiktaş":114,"Anderlecht":58,"Dinamo Zagreb":419,"Shakhtar Donetsk":660};
var TIER = {};
CLUBS.forEach(function (c) { TIER[c] = ELITE_IDS.indexOf(CLUB_IDS[c]) >= 0 ? 1 : 2; });
EXTRA_CLUBS.forEach(function (c) { CLUBS.push(c); TIER[c] = 3; });
var DB = null;          // { players, clubNames, quizIdx, byClub, nn }
var THR = 0.75;

function loadData() {
  return fetch("data/players.json").then(function (r) {
    if (!r.ok) throw new Error("http " + r.status);
    return r.json();
  }).then(function (d) {
    var idxById = {};
    d.clubIds.forEach(function (id, i) { idxById[id] = i; });
    var quizIdx = {}, byClub = {};
    CLUBS.forEach(function (name) {
      var i = idxById[CLUB_IDS[name]];
      if (i == null) return;
      quizIdx[name] = i; byClub[i] = [];
      d.clubNames[i] = name; // visningsnamn som i spelet
    });
    d.players.forEach(function (p, pi) {
      p[2].forEach(function (ci) { if (byClub[ci]) byClub[ci].push(pi); });
    });
    DB = { players: d.players, clubNames: d.clubNames, quizIdx: quizIdx, byClub: byClub, nn: new Array(d.players.length) };
  });
}

function tokens(s) {
  return String(s).toLowerCase().replace(/ß/g, "ss").replace(/æ/g, "ae").replace(/œ/g, "oe")
    .replace(/ø/g, "o").replace(/đ/g, "d").replace(/ł/g, "l").replace(/ð/g, "d").replace(/þ/g, "th")
    .normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, " ").trim()
    .split(" ").filter(Boolean);
}
// Redigeringsavstånd med transpositioner (osa); returnerar max+1 om avståndet överstiger max.
function dist(a, b, max) {
  var la = a.length, lb = b.length;
  if (Math.abs(la - lb) > max) return max + 1;
  var p2 = new Array(lb + 1), p1 = new Array(lb + 1), c = new Array(lb + 1), i, j;
  for (j = 0; j <= lb; j++) p1[j] = j;
  for (i = 1; i <= la; i++) {
    c[0] = i; var rowMin = i;
    for (j = 1; j <= lb; j++) {
      var cost = a.charCodeAt(i - 1) === b.charCodeAt(j - 1) ? 0 : 1;
      var v = Math.min(p1[j] + 1, c[j - 1] + 1, p1[j - 1] + cost);
      if (i > 1 && j > 1 && a.charCodeAt(i - 1) === b.charCodeAt(j - 2) && a.charCodeAt(i - 2) === b.charCodeAt(j - 1)) v = Math.min(v, p2[j - 2] + 1);
      c[j] = v; if (v < rowMin) rowMin = v;
    }
    if (rowMin > max) return max + 1;
    var t = p2; p2 = p1; p1 = c; c = t;
  }
  return p1[lb];
}
function sim(a, b) {
  if (a === b) return 1;
  var m = Math.max(a.length, b.length);
  var d = dist(a, b, Math.ceil(m * 0.34));
  return Math.max(0, 1 - d / m);
}
function scorePlayer(qt, qf, pi) {
  var nt = DB.nn[pi];
  if (!nt) { nt = DB.nn[pi] = tokens(DB.players[pi][1]); nt.full = nt.join(" "); }
  var full = sim(qf, nt.full);
  var sum = 0, worst = 1;
  for (var i = 0; i < qt.length; i++) {
    var best = 0;
    for (var j = 0; j < nt.length; j++) {
      var s = sim(qt[i], nt[j]);
      // Förkortningar och smeknamn ("Mo Salah", "C Ronaldo") när fler namndelar anges.
      if (s < 0.8 && (qt.length > 1 || qt[i].length >= 4) && nt[j].indexOf(qt[i]) === 0) s = 0.8;
      if (s > best) best = s;
    }
    sum += best; if (best < worst) worst = best;
  }
  // Flera namndelar: varje del måste stämma hyfsat (rätt förnamn men fel efternamn räcker inte).
  var tok = (qt.length > 1 && worst < 0.6) ? 0 : sum / qt.length - 0.02 * Math.max(0, nt.length - qt.length);
  return Math.max(full, tok);
}
// Enordssvar ("José", "Gomez") får inte vara en chansning. Ett enda ord godkänns bara om det pekar ut en spelare tydligt:
//  * spelaren har ett enda namn (Neymar, Kaká), eller
//  * ordet finns i högst två spelares namn i datan (Zlatan, Mbappé, Haaland), eller
//  * ordet är inte generellt (högst 70 spelare) och spelaren är tydligt mest känd av dem som har det (Kane, Rooney, Salah).
// Annars krävs förnamn + efternamn. Gäller bara när man skriver ett ord; stavfel och smeknamn tolereras som förut.
var NAME_COMMON_MAX = 70, NAME_DOMINANCE = 1.6, NAME_MIN_FAME = 40;
function nameTokens(pi) {
  var nt = DB.nn[pi];
  if (!nt) { nt = DB.nn[pi] = tokens(DB.players[pi][1]); nt.full = nt.join(" "); }
  return nt;
}
function fameOf(pi) { return DB.players[pi][3] || 0; }
function tokIndex() {
  if (DB.tok) return DB.tok;
  var m = {};
  for (var i = 0; i < DB.players.length; i++) {
    var nt = nameTokens(i), f = fameOf(i), seen = {};
    for (var j = 0; j < nt.length; j++) {
      var t = nt[j]; if (seen[t]) continue; seen[t] = 1;
      var e = m[t] || (m[t] = { n: 0, top: -1, f1: -1, f2: -1 });
      e.n++;
      if (f > e.f1) { e.f2 = e.f1; e.f1 = f; e.top = i; } else if (f > e.f2) e.f2 = f;
    }
  }
  return (DB.tok = m);
}
function singleOk(pi, word) {
  var nt = nameTokens(pi);
  if (nt.length <= 1) return true;
  var mt = nt[0], bs = -1;
  for (var j = 0; j < nt.length; j++) {
    var s = sim(word, nt[j]);
    if (s < 0.8 && word.length >= 4 && nt[j].indexOf(word) === 0) s = 0.8;
    if (s > bs) { bs = s; mt = nt[j]; }
  }
  var e = tokIndex()[mt];
  if (!e || e.n <= 2) return true;
  if (e.n > NAME_COMMON_MAX) return false;
  var f = fameOf(pi), other = e.top === pi ? e.f2 : e.f1;
  return f >= NAME_MIN_FAME && f >= NAME_DOMINANCE * other;
}
// Bästa träffen bland kandidaterna; vid nästan lika bra träffar vinner den mest kända spelaren.
// vague: true när bara ett för vagt enordssvar matchade (då ska användaren skriva fullständigt namn).
function bestMatch(qt, qf, list) {
  var scores = [], top = 0, i, s;
  for (i = 0; i < list.length; i++) {
    s = scorePlayer(qt, qf, list[i]); scores.push(s); if (s > top) top = s;
  }
  if (top < THR) return { score: top, pi: -1 };
  var vague = false;
  for (i = 0; i < list.length; i++) if (scores[i] >= top - 0.03) {
    if (qt.length === 1 && !singleOk(list[i], qt[0])) { vague = true; continue; }
    return { score: top, pi: list[i] };
  }
  return { score: top, pi: -1, vague: vague };
}
function nfMsg(input, vague) {
  return vague ? "\"" + input + "\" är för vagt, det finns flera spelare med det namnet. Skriv förnamn och efternamn."
               : "Hittade ingen spelare som matchar \"" + input + "\". Försök igen.";
}
function allIdx() {
  if (!DB.all) { DB.all = []; for (var i = 0; i < DB.players.length; i++) DB.all.push(i); }
  return DB.all;
}

// Svarar { found, id, name, played, clubs } som tidigare, men från datasetet.
function lookup(input, club) {
  var qt = tokens(input), qf = qt.join(" ");
  if (!qf) return { found: false };
  var ci = DB.quizIdx[club];
  var inClub = bestMatch(qt, qf, DB.byClub[ci] || []), any = null;
  var hit = inClub;
  if (inClub.score < 0.95) {
    any = bestMatch(qt, qf, allIdx());
    if (any.pi >= 0 && (inClub.pi < 0 || any.score > inClub.score + 0.1)) hit = any;
  }
  if (hit.pi < 0) return { found: false, vague: !!(inClub.vague || (any && any.vague)) };
  var p = DB.players[hit.pi];
  return {
    found: true, id: p[0], name: p[1],
    played: p[2].indexOf(ci) >= 0,
    clubs: p[2].map(function (c) { return DB.clubNames[c]; })
  };
}

$("form").addEventListener("submit", function (e) {
  e.preventDefault();
  var me = state.players[state.cur];
  if (state.phase !== "play" || state.busy || !me || me.picks.length >= 5) return;
  var input = $("player").value.trim();
  if (!input) return;
  if (!DB) { setMsg("Spelardatan laddas fortfarande. Försök igen om en stund.", "busy"); return; }
  var club = me.clubs[me.picks.length];
  var a = lookup(input, club);
  if (!a.found) { setMsg(nfMsg(input, a.vague), "err"); if (window.FSSfx) FSSfx.buzz(); return; }
  if (me.picks.some(function (p) { return p.id === a.id; })) { setMsg(a.name + " är redan i ditt lag. Välj någon annan.", "err"); if (window.FSSfx) FSSfx.buzz(); return; }
  if (me.prior.indexOf(a.id) >= 0) { setMsg(a.name + " har du använt i en tidigare omgång. Välj någon annan.", "err"); if (window.FSSfx) FSSfx.buzz(); return; }
  if (!a.played) { setMsg(a.name + " har inte spelat i " + club + "s A-lag. Försök med någon annan.", "err"); if (window.FSSfx) FSSfx.buzz(); return; }
  if (modeDef().missing && modeDef().missing(a)) { setMsg(modeDef().missingMsg(a.name), "err"); if (window.FSSfx) FSSfx.buzz(); return; }
  if (window.FSSfx) FSSfx.ding();
  me.picks.push({ id: a.id, name: a.name, clubs: a.clubs, pts: modeDef().pts(a), club: club });
  (usedBy[usedKey(me.name)] = usedBy[usedKey(me.name)] || []).push(a.id);
  $("player").value = ""; setMsg("", "");
  if (me.picks.length >= 5) finishTeam();
  show(); renderAll(); startTimer();
  if (state.phase === "play") $("player").focus({ preventScroll: true });
});

function finishTeam() {
  if (state.cur >= state.players.length - 1) {
    state.phase = "results";
    var best = 0, bi = 0;
    state.players.forEach(function (p, i) { if (tot(p) > best) { best = tot(p); bi = i; } });
    state.sel = bi;
    try {
      var bk = modeDef().best;
      var prev = parseInt(localStorage.getItem(bk) || "0", 10) || 0;
      if (best > prev) localStorage.setItem(bk, String(best));
    } catch (e) { /* ignore */ }
  } else {
    state.phase = "between";
  }
}

/* ---------- Vyer ---------- */
function show() {
  var ph = state.phase;
  if (ph !== "play") stopTimer();
  $("modePick").hidden = ph !== "mode";
  $("setup").hidden = ph !== "setup";
  $("game").hidden = ph === "setup" || ph === "mode";
  $("playBox").hidden = ph !== "play";
  $("betweenBox").hidden = ph !== "between";
  $("resultsBox").hidden = ph !== "results";
}

function ranking() {
  return state.players.map(function (p, i) { return { i: i, p: p, t: tot(p) }; })
    .sort(function (a, b) { return b.t - a.t || a.i - b.i; });
}
function boardRows(ol, rows, selectable) {
  clear(ol);
  var topScore = rows.length ? rows[0].t : 0;
  var rank = 0, last = null;
  rows.forEach(function (r, idx) {
    if (r.t !== last) { rank = idx + 1; last = r.t; }
    var li = document.createElement("li");
    var b = el("button", "rowbtn" + (r.t === topScore && selectable ? " top" : ""));
    b.type = "button";
    b.appendChild(el("span", "rank", String(rank)));
    b.appendChild(el("span", "rname", r.p.name));
    b.appendChild(el("span", "rscore", String(r.t)));
    if (selectable) {
      b.setAttribute("aria-pressed", state.sel === r.i ? "true" : "false");
      b.addEventListener("click", function () { state.sel = r.i; renderAll(); });
    } else {
      b.disabled = true; b.style.cursor = "default"; b.style.opacity = "1";
    }
    li.appendChild(b); ol.appendChild(li);
  });
}

function shown() { return state.players[state.phase === "results" ? state.sel : state.cur]; }

function renderAll() {
  var ph = state.phase;
  var p = shown();
  if (!p) return;

  if (ph === "play") {
    var n = p.picks.length;
    var multi = state.players.length > 1;
    $("roundLabel").textContent = (multi ? p.name + " · " : "") + "spelare " + Math.min(n + 1, 5) + " av 5";
    $("clubName").textContent = p.clubs[Math.min(n, 4)];
  }

  if (ph === "between") {
    var next = state.players[state.cur + 1];
    $("betweenScore").textContent = p.name + ": " + tot(p) + (" " + modeDef().word);
    $("betweenText").textContent = "Lämna över enheten till " + next.name + ".";
    $("next").textContent = "Nästa: " + next.name;
    boardRows($("standings"), ranking(), false);
  }

  if (ph === "results") {
    var rows = ranking();
    var topScore = rows[0].t;
    var winners = rows.filter(function (r) { return r.t === topScore; });
    if (state.players.length === 1) {
      $("winner").textContent = topScore + (" " + modeDef().word);
      var b = null;
      try { b = parseInt(localStorage.getItem(modeDef().best) || "0", 10) || 0; } catch (e) { b = null; }
      $("winnerNote").textContent = b ? "Ditt bästa hittills: " + b : "";
    } else if (winners.length === 1) {
      $("winner").textContent = winners[0].p.name + " vinner";
      $("winnerNote").textContent = topScore + (" " + modeDef().word + ".");
    } else {
      $("winner").textContent = "Delad seger";
      $("winnerNote").textContent = winners.map(function (w) { return w.p.name; }).join(", ") + " har " + topScore + (" " + modeDef().word) + " vardera.";
    }
    boardRows($("leaderboard"), rows, true);
    if (window.FSRec) FSRec.offline(state, modeDef().recGame, 5, winners.map(function (w) { return w.p.name; }), topScore, "recLine");
  }

  $("totalLabel").textContent = state.players.length > 1 ? "Totalt, " + p.name : "Totalt";
  $("total").textContent = String(tot(p));
  $("pitchOwner").textContent = state.players.length > 1 ? p.name : "";

  var ul = $("picks"); clear(ul);
  p.picks.forEach(function (pk) {
    var li = el("li", "pick");
    var head = el("div", "pick-head");
    head.appendChild(el("span", "pick-name", pk.name));
    head.appendChild(el("span", "pick-pts", lag(pk.pts)));
    li.appendChild(head);
    var chips = el("div", "chips");
    pk.clubs.forEach(function (c) {
      chips.appendChild(el("span", "chip" + (norm(c) === norm(pk.club) ? " hit" : ""), c));
    });
    li.appendChild(chips); ul.appendChild(li);
  });
  drawPitch(p);
}

/* ---------- Plan ---------- */
function svg(tag, attrs, text) {
  var n = document.createElementNS(NS, tag);
  for (var k in attrs) n.setAttribute(k, attrs[k]);
  if (text != null) n.textContent = text;
  return n;
}
function drawPitch(p) {
  var s = $("pitch"); clear(s);
  var W = 360, H = 500;
  for (var i = 0; i < 10; i++) {
    s.appendChild(svg("rect", { x: 0, y: i * 50, width: W, height: 50, fill: i % 2 ? "var(--pitch-b)" : "var(--pitch-a)" }));
  }
  var ln = { fill: "none", stroke: "rgba(255,255,255,.8)", "stroke-width": 2 };
  s.appendChild(svg("rect", Object.assign({ x: 14, y: 14, width: W - 28, height: H - 28 }, ln)));
  s.appendChild(svg("line", Object.assign({ x1: 14, y1: 250, x2: W - 14, y2: 250 }, ln)));
  s.appendChild(svg("circle", Object.assign({ cx: 180, cy: 250, r: 42 }, ln)));
  s.appendChild(svg("rect", Object.assign({ x: 80, y: 14, width: 200, height: 70 }, ln)));
  s.appendChild(svg("rect", Object.assign({ x: 80, y: H - 84, width: 200, height: 70 }, ln)));
  s.appendChild(svg("rect", Object.assign({ x: 140, y: 14, width: 80, height: 26 }, ln)));
  s.appendChild(svg("rect", Object.assign({ x: 140, y: H - 40, width: 80, height: 26 }, ln)));

  SLOTS.forEach(function (slot, i) {
    var pk = p.picks[i];
    var g = svg("g", {});
    if (!pk) {
      g.appendChild(svg("circle", { cx: slot.x, cy: slot.y, r: 24, fill: "rgba(0,0,0,.18)", stroke: "rgba(255,255,255,.7)", "stroke-width": 2, "stroke-dasharray": "5 4" }));
      g.appendChild(svg("text", { x: slot.x, y: slot.y + 5, "text-anchor": "middle", "font-size": 15, "font-family": "Inter, sans-serif", fill: "rgba(255,255,255,.85)", "font-weight": 600 }, String(i + 1)));
    } else {
      g.appendChild(svg("circle", { cx: slot.x, cy: slot.y, r: 25, fill: "#ffffff", stroke: "rgba(0,0,0,.35)", "stroke-width": 2 }));
      g.appendChild(svg("text", { x: slot.x, y: slot.y + 9, "text-anchor": "middle", "font-size": 26, "font-weight": 700, "font-family": "Barlow Condensed, Arial Narrow, sans-serif", fill: "#0b3d1d" }, String(pk.pts)));
      var short = pk.name.length > 18 ? pk.name.slice(0, 17) + "…" : pk.name;
      g.appendChild(svg("text", { x: slot.x, y: slot.y + 44, "text-anchor": "middle", "font-size": 13, "font-weight": 600, "font-family": "Inter, sans-serif", fill: "#ffffff", stroke: "rgba(0,0,0,.55)", "stroke-width": 3, "paint-order": "stroke" }, short));
      g.appendChild(svg("text", { x: slot.x, y: slot.y + 59, "text-anchor": "middle", "font-size": 11, "font-family": "Inter, sans-serif", fill: "#ffffff", stroke: "rgba(0,0,0,.55)", "stroke-width": 3, "paint-order": "stroke" }, lag(pk.pts)));
    }
    s.appendChild(g);
  });
}

/* ---------- Läge ---------- */
function applyMode() {
  var m = modeDef();
  $("modeTag").textContent = m.name;
  $("modeDesc").textContent = m.desc;
  $("femLede").textContent = m.lede;
  var h = document.querySelector("#playBox .hint"); if (h) h.textContent = m.hint;
}
function buildModes() {
  var box = $("modeList"); clear(box);
  FEM_ORDER.forEach(function (id) {
    var m = FEM_MODES[id];
    var b = el("button", "mode-card"); b.type = "button"; b.setAttribute("data-mode", id);
    b.appendChild(el("b", null, m.name)); b.appendChild(el("span", null, m.desc));
    b.addEventListener("click", function () {
      var done = function () { state.mode = id; state.phase = "setup"; applyMode(); show(); };
      if (!m.load) { done(); return; }
      b.disabled = true;
      m.load().then(function () { b.disabled = false; done(); }).catch(function () {
        b.disabled = false; $("notice").hidden = false;
      });
    });
    box.appendChild(b);
  });
  applyMode();
}
$("changeMode").addEventListener("click", function () { state.phase = "mode"; show(); });

/* ---------- Start ---------- */
window.addEventListener("hashchange", function () {
  // Lämnar man spelet börjar det om från startvyn, så att timern inte rullar i bakgrunden.
  if (location.hash !== "#femmanalaget") { state.phase = "mode"; show(); }
});
buildCount(); buildNames(); buildModes(); show();
var ready = loadData();
ready.catch(function () { $("notice").hidden = false; });
// Delas med övriga spel på sidan (samma data och samma toleranta namnsökning).
window.FS = { ready: ready, get DB() { return DB; }, tokens: tokens, bestMatch: bestMatch, allIdx: allIdx, pickN: pickFive, dealFive: dealFive, TIER_TRE: TIER_TRE, THR: THR, lookupClub: lookup, nfMsg: nfMsg, femModes: FEM_MODES, femOrder: FEM_ORDER, loadGoals: loadGoals, goalsOf: goalsOf, loadHeights: loadHeights, heightOf: heightOf };

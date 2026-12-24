// Onlinemotorn.
import {
  $,
  ALPHABET,
  BJ,
  FEM,
  FQ,
  FS,
  HL,
  KK,
  LP,
  MAR,
  MINP,
  PSY,
  PSY_MS,
  PSY_VMS,
  Q,
  QMS,
  SC,
  SC_MODES,
  SC_PART,
  SC_SUFFIX,
  STAGES,
  T10,
  TIMER_GAMES,
  TRE,
  UN,
  UN_MS,
  VAJ,
} from './constants.js';
import { S, gameKey, local, solo } from './state.js';

export function cg() { return (S && S.game === MAR) ? STAGES[S.stage] : gameKey; }

 // spelet som pågår just nu (i Maraton byts det per omgång)
export function isMar() { return gameKey === MAR; }

export function isVaj() { return cg() === VAJ; }

export function isHL() { return cg() === HL; }

export function isFQ() { return cg() === FQ || cg() === KK; }

export function isBJ() { return cg() === BJ; }

export function scm() { return S && S.game === T10 ? "topp10" : (S && S.game === SC && SC_MODES[S.scMode] ? S.scMode : "kamrater"); }

export function scNorm(t) {
  return t.toLowerCase().replace(/\u00f8/g, "o").replace(/\u0142/g, "l").replace(/\u0111/g, "d").replace(/\u00df/g, "ss").replace(/\u00e6/g, "ae").replace(/\u0153/g, "oe").replace(/\u0131/g, "i")
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z\- ]/g, " ").replace(/\s+/g, " ").trim();
}

// Efternamnet: sista ordet (utan Jr/Junior). Efternamnet kan börja på partikeln (van Dijk: V eller D). Sista bokstaven är efternamnets sista.
export function scSur(name) {
  var t = scNorm(name).split(" ").filter(Boolean);
  while (t.length > 1 && SC_SUFFIX[t[t.length - 1]]) t.pop();
  var last = (t[t.length - 1] || "").replace(/-/g, ""), starts = {}; starts[last.charAt(0)] = 1;
  for (var i = t.length - 2; i >= 0 && SC_PART[t[i]]; i--) starts[t[i].charAt(0)] = 1;
  return { starts: starts, end: last.charAt(last.length - 1), first: last.charAt(0) };
}

export function isSC() { return cg() === SC || cg() === T10; }

 // Topp 10 delar motor med Spelarkedjan (liv, tur, passa, timer)
export function isT10() { return cg() === T10; }

export function timerGame() { return !!S && TIMER_GAMES.indexOf(S.game) >= 0; }

export function tOff() { return !!S && S.timerOff === true && timerGame() && S.game !== SC && S.game !== T10; }

export function isPSY() { return cg() === PSY; }

export function psyVoting() { return isPSY() && !!S && !!S.psy && S.psy.st === "vote"; }

export function psyNorm(t) { return String(t || "").replace(/\s+/g, " ").trim().slice(0, 60); }

export function isUN() { return cg() === UN; }

export function qms() { return isUN() ? UN_MS : isPSY() ? (psyVoting() ? PSY_VMS : PSY_MS) : QMS; }

export function isLP() { return cg() === LP; }

export function lpm() { return S && S.game === LP && S.lpMode === "spelare" ? "spelare" : "klubb"; }

export function lpSp() { return isLP() && lpm() === "spelare"; }

 // bara för automatiska tester
export function stageTitle(g) { return g === FEM ? "Femmanalaget" : g === TRE ? "Tre klubbar" : g === VAJ ? "Vem är jag?" : "Högre eller lägre?"; }

export function qn() { return (S && S.qn) || Q; }

// Läge i Femmanalaget (FS.femModes). I Maraton är Femmanalaget alltid klubbläget.
export function fm() { return S && S.game === FEM && FS.femModes[S.mode] ? S.mode : "klubbar"; }

export function femDef() { return FS.femModes[fm()]; }

export function recGame() { return S.game === FEM ? femDef().recGame : S.game; }

export function stageDesc(g, n) {
  return g === FEM ? "Bygg ett lag på " + n + (n === 1 ? " spelare" : " spelare") + ". Du får en klubb i taget: skriv en spelare som har spelat i klubben. " + femDef().rule
    : g === TRE ? "Tre klubbar visas. Skriv en spelare som har spelat i så många av dem som möjligt. Du får ett poäng för varje klubb han har spelat i."
    : g === VAJ ? "Gissa vilken spelare som söks. Ledtrådarna kommer en i taget. Rätt direkt ger 10 poäng, sedan 8, 6, 4 och 2."
    : "Två kända spelare och en statistikfråga. Klicka på den du tror har högst värde. Ett rätt svar ger en poäng.";
}

export function mp() { return S && S.game === MAR ? "Spel " + (S.stage + 1) + " av " + STAGES.length + " · " : ""; }

export function minPlayers() { return (solo || local) ? 1 : (isPSY() ? 3 : MINP); }

export function rnd(n) { var s = ""; for (var i = 0; i < n; i++) s += ALPHABET.charAt(Math.floor(Math.random() * ALPHABET.length)); return s; }

export function el(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; }

export function clear(n) { n.textContent = ""; }

export function poang(n) { return n + " poäng"; }

export function setMsg(text, cls) { var m = $("ol-msg"); m.textContent = text; m.className = "msg" + (cls ? " " + cls : ""); }

export function menuMsg(text, cls) { var m = $("ol-menuMsg"); m.textContent = text; m.className = "msg" + (cls ? " " + cls : ""); }

export function readName() { return ($("ol-name").value || "").trim().slice(0, 20); }

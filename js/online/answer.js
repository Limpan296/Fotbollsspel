// Onlinemotorn.
import { $, FEM, FS, me } from './constants.js';
import { hostBJGuess } from './games/bokstavsjakten.js';
import { evalLP } from './games/lagprocenten.js';
import { evalLPS } from './games/lagprocenten-spelare.js';
import { hostSCGuess } from './games/topp10.js';
import { evalUN } from './games/unika-svaret.js';
import { hostAnswer, hostGuess, toReveal } from './games/vem-ar-jag.js';
import {
  cg,
  femDef,
  isBJ,
  isLP,
  isPSY,
  isSC,
  isUN,
  isVaj,
  mp,
  poang,
  psyNorm,
  setMsg,
  tOff,
} from './helpers.js';
import { broadcast } from './host.js';
import { lsync } from './session.js';
import {
  S,
  answeredQ,
  bjFb,
  bjSent,
  bjSeq,
  isHost,
  mine,
  net,
  offset,
  psyMine,
  scArm,
  set_answeredQ,
  set_bjFb,
  set_bjSent,
  set_bjSeq,
  set_lastGuessSend,
  set_pendingAns,
  set_psyMine,
  set_scArm,
  set_skipArm,
  set_vFb,
  set_vSent,
  skipArm,
  usedPrior,
  vFb,
  vSent,
} from './state.js';
import { render } from './views.js';

/* ---------- Svar ---------- */
export function evaluate(input, q) {
  var a;
  if (isLP()) return q.k === "spelare" ? evalLPS(input, q) : evalLP(input, q);
  if (isUN()) return evalUN(input, q);
  if (isPSY()) {
    var pt = psyNorm(input);
    if (!pt) return { err: "Skriv ett svar." };
    return { a: { id: null, name: pt, pts: 0 } };
  }
  if (cg() === FEM) {
    var club = q.clubs[0];
    a = FS.lookupClub(input, club);
    if (!a.found) return { err: FS.nfMsg(input, a.vague) };
    if (mine.indexOf(a.id) >= 0) return { err: a.name + " är redan i ditt lag. Välj någon annan." };
    if (usedPrior.indexOf(a.id) >= 0) return { err: a.name + " har du använt i en tidigare omgång. Välj någon annan." };
    if (!a.played) return { err: a.name + " har inte spelat i " + club + "s A-lag. Försök med någon annan." };
    if (femDef().missing && femDef().missing(a)) return { err: femDef().missingMsg(a.name) };
    return { a: { id: a.id, name: a.name, pts: femDef().pts(a), clubs: a.clubs, hits: null, club: club } };
  }
  a = FS.lookupTriple(input, q.clubs);
  if (!a.found) return { err: FS.nfMsg(input, a.vague) };
  if (mine.indexOf(a.id) >= 0) return { err: a.name + " har du redan använt. Välj någon annan." };
  if (a.pts === 0) return { err: a.name + " har inte spelat i någon av klubbarna. Försök med någon annan." };
  return { a: { id: a.id, name: a.name, pts: a.pts, clubs: q.clubs, hits: a.hits, club: null } };
}

export function remaining() { if (tOff() && S.phase === "q") return 1e6; return (isVaj() ? S.clueEnd : S.deadline) - (Date.now() + (isHost ? 0 : offset)); }

export function vajSubmit(text) {
  if (!S || S.phase !== "q" || !text) return;
  if (S.solved[me.pid] != null || S.guessed[me.pid] || (vSent && vSent.q === S.qi && vSent.c === S.ci)) return;
  if (remaining() <= 0) return;
  set_vSent({ q: S.qi, c: S.ci, text: text.slice(0, 60) });
  $("ol-player").value = "";
  if (isHost) hostGuess(me.pid, S.qi, S.ci, vSent.text);
  else { set_lastGuessSend(Date.now()); net.send({ t: "guess", pid: me.pid, q: S.qi, c: S.ci, text: vSent.text }); }
  vajMsg(); render();
}

export function bjBusy() { return !!(bjSent && S && bjSent.q === S.qi && !(bjFb && bjFb.q === bjSent.q && bjFb.c === bjSent.c)); }

export function bjSubmit(text) {
  lsync();
  if (!S || S.phase !== "q" || !text || S.solved[me.pid] != null || (remaining() <= 0 && !(isSC() && S.sc && S.sc.timer === false)) || bjBusy()) return;
  if (isSC() && (!S.sc || S.sc.turn !== me.pid || S.sc.lives[me.pid] <= 0)) return;
  if (bjFb && Date.now() - bjFb.t < 700) return;   // kort paus efter ett fel svar
  set_bjSent({ q: S.qi, c: (set_bjSeq(bjSeq + 1)), text: text.slice(0, 60), t: Date.now() });
  $("ol-player").value = "";
  if (isHost) { if (isSC()) hostSCGuess(me.pid, S.qi, bjSent.c, bjSent.text); else hostBJGuess(me.pid, S.qi, bjSent.c, bjSent.text); }
  else { set_lastGuessSend(Date.now()); net.send({ t: "guess", pid: me.pid, q: S.qi, c: bjSent.c, text: bjSent.text }); }
  bjMsg(); render();
}

export function scPassClick() {
  lsync();
  if (!S || !isSC() || S.phase !== "q" || !S.sc || S.sc.turn !== me.pid || S.sc.lives[me.pid] <= 0 || bjBusy()) return;
  if (!scArm || Date.now() - scArm > 3000) { set_scArm(Date.now()); render(); setTimeout(function () { if (S) render(); }, 3100); return; }   // första trycket ber om bekräftelse
  set_scArm(0);
  set_bjSent({ q: S.qi, c: (set_bjSeq(bjSeq + 1)), text: "__PASS__", t: Date.now() });
  if (isHost) hostSCGuess(me.pid, S.qi, bjSent.c, bjSent.text);
  else { set_lastGuessSend(Date.now()); net.send({ t: "guess", pid: me.pid, q: S.qi, c: bjSent.c, text: bjSent.text }); }
  bjMsg(); render();
}

$("ol-scPass").addEventListener("click", scPassClick);

$("ol-skipQ").addEventListener("click", function () {
  if (!isHost || !S || S.phase !== "q" || !tOff()) return;
  if (!skipArm || Date.now() - skipArm > 3000) { set_skipArm(Date.now()); render(); setTimeout(function () { if (S) render(); }, 3100); return; }   // första trycket ber om bekräftelse
  set_skipArm(0); toReveal(); broadcast();
});

export function bjMsg() {
  if (S && isSC() && S.phase === "q") {
    if (bjBusy()) setMsg("Kontrollerar…", "busy");
    else if (bjFb && bjSent && bjFb.q === S.qi && bjFb.c === bjSent.c && !bjFb.ok) setMsg(bjFb.msg || "Fel svar. Försök igen!", "err");
    else setMsg("", "");
    return;
  }
  if (!S || !isBJ() || S.phase !== "q") return;
  var mp = S.solved ? S.solved[me.pid] : null;
  if (mp != null) setMsg("Rätt! Du får " + poang(mp) + ". Vänta på de andra.", "ok");
  else if (bjBusy()) setMsg("Kontrollerar…", "busy");
  else if (bjFb && bjSent && bjFb.q === S.qi && bjFb.c === bjSent.c && !bjFb.ok) setMsg("Fel svar. Försök igen!", "err");
  else setMsg("", "");
}

export function onFb(m) {
  if (isBJ() || isSC()) {
    if (window.FSSfx && !(bjSent && bjSent.text === "__PASS__")) { if (m.ok) FSSfx.ding(); else FSSfx.buzz(); }   // en passning är varken rätt eller fel
    set_bjFb({ q: m.q, c: m.c, ok: m.ok, pts: m.pts, msg: m.msg, t: Date.now() }); bjMsg(); return;
  }
  if (window.FSSfx) { if (m.ok) FSSfx.ding(); else FSSfx.buzz(); }
  set_vFb({ q: m.q, c: m.c, ok: m.ok, pts: m.pts }); vajMsg();
}

export function vajMsg() {
  if (!S || !isVaj() || S.phase !== "q") return;
  var mp = S.solved ? S.solved[me.pid] : null;
  if (mp != null) setMsg("Rätt! Du får " + poang(mp) + ". Vänta på de andra.", "ok");
  else if (vSent && vSent.q === S.qi && vSent.c === S.ci) {
    if (vFb && vFb.q === S.qi && vFb.c === S.ci) setMsg(S.ci >= 4 ? "Fel svar." : "Fel svar. Du kan svara igen på nästa ledtråd.", "err");
    else setMsg("Svar skickat…", "busy");
  } else setMsg("", "");
}

export function submit(input) {
  if (isVaj()) { vajSubmit(input); return; }
  if (isBJ() || isSC()) { bjSubmit(input); return; }
  if (!S || S.phase !== "q" || answeredQ === S.qi || S.answered[me.pid] || !input) return;
  if (remaining() <= 0) return;
  if (!FS.DB) { setMsg("Spelardatan laddas fortfarande.", "busy"); return; }
  var r = evaluate(input, S.questions[S.qi]);
  if (r.err) { setMsg(r.err, "err"); if (window.FSSfx) FSSfx.buzz(); return; }
  if (!isPSY() && window.FSSfx) FSSfx.ding();
  mine.push(r.a.id); set_answeredQ(S.qi);
  set_psyMine(isPSY() ? r.a.name.toLowerCase() : psyMine);
  setMsg(isPSY() ? "Svaret är inskickat. Väntar på de andra." : isUN() ? "Du svarade " + r.a.name + ". Väntar på de andra." : r.a.name + ": " + poang(r.a.pts) + ". Väntar på de andra.", "ok");
  if (isHost) hostAnswer(me.pid, S.qi, r.a);
  else { set_pendingAns({ q: S.qi, a: r.a }); net.send({ t: "ans", pid: me.pid, q: S.qi, a: r.a }); }
  render();
}

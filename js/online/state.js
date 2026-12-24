// Delat föränderligt tillstånd för onlinemotorn. Andra moduler läser variablerna direkt (live bindings)
// och ändrar dem med set_<namn>(värde).

export let local = false;
export function set_local(v) { local = v; return v; }

export let origPid = null;
export function set_origPid(v) { origPid = v; return v; }

export let solo = false;
export function set_solo(v) { solo = v; return v; }

export let gameKey = null;
export function set_gameKey(v) { gameKey = v; return v; }

export let net = null;
export function set_net(v) { net = v; return v; }

export let isHost = false;
export function set_isHost(v) { isHost = v; return v; }

export let joined = false;
export function set_joined(v) { joined = v; return v; }

export let S = null;
export function set_S(v) { S = v; return v; }

export let cur = {};
export function set_cur(v) { cur = v; return v; }

export let offset = 0;
export function set_offset(v) { offset = v; return v; }

export let presence = [];
export function set_presence(v) { presence = v; return v; }

export let mine = [];
export function set_mine(v) { mine = v; return v; }

export let usedPrior = [];
export function set_usedPrior(v) { usedPrior = v; return v; }

export let myRound = 0;
export function set_myRound(v) { myRound = v; return v; }

export let answeredQ = -1;
export function set_answeredQ(v) { answeredQ = v; return v; }

export let lastQ = -1;
export function set_lastQ(v) { lastQ = v; return v; }

export let pendingAns = null;
export function set_pendingAns(v) { pendingAns = v; return v; }

export let selPid = null;
export function set_selPid(v) { selPid = v; return v; }

export let starting = false;
export function set_starting(v) { starting = v; return v; }

export let localReady = "";
export function set_localReady(v) { localReady = v; return v; }

export let lastReadyResend = 0;
export function set_lastReadyResend(v) { lastReadyResend = v; return v; }

export let vajPool = null;
export function set_vajPool(v) { vajPool = v; return v; }

export let vajQs = [];
export function set_vajQs(v) { vajQs = v; return v; }

export let vg = {};
export function set_vg(v) { vg = v; return v; }

export let vSent = null;
export function set_vSent(v) { vSent = v; return v; }

export let vFb = null;
export function set_vFb(v) { vFb = v; return v; }

export let lastGuessSend = 0;
export function set_lastGuessSend(v) { lastGuessSend = v; return v; }

export let idIndex = null;
export function set_idIndex(v) { idIndex = v; return v; }

export let roundG = null;
export function set_roundG(v) { roundG = v; return v; }

// Klubbkoll delar flervalsmotorn med Fyra alternativ (egen frågefil)
export let bjPool = null;
export function set_bjPool(v) { bjPool = v; return v; }

// Klubbkoll delar flervalsmotorn med Fyra alternativ (egen frågefil)
export let bjQs = [];
export function set_bjQs(v) { bjQs = v; return v; }

// Klubbkoll delar flervalsmotorn med Fyra alternativ (egen frågefil)
export let bg = {};
export function set_bg(v) { bg = v; return v; }

// Klubbkoll delar flervalsmotorn med Fyra alternativ (egen frågefil)
export let bjSeq = 0;
export function set_bjSeq(v) { bjSeq = v; return v; }

// Klubbkoll delar flervalsmotorn med Fyra alternativ (egen frågefil)
export let bjSent = null;
export function set_bjSent(v) { bjSent = v; return v; }

// Klubbkoll delar flervalsmotorn med Fyra alternativ (egen frågefil)
export let bjFb = null;
export function set_bjFb(v) { bjFb = v; return v; }

export let scData = null;
export function set_scData(v) { scData = v; return v; }

export let scIdx = null;
export function set_scIdx(v) { scIdx = v; return v; }

export let scSeen = {};
export function set_scSeen(v) { scSeen = v; return v; }

export let scArm = 0;
export function set_scArm(v) { scArm = v; return v; }

export let drawSeen = { id: 0, t: 0, on: false, cur: -1 };
export function set_drawSeen(v) { drawSeen = v; return v; }

export let t10Data = null;
export function set_t10Data(v) { t10Data = v; return v; }

export let t10Cur = null;
export function set_t10Cur(v) { t10Cur = v; return v; }

export let t10Prep = null;
export function set_t10Prep(v) { t10Prep = v; return v; }

// Timerinställning (värden väljer i lobbyn). Gäller alla spel utom Bokstavsjakten, Vem är jag? och Maraton, som bygger på tid.
export let skipArm = 0;
export function set_skipArm(v) { skipArm = v; return v; }

// bara för automatiska tester
export let psyPool = null;
export function set_psyPool(v) { psyPool = v; return v; }

// bara för automatiska tester
export let psyAuth = [];
export function set_psyAuth(v) { psyAuth = v; return v; }

// bara för automatiska tester
export let psyVotes = {};
export function set_psyVotes(v) { psyVotes = v; return v; }

// bara för automatiska tester
export let vP = null;
export function set_vP(v) { vP = v; return v; }

// bara för automatiska tester
export let psyMine = "";
export function set_psyMine(v) { psyMine = v; return v; }

// bara för automatiska tester
export let lastVoteSend = 0;
export function set_lastVoteSend(v) { lastVoteSend = v; return v; }

export let unPool = null;
export function set_unPool(v) { unPool = v; return v; }

export let lpPool = null;
export function set_lpPool(v) { lpPool = v; return v; }

export let fqPool = null;
export function set_fqPool(v) { fqPool = v; return v; }

export let fqQs = [];
export function set_fqQs(v) { fqQs = v; return v; }

export let hlPool = null;
export function set_hlPool(v) { hlPool = v; return v; }

export let hlQs = [];
export function set_hlQs(v) { hlQs = v; return v; }

export let hSent = null;
export function set_hSent(v) { hSent = v; return v; }

// bara för automatiska tester
export let hbTimer = null;
export function set_hbTimer(v) { hbTimer = v; return v; }

// bara för automatiska tester
export let hostTimer = null;
export function set_hostTimer(v) { hostTimer = v; return v; }

// bara för automatiska tester
export let tickTimer = null;
export function set_tickTimer(v) { tickTimer = v; return v; }

// bara för automatiska tester
export let hostGoneTimer = null;
export function set_hostGoneTimer(v) { hostGoneTimer = v; return v; }

// bara för automatiska tester
export let joinTimer = null;
export function set_joinTimer(v) { joinTimer = v; return v; }

// bara för automatiska tester
export let helloSent = false;
export function set_helloSent(v) { helloSent = v; return v; }

// bara för automatiska tester
export let lastResend = 0;
export function set_lastResend(v) { lastResend = v; return v; }

/* ---------- Lågprocenten, läget Spelare (lpspelare.json: klubbar per spelare med färdiga poäng) ---------- */
export let lpsPool = null;
export function set_lpsPool(v) { lpsPool = v; return v; }

export let allClubIdx = null;
export function set_allClubIdx(v) { allClubIdx = v; return v; }

/* ---------- Fyra alternativ (värden äger rätt svar; frågorna kommer ur det lokala biblioteket) ---------- */
export let kkPool = null;
export function set_kkPool(v) { kkPool = v; return v; }

// Vibrera när det blir din tur (Android/Chrome m.fl. Safari på iPhone saknar stöd för webbvibration). Inte vid spel på en enhet.
export let buzzPrev = null;
export function set_buzzPrev(v) { buzzPrev = v; return v; }

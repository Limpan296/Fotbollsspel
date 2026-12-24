// Onlinemotorn.
import { CFG, FS } from './constants.js';
import { loadHL, pickHL } from './games/hogre-lagre.js';
import { t10Match, t10Prepare } from './games/topp10.js';
import { piOf } from './games/vem-ar-jag.js';
import { S, bjQs, fqQs, hlQs, lpPool, lpsPool, scData, t10Cur, unPool, vajQs } from './state.js';

 // spelarkedjan har egen hantering (S.sc.timer)
if (CFG.mock || CFG.testHook) window.__sc = function () { return { S: S, data: scData, t10: t10Cur, tools: { match: t10Match, prep: t10Prepare } }; };

 // bara för automatiska tester
if (CFG.mock || CFG.testHook) window.__bj = function () { return { S: S, qs: bjQs }; };

 // nivå för extra frågor från Wikidata som saknar egen nivå
if (CFG.mock || CFG.testHook) window.__fqQs = function () { return fqQs; };

 // bara för automatiska tester
if (CFG.mock || CFG.testHook) window.__lps = function () { return { S: S, pool: lpsPool, club: function (i) { return FS.DB.clubNames[i]; }, name: function (id) { return FS.DB.players[piOf(id)][1]; } }; };

 // bara för automatiska tester
if (CFG.mock || CFG.testHook) window.__un = function () { return { S: S, pool: unPool, name: function (id) { return FS.DB.players[piOf(id)][1]; } }; };

 // bara för automatiska tester
if (CFG.mock || CFG.testHook) window.__lp = function () { return { S: S, pool: lpPool, name: function (id) { return FS.DB.players[piOf(id)][1]; } }; };

if (CFG.mock || CFG.testHook) window.__hlQs = function () { return hlQs; };

 // bara för automatiska tester
if (CFG.mock || CFG.testHook) window.__pickHL = function () { return loadHL().then(pickHL); };

if (CFG.mock || CFG.testHook) window.__vajQs = function () { return vajQs; };

// Konstanter och delade hjälpvärden för onlinemotorn. Läser window.FS, så core/fs.js måste köras först.
import '../core/fs.js';
import { rnd } from './helpers.js';

export const FS = window.FS;
export const CFG = window.FS_CONFIG || {};

export const $ = function (id) { return document.getElementById(id); };

export const AVAILABLE = !!(CFG.mock || (CFG.supabaseUrl && CFG.supabaseKey));

export const SUPA_SRC = "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.js";

export const MINP = 2;
export const MAXP = 8;
export const Q = 5;
export const INTRO_MS = 2500;
export const QMS = CFG.questionMs || 30000;

export const HL = "hogre-lagre";
export const VAJ = "vem-ar-jag";
export const CLUE_MS = CFG.clueMs || 20000;

export const LEVELS = {   // svårighetsgrad -> vilka frågenivåer (1 = mycket kända, 2 = kända, 3 = svårare) som slumpas fram
  latt:    { label: "Lätt",    hint: "Bara riktigt kända spelare.",                   tiers: [1, 1, 1, 1, 1] },
  medel:   { label: "Medel",   hint: "Mest kända spelare, några svårare.",            tiers: [1, 2, 2, 2, 2] },
  svar:    { label: "Svår",    hint: "Också spelare som bara fotbollsnördar känner.", tiers: [2, 3, 3, 3, 3] },
  blandad: { label: "Blandad", hint: "En mix av lätta, medelsvåra och svåra.",        tiers: [1, 2, 2, 3, 2] }
};

export const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export const GAMES = {
  "femmanalaget": { title: "Femmanalaget online", offline: "#femmanalaget",
    lede: "Alla får samma klubb samtidigt. Skriv en spelare som har spelat i klubben. Poängen beror på det valda läget: klubbar, mål eller längd. Efter varje fråga ser ni allas svar. Alla klickar Redo för att gå vidare." },
  "tre-klubbar": { title: "Tre klubbar online", offline: "#tre-klubbar",
    lede: "Alla får samma tre klubbar samtidigt. Skriv en spelare och få ett poäng för varje klubb han har spelat i. Efter varje fråga ser ni allas svar." },
  "hogre-lagre": { title: "Högre eller lägre?", offline: null,
    lede: "Två kända spelare och en statistikfråga. Klicka på den du tror har det högsta värdet. Du har 30 sekunder, ett rätt svar ger en poäng och efteråt ser ni de verkliga siffrorna. Spela själv eller skapa en onlinematch med upp till 8 spelare." },
  "maraton": { title: "Maraton", offline: null,
    lede: "En omgång av varje spel i en följd: Femmanalaget, Tre klubbar och Vem är jag?. Värden väljer 1–5 frågor per spel. Samma regler som i de vanliga spelen och poängen räknas ihop till en totalställning. Alla klickar Redo mellan frågorna och mellan spelen. Spela själv eller skapa en onlinematch med upp till 8 spelare." },
  "fyra-alternativ": { title: "Fyra alternativ", offline: null,
    lede: "Fem blandade frågor om fotbollens historia och fakta, med fyra svarsalternativ. Du har 30 sekunder per fråga och ett rätt svar ger en poäng. Alla frågor kommer från ett färdigt bibliotek, så ingen internetkälla behövs under spelet. Spela själv eller skapa en onlinematch med upp till 8 spelare." },
  "klubbkoll": { title: "Klubbkoll", offline: null,
    lede: "Vilken klubb spelar på Anfield? Vilken klubb kallas The Red Devils? Fem frågor om arenor och smeknamn, med fyra svarsalternativ. Du har 30 sekunder per fråga och ett rätt svar ger en poäng. Spela själv eller skapa en onlinematch med upp till 8 spelare." },
  "fyll-i-luckan": { title: "Fyll i luckan", offline: null,
    lede: "Fyll i luckan i en mening om fotboll. Sedan visas allas svar utan namn, och ni röstar på det bästa eller roligaste. Du kan inte rösta på ditt eget. Varje röst är en poäng, och först efter röstningen får ni se vem som skrev vad. Minst 3 spelare." },
  "unika-svaret": { title: "Unika svaret", offline: null,
    lede: "Alla får samma fråga, till exempel \"Nämn en målvakt som har spelat i Manchester United\". Skriv en spelare som passar. Svarar ingen annan på samma spelare får du 3 poäng. Delar du svar med någon får ni -2 poäng var. Svarar du inte alls får du -1, och ett svar som inte passar ger 0. Det gäller alltså att hitta på något som de andra inte tänker på. Värden väljer 1–5 omgångar och om det ska vara 30 sekunder per fråga. Alla svar kontrolleras mot Transfermarkt-datan." },
  "lagprocenten": { title: "Lågprocenten", offline: null,
    lede: "Två lägen. Klubb eller land: du får en storklubb eller ett land och skriver en spelare som har spelat för laget. Ju mindre känd spelaren är, desto fler poäng får du (1–100): Zlatan på Sverige ger 1 poäng, en bortglömd reserv kan ge 90. Spelare: du får en känd spelare och skriver en klubb han har spelat i. Ju mer okänd klubben är, ju färre matcher han gjorde där och ju längre sedan, desto fler poäng. Fel svar ger 0 poäng. Alla svar kontrolleras mot Transfermarkt-datan. Du har 30 sekunder och ett svar per omgång. Spela själv eller skapa en onlinematch med upp till 8 spelare." },
  "bokstavsjakten": { title: "Bokstavsjakten", offline: null,
    lede: "Ett känt spelarnamn visas med gömda bokstäver, till exempel R**N**. Under 30 sekunder avslöjas fler och fler. Skriv spelaren så fort du kan: varje sekund som är kvar är en poäng, så svarar du efter 3 sekunder får du 27. Du kan gissa flera gånger. Alla som svarar rätt får poäng efter sin egen tid. Spela själv eller skapa en onlinematch med upp till 8 spelare." },
  "spelarkedjan": { title: "Spelarkedjan", offline: null,
    lede: "Ett känt namn visas och ni turas om att skriva nästa spelare. Värden väljer läge: Lagkamrater (man ska ha spelat med föregående spelare i samma klubb samtidigt) eller Sista bokstaven (efternamnet ska börja på sista bokstaven i föregående namn). Ingen får användas två gånger. Alla har tre liv och förlorar ett om tiden går ut eller om man passar. Värden kan välja bort timern. Sist kvar med liv vinner." },
  "topp10": { title: "Topp 10", offline: null,
    lede: "Ni får en fråga med en dold topp 10-lista, till exempel spelare som har spelat med Manuel Neuer eller flest mål i Champions League. Ni turas om att skriva en spelare. Finns spelaren på listan avslöjas platsen (1 är mest, 10 är tionde mest). Finns hen inte på listan, går tiden ut eller man passar förlorar man ett liv. Är listan full kommer en ny. Alla har tre liv och sist kvar vinner." },
  "vem-ar-jag": { title: "Vem är jag?", offline: null,
    lede: "Läs ledtrådarna och gissa vilken fotbollsspelare det är. Rätt svar på första ledtråden ger 10 poäng, sedan 8, 6, 4 och 2. Alla ser samma ledtråd samtidigt och en ny kommer var " + Math.round(CLUE_MS / 1000) + ":e sekund. Du kan svara en gång per ledtråd. Du kan spela själv eller skapa en onlinematch med upp till 8 spelare." }
};

export const FQ = "fyra-alternativ";
export const KK = "klubbkoll";
export const MAR = "maraton";
export const FEM = "femmanalaget";
export const TRE = "tre-klubbar";
export const STAGES = [FEM, TRE, VAJ, HL].filter(function (g) { return (window.FS_HIDDEN || []).indexOf(g) < 0; });

 // Klubbkoll delar flervalsmotorn med Fyra alternativ (egen frågefil)
export const BJ = "bokstavsjakten";

export const SC = "spelarkedjan";
export const SC_MS = CFG.scMs || 20000;

export const SC_MODES = { kamrater: { name: "Lagkamrater", desc: "Skriv någon som har spelat med föregående spelare i samma klubb samtidigt. Bara klubblag räknas." },
                 bokstav: { name: "Sista bokstaven", desc: "Skriv en spelare vars efternamn börjar på sista bokstaven i föregående spelares efternamn, till exempel Zlatan, Nedved, Dida, Anelka. Förnamn och efternamn eller bara efternamn går bra." } };

export const SC_ORDER = ["kamrater", "bokstav"];

export const DRAW_MS = 4200;

export const T10 = "topp10";

export const SC_PART = { van: 1, von: 1, de: 1, der: 1, den: 1, di: 1, da: 1, dos: 1, das: 1, do: 1, du: 1, le: 1, la: 1, al: 1, el: 1, bin: 1, ben: 1, ter: 1, ten: 1, del: 1, della: 1, dal: 1, af: 1 };

export const SC_SUFFIX = { jr: 1, junior: 1, filho: 1, neto: 1, sr: 1 };

// Timerinställning (värden väljer i lobbyn). Gäller alla spel utom Bokstavsjakten, Vem är jag? och Maraton, som bygger på tid.
export const TIMER_GAMES = ["fyll-i-luckan", "femmanalaget", "tre-klubbar", "hogre-lagre", "fyra-alternativ", "klubbkoll", "lagprocenten", "unika-svaret", "spelarkedjan", "topp10"];

 // bara för automatiska tester
export const PSY = "fyll-i-luckan";
export const PSY_MS = CFG.psyMs || 60000;
export const PSY_VMS = CFG.psyVoteMs || 45000;

export const PSYHINT = "Fyll i luckan med något roligt eller träffande. Sedan visas alla svar utan namn och ni röstar på det bästa. Du kan inte rösta på ditt eget. Varje röst är en poäng.";

export const UN = "unika-svaret";
export const UN_MS = CFG.unMs || 30000;

export const UNHINT = "Skriv en spelare som passar frågan. Svarar ingen annan samma spelare får du 3 poäng, delar du får ni -2 var. Svarar du inte alls blir det -1. Du får ett svar.";

export const LP = "lagprocenten";

export const LPHINT = "Skriv en spelare som har spelat för laget. Ju mindre känd spelaren är, desto fler poäng (1–100). Du får ett svar. Fel lag ger 0 poäng.";

export const LP_MODES = {
  klubb: { name: "Klubb eller land", desc: "Du får en storklubb eller ett land. Skriv en spelare som har spelat där. Ju mindre känd spelaren är, desto fler poäng (1–100)." },
  spelare: { name: "Spelare", desc: "Du får en känd spelare. Skriv en klubb han har spelat i. Ju mer okänd klubben är, ju färre matcher han gjorde där och ju längre sedan det var, desto fler poäng (1–100)." }
};

export const LP_ORDER = ["klubb", "spelare"];

export const LPSHINT = "Skriv en klubb som spelaren har spelat i. Ju mer okänd klubb, ju färre matcher och ju längre sedan, desto fler poäng (1–100). Du får ett svar. Fel klubb ger 0 poäng.";

export const FQHINT = { latt: "Frågor som de flesta fotbollsintresserade kan svara på.", medel: "Medelsvåra frågor.", svar: "Svåra frågor för riktiga fotbollsnördar.", blandad: "Frågor från alla nivåer (uppskattad svårighet)." };

export const FQDEF = { smeknamn: 3, grundar: 2, arena: 2 };

 // bara för automatiska tester


export const me = { pid: (function () { try { var p = sessionStorage.getItem("fs-pid"); if (!p) { p = rnd(12); sessionStorage.setItem("fs-pid", p); } return p; } catch (e) { return rnd(12); } })() };

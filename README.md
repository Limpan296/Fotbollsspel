# Fotbollsspelen

Två fotbollsspel på en startsida. **Femmanalaget:** bygg ett lag med fem spelare, en storklubb per fråga. **Tre klubbar:** tre klubbar visas, skriv en spelare och få ett poäng för varje klubb han har spelat i. Du får ett poäng per klubb. 30 sekunder per fråga. Spela själv (Solo) eller tillsammans online.

Det är en helt statisk sida: inga servrar, inga konton och inga nycklar behövs.

## Struktur

Sidan är vanlig statisk HTML, CSS och JavaScript (ES-moduler). Ingen byggprocess behövs: publicera mappen som den är.

    index.html            Bara markup: startsida och vyerna för alla spel
    config.js             Din Supabase-adress och nyckel (ändra bara den här filen för din egen uppsättning)
    css/                  Stilar, uppdelade efter ansvar (tokens, base, cards, turn-games, play-layout, games, records-account, hub)
    js/
      main.js             Startpunkt. Importerar allt i rätt ordning
      settings.js         Inställningar du kan ändra, till exempel vilka spel som är gömda (FS_HIDDEN)
      core/
        fs.js             Femmanalaget, klubblistor, datainläsning och den toleranta namnsökningen (window.FS)
        records.js        Rekord mot Supabase (window.FSRec)
        auth.js           Inloggning med Google (window.FSAuth)
        router.js         Hash-routern och High score-sidan
      games/
        tre-klubbar.js    Tre klubbar (en enhet)
        karriarvagen.js   Karriärvägen, Solo-vyn
        karriarvagen-core.js  Karriärvägens logik utan gränssnitt (urval, poäng, bedömning), återanvänds av ett framtida onlineläge
      online/             Onlinemotorn. Värden äger spelets tillstånd och skickar det till övriga
        state.js          Delat föränderligt tillstånd (läs variabeln direkt, ändra med set_<namn>(värde))
        constants.js      Konstanter och nycklar
        helpers.js        Små hjälpfunktioner
        transport.js      Supabase Realtime, eller testtransport
        session.js        Skapa och gå med
        host.js           Värdens gemensamma logik
        events.js         Nätverkshändelser
        answer.js         Svar från spelarna
        views.js          Alla vyer (render)
        boot.js           Lämna, kopiera och uppstart
        testhooks.js      Hooks för automatiska tester (bara med mock eller testHook i config)
        games/            En fil per onlinespel: lagprocenten, lagprocenten-spelare, fyll-i-luckan, unika-svaret,
                          fyra-alternativ (och Klubbkoll), hogre-lagre, bokstavsjakten, spelarkedjan, topp10, vem-ar-jag
    data/                 Alla JSON-filer med frågor och spelardata (se nedan)
    supabase/             SQL för Supabase (rekord.sql, konton.sql, inbordes.sql)
    uppdatera-data/       Python-skript som bygger om data/ ur Transfermarkt-datan, plus uppdatera.py som kör alla
    .github/workflows/    GitHub-knappen "Uppdatera spel-data"

**Nytt spel:** lägg ett kort i `#home` och en vy med id `view-<namn>` i `index.html`, och lägg spelets logik i en egen fil. Onlinespel läggs i `js/online/games/` och registreras i `GAMES` i `online/constants.js`. Fristående sidor (till exempel High score) kan vara en egen fil i `js/` som importeras i `main.js`.

**Cache:** GitHub Pages låter webbläsaren spara filer i upp till tio minuter. Efter en uppdatering kan en spelare alltså få en blandning av gamla och nya filer en kort stund. Uppdatera inte mitt i en pågående onlinematch.

### Data (`data/`)

| Fil | Vad |
|---|---|
| `players.json` | Spelardata (5,4 MB), byggd från github.com/salimt/football-datasets. Byggs med `uppdatera-data/build_players_data.py` |
| `hogrelagre.json` | Statistik till Högre eller lägre? (34 kategorier för kända spelare) |
| `vemarjag.json` | Ledtrådar till Vem är jag? (900 frågor, byggda ur samma data) |
| `fyra-alternativ.json` | Frågebibliotek till Fyra alternativ (9 103 frågor i 11 kategorier) |
| `langd.json` | Längd i cm per spelare till läget "Längd" i Femmanalaget. Byggs med `build_langd.py` |
| `kanda.json` | Kända enordsnamn till Bokstavsjakten. Byggs med `build_kanda.py` |
| `topp10.json` | Handplockade topplistor till Topp 10. Byggs med `build_topp10.py` (och `build_topp10_lib.py`) |
| `kedja.json` | Vilka spelare som spelat i samma klubb samtidigt, till Spelarkedjan. Byggs med `build_kedja.py` |
| `mal.json` | Antal mål per spelare (klubblag, från 2000/01) till läget "Antal mål" i Femmanalaget. Byggs med `build_mal.py` |
| `unik.json` | Frågor till Unika svaret. Byggs med `build_unik.py` |
| `lagprocenten.json` | Lag med spelare och kändhetspoäng 1–100 till Lågprocenten. Byggs med `build_lagprocenten.py` |
| `lpspelare.json` | Världsstjärnor med klubbar och poäng till Lågprocenten, läget Spelare. Byggs med `build_lpspelare.py` |
| `karriarvagen.json` | Spelare med klubbar i kronologisk ordning till Karriärvägen. Byggs med `build_karriarvagen.py` ur `players.json`, `kedja.json` och `lpspelare.json` (ingen rådata behövs) |
| `klubbkoll.json` | Frågor till Klubbkoll (arenor och smeknamn). Byggs med `build_klubbkoll.py` ur den handskrivna `klubbar_data.py` |
| `psyk.json` | Frågor till Fyll i luckan (en lista med strängar som innehåller `______`) |
| `fragor_wikidata.json` | Valfri. Extra frågor från Wikidata, byggs med `build_wikidata.py` |

## Köra lokalt

Öppna inte `index.html` direkt med dubbelklick. Webbläsaren blockerar då både modulerna och inläsningen av `data/players.json`. Starta en liten server i mappen:

    python3 -m http.server 8000

och öppna http://localhost:8000

## Publicera (gratis, välj ett)

**Netlify Drop** (enklast, tar en minut): gå till https://app.netlify.com/drop och dra hela mappen till rutan. Du får en riktig länk direkt. Skapa gratis konto om du vill behålla den.

**GitHub Pages:** skapa ett repo, ladda upp hela mappen (`index.html`, `config.js`, `css/`, `js/` och `data/`), gå till Settings > Pages och välj branchen `main` och mappen `/ (root)`. Länken blir `https://DITTNAMN.github.io/REPONAMN/`.

**Cloudflare Pages / Vercel:** koppla ett repo med filerna ovan. Ingen byggkommando behövs, publicera mappen som den är.

## Spela online (valfritt, gratis)

Onlineläget låter 2–8 personer spela på varsin enhet. En skapar match och får en kod på 5 tecken, de andra skriver in koden (eller öppnar länken). Alla får samma fråga samtidigt och efter varje fråga syns allas svar. Spelen på en enhet fungerar som förut. Onlineläget behöver ett eget gratis Supabase-projekt som bara förmedlar meddelanden mellan spelarna. Inga tabeller och ingen SQL behövs.

1. Skapa ett konto på https://supabase.com och välj New project (valfritt namn och lösenord, välj en region nära er).
2. Gå till Project Settings > API. Kopiera **Project URL** och nyckeln **anon public**.
3. Öppna `config.js` och klistra in dem:

       window.FS_CONFIG = {
         supabaseUrl: "https://abcdxyz.supabase.co",
         supabaseKey: "eyJ..."
       };

4. Publicera om mappen. På startsidan visas nu knapparna "Femmanalaget online" och "Tre klubbar online".

**Vem är jag?** kan spelas själv (knappen "Spela själv", fungerar utan Supabase och utan internet efter att sidan laddats) eller online med 2–8 spelare. Alla ser samma ledtråd, en ny kommer var 20:e sekund, och rätt svar ger 10, 8, 6, 4 eller 2 poäng beroende på ledtråd. Man kan svara en gång per ledtråd. Värden bedömer svaren, så ett fel svar syns bara för den som gissade.

**Högre eller lägre?** kan spelas själv (knappen "Spela själv") eller online med 1–8 spelare. Fem frågor, 30 sekunder per fråga, ett poäng per rätt svar. Alla får samma två spelare och samma fråga. När frågan är slut visas de verkliga siffrorna och alla klickar Redo för att gå vidare. Värden rättar, så siffrorna skickas inte ut i förväg.

Bra att veta:
- Anon-nyckeln är gjord för att ligga i webbsidor. Använd aldrig `service_role`-nyckeln.
- Matchen bor i värdens webbläsare. Stänger värden fliken eller tappar nätet avslutas matchen för alla. En spelare som tappar anslutningen får noll poäng på frågan.
- Gratisprojekt i Supabase pausas efter ca en veckas inaktivitet. Logga in och klicka Restore om onlineläget slutar svara.
- Onlineläget kräver att sidan är publicerad på egen adress. Det fungerar inte i Claude-artefakten.

## Uppdatera spelardatan

    python3 uppdatera-data/build_players_data.py .

Skriptet hämtar de CSV-filer som behövs från GitHub, räknar unika seniorklubbar per spelare och skriver en ny `players.json` (flytta den till `data/`). Kör sedan `python3 uppdatera-data/build_vemarjag.py players.json .` för att bygga om ledtrådarna (`vemarjag.json`) och `python3 uppdatera-data/build_hogrelagre.py players.json .` för statistiken (`hogrelagre.json`). Ladda sedan upp de nya filerna. Hela körningen tar några minuter (transferfilen är ca 80 MB). Bara Python 3 behövs, inga extra paket.

## Uppdatera all data (ett kommando eller en knapp i GitHub)

`uppdatera-data/uppdatera.py` bygger om alla JSON-filer i rätt ordning, kontrollerar dem (giltig JSON, inte tom, inte plötsligt mycket mindre än förra gången) och ersätter de gamla filerna först när allt är godkänt.

**I GitHub (funkar från mobilen):** Actions > "Uppdatera spel-data" > Run workflow. Välj "alla" (eller några delar). Utan "publicera" blir det en provkörning och en zip att ladda ner under körningen (Artifacts). Med "publicera" sparas filerna direkt i repot. Den körs också automatiskt den 1:a varje månad och sparar då i repot. Tar ungefär 5–10 minuter.

**På din dator:**

    python3 uppdatera-data/uppdatera.py --data /sökväg/till/datalake/transfermarkt            (provkörning)
    python3 uppdatera-data/uppdatera.py --data /sökväg/till/datalake/transfermarkt --skriv    (spara)

Frågorna skapas av skripten ur datan. Nya Topp 10-listor lägger du till i `build_topp10.py`.

## Datakälla och villkor

Spelardatan kommer från https://github.com/salimt/football-datasets, som i sin tur bygger på Transfermarkt. Repot har ingen licensfil. Det är fint att dela med kollegor, men kolla villkoren innan du publicerar det brett eller tjänar pengar på det.

## Ledtrådarna i Vem är jag?

Ledtrådarna är blandade och byggs av `uppdatera-data/build_vemarjag2.py` (den gamla `build_vemarjag.py` finns kvar, och den nya använder delar av den). Allt kommer ur datasetet (Transfermarkt): födelseort och år, seniordebut (säsong), lagkamrater, utlåningar, ligor (Premier League, La Liga m.fl.), matcher i Champions League, mål, assist och nollor sedan 2000/01, bästa ligasäsong, röda kort, marknadsvärde, övergångssumma, landslagsdebut, när spelaren lade av, klubbar, klubbarnas länder, position, fot och längd.

Ledtråd 1 (10 p) är en svårare uppgift som slumpas från ungefär ett dussin typer, ledtråd 2 och 3 är medelsvåra, ledtråd 4 listar kända klubbar, och ledtråd 5 (2 p) är nästan en gåva med land, nuvarande eller senaste klubb, landskamper och ibland kända lagkamrater. Varje spelare har två olika frågor, och varje fråga kontrolleras mot hela datasetet så att bara en spelare passar på alla fem ledtrådar. Siffror är avrundade nedåt ("minst 80 landskamper"). Titlar och utmärkelser finns inte i datasetet och används därför inte. Så bygger du om filen:

```
python3 uppdatera-data/build_vemarjag2.py data/players.json data --local <mapp med datalake/transfermarkt>
```

## Statistiken i Högre eller lägre?

Alla siffror räknas ur datasetet (Transfermarkts statistik per spelare, tävling och säsong), summerat över hela karriären: mål, assist, matcher och gula kort i Champions League, Premier League, LaLiga, Serie A, Bundesliga, Ligue 1 och Europa League, bästa enskilda säsongen i de stora ligorna, landskamper och landslagsmål, antal klubbar, högsta marknadsvärde, dyraste övergången och längd. Titlar, utmärkelser och VM/EM-statistik finns inte i datasetet och används därför inte. Spelarbilder används inte. Två spelare med jämna värden ställs mot varandra (de flesta dueller skiljer under 10 %).

## Startsidan
Först väljer man Solo (spela själv) eller Online (flera spelare, varsin enhet). Det går inte längre att spela flera på en enhet: Solo är alltid en spelare, och vill man spela tillsammans kör man online.
- **Solo:** adress `#solo` (äldre `#offline`-länkar skickas hit). En spelväljare där man sveper i sidled mellan spelen (pilar och prickar på dator) och trycker på det man vill spela.
- **Online:** man väljer **Skapa match** eller **Gå med i match**. Bara värden väljer spel (samma svepväljare). De som går med skriver bara in sitt namn och matchkoden, och får värdens spel automatiskt. Länken som värden kopierar (`?join=KOD#online-ga-med`) öppnar direkt "Gå med" med koden ifylld. Äldre länkar med ett spel i adressen fungerar fortfarande.
Själva spelen och onlinelogiken är oförändrade.

### Byta spel i samma lobby
När en omgång är klar (och efter sista spelet i en Maraton) visar slutskärmen **Byt spel**. Värden väljer ett annat spel, och då behåller alla lobbyn, matchkoden och spelarna. Poäng och omgångar nollställs, och spelarna klickar Redo igen. Övriga spelare ser vilket spel värden valt. Mitt i en Maraton går det inte att byta. Det finns inte när man spelar själv.

### Antal omgångar
I lobbyn väljer värden **antal omgångar (1–5)** för Tre klubbar, Vem är jag?, Högre eller lägre? och Fyra alternativ, både online och när man spelar själv. De andra spelarna ser valet men kan inte ändra det. Standard är 5. Femmanalaget är alltid en omgång med fem lag. I Maraton gäller valet frågor per spel (som förut). Offline-läget för Tre klubbar och Femmanalaget (turas om på en enhet) har sina egna inställningar.

## Namn och klubblottning

- **Enordssvar:** man kan inte chansa på bara "José" eller "Gomez". Ett enda ord godkänns bara om det pekar ut en spelare tydligt: spelaren har ett enda namn (Neymar), ordet finns i högst två spelares namn (Zlatan, Mbappé), eller ordet inte är generellt (högst 70 spelare med det) och spelaren är tydligt mest känd av dem (Kane, Rooney, Salah). Annars svarar spelet "för vagt, skriv förnamn och efternamn". Stavfel och smeknamn ("Mo Salah") tolereras som förut. Konstanterna `NAME_COMMON_MAX`, `NAME_DOMINANCE` och `NAME_MIN_FAME` i `index.html` styr det. Gäller alla spel där man skriver en spelare, även Vem är jag?.
- **Klubblottning:** varje klubb får en "färskhet" efter hur länge sedan den lottades (minnet sparas per webbläsare, 120 klubbar bakåt). Nyss lottade klubbar får mycket låg chans, äldre klubbar växer tillbaka gradvis. Mindre kända klubbar lottas sällan: Femmanalaget 45 % storklubbar, 40 % stora klubbar, 15 % övriga (Tre klubbar 45/45/10). Lågprocenten använder samma färskhetsprincip. Minnet ligger i värdens webbläsare, så byter ni värd får den nya värden en egen historik.

## Lägen i Femmanalaget

När man öppnar Femmanalaget väljer man först läge. Varje läge har en beskrivning, och i startvyn finns knappen "Byt läge".

- **Klubbar:** ett poäng för varje seniorklubb spelaren har representerat (som förut).
- **Antal mål:** lika många poäng som spelaren har gjort mål, för alla klubbar tillsammans. Mål i klubblag räknas från säsongen 2000/01 (så långt Transfermarkt-datan går), landslagsmål ingår inte. Datan ligger i `mal.json`.
- **Längd:** lika många poäng som spelaren är lång i centimeter (en 200 cm lång målvakt ger 200). Spelare utan registrerad längd ger 0, och längder under 150 eller över 215 cm bedöms som fel och tas bort. Cirka 83 % av spelarna har en längd. Datan ligger i `langd.json`.

Online väljer värden läge i lobbyn (och igen efter en omgång), gästerna ser valet. Värdens webbläsare räknar om poängen ur sin egen data och kontrollerar att spelaren spelat i klubben, så ett påhittat poängvärde godtas inte. Rekorden sparas separat per läge. I Maraton är Femmanalaget alltid klubbläget.

**Lägga till ett nytt läge:** i `js/core/fs.js`, leta efter `FEM_MODES`. Lägg till ett objekt (namn, beskrivning, `pts(svar)` som räknar poängen, `unit` för enheten, valfri `load()` för extra data, `recGame` och `best`) och lägg dess id i `FEM_ORDER`. Lägesväljaren, beskrivningen, offline, online och rekord bygger på registret. Nytt rekordspel kräver också en rad i `submit_result` i `rekord.sql` (se raden för `femmanalaget-mal`) och en omkörning av filen.

## Lågprocenten, läget Spelare

Lågprocenten har två lägen som värden (eller du själv i ensamläget) väljer i lobbyn: **Klubb eller land** (som tidigare) och **Spelare**. I Spelare-läget visas en känd spelare och du skriver en klubb han har spelat i. Poängen (1–100) räknas ur tre saker: hur okänd klubben är (hur få kända spelare som har spelat där), hur få matcher spelaren gjorde där, och hur längesedan han lämnade klubben. Ett svar i storklubben där han spelade i tio år ger några få poäng, en kort utlåning till en liten klubb för många år sedan kan ge över 80. Fel eller saknad klubb ger 0.

- **Data:** `lpspelare.json` (cirka 250 världsstjärnor: en handplockad lista `CURATED` överst i skriptet plus alla med mycket högt marknadsvärde, minst två klubbar) byggs av `uppdatera-data/build_lpspelare.py`. Lägg till fler spelare genom att skriva deras namn i `CURATED` (namn som saknas i datan skrivs ut när skriptet körs). Vikterna står överst i skriptet (`W_OBSC`, `W_FEW`, `W_OLD`, `STRETCH`). Ungdoms- och akademilag filtreras bort med `JUNK`.
- **Klubbnamn:** Det går att skriva klubben utan lagtyp (FC, AC ...), med liten bokstav, med små stavfel och med några smeknamn (Man Utd, Barca, Juve, Spurs, Wolves). Är namnet för kort eller passar flera av spelarens klubbar ("Real") ber spelet om hela namnet.
- **Rekord:** Spelare-läget har ingen rekordlista, eftersom databasens poänggräns (`rekord.sql`) är gjord för det andra läget.
- Byggs med `uppdatera.py` (steget `lpspelare`, efter `players`).

## Unika svaret (bara online, 2–8 spelare)

Alla får samma fråga, till exempel "Nämn en spelare som har spelat i både Fiorentina och Juventus" eller "Nämn en spelare från Senegal som har spelat i Ligue 1". Alla skriver en spelare som passar, och sedan visas svaren tillsammans.

- **Poäng:** unikt svar +3, svar som någon annan också skrivit −2 var, inget svar alls −1 (frånkopplad spelare 0) och ett svar som inte passar frågan 0. Poängen kan alltså bli negativ.
- **Omgångar och tid:** värden väljer 1–5 omgångar och "Med timer" (30 sekunder) eller "Utan timer" före start.
- **Kontroll:** värden kontrollerar att spelaren finns bland dem som passar frågan i `unik.json`. Det är namnet som räknas, så "Ronaldo" och "Cristiano Ronaldo" blir samma svar.
- **Frågorna:** `unik.json` (cirka 170 frågor) byggs av `uppdatera-data/build_unik.py`. Varje fråga är smal: 8–60 giltiga spelare varav 3–9 riktigt kända, så alla tänker på samma uppenbara svar men det finns fler att hitta på. Typer: land + storklubb ("en norrman i Manchester United"), land + position + storklubb, två storklubbar ihop, och handplockade listor (Ballon d'Or, VM-vinnare med sju landslag). Listorna ligger överst i `LISTS` i skriptet och kan utökas med fler lag eller vinnare. Hur ofta varje typ dras styrs av `UNSHARE` i `index.html`.
- **Ingen rekordlista** för det här spelet.
- **Bara online:** Spelet går inte att spela ensamt, så kortet göms i Solo-läget. Det styrs av attributet `data-online-only="1"` på kortet och listan `ONLINE_ONLY` i `js/core/router.js`. Nya spel som bara fungerar online gör du likadant.
- **Fritext** ("nämn något man ser på en match") finns inte än. Det kräver en mänsklig bedömare eftersom spelet inte kan avgöra vad som är samma svar.
- Bygg om frågorna med `uppdatera.py` (steget `unik`) eller kör `build_unik.py` själv. Det körs efter `lagprocenten`.

## Lågprocenten
Du får en storklubb eller ett land. Skriv en spelare som har spelat för laget: ju mindre känd spelaren är, desto fler poäng (1–100). Zlatan på Sverige ger 1 poäng, en bortglömd reserv kan ge 90. Ett svar per omgång, 30 sekunder, fel lag ger 0. Spelas solo eller online (2–8 spelare), värden väljer antal omgångar (1–5), och rekord sparas som i övriga spel (kör om `supabase/rekord.sql` en gång). Spelet ingår inte i Maraton.

Alla svar kontrolleras mot Transfermarkt-datan: spelaren måste finnas bland dem som har spelat för klubben (inklusive lån och moderklubb) eller har minst en A-landskamp för landet. Värden räknar själv om poängen ur sin egen `lagprocenten.json`, så en gäst kan inte skicka in en egen poäng.

### Så räknas kändhetsindexet
`uppdatera-data/build_lagprocenten.py` räknar ut ett index per spelare från fyra signaler, var och en både som rang bland alla spelare i datasetet och som absolut nivå (så att toppen skiljs åt):
1. högsta marknadsvärde genom karriären,
2. landskamper och landslagsmål (bara A-landslag),
3. matchminuter i Champions League, Europa League och de fem stora ligorna, vägda efter klubbens storlek,
4. mål och assist på samma scener (väger lite för försvarare och inget för målvakter).
Antal klubbar eller landskamper används alltså aldrig ensamt. Riktigt hög nivå på en enskild signal (en ung stjärna, en landslagsveteran) lyfter indexet. Indexet justeras sedan efter närhet i tiden: aktiva spelare, särskilt unga talanger som just kommit upp (Max Dowman på Arsenal), räknas som mer kända än deras tunna data säger, och spelare som slutade för länge sedan räknas som mindre kända (de ger mer poäng). Stjärnor påverkas knappt, så Henry och Saka ligger kvar nära 1. Justeringen styrs av `recency_adjust` i skriptet.
Poängen sätts sedan efter rang bland alla som har spelat för just det laget, blandat med spelarens absoluta kändhet: mest känd i laget = 1, minst känd = 100.

Det är en uppskattning, inte en sanning. Datan har inga uppgifter om tiden före år 2000 (minuter) eller 2004 (marknadsvärde), så äldre legender får något högre poäng än de borde, och spelare som saknas i Transfermarkt-datasetet (till exempel några svenska landslagsspelare) går inte att svara med. Köra om skriptet efter en datauppdatering: `python3 build_lagprocenten.py .. --players ../data/players.json` (eller `--local mapp`), och lägg `lagprocenten.json` bredvid `index.html`. `--explain "namn"` visar underlagen för en spelare.

## Bokstavsjakten

Ett känt spelarnamn visas med gömda bokstäver (till exempel `R**N**`). Första bokstaven syns alltid, och under 30 sekunder avslöjas fler. En bokstav är gömd tills tiden är slut. Varje sekund som är kvar vid rätt svar är en poäng (svar efter 3 sekunder ger 27, max 30). Man får gissa flera gånger, och efter ett fel är det en kort paus. Stavfel på längre namn går bra, och man kan skriva hela namnet ("Wayne Rooney"). Värdens enhet håller ordet hemligt och rättar, så ingen kan fuska. Orden ligger i `kanda.json` (cirka 160 välkända spelare med ett känt namn). Listan byggs med `uppdatera-data/build_kanda.py` och kan redigeras för hand: raderna är `[ORD, spelar-id, fullt namn, känd-index]`. Kör om SQL-filen så att rekord för spelet godkänns.

## Timer av eller på

Före matchen kan värden välja "Med timer" eller "Utan timer" i Femmanalaget, Tre klubbar, Högre eller lägre, Fyra alternativ, Lågprocenten, Spelarkedjan och Topp 10, och i Solo i Femmanalaget och Tre klubbar. Utan timer finns ingen tidsgräns, och man kan hoppa över en fråga (0 poäng). Online är det värden som kan gå vidare om någon fastnar, och i sololäge är knappen "Hoppa över frågan". Utan timer sparas inga rekord. Spelen som bygger på tid (Bokstavsjakten och Vem är jag?) och Maraton har ingen timerinställning. I Spelarkedjan är tiden 20 sekunder per tur, och utan timer kan man passa i stället.

## Spelarkedjan

2–8 spelare online, eller Solo (en spelare). Ett känt namn visas och spelarna turas om att skriva nästa spelare. Alla har tre liv, och ett liv förloras när tiden går ut eller när man passar (knappen "Passa" kräver två tryck så att man inte passar av misstag). Fel namn eller fel spelare ger ett meddelande och man får gissa igen. Ingen får användas två gånger. Sist kvar med liv vinner, och efter matchen kan man spela igen eller byta spel. Inga rekord och inget val av antal omgångar. Värden håller kedjan och rättar.

**Lottning av vem som börjar.** I Spelarkedjan och Topp 10 lottar värden vem som börjar när matchen startar. Alla ser en tärning och en roulette som hoppar mellan spelarkorten, saktar in och stannar på en spelare, och sedan visas till exempel "Linus börjar!". Under lottningen (cirka 4 sekunder) går det inte att svara, och tiden för första turen startar när den är klar.

Värden väljer före matchen:

- **Läge.** *Lagkamrater*: man ska ha spelat med föregående spelare i samma seniorklubb minst 6 månader samtidigt (lån räknas, ungdoms-, B-lag och landslag räknas inte). *Sista bokstaven*: efternamnet ska börja på sista bokstaven i föregående spelares efternamn (Zlatan, Nedved, Dida, Anelka). Man kan skriva förnamn och efternamn eller bara efternamn. Efternamnet är sista ordet utan Jr/Junior, och för namn som "van Dijk" går både V och D. Å, ä, é och liknande räknas som vanliga bokstäver. I det läget räknas alla spelare i datan, och startnamnen kommer från `kanda.json`.
- **Timer.** Med timer är det 20 sekunder per tur. Utan timer finns ingen tidsgräns, och den som inte kan svara kan passa. Om den som står på tur lämnar matchen utan timer förlorar den personen ett liv direkt.

Lagkamratläget använder `kedja.json`. Datasetets egen lagkamratlista är för tunn (Zlatan har bara 6 lagkamrater där), så perioderna räknas ur övergångshistoriken. Spelarna där är de med marknadsvärde över 1 miljon euro eller minst 40 landskamper, ungefär 19 000 stycken. Bygg om filen med `python3 uppdatera-data/build_kedja.py players.json . --local <mapp med datalake/transfermarkt>`.

## Topp 10

2–8 spelare online, eller Solo (en spelare). Spelet visar en fråga med en dold topp 10-lista, till exempel "Spelare som har spelat med Manuel Neuer" eller "Flest mål i Champions League". Spelarna turas om att skriva en spelare. Finns spelaren på listan avslöjas platsen med namn och siffra (1 är flest, 10 är tionde flest). Finns spelaren inte på listan, går tiden ut eller man passar förlorar man ett liv. Dubbletter och namn som inte matchar någon spelare kostar inget liv, man får bara gissa igen. Är alla tio platser hittade kommer en ny lista, och spelet fortsätter tills bara en har liv kvar. Efter matchen visas den sista listan med de platser som ingen hittade. Värden väljer timer av eller på som i Spelarkedjan (20 sekunder per tur). Inga rekord.

Listorna ligger i `topp10.json` (94 stycken) och är handplockade så att bara kända spelare och storklubbar är med. Värden håller hela listan, och övriga spelare ser bara de platser som avslöjats. Namnen jämförs mot listans tio namn (stavfel, bara efternamn, utan accenter och namn som "Ole Gunnar Solskjær" går bra). Finns två med samma efternamn skriver man förnamn också. Skriver man en riktig spelare som inte finns på listan förlorar man ett liv.

Frågorna är:

- **Lagkamrater (10):** spelat med Neuer, Messi, Cristiano Ronaldo (i Real Madrid), Modrić, Rooney (i Manchester United), Beckham, Lampard (i Chelsea), Gerrard (i Liverpool), De Bruyne och Agüero (i Manchester City). Rankat efter antal gemensamma matchminuter i samma klubb.
- **Ligor och Champions League (4):** flest mål, flest straffmål (Champions League), flest assist i Premier League och La Liga.
- **Klubbar (26):** flest Champions League-mål eller -assist, ligamål, matcher och assist för Barcelona, Real Madrid, Manchester United, Manchester City, Liverpool, Chelsea, Arsenal, Bayern, Milan, PSG och Atlético.

Siffrorna kommer från Transfermarkt-datan. Den innehåller bara spelare som varit aktiva efter år 2000, så äldre legender (till exempel Alan Shearer eller Bobby Charlton) saknas, och klubblistorna anges som "spelare som har spelat efter år 2000". Listorna kontrolleras vid bygget så att det inte blir delad tionde plats. Landslagslistor är utelämnade eftersom landskamper i datan inte är fullständiga. Bygg om med `python3 uppdatera-data/build_topp10.py -v` från mappen som innehåller `ds/tm/` (CSV-filerna från datalake/transfermarkt) och `fotbollsspelen/`.

## Maraton

Maraton spelar en omgång av varje spel i följd: Femmanalaget, Tre klubbar, Vem är jag? och Högre eller lägre?. Värden väljer i lobbyn 1–5 frågor per spel (3 ger till exempel 3 klubbar i Femmanalaget, som då blir ett lag på 3 spelare, och 3 frågor i varje annat spel). Före varje nytt spel visas en kort beskrivning av vad man ska göra. Varje spel följer sina vanliga regler och Redo-flödet gäller mellan frågorna och mellan spelen. Poängen från de fyra spelen läggs ihop till en total, så spel med många möjliga poäng (Vem är jag? max 50) väger tyngre än Högre eller lägre? (max 5). Går att spela själv eller online, och svårighetsgraden för Vem är jag? väljs av värden i lobbyn eller efter Tre klubbar. Ingen ny data behövs.

## Hur klubbarna lottas

- Det finns cirka 100 klubbar i tre nivåer: storklubbar, övriga stora klubbar och fler välkända klubbar. I Femmanalaget är ungefär 30 / 30 / 40 % av klubbarna från respektive nivå, så lottningen blir mer utspridd. Högst två klubbar per land i samma lottning.
- Klubbar som lottats de senaste omgångarna får mycket lägre chans att komma igen. Minnet sparas i värdens webbläsare och används både i Solo och online.
- Tre klubbar drar mest från de två första nivåerna. Varje fråga har minst en känd spelare som spelat i alla tre klubbarna och minst åtta kända spelare som spelat i två av dem. Kända spelare är markerade med ett fält `fame` i `players.json` (högsta marknadsvärde plus storklubbar). Om `players.json` saknar fältet fungerar spelet ändå, men utan det urvalet.

## Så räknas poängen

- Unika klubbar per spelare, efter klubb-ID, så återvändande till en klubb räknas en gång.
- Lån räknas. Ungdoms-, B-/reserv- och "klubbar" som Retired och Without Club räknas inte.
- Datasetet har mest spelare från senare år, så äldre legender saknas.

## Fyra alternativ

Fem blandade frågor per omgång, fyra svarsalternativ, ett rätt, 30 sekunder per fråga, en poäng per rätt svar. Spelas solo eller online (samma regler för Redo som Högre eller lägre?). Varje fråga lottas från en slumpad kategori (högst en per kategori i en omgång när det går), så man vet aldrig vad nästa handlar om. Rätt svar finns bara hos värden tills frågan rättas. De senaste 500 frågorna kommer inte igen på samma enhet. Spelet hämtar ingenting från internet under spelets gång, bara de lokala JSON-filerna. Fyra alternativ ingår inte i Maraton.

### Svårighetsgrad
Lobbyn har samma nivåväljare som Vem är jag?: Lätt, Medel, Svår och Blandad (standard). Varje fråga har ett fält `l` (1–3) i `fyra-alternativ.json`. Det är en **uppskattning**, inte uppmätt: poängen bygger på frågetyp, spelarens berömdhet, hur gammal säsongen är, klubbens storlek och hur nära siffriga alternativ ligger. Nivåerna har lika många frågor var och alla kategorier finns på alla nivåer (utom där typen avgör, till exempel är poängfrågor bara Medel/Svår). Om en nivå tar slut släpps nivåkravet. Extra frågor från Wikidata utan `l` får en fast nivå (smeknamn svår, grundår och arenor medel).
Sätt nivåer på ett färdigt bibliotek utan att lotta om frågorna: `python3 -I build_fragor.py --rate ../data/fyra-alternativ.json --players ../data/players.json`

### Vad biblioteket innehåller
Byggt ur samma Transfermarkt-data som resten av spelen (`uppdatera-data/build_fragor.py`):
tabeller (vinnare, tvåa, sist, poäng, flest mål, minst insläppta i sju ligor 1992–2024, bara kompletta säsonger), tränare (tränare när laget vann ligan), titlar, födelseland, nationalitet, födelseår, födelsestad, äldst/yngst, klubbar (har/har aldrig spelat i), övergångar (från klubb, år, dyraste) och statistik (vem har flest).
Alla svar är direkt hämtade eller räknade ur datan, och förklaringen efter varje fråga säger hur. Tränaren är den som Transfermarkt anger vid säsongens slut, och övergångssummor är Transfermarkts euro-värden. Fakta som inte finns i datan (smeknamn, grundår, arenor, rekord) finns inte i det lokala biblioteket.

Uppdatera: `python3 -I build_fragor.py --local <mapp med CSV-filerna> --players ../data/players.json --hl ../data/hogrelagre.json --out ../data/fyra-alternativ.json`

### Wikidata (valfritt, otestat)
`uppdatera-data/build_wikidata.py` hämtar smeknamn, grundår och hemmaarenor för klubbar i åtta ligor via SPARQL och skriver `fragor_wikidata.json`. Det skrevs utan tillgång till Wikidata och har bara testats mot en påhittad testfil, aldrig mot riktiga Wikidata. Kör det själv (`python3 build_wikidata.py --out ../fragor_wikidata.json`), kontrollera liglistan (QID) i utskriften och titta igenom några frågor innan du lägger filen bredvid `index.html`. Saknas filen fungerar spelet ändå.

## Rekord (valfritt, kräver Supabase)

Spelet sparar rekord automatiskt när en omgång är klar. Ingen skriver in något själv: det bästa resultatet per **spel, antal omgångar och nivå** (nivå gäller Vem är jag?, Fyra alternativ och Maraton) sparas, och slår någon det ersätts rekordet med namn och poäng. Tangerar någon rekordet delar de det (båda namnen visas). Lobbyn visar rekordet för valda inställningar, och slutskärmen visar "Nytt rekord!" eller "Delar rekordet!". Det gäller online, när man spelar själv (skriv ditt namn i fältet, annars sparas inget) och Tre klubbar/Femmanalaget på en enhet (där sparas inte standardnamnen "Spelare 1" osv).

### Så sätter du upp det
1. Öppna ditt Supabase-projekt, **SQL Editor**, **New query**, klistra in hela `supabase/rekord.sql` och tryck **Run**. Det går bra att köra igen.
2. Inget mer: `config.js` med samma URL och nyckel används. Saknas tabellen eller svarar inte Supabase fungerar spelen som vanligt, bara utan rekord.
3. Ladda upp den nya `index.html`.

### Hur det skyddas mot fusk
Allt körs i webbläsaren, så det går inte att göra helt fusksäkert. Skyddet är:
- Webbläsaren kan bara **läsa** och anropa funktionen `submit_result`. Den kan inte skriva, ändra eller radera direkt i tabellen.
- Funktionen avvisar ogiltiga värden: okänt spel, fel antal omgångar eller nivå, tomt namn och poäng över det högsta möjliga för spelet (Tre klubbar 3 per omgång, Vem är jag? 10, Högre eller lägre? och Fyra alternativ 1, Femmanalaget högst 200 (Antal mål högst 5000), Lågprocenten 100 per omgång, Maraton 54 per omgång).
- Högst 10 sparade resultat per minut och 60 per timme från samma anslutning.
- Det som sparas är bara rekord och delade rekord, i en logg. **Tar du bort en rad går rekordet automatiskt tillbaka till det tidigare bästa.**
Kvar att veta: en tekniskt kunnig person kan fortfarande skicka in ett orimligt-men-möjligt resultat (till exempel exakt maxpoäng). Det syns i loggen.

### Hantera rekord (SQL Editor)
```
select id, game, qn, level, name, points, created_at from public.results order by id desc limit 30;
delete from public.results where id = 123;            -- ta bort en rad du inte tror på
delete from public.results where game = 'tre-klubbar'; -- rensa ett spel
```
Poängen i Högre eller lägre? och Fyra alternativ är högst lika med antal omgångar, så ett full poäng kan inte slås. Då visas alla som nått det som delat rekord.

## High score

Tredje kortet på startsidan (Solo, Online, High score) öppnar `#highscore`: ett kort per spel med bästa resultatet för 5 omgångar, och "Visa alla omgångar" för 1–4. Femmanalaget (Klubbar, Antal mål, Längd), Vem är jag?, Fyra alternativ och Maraton har flikar. Datan läses ur samma `records`-vy som rekordraden i lobbyn, så ingen SQL behövs. Spelarkedjan, Topp 10, Unika svaret och Lågprocentens spelarläge har inga rekord. Spel i `FS_HIDDEN` visas inte.

## Klubbkoll

Flervalsspel (fyra alternativ, 5 frågor, 30 sekunder, nivåer Lätt/Medel/Svår/Blandad) om arenor och smeknamn: "Vilken klubb spelar på Anfield?", "Vilken klubb kallas The Red Devils?", "Vilken arena spelar Borussia Dortmund på?" och "Vilket smeknamn har Juventus?". Det kör samma motor som Fyra alternativ men har en egen frågefil, `klubbkoll.json`. Det finns online och för en spelare. Inga rekord, så ingen SQL behövs.

Datan är handskriven i `uppdatera-data/klubbar_data.py` (cirka 100 klubbar med arena, stad och smeknamn) och är alltså inte hämtad från något API, så den ingår inte i uppdateringsknappen. Lägg till eller rätta en klubb genom att ändra en rad där och köra `python3 uppdatera-data/build_klubbkoll.py .` i spelmappen. Skriptet skriver också `klubbar.csv` med alla klubbar för granskning. Smeknamn som flera klubbar delar ("The Blues") och arenor som flera klubbar delar (San Siro, Stadio Olimpico) används inte som svar på "vilken klubb"-frågor. Nivån följer klubbens nivå (1 världsstjärna, 2 känd, 3 svårare).

## Inloggning med Google

Av som standard. Knappen "Logga in med Google" visas bara när `login: true` står i `config.js`. Gäster kan alltid spela som vanligt. Inloggningen fyller i namnet automatiskt och sparar en profil med plan (`free` eller `paid`) i Supabase, redo för en framtida betalversion. Rekord, onlinematcher och alla spel fungerar som förut och använder inte kontot än.

**1. Google Cloud (gratis)**
1. Gå till https://console.cloud.google.com och skapa ett projekt, till exempel "Fotbollsspelen".
2. Öppna Google Auth platform (eller APIs & Services, OAuth consent screen) och välj Get started. Fyll i appnamn (Fotbollsspelen) och din e-post, välj Audience: External.
3. Under Branding lägger du till `<ditt-projekt>.supabase.co` som Authorized domain (projektet ser du i Supabase under Project Settings, API, Project URL).
4. Under Audience trycker du Publish app, så att alla kan logga in och inte bara testanvändare. Standardbehörigheterna (e-post, profil) kräver ingen granskning.
5. Under Clients väljer du Create client, typ Web application.
   - Authorized JavaScript origins: din sidas adress, till exempel `https://limpan296.github.io`.
   - Authorized redirect URIs: `https://<ditt-projekt>.supabase.co/auth/v1/callback`.
6. Kopiera Client ID och Client secret.

**2. Supabase**
1. Authentication, Sign In / Providers, Google: slå på, klistra in Client ID och Client secret, Save.
2. Authentication, URL Configuration: sätt Site URL till din sidas adress (`https://limpan296.github.io/` eller sidans riktiga adress inklusive undermapp) och lägg samma adress med `**` sist (till exempel `https://limpan296.github.io/**`) under Redirect URLs.
3. SQL Editor, New query: klistra in hela `supabase/konton.sql` och tryck Run (går bra att köra igen).

**3. Webben**
1. Byt ut `index.html`.
2. Sätt `login: true` i `config.js`.
3. Öppna sidan, tryck "Logga in med Google" och logga in. Namnet ska synas överst. Under Authentication, Users i Supabase ser du kontot, och under Table Editor, profiles finns en rad med plan `free`.

**Betalande användare (tills betalning finns):** kör i SQL Editor `update public.profiles set plan = 'paid' where id = '<användarens id>';`. Då visas märket Premium bredvid namnet. Användare kan inte ändra sin egen plan.

## Fyll i luckan (online, 3–8 spelare)
Alla fyller i samma lucka ("Den mest överskattade spelaren är ______"). Sedan visas svaren anonymt och alla röstar på det bästa (inte sitt eget). Varje röst är en poäng, och först efteråt visas vem som skrev vad. Identiska svar slås ihop och författarna delar rösterna. Frågorna ligger i `psyk.json` (en lista med strängar som innehåller `______`). Ingen SQL och inga rekord.

## Inbördes möten (head to head)

Efter en onlinematch visas "Linus: 12 vinster · 3 oavgjorda · Anna: 10 vinster" för varje motspelare, summerat över alla matcher ni spelat mot varandra.

- **Uppsättning:** Kör `supabase/inbordes.sql` en gång i Supabase (SQL Editor, Run). Den går att köra om. Utan den visas ingen rad och inget annat påverkas.
- **Vem är vem:** Ett slumpat id som skapas i webbläsaren (`d:...`, i `localStorage` som `fs-did`), eller kontots id (`u:...`) när man är inloggad. Inte IP-adress och inte namn. Namnet visas som det skrevs in i matchen.
- **Vad som räknas:** Alla onlinematcher med minst två olika spelare. Vinst är högst poäng, lika poäng är oavgjort. I Topp 10 och Spelarkedjan vinner den som står kvar.
- **Spelare som byter enhet:** Ett gästid hör till en webbläsare. Spelar man som gäst på mobilen och som inloggad på datorn blir det två olika spelare i statistiken.
- **Integritet:** Tabellerna `matches` och `match_players` är låsta för webbläsaren. Man kan bara skicka in en match och fråga om sina egna möten mot spelarna i den pågående matchen. Texten om vad som sparas bör nämna detta.
- **Fusk:** Värden skickar in resultatet, så en värd som vill kan skicka in ett påhittat resultat.

## Versionsnummer

Versionen visas längst ned på sidan ("V 1.0.0") och styrs av en enda rad i `js/version.js`. Höj den vid varje uppdatering: tredje siffran för rättningar, mittersta för nya funktioner eller spel, första för stora ändringar.

## Solo

Solo är alltid en spelare. Det finns inget val av antal spelare och inga namnfält för flera. Namnet du skrivit en gång (eller loggat in med) fylls i automatiskt och delas med onlinespelen. Spelarkedjan och Topp 10 går på samma spelmotor som online, men lokalt med en spelare. Flera spelare på en enhet finns inte längre, så vill man spela tillsammans kör man online.

## Avspark före matchstart

Före första frågan i varje match visas en avsparkssekvens på 1,4 sekunder: en boll på mittpunkten, texten "AVSPARK!", en visselpipa och bollen som sparkas iväg mot ett hörn. Sedan en kort paus på tom plan, och därefter visas "Fråga 1" lika länge som förut. Ett tryck på skärmen (eller Enter, mellanslag och Esc) stänger animationen direkt.

- **Var:** `js/core/kickoff.js` (`window.FSKick`) och `css/kickoff.css`. Animationen är ren CSS. Ljudet syntetiseras med Web Audio (en oscillator på 2200 Hz med vibrato, cirka 0,4 s) och använder ingen ljudfil.
- **Online och Solo i onlinemotorn:** Sekvensen läggs över det första introt. Värden lägger till avsparkens tid (1,4 s) på det första introt, så att "Fråga 1" fortfarande visas i 2,5 sekunder efter animationen. Frågan och dess timer startar som förut när introt är slut, så poäng och synkronisering påverkas inte. Ett tryck stänger bara animationen.
- **Femmanalaget och Tre klubbar (Solo):** Första klubben och timern startar när animationen är klar eller avbruten.
- **Ljud:** "Ljud: på/av" i sidfoten. Valet sparas i webbläsaren (`fs-sound`). Webbläsare släpper bara fram ljud efter ett tryck på sidan.
- **Minska rörelse:** Med inställningen "minska rörelse" hoppas animationen och ljudet över, och introt får sin vanliga längd.
- **Längd:** Kan sättas med `kickMs` i `config.js` (millisekunder, standard 1400).

## Karriärvägen (Solo)

En spelares klubbar visas en i taget, äldsta först. Man gissar när man vill eller trycker "Visa nästa klubb". Fem omgångar.

- **Poäng:** Rätt gissning med en klubb visad ger 100 poäng, och varje extra klubb tar bort 15 (aldrig under 10). Ge upp eller "Visa svaret" på sista klubben ger 0. Max är 500 poäng. Ändra siffrorna överst i `js/games/karriarvagen-core.js` (`MAX_POINTS`, `STEP`, `MIN_POINTS`).
- **Gissningar:** Fel gissning kostar inget och ger ingen ny klubb. Namnsökningen är samma toleranta som i övriga spel (efternamn, smeknamn, stavfel).
- **Ingen timer och ingen snabbhetsbonus** i första versionen.
- **Data:** `data/karriarvagen.json`, byggd av `uppdatera-data/build_karriarvagen.py` (steget `karriarvagen` i `uppdatera.py`, efter `lpspelare`). Urvalet är spelare ur `lpspelare.json` eller med fame 90 eller mer, med minst tre olika seniorklubbar. Klubbarna ordnas efter när spelaren kom dit, och en klubb man återvänder till visas bara första gången. Spelare vars klubblista passar en annan känd spelare lika bra (någon med fame 30 eller mer som har spelat i alla klubbarna) tas bort.
- **Begränsningar i datan:** Karriären börjar vid spelarens första registrerade övergång, så en tidig klubb kan saknas. Datan slutar i oktober 2025.
- **Rekord:** Spelet `karriarvagen` med 100 poäng per omgång. Kör om `supabase/rekord.sql` (går bra att köra igen) så att databasen godkänner spelet. Utan det visas "databasen godkände inte värdena" när ett rekord ska sparas, men spelet fungerar.
- **Bara Solo:** Kortet har `data-solo-only` och syns inte i onlinevalet. Spelet är byggt som en egen vy (inte i onlinemotorn). Logiken ligger i `karriarvagen-core.js` så att ett onlineläge kan läggas till senare med en värd som äger svaret.
- **Gömma:** Lägg `"karriarvagen"` i `FS_HIDDEN` i `js/settings.js`.

## Ljudeffekter
`js/core/sfx.js` (`window.FSSfx`) syntetiserar fyra effekter med Web Audio, utan ljudfiler. De delar ljudkontext, upplåsning (första tryck, för iPhone) och "Ljud: på/av" med avsparkens visselpipa (`FSKick.audio()`).
- **Pling** vid godtaget svar (Solo och online). Fyll i luckan har inget pling, och en passning i Topp 10 ger inget.
- **Buzzer** (kort och svag) vid fel eller ogiltigt svar, och i Fyra alternativ och Högre eller lägre när facit visar fel val.
- **Tick** en gång per sekund de sista 10 sekunderna (högre ton de sista 3). Slutar när man svarat. I Vem är jag? tickar bara sista ledtråden.
- **Dubbel visselpipa** när tiden verkligen tar slut.
- **Fanfar** tillsammans med konfettin vid nytt rekord.
Två ljud låter aldrig samtidigt: pling och vissla hoppar över varandra, tick väntar, fanfaren spelas efter. Volymerna står i `sfx.js`.

## Integritet, radering och gallring
- **Integritetssidan** ligger på `#integritet` och är länkad från sidfoten. Kontaktuppgifterna (ansvarig, e-post, Supabase-region) fyller du i i `js/kontakt.js`. Tills det är gjort visas de som gulmarkerade `[FYLL I …]`.
- **Lokal lagring:** inga cookies. Bara namn, ljudval, spelar-id (`fs-did`), senaste frågor, bästa resultat och inloggningen (Supabase, bara efter inloggning) sparas i webbläsaren. Knappen "Rensa" på sidan tar bara bort sidans egna nycklar, eftersom localStorage delas med alla sidor på samma domän.
- **Radera konto:** knappen på integritetssidan (syns bara när man är inloggad) anropar `delete_my_account()` (`supabase/konto-radering.sql`), som tar bort inbördes möten, profil och inloggning (`auth.users`).
- **Gallring:** `supabase/gallring.sql` nollställer `client` (IP-adress) i `results` och `matches` efter 30 dagar, varje natt via pg_cron. Rekord och resultat ligger kvar.
- **Radera på begäran (gäster), kör i SQL Editor:**
  - Rekord under ett namn: `delete from public.results where name = 'Namnet' [and game = 'spel'];`
  - Inbördes möten för ett spelar-id som personen visat på integritetssidan: `delete from public.match_players where pkey = 'd:idet';`

## Typsnitt
Typsnitten ligger i `fonts/` (Inter 400/500/600 och Barlow Condensed 600/700, som WOFF2 med latin och latin-tillägg) och laddas av `css/fonts.css`. Sidan hämtar alltså ingenting från Google Fonts. Licens: `fonts/LICENSE.txt` (SIL Open Font License). Det enda externa som laddas vid sidvisning är Supabase-biblioteket från jsDelivr (`constants.js`, `auth.js`, `records.js`) och anrop till ditt Supabase-projekt.

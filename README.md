# Fotbollsspelen

Två fotbollsspel på en startsida. **Femmanalaget:** bygg ett lag med fem spelare, en storklubb per fråga. **Tre klubbar:** tre klubbar visas, skriv en spelare och få ett poäng för varje klubb han har spelat i. Du får ett poäng per klubb. 30 sekunder per fråga, 1–8 spelare på samma enhet.

Det är en helt statisk sida: inga servrar, inga konton och inga nycklar behövs.

## Filer

| Fil | Vad |
|---|---|
| `index.html` | Hela sidan: startsida, Femmanalaget, Tre klubbar, Vem är jag?, Högre eller lägre?, Fyra alternativ och Lågprocenten |
| `config.js` | Inställningar för onlineläget (Supabase-adress och nyckel) |
| `hogrelagre.json` | Statistik till Högre eller lägre? (34 kategorier för kända spelare) |
| `vemarjag.json` | Ledtrådar till Vem är jag? (900 frågor, byggda ur samma data) |
| `fyra-alternativ.json` | Frågebibliotek till Fyra alternativ (9 103 frågor i 11 kategorier) |
| `mal.json` | Antal mål per spelare (klubblag, från 2000/01) till läget "Antal mål" i Femmanalaget. Byggs med `uppdatera-data/build_mal.py` |
| `lagprocenten.json` | Lag (54 klubbar, 45 länder) med spelare och kändhetspoäng 1–100 till Lågprocenten. Byggs med `uppdatera-data/build_lagprocenten.py` |
| `fragor_wikidata.json` | Valfri. Extra frågor från Wikidata, byggs med `uppdatera-data/build_wikidata.py` |
| `supabase/rekord.sql` | SQL som skapar rekordtabellen i Supabase (kör en gång, se Rekord) |
| `players.json` | Spelardata (5,4 MB), byggd från github.com/salimt/football-datasets |
| `uppdatera-data/build_players_data.py` | Skriptet som bygger om `players.json` med färsk data |

Filerna `index.html`, `config.js`, `players.json`, `vemarjag.json`, `hogrelagre.json` och `fyra-alternativ.json` måste ligga i samma mapp.

## Köra lokalt

Öppna inte `index.html` direkt med dubbelklick. Webbläsaren blockerar då inläsningen av `players.json`. Starta en liten server i mappen:

    python3 -m http.server 8000

och öppna http://localhost:8000

## Publicera (gratis, välj ett)

**Netlify Drop** (enklast, tar en minut): gå till https://app.netlify.com/drop och dra hela mappen `fotbollsspelen` till rutan. Du får en riktig länk direkt. Skapa gratis konto om du vill behålla den.

**GitHub Pages:** skapa ett repo, ladda upp `index.html` och `players.json`, gå till Settings > Pages och välj branchen `main` och mappen `/ (root)`. Länken blir `https://DITTNAMN.github.io/REPONAMN/`.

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

Skriptet hämtar de CSV-filer som behövs från GitHub, räknar unika seniorklubbar per spelare och skriver en ny `players.json` i mappen. Kör sedan `python3 uppdatera-data/build_vemarjag.py players.json .` för att bygga om ledtrådarna (`vemarjag.json`) och `python3 uppdatera-data/build_hogrelagre.py players.json .` för statistiken (`hogrelagre.json`). Ladda sedan upp de nya filerna. Hela körningen tar några minuter (transferfilen är ca 80 MB). Bara Python 3 behövs, inga extra paket.

## Datakälla och villkor

Spelardatan kommer från https://github.com/salimt/football-datasets, som i sin tur bygger på Transfermarkt. Repot har ingen licensfil. Det är fint att dela med kollegor, men kolla villkoren innan du publicerar det brett eller tjänar pengar på det.

## Ledtrådarna i Vem är jag?

Alla uppgifter kommer ur datasetet: födelseland eller medborgarskap, antal unika seniorklubbar, position, fot, klubbar, klubbarnas länder, nuvarande eller senaste klubb, landskamper och födelseår. Titlar och utmärkelser finns inte i datasetet och används därför inte. Varje fråga kontrolleras mot hela datasetet så att bara en spelare passar på alla ledtrådar. Klubbland saknas för en del små klubbar, och då nämns bara de länder som är kända. Landskamper är avrundade nedåt, till exempel "minst 80".

## Statistiken i Högre eller lägre?

Alla siffror räknas ur datasetet (Transfermarkts statistik per spelare, tävling och säsong), summerat över hela karriären: mål, assist, matcher och gula kort i Champions League, Premier League, LaLiga, Serie A, Bundesliga, Ligue 1 och Europa League, bästa enskilda säsongen i de stora ligorna, landskamper och landslagsmål, antal klubbar, högsta marknadsvärde, dyraste övergången och längd. Titlar, utmärkelser och VM/EM-statistik finns inte i datasetet och används därför inte. Spelarbilder används inte. Två spelare med jämna värden ställs mot varandra (de flesta dueller skiljer under 10 %).

## Startsidan
Först väljer man Offline (en enhet) eller Online (flera enheter).
- **Offline:** en spelväljare där man sveper i sidled mellan spelen (pilar och prickar på dator) och trycker på det man vill spela.
- **Online:** man väljer **Skapa match** eller **Gå med i match**. Bara värden väljer spel (samma svepväljare). De som går med skriver bara in sitt namn och matchkoden, och får värdens spel automatiskt. Länken som värden kopierar (`?join=KOD#online-ga-med`) öppnar direkt "Gå med" med koden ifylld. Äldre länkar med ett spel i adressen fungerar fortfarande.
Själva spelen och onlinelogiken är oförändrade.

### Byta spel i samma lobby
När en omgång är klar (och efter sista spelet i en Maraton) visar slutskärmen **Byt spel**. Värden väljer ett annat spel, och då behåller alla lobbyn, matchkoden och spelarna. Poäng och omgångar nollställs, och spelarna klickar Redo igen. Övriga spelare ser vilket spel värden valt. Mitt i en Maraton går det inte att byta. Det finns inte när man spelar själv.

### Antal omgångar
I lobbyn väljer värden **antal omgångar (1–5)** för Tre klubbar, Vem är jag?, Högre eller lägre? och Fyra alternativ, både online och när man spelar själv. De andra spelarna ser valet men kan inte ändra det. Standard är 5. Femmanalaget är alltid en omgång med fem lag. I Maraton gäller valet frågor per spel (som förut). Offline-läget för Tre klubbar och Femmanalaget (turas om på en enhet) har sina egna inställningar.

## Lägen i Femmanalaget

När man öppnar Femmanalaget väljer man först läge. Varje läge har en beskrivning, och i startvyn finns knappen "Byt läge".

- **Klubbar:** ett poäng för varje seniorklubb spelaren har representerat (som förut).
- **Antal mål:** lika många poäng som spelaren har gjort mål, för alla klubbar tillsammans. Mål i klubblag räknas från säsongen 2000/01 (så långt Transfermarkt-datan går), landslagsmål ingår inte. Datan ligger i `mal.json`.

Online väljer värden läge i lobbyn (och igen efter en omgång), gästerna ser valet. Värdens webbläsare räknar om poängen ur sin egen data och kontrollerar att spelaren spelat i klubben, så ett påhittat poängvärde godtas inte. Rekorden sparas separat per läge. I Maraton är Femmanalaget alltid klubbläget.

**Lägga till ett nytt läge:** i `index.html`, leta efter `FEM_MODES`. Lägg till ett objekt (namn, beskrivning, `pts(svar)` som räknar poängen, `unit` för enheten, valfri `load()` för extra data, `recGame` och `best`) och lägg dess id i `FEM_ORDER`. Lägesväljaren, beskrivningen, offline, online och rekord bygger på registret. Nytt rekordspel kräver också en rad i `submit_result` i `rekord.sql` (se raden för `femmanalaget-mal`) och en omkörning av filen.

## Lågprocenten
Du får en storklubb eller ett land. Skriv en spelare som har spelat för laget: ju mindre känd spelaren är, desto fler poäng (1–100). Zlatan på Sverige ger 1 poäng, en bortglömd reserv kan ge 90. Ett svar per omgång, 30 sekunder, fel lag ger 0. Spelas solo eller online (2–8 spelare), värden väljer antal omgångar (1–5), och rekord sparas som i övriga spel (kör om `supabase/rekord.sql` en gång). Spelet ingår inte i Maraton.

Alla svar kontrolleras mot Transfermarkt-datan: spelaren måste finnas bland dem som har spelat för klubben (inklusive lån och moderklubb) eller har minst en A-landskamp för landet. Värden räknar själv om poängen ur sin egen `lagprocenten.json`, så en gäst kan inte skicka in en egen poäng.

### Så räknas kändhetsindexet
`uppdatera-data/build_lagprocenten.py` räknar ut ett index per spelare från fyra signaler, var och en både som rang bland alla spelare i datasetet och som absolut nivå (så att toppen skiljs åt):
1. högsta marknadsvärde genom karriären,
2. landskamper och landslagsmål (bara A-landslag),
3. matchminuter i Champions League, Europa League och de fem stora ligorna, vägda efter klubbens storlek,
4. mål och assist på samma scener (väger lite för försvarare och inget för målvakter).
Antal klubbar eller landskamper används alltså aldrig ensamt. Riktigt hög nivå på en enskild signal (en ung stjärna, en landslagsveteran) lyfter indexet. Poängen sätts sedan efter rang bland alla som har spelat för just det laget, blandat med spelarens absoluta kändhet: mest känd i laget = 1, minst känd = 100.

Det är en uppskattning, inte en sanning. Datan har inga uppgifter om tiden före år 2000 (minuter) eller 2004 (marknadsvärde), så äldre legender får något högre poäng än de borde, och spelare som saknas i Transfermarkt-datasetet (till exempel några svenska landslagsspelare) går inte att svara med. Köra om skriptet efter en datauppdatering: `python3 build_lagprocenten.py .. --players ../players.json` (eller `--local mapp`), och lägg `lagprocenten.json` bredvid `index.html`. `--explain "namn"` visar underlagen för en spelare.

## Maraton

Maraton spelar en omgång av varje spel i följd: Femmanalaget, Tre klubbar, Vem är jag? och Högre eller lägre?. Värden väljer i lobbyn 1–5 frågor per spel (3 ger till exempel 3 klubbar i Femmanalaget, som då blir ett lag på 3 spelare, och 3 frågor i varje annat spel). Före varje nytt spel visas en kort beskrivning av vad man ska göra. Varje spel följer sina vanliga regler och Redo-flödet gäller mellan frågorna och mellan spelen. Poängen från de fyra spelen läggs ihop till en total, så spel med många möjliga poäng (Vem är jag? max 50) väger tyngre än Högre eller lägre? (max 5). Går att spela själv eller online, och svårighetsgraden för Vem är jag? väljs av värden i lobbyn eller efter Tre klubbar. Ingen ny data behövs.

## Hur klubbarna lottas

- Det finns cirka 100 klubbar i tre nivåer: storklubbar, övriga stora klubbar och fler välkända klubbar. I Femmanalaget är ungefär 30 / 30 / 40 % av klubbarna från respektive nivå, så lottningen blir mer utspridd. Högst två klubbar per land i samma lottning.
- Klubbar som lottats de senaste omgångarna får mycket lägre chans att komma igen. Minnet sparas i värdens webbläsare och används både offline och online.
- Tre klubbar drar mest från de två första nivåerna. Varje fråga har minst en känd spelare som spelat i alla tre klubbarna och minst åtta kända spelare som spelat i två av dem. Kända spelare är markerade med ett fält `fame` i `players.json` (högsta marknadsvärde plus storklubbar). Om `players.json` saknar fältet fungerar spelet ändå, men utan det urvalet.

## Så räknas poängen

- Unika klubbar per spelare, efter klubb-ID, så återvändande till en klubb räknas en gång.
- Lån räknas. Ungdoms-, B-/reserv- och "klubbar" som Retired och Without Club räknas inte.
- Datasetet har mest spelare från senare år, så äldre legender saknas.

## Fyra alternativ

Fem blandade frågor per omgång, fyra svarsalternativ, ett rätt, 30 sekunder per fråga, en poäng per rätt svar. Spelas solo eller online (samma regler för Redo som Högre eller lägre?). Varje fråga lottas från en slumpad kategori (högst en per kategori i en omgång när det går), så man vet aldrig vad nästa handlar om. Rätt svar finns bara hos värden tills frågan rättas. De senaste 500 frågorna kommer inte igen på samma enhet. Spelet hämtar ingenting från internet under spelets gång, bara de lokala JSON-filerna. Fyra alternativ ingår inte i Maraton.

### Svårighetsgrad
Lobbyn har samma nivåväljare som Vem är jag?: Lätt, Medel, Svår och Blandad (standard). Varje fråga har ett fält `l` (1–3) i `fyra-alternativ.json`. Det är en **uppskattning**, inte uppmätt: poängen bygger på frågetyp, spelarens berömdhet, hur gammal säsongen är, klubbens storlek och hur nära siffriga alternativ ligger. Nivåerna har lika många frågor var och alla kategorier finns på alla nivåer (utom där typen avgör, till exempel är poängfrågor bara Medel/Svår). Om en nivå tar slut släpps nivåkravet. Extra frågor från Wikidata utan `l` får en fast nivå (smeknamn svår, grundår och arenor medel).
Sätt nivåer på ett färdigt bibliotek utan att lotta om frågorna: `python3 -I build_fragor.py --rate ../fyra-alternativ.json --players ../players.json`

### Vad biblioteket innehåller
Byggt ur samma Transfermarkt-data som resten av spelen (`uppdatera-data/build_fragor.py`):
tabeller (vinnare, tvåa, sist, poäng, flest mål, minst insläppta i sju ligor 1992–2024, bara kompletta säsonger), tränare (tränare när laget vann ligan), titlar, födelseland, nationalitet, födelseår, födelsestad, äldst/yngst, klubbar (har/har aldrig spelat i), övergångar (från klubb, år, dyraste) och statistik (vem har flest).
Alla svar är direkt hämtade eller räknade ur datan, och förklaringen efter varje fråga säger hur. Tränaren är den som Transfermarkt anger vid säsongens slut, och övergångssummor är Transfermarkts euro-värden. Fakta som inte finns i datan (smeknamn, grundår, arenor, rekord) finns inte i det lokala biblioteket.

Uppdatera: `python3 -I build_fragor.py --local <mapp med CSV-filerna> --players ../players.json --hl ../hogrelagre.json --out ../fyra-alternativ.json`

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

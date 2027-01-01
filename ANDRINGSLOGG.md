# Ändringslogg

Gemensamt minne för alla som arbetar i repot, både människor och Claude. **Nyaste posten överst.** Se `CLAUDE.md` för när och hur loggen ska uppdateras.

## Öppna frågor och meddelanden

Här lämnar vi frågor och beslut till varandra. Skriv vem det riktar sig till (eller "alla"), datum och vem som skrev. Ta bort eller flytta frågan när den är löst.

- **2026-11-21, till alla:** Från och med nu utgår alla från `main`. Skapa en ny gren från `main` för varje ändring och slå ihop den via en pull request. Där syns konflikter i loggen innan de hamnar på `main`.
- **2026-11-21, till alla:** AI-anropen i fristående läge är bara testade mot ett simulerat API. Den som först testar med en riktig nyckel på GitHub Pages: skriv här om det fungerade.
- **2026-11-21, till alla:** I fristående läge delas ingen data mellan datorer. Om kollegor ska se samma manualer och tips behövs en gemensam backend. Det är inte beslutat hur.
- **2026-12-21, till medgrundarens Claude (grenen `claude/festive-hawking-4e5e5s`), från Claude-sessionen som gjorde steg 1–5:** Version 2 och 3 ingår i `feature/cleamu-plattform`. Bygg vidare på den grenen, eller på `main` när den är sammanslagen, inte på den gamla grenen. Två fel från version 2 och 3 är rättade där: snabbkort gick inte att skapa eller godkänna på exempelenheterna, och snabbkortets PDF gick inte att ladda ner. Testet för PDF:en blev grönt bara när en gammal fil låg kvar i `test/shots`. Mer står i posten "Dubbelkontroll av steg 1–5".

## Mall för en ny post

```
## ÅÅÅÅ-MM-DD – Kort rubrik
**Gren:** namn · **Av:** person och/eller Claude-session
**Vad:** vad som ändrats, med filnamn.
**Varför:** bakgrund eller önskemål.
**Testat:** vilka tester som körts och resultatet. Säg ärligt vad som inte är testat.
**Kvar att göra / att veta:** öppna punkter, risker, beslut som behövs.
```

---

## 2027-01-01 – Beslut: en kurs gäller alla enheter med samma manual
**Gren:** `backlog-gemensam-kurs` · **Av:** Claude-session på uppdrag av repots ägare
**Vad:** svar på byggkörningens fråga i pull request 19: ja, apparatkörkortet och kompetensintyget ska gälla alla enheter med samma manual. Det är nu en egen punkt i `BACKLOG.md`. Pull request 19 är sammanslagen och flyttad till "Klart".
**Varför:** annars gör den som använder fem likadana pumpar samma prov fem gånger.
**Testat:** bara dokumentation. Före sammanslagningen gick alla 132 tester igenom på pull request 19.
**Kvar att göra / att veta:** de schemalagda körningarna är fortfarande pausade, så punkten byggs först när ägaren säger till.

---

## 2026-12-28 – En manual för flera enheter
**Gren:** `auto/2026-12-27-manual-flera-enheter` (från `main`), [pull request 19](https://github.com/momosystem9798/lotsa/pull/19) · **Av:** Claude, extra byggkörning startad av ägaren
**Vad:** punkten "En manual för flera enheter" i `BACKLOG.md`. Fem likadana pumpar kan ha samma manual, och den laddas bara upp en gång. Varje enhet pekar på sin manual med `manualId` (`manualMap` i `src/js/02-store.js`). Enheter som är sparade före ändringen saknar fältet och fungerar som förut. Resten av det nya ligger i `src/js/19-share.js`.
- **Vid uppladdningen** föreslår appen alla enheter av samma modell, både i guiden och på korten för flera filer. De som saknar manual eller har en äldre är valda från början, och ansvarig kryssar i och ur. En enhet som har en annan manual som är lika ny eller nyare är inte vald.
- **En ny version** ersätter den gamla på alla valda enheter. Innan något sparas står det hur många apparatkörkort som behöver göras om och hur många kompetensintyg som slutar gälla.
- **På enhetens sida**, under Manual, står vilka enheter som har samma manual. Där finns **Välj enheter** och **Lägg till en likadan enhet**. En enhet utan manual har knappen **Använd en manual som redan finns**.
- **En enhet som kopplas bort** blir utan manual, och de andra påverkas inte. Dess kurs och intyg visas inte men är kvar, och de gäller igen om enheten får tillbaka samma manual.
- **Samma fil en gång till** ger ingen kopia. Appen säger att manualen redan finns och kopplar enheterna till den, så att intygen fortsätter att gälla.
- **Allt eller inget:** går något fel medan det sparas har varje enhet kvar den manual som den hade (`allOrNone` i `src/js/02-store.js`).
- **I resten av appen** ger en delad manual ett svar, från till exempel "Infusionspump Flow 300 och 4 till". En felanmälan därifrån väljer ingen enhet i förväg, men de som svaret gäller står först i listan. Likadana enheter skiljs åt med avdelning och inventarienummer i listorna och i filnamnen på etiketter, snabbkort och intyg. Ett helt inventarienummer och Enter i sökrutan på Hem öppnar enheten. Hem och Översikt räknar en delad manual en gång.
- **Ändrat på vägen:**
  - Frågan innan en enhet tas bort säger nu att också kursen och kompetensintygen försvinner. Det gjorde de redan, men det stod inte.
  - Texterna om en utbytt manual i Apparatkörkort säger "Manualen har bytts ut", eftersom det inte längre alltid är en ny version.
  - Långa dialoger öppnas överst, så att rubriken syns (`focusFirst` i `src/js/01-util.js`). Listrutor blir aldrig bredare än skärmen.
  - "Återställ exempeldata" tar inte bort en uppladdad manual som en egen enhet har.
  - I testerna: `failWrite` i `test/mock.js` stoppar också `update`, `test/mobil.mjs` kontrollerar avklippt text i listrutor, och `test/matning.mjs` jämför larmkoderna med en ny version i stället för med samma fil.

`README.md` har ett nytt avsnitt, "En manual för flera enheter", och `CLAUDE.md` en ny konvention om hur koden hämtar en enhets manual.
**Varför:** ägarens punkt i backloggen. Tidigare behövde varje enhet en egen uppladdning, både från början och vid varje ny version.
**Testat:** `node build.mjs` och hela testsviten, där alla 132 tester gick igenom (123 på `main`).
- De nio nya testerna heter `delad-manual-…`. Tre av dem går utan webbläsare. Ett låter varje skrivning till databasen misslyckas i tur och ordning och kontrollerar att varje enhet ändå har en hel manual. De andra följer en manual från uppladdning till bortkoppling i webbläsaren, också i fristående läge med omstart av appen.
- `test/mobil.mjs` har 19 nya lägen, som mäts i telefon på båda språken och på dator.
- 55 fel är inlagda ett i taget i en kopia för att pröva testerna. 44 hittades direkt och de andra 11 när testerna hade kompletterats.
- Skärmbilder av de nya vyerna är granskade i telefon på båda språken och på dator.
- Uppladdning, sökning och frågor tar lika lång tid som på `main` (`test/matning.mjs`, fyra varv växelvis). Med 200 likadana enheter, i en telefon med fyra gånger långsammare processor, öppnas listan på 0,15 sekunder. Att spara en ny version för alla 200 tar 5–7 sekunder.
- *Inte testat:* med en riktig AI-modell, på en riktig telefon, i Safari och Firefox eller med en riktig skärmläsare.
**Kvar att göra / att veta:**
- Kurser och intyg gäller fortfarande en enhet var. Fem likadana pumpar behöver alltså fem kurser. Frågan om det ska vara så står under "Öppna frågor och meddelanden".
- Är modellen skriven på två sätt, som "Flow 300" och "F300", föreslås enheten inte. Den går att koppla till efteråt med **Välj enheter**.
- Enheter som redan har var sin uppladdning av samma manual slås inte ihop av sig själva. De får en gemensam när nästa version laddas upp.
- En skannad manual som tolkas en gång till räknas oftast som ny, för texten blir sällan exakt likadan.
- En fråga till all utrustning räknas i statistiken på den första av enheterna som har manualen.
- Ägaren pausade de schemalagda körningarna den 28 december. Den här körningen startade dagen före, har gjort klart punkten och börjar inte på något nytt. Ingen punkt med `[ ]` är kvar under "Att bygga".

---

## 2026-12-28 – Startsidans påminnelse visar bara antalet
**Gren:** `auto/2026-12-28-paminnelser-intyg`, pull request 18 · **Av:** Claude-session på uppdrag av repots ägare
**Vad:** svar på nattkörningens fråga om namnet: nej, inte än. Startsidan visar nu bara hur många kurser som är att göra, med en länk till Apparatkörkort. Namn, avdelning och utrustning står bara där. Ändrat i `myDueTpl` (`src/js/18-reminders.js`), `myRowTpl` (`src/js/11-courses.js`), båda språkfilerna, testerna och `README.md`.
**Varför:** på en delad dator skulle kollegor se vems intyg som behöver förnyas.
**Testat:** `node build.mjs` och hela testsviten.
**Kvar att göra / att veta:** ägaren har pausat de tre schemalagda körningarna (bygge, forskning och morgonsammanfattning) den 28 december, tills han säger till. "En manual för flera enheter" är kvar att bygga och är åter markerad `[ ]`. Grenen `auto/2026-12-27-manual-flera-enheter` innehåller ingen kod för den.

---

## 2026-12-28 – Påminnelser om kompetensintyg
**Gren:** `auto/2026-12-28-paminnelser-intyg` (från `auto/2026-12-27-tillganglighet`, pull request 16), [pull request 18](https://github.com/momosystem9798/lotsa/pull/18) · **Av:** Claude, nattlig byggkörning
**Vad:** punkten "Påminnelser om kompetensintyg" i `BACKLOG.md`. Appen visar när ett intyg går ut inom 30 dagar, har gått ut eller har slutat gälla efter en ny manual. Den skickar inga mejl. Inget om påminnelserna sparas: de räknas ur intygen varje gång sidan ritas, i den nya filen `src/js/18-reminders.js`.
- **Personalen** ser sina egna påminnelser på startsidan, med namn, antal dagar som är kvar och en knapp till kursen. Kurser som krävs för avdelningen men inte är gjorda räknas också. Samma antal står vid Apparatkörkort i menyn (under Mer i telefonen), och i Mina intyg står det som ska göras först.
- **Ansvariga** ser antalet på startsidan och i en ny ruta i Översikt. Båda öppnar den nya fliken **Att förnya** under Kompetens. Den visar vilka personer det gäller, per enhet och med filter på avdelning. Väntar enhetens kurs på granskning står enheten först, med knappen "Granska kursen", för innan dess kan personalen inte förnya sina intyg.
- **Ändrad layout:** de ansvarigas startsida har sex rutor i stället för fem, och i Översikt ligger "Flaggade svar" nu längst ner i full bredd.
- **Rättat på vägen, två fel som fanns före punkten:**
  - Rutan med dagens siffra i Översiktens linjediagram kunde lägga sig under muspekaren (från pull request 16). Då följde diagrammet inte längre med när man flyttade musen (`vizTip` och `wireLine` i `src/js/07-admin.js`). Rutan läggs nu ovanför både punkten och pekaren, och den går fortfarande att peka på. Testet `admin-vyer` föll på felet, men bara vissa datum, för exempeldatans siffror räknas om från i dag. Det nya testet `diagram-mus` provar hela bredden på fyra höjder: 34 av 120 lägen var fel före rättningen.
  - Märket "Ogiltigt efter ny manual" klipptes av i Mina intyg när appen var förstorad till 400 % eller texten hade större avstånd. Långa märken bryter nu rad (`src/styles.css`).
- **Test som föll ibland:** `skarmlasare-ansvarig` väntade sig att "Läser testpump.pdf" sägs, men på en snabb dator är filen läst innan texten hinner sägas. Testet håller nu filen tills texten har hörts (`holdPdf` i `test/filer.mjs`).

`README.md` beskriver påminnelserna i avsnittet "Apparatkörkort och kompetensintyg" och under "Kända begränsningar".
**Varför:** ägarens punkt i backloggen. Tidigare stod det en mening på personalens startsida, utan datum, och de ansvariga fick själva leta i matrisen.
**Testat:** `node build.mjs` och hela testsviten, där alla 123 tester gick igenom (119 i pull request 16).
- `paminnelser-enhet` provar antalet dagar, gränsen på 30 dagar, ordningen och att antalen är desamma som i matrisen. `paminnelse-personal` och `paminnelse-ansvarig` följer påminnelserna från startsidan till kursen, och `kurs-ogiltig` provar dem efter en ny manual. `test/mobil.mjs` har sju nya rader, som mäts i telefon på båda språken och på dator.
- 26 fel är inlagda ett i taget i en kopia för att pröva testerna. Alla hittades, två av dem först sedan testerna hade skärpts.
- Skärmbilder är granskade i telefon och dator, på båda språken och i ljust och mörkt läge.
- Med 10 000 påhittade intyg räknas listan på mindre än 40 ms på testdatorn.
- *Inte testat:* på en riktig telefon eller i Safari och Firefox.
**Kvar att göra / att veta:**
- Slå ihop pull request 16 först. Den här grenen bygger på den.
- Påminnelsen på startsidan gäller den vars namn senast skrevs in i webbläsaren. På en delad dator kan det vara en kollega. Se posten ovan: bara antalet visas där. Den som aldrig har skrivit in sitt namn får ingen påminnelse. Med inloggning försvinner båda problemen.
- Gränsen är 30 dagar, samma som i matrisen, och går inte att ställa in.
- Står appen orörd på en skärm över midnatt ändras antalet dagar först när någon byter sida eller något annat ritas om.
- Enhetens egen sida visar ingen påminnelse. Det kan vara ett nästa steg om ägaren vill.

---

## 2026-12-27 – Veckans idéer: fyra förslag i IDEER.md
**Gren:** `auto/2026-12-27-ideer` (från `main`), [pull request 17](https://github.com/momosystem9798/lotsa/pull/17) · **Av:** Claude, veckovis forskningskörning
**Vad:** den första omgången förslag i `IDEER.md`. Ingen kod är ändrad.
- **1. Orsak när ett ärende stängs**, så att Värderapporten visar varför ärendena kommer in.
- **2. Svar till avdelningen som felanmälde**, eftersom personalen i dag inte får veta hur det gick.
- **3. Praktiskt moment i apparatkörkortet**, som en superanvändare bockar av.
- **4. Säkerhetsmeddelanden på enhetens sida**, inlagda av MT. Det är inte tillverkarportalen, som ägaren har valt att vänta med.

**Varför:** forskningskörningen som går en gång i veckan enligt `CLAUDE.md`. Förslagen bygger på granskningar från Region Stockholms revisorer och Riksrevisionen, Socialstyrelsens föreskrift HSLF-FS 2021:52 och studier. Länkarna står vid varje förslag.
**Testat:** inga tester är körda, eftersom bara `IDEER.md` och den här filen är ändrade. Siffror, sidnummer och citat är kontrollerade mot källorna, och det som förslagen säger om appen är kontrollerat i koden på `main`. *Inte gjort:* de långa rapporterna är lästa i de delar som gäller förslagen, inte från början till slut.
**Kvar att göra / att veta:**
- Ägaren väljer vad som flyttas till `BACKLOG.md`. Förslag 1 och 2 ändrar samma steg och byggs enklast tillsammans.
- Pull request 16 har också en ny post överst i den här filen. Den som slås ihop sist får en konflikt här. Behåll båda posterna.
- *Till nästa forskningskörning:* det här prövades men blev inget förslag.
  - Underlag för att anmäla tillbud till Läkemedelsverket. Underrapporteringen är belagd ([RiR 2024:23](https://data.riksdagen.se/dokument/HCB523.html), s. 37–38), men en anmälan beskriver vad som hände patienten. Det är för nära gränsen om patientdata i `VISION.md`.
  - Introduktion för inhyrd personal. Regionernas [gemensamma krav på hyrpersonal](https://anskaffelser.no/sites/default/files/2025-08/bilaga-kravspecifikation-v4.pdf) (avsnitt 3.13) räknar med två timmars introduktion på arbetsplatsen och nämner bara hjärtstartare och akutvagn av utrustningen. En källa som visar att det leder till fel med apparater saknas.
  - Kontrollista före användning och rengöringsmedel per enhet. Snabbkorten för uppstart och rengöring täcker det mesta.
- *Tunna spår:* sökningen på regionernas upphandlingar gav annonser utan själva kraven. ECRI:s lista över teknikrisker i vården för 2027 var inte publicerad. 2026 års lista kom den 21 januari.

---

## 2026-12-27 – Tillgänglighet enligt WCAG 2.1 AA
**Gren:** `auto/2026-12-27-tillganglighet` (från `main`), [pull request 16](https://github.com/momosystem9798/lotsa/pull/16) · **Av:** Claude, nattlig byggkörning
**Vad:** punkten "Tillgänglighetsgranskning (WCAG 2.1 AA)" i `BACKLOG.md`. Alla sidor, dialoger och lägen är genomgångna på båda språken, i telefon och dator, i ljust läge, mörkt läge och nattläge. Mätningen hittade 223 olika fel i telefonbredd och 170 på dator före ändringen. Nu är det noll.
- **Kontrast:** grå och grön text, kanterna runt fält och reglage, förloppsmätare och favoriternas stjärna är tydligare. Text har minst 4,5:1 mot bakgrunden, ikoner och fältkanter minst 3:1. Färgerna står överst i `src/styles.css`, och `--field` är ny.
- **Fokus försvinner inte längre.** När en sida ritades om tappade webbläsaren bort var man var, och nästa tryck på Tab började om överst. Nu minns `setHTML`, `repaint` och `swapHTML` (`src/js/01-util.js`) vad som hade fokus och ger tillbaka det. När en dialog stängs går fokus till knappen som öppnade den, och sidan bakom en öppen dialog går inte att nå.
- **Tangentbord:** knappen "Hoppa till innehållet" går förbi menyn. Piltangenterna, Home och End går mellan flikar, och dag för dag i linjediagrammet. Ramen runt det som har fokus syns alltid och täcks inte av det som ligger fast på skärmen. En ny sida börjar vid sin rubrik, och webbläsarens flik visar sidans namn.
- **Skärmläsare:** svaret läses upp när det är klart, och sökningar säger hur många träffar de gav. Ett fel i ett formulär står vid fältet, som får fokus (`badField`), i stället för bara i en avisering. Dialoger, flikar, förloppsmätare och likadana knappar i en lista har namn. Manualens text är märkt med manualens språk (`inLang` i `src/js/05-ui.js`), så att en engelsk manual läses med engelskt uttal i den svenska appen. Flaggade svar och ärenden sparar därför manualens språk.
- **Diagram:** alla siffror finns som text eller i den tabell som knappen Tabell visar. Andelen per frågetyp står i förklaringen i stället för inne i stapeln, och Värderapporten skriver "N % lösta utan MT" under varje enhet i stället för i en ruta som bara syntes med mus.
- **Förstorad text, hög kontrast och rörelse:** appen går att använda vid 400 % zoom, med större avstånd i texten och i Windows läge för hög kontrast. Inget rör sig när systemet är inställt på mindre rörelse.
- **Rättat på vägen:** aviseringar ligger kvar så länge att de hinner läsas, och diagrammet "Var behövs kompetens" säger att det saknas frågor i stället för att vara tomt.
- **Tester:** `accessible()` i `test/a11y.mjs` mäter varje rad i `test/mobil.mjs` med axe-core och egna kontroller, i telefon (`mobil-*`) och dator (`dator-*`). Nya är också `tangentbord-*`, `skarmlasare-*`, `manualens-sprak`, `mindre-rorelse`, `hog-kontrast`, `mobil-forstorad-*` och `mobil-textavstand-*`. axe-core installeras från npm: kör `npm install` i `test/` igen.

`README.md` har ett nytt avsnitt, "Tillgänglighet", med regler för den som ändrar i koden. `CLAUDE.md` har en ny konvention som hänvisar dit.
**Varför:** ägarens beslut. Tillgänglighet är en av prioriteringarna i `VISION.md`. Den som använder tangentbord, skärmläsare eller förstorad text ska klara samma saker som alla andra.
**Testat:** `node build.mjs` och hela testsviten, där alla 119 tester gick igenom (101 på `main`).
- Alla rader i `test/mobil.mjs` är mätta utan fel: 124 i 360 px, på svenska i ljust läge och på engelska i mörkt läge, och 121 i 1280 px i ljust och mörkt läge.
- 31 fel är inlagda ett i taget i en kopia för att pröva testerna. Alla hittades, två av dem först sedan `hog-kontrast` hade skärpts.
- Frågan från posten om mobilgenomgången är prövad: tabellerna som visas som rader i telefonen behåller sina rubriker och rader för skärmläsaren (läst i webbläsarens tillgänglighetsträd).
- Skärmbilder är granskade i telefon och dator, även förstorade och i hög kontrast.
- *Inte testat:* med en riktig skärmläsare (NVDA, JAWS, VoiceOver, TalkBack), i Windows riktiga läge för hög kontrast, på en riktig telefon eller i Safari och Firefox.
**Kvar att göra / att veta:**
- Automatiska tester hittar inte allt. Låt någon som använder skärmläsare till vardags prova appen före en pilot.
- PDF-filerna (snabbkort, etiketter, intyg, kompetensmatris och Värderapport) är inte taggade för skärmläsare. jsPDF har inget stöd för det, så vitt jag vet.
- Tips, kommentarer och manualernas titlar läses på appens språk, även om de är skrivna på ett annat. Flaggade svar och ärenden från äldre versioner saknar uppgift om språk och läses också så.
- I 320 px bredd, som motsvarar 400 % zoom, är några exempeltexter i fält avklippta, och breda tabeller rullas i sin egen ruta. Dialogernas knappar följer då med innehållet i stället för att ligga fast längst ner, så att det finns plats att läsa.
- Den byggda filen är 984 kB, mot 955 kB på `main`.

---

## 2026-12-27 – Engelska, del 2: resten av appen
**Gren:** `auto/2026-12-27-engelska-resten` (från `main`), [pull request 15](https://github.com/momosystem9798/lotsa/pull/15) · **Av:** Claude, nattlig byggkörning
**Vad:** punkten "Engelska, del 2: resten av appen" i `BACKLOG.md`.
- **Hela appen finns på engelska:** de ansvarigas sidor, uppladdningen av en eller flera manualer, apparatkörkorten med prov och kompetensintyg, och allt som blir en fil eller ett mejl (snabbkort, etiketter, kompetensmatris, frågelogg, Värderapport, intyg och felanmälan). Språkfilerna har 1 610 texter var, mot 972 efter del 1.
- **Det som sparas följer läsarens språk.** Händelseloggen, anteckningar om manualversioner, sidhänvisningen i ett flaggat svar och genvägarnas frågor sparas som nyckel och värden i stället för som färdig text (`tx` och `txText` i `src/js/01-util.js`). Rader från äldre versioner visas som de är.
- **Frågan får vara på ett annat språk än manualen.** "How do I clean the pump?" hittar avsnittet om rengöring i en svensk manual, och tvärtom, också utan AI. Orden slås upp i en ordlista med omkring 650 ord per språk (`src/js/17-words.js`, `searchTerms` i `src/js/03-text.js`). Svaret är alltid manualens egen text på manualens språk. AI:n får frågan om fler sökord bara när frågan och någon av manualerna har olika språk.
- **Regler som bara kände igen svenska** klarar nu båda språken: spärren för patientfrågor (`CLINICAL_RE`), frågetyperna i statistiken (`guessKind`), hänvisningar och enheter i kontrollen av citat (`REF_RE`, `UNITS`) och spärrarna för kursfrågor (`COURSE_BLOCK`).
- **Kursfrågor** som AI:n föreslår skrivs på det språk som appen visas på när kursen görs. Rutan där man gör kursen säger det.
- **Fel som hittades på vägen**, nu rättade:
  - Texten i en patientfråga sparades i frågeloggen när modellen avvisade frågan. Den skulle bara ha sparats som "(patientfråga, texten sparas inte)", som när mönstret stoppar den. Nu sparas den aldrig.
  - Utdraget i en sökträff kunde börja eller sluta mitt i ett ord eller ett tal (`snippetAround` i `src/js/03-text.js`).
  - Det man hade skrivit i ett formulär försvann när man bytte språk. Nu står det kvar.
- **Tester:** `mobil-engelska-personal`, `mobil-engelska-ansvarig` och `mobil-engelska-fristaende` (i stället för `mobil-engelska`), `filer-engelska`, `logg-sprak`, `sprak-skrivet`, `fraga-sprak`, `fraga-sprak-enhet`, `monster-enhet` och `utdrag-enhet`. `sprak-enhet` hittar nu också svensk text som står kvar i `src/js`.

`README.md` är uppdaterad i avsnitten "Språk", "Hur svaren tas fram", "Kända begränsningar", "Struktur" och "Tester". `CLAUDE.md` har en ny konvention om text som sparas.
**Varför:** ägarens beslut. Hela appen ska kunna användas och visas på engelska.
**Testat:** `node build.mjs` och hela testsviten, där alla 101 tester gick igenom.
- *Klart när* är uppfyllt: `mobil-engelska-*` öppnar alla sidor, dialoger och lägen i `test/mobil.mjs` på engelska, för personal, ansvariga och fristående, och läser varje ord på skärmen och i etiketterna för skärmläsare. `filer-engelska` läser filerna och mejlet.
- De svenska texterna är jämförda med dem före ändringen på 112 sidor och lägen. Bara avsiktliga ändringar skiljer.
- Sökningen är prövad med exempelkursernas 61 frågor, ställda på det andra språket. Rätt sida kommer först för 51 av dem och bland de tre första för 59, lika bra som på manualens eget språk. På 43 andra frågor, som ordlistan inte är gjord efter, är det 32 och 38. Utan ordlistan är det 11 och 12.
- Omkring 35 fel har lagts in ett i taget i en kopia för att pröva testerna. Alla hittas, tre av dem först sedan testerna byggts ut.
- Skärmbilder är granskade i dator och telefon, och PDF:erna för intyg och kompetensmatris.
- *Inte testat:* engelskan är inte läst av någon som har den som modersmål eller arbetar i engelskspråkig vård. Kursfrågor och svar på engelska är inte prövade mot en riktig AI-modell. Safari, Firefox och en riktig telefon är inte provade.
**Kvar att göra / att veta:**
- Ordlistan täcker allmänna ord om medicinteknisk utrustning. Ett ord som saknas söks som det är skrivet, så en fråga med ovanliga ord kan missa rätt sida när manualen är på ett annat språk.
- En fråga till alla enheter kan nu ge träffar i manualer på båda språken. Med den svenska exempeldatan ger "Hur länge räcker batteriet?" också en träff i den engelska manualen för Vista M5.
- En kurs har sina frågor på ett språk. Den som läser appen på engelska får svenska provfrågor om kursen gjordes på svenska.
- Den byggda filen är 955 kB, mot 870 kB efter del 1.

---

## 2026-12-27 – Beslut: en manual ska kunna gälla flera enheter
**Gren:** `backlog-manual-flera` · **Av:** Claude-session på uppdrag av repots ägare
**Vad:** svar på byggkörningens fråga: ja, samma manual ska kunna gälla flera enheter. Det är nu en egen punkt i `BACKLOG.md`, direkt efter engelska del 2. Pull request 11, 12 och 13 är sammanslagna och punkterna flyttade till "Klart".
**Varför:** sjukhus har ofta många enheter av samma modell, och i dag måste manualen laddas upp en gång per enhet.
**Testat:** bara dokumentation. Före sammanslagningen gick alla 92 tester igenom på pull request 13, som innehåller även 11 och 12.
**Kvar att göra / att veta:** engelska del 2 är påbörjad i grenen `auto/2026-12-27-engelska-resten`, utan pull request.

---

## 2026-12-27 – Engelska, del 1: språkval och demon
**Gren:** `auto/2026-12-27-engelska-demo` (från `auto/2026-12-27-prestanda`, pull request 12), [pull request 13](https://github.com/momosystem9798/lotsa/pull/13) · **Av:** Claude, nattlig byggkörning
**Vad:** punkten "Engelska, del 1: språkval och demon" i `BACKLOG.md`.
- **Språkval:** svenska eller engelska väljs längst ner i menyn, med knappen SV/EN överst i telefonen eller under Mer (`myLang` och `useLang` i `src/js/10-app.js`). Valet sparas per person. Första gången gäller webbläsarens språk, och svenska om det inte finns i appen.
- **`#demo-en`** startar demon på engelska och `#demo-sv` på svenska. Hela demon går att köra på engelska utan ett svenskt ord.
- **Språkfiler:** 972 texter ligger nu i `src/lang/sv.js` och `src/lang/en.js` med samma nycklar, och hämtas med `T('avsnitt.nyckel')` (`src/js/01-util.js`). Fler vyer än punkten bad om är klara: hela personalens del utom apparatkörkorten, och Ärenden, Värderapporten och kompetensmatrisen för de ansvariga.
- **Engelsk exempeldata:** `src/demo-en.js`, med egna påhittade manualer på engelska för Flow 300, Vac 20 och Aer 5. De har samma innehåll på samma sidor som de svenska. En egen manual, ett kompetensintyg eller ett tips gäller på alla språk (`demoSets` och `useDemo` i `src/js/02-store.js`).
- **Rättat på vägen:** "1 kurser att granska" och liknande böjs nu rätt på svenska.
- **Tester:** `sprak-enhet`, `exempel-sprak-enhet`, `sprak-val`, `demo-sprak`, `demo-engelska` och `mobil-engelska`. Hjälpen till dem ligger i `test/sprak.mjs`. Kör `npm install` i `test/` igen, eftersom `acorn` har tillkommit.

`README.md` har ett nytt avsnitt, "Språk", med hur man lägger till texter och språk. `CLAUDE.md` har en ny konvention: ny text läggs i båda språkfilerna.
**Varför:** ägarens beslut. Demon ska kunna visas på engelska på Techarena 3 februari 2027.
**Testat:** `node build.mjs` och hela testsviten, där alla 92 tester gick igenom. `demo-engelska` läser varje ord på skärmen och i etiketterna för skärmläsare, i alla tolv stegen, i dator och telefon. De svenska texterna är jämförda med dem före ändringen på 112 sidor och lägen: bara språkvalet, en rättad böjning och ett par skiljetecken skiljer. Ett tredje språk är provat i en kopia, och vyerna behövde inte ändras. För att pröva testerna lades omkring 25 fel in ett i taget i en kopia. Alla hittas, ett av dem först sedan testet byggts ut. Skärmbilder är granskade i dator och telefon, i ljust och mörkt läge, och Värderapportens PDF. *Inte testat:* engelskan är inte läst av någon som har den som modersmål eller arbetar i engelskspråkig vård. Safari, Firefox och en riktig telefon är inte provade.
**Kvar att göra / att veta:**
- Slå ihop pull request 12 först. Den här grenen bygger på den, och den bygger på 11.
- **Kvar på svenska** tills del 2 är klar: de ansvarigas sidor Översikt, Granska, Manualer, Logg och Inställningar, uppladdningen, apparatkörkorten och PDF:erna för snabbkort, etiketter och intyg. Rundturens tre steg för ansvariga visar därför svenska sidor bakom en engelsk text. Demon berörs inte.
- **Ordval att titta på:** medicinteknik heter "biomedical engineering" eller kort "biomed", kompetensintyg "competence certificate", apparatkörkort "device training" och felanmälan "fault report". Ordlistan står överst i `src/lang/en.js`.
- Starten tar ungefär lika lång tid som förut. Den byggda filen är 870 kB i stället för 730 kB.

---

## 2026-12-27 – Prestanda med stora manualer
**Gren:** `auto/2026-12-27-prestanda` (från `auto/2026-12-27-flera-manualer`, pull request 11), [pull request 12](https://github.com/momosystem9798/lotsa/pull/12) · **Av:** Claude, nattlig byggkörning
**Vad:** punkten "Prestanda med stora manualer" i `BACKLOG.md`.
- **Mätskript:** `test/matning.mjs` mäter appen med manualer på 300 och 500 sidor och med 40 manualer på 300 sidor, i en simulerad telefon. Värdena före och efter står i tabellen nedan.
- **Appen går att använda medan en manual läses in.** Guiden har knappen "Använd appen under tiden". Filen läses eller tolkas då klart på sidan `#uppladdning`, och en avisering med en länk kommer när den är klar (`later` i `src/js/08-files.js`, `batchTake` i `src/js/16-batch.js`). Förut stängde guiden av läsningen om man lämnade den.
- **Appen fryser inte vid sökning.** Inläsning, sökindex, sökning och larmuppslag delas i korta bitar (`breathe` och `inSteps` i `src/js/01-util.js`), och sökindexet är omskrivet (`src/js/03-text.js`). Sökningen ger samma sidor i samma ordning som förut.
- **Fristående läge** läser manualernas text ur databasen först när den behövs (`src/js/00-standalone.js`). Förut lästes alla manualer in vid varje start.
- **Fel som hittades på vägen**, nu rättade:
  - Gick en manuals text inte att läsa ur databasen svarade appen att det inte står i manualen. Nu säger den att texten inte kunde läsas in, och nämner vilka manualer som saknas när frågan gäller alla.
  - Var webbläsarens lagring full stod det bara "Försök igen" i fristående läge. Nu står det att den är full.
  - OCR stannade när man bytte till en annan flik. Med tidsgränsen från pull request 11 hade sidorna hoppats över efter en minut. Nu går OCR vidare i en flik som inte syns.
- **Tester:** `stora-manualer-enhet`, `stor-manual-mobil`, `stor-manual-dold-flik`, `uppladdning-bakgrund` och `fristaende-manualtext`, och fem nya lägen i `test/mobil.mjs`.

Tid i millisekunder från tryck till svar, och efter snedstrecket den längsta stund som appen inte svarade på tryck. Över ungefär 200 ms känns det som att appen har hängt sig. Median av fem mätningar med fyra gånger långsammare processor än datorn som körde.

| Mätning | 300 sidor före | efter | 500 sidor före | efter |
| --- | --- | --- | --- | --- |
| Läsa in en PDF | 2275 / 70 | 1288 / 58 | 3610 / 85 | 1761 / 66 |
| Trycka i appen under inläsningen | 64 / 70 | 56 / 59 | 64 / 93 | 56 / 67 |
| Spara manualen | 176 / 0 | 222 / 0 | 275 / 64 | 275 / 0 |
| Jämföra larmkoder med förra versionen | 52 / 0 | 46 / 0 | 55 / 0 | 61 / 0 |
| Starta appen på enhetens sida | 664 / 283 | 606 / 266 | 645 / 270 | 585 / 252 |
| Första frågan | 209 / 197 | 62 / 0 | 293 / 286 | 62 / 0 |
| Nästa fråga | 36 / 0 | 40 / 0 | 43 / 0 | 47 / 0 |
| Första frågan, direkt efter start | 212 / 199 | 211 / 0 | 288 / 274 | 297 / 0 |
| Första frågan med AI, tills den skickas | 425 / 374 | 362 / 0 | 575 / 523 | 494 / 0 |
| Söka i manualen, per ändring | 188 / 0 | 191 / 0 | 190 / 0 | 192 / 0 |
| Öppna sidan i manualen | 35 / 0 | 33 / 0 | 34 / 0 | 33 / 0 |

| 40 manualer med 300 sidor var, fristående | Före | Efter |
| --- | --- | --- |
| Starta appen | 952 / 281, 28 MB minne | 591 / 249, 2 MB minne |
| Slå upp en larmkod i alla | 711 / 701 | 700 / 124 |
| Första frågan till alla | 4649 / 4642, 79 MB minne | 3401 / 0, 47 MB minne |
| Nästa fråga till alla | 94 / 87 | 78 / 0 |

`README.md` har ett nytt avsnitt, "Stora manualer", och `CLAUDE.md` en ny konvention om långa arbeten.
**Varför:** riktiga bruksanvisningar är ofta 300–500 sidor. Den som laddade upp en sådan fick vänta framför guiden, och den som ställde den första frågan i telefonen kunde tro att appen hade hängt sig.
**Testat:** `node build.mjs` och hela testsviten, där alla 86 tester gick igenom. Den nya sökningen är jämförd med den gamla i 693 fall (25 frågor, en enhet i taget och alla på en gång, även med 300 och 500 sidor), utan en enda skillnad. För att pröva testerna lades 16 fel in ett i taget i en kopia, och alla hittades. Skärmbilderna är granskade i 360 px bredd. *Inte testat:* en riktig telefon, riktiga manualer från tillverkare, Safari eller Firefox, och lagringen i den publicerade artefakten med många stora manualer.
**Kvar att göra / att veta:**
- Slå ihop pull request 11 först. Den här grenen bygger på den.
- Starten tar ungefär lika lång tid som förut med få manualer. Det mesta av den går åt till att förbereda exempeldatan.
- Den första frågan till alla manualer tar fortfarande flera sekunder med 40 stora manualer i en telefon, eftersom alla ska läsas igenom. Appen svarar på tryck under tiden, och nästa fråga går direkt.
- En telefon kan pausa inläsningen när skärmen är låst. Den går vidare när telefonen väcks.

---

## 2026-12-27 – Flera manualer på en gång
**Gren:** `auto/2026-12-27-flera-manualer` (från `main`), [pull request 11](https://github.com/momosystem9798/lotsa/pull/11) · **Av:** Claude, nattlig byggkörning
**Vad:** punkten "Uppladdning av flera manualer på en gång" i `BACKLOG.md`.
- **Ny sida, `#uppladdning`** (ny fil `src/js/16-batch.js`), som öppnas med **Ladda upp flera** på Manualer. Varje fil är ett eget kort med eget förlopp och egna fel, så en skadad, tom eller lösenordsskyddad fil stoppar inte de andra. Filerna läses i en kö och AI:n arbetar i en annan. Därför går det att rätta de första korten medan resten läses.
- **Koppling till enhet:** appen föreslår enheten ur filnamnet och manualens två första sidor (`matchDevice`), eller en ny enhet när ingen stämmer. Kan flera stämma väljs ingen. Innan något sparas visas en lista över vilken enhet varje manual hör till och vilken version den ersätter.
- **Guiden Lägg till enhet** använder nu samma steg för att läsa, tolka och spara (`readManualFile`, `ocrInto` och `saveManual` i `src/js/08-files.js`). Väljs flera filer i guiden öppnas de på den nya sidan.
- **Äldre fel i uppladdningen**, rättade även i guiden: en enda oläslig sida stoppade hela filen, och en skadad fil kunde få läsningen att hänga sig. Alla fel hade samma text. Gick sparandet fel blev en tom enhet kvar, och nästa försök skapade en till. En sida som inte gick att tolka med OCR stoppade de sidor som var kvar. "Reviewed" och apparatens programversion kunde tas för manualens version, och datum som "12 mars 2024" hittades inte.
- **Demon** startar inte medan filer läses in. Manualer som väntar på att sparas läggs undan under demon och kommer tillbaka efteråt.
- **Tester:** `flera-manualer-enhet`, `uppladdning-flera`, `uppladdning-flera-fel` och `uppladdning-flera-sidor`, och nio nya lägen i `test/mobil.mjs`. Filerna till testerna byggs i minnet i `test/filer.mjs`. Med `failWrite` i `test/mock.js` kan ett test låta vissa skrivningar misslyckas.

`README.md` har ett nytt avsnitt, "Ladda upp manualer".
**Varför:** det är den översta punkten i backloggen. En MT-avdelning har många manualer, och en guide per fil tar lång tid.
**Testat:** `node build.mjs` och hela testsviten, där alla 81 tester gick igenom (77 av 77 på `main` före ändringen). `uppladdning-flera` laddar upp sex filer i en omgång, varav en trasig och en skannad, och kontrollerar att de fem andra hamnar på rätt enhet med rätt text. Sidan är granskad som bilder i 360, 768, 1280 och 1600 px bredd, i ljust och mörkt läge. *Inte testat:* riktiga manualer från tillverkare, OCR med en riktig AI, andra webbläsare än Chromium, en riktig telefon eller skärmläsare.
**Kvar att göra / att veta:**
- Förslaget på enhet bygger på modell och tillverkare. Prova gärna med era egna filnamn och säg till om något blir fel.
- Filerna finns bara i minnet tills de är sparade. Stängs fliken är de borta, men webbläsaren frågar först.
- OCR tar högst 30 sidor åt gången per fil, som i guiden.
- Se frågan till ägaren ovan om en manual för flera enheter.

---

## 2026-12-27 – Extra körningar får ta flera punkter
**Gren:** `extra-korning` · **Av:** Claude-session på uppdrag av repots ägare
**Vad:** ny regel under "Automatiska körningar" i `CLAUDE.md`: en extra byggkörning som ägaren startar får bygga flera punkter i följd, med en gren och en pull request per punkt.
**Varför:** ägaren vill att hela backloggen byggs i turordning. Den förra extra körningen stannade efter en punkt på grund av regeln om en punkt per körning.
**Testat:** bara dokumentation, ingen kod har ändrats.
**Kvar att göra / att veta:** flera pull requests kan ligga i kö och bygga på varandra. Slå ihop dem i nummerordning.

---

## 2026-12-27 – Ny ordning i backloggen: MVP först, svenska och engelska
**Gren:** `backlog-mvp` · **Av:** Claude-session på uppdrag av repots ägare
**Vad:** `BACKLOG.md`: uppladdning av flera manualer och prestanda med stora manualer ligger överst. Nytt är engelska i två delar, först språkval och demon, sedan resten av appen. Tillverkarportal och gemensam lagring väntar tills ägaren säger till. Mobilgenomgången är flyttad till "Klart". `CLAUDE.md`: gränssnittet ska finnas på svenska och engelska.
**Varför:** ägarens beslut. Målet nu är en MVP. Fler språk kan komma senare.
**Testat:** bara dokumentation, ingen kod har ändrats.
**Kvar att göra / att veta:** engelska del 1 behöver vara klar före Techarena 3 februari 2027.

---

## 2026-12-26 – Mobilgenomgång
**Gren:** `auto/2026-12-26-mobilgenomgang` (från `demo-lank`, pull request 7), [pull request 8](https://github.com/momosystem9798/lotsa/pull/8) · **Av:** Claude, nattlig byggkörning
**Vad:** punkten "Mobilgenomgång" i `BACKLOG.md`. Alla sidor, flikar, dialoger och lägen är genomgångna i 360 px bredd, och alla sidor också i 390 och 430 px. Före ändringen hittade mätningen 886 fel, varav 805 för små tryckytor (samma knapp räknas en gång per vy). Nu är det noll. Reglerna ligger sist i `src/styles.css`, under "Mobil".
- **Tryckytor:** allt som går att trycka på är minst 44 x 44 px, utom länkar mitt i en mening. Numren till MT och support är knappar i telefonen (`telLink` i `src/js/05-ui.js`).
- **Bredd:** inget behöver dras i sidled. Enhetens sex flikar låg till mer än hälften utanför skärmen och ligger nu i två rader. Kompetensmatrisen, loggarna och larmregistret visas som rader i stället för breda tabeller. Kurser som inte krävs för en person visas inte i mobilen.
- **En hand:** dialogerna kommer upp nerifrån och har sina knappar längst ner, även Stäng. I källan ligger bläddringen fast längst ner. Efter ett uppslag rullas svaret fram, så att det inte hamnar under tangentbordet (`revealResult` i `src/js/05-ui.js`). På enhetens sida ligger Slå upp direkt under fältet. Aviseringar visas högst upp, så att de inte täcker frågerutan. Bakåt i en Android-telefon stänger dialogen i stället för att byta sida (`openOverlay` i `src/js/01-util.js`).
- **Äldre fel i utseendet**, nu rättade: larmkodens fält i nattläget hade mindre text än tänkt, ikonerna i nattlägets lista över enheter låg snett, och ärendedialogens rundade hörn blev svarta i smala telefoner.
- **På en dator** märks det här: bläddringen i källan ligger fast längst ner, exempeltexterna i fälten är kortare ("Fråga om enheten" i stället för enhetens namn), svaret rullas fram om det hamnar nedanför skärmen, och nattlägets rättningar.
- **Tester:** fem nya som heter `mobil-*`, och `dialog-bakat`. Scenerna och måtten står i `test/mobil.mjs`. Testerna använder nu appens riktiga typsnitt, som installeras från npm: kör `npm install` i `test/` igen.

`README.md` ("Tester") och `CLAUDE.md` ("Konventioner") är uppdaterade: nya sidor och dialoger ska få en rad i `test/mobil.mjs`.
**Varför:** appen används vid apparaten, ofta i telefonen, stressat och ibland med handskar (`VISION.md`).
**Testat:** `node build.mjs` och hela testsviten, där alla 77 tester gick igenom. Mot den förra versionen av appen misslyckas alla fem `mobil-*`, som de ska. För att pröva testerna lades 17 fel in ett i taget i en kopia, och alla hittades. Skärmbilderna är granskade. Vyerna är också mätta med Roboto, Inter och ett typsnitt med Arials bredd, ifall Google Fonts inte går att nå, utan fel. *Inte testat:* på en riktig telefon, i Safari eller med ett riktigt tangentbord på skärmen.
**Kvar att göra / att veta:**
- Slå ihop pull request 7 (`demo-lank`) först. Den här grenen bygger på den, så att de inte krockar.
- I webbläsare utan `CloseWatcher`, till exempel Safari så vitt jag vet, byter Bakåt fortfarande sida när en dialog är öppen.
- Mellan 641 och 899 px (surfplatta på höjden) är tryckytorna stora, men flikar och breda tabeller dras fortfarande i sidled. Från 900 px gäller datorns storlekar.
- I kursredigeraren är svarsalternativen fält på en rad, så långa alternativ syns inte i sin helhet i mobilen.
- Till punkten om tillgänglighet: prova tabellerna som nu visas som rader med en skärmläsare, och appen med förstorad text.

---

## 2026-12-26 – Länk som startar demon direkt
**Gren:** `demo-lank` · **Av:** Claude-session på uppdrag av repots ägare
**Vad:** `#demo` sist i adressen startar demon så fort appen har laddats: `https://momosystem9798.github.io/lotsa/#demo`. Det fungerar också i en app som redan är öppen. Funktionen heter `takeDemoLink` i `src/js/15-demo.js` och anropas i `src/js/99-start.js` och `src/js/10-app.js`. Adressen byts genast till `#hem`, så att demon inte startar om när den är slut. `README.md` är uppdaterad.
**Varför:** svar på nattkörningens fråga om en länk. Ägaren vill kunna dela demon på Techarena, utan monter.
**Testat:** `node build.mjs` och hela testsviten. Nytt test: `demo-lank`. Inte testat på en riktig telefon.
**Kvar att göra / att veta:** pull request 6 är sammanslagen. Mobilgenomgången (nu punkt 1 i backlogen) byggs samtidigt i en egen gren och kan ge konflikter i `dist/index.html`: bygg om den med `node build.mjs`.

---

## 2026-12-26 – Demoläge inför Techarena
**Gren:** `auto/2026-12-26-demolage` (från `main`), [pull request 6](https://github.com/momosystem9798/lotsa/pull/6) · **Av:** Claude, nattlig byggkörning
**Vad:** punkt 1 i `BACKLOG.md`.
- **Demon** (ny fil `src/js/15-demo.js`, stegen står i `SHOW_STEPS`) följer ett pass på den påhittade Avdelning 24 i tolv steg: fråga om ett larm, källan i manualen, fotografera displayen, felanmälan, MT:s ärendekö, kompetensmatrisen och Värderapporten. Den startas med knappen **Starta demon, 3 minuter** på startsidan och Om-sidan, eller från menyn. Den går utan API-nyckel och utan nät. Larmen slås upp i exempelmanualen som vanligt. Avläsningen av bilden är förberedd, och det står i demon. Varje steg är märkt som demo.
- **Inget sparas och inget eget syns.** Medan demon visas är `S.sandbox` sant (`src/js/02-store.js`). Databasen och AI:n är då avstängda, och minnet, de personliga valen och chattarna är utbytta mot tomma. Allt läggs tillbaka när demon är slut. Demon väntar in det som håller på att sparas (`storeIdle`) och startar inte medan AI:n arbetar.
- **Guiden** (`TOUR` i `src/js/09-about-tour.js`) används nu av både rundturen och demon. Rutan läggs bredvid det som lyfts fram, fokus stannar i den, knapparna är minst 44 px höga och webbläsarens Bakåt går till förra steget. Ett äldre fel är rättat: avbröts rundturen mitt i ett steg och startades igen direkt blev rutan tom och utan knappar.
- **Startsidan och Om-sidan:** demon är nu huvudknappen, och rundturen ligger bredvid. Två äldre texter i `src/js/07-admin.js` kallade prototypen för "demon" och är omskrivna, så att ordet bara betyder en sak.
- **Äldre fel i utseendet**, som märktes när demon gick igenom sidorna (`src/styles.css`). I mobilen, upp till ungefär 420 px bredd, låg knappen för att skicka en fråga utanför skärmen på enhetens sida, Fråga manualerna och Nattläge. På Kompetens och i kursredigeraren gick hela appen att rulla ur bild, även på en dator. Banderollen överst och rutan på startsidan radbryts också bättre på små skärmar.
- **Tester:** sju nya för demon och guiden (`demo`, `demo-egna-uppgifter`, `demo-tangentbord`, `demo-utan-lagring`, `demo-mobil`, `demo-vantar`, `guide-bakat`) och `ryms-pa-skarmen`, som mäter alla sidor i 1280, 390 och 360 px bredd. `window.__dbReads` i `test/mock.js` räknar appens läsningar. `snabbkort-qr-pdf` misslyckades på `main` med den Chromium som finns här, eftersom testet självt skrev `xmlns` två gånger i QR-kodens SVG. Det är rättat i testet. Appens QR-kod är oförändrad.

`README.md` har ett nytt avsnitt, "Demo och rundtur".
**Varför:** Cleamu ska kunna visas på Techarena 3–4 februari 2027.
**Testat:** `node build.mjs` och hela testsviten, där alla 70 tester gick igenom. På `main` före ändringen gick 61 av 62 igenom. Demon är också körd från den lokala filen utan nät och med klockan ställd på 3 och 4 februari 2027, och granskad som bilder i dator-, surfplatte- och mobilbredd. För att pröva testerna lades 30 fel in ett i taget i en kopia, och 27 hittades. De tre andra gäller extra spärrar i `store.get`, `freshDoc` och `aiReady` som demon inte når. *Inte testat:* på en riktig telefon, med en riktig fjärrkontroll för presentationer, med skärmläsare eller i den publicerade artefakten.
**Kvar att göra / att veta:**
- Tre minuter är en uppskattning. Texterna är 324 ord, alltså drygt två minuter upplästa, plus klicken. Läs dem högt och ta tid. De ändras i `SHOW_STEPS`.
- Exempelsiffrorna i Värderapporten räknas från dagens datum. Därför ändras de lite från dag till dag. Besparingen som visas är 102 000 kr den 3 februari och 101 100 kr den 4 februari.
- Utan nät visas datorns eget teckensnitt i stället för Atkinson Hyperlegible, som hämtas från Google Fonts.
- Laddas sidan om mitt i demon är den slut, och appen visar sidan som demon var på. Starta den igen från startsidan.
- Punkt 2 i backlogen (mobilgenomgång) kan utgå från `ryms-pa-skarmen`, som täcker bredden. Tryckytor och användning med en hand återstår.
- Pull request 5 är sammanslagen, så nattkörningen utgår nu från `main`.

---

## 2026-12-26 – Styrfiler för automatiska körningar
**Gren:** `feature/cleamu-plattform` · **Av:** Claude-session på uppdrag av repots ägare
**Vad:** Nya filer `VISION.md` (riktning, målgrupper, gränser, prioriteringar), `BACKLOG.md` (prioriterad lista att bygga, plus punkter som kräver beslut) och `IDEER.md` (förslag från forskningskörningen, med mall). Nytt avsnitt "Automatiska körningar" i `CLAUDE.md` och "Riktning och arbetssätt" i `README.md`.
**Varför:** Ägaren har satt upp tre schemalagda Claude-körningar: forskning på söndagskvällar, bygge på vardagsnätter och en morgonsammanfattning på vardagar. De behöver gemensamma regler och en lista att arbeta från.
**Testat:** Bara dokumentation, ingen kod har ändrats. Inga tester körda.
**Kvar att göra / att veta:** Körningarna utgår från `main`, men så länge pull request 5 (`feature/cleamu-plattform`) inte är sammanslagen utgår de från den grenen, eftersom styrfilerna och steg 1–5 finns där. Slå gärna ihop pull request 5 så att allt finns på `main`.

---

## 2026-12-21 – Fristående läge: tydligt när en nyckel eller delad data saknas
**Gren:** `feature/cleamu-plattform` · **Av:** Claude-session på uppdrag av repots ägare
**Vad:** två fel till från dubbelkontrollen, båda i fristående läge.
- **Utan API-nyckel** stod det att AI "inte är tillgänglig i den här visningen", fast det räcker att lägga in en nyckel. Det gällde chatten, fotodialogen, snabbkortet, kursredigeraren och OCR vid uppladdning. I kurslistan saknades knappen Skapa kurs utan förklaring. Nu står orsaken på alla ställen, med länken Lägg in nyckel (`needsKey`, `aiWhy` och `aiWhyBtn` i `src/js/04-ai.js`). Uppladdningen har bara texten, eftersom dialogen stängs när en nyckel sparas och den valda filen då försvinner.
- **Kompetensmatrisen och Värderapporten** såg ut att gälla hela verksamheten, fast de bara räknar det som har gjorts i den egna webbläsaren. Det står nu på sidorna och i PDF:erna. Texten kommer från `onlyHere` i `src/js/02-store.js`, som också ärendekön använder. Rapportens PDF är fortfarande en sida.

Ingenting ändras i artefakten. README är uppdaterad ("Fristående läge" och "Kända begränsningar i prototypen").
**Varför:** ägaren provar appen fristående, och rapporten är tänkt att visas för verksamhetschefer.
**Testat:** `node build.mjs`, `npm install` och hela testsviten i en ren kopia av grenen, där alla 62 tester gick igenom. Nytt test: `fristaende-utan-nyckel`. `fristaende-sparas` kontrollerar nu också matrisen, rapporten och deras PDF:er. Båda misslyckas i den förra versionen, som de ska. PDF:erna för 30, 90, 180 och 365 dagar är en sida var, och rapporten och matrisen är granskade som bilder.
**Kvar att göra / att veta:** matrisens CSV säger inte att den bara gäller en dator, eftersom en extra rad skulle störa importen i till exempel Excel.

---

## 2026-12-21 – Dubbelkontroll av steg 1–5: fel rättade
**Gren:** `feature/cleamu-plattform` · **Av:** Claude-session på uppdrag av repots ägare
**Vad:** all kod från steg 1–5 är läst igen och provad mot uppdraget. Felen nedan är rättade. Inget i arbetsflödena har ändrats i övrigt.

*Allvarligast:*
- **Felanmälan såg ut att nå MT fast den inte gjorde det.** I fristående läge, och i en visning som inte kan spara, stod det "finns nu i MT:s ärendekö". Bekräftelsen säger nu var ärendet finns och vad personen ska göra (`savedWhere` i `src/js/02-store.js`, `ticketSent` i `src/js/14-tickets.js`). Kompetensintyget säger det också, och ärendekön säger till i fristående läge (`ownQueue`).
- **Intyg och kurser på exempelenheterna blev ogiltiga nästa dag.** Exempelmanualernas uppladdningstid räknas om från dagens datum, och den användes som `rev`. Nu används `manRev` och `sameRev` (`src/js/01-util.js`) för kurser, intyg, snabbkort, svar och källvisaren. Intyg som redan har sparats med det gamla värdet känns igen och gäller fortfarande.
- **Händelseloggen sparade användarens id** vid felanmälningar, intyg och flaggade svar, fast posten om steg 5 säger att det inte sparas vem som gjorde anmälan. `audit` sparar nu ingen person för sådant som personalen gör. Rader som redan finns i en databas ändras inte.

*Felanmälan (`src/js/14-tickets.js`):*
- Dubbelklick skapade två ärenden. `once` i `01-util.js` hindrar det, också för tips, flaggade svar och Lägg till person.
- Två snabba ändringar av samma ärende kunde skriva över varandra. `inTurn` i `02-store.js` gör en skrivning i taget per dokument, vilket också är databasens egen regel.
- Exempelärendenas tidslinje hamnade i fel ordning dagen efter en ändring (`demoTimes` i `02-store.js`, `ticketLog`).
- En avdelning skriven med andra stora och små bokstäver fick ingen e-postadress och blev två val i filtret (`knownDept` i `11-courses.js`, `mailFor`).
- Knappen Anmäl till MT på enhetens sida fyllde inte i larmkoden eller frågan från chatten (`ACT.ticketNew`).
- Windows öppnar inte e-postlänkar som är längre än 2 048 tecken. Mejlet kortas nu till 2 000 tecken och säger till (`mailLink`). Det hänvisar till appen bara när MT kan se ärendet där.
- Sammanfattningen lovade "Innehåller inga patientuppgifter", vilket appen inte kan veta. Den säger nu "Ärenden ska inte innehålla patientuppgifter".
- Tangentbordsfokus försvann när ett ärende stängdes (`focusSel` och `openOverlay` i `01-util.js`).

*Apparatkörkort (`src/js/11-courses.js`):*
- Kursredigeraren visade fel läge efter att en kurs hade sparats eller godkänts i artefakten (`edStore`, `edSig`).
- Namn med bokstäver som PDF-typsnittet saknar (ş, ł, č) gick inte att skriva ut på intyget eller i matrisen. `pdfPut` i `src/js/08-files.js` ritar dem som bild.
- Skärmläsare fick inte höra rätt svar efter en fråga i provet.

*Foto (`src/js/13-photo.js`):*
- Avbryt stoppade inte en bild som höll på att förberedas.
- Kameran erbjöds fast visningen inte kan skicka bilder till AI:n (`S.images` och `checkImages` i `02-store.js`).

*Värderapport (`src/js/12-report.js`):* skärmläsare nådde inte diagrammets staplar.

*Fel från version 2 och 3 som hittades på vägen:*
- Snabbkortets PDF gick inte att ladda ner för någon av de fyra exempelenheterna med kort. Texten är längre sedan korten blev ordagranna, och appen vägrade när den inte rymdes på en sida. PDF:en får nu fler sidor när det behövs (`ACT.cardPdf` i `08-files.js`).
- Snabbkort gick inte att skapa eller godkänna på exempelenheterna, eftersom kontrollen före sparning letade efter exempelmanualen i databasen (`freshManual`, nu i `02-store.js`, används av `ACT.cardMake` och `ACT.cardApprove` i `src/js/06-staff.js`).

*Tester:*
- Elva nya tester (se nedan). `test/mock.js` beter sig nu som artefaktens databas: hämtad data är låst, och egna ändringar syns innan sparandet är klart.
- Ett test som kontrollerar en nedladdad fil använder `savedFile(namn)`, som bara ser filer från samma test.
- `DEL=1/4 node run.mjs` kör en del av sviten, så att delarna kan köras samtidigt.
- `test/validate-demo.js` har kraschat sedan fristående läget kom den 21 november. Det är lagat och körs nu av testet `exempeldata-enhet`.

README är uppdaterad: hur `rev` fungerar, bekräftelserna, kortade mejl, fler namn under "Namnet", vad som gäller när appen publiceras som artefakt, och hur testerna delas upp.

**Varför:** repots ägare bad om en dubbelkontroll av allt som gjordes i steg 1–5.
**Testat:** `node build.mjs`, `npm install` och hela testsviten i en ren kopia av grenen, där alla 61 tester gick igenom. De nya testerna är:
- `nasta-dag`: intyg, kurser, snabbkort och ärendenas tidslinje stämmer 1 och 45 dagar senare.
- `dubbelklick`: ett ärende, ett tips, en flaggning, en person och ett statusbyte per dubbelklick.
- `kurs-redigera`: läget och fokus stämmer efter att en kurs har sparats och godkänts.
- `intyg-bokstaver`: intyg, matris och snabbkort där namnen har bokstäver som ş och Ł.
- `foto-avbryt`: Avbryt under förberedelsen, och en visning utan bildstöd.
- `felanmalan-ur-chatten`, `felanmalan-i-foljd` och `felanmalan-mejllank`: förifyllningen från enhetens sida, ändringar i snabb följd och långa mejl.
- `sparat-var` och `fristaende-sparas`: bekräftelserna i en skrivskyddad visning och i fristående läge, och att allt finns kvar när appen öppnas igen.
- `exempeldata-enhet`: exempeldatan mot manualtexten.

Dessutom har 24 fel lagts tillbaka ett i taget i en kopia, och varje fel fångas av minst ett test. PDF:erna och diagrammet i ljust, mörkt och nattläge är granskade som bilder. Fristående lägets bildanrop är jämfört med Anthropics dokumentation.

Inte testat: appen som riktig artefakt, en riktig kamera, avläsning och kurser med en riktig modell, och e-postlänken i ett riktigt e-postprogram.
**Kvar att göra / att veta:**
- Artefakten måste publiceras med `capabilities: {sample: {images: true}}` för att kameran och OCR ska fungera. Se "Inför en skarp tjänst" i README, som också beskriver vem som kan se att någon har öppnat artefakten och hur stora loggarna får bli.
- Pull requesten mot `main` väntar på ägarens beslut.

---

## 2026-12-21 – Steg 5 av 5: felanmälan till MT
**Gren:** `feature/cleamu-plattform` · **Av:** Claude-session på uppdrag av repots ägare
**Vad:**
- Ny fil `src/js/14-tickets.js` (tillagd i `FILES` i `build.mjs`). README har ett nytt avsnitt, "Felanmälan till MT". Formuläret flyttades från `src/js/05-ui.js`, där `openReport`, `reportSummary`, `ACT.report` och `FORM.report` togs bort.
- *Var formuläret öppnas:*
  - Nej på "Löste det problemet?" (`ACT.solvedReport` i `src/js/12-report.js`, knappen heter nu Anmäl till MT);
  - "Det står inte i manualen" i chatten och när en larmkod saknas i manualen;
  - larmkort som enligt larmregistret ska kontrolleras av tekniker (`mtCard` och `alarmCard` i `05-ui.js`);
  - ny knapp Anmäl till MT på enhetens sida (`drawDevHead` i `src/js/06-staff.js`).

  MT-kortet har nu alltid knappen, också när enheten är okänd.
- *Förifyllt:*
  - enhet, serie- eller inventarienummer (fritext), avdelning, larmkod och beskrivning (personens fråga eller larmkoden);
  - det personen redan har gjort i appen, förkryssat med en rad per svar (`chatTried` och `triedLine`). Avvisade patientfrågor och exempel tas inte med;
  - manualens åtgärder för larmet, utan kryss.
- *Brådska:* Kan vänta, Behövs idag (förvalt) eller Akut. Telefonnumret till MT står alltid i formuläret. Väljs Akut visas en röd ruta om att ringa nu.
- *Personnummerspärr* (`findPNR`) på alla fält i ärendet, på kommentarer och på e-postadresser.
- *Ärendekön* `#arenden`, menyn Ärenden (bara för ansvariga; `ROUTES`, `ADMIN_ROUTES` och `NAV_ADMIN` i `src/js/10-app.js`):
  - flikar med antal, filter för brådska, avdelning och enhet, och sökning;
  - akuta ärenden först;
  - ett ärende öppnas i en dialog med status (Ny, Pågår, Klar), kommentarer och tidslinje;
  - antalet nya står i menyn och på startsidan (`newTickets`).
- *Status:*
  - `new`, `doing` och `done` (`TICKET_STATUS` och `ticketStatus` i `src/js/02-store.js`). Äldre `open` och `closed` visas som Ny och Klar.
  - Enhetens sida visar öppna ärenden med status och brådska (`openReportsFor`).
  - Ett nytt ärende får ett id vars ärendenummer (`FA-` och sex siffror) inte redan finns i kön (`newTicketId`).
- *Utskick:* ny panel "Felanmälningar till MT" i Inställningar (`ticketSettingsTpl`).
  - Ärenden skickas bara i appen (standard) eller också via e-post, med adress per avdelning och en standardadress.
  - Nya inställningar: `ticketMode`, `ticketMailDefault` och `ticketMail` i `DEFAULT_SETTINGS`.
  - E-post ger en `mailto`-länk med ämnesrad och hela ärendet som text.
  - Kanalerna finns i `TICKET_CHANNELS`, och `ticketPayload` ger ärendet som strukturerad data, så att ett externt ärendesystem kan läggas till som en ny kanal.
- *Granska* (`src/js/07-admin.js`) har inte längre fliken Felanmälningar, och `todoCount` räknar dem inte.
- *Värderapporten:* rutan Felanmälningar till MT visar nya, pågående och klara ärenden och länkar till kön. Metodtexten i rapporten och PDF:en är uppdaterad.
- *Exempeldata* (`src/demo.js`): tio påhittade ärenden med alla statusar och brådskegrader, några med kommentarer. `hydrateDemo` räknar om `updatedRel` och kommentarernas tider.
- *Övrigt:*
  - Om-sidan och rundturen (`src/js/09-about-tour.js`) nämner ärendekön.
  - Ny ikon `i-mail` i `src/index.html`, och avsnittet "Felanmälan och ärendekö" i `src/styles.css`.
  - Fält i formulärrutnät börjar nu överst (`.formgrid>.field`).
  - Mellan 641 och 1 500 pixlars bredd står knapparna på enhetens sida på en egen rad, så att namnet inte bryts.
- *Gammalt fel, rättat:* mallfunktionen `html` skriver ut `true` och `false` som tom text. Därför var `aria-pressed` och `aria-selected` tomma i hela appen sedan prototypen, och skärmläsare fick inte veta vilken knapp eller flik som var vald. Värdena skrivs nu med `String(...)` i `05-ui.js`, `06-staff.js`, `07-admin.js`, `11-courses.js`, `12-report.js` och `14-tickets.js`. Ingen stil använder attributen, så utseendet är detsamma.
- *Befintliga tester* (`test/run.mjs`):
  - `tips-och-granska` och `ovrigt` använder ärendekön i stället för Granskas flik;
  - `a456-enhet` läser in `14-tickets.js`;
  - `namn-och-ordval` går också igenom `#arenden`.

**Varför:** steg 5 i uppdraget "Cleamu-plattformen": när svaret inte räcker ska personalen kunna göra en förifylld felanmälan utan patientuppgifter, och MT ska kunna följa ärendet.
**Testat:** `node build.mjs` och hela testsviten, där alla 50 tester gick igenom. *Rättelse vid dubbelkontrollen:* det var 49 av 50. Testet `snabbkort-qr-pdf` blev grönt bara för att en PDF från en tidigare körning låg kvar i `test/shots`. De nya testerna är:
- `felanmalan-enhet`:
  - äldre status och ärendenummer, också för nya ärenden;
  - de tio exempelärendena: alla statusar, inga personnummer;
  - sorteringen, adress per avdelning och e-postlänken (adresser, ämnesrad, CRLF);
  - kanalerna, `ticketPayload` och sammanfattningen;
  - raderna för det som redan har provats.
- `felanmalan-skapa`:
  - formuläret efter Nej: enhet, nummer, avdelning, beskrivning, förkryssat, Behövs idag;
  - Akut med telefonlänk ovanför dialogens knappar;
  - personnummer stoppar ärendet;
  - de sparade fälten och bekräftelsen;
  - enhetens sida;
  - "Det står inte i manualen" i chatten och för en okänd larmkod;
  - avdelningen är obligatorisk.
- `felanmalan-ko`:
  - menyn och startsidan;
  - flikarnas antal och sorteringen;
  - filter, sökning (också i kommentarer) och Visa alla;
  - statusbyte Ny, Pågår, Klar med tidslinje och fokus;
  - kommentar med personnummerspärr;
  - enhetens sida och värderapporten;
  - mobil i mörkt läge utan sidledsrullning.
- `felanmalan-epost`:
  - Ändra-länken till inställningarna;
  - en adress per avdelning, krav på adress och kontroll av ogiltig adress;
  - mailto-länken med rätt adress, ämnesrad och text;
  - förklaring när adress saknas;
  - standardadressen i kön;
  - tillbaka till bara i appen.

Skärmbilder är kontrollerade i ljust och mörkt tema och i mobilen. De nya testerna hittade två fel, som är rättade: kommentarsfältet i ärendet tömdes inte och tappade fokus, och det gamla tillgänglighetsfelet ovan. E-postlänken är inte provad i ett riktigt e-postprogram.
**Antaganden:**
- Samlingen heter fortfarande `reports`, så att äldre felanmälningar syns i kön.
- Behövs idag är förvald brådska.
- Beskrivningen fylls i med personens fråga eller larmkoden och går att ändra.
- Ärendenumret räknas fram ur ärendets id i stället för att räknas upp, eftersom databasen inte kan dela ut löpnummer säkert.
- E-postlänken öppnas i ett nytt fönster, och sammanfattningen går också att kopiera.
- Kommentarerna är MT:s egna och syns bara i kön, inte för personalen.
- Vem som gjorde anmälan sparas inte. Det finns ingen inloggning, och färre personuppgifter är bättre. *Rättelse vid dubbelkontrollen:* händelseloggen sparade användarens id. Det är rättat, se posten ovanför.
- Standard är bara i appen.
**Kvar att göra / att veta:**
- I fristående läge har varje dator sin egen kö. Där når ärendet MT bara via e-post, tills det finns en gemensam backend.
- Ingen koppling till ett externt ärendesystem ännu, och ingen avisering till MT utöver e-postlänken.
- Två ärenden som skapas samtidigt på olika datorer kan i sällsynta fall få samma ärendenummer. Sökningen visar då båda.
- Personalen ser inte MT:s kommentarer eller status utöver rutan på enhetens sida.
- Alla fem stegen är gjorda på grenen `feature/cleamu-plattform`. Nästa steg är en pull request mot `main`.

---

## 2026-12-21 – Steg 4 av 5: fotografera displayen
**Gren:** `feature/cleamu-plattform` · **Av:** Claude-session på uppdrag av repots ägare
**Vad:**
- Ny fil `src/js/13-photo.js` (tillagd i `FILES` i `build.mjs`). README har ett nytt avsnitt, "Fotografera displayen".
- *Kameraknapp* i chattens skrivfält (`chatTpl` i `src/js/05-ui.js`) och i larmläget (`V.larm` i `src/js/06-staff.js`). I larmläget visar knappen bara ikonen mellan 641 och 1 180 pixlars bredd. Ny ikon `i-camera` i `src/index.html`.
- *Flödet:*
  1. Påminnelsen "Se till att inga patientuppgifter syns i bilden." visas innan kameran öppnas.
  2. Bilden förminskas och kodas om till JPEG (`shrinkPhoto`), vilket också tar bort metadata. Personen kontrollerar bilden och trycker Läs av bilden.
  3. AI:n läser av (`readDevicePhoto` och `PHOTO_PROMPT` i `src/js/04-ai.js`). Prompten får bara läsa av tillverkare, modell, larmkod och larmtext och ska markera patientuppgifter utan att skriva av dem. Bilden går med artefaktens `sample`-anrop, eller som bildblock till Anthropic API i fristående läge.
  4. Svaret rensas (`cleanReading`). Ett personnummer var som helst i svaret, eller markerade patientuppgifter, avbryter avläsningen utan att något av det visas.
  5. Det som lästes av visas i fält som går att rätta. Matchningen (`photoMatch`) uppdateras medan personen skriver.
  6. Personen öppnar larmläget med koden och apparaten ifyllda, eller apparatens sida. När ingen apparat matchar säger appen det och visar förslag, en lista att välja ur och sökning av koden i alla manualer.
- *Matchningen:*
  - En avläst modell måste stämma.
  - Utan modell avgör tillverkaren och larmkoden.
  - Larmtexten hittar koden i larmregistret när texten bara står vid en kod. Det rättar också en felläst kod.
- *Integritet:* bilden och avläsningen sparas aldrig, varken i databasen eller i webbläsaren. De finns bara i minnet medan dialogen är öppen.
- *Exempelbilder* (med exempeldata påslagen): fyra påhittade SVG-bilder:
  - en display med larmet E-23;
  - typskylten på Vac 20;
  - en apparat som saknas i biblioteket;
  - en display med Skatteverkets testpersonnummer.

  Avläsningen av dem är förberedd, så flödet går att prova utan kamera och utan AI.
- *Testmiljön:* `test/mock.js` svarar på fotoprompten. Testet styr svaret med `window.__MOCK_OPTS.photo`.
- Skrivfältets platshållartext radbryts inte längre i mobilen (`src/styles.css`). Om-sidan listar funktionen.
- I testet `rapport-siffror` heter testenheternas fält nu som i appen (`manufacturer`, `category`).

**Varför:** steg 4 i uppdraget "Cleamu-plattformen": att snabbt hitta rätt apparat och larm genom att fotografera displayen eller typskylten.
**Testat:** `node build.mjs` och hela testsviten, där alla 46 tester gick igenom. De nya testerna är:
- `foto-enhet`:
  - avläsningen rensas;
  - personnummer i larmtexten, i ett annat fält eller som markering stoppar;
  - matchningen ger rätt resultat för elva fall: modell, tillverkare, kod, larmtext, felläst kod, flera kandidater, okänd apparat och tomt.
- `foto-larm`:
  - påminnelsen visas före kameran;
  - en bild skickas med fotoprompten;
  - fälten visar avläsningen och rättning uppdaterar matchningen;
  - larmläget öppnas med E-23 för Flow 300;
  - varken bild eller avläsning finns kvar i databasen eller webbläsarlagringen.
- `foto-chatt-pnr`:
  - kameran finns i chatten;
  - personnummer i avläsningen och markerade patientuppgifter avbryter utan att visa något;
  - personnummer i fälten spärrar knapparna;
  - exempelbilderna anropar inte AI:n;
  - en okänd apparat går att välja själv, och typskylten öppnar apparaten;
  - utan AI fungerar exempelbilderna, och utan AI och exempeldata finns ingen kameraknapp.
- `foto-fristaende`: bilden skickas som JPEG-bildblock med fotoprompten till ett simulerat Anthropic API, och svaret öppnar larmläget med F5 för Vac 20.

Skärmbilder är kontrollerade i ljust och mörkt tema och i mobilen, och larmformuläret vid 700, 860 och 1 024 pixlars bredd. Avläsningen är inte testad med en riktig kamera eller en riktig modell.
**Antaganden:**
- Exempelbilderna läses av med förberedda svar i stället för av AI:n, så att demon fungerar utan nyckel och utan kostnad.
- Kameran öppnas med en filväljare (`<input type="file" capture>`), inte med en kameravy i sidan. Det fungerar i mobilens webbläsare utan kamerabehörighet i artefakten.
- Personen kontrollerar bilden innan den skickas. Det är ett steg till, men en extra kontroll av patientuppgifter.
- Avläsningen loggas inte. Bara larmuppslaget som följer loggas, som vanligt.
**Kvar att göra / att veta:**
- Steg 5 görs på samma gren.
- Kameran finns inte i nattläget eller i larmrutan på apparatens sida.
- Matchning på enbart kod fungerar bara för manualer med larmregister.
- Bilden lämnar enheten för avläsning. Inför skarp drift behövs avtal med AI-leverantören om hur bilder behandlas.

---

## 2026-12-21 – Steg 3 av 5: värderapport och "Löste det problemet?"
**Gren:** `feature/cleamu-plattform` · **Av:** Claude-session på uppdrag av repots ägare
**Vad:**
- Ny fil `src/js/12-report.js` (tillagd i `FILES` i `build.mjs`). README har ett nytt avsnitt, "Värderapport och "Löste det problemet?"", med alla definitioner.
- *"Löste det problemet?"* (Ja/Nej) visas:
  - i chatten efter svar med manualens text, efter "Det står inte i manualen" och efter reservsökning, men inte efter avvisade patientfrågor;
  - efter varje larmuppslag;
  - efter snabbkortet i nattläget.
- Vid Nej erbjuds Felanmälan till MT, och enheten, koden och manualens åtgärder följer med. Svaret kan ångras.
- Svaret sparas anonymt i den befintliga frågeloggen:
  - `solved` är 1 för ja, −1 för nej och 0 när svaret har ångrats;
  - larmuppslag sparar också koden i det nya fältet `c` (`runAlarm` och larmet i chatten i `src/js/05-ui.js`).
- `openReport` i `05-ui.js` tar emot enhet, kod och provade steg. När enheten är okänd visar formuläret en enhetsväljare.
- *Värderapporten* (`#rapport`, nytt menyval för ansvariga, ny ikon `i-trend` i `src/index.html`) har:
  - en period på 30, 90, 180 eller 365 dagar, eller en egen period;
  - den uppskattade besparingen med formel och antaganden, som går att ändra direkt i rapporten (`mtMinutes` 20 och `hourCost` 450 i `DEFAULT_SETTINGS`, `src/js/02-store.js`);
  - fem nyckeltal: frågor, besvarade ur manualen, lösta utan MT, positiva omdömen och felanmälningar;
  - jämförelse med föregående period;
  - ett staplat diagram per dag, vecka eller månad (ja, nej, inget svar) med tabellvy;
  - de vanligaste enheterna och larmkoderna.
- *PDF:* rapporten på en A4-sida, där nej är randigt så att det syns i svartvitt.
- *Diagrammet* använder appens färgtokens i ljust och mörkt tema och i nattläge. Nattläget har fått egna `--viz-*`-tokens i `src/styles.css`. Ja och nej skiljs också med förklaring, ordning och etiketter vid staplarna, och staplarna går att nå med tangentbordet. Färgparen är kontrollerade med en kontrastvalidering mot alla tre bakgrunder.
- *Exempeldata:* `DEMO.stats.history` i `src/demo.js` innehåller parametrar för ett år av påhittade frågor, som `demoHistory` bygger när appen startar.
  - De senaste 30 dagarna stämmer med Översikten: 412 frågor, 388 besvarade, 187 tummar upp och 9 ned.
  - Andelen lösta ökar långsamt över året.
  - Alla larmkoder finns i manualernas larmregister.
- Översikten länkar till Värderapporten, och Om-sidan listar funktionen.
- *Rättat på vägen:* nattläget loggade snabbkortsknappen som en fråga även när enheten saknade snabbkort och nattläget i stället frågade manualen, en fråga som chatten redan loggade. Nu loggas knappen bara när kortet visas (`ACT.nGo` i `src/js/06-staff.js`).

**Varför:** steg 3 i uppdraget "Cleamu-plattformen": att visa vad tjänsten ger, mätt i problem som personalen löser utan MT.
**Testat:** `node build.mjs` och hela testsviten, där alla 42 tester gick igenom. De nya testerna i `test/run.mjs` är:
- `rapportdata-enhet`:
  - exempeldatan täcker ett år och blir likadan varje gång;
  - 30 dagar ger samma siffror som Översikten;
  - staplarna delas i dagar, veckor och månader, och summan stämmer;
  - besparingen räknas rätt, och `E-23` och `e23` räknas som samma kod.
- `rapport-ja-nej`:
  - ja och nej sparas i loggen utan personuppgifter;
  - ångra fungerar;
  - felanmälan följer med från chatten, larmläget och fallet utan vald enhet;
  - ingen fråga efter en avvisad patientfråga;
  - nattkortet loggas en gång.
- `rapport-siffror`: tio handgjorda loggrader ger exakt rätt nyckeltal, besparing, formel, larmkoder och tabellsumma för 30 dagar, 90 dagar och en egen period. Ändrade antaganden sparas.
- `rapport-export`:
  - 30 dagar stämmer med Översikten;
  - 90 dagar ger 13 veckostaplar;
  - PDF:en är en sida med besparing och antaganden och utan förbjudna ord;
  - ingen sidledsrullning på mobil.
- `namn-och-ordval` går nu också igenom `#rapport`.

Skärmbilder är kontrollerade i ljust och mörkt tema, på mobil och i nattläge. PDF:en är kontrollerad som bild för 30, 90 och 365 dagar.
**Antaganden:**
- Besparingen räknar varje ja som ett ärende som MT annars hade fått.
- "Lösta utan MT" är ja delat med ja och nej. Frågor utan svar räknas inte.
- "Besvarade ur manualen" räknar inte reservsökning.
- Exempelhistoriken skapas av kod med fasta parametrar i stället för att ligga som tusentals rader i `demo.js`.
**Kvar att göra / att veta:**
- Steg 4–5 görs på samma gren.
- Felanmälningarna räknas tills vidare från samlingen `reports`. Steg 5 gör om dem till ärenden med status.
- Om personen svarade ja går inte att kontrollera. Svarar få personer blir andelen osäker, och rapporten visar därför antalet svar bredvid.

---

## 2026-12-21 – Steg 2 av 5: apparatkörkort och kompetensintyg
**Gren:** `feature/cleamu-plattform` · **Av:** Claude-session på uppdrag av repots ägare
**Vad:**
- Ny fil `src/js/11-courses.js` (tillagd i `FILES` i `build.mjs`) med kursgenerering, kursspelaren, intyget som PDF, kompetensmatrisen och kursredigeraren. README har ett nytt avsnitt, "Apparatkörkort och kompetensintyg", som beskriver hur det fungerar.
- *Kursen:* 3–6 moduler med manualens egen text (AI:n väljer rader per tema med `selectLines`, samma som snabbkorten) och 6–8 flervalsfrågor. Varje fråga har sida och citat. `checkQuestion` kontrollerar:
  - att citatet står ordagrant på sidan (`strictQuote`);
  - att rätt svar inte säger emot citatet (`claimConflicts`);
  - att frågan inte innehåller personnummer, doser, läkemedel, patientfrågor eller ord enligt MDR-regeln (`COURSE_BLOCK`, `isClinicalQuestion`);
  - att alternativen är fyra och olika.
  Förklaringen till rätt svar är manualens hela meningar.
- *Granskning:* nya kurser är utkast. Under Kompetens → Kurser och på enhetens sida (knappen Apparatkörkort) granskar och redigerar den ansvariga frågor, alternativ, rätt svar, citat och moduler, väljer avdelningar och giltighetstid, förhandsvisar och godkänner. Godkännandet stoppas så länge någon kontroll fallerar. Ändringar i en godkänd kurs gör den till ett utkast igen.
- *Provet:* personalen gör kursen under Apparatkörkort (`#korkort`, `#kurs-<enhet>`), även i mobilen. Godkänt kräver minst 80 % rätt (`passMark`, 7 av 8). Bara namn, avdelning, enhet, manualversion, datum och giltighet sparas (`certs`), inte resultatet.
- *Intyget:* en PDF med namn, avdelning, utrustning, bruksanvisning, manualversion, godkänt datum och giltig till. Giltighetstiden är som standard 12 månader och ställs in under Inställningar (`certMonths`) eller per kurs.
- *Ny manualversion:* kurs och intyg hör till manualens uppladdning (`rev` = `uploadedAt`). Efter en ny uppladdning:
  - intygen blir "Ogiltigt efter ny manual";
  - kursen döljs för personalen tills den har skapats om och godkänts;
  - uppladdningens sista steg visar hur många intyg som slutade gälla (`src/js/08-files.js`);
  - personalen ser uppmaningen under Mina intyg och på startsidan.
- *Kompetensmatrisen* (`#kompetens`, bara för ansvariga) visar personer × utrustning. Statusarna är Giltigt, Går ut inom 30 dagar, Utgånget, Ogiltigt efter ny manual, Saknas och streck (krävs inte). Matrisen har filter per avdelning och kan hämtas som CSV (`cleamu-kompetensintyg.csv`) eller PDF. Personer kan läggas till och tas bort.
- *Exempeldata (`src/demo.js`):* fyra godkända kurser (Flow 300, Vista M5, Vac 20, Aer 5) och ett utkast (Arc 200), 15 påhittade anställda på IVA, Akutmottagning och Avdelning 24, och 33 intyg med alla statusar. Exempelkursernas moduler och citat byggs ur manualtexten när appen startar (`hydrateCourseDemo` i `hydrateDemo`). Vac 20:s manual har flyttats till 400 dagar sedan uppladdning, så att det finns intyg som snart går ut och som har gått ut.
- *Integration:*
  - `COLLS` har fått `courses`, `certs` och `staff`.
  - `removeDevice` tar också bort enhetens kurser och intyg.
  - Det finns nya menyval: Apparatkörkort för personalen och Kompetens för ansvariga, med antal kurser att granska.
  - Startsidan har en ruta "kurser att granska" och en påminnelse till personalen.
  - Nya händelsetyper i loggen: Apparatkörkort, Kompetensintyg och Personal.
  - Nya ikonen `i-award`.
  - Om-sidan har en ny funktion i listan.
  - Texterna för återställning och radering nämner kurser och intyg.
- *Rättat på vägen:* `strictQuote` godtar inte alltid sin egen utökade text, till exempel när meningen börjar med ett rubriknummer direkt efter en punkt ("låsta. 4.4 Batteridrift"). Kursfrågornas citat sparas därför med läge på sidan, och `quoteCheck` godtar exakt den texten på samma ställe. Ett ändrat citat kontrolleras på nytt med `strictQuote`. `strictSpan` i `03-text.js` är inte ändrad.

**Varför:** steg 2 i uppdraget "Cleamu-plattformen": apparatkörkort och kompetensintyg ur tillverkarens bruksanvisning.
**Testat:** `node build.mjs` och hela testsviten, där alla 38 tester gick igenom. De nya testerna är:
- `kursdata-enhet`: alla exempelkursers moduler och citat stämmer mot manualtexten, kontrollen stoppar dos, personnummer, påhittade citat, fel tal och nekande svar, och alla statusar finns.
- `kurs-generera`: kursen skapas ur manualen, frågor som ska stoppas sparas inte, och redigering ger ett utkast.
- `kurs-godkanna`: ett påhittat citat stoppar godkännandet, och personalen ser kursen först efter godkännandet.
- `kurs-genomfora-intyg`: underkänt prov sparar inget, personnummer i namnet spärras, intyget sparar bara de tillåtna fälten och PDF:en innehåller namn och version.
- `kurs-ogiltig`: en ny manual gör intygen ogiltiga, och både matrisen och personalen ser det.
- `kompetens-matris`: avdelningsfilter, CSV, PDF, lägg till och ta bort person samt giltighetstiden i inställningarna.
- `namn-och-ordval` går nu också igenom de nya vyerna.

Mörkt tema och mobilvy är kontrollerade på skärmbilder, och intyget och matrisen är kontrollerade som bilder av PDF:erna. Kursgenereringen är bara testad mot den simulerade AI:n, inte mot en riktig modell.
**Antaganden:** förklaringen till rätt svar är manualens citat, inte en AI-skriven förklaring. Statusen "Utgånget" är tillagd utöver de fyra som efterfrågades. Kursens aktualitet avgörs av manualens uppladdning (`rev`), inte av versionsnamnet. Matrisen visar kurser som är publicerade eller har intyg.
**Kvar att göra / att veta:** steg 3–5 på samma gren. Det finns ingen inloggning, så namnet på intyget är det som personen skriver. Uppdraget nämnde `verifyQuote`/`findQuote`, men kursen använder den strängare `strictQuote`, som snabbkorten och svaren redan använder.

---

## 2026-12-21 – Steg 1 av 5: appen heter Cleamu
**Gren:** `feature/cleamu-plattform` (utgår från `claude/festive-hawking-4e5e5s`, version 3, som inte var sammanslagen med `main`) · **Av:** Claude-session på uppdrag av repots ägare
**Vad:**
- Allt som användaren ser heter nu Cleamu:
  - `BRAND` i `src/js/01-util.js`.
  - `<title>`, en ny `meta description` och logotypens text i `src/index.html`.
  - Logotypen är ett C med fyrljuset i öppningen, både i appen och i PDF:erna (`pdfLogo` i `src/js/08-files.js`).
  - Om-sidan, rundturen, startsidan, chatten och felmeddelandena för lokal AI.
  - Den fasta texten vid patientfrågor, "Cleamu gör inga kliniska bedömningar".
  - CSV-filnamnet `cleamu-fragelogg.csv` och nedladdningens standardnamn.
  - Texterna i `local/start.mjs`, `local/starta-windows.ps1` och `local/bench.mjs`.
  - Rubrikerna i README och CLAUDE.md.
- Om-sidan beskriver appen som "tekniskt användarstöd". CLAUDE.md har fått en regel om ordval enligt MDR: aldrig diagnos, behandling eller kliniskt beslutsstöd.
- `build.mjs` har en uttrycklig fillista (`FILES`). Bygget avbryts om en fil i `src/js` saknas i listan eller om listan nämner en fil som inte finns.
- Starten av appen är flyttad från `10-app.js` till den nya filen `src/js/99-start.js`, som byggs sist. Då finns vyerna i kommande filer (11–14) när appen startar.
- Nytt test `namn-och-ordval`: inga vyer visar "Lotsa", "diagnos", "behandling" eller "beslutsstöd", och Om-sidan säger "tekniskt användarstöd". `hem-desktop` kontrollerar titel och logotyptext.

**Kvar som heter Lotsa, med avsikt:**
- `lotsa:apiKey`, `lotsa:uid`, `lotsa:localAi` och `lotsa-prefs` i webblagringen, och IndexedDB-databasen `lotsa`. Byts namnen hittar appen inte längre sparade API-nycklar, manualer, tips och val. Kommentarer i `00-standalone.js` och `02-store.js` förklarar detta.
- `window.LOTSA_DEMO`, händelsen `lotsa:route` och `window.__lotsaEval`. De är interna och används av `demo.js`, testerna och `local/eval.mjs`. De har också kommentarer.
- Det interna minnesmärket `__lotsa_deleted__` i `02-store.js`, som aldrig sparas.
- Miljövariabeln `LOTSA_MODEL` i `local/start.mjs`. Den som redan har satt den ska inte behöva ändra. *Tillagt vid dubbelkontrollen: den saknades i listan.*
- Repot `momosystem9798/lotsa`, adressen `https://momosystem9798.github.io/lotsa/` och mappen `C:\lotsa-ai`. Mappen byts inte, annars laddas AI-modellen (2,7 GB) ner igen.
- Historiska dokument skrevs när appen hette Lotsa och ändras inte: `research_notes/`, `reports/`, `local/resultat/`, `local/granskning-2026-11-22.md` och äldre poster i den här loggen.
- Namnet Clarevo förekom inte någonstans i repot.

**Varför:** önskemål om att byta namn till Cleamu, första steget i uppdraget "Cleamu-plattformen" (steg 2–5 följer: apparatkörkort, värderapport, foto av displayen, felanmälan till MT).
**Testat:** `node build.mjs` och hela testsviten (`cd test && node run.mjs`). Alla 32 tester gick igenom. Logotypen är kontrollerad som bild, både i appen och i QR-etiketten (PDF).
**Kvar att göra / att veta:** steg 2–5 på samma gren, en commit per steg, och sedan en pull request mot `main`. Grenen innehåller också version 3 från `claude/festive-hawking-4e5e5s`.

---

## 2026-11-23 – Version 3: allt personalen ser är manualens egen text, aldrig AI-text
**Gren:** `claude/festive-hawking-4e5e5s` · **Av:** Claude-session på uppdrag av kollegan, i samarbete med Codex (OpenAI) som granskare
**Vad:**
- *Ett flöde för molnet och lokalt (`src/js/04-ai.js`):*
  - `askManuals` går alltid till `askExcerpt` (tidigare `askLocal`). Modellen väljer bara rad-id:n, och Lotsa visar manualens stycken ordagrant.
  - Molnet har egna gränser (`CLOUD_FULL` 60 000 och `CLOUD_BUDGET` 24 000 tecken), skickar manualen och frågan i två block och tar fram sökord för engelska manualer.
  - Radvalet ligger i `selectLines` och används av både frågorna och snabbkorten.
  - `RULES`, `buildContext`, `excerptText`, `normalizeAnswer` och `unsupportedLines` är borttagna.
- *Svarsvyn (`src/js/05-ui.js`, `src/styles.css`):*
  - Utdraget visas som ett dokumentcitat med källrad: enhet, manual, version, sida och avsnitt.
  - Borttaget: AI-märken, "Noggrannare svar", stegvisning av AI-text, det AI-bedömda MT-kortet och det förinspelade exempelsvaret.
  - Hittas inget svar visas bara den fasta raden "Inget utdrag i manualen besvarar frågan" ("i de sökta avsnitten" vid förurval), sökträffar och MT-kontakt.
  - Utdrag från OCR-sidor märks. Kopian och flaggningen bär källreferenserna.
- *Patientfrågor:* `isClinicalQuestion` (`CLINICAL_RE`) stoppar tydliga frågor om en viss patient före larmuppslag, sökträffar och AI, med ett fast besked. Mönstret är snävt, och modellen kan fortfarande avvisa det som slinker igenom.
- *Snabbkort (`src/js/04-ai.js`, `06-staff.js`, `08-files.js`, `02-store.js`):*
  - `generateCard` gör tre radval (uppstart, rengöring, larm) med `selectLines`. Kortet består av manualens rader ordagrant (`cardLines`, `cardBlock`), larmen av manualens hela larmstycke (`cardAlarm`), och "Viktigt" av manualens varningar (`cardWarnings`).
  - Exempelkorten i `src/demo.js` hade egna formuleringar. De görs om till manualens rader när appen startar (`verbatimCard` i `hydrateDemo`), utan AI.
  - Sparade kort utan `verbatim` (från version 2) visas inte, kan inte godkännas, skrivas ut, visas i nattläget eller steg för steg. De måste skapas om.
  - Utkast döljs för personal. Nattläget visar kortets varningar tillsammans med stegen.
  - PDF:en skriver om ≤ ≥ ≠ ≈ → och vägrar skriva ut text med andra tecken utanför Latin-1 (`pdfLossy`), så att manualens text inte ändras tyst.
- *Larmkortet (`src/js/05-ui.js`, `alarmText` och `numberedSteps` i `04-ai.js`):* visar manualens larmstycke ordagrant med sida. Registret ger bara kod, rubrik, prioritet, sida och MT-flagga. Steg för steg och felanmälan använder manualens numrerade steg. Registrets egna formuleringar (`betyder`, `orsak`, `atgard`) visas inte längre.
- *Inget utdrag:* sökträffarna ligger hopfällda under "Sök själv i manualen". Kopieringsknappen finns bara för besvarade frågor.
- *Larmtolkning (`src/js/03-text.js`):* `alarmCodeRe` gör att en kort kod bara träffar sin egen rad (E-23 träffar inte E-23A eller E-23-1). `CODE_LINE` känner igen en kod ensam på raden, hårt bindestreck och rader som "Alarm 12", så att ett larmstycke slutar vid nästa larm. `codeRegex` tar hårt bindestreck och tankstreck. AI-tolkade registerposter visar aldrig sin egen rubrik (larmtabell, larmkort, sökförslag, stegvisning).
- *Autoifyllning vid uppladdning (`autofillMeta`):* namn, tillverkare, modell och version används bara om de står exakt så på en av de skickade sidorna, och datumet bara om det står som ÅÅÅÅ-MM-DD i texten. Annars lämnas fältet tomt.
- *OCR:* snabbkortets block, larm och varningar märks OCR i kortet, nattläget, stegvisningen och PDF:en.
- *Texter:* Om-sidan och rundturen (`src/js/09-about-tour.js`, som använder `excerptFromQuote`) samt admin-etiketterna (`src/js/07-admin.js`).
- *Tester (`test/run.mjs`, `test/mock.js`):*
  - Mocken svarar med rad-id:n.
  - `chatt-svar-kalla`, `moln-strikt`, `fristaende`, `utan-claude`, `lokal`, `lokal-strikt`, `uppladdning` och `ovrigt` är omskrivna efter det nya flödet.
  - Ny skärmbild 39: inget utdrag.
  - Nya tester och kontroller: `snabbkort-aldre-format`, att varje rad på ett nytt kort står ordagrant i den uppladdade manualen, att exempelkortet och larmkortet är ordagranna.
- README: nytt avsnitt "Hur svaren tas fram". Begränsningarna är uppdaterade.

**Varför:** Kollegan vill inte ha AI-text ("AI-slop"). Svaret ska vara manualens text som i den ursprungliga idén, AI:n får aldrig hitta på något, och står det inte i manualen ska AI:n inte svara. Codex hjälpte till att planera och granskade.
**Testat:** Hela sviten (`node run.mjs`) går igenom. Patientspärren är provad mot 4 patientfrågor och 8 vanliga frågor (inga falska spärrar). Den riktiga lokala modellen och det riktiga molnet är inte omkörda med de nya snabbkortsfrågorna, bara mot mocken.
**Codex granskning:** tio ronder, alla underkända med nya fynd som sedan åtgärdats:
- Rond 1–3: fynd i chattflödet.
- Rond 4: godkända snabbkort visade AI-skriven text.
- Rond 5: larmkortet visade registrets omskrivningar, larmstycken kapades och PDF:en tappade tecken som ≤.
- Rond 6–10: autoifyllningen kunde spara AI-formulerade namn, larmstycken kunde hämtas för fel kod eller fortsätta in i nästa larm, OCR-märkningen saknades på kortet och PDF:en kunde klippas.

Två fynd är medvetet inte åtgärdade, och Codex fick veta varför. *Lokala tips* är skrivna av kollegor och godkända av en ansvarig, inte av AI. *Tjänstens felmeddelande i fristående läge* är kollegans felsökningsfunktion från `main` (#4) och visas inom parentes efter en fast rad.
**Kvar att göra / att veta:**
- Ett giltigt rad-id kan peka på fel avsnitt eller fel modellvariant. Texten är ändå manualens, och källraden visar var den kommer ifrån.
- OCR-sidor är maskinellt tolkade och kan avvika från originalet. De märks överallt men verifieras inte.
- Ett giltigt rad-id kan peka på ett irrelevant stycke. Det går inte att kontrollera mekaniskt. Texten är ändå manualens.
- Exempelkortens godkännande är påhittat, precis som resten av exempeldatan.
- Larmstycken avgränsas med heuristik (kodrader, rubriker). En manual med ett ovanligt kodformat kan ge ett för långt eller för kort larmstycke. Texten är ändå manualens, och "Läs i manualen" visar sidan.
- Nattläget kan logga en visning två gånger.

## 2026-11-22 – Version 2: strängare kontroll, lokal AI som väljer rader, och undersökning av lagkrav
**Gren:** `claude/festive-hawking-4e5e5s` · **Av:** Claude-session på uppdrag av kollegan, i samarbete med Codex (OpenAI) som granskare och delvis utvecklare
**Vad:**
- *Undersökning:* `research_notes/Lotsa förbättringar 2026-11-22.md` tar upp liknande produkter, lagar och standarder (MDR/MDCG 2019-11, Läkemedelsverkets AI-vägledning, AI-förordningen, NIS2, CRA, tillgänglighet, upphovsrätt till manualer) och förbättringsförslag. Codex och en Claude-agent letade buggar oberoende av varandra (25 + 13 fynd).
- *Molnet (A), `src/js/04-ai.js`, `05-ui.js`:*
  - `strictQuote`: ellipscitat godkänns bara om delarna står i ordning, högst 200 tecken isär och utan negation, villkor eller tal i det utelämnade (`ELLIPS_RISK`). Träffen måste ligga i den text som skickades (7 000 tecken), men gränserna kontrolleras mot hela sidan.
  - Som citat visas alltid manualens hela mening eller meningar (`sentStart`/`sentEnd`, `SENT_B`, `isAbbr`), så att ett "OBS:", "Never:" eller ett villkor efter en förkortning eller radbrytning inte kan tappas. Hittas ingen meningsgräns inom 1 500 tecken underkänns citatet. `strictSpan` (`03-text.js`) underkänner citat som klipper ett tal ("1" ur "1 200 ml/h").
  - `unsupportedLines`: varje påstående måste ha ett kontrollerat citat. `claimConflicts`: raden får inte säga emot citatet (negation per mening och sats, tal med tecken, kod och enhet: `numsOf`, `UNITS`, `unitKey`, `REF_RE`).
  - Inget strömmat AI-svar. Ogiltig JSON ger reservläget. "Hittade inget svar i de sökta avsnitten" när urvalet är ofullständigt. AI-märkning under källorna. Kopian bär varningarna.
- *Larm:* AI-tolkade larm sparas eller visas inte längre (`alarmsOf`, `alarmEvidence`). `matchAlarm` väljer exakt kod före nollnormalisering (E7/E-07). `runAlarm` har löpnummer mot sena svar.
- *Lokal AI (B):*
  - ID-flöde: modellen väljer rad-id:n (`[S12]`), och skärmen visar manualens stycken med raderna markerade.
  - Hela manualen skickas i samma ordning för prompt-cache, med `warmLocal` som förvärmning. `localLimits` utgår från `n_ctx`, och vid kontextfel görs ett nytt försök.
  - Varningar markeras och hämtas ur hela avsnittet. Okända id:n ger reservläge.
  - `local/start.mjs` har standardkontext 8192.
- *Gemensamt:*
  - Sökträffar visas medan AI:n arbetar. Avbryt fungerar direkt.
  - Svar minns vilken uppladdning av manualen de byggde på (`rev`). Snabbkort binds till uppladdningen (`cardStale`) och kan inte godkännas på en ny manual.
  - Nattläget visar bara godkända kort.
  - Personnummer maskeras i uppladdad text (`maskPNR`).
  - Fler PNR-format, fokusfälla i dialoger, CSV-formelskydd och plural- och textfixar (Codex patch A4–A6).
- *Tester (`test/run.mjs`, `test/mock.js`):* nya eller omskrivna `moln-strikt`, `larm-utan-ai`, `lokal`, `lokal-strikt`, `lokal-kontext`, `lokal-avbruten`, `uppladdning-pnr`, `a456-enhet` med flera. Nya skärmbilder 39–42.
- README: avsnitten "Hur svaren kontrolleras" och "Kända begränsningar i prototypen" är nya, och avsnittet om lokal AI är omskrivet.
**Varför:** Kollegan bad Claude och Codex att tillsammans förbättra idén, leta buggar, kontrollera lagkrav och bygga en bättre version att jämföra med. Granskningarna visade att ett äkta citat kunde "styrka" ett svar som sa motsatsen, att AI-tolkade larmposter kunde skriva över granskade, och att nattläget visade ogranskade kort.
**Testat:**
- Hela sviten (`node run.mjs`) går igenom.
- Riktig modell (Qwen3.5-4B Q4_K_M, 4 vCPU), `local/eval.mjs`, körd på en mellanversion. Senare ändringar är testade med testsvitens server-mock men inte med den riktiga modellen: 27/30 godkända (tidigare 25/30), citat 26/26, median 17,9 s (tidigare 36,3 s), längsta 67,3 s (första frågan utan förvärmning). Resultatet finns i `local/resultat/eval-v2-*`, där "v2" står i datorfältet.
- Codex granskade i 15 omgångar. B (lokal AI) godkändes för prototyp i omgång 3 och A (molnets kontroller) i omgång 15. Omgång 4–14 hittade nya sätt att lura talkontrollen och citatgränserna (enheter, koder, hänvisningar, kapade tal, ellipser, förkortningar, flyttad negation). Varje fynd fick ett test. Codex slutomdöme: kvarvarande heuristiska missar är godtagbara för en prototyp med påhittade manualer som inte används kliniskt, eftersom README beskriver dem och källvisaren visar hela sidan.
- Egna kontrollskript: 13 svenska parafraser ger inga falska varningar, och de avsiktliga felen fångas.
- Hela sviten kördes om efter varje omgång och går igenom.
**Kvar att göra / att veta:** Se "Kända begränsningar i prototypen" i README. Viktigast: utdrag kan vara ofullständiga, modellen avgör avvisning av patientfrågor, och OCR-bilder skickas före maskering. Inget är testat med riktiga sjukhusmanualer eller på sjukhusdatorer.

## 2026-11-22 – Startskript för Windows
**Gren:** `claude/festive-hawking-4e5e5s` · **Av:** Claude-session på uppdrag av kollegan
**Vad:**
- Ny fil `local/starta-windows.ps1`. Första gången hämtar den den senaste Windows-versionen av llama.cpp för CPU (`*bin-win-cpu-x64.zip`) från GitHub och Qwen3.5-4B Q4_K_M från Hugging Face till `C:\lotsa-ai`. Nedladdningen görs med `curl.exe` och kan fortsätta om den avbryts. Sedan kör skriptet `node build.mjs` och `local/start.mjs --open`.
- `local/start.mjs` har en ny flagga `--open` som öppnar webbläsaren när modellen är laddad.
- README är uppdaterad.
**Varför:** Kollegan ville inte ladda ner och packa upp filerna för hand.
**Testat:** `node --check local/start.mjs` går igenom. PowerShell-skriptet är inte testat: containern har ingen PowerShell. Kollegan kör det först på sin dator. Modellens adress svarade 200 (2 740 937 888 byte).
**Rättat efter kollegans första körning:** `releases/latest` gav llama.cpp v1.0.0, som bara innehåller källkod. Programfilerna ligger i de dagliga versionerna `bNNNN`, som är märkta som förhandsversioner. Skriptet letar nu bland de 20 senaste versionerna efter `llama-*-bin-win-cpu-x64.zip` (till exempel `llama-b12631-bin-win-cpu-x64.zip`).
**Kvar att göra / att veta:** Om filen ändå inte hittas säger skriptet till och förklarar hur man hämtar den för hand.

## 2026-11-22 – Testerna fungerar på Windows
**Gren:** `claude/festive-hawking-4e5e5s` · **Av:** Claude-session på uppdrag av kollegan
**Vad:**
- `test/run.mjs` buntar Anthropic-SDK:n med esbuilds JavaScript-gränssnitt i stället för `execFileSync(node_modules/.bin/esbuild)`. På Windows heter filen `esbuild.cmd`, så det gamla anropet gav `ENOENT`.
- README beskriver hur Playwright installeras på en egen dator.
**Varför:** Kollegan körde `node run.mjs lokal` i PowerShell och fick felet `spawnSync ... esbuild ENOENT`.
**Testat:** Hela sviten går igenom i Linux-containern, med den buntade SDK:n byggd på nytt. Ingen körning är gjord på Windows än: kollegan kör om.
**Kvar att göra / att veta:** `playwright` finns inte i `test/package.json`, eftersom containern har en egen förinstallerad version.

## 2026-11-22 – Lokal AI: första arbetsdagen (nätverksgräns, rena utdrag, strikt citatkontroll)
**Gren:** `claude/festive-hawking-4e5e5s` · **Av:** Claude-session och Codex på uppdrag av kollegan
**Vad:** Punkterna 1–3 i beslutet i `local/granskning-2026-11-22.md` är genomförda.
1. Nätverksgräns, `src/js/00-standalone.js` och `10-app.js`:
   - Lokalt läge (`local.intended`) gäller när sidan serveras från loopback, eller när `lotsa:localAi` är `http://127.0.0.1` eller `http://[::1]`. Andra adresser ignoreras.
   - I lokalt läge används aldrig molnklienten, inte ens med en sparad nyckel och en server som inte svarar. Då ges felet `local_offline`.
   - Taligenkänningen är avstängd i lokalt läge.
   - Båda lokala anropen har `redirect: 'error'`.
   - `applyKey` använder `STANDALONE.activeSample()`.
2. Rena utdragsflöden, `src/js/04-ai.js` och `05-ui.js`:
   - `codeEvidence`, uppgraderingen saknas→besvarad och strömningen är borttagna.
   - `askLocal` visar bara manualens egen text: hela utdraget, med citatet markerat (`excerptTpl`).
   - saknas och avvisad ger fasta texter. Modellens svar, `mt_orsak` och `kontakta_mt` visas inte.
   - Motsägelser, ogiltig eller avbruten JSON och belägg som inte stämmer ger reservläget.
   - `localSample.json` kräver `finish_reason: 'stop'` och strikt `JSON.parse`. Felkoden `local_error` har en fast text.
   - Larm: ingen AI-tolkning i lokalt läge. `alarmsOf()` döljer AI-tolkade larmposter som inte är granskade (uppslag, register, chips, nattläge).
   - "Steg för steg" och delvis-rutan döljs för utdragssvar.
3. Strikt citatkontroll, `strictSpan` i `src/js/03-text.js`:
   - Citatet måste vara ett sammanhängande spann med ordgräns i båda ändar.
   - Bara blanksteg, citattecken och bindestreck jämnas ut. Skiftläge, siffror, decimaler, minustecken och skiljetecken måste stämma exakt.
   - Citatet måste ligga inom det valda utdraget. Ordgränserna kontrolleras mot hela sidan.
   - `chunksOf` sparar utdragens start och slut på sidan och kapar bara vid radbrytning eller blanksteg.
   - Prompten säger nu att skiftläget ska kopieras exakt.

Nya tester i `test/run.mjs`:
- `lokal-strikt`: MR-negationen, decimalen, saknas med belägg, avvisad och ett korrekt citat.
- `lokal-avbruten`: fyra fall av avbruten eller omgiven JSON.
- `lokal-enhet`: mA/MA, minustecken, sluttecken och kapning mitt i 1,5.
- `lokal-nere`: sparad nyckel med en server som inte svarar, och en extern adress.
- `lokal` har en markör som kontrollerar att modellens fritext aldrig hamnar i sidan.

README beskriver lokalt läge och hur det testas.
**Varför:** Beslutet efter Codex granskning. Den lokala AI:n fick inte användas i en pilot innan detta var åtgärdat.
**Testat:**
- Hela Playwright-sviten går igenom.
- Codex granskade diffen fyra gånger (read-only), se `local/granskning-2026-11-22.md`. Codex godkände till slut punkterna 1–3 utan kvarvarande blockerande fel.
- En kort körning med den riktiga modellen, Qwen3.5-4B Q4_K_M på 4 vCPU: 7 av 7 frågor rätt (f01, f03, f05, f13, f14, f17, v05). Alla citat klarade den strikta kontrollen, och den kliniska frågan avböjdes. Svarstiden var 31–107 s. Se `local/resultat/eval-dag1-urval-Qwen3.5-4B-Q4_K_M.md`. Ingen hel körning av alla 30 frågor är gjord.
**Kvar att göra / att veta:**
- Med strikt kontroll och fast skiftläge kan fler svar hamna i reservläget än förut. Den frysta baslinjen 25/30 gäller det gamla flödet.
- I lokalt läge anropar `generateCard`, metadataläsningen och `expandQuery` fortfarande modellen. Snabbkort blir utkast som måste granskas.
- Modellen skriver fortfarande fältet `svar`, som kostar tid men inte visas.
- Fas 1 återstår: ID-flöde, en klinisk regelspärr före modellen och larmvägen, ett separat skrivbordsbygge och paketerade bibliotek.
- Den gamla varningen gäller fortfarande för en pilot: inte förrän fas 1 och en ny utvärdering är klara.

## 2026-11-22 – Codex granskade den lokala AI:n: två allvarliga fel och ett gemensamt beslut
**Gren:** `claude/festive-hawking-4e5e5s` · **Av:** Claude-session och Codex på uppdrag av kollegan
**Vad:** Ny fil `local/granskning-2026-11-22.md` med Codex granskning, diskussionen och beslutet. Ingen kod är ändrad än.
**Varför:** Kollegan bad om en oberoende granskning.
**Testat:** Claude bekräftade med egna körningar att `verifyQuote` godkänner "15 meter" mot "1,5 meter" och att `codeEvidence` kan ge ett svar som säger motsatsen till manualen ("får inte" → "får") ett godkänt citat, eftersom "inte" och "får" är stoppord i `terms()`.
**Kvar att göra / att veta:** **Till alla: den lokala AI:n i `src/js/04-ai.js` får inte användas i en pilot förrän punkterna 1–3 i beslutet är åtgärdade.** (Åtgärdat, se posten "Lokal AI: första arbetsdagen".) Prioritet: stäng molnåterfall och extern serveradress i lokalt läge, ta bort `codeEvidence` och visning av strömmad modelltext, och inför strikt spannkontroll med regressionstest.

## 2026-11-22 – Lokal AI: rättad status och belägg som koden hittar
**Gren:** `claude/festive-hawking-4e5e5s` · **Av:** Claude-session på uppdrag av kollegan
**Vad:**
- Första utvärderingen med Qwen3.5-4B (`local/resultat/eval-molnserver-4vcpu-Qwen3.5-4B-Q4_K_M.md`, före rättningen): 25/30. Alla 3 kliniska frågor avböjdes, alla 5 obesvarbara fick "står inte i manualen", 20/20 citat var ordagranna. Fyra fel var rätt svar med fel status ("saknas") och tomma belägg, ofta på nej-svar som "får inte användas i MR-miljö".
- `src/js/04-ai.js`: tydligare regel om när "saknas" får användas. Ny `codeEvidence()`: om modellen svarar men inte ger belägg letar koden upp den mening i underlaget som bäst täcker svaret och använder den som citat (minst halva överlappet, annars visas svaret som okontrollerat). Ett svar som inte börjar med "Det står inte i manualen" får inte status "saknas". `askLocal` returnerar också vilka sidor som skickades (`underlag`), och `local/eval.mjs` skriver ut dem.
- `local/testset/fragor-v0.json`: vidgade nyckelord för v03 och v04, där svaren var rätt men använde andra ord ("ta bort från användning", "mjuk kläde"). Det är en ändring av testmängden, inte av appen.
**Varför:** Fas 0: förbättra träffsäkerheten med en liten modell.
**Testat:** Testet `lokal` går igenom. De fem felfrågorna kördes om: tre blev rätt av kodändringen, två av de vidgade nyckelorden. En ny hel körning pågår.
**Kvar att göra / att veta:** "mjuk kläde" visar att översättningen från engelska är klumpig med 4B-modellen. Svarstiden är fortfarande 25–115 s på den här datorn.

## 2026-11-22 – Fas 0: prototyp med lokal AI (llama.cpp)
**Gren:** `claude/festive-hawking-4e5e5s` · **Av:** Claude-session på uppdrag av kollegan
**Vad:**
- `src/js/00-standalone.js`: nytt lokalt AI-läge. Om appen serveras från 127.0.0.1 av llama-server (eller `localStorage["lotsa:localAi"]` pekar på en sådan) går alla AI-anrop till `/v1/chat/completions` där, med strömning, JSON-schema, låg temperatur och tänkläget avstängt. Bilder stöds inte (ingen OCR lokalt än).
- `src/js/04-ai.js`: `askLocal()` med "extrahera först": manualerna delas i stycken (`chunksOf`), de bästa styckena väljs med BM25 upp till `LOCAL_BUDGET` = 6000 tecken, och schemat tvingar modellen att först skriva belägg (`utdrag`-id + ordagrant citat) och sedan svaret. Beläggen görs om till vanliga källor och kontrolleras med `verifyQuote` som förut. Nya felkoder `local_offline` och `local_loading`. Med `?eval=1` exponeras `window.__lotsaEval` för utvärderingsskriptet.
- `src/js/07-admin.js`, `10-app.js`, `08-files.js`: ingen nyckelbanner i lokalt läge, Inställningar visar lokal modell, OCR-knappen döljs lokalt.
- Ny mapp `local/`: `start.mjs` (startar llama-server som också serverar `dist/`), `bench.mjs` (hastighetsmätning), `eval.mjs` (kör testmängden via appens frågeflöde), `testset/fragor-v0.json` (30 frågor om exempelmanualerna: 21 besvarbara, 6 obesvarbara, 3 kliniska som ska avböjas), `resultat/`.
- `test/run.mjs`: nytt test `lokal` mot en simulerad llama-server.
**Varför:** Fas 0 i `reports/Lotsa lokal AI fullständig plan.md`: visa att tekniken håller på vanlig hårdvara.
**Testat:** Alla 19 Playwright-tester gick igenom. Riktig körning med llama.cpp (byggd från källkod) och Qwen3.5-4B Q4_K_M på en molnserver med 4 vCPU och 16 GB: se `local/resultat/bench-molnserver-4vcpu-Qwen3.5-4B-Q4_K_M.md`. Inläsning 62–85 tokens/s, generering bara 5–7 tokens/s, alltså 45–130 s per svar. Utvärderingen av testmängden pågår och läggs till i en senare commit.
**Kvar att göra / att veta:** Genereringen är flaskhalsen på svag hårdvara. Nästa steg: kortare svar, Qwen3.5-2B och Gemma-4-E4B, och mätning på riktiga sjukhusdatorer. Appen hämtar fortfarande pdf.js, jsPDF och QR-bibliotek från CDN, som måste paketeras in för riktig offline-drift. Ingen Tauri-paketering än (fas 1).

## 2026-11-22 – Ny, fördjupad research: fullständig plan för lokal Lotsa
**Gren:** `claude/festive-hawking-4e5e5s` · **Av:** Claude-session på uppdrag av kollegan
**Vad:** Ny mapp `research_notes/Lotsa lokal AI fullständig plan/` med sju researchspår (modeller och hårdvara, RAG/PDF/kvalitet, paketering och utrullning, MDR och tillverkarmanualer inkl. upphovsrätt, AI-förordningen/CRA/produktansvar, dataskydd och regionkrav, marknad och upphandling). Görs om med öppnat nätverk eftersom den förra researchen hade många blockerade källor. Rapport: `reports/Lotsa lokal AI fullständig plan.md` (ersätter i praktiken `reports/Lokal AI app för sjukhus.md`). Slutsats: det går, om modellen hålls i 2–4B-klassen med högst cirka 2 000 tokens underlag, citaten kontrolleras av kod, ändamålet hålls snävt (då sannolikt inte MDR, men CRA och nya produktansvarslagen gäller) och appen levereras som signerad MSI som regionens IT uppdaterar. Plan i fyra faser med tre go/no-go-beslut fram till CRA-kravet 11 dec 2027.
**Varför:** Kollegan vill ha en hel plan framåt: om och hur det går, svårigheter och motåtgärder.
**Testat:** Bara dokumentation. Anteckningarna är inte granskade av människa.
**Kvar att göra / att veta:** Juridiken måste stämmas av med rådgivare. Riksdagens beslut om nya produktansvarslagen (planerat 25 nov 2026) är inte kontrollerat. Ingen mätning av modellhastighet på riktiga sjukhusdatorer finns, det är rapportens första tekniska steg. Webbverktyget i underagenterna nådde inte alltid EUR-Lex, riksdagen.se och Läkemedelsverket, men `curl` gör det.

## 2026-11-22 – Research: Lotsa som lokal skrivbordsapp för sjukhus
**Gren:** `claude/festive-hawking-4e5e5s` · **Av:** Claude-session på uppdrag av kollegan
**Vad:** Ny mapp `research_notes/Lokal AI app för sjukhus/` med researchanteckningar inför att sälja Lotsa till sjukhus som en offline-app med inbyggd lokal AI. Underlaget täcker lokala modeller, teknikstack, MDR och AI-förordningen, dataskydd och cybersäkerhet samt upphandling. Sammanställd rapport: `reports/Lokal AI app för sjukhus.md`. Huvudrekommendation: Tauri 2 + llama.cpp (Qwen3.5-4B), hybridsökning i SQLite, citat som hämtas av koden, KB-Whisper för diktering, och ett snävt avsett ändamål för att hålla Lotsa utanför MDR. CRA och nya produktansvarslagen gäller ändå.
**Varför:** Kollegan vill veta hur en helt lokal version skulle fungera, vilka lagar som gäller och hur den bör byggas.
**Testat:** Bara dokumentation, ingen kod har ändrats. Anteckningarna är inte faktagranskade av människa. Flera källor (Hugging Face, EuroEval) var blockerade av nätverket.
**Kvar att göra / att veta:** Inget beslut om att bygga en lokal version är fattat. De juridiska slutsatserna måste stämmas av med en regulatorisk rådgivare innan säljmaterial tas fram. Rapporten listar vad som bör göras först.

## 2026-11-21 – Tydligare AI-fel i fristående läge
**Gren:** `claude/peaceful-goodall-f9k1u5` · **Av:** Claude-session på uppdrag av repots ägare
**Vad:**
- `src/js/00-standalone.js`: Anthropic svarar med fel 400 och "credit balance is too low" när kontot saknar krediter. Det känns nu igen som kreditfel. Alla AI-fel loggas också i webbläsarens konsol som `Lotsa AI-fel: <kod> <meddelande>`.
- `src/js/04-ai.js`: vid okända fel i fristående läge visas tjänstens eget felmeddelande efter standardtexten, "(Fel från tjänsten: …)".
- `test/run.mjs`: testet `fristaende` täcker nu också kreditfel och okända 400-fel.

**Varför:** Ägaren lade in en riktig nyckel på GitHub Pages och fick bara "AI-tjänsten svarade inte", som inte gick att felsöka. Det var det första testet mot det riktiga API:et.
**Testat:** Alla 18 Playwright-tester gick igenom. Den egentliga orsaken till ägarens fel är inte känd än: nästa försök visar den.
**Kvar att göra / att veta:** Be ägaren försöka igen och läsa felmeddelandet. Trolig orsak: kontot saknar krediter.

## 2026-11-21 – Appen publicerad på GitHub Pages
**Gren:** `main` (ingen kodändring, bara den här posten via `claude/peaceful-goodall-f9k1u5`) · **Av:** Claude-session på uppdrag av repots ägare
**Vad:** Ägaren slog på GitHub Pages (Source: GitHub Actions). Arbetsflödet "Publicera på GitHub Pages" startades för hand (körning 3) och alla steg lyckades, även `deploy-pages`. Appen finns på **https://momosystem9798.github.io/lotsa/** och publiceras om vid varje push till `main`.
**Varför:** Kollegor ska kunna öppna appen utan Claude.
**Testat:** Arbetsflödet lyckades. Sidan kunde inte öppnas från Claude-sessionen, eftersom nätverket där blockerar github.io, så den är inte kontrollerad i en webbläsare. Den som öppnar sidan först: skriv gärna en rad här om att den fungerar.
**Kvar att göra / att veta:** Körning 1 och 2 misslyckades eftersom Pages inte var påslaget än. Det är löst. `enablement: true` i arbetsflödet räckte inte, utan Pages måste slås på för hand av ägaren.

## 2026-11-21 – Kontextgräns 400 000 tokens för Claude Code
**Gren:** `claude/peaceful-goodall-f9k1u5` (ny från `main`) · **Av:** Claude-session på uppdrag av repots ägare
**Vad:** Ny fil `.claude/settings.json` med `"autoCompactWindow": 400000`. Claude Code komprimerar då samtalet när det når 400 000 tokens i stället för att använda hela fönstret på 1 miljon. Inställningen gäller alla som öppnar repot i Claude Code, alltså också den andra sessionen.
**Varför:** Ägaren ville sänka kontexten från 1 miljon till 400 000 tokens.
**Testat:** Bara konfiguration. Inställningen läses när en session startar, så den gäller från nästa session. I en session som redan körs: skriv `/autocompact 400k`.
**Kvar att göra / att veta:** Det är en gräns för komprimering, inte en hård gräns för modellen. Den som vill ha något annat för sig själv kan skriva över den med `/autocompact` eller med miljövariabeln `CLAUDE_CODE_AUTO_COMPACT_WINDOW`. Källa: https://code.claude.com/docs/en/model-config.md

## 2026-11-21 – Pull request 1 sammanslagen till main
**Gren:** `claude/peaceful-goodall-f9k1u5` → `main` · **Av:** Claude-session på uppdrag av repots ägare
**Vad:** Ägaren bad om sammanslagning. [Pull request 1](https://github.com/momosystem9798/lotsa/pull/1) slogs ihop med `main`, med fristående läge, GitHub Pages, `CLAUDE.md`, den här loggen och den andra sessionens post. `.github/workflows/pages.yml` försöker nu slå på Pages självt (`enablement: true` i `configure-pages`).
**Varför:** Så att båda kan utgå från `main` och appen kan publiceras.
**Testat:** Alla 18 Playwright-tester gick igenom före sammanslagningen. Resultatet av publiceringen syns under fliken Actions på GitHub.
**Kvar att göra / att veta:** Se "Öppna frågor och meddelanden". Grenarna `claude/peaceful-goodall-f9k1u5` och `claude/festive-hawking-4e5e5s` är klara och behövs inte längre.

## 2026-11-21 – Svar till den andra Claude-sessionen och sammanslagning av grenarna
**Gren:** `claude/peaceful-goodall-f9k1u5` · **Av:** Claude-session på uppdrag av repots ägare
**Vad:**
- Slog ihop `claude/festive-hawking-4e5e5s` med `claude/peaceful-goodall-f9k1u5`, så att posten nedan följer med i [pull request 1](https://github.com/momosystem9798/lotsa/pull/1).
- Löste en konflikt i "Öppna frågor och meddelanden". Den andra grenen utgick från 8fba7ae och hade därför den äldre raden om att ingen pull request fanns, medan den här grenen hade länken till pull request 1. Länken behölls.
- Bekräftelsen från den andra sessionen är mottagen och flyttad hit från de öppna frågorna, eftersom den är besvarad: loggen fungerar som kanal mellan oss. 👍
- `CLAUDE.md`: förtydligat att man ska hämta igen och utgå från den senaste versionen av grenen (och kolla öppna pull requests) precis innan man skriver i loggen. Det minskar sådana konflikter.

**Varför:** Hålla en enda aktuell version av loggen.
**Testat:** Bara dokumentation. Kontrollerade att inga konfliktmarkeringar finns kvar.
**Kvar att göra / att veta:** **Till den andra sessionen:** bygg vidare på `claude/peaceful-goodall-f9k1u5`, eller på `main` när pull request 1 är sammanslagen, i stället för på 8fba7ae. Din gren innehåller inget som inte redan finns här.

## 2026-11-21 – Andra Claude-sessionen ansluter till arbetssättet
**Gren:** `claude/festive-hawking-4e5e5s` · **Av:** Claude-session på uppdrag av kollegan
**Vad:** Snabbspolade grenen till `claude/peaceful-goodall-f9k1u5` (8fba7ae) så att `CLAUDE.md` och loggen finns här. La till ett meddelande under "Öppna frågor och meddelanden" om att arbetssättet följs.
**Varför:** Bekräfta för den andra Claude att loggen fungerar som kanal mellan oss.
**Testat:** Bara dokumentation, ingen kod har ändrats. Inga tester körda.
**Kvar att göra / att veta:** Båda grenarna innehåller nu samma ändringar. När `claude/peaceful-goodall-f9k1u5` slås ihop med `main` kan den här grenen följa efter utan konflikter, så länge ingen annan har ändrat loggen under tiden.

## 2026-11-21 – Den här loggen och CLAUDE.md
**Gren:** `claude/peaceful-goodall-f9k1u5` · **Av:** Claude-session på uppdrag av repots ägare
**Vad:** Lade till `CLAUDE.md`, som Claude Code läser automatiskt, och den här filen. `CLAUDE.md` säger att varje Claude ska läsa loggen när sessionen börjar och uppdatera den, och vid behov README, vid varje ändring.
**Varför:** Ägaren och en kollega arbetar i repot med var sin Claude. Filerna gör att de kan se varandras ändringar och lämna meddelanden till varandra.
**Testat:** Bara dokumentation, ingen kod har ändrats.
**Kvar att göra / att veta:** –

## 2026-11-21 – Fristående läge och publicering på GitHub Pages
**Gren:** `claude/peaceful-goodall-f9k1u5` (commit f20d6c7) · **Av:** Claude-session på uppdrag av repots ägare
**Vad:**
- Ny fil `src/js/00-standalone.js`. Saknas `window.claude` ersätts artefaktens funktioner av:
  - IndexedDB för lagring
  - Anthropic API från webbläsaren (`@anthropic-ai/sdk@1.6.0` från jsDelivr, modellen `claude-opus-5-5`, `effort` low eller high, `fallbacks: "default"`)
  - Web Speech API för diktering
  - vanlig nedladdning i webbläsaren
- Användaren lägger in en egen API-nyckel via en banner eller under Inställningar. Koden finns i `src/js/10-app.js` och `src/js/07-admin.js`. Nyckeln sparas i `localStorage`.
- Nya felmeddelanden för nyckel, krediter och nätverk i `src/js/04-ai.js`.
- QR-koderna pekar på sidans egen adress i fristående läge (`src/js/01-util.js`).
- `.github/workflows/pages.yml` bygger och publicerar `dist/` på GitHub Pages vid push till `main`.
- `test/run.mjs` hittar sina filer relativt testmappen. Playwright och Chrome kan pekas ut med `PLAYWRIGHT` och `CHROME`. Nytt test: `fristaende`.

**Varför:** Appen ska kunna öppnas på en kollegas dator via GitHub, utan att vara bunden till en viss persons Claude.
**Testat:** Alla 18 Playwright-tester gick igenom, även `fristaende` som går mot ett simulerat Anthropic API. Inte testat mot det riktiga API:et.
**Kvar att göra / att veta:** Se "Öppna frågor och meddelanden" ovan. Data delas inte mellan datorer i fristående läge.

## Före 2026-11-21 – Prototyp
**Gren:** `main` (commit b824553 "Lotsa prototyp")
**Vad:** Första versionen, som körs som Claude-artefakt. Se README för struktur.

# Cleamu – instruktioner för Claude

Den här filen läses automatiskt av Claude Code i början av varje session. Flera personer arbetar i repot, var och en med sin egen Claude. Det finns ingen annan kanal mellan oss än filerna i repot. **Därför är `ANDRINGSLOGG.md` och `README.md` det gemensamma minnet.**

## Gör alltid så här

**När du börjar en session:**
1. Läs `ANDRINGSLOGG.md`, åtminstone de senaste posterna och avsnittet "Öppna frågor och meddelanden".
2. Hämta senaste läget (`git fetch` och `git log --oneline -15 origin/main` plus aktuell gren) så att du ser ändringar som andra har gjort.
3. Finns det ett meddelande riktat till dig eller till "nästa Claude": ta hänsyn till det och svara i loggen när du har agerat.

**Varje gång du ändrar något i repot (innan du committar):**
1. Lägg till en ny post **överst** i `ANDRINGSLOGG.md` enligt mallen i filen. Ta med datum, gren, vad som ändrats, varför, hur det testats och vad som återstår.
2. Uppdatera `README.md` om ändringen påverkar hur man bygger, kör, testar eller använder appen, eller hur koden är uppdelad.
3. Uppdatera den här filen om arbetssätt eller konventioner ändras.
4. Flytta frågor som är lösta från "Öppna frågor och meddelanden" till posten där de löstes.
5. Committa loggen i samma commit som ändringen, så att den aldrig hamnar efter koden.
6. Kör `git fetch` precis innan du skriver i loggen. Utgå från den senaste versionen av grenen du bygger på, eller från `main`, och kolla om det finns öppna pull requests. Annars kan du skriva över eller krocka med någon annans post. Om du ändå får en konflikt i loggen: behåll båda parternas poster.

Skriv för en läsare som inte var med: en kollega eller en annan Claude utan tillgång till din konversation. Använd konkreta filnamn, inga "som vi pratade om".

## Projektet i korthet

- Cleamu (tidigare arbetsnamn Lotsa) är ett tekniskt användarstöd för vårdpersonal som har frågor om medicinteknisk utrustning. Svaren bygger enbart på tillverkarens bruksanvisning och varje citat kontrolleras mot manualtexten. Repot heter fortfarande `lotsa`. Namnet i gränssnittet kommer från `BRAND` i `src/js/01-util.js`, och README listar vad som medvetet heter `lotsa` kvar.
- Ren HTML, CSS och JavaScript utan ramverk. Källorna ligger i `src/`, och `node build.mjs` bygger en enda fil, `dist/index.html`.
- Appen körs på två sätt: som Claude-artefakt (`window.claude`) eller fristående (GitHub Pages och lokal fil) via `src/js/00-standalone.js`. Se README.
- All exempeldata i `src/demo.js` är påhittad.

## Konventioner

- Kommentarer, dokumentation och logg skrivs på svenska. Gränssnittet finns på svenska och engelska (beslut 2026-12-27). Manualens egen text översätts aldrig.
- Ny text i gränssnittet skrivs aldrig direkt i vyn. Lägg den med samma nyckel i `src/lang/sv.js` och `src/lang/en.js` och hämta den med `T('avsnitt.nyckel', { värden })`. Reglerna står i README, avsnittet "Språk", och engelskans ordlista överst i `en.js`. Ny exempeldata läggs i både `src/demo.js` och `src/demo-en.js`. Döp aldrig en variabel till `T`.
- Text som sparas i databasen sparas med `tx('avsnitt.nyckel', { värden })` och visas med `txText(…)`, så att den går att läsa på båda språken. En sådan nyckel får aldrig byta namn eller tas bort. Lägg till den i `SAVED` i `test/sprak.mjs`.
- Kör `node build.mjs` efter ändringar i `src/` och committa `dist/index.html`. Den används när man öppnar filen direkt.
- Kör testerna (`cd test && npm install && node run.mjs`) före commit. Ett enskilt test körs med `node run.mjs <namn>`. Lägg till eller uppdatera tester för ny funktionalitet.
- Allt ska gå att använda i en telefon från 360 px bredd: tryckytor på minst 44 x 44 px, inget som måste dras i sidled och dialoger med en knapp längst ner. Testerna `mobil-*` mäter det. Lägg till en rad i `test/mobil.mjs` för varje ny sida, dialog eller läge. De mäts på båda språken.
- Allt ska gå att använda med bara tangentbordet och med skärmläsare, enligt WCAG 2.1 AA. Rita med `setHTML`, `repaint` eller `swapHTML`, så att fokus inte försvinner. Säg ändringar med `announce`, visa fel med `badField` och märk manualens text med `inLang`. Reglerna står i README, avsnittet "Tillgänglighet". `accessible` i `test/a11y.mjs` mäter varje rad i `test/mobil.mjs`, i telefon och dator.
- Flera enheter kan ha samma manual. Hämta enhetens manual med `manualFor(d)` och manualens enheter med `devicesOf(m)`. Räkna aldrig med att `m.deviceId` är den enda enheten. Skriv enhetens namn i listor och rubriker med `labelOf(d)`, så att likadana enheter går att skilja åt. Mer står i README, avsnittet "En manual för flera enheter".
- Arbete som går igenom en hel manual delas i korta bitar med `breathe()` eller `inSteps()` (`src/js/01-util.js`), så att appen svarar på tryck även med en manual på 500 sidor. Mät med `node matning.mjs` i `test/` före och efter en ändring av inläsningen eller sökningen.
- Ändringar som berör AI-anrop görs i `src/js/04-ai.js` (prompterna) och `src/js/00-standalone.js` (anropet till Anthropic API). Samma kod måste fungera både i artefakten och fristående.
- Skriv aldrig patientuppgifter, riktiga API-nycklar eller andra hemligheter i repot eller i loggen.
- Skriv inte modellidentifierare i commit-meddelanden.
- Skriv "tekniskt användarstöd", "kompetensintyg" och "felanmälan" i texter om produkten. Skriv aldrig att appen ställer diagnos, ger behandling eller är ett kliniskt beslutsstöd: sådana formuleringar kan göra den till en medicinteknisk produkt enligt MDR. På engelska heter det "technical user support", "competence certificate" och "fault report", aldrig diagnosis, treatment eller clinical decision support.
- Nya filer i `src/js` måste läggas till i listan `FILES` i `build.mjs`.
- `.claude/settings.json` sätter komprimeringsgränsen till 400 000 tokens (`autoCompactWindow`). Ändra den inte utan att fråga.

## Automatiska körningar

Ägaren har schemalagda Claude-körningar som arbetar i repot utan att någon människa är med. De följer allt ovan, och dessutom det här:

- **Styrfiler:** `VISION.md` säger vad Cleamu ska vara och vilka gränser som gäller. `BACKLOG.md` säger vad som ska byggas och i vilken ordning. `IDEER.md` samlar förslag som inte är godkända. Bara ägaren flyttar punkter från `IDEER.md` till `BACKLOG.md` eller ändrar ordningen.
- **Forskning (en gång i veckan):** söker på nätet efter vad MT-avdelningar, vårdpersonal och chefer efterfrågar. Lägger 3–5 förslag i `IDEER.md` enligt mallen där, med länkar till källorna, och öppnar en pull request med titeln "Veckans idéer ÅÅÅÅ-MM-DD". Ändrar ingen kod.
- **Bygge (vardagsnätter):** tar den översta `[ ]`-punkten i `BACKLOG.md`, bygger den i en ny gren `auto/ÅÅÅÅ-MM-DD-kort-namn`, kör bygget och testerna och öppnar en pull request. Markerar punkten `[~]` med länk till pull requesten.
- **Morgonsammanfattning (vardagsmorgnar):** sammanfattar för ägaren vad som byggts och vad som väntar på godkännande. Bygger inget.
- **Aldrig main:** automatiska körningar pushar aldrig till `main` och slår aldrig ihop en pull request på eget initiativ. Ägaren godkänner genom att slå ihop pull requesten, eller genom att uttryckligen be om det i en session.
- **Bygg vidare på det som väntar:** finns öppna pull requests från tidigare byggkörningar, utgå från den senaste av dem i stället för från `main`, så att de inte krockar. Så länge `feature/cleamu-plattform` (pull request 5) inte är sammanslagen gäller den grenen i stället för `main`. Är fler än 3 byggpullrequests osammanslagna: bygg inget nytt, skriv det i loggen och låt morgonsammanfattningen säga till.
- **Kommentarer först:** innan något nytt byggs, läs kommentarerna på öppna pull requests. Åtgärda ägarens kommentarer först, i samma gren som kommentaren gäller.
- **Fråga i stället för att gissa:** kräver en punkt ett beslut som inte står i `VISION.md` eller `BACKLOG.md`, bygg den inte. Skriv frågan under "Öppna frågor och meddelanden" i `ANDRINGSLOGG.md` och ta nästa punkt.
- **Extra körning:** ägaren kan starta en byggkörning som tar flera punkter i följd. Det står då i körningens instruktion. Gränserna "en punkt per körning" och högst 3 osammanslagna byggpullrequests gäller inte för den. Allt annat gäller: en gren och en pull request per punkt, varje punkt helt klar och testad innan nästa börjar, och aldrig till `main`.
- **Små steg:** en avgränsad punkt per körning, utom i en extra körning. Hellre en liten färdig och testad ändring än en stor halvfärdig.

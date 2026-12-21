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

- All text i gränssnittet, kommentarer och dokumentation skrivs på svenska.
- Kör `node build.mjs` efter ändringar i `src/` och committa `dist/index.html`. Den används när man öppnar filen direkt.
- Kör testerna (`cd test && npm install && node run.mjs`) före commit. Ett enskilt test körs med `node run.mjs <namn>`. Lägg till eller uppdatera tester för ny funktionalitet.
- Ändringar som berör AI-anrop görs i `src/js/04-ai.js` (prompterna) och `src/js/00-standalone.js` (anropet till Anthropic API). Samma kod måste fungera både i artefakten och fristående.
- Skriv aldrig patientuppgifter, riktiga API-nycklar eller andra hemligheter i repot eller i loggen.
- Skriv inte modellidentifierare i commit-meddelanden.
- Skriv "tekniskt användarstöd", "kompetensintyg" och "felanmälan" i texter om produkten. Skriv aldrig att appen ställer diagnos, ger behandling eller är ett kliniskt beslutsstöd: sådana formuleringar kan göra den till en medicinteknisk produkt enligt MDR.
- Nya filer i `src/js` måste läggas till i listan `FILES` i `build.mjs`.
- `.claude/settings.json` sätter komprimeringsgränsen till 400 000 tokens (`autoCompactWindow`). Ändra den inte utan att fråga.

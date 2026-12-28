# Cleamu

Tekniskt användarstöd som hjälper vårdpersonal att använda och felsöka medicinteknisk utrustning, med tillverkarens bruksanvisning som enda källa.

Appen hette tidigare Lotsa (arbetsnamn). Repot, adressen på GitHub Pages och vissa interna nycklar heter fortfarande `lotsa`, se "Namnet" nedan.

Det här är prototypen (MVP-skissen). Allt är vanlig HTML, CSS och JavaScript utan ramverk. Samma fil går att köra på två sätt:

- **Som Claude-artefakt.** Lagring, AI och nedladdning kommer från artefakten.
- **Fristående**, till exempel på GitHub Pages eller som en lokal fil. Då sköter appen allt själv, se nedan.

Skriv aldrig patientuppgifter i Cleamu. Text som ser ut att innehålla ett personnummer spärras innan den sparas eller skickas till AI. Du kan söka efter en larmkod med eller utan inledande nollor i kodens taldel, till exempel `E7` för `E-07`, när koden finns i larmregistret eller manualen.

## Riktning och arbetssätt

- `VISION.md`: vad Cleamu ska vara, för vem, och gränser som aldrig får passeras.
- `BACKLOG.md`: vad som ska byggas härnäst, i prioritetsordning. Ägaren bestämmer.
- `IDEER.md`: förslag på nya funktioner som inte är godkända än.
- `ANDRINGSLOGG.md`: vad som har ändrats, och frågor mellan oss.

Schemalagda Claude-körningar forskar fram förslag en gång i veckan, bygger punkter ur backloggen på vardagsnätter och sammanfattar varje vardagsmorgon. De arbetar bara i egna grenar och pull requests och slår aldrig ihop något till `main` själva. Reglerna står i `CLAUDE.md` under "Automatiska körningar".

## Öppna appen på GitHub Pages

En arbetsflödesfil (`.github/workflows/pages.yml`) bygger och publicerar appen vid varje push till `main`. Gör så här första gången:

1. Slå ihop ändringarna till `main`.
2. Gå till repots **Settings → Pages** och välj **Source: GitHub Actions**.
3. När arbetsflödet har körts (fliken **Actions**) finns appen på `https://<användare>.github.io/lotsa/`.

GitHub Pages är gratis för publika repon. För ett privat repo krävs ett betalt GitHub-konto, och sidan blir ändå publik på webben. Det går också bra att ladda ner `dist/index.html` och öppna filen direkt i webbläsaren.

## Fristående läge

Om `window.claude` saknas startar `src/js/00-standalone.js` och ersätter artefaktens funktioner:

| Funktion | I artefakten | Fristående |
| --- | --- | --- |
| Lagring | Artefaktens delade databas | IndexedDB i den egna webbläsaren. **Varje dator har sin egen data**, och manualer, tips och loggar delas inte mellan kollegor. |
| AI-svar | Claude via artefakten | Anthropic API direkt från webbläsaren (`@anthropic-ai/sdk` från jsDelivr), modellen `claude-opus-5-5`. Varje användare lägger in en egen API-nyckel i appen. Nyckeln sparas i webbläsarens `localStorage`. |
| Röstinmatning | Artefaktens diktering | Webbläsarens taligenkänning där den finns (Chrome, Edge, Safari) |
| Nedladdning | Artefaktens nedladdning | Vanlig nedladdning i webbläsaren |

Utan nyckel fungerar demon, bibliotek, larmkoder, färdiga snabbkort och kurser, källvisare, sökning i manualerna, kompetensintyg, felanmälan och Värderapport. Det som kräver AI är svaren i chatten, avläsning av egna foton, OCR och att skapa snabbkort och kurser. På de ställena står det varför det inte går, med en länk för att lägga in nyckeln (`aiWhy` och `aiWhyBtn` i `src/js/04-ai.js`).

Om API-nyckeln:

- Skapa nyckeln i [Claude Console](https://console.anthropic.com/). Sätt gärna en låg kostnadsgräns på den.
- Nyckeln skickas bara till `api.anthropic.com`. Den finns ändå i klartext i webbläsaren, så lägg inte in den på delade datorer.
- Snabba svar körs med `effort: low` och noggranna svar och snabbkort med `effort: high`. Om en säkerhetsspärr avböjer en fråga provas den automatiskt på en annan modell (`fallbacks: "default"`).

För skarp drift med delad data och utan nycklar hos användarna behövs en egen backend, se "Inför en skarp tjänst".

## Demo och rundtur

**Demon** visar Cleamu på ungefär tre minuter, till exempel på en mässa. Den följer ett pass på en påhittad avdelning i tolv steg: en fråga om ett larm, fotografera displayen, felanmälan, kompetensmatrisen och Värderapporten. Den behöver varken API-nyckel eller nät, och fungerar även när `dist/index.html` öppnas som en lokal fil.

- **Starta:** knappen **Starta demon, 3 minuter** finns på startsidan och på Om-sidan. I menyn (under **Mer** i mobilen) heter den **Demo, 3 minuter**. Är exempeldatan avstängd finns knappen bara på Om-sidan.
- **Länk direkt till demon:** lägg till `#demo` sist i adressen, alltså `https://momosystem9798.github.io/lotsa/#demo`. Demon startar när appen har laddats, även om exempeldatan är avstängd. När den är slut visas startsidan.
- **På engelska:** `https://momosystem9798.github.io/lotsa/#demo-en` startar demon på engelska, vilket språk webbläsaren än har. `#demo-sv` startar den på svenska.
- **Styra:** Nästa och Tillbaka, piltangenterna, eller Page Up och Page Down, som de flesta fjärrkontroller för presentationer skickar. Webbläsarens Bakåt går till förra steget. Esc avslutar. Sista steget har knappen Kör igen.
- **Märkning:** varje steg är märkt "Demo med påhittade uppgifter", och en banderoll överst på sidan säger att inget sparas.
- **Egna uppgifter varken syns eller ändras.** Medan demon visas är `S.sandbox` sant. Då använder appen ett tomt minne i stället för databasen, och AI:n är avstängd. När demon är slut läggs allt tillbaka. Demon väntar in det som håller på att sparas och startar inte medan AI:n arbetar.
- **Ändra innehållet:** stegen står i `showSteps` i `src/js/15-demo.js` och deras texter i avsnittet `demo` i språkfilerna. De använder appens vanliga vyer, och larmen slås upp i exempelmanualen som vanligt. Avläsningen av bilden är förberedd (`PHOTO_DEMOS` i `src/js/13-photo.js`).

**Rundturen** förklarar appens delar en i taget. Den kräver att exempeldatan är påslagen. Rundturen och demon använder samma guide, `TOUR` i `src/js/09-about-tour.js`.

## Språk

Appen finns på svenska och engelska. **Manualens text visas alltid på manualens eget språk och översätts aldrig**, eftersom svaren är ordagranna citat.

- **Byta språk:** längst ner i menyn, med knappen SV eller EN överst i telefonen, eller under **Mer**. Valet sparas per person, på samma sätt som favoriterna.
- **Första gången** följer appen webbläsarens språk. Finns det inte i appen visas svenska. Den som kommer in via `#demo-en` och inte har valt språk får behålla engelskan efter demon.
- **Exempeldatan** finns på båda språken. Tre av de fem exempelmanualerna har en egen engelsk utgåva, skriven för hand. De två andra är på engelska även i den svenska exempeldatan. Det som personalen och de ansvariga själva lägger in är detsamma på alla språk.
- **Allt finns på båda språken:** alla sidor och dialoger, filerna som sparas och mejlet till MT. Händelseloggen sparar vad som hände, inte den färdiga texten, så varje läsare ser raderna på sitt eget språk. Rader från äldre versioner av appen står kvar på svenska.
- **Det någon har skrivit översätts inte:** tips, felanmälningar, frågor i loggen och namn på enheter. En kurs har sina frågor på ett språk, det som appen visades på när kursen gjordes.
- **Frågan får vara på ett annat språk än manualen.** "How do I clean the pump?" hittar avsnittet om rengöring i en svensk manual, och tvärtom. Se "Hur svaren tas fram".

**Ny text i gränssnittet** skrivs inte i vyerna. Den läggs med samma nyckel i `src/lang/sv.js` och `src/lang/en.js`, och hämtas med `T('avsnitt.nyckel', { värden })` (`src/js/01-util.js`):

- Skriv hela meningar. Ordföljden skiljer mellan språk, så en mening får inte sättas ihop av flera nycklar.
- `{namn}` i texten byts mot ett värde. `{brand}` är appens namn och fylls i av sig självt. En text som böjs efter ett antal skrivs `{ one: '{n} fråga', other: '{n} frågor' }`.
- Slå upp texten när den ska visas. En text som sparas i en konstant följer inte med när språket byts. Lägg inte heller text i `content` i stilmallen.
- **Text som sparas i databasen**, till exempel i händelseloggen, sparas med `tx('avsnitt.nyckel', { värden })` och visas med `txText(…)`. Nyckeln ligger då kvar i databasen, så den får aldrig byta namn eller tas bort. Alla sådana nycklar står i `SAVED` i `test/sprak.mjs`. En text som bara ligger i minnet en stund, som ett fel på ett kort, sparas som funktionen `() => T('…')` och visas också med `txText`.
- Engelskan har en ordlista överst i `src/lang/en.js`, så att samma sak heter likadant överallt.
- Testet `sprak-enhet` säger till om en text saknas på ett språk, inte används, får fel värden eller står kvar på svenska i koden.

**Lägga till ett språk**, till exempel norska (`nb`). Vyerna behöver inte ändras:

1. Kopiera `src/lang/en.js` till `src/lang/nb.js`, byt `LANGS.en` mot `LANGS.nb` och översätt texterna. `name`, `locale` och `switchTo` överst är språkets namn, formatet för datum och tal, och texten till knappen som byter språk.
2. Kopiera `src/demo-en.js` till `src/demo-nb.js`, byt `.en = {` mot `.nb = {` längst ner och översätt exempeldatan. Citaten i kurserna måste stå ordagrant i manualerna.
3. Lägg till `nb` i listan `LANGS` i `build.mjs`.
4. Lägg till språket i ordlistan `src/js/17-words.js`, så att frågor hittar rätt i manualer på de andra språken. Hur står överst i filen. Tills det är gjort söker appen på frågans egna ord.
5. Gå igenom mönstren som läser det någon har skrivit: patientfrågor, sidhänvisningar och enheter (`CLINICAL_RE`, `REF_RE` och `UNITS` i `src/js/04-ai.js`), vad en fråga handlar om (`guessKind` i `src/js/05-ui.js`), kursfrågor som ska stoppas (`COURSE_BLOCK` i `src/js/11-courses.js`) och vilket språk en manual är skriven på (`detectLang` i `src/js/03-text.js`).
6. Kör `node build.mjs`, `node test/validate-demo.js` och testerna. Länken `#demo-nb` fungerar då också.

## Tillgänglighet

Cleamu går att använda med bara tangentbordet, med skärmläsare, med förstorad text och i hög kontrast. Måttet är WCAG 2.1, nivå A och AA, på båda språken och i ljust läge, mörkt läge och nattläge. Testerna mäter varje sida, dialog och läge (se "Tester").

**För den som använder appen:**

- **Tangentbord:** första trycket på Tab visar knappen **Hoppa till innehållet**, som går förbi menyn. Piltangenterna, Home och End går mellan flikar, och dag för dag i linjediagrammet på Översikt. Esc stänger en dialog, och fokus går tillbaka dit man var. Allt som går att trycka på går att nå, och ramen runt det som har fokus syns alltid.
- **Skärmläsare:** en ny sida börjar med sin rubrik. Svaret, antalet träffar, fel i ett fält och aviseringar läses upp av sig själva. Manualens text är märkt med manualens språk, så en engelsk manual läses med engelskt uttal även när appen visas på svenska.
- **Diagram:** alla siffror finns också som text, eller i den tabell som knappen **Tabell** visar.
- **Förstorad text:** sidan går att förstora till 400 % utan att rullas i sidled. Breda tabeller rullas i sin egen ruta, med fingret eller piltangenterna.
- **Systemets inställningar:** appen följer valet av mindre rörelse, mörkt läge och hög kontrast (Windows).

**Kända begränsningar:**

- Appen är inte provad av någon som använder skärmläsare till vardags, och inte med NVDA, JAWS, VoiceOver eller TalkBack. Automatiska tester hittar inte allt.
- PDF-filerna är inte taggade för skärmläsare. Det mesta som står i dem finns också i appen.
- Tips, frågor och kommentarer läses på appens språk, även om de är skrivna på ett annat. Det gäller också manualens titel.

**För den som ändrar i koden** (funktionerna finns i `src/js/01-util.js`, och `inLang` och `placeOf` i `src/js/05-ui.js`):

- Rita med `setHTML`, `repaint` eller `swapHTML`, aldrig med `innerHTML`. De minns vad som hade fokus och ger tillbaka det. `repaint` ritar bara när något har ändrats och passar i en vys `update()`.
- Ändras något på sidan utan att fokus flyttas dit: säg det med `announce(text)`, och bara en gång. En `toast` läses redan upp.
- Fel i ett formulär visas med `badField(fält, text)`. Texten står då vid fältet, som får fokus.
- En knapp som arbetar märks med `hold(knapp)`. Med `disabled` tappar den fokus.
- Flikar kopplas till innehållet med `linkTabs(flikar, innehåll)`. En dialog får sitt namn av rubriken, och ett fält sin hjälptext (`.hint`), av sig själva.
- Likadana knappar i en lista skiljs åt med `srFor(namn)`, som bara skärmläsaren läser.
- Färger tas ur variablerna överst i `src/styles.css`. Text ska ha kontrasten 4,5:1 eller mer, och ikoner, fältkanter och fokusramen 3:1. `--line` och `--line-2` är bara dekoration.
- Text ur en manual märks med `inLang(manual)`, och en hänvisning som "sida 8, 6 Rengöring" skrivs med `placeOf(manual, utdrag)`.

## Ladda upp manualer

Den ansvariga lägger in tillverkarens bruksanvisningar under **Manualer**, som PDF eller textfil:

- **Lägg till enhet**, eller **Ny version** på en enhet som finns, tar en fil i en guide (`openUpload` i `src/js/08-files.js`).
- **Ladda upp flera** öppnar sidan `#uppladdning`, där många filer läses in på en gång (`src/js/16-batch.js`). Den som väljer flera filer i guiden hamnar också där.

Så går det till med flera filer:

1. **Välj filerna** eller dra dem till sidan. Varje fil får ett eget kort med eget förlopp. De läses en i taget, och under tiden går det att rätta korten som är klara.
2. **Appen föreslår vilken enhet manualen hör till** (`matchDevice`). Enhetens modell eller namn ska stå i filnamnet eller på manualens två första sidor, och tillverkaren också. Tillverkaren behövs inte när en tydlig modell, till exempel `cardio12`, står i filnamnet. Kan flera modeller stämma väljs ingen, och den ansvariga pekar ut rätt enhet. Är enheterna likadana väljs en av dem, och de andra föreslås på samma kort. Stämmer ingen föreslås en ny enhet.
3. **Version, utgivningsdatum och språk** fylls i när de står i manualen. Kortet säger vad som saknas. AI:n fyller i uppgifter och tolkar skannade sidor (OCR) bara när den ansvariga trycker på knappen.
4. **Spara** visar först en lista över vilka enheter varje manual hör till, och vilken version den ersätter. Inget sparas före det.

**Ett fel i en fil stoppar aldrig de andra.** Felet står på filens eget kort och säger vad som går att göra, till exempel när filen är skadad, lösenordsskyddad eller tom. Går en manual inte att spara tas det som hann sparas bort igen, och de andra sparas ändå. Bara när lagringen är full stannar resten.

Filerna finns i minnet tills de är sparade. De ligger kvar när man byter sida i appen, men försvinner när webbläsarfliken stängs. Webbläsaren frågar därför först.

**Appen går att använda medan en stor manual läses in.** Guiden har knappen **Använd appen under tiden**. Filen läses eller tolkas då klart på sidan för flera manualer, och det som redan är ifyllt följer med. När den är klar kommer en avisering med en länk dit. Manualer visar också att arbetet pågår.

### En manual för flera enheter

Fem likadana pumpar har samma bruksanvisning. Den laddas upp en gång och kopplas till alla fem (`src/js/19-share.js`):

- **Vid uppladdningen** föreslår appen alla enheter av samma modell, och de som redan har samma manual. Den ansvariga väljer vilka som ska få den nya. Alla förslag är valda från början, utom enheter med en annan manual som är lika ny eller nyare. Innan något sparas står det hur många apparatkörkort som behöver göras om och hur många kompetensintyg som slutar gälla.
- **En ny version** ersätter den gamla på alla enheter som är valda, på en gång. Går det inte att spara får alla enheter tillbaka det de hade.
- **På enhetens sida**, fliken Manual, står vilka andra enheter som har samma manual. Ansvariga har där knapparna **Välj enheter**, som kopplar enheter till och från, och **Lägg till en likadan enhet**, som inte behöver någon fil. En enhet utan manual har knappen **Använd en manual som redan finns**.
- **En enhet som kopplas bort** blir utan manual, och de andra påverkas inte. Dess kurs och kompetensintyg ligger kvar och gäller igen om enheten får tillbaka samma uppladdning. En manual tas bort först när ingen enhet har den.
- **Samma fil igen** sparas inte en gång till. Är texten, versionen och datumet desamma kopplas enheterna till manualen som redan finns. Kompetensintygen för enheterna som redan hade den fortsätter att gälla.

Larmregistret och snabbkortet hör till manualen och är gemensamma. Tips, felanmälningar, kurser och kompetensintyg gäller varje enhet för sig. En fråga till alla manualer söker igenom en delad manual en gång, och källan heter då till exempel "Infusionspump Flow 300 och 4 till".

Två enheter är av samma modell när tillverkaren och modellen är desamma (`likeModel`). Saknas modellen på den ena jämförs namnet. Enheten pekar på sin manual med fältet `manualId` (`manualMap` i `src/js/02-store.js`). Enheter från äldre versioner av appen saknar fältet och har kvar sin manual som förut.

## Stora manualer

En manual på 300–500 sidor är omkring en miljon tecken. Appen ska svara på tryck även i en telefon, både när en sådan läses in och när någon söker i den:

- **Långa arbeten delas i korta bitar.** Läsningen, sökindexet och sökningen släpper fram tryck och skrivning ungefär var åttonde millisekund (`breathe` och `inSteps` i `src/js/01-util.js`). Pauserna bygger inte på `setTimeout`, eftersom webbläsaren bromsar den i en flik som inte syns.
- **Sökindexet byggs en gång per manual** (`textIndex` i `src/js/03-text.js`). Det ligger i minnet tills manualen byts ut eller sidan stängs.
- **Fristående läser appen manualernas text ur databasen först när den behövs** (`FAR` i `src/js/00-standalone.js`). Starten tar därför lika lång tid hur många manualer det än finns.
- **Går en manuals text inte att läsa säger appen det**, och försöker igen nästa gång. En fråga till alla manualer får då svar ur de andra, med namnen på dem som saknas. Appen säger aldrig att något inte står i en manual som den inte kunde läsa (`unread` i `src/js/02-store.js`).

Hur lång tid allt tar mäts med `test/matning.mjs`, se "Tester".

## Hur svaren tas fram

AI:n skriver aldrig någon egen text till personalen, varken i molnet eller lokalt. Svaret är alltid tillverkarens egen text ur bruksanvisningen.

- Manualen delas i stycken och rader, och varje rad får ett id (`[S12]`). Modellen svarar bara med status och vilka id:n som besvarar frågan (`askExcerpt` i `src/js/04-ai.js`). Cleamu visar sedan styckena ordagrant, med de valda raderna markerade och varningarna i samma avsnitt intill.
- Varje utdrag har en källrad med enhet, manual, version, sida och avsnitt. Ett tryck öppnar sidan i källvisaren. Har flera enheter samma manual kommer varje utdrag bara en gång.
- **Står svaret inte i manualen** visar Cleamu ingen AI-text, bara den fasta raden "Inget utdrag i manualen besvarar frågan", de närmaste sökträffarna och kontakt till MT. En fråga om en viss patient (dosering, inställningar) får en fast rad som hänvisar till ordination och lokala rutiner.
- Ett okänt id, fler än åtta id:n, ogiltig JSON eller ett tekniskt fel ger sökning utan AI, med manualens bäst matchande sidor.
- Ryms en enhets manual skickas hela manualen (molnet upp till 60 000 tecken, lokalt efter serverns kontext). Annars skickas de stycken som matchar frågan bäst.
- **Är frågan på ett annat språk än manualen** byts frågans ord mot orden som manualen kan använda, med en ordlista i appen (`src/js/17-words.js`, omkring 650 ord per språk). Den används både när AI:n får sitt förurval och i sökningen utan AI. I molnet frågas modellen dessutom efter fler sökord (`expandQuery`), men bara när språken skiljer sig. Är språken lika söks orden som de är skrivna. Svaret visas alltid på manualens språk.
- Svaret minns vilken uppladdning av manualen det byggde på. Har manualen bytts ut visas en varning och utdraget markeras inte i källvisaren.
- Personnummer spärras i frågor och formulär och tas bort ur uppladdad manualtext (`maskPNR`) innan texten skickas eller sparas.
- Snabbkort byggs på samma sätt: AI:n väljer rader för uppstart, rengöring och larm (`generateCard` med `selectLines`), och kortet visar manualens rader ordagrant. Larm visas som manualens hela larmstycke (`alarmBlock`), och "Viktigt" är manualens egna varningar. Kort är utkast tills en ansvarig har kontrollerat urvalet. Kort från en tidigare version med egna formuleringar (utan `verbatim`) visas inte och måste skapas om. Exempelkorten görs om till manualens rader när appen startar (`verbatimCard`). PDF:en är en A5-sida när kortet ryms där. Annars fortsätter det på fler sidor, med enhetens namn och sidnummer överst och MT:s telefonnummer nederst på varje sida.

### Kända begränsningar i prototypen

Appen är en prototyp och får inte användas kliniskt eller med patientuppgifter. Det här är känt och inte löst:

- **Utdragen kan vara ofullständiga eller fel avsnitt.** Modellen väljer rader och kan välja fel stycke, fel modellvariant eller missa ett steg. Texten är alltid manualens, men urvalet garanterar inte att hela proceduren eller alla varningar kommer med.
- **"Inget utdrag" betyder inte att manualen saknar svaret.** Modellen kan missa, och när manualen är stor får modellen bara ett förurval. Därför visas sökträffarna alltid.
- **Patientfrågor:** tydliga frågor om en viss patient ("min patient", "säng 4", "ska patienten ha") stoppas av ett mönster på svenska och engelska (`CLINICAL_RE`) innan något annat körs. Andra patientfrågor avgör modellen, och då kan sökträffar ha visats medan den arbetade. Frågetexten sparas inte i loggen i något av fallen, och inte heller om någon flaggar svaret. En fråga om en viss patient kan i sällsynta fall få handlingsinriktade utdrag.
- **Frågor på ett annat språk än manualens** hittar oftast rätt sida, men inte lika säkert som frågor på samma språk. Ett ord som saknas i ordlistan söks som det är skrivet, och hittas då sällan utan AI. Ordlistan och språkvalet för manualer gäller svenska och engelska. En manual på ett tredje språk söks med frågans egna ord.
- **Osynlig text i PDF:er** (till exempel ett dolt textlager) läses in som manualtext och kan visas i utdrag, fast den inte syns på originalsidan. Källvisaren visar den inlästa texten, inte bilden av sidan.
- **Uppladdning av flera manualer:** vilken enhet manualen hör till är ett förslag och kan vara fel, så den ansvariga ska kontrollera listan innan något sparas. En enhet har en manual.
- **En manual för flera enheter:** likadana enheter hittas på tillverkare, modell och namn. Är modellen skriven på två sätt, som "Flow 300" och "F300", föreslås enheten inte. Den går att koppla till efteråt, under **Välj enheter**. Kurser och kompetensintyg gäller en enhet i taget, så fem likadana pumpar behöver fem kurser. Manualer som laddades upp en gång per enhet innan den här funktionen fanns slås inte ihop av sig själva. De blir en gemensam när nästa version laddas upp.
- **Inläsningen kräver att sidan är öppen.** Byter man flik fortsätter den, men en telefon kan pausa den när skärmen är låst. Då går den vidare när telefonen väcks.
- **OCR-sidor** är tolkade maskinellt. De märks "OCR" i utdrag, sökträffar, varningar, larmuppslag och kopior, men texten kan ändå avvika från originalsidan.
- **Skannade sidor** skickas som bilder till AI:n för OCR (molnet) innan personnummer kan maskeras.
- **Varningar** kan kapas när de fortsätter på nästa sida eller när ett långt stycke delas.
- **Snabbkortens urval** kan sakna ett steg eller ta med en rad från fel avsnitt. Granskaren ska jämföra kortet med manualen innan det godkänns. Ett kort har högst 10 steg per avsnitt och 4 larm.
- **Snabbkort:** manualen läses på nytt före sparning och godkännande, men läsning och skrivning sker inte i ett steg. En manual som byts ut exakt mellan dem upptäcks inte förrän kortet visas, och då spärras det som inaktuellt.
- **Avbrutna frågor** kan ändå loggas som reservsvar i frågeloggen.
- **Larmuppslag:** byter man enhet i väljaren eller ändrar koden utan att söka på nytt står det gamla resultatet kvar. Enhetens namn står i kortet.
- **Apparatkörkortets frågor** formuleras av AI:n. Kontrollen ser att citatet står i manualen och att rätt svar inte säger emot det, men inte att frågan är bra eller att fel alternativ verkligen är fel. Det är granskarens uppgift.
- **Kompetensintyg** sparas med det namn personen skriver. Det finns ingen inloggning, så vem som helst kan skriva vilket namn som helst.
- **Påminnelserna om intyg** på startsidan gäller den vars namn senast skrevs in i webbläsaren. På en delad dator kan det vara en kollega, och därför visas bara antalet där. Namnet och vilken utrustning det gäller står under Apparatkörkort, som alla som använder datorn kan öppna. Den som aldrig har skrivit in sitt namn får ingen påminnelse, men syns i de ansvarigas lista om det finns ett intyg.
- **Fotoavläsningen** kan läsa fel, så personen ska jämföra fälten med apparaten. Matchning på enbart larmkod eller larmtext använder larmregistret. En uppladdad manual utan larmregister hittas bara på tillverkare och modell, eller genom att personen väljer själv. Personnummerspärren ser bara det som modellen svarar. Ett personnummer i bilden som modellen varken skriver av eller markerar upptäcks inte, och därför visas påminnelsen innan fotot tas.
- **Felanmälan fristående:** varje dator har sin egen data, så en felanmälan som görs på en dator syns inte i ärendekön på en annan. Där behövs e-postutskicket, eller en egen backend. Bekräftelsen säger det till personen, och ärendekön säger det till den ansvariga.
- **Kompetensmatrisen, listan Att förnya och Värderapporten fristående** räknar av samma skäl bara det som har gjorts i den egna webbläsaren. Det står på sidorna och i PDF:erna (`onlyHere` i `src/js/02-store.js`), men inte i matrisens CSV-fil.
- **Personnummerspärren** känner igen personnummer men inte namn eller andra patientuppgifter. Därför påminner chatten och formulären om att inte skriva patientuppgifter.
- **E-postutskicket** öppnar personens e-postprogram med ifylld text. Appen skickar inte mejlet och vet inte om det skickades. Windows öppnar inte länkar som är längre än 2 048 tecken, så appen kortar mejlet när det behövs och säger till. Andra program kan ha lägre gränser.
- **Värderapportens besparing** är en uppskattning. Den bygger på att personen själv svarar Ja eller Nej, och den antar att varje ja annars hade blivit ett ärende för MT. Många svarar inte alls, och då räknas frågan inte som löst.
- **Lokal AI:** förvärmningen kan fördröja en fråga om samma manual (högst 3 minuter). Teckenbudgeten är en uppskattning, så servern kan ändå avvisa prompten. Då görs ett nytt försök med mindre urval och därefter visas sökning utan AI.
- **Väntetider lokalt:** på en dator med 4 kärnor tar en fråga ungefär 15–25 sekunder när manualen redan är inläst, och första frågan upp till en minut.

## Apparatkörkort och kompetensintyg

Ett apparatkörkort är en kort kurs om en enhet, gjord ur enhetens bruksanvisning (`src/js/11-courses.js`). Personalen hittar kurserna under **Apparatkörkort** i menyn och på enhetens sida. Ansvariga granskar kurserna och ser intygen under **Kompetens**.

- **Moduler (3 till 6)** är manualens egna stycken, ordagrant. AI:n väljer bara vilka rader som är viktigast för sex teman (säkerhet, uppstart, användning, larm, rengöring och underhåll), med samma radval som snabbkorten (`selectLines`). Raderna markeras gult och varningar rött, och varningar i samma avsnitt visas under texten.
- **Frågor (6 till 8)** med fyra svarsalternativ skrivs av AI:n, på språket som appen visas på när kursen görs. Varje fråga har sida och ett citat ur manualen som visar rätt svar. Citatet kontrolleras med `strictQuote` och måste stå ordagrant på sidan, rätt svar får inte säga emot citatet (`claimConflicts`: nekande eller tal som inte stämmer) och frågor om patienter, doser, läkemedel och kliniska bedömningar stoppas (`checkQuestion`). Förklaringen som personalen ser är manualens hela meningar, aldrig AI-text.
- **Granskning:** en ny kurs är ett utkast. Den ansvariga kan ändra frågor, alternativ, rätt svar och citat, flytta och ta bort moduler och välja vilka avdelningar som ska ha körkortet. Kursen kan bara godkännas när alla kontroller är gröna. Ändringar i en godkänd kurs gör den till ett utkast igen.
- **Provet** kräver minst 80 % rätt (`passMark`, avrundat uppåt: 7 av 8). Efter varje svar visas rätt alternativ och citatet ur manualen. Kursen fungerar i mobilen och i mörkt läge.
- **Kompetensintyget** sparar bara namn, avdelning, enhet, manualversion, datum och giltighetstid, inte provresultatet. Det kan hämtas som PDF (jsPDF), också när namnet har bokstäver som PDF-typsnittet saknar, till exempel ş, ł och č (`pdfPut` i `src/js/08-files.js` ritar dem som bild). Händelseloggen sparar att ett intyg har utfärdats, men inte för vem. Kan visningen inte spara säger appen det, och i fristående läge säger den att intyget bara finns i den här webbläsaren. Giltighetstiden är 12 månader och ställs in under Inställningar, eller per kurs.
- **Ny manualversion:** kursen och intygen hör till en viss uppladdning av manualen (`rev`, från `manRev` i `src/js/01-util.js`). För en uppladdad manual är det uppladdningstiden. Exempelmanualerna har i stället ett fast tal som räknas ur texten, eftersom deras uppladdningstid räknas om från dagens datum varje gång appen startar. Snabbkort och svar använder samma `rev`. När en ny version laddas upp blir intygen "Ogiltigt efter ny manual", kursen döljs för personalen tills den har skapats om och godkänts, och uppladdningen visar hur många intyg som slutade gälla. Har flera enheter samma manual gäller det alla enheter som får den nya versionen. Personalen ser det under Mina intyg och på startsidan.
- **Status i matrisen:** Giltigt, Går ut inom 30 dagar, Utgånget, Ogiltigt efter ny manual, Saknas (kursen krävs för avdelningen men intyg saknas) och streck (krävs inte). Matrisen filtreras per avdelning och kan hämtas som CSV och PDF.
- **Påminnelser** (`src/js/18-reminders.js`): appen visar när ett intyg går ut inom 30 dagar, har gått ut eller har slutat gälla efter en ny manual. Den skickar inga mejl.
  - *Personalen* ser antalet på startsidan och vid Apparatkörkort i menyn (under **Mer** i mobilen). Vilka det gäller står överst i Mina intyg, inte på startsidan, för den kan kollegor se på en delad dator. Där räknas också kurser som krävs för avdelningen men inte är gjorda. Påminnelserna börjar när personen har fyllt i sitt namn under Apparatkörkort.
  - *Ansvariga* ser hur många intyg som behöver förnyas på startsidan och i Översikt. Vilka det är står under **Kompetens**, fliken **Att förnya**, samlat per enhet och med samma filter på avdelning som matrisen. Väntar en kurs på granskning står enheten först, eftersom ingen kan förnya sitt intyg förrän kursen är godkänd.
  - Påminnelserna räknas ur intygen varje gång sidan ritas, och inget sparas. När kursen är gjord på nytt försvinner påminnelsen av sig själv.
- **Personal:** matrisen visar alla med ett intyg och alla som lagts till med **Lägg till person**. "Mina intyg" kommer ihåg namn och avdelning i webbläsaren (`prefs.me`). Rollbytet och namnfältet finns bara i prototypen: i en skarp tjänst kommer namnet från inloggningen.
- **Lagring:** samlingarna `courses`, `certs` och `staff` i samma databas som resten av appen. Exempeldatan (`courses`, `certs`, `staff` i `src/demo.js`) innehåller fyra godkända kurser, ett utkast, 15 påhittade anställda på tre avdelningar och intyg med alla statusar. Exempelkursernas moduler och citat byggs ur manualtexten när appen startar (`hydrateCourseDemo`).

## Värderapport och "Löste det problemet?"

**Efter varje svar** frågar Cleamu "Löste det problemet?" med knapparna Ja och Nej (`src/js/12-report.js`). Frågan visas:
- i chatten efter svar med manualens text, efter "Det står inte i manualen" och efter reservsökningen;
- i larmläget efter varje uppslag;
- i nattläget efter snabbkortet.

Den visas inte efter en avvisad patientfråga. Vid **Nej** visas knappen **Anmäl till MT**, som öppnar en förifylld felanmälan (se "Felanmälan till MT" nedan). **Ångra** tar bort svaret.

Svaret sparas anonymt i den befintliga frågeloggen (`logs/<dag>`), utan namn eller avdelning:
- fältet `solved` är 1 för ja, −1 för nej och 0 när svaret har ångrats;
- larmuppslag sparar också koden i fältet `c`.

**Värderapporten** (`#rapport`, menyn Värderapport) är bara för ansvariga. Den visar vad Cleamu har gett under en vald period: 30, 90, 180 eller 365 dagar, eller en egen period. Siffrorna är:

- **Uppskattad besparing:** antal ja × minuter per MT-ärende × timkostnad. Antagandena (som standard 20 minuter och 450 kr/h) står bredvid formeln. Den ansvariga ändrar dem direkt i rapporten, och de sparas i inställningarna (`mtMinutes`, `hourCost`). Besparingen förutsätter att varje löst problem annars hade blivit ett ärende för MT.
- **Frågor:** alla frågor och larmuppslag i chatten, larmläget och nattläget, även avvisade.
- **Besvarade ur manualen:** svar med manualens egen text. "Det står inte i manualen", reservsökning och avvisade patientfrågor räknas inte.
- **Lösta utan MT:** ja delat med alla svar på "Löste det problemet?" (ja + nej).
- **Positiva omdömen:** tummar upp delat med alla tummar.
- **Felanmälningar till MT:** ärenden som skapats under perioden, och hur många av dem som är nya, pågår och är klara i dag. Rutan länkar till ärendekön.
- **Jämförelse:** antalet frågor och andelen lösta jämförs med lika lång period närmast före, när den perioden har minst 10 frågor respektive 10 svar.
- **Utvecklingen:** staplade staplar, en per dag (upp till 31 dagar), vecka (upp till 200 dagar) eller månad. Varje stapel delas i ja, nej och inget svar. En ofullständig vecka eller månad är blekare.
- **Tabeller:** vanligaste utrustningen och vanligaste larmkoderna med antal. Samma kod skriven på olika sätt (`E-23`, `e23`) räknas som en.

Diagrammet följer appens färgtokens i ljust och mörkt tema och i nattläge. Ja och nej skiljs inte bara med färg utan också med ordning, förklaring och etiketter vid staplarna. Knappen **Tabell** visar siffrorna för varje dag, vecka eller månad. Skärmläsaren läser en sammanfattning av diagrammet.

**PDF:** knappen Ladda ner PDF ger rapporten på en A4-sida (jsPDF): besparingen med formel och antaganden, nyckeltalen, diagrammet (nej är randigt så att det syns i svartvitt), de två tabellerna och hur siffrorna räknas.

**Exempeldata:** med exempeldatan påslagen visar rapporten ett år av påhittade frågor. De skapas när appen startar (`demoHistory`) av parametrar i `DEMO.stats.history` i `src/demo.js`. De senaste 30 dagarna har samma antal frågor, besvarade och tummar som Översikten. Raderna blir likadana varje gång samma dag. Frågor som ställs i appen läggs till.

## Fotografera displayen

Personalen kan fotografera apparaten, typskylten eller displayen med ett larm (`src/js/13-photo.js`). Kameraknappen finns i chatten och i larmläget.

1. **Påminnelse först:** dialogen visar "Se till att inga patientuppgifter syns i bilden." innan kameran öppnas. **Ta foto** öppnar kameran i mobilen (`capture="environment"`), och **Välj bild** väljer en bildfil.
2. **Kontroll:** bilden förminskas till högst 1 568 pixlar och kodas om till JPEG, vilket också tar bort metadata som plats och tid. Personen ser bilden och trycker **Läs av bilden**, eller tar en ny.
3. **Avläsning:** bilden skickas till AI:n med en prompt som bara får läsa av tillverkare, modell, larmkod och larmtext (`readDevicePhoto` och `PHOTO_PROMPT` i `src/js/04-ai.js`). I artefakten går bilden med artefaktens `sample`-anrop och fristående som en bild till Anthropic API. Mätvärden, inställningar och patientuppgifter ska inte läsas av.
4. **Personnummerspärr:** liknar något i svaret ett personnummer (`findPNR`, samma spärr som i chatten), eller har modellen markerat patientuppgifter, avbryts avläsningen. Inget av det som lästes av visas och bilden tas bort. Ett personnummer som skrivs i fälten efteråt spärrar knapparna.
5. **Det som lästes av visas alltid** i fält som går att rätta. Matchningen mot biblioteket uppdateras medan personen skriver.
6. **Matchning** (`photoMatch`):
   - Har en modell lästs av måste den stämma med en apparat i biblioteket.
   - Annars avgör tillverkaren och larmkoden.
   - Står larmtexten (till exempel OCKLUSION NEDSTRÖMS) vid en enda kod i larmregistret används den koden. Det rättar också en felläst kod.
7. **Resultat:**
   - Hittas apparaten och syntes en larmkod öppnas larmläget med koden och apparaten ifyllda. Utan kod öppnas apparatens sida.
   - Kan flera apparater stämma får personen välja. Är de fler än sex finns alla i en lista.
   - Hittas ingen säger Cleamu det och visar förslag från samma tillverkare och en lista för att välja apparat själv. Det går också att söka koden i alla manualer.

**Integritet:** bilden sparas aldrig. Den finns bara i minnet medan dialogen är öppen och glöms när den stängs. Avläsningen sparas inte heller. Larmuppslaget som följer loggas som vanligt, anonymt. Bilden lämnar ändå enheten: den skickas till AI-tjänsten för avläsning.

**Utan kamera:** med exempeldata påslagen finns fyra påhittade exempelbilder i dialogen: en display med larm, en typskylt, en apparat som saknas i biblioteket och en display med Skatteverkets testpersonnummer. Avläsningen av dem är förberedd och går inte via AI:n, så flödet går att prova även utan AI. Demon har en egen exempelbild, som inte visas i dialogen annars. Kameraknappen visas när AI:n kan läsa bilder eller när exempeldatan är påslagen. Den lokala AI:n kan inte läsa bilder. I en artefakt måste bilder vara påslagna när den publiceras, se "Inför en skarp tjänst".

I testerna styrs den simulerade AI:ns avläsning med `window.__MOCK_OPTS.photo` (`test/mock.js`).

## Felanmälan till MT

När svaret inte räcker gör personalen en felanmälan till MT (`src/js/14-tickets.js`). Formuläret öppnas från:
- **Nej** på "Löste det problemet?" i chatten, larmläget och nattläget;
- **"Det står inte i manualen"**, både i chatten och när en larmkod inte finns i manualen;
- larmkort där larmregistret säger att utrustningen ska kontrolleras av tekniker;
- knappen **Anmäl till MT** på enhetens sida.

**Förifyllt:**
- Enhet. Är den okänd, till exempel efter en fråga i alla manualer, väljer personen enhet i formuläret. Enheterna som svaret gäller står först i listan. Har flera enheter samma manual väljs ingen av dem i förväg.
- Serie- eller inventarienummer (fritext, från enhetens inventarienummer).
- Avdelning: personens egen om den är inlagd, annars enhetens.
- Larm- eller felkod och en kort beskrivning: personens fråga eller larmkoden. Knappen på enhetens sida hämtar dem ur den senaste larmkoden eller frågan i enhetens chatt, om den inte är löst. En fråga som fick svar ur manualen tas bara med när personen har svarat Nej.
- **Vad har du redan provat?** Det personen redan har gjort i appen är förkryssat, en rad per svar i konversationen, till exempel `Läst i manualen, sida 5: "Hur länge räcker batteriet?". Löste inte problemet.` Avvisade patientfrågor och exempelfrågor tas aldrig med. Manualens åtgärder för larmet står under utan kryss, och personen kryssar själv i det som är gjort.

**Brådska:** Kan vänta, Behövs idag (förvalt) eller Akut. Formuläret visar alltid telefonnumret till MT för akuta fel. Väljs Akut visas en röd ruta: ring nu, felanmälan i appen ersätter inte samtalet.

**Inga patientuppgifter:** alla fält passerar samma personnummerspärr som chatten (`findPNR`) innan ärendet sparas. Det gäller också kommentarer och e-postadresser. Varken ärendet eller händelseloggen sparar vem som gjorde anmälan.

**Bekräftelsen** säger var ärendet finns (`savedWhere` i `src/js/02-store.js`):
- I artefakten finns det i MT:s ärendekö.
- I fristående läge finns det bara i den här webbläsaren, och personen uppmanas att skicka det till MT eller ringa.
- Kan visningen inte spara, till exempel för den som bara har läsbehörighet, står det tydligt att MT inte ser ärendet.

**Ärendekön** (`#arenden`, menyn Ärenden) är bara för ansvariga:
- Flikarna Öppna, Ny, Pågår, Klar och Alla visar antal. Antalet nya står också i menyn och på startsidan.
- Filter för brådska, avdelning och enhet och en sökruta. Sökningen går igenom enhet, kod, beskrivning, ärendenummer, avdelning, det som har provats och kommentarerna.
- Öppna ärenden står först, akuta överst och nyast först. Klara ärenden sorteras efter senaste ändring.
- I ett ärende byter den ansvariga status (Ny, Pågår, Klar) och skriver kommentarer. Statusbyten och kommentarer står i en tidslinje.

Enhetens sida visar öppna felanmälningar med status och brådska. Ärendenumret (`FA-` och sex siffror) räknas fram ur ärendets id.

**Utskick:** under Inställningar, panelen Felanmälningar till MT, väljer den ansvariga:
- **Bara i appen** (standard): ärendet finns i ärendekön.
- **I appen och via e-post:** när ärendet är sparat visas knappen **Skicka som e-post till MT**. Den är en `mailto`-länk med färdig ämnesrad, till exempel `Felanmälan FA-123456: Infusionspump Flow 300 E-94, Avdelning 24, behövs idag`, och hela ärendet som text. Adressen väljs per avdelning, annars gäller standardadressen. Saknas adress sparas ärendet ändå, med en förklaring. Mejlet skickas från personens eget e-postprogram. I det här läget har också varje ärende i kön en e-postknapp. Blir länken längre än 2 000 tecken kortas mejlet (`mailLink`): först det som redan har provats, sedan beskrivningen. Bekräftelsen säger då till, och hela texten går att kopiera.

**Koppling till ett externt ärendesystem** finns inte ännu, men koden är förberedd. Utskick görs av kanalerna i `TICKET_CHANNELS`. En ny kanal har `on(inställningar)` och `send(ärende, enhet)` och kan skicka `ticketPayload(ärende, enhet)`, ärendet som strukturerad data, till systemets API. Inställningen `ticketMode` får då ett nytt värde. Ärendet finns alltid kvar i appen.

**Lagring:** samlingen `reports` (namnet är kvar från tidigare versioner). Fälten beskrivs överst i `src/js/14-tickets.js`. Äldre felanmälningar med status `open` och `closed` visas som Ny och Klar. Inställningarna `ticketMode`, `ticketMailDefault` och `ticketMail` sparas i `settings/app`.

**Exempeldata:** tio påhittade ärenden på sex enheter, tre nya, tre pågående och fyra klara, några med kommentarer (`reports` i `src/demo.js`).

## Lokal AI (prototyp för skrivbordsversionen)

Appen kan använda en språkmodell som körs på den egna datorn via [llama.cpp](https://github.com/ggml-org/llama.cpp). Då lämnar inga frågor datorn.

1. Bygg eller hämta `llama-server` från llama.cpp och ladda ner en modell i GGUF-format, till exempel `Qwen3.5-4B-Q4_K_M.gguf` (Apache 2.0).
2. Bygg appen: `node build.mjs`
3. Starta: `node local/start.mjs --model sökväg/modell.gguf --llama sökväg/llama-server`
4. Öppna `http://127.0.0.1:8080/`. Inställningar visar "Lokal AI på den här datorn".

På Windows gör skriptet `local/starta-windows.ps1` allt detta. Första gången hämtar det llama.cpp och modellen (2,7 GB) till `C:\lotsa-ai`, sedan bygger det appen, startar och öppnar webbläsaren. Kör det från mappen `lotsa`:

```
powershell -ExecutionPolicy Bypass -File local\starta-windows.ps1
```

`node local/start.mjs ... --open` öppnar webbläsaren när modellen är laddad, på alla system.

Mätning och utvärdering (servern måste vara igång):

- `node local/bench.mjs` mäter inläsning och generering vid 512, 2 048 och 4 096 tokens.
- `node local/eval.mjs` kör `local/testset/fragor-v0.json` genom appens frågeflöde. Kräver Playwright (sätt `PLAYWRIGHT` till dess `index.mjs` om den inte finns i `test/node_modules`).

Resultaten hamnar i `local/resultat/`. I lokalt läge finns ingen OCR av skannade sidor än.

Så fungerar lokalt läge (prototyp, inte för pilot än):

- Lokalt läge gäller när sidan serveras från den egna datorn (127.0.0.1, localhost eller [::1]), eller när `localStorage["lotsa:localAi"]` är `http://127.0.0.1:<port>` eller `http://[::1]:<port>`. Andra adresser ignoreras.
- I lokalt läge används aldrig Anthropic API, inte ens om en nyckel är sparad och den lokala servern inte svarar. Webbläsarens taligenkänning är också avstängd, eftersom den skickar ljudet till en tjänst på nätet.
- Svaren är rena utdrag, som i molnet (ID-flödet i `src/js/04-ai.js`, se "Hur svaren tas fram"). Manualen delas i rader och meningar med id (`[S12]`), och modellen svarar bara `{status, rader}` där raderna är en uppräkning av giltiga id:n (högst 8). Skärmen visar tillverkarens stycken med de valda raderna markerade. Modellen skriver aldrig egen text.
- Ryms enhetens manual i serverns kontext (`localLimits()`: 12 000 tecken, mindre om `n_ctx` är litet) skickas hela manualen i samma ordning varje gång med frågan sist. Då återanvänder llama-server inläsningen mellan frågorna, och `warmLocal()` läser in manualen i förväg när enheten öppnas. Annars skickas de bäst matchande styckena. Avvisar servern prompten för att den är för lång görs ett nytt försök med ett mindre urval.
- Varningar (OBS, VARNING ... och texten efter en fristående "VARNING" fram till nästa tomrad) markeras röda i de visade styckena. Varningar i samma avsnitt i resten av manualen och i stycket före listas under utdragen, även om de inte skickades till modellen. Igenkänningen bygger på textmönster och kan missa en varning, till exempel när den fortsätter på nästa sida eller saknar ett varningsord.
- Ett okänt id, `besvarad` utan rader, `saknas`/`avvisad` med rader eller avbruten JSON ger sökning utan AI med sökträffar. Sökträffarna visas redan medan modellen arbetar.
- Larmkoder tolkas inte av AI:n. Granskade registerposter och manualens sidor med koden visas ordagrant.
- `local/start.mjs` startar llama-server med 8 192 tokens kontext som standard (`--ctx`).

Testa lokalt läge utan modell: `cd test && node run.mjs lokal`. Det kör testerna `lokal`, `lokal-strikt`, `lokal-kontext`, `lokal-avbruten`, `lokal-enhet` och `lokal-nere` mot en simulerad llama-server.

## Samarbete

Flera personer arbetar i repot med var sin Claude. Läs `ANDRINGSLOGG.md` för de senaste ändringarna och öppna frågor, och `CLAUDE.md` för arbetssättet. Loggen uppdateras vid varje ändring.

## Bygga

Kräver Node 18 eller senare.

```
node build.mjs
```

Det bygger en enda fil, `dist/index.html`, av allt i `src/`. Språkfilerna i listan `LANGS` läggs först, och sedan filerna i `src/js` i den ordning som står i listan `FILES` i `build.mjs`. En ny fil måste läggas till i sin lista, annars avbryts bygget. `src/js/99-start.js` startar appen och ligger sist.

## Struktur

| Fil | Innehåll |
| --- | --- |
| `src/index.html` | Sidans skal, ikoner och logotyp |
| `src/styles.css` | All stil, ljust och mörkt tema, nattläge och mobilen (sist i filen) |
| `src/demo.js` | Påhittad exempeldata: 6 enheter, 5 manualer, tips, tio felanmälningar, statistik med parametrar för ett års frågor, apparatkörkort, 15 anställda och kompetensintyg |
| `src/demo-en.js` | Exempeldatans texter på engelska, med tre egna manualer. Tider, sidor och rätta svar hämtas ur `demo.js` |
| `src/lang/sv.js`, `src/lang/en.js` | Gränssnittets texter, en fil per språk med samma nycklar |
| `src/js/00-standalone.js` | Fristående läge: lagring, AI, diktering och nedladdning utan Claude |
| `src/js/01-util.js` | Hjälpfunktioner, texter på valt språk (`T`, och `tx` för text som sparas), säker HTML-mall, dialoger, fokus och uppläsning för skärmläsare |
| `src/js/02-store.js` | Lagring (artefaktens databas eller minne), vilken manual varje enhet har, exempeldata per språk, loggar |
| `src/js/03-text.js` | Textsökning (BM25), också med frågan på ett annat språk än manualen, citatkontroll, larmkoder, personnummerspärr |
| `src/js/04-ai.js` | Alla AI-anrop: frågor, larm, snabbkort, OCR, fotoavläsning, röstinmatning |
| `src/js/05-ui.js` | Chatt, källvisare, larmkort och MT-kort med knappen Anmäl till MT |
| `src/js/06-staff.js` | Vyer för personal: hem, bibliotek, enhet, larm, nattläge |
| `src/js/07-admin.js` | Vyer för ansvariga: översikt, granska (tips, flaggade svar och kunskapsluckor), manualer, logg, inställningar |
| `src/js/08-files.js` | Läsa, tolka (OCR) och spara manualer, guiden Lägg till enhet, QR-koder, PDF-utskrifter |
| `src/js/09-about-tour.js` | Om tjänsten, rundturen och guiden som rundturen och demon använder |
| `src/js/10-app.js` | Navigering, skal, rollbyte och språkval |
| `src/js/11-courses.js` | Apparatkörkort: kurser ur manualen, prov, kompetensintyg (PDF), kompetensmatris och granskning |
| `src/js/12-report.js` | Värderapport: "Löste det problemet?", rapport per period, diagram, besparing, PDF och ett års exempelhistorik |
| `src/js/13-photo.js` | Fotografera displayen: kamera, avläsning, personnummerspärr, matchning mot biblioteket och exempelbilder |
| `src/js/14-tickets.js` | Felanmälan till MT: förifyllt formulär, ärendekö med status och kommentarer, utskick via e-post och inställningar |
| `src/js/15-demo.js` | Demon: de tolv stegen, sandlådan, start och slut |
| `src/js/16-batch.js` | Flera manualer på en gång: ett kort per fil, förslag på enhet, köerna för läsning och AI |
| `src/js/17-words.js` | Ordlistan för frågor på ett annat språk än manualens |
| `src/js/18-reminders.js` | Påminnelser om kompetensintyg: personalens egna på startsidan, och de ansvarigas lista och ruta i Översikt |
| `src/js/19-share.js` | En manual för flera enheter: vilka som är likadana, rutan där man väljer enheter, koppla till och från |
| `src/js/99-start.js` | Startar appen, när alla andra filer har lästs in |

## Namnet

Appen heter Cleamu. Allt som användaren ser använder namnet via konstanten `BRAND` i `src/js/01-util.js`. Följande heter fortfarande `lotsa`, eftersom ett namnbyte skulle göra att sparad data inte hittas eller att länkar slutar fungera:

- nycklarna i webblagringen `lotsa:apiKey`, `lotsa:uid`, `lotsa:localAi` och `lotsa-prefs`, och IndexedDB-databasen `lotsa` (fristående läge)
- `window.LOTSA_DEMO` (exempeldatan), händelsen `lotsa:route`, `window.__lotsaEval` (används av `local/eval.mjs`) och det interna märket `__lotsa_deleted__`, som aldrig sparas
- miljövariabeln `LOTSA_MODEL`, som kan peka ut modellfilen för `local/start.mjs`
- repot `momosystem9798/lotsa`, adressen `https://<användare>.github.io/lotsa/` och mappen `C:\lotsa-ai` för den lokala AI:n
- historiska dokument: `research_notes/`, `reports/`, `local/resultat/`, `local/granskning-2026-11-22.md` och äldre poster i `ANDRINGSLOGG.md`

## Inför en skarp tjänst

Appen använder artefaktens inbyggda funktioner via `window.claude.use(...)`:

- `db` – lagring av manualer, tips, felanmälningar, kurser, intyg och loggar
- `sample` – AI-svaren, OCR och fotoavläsningen (bilder)
- `dictation` – röstinmatning
- `downloads` – nedladdning av PDF och CSV
- `user` – vem som tittar

Att tänka på när appen publiceras som artefakt:

- **Bilder måste slås på.** Kameran och OCR av skannade sidor fungerar bara om artefakten publiceras med `capabilities: {sample: {images: true}}`. Annars säger fotodialogen att visningen inte kan skicka bilder till AI:n, och bara exempelbilderna fungerar.
- **"Utan namn" är inte alltid anonymt.** I en organisation kan artefaktens ägare och redaktörer oftast se vilka kollegor som har öppnat den och när. Med få användare kan en rad i loggen därför kopplas till en person genom tiden.
- **Loggarna har ett tak.** Ett dokument i databasen rymmer högst 256 KiB. Frågeloggen har ett dokument per dag (cirka 1 700 frågor) och händelseloggen ett per månad (cirka 1 500 händelser). När dokumentet är fullt sparas inga fler rader i det. Vid större användning behöver loggarna delas upp.

Inför en riktig tjänst behöver de bytas mot egen backend: inloggning, databas (gärna i EU), egen AI-koppling och fillagring. Felanmälningar kan då också skickas till sjukhusets ärendesystem, som en ny kanal i `TICKET_CHANNELS`. Den mesta logiken i `03-text.js` och gränssnittet kan återanvändas.

## Tester

Webbläsartester med Playwright mot en simulerad Claude-miljö finns i `test/`:

```
cd test
npm install
node run.mjs
```

- `node run.mjs <namn>` kör testerna vars namn innehåller texten, till exempel `node run.mjs felanmalan`.
- `node run.mjs --enhet` kör bara testerna som inte behöver en webbläsare. Det tar någon sekund.
- `ryms-pa-skarmen`, `namn-och-ordval` och `mobil-bredder` går igenom alla sidor i listan `ALL_ROUTES` i `run.mjs`. Lägg till nya sidor där.
- `node run.mjs sprak` och `node run.mjs engelska` kör testerna för språken.
- `DEL=1/4 node run.mjs` kör en fjärdedel av testerna. Kör `DEL=1/4` till `DEL=4/4` samtidigt i var sitt fönster så blir sviten klar snabbare. I PowerShell: `$env:DEL='1/4'; node run.mjs`.

**Mobilen.** Testerna `mobil-*` visar appen i en telefon som är 360 px bred. Varje sida, flik, dialog och läge är en rad i `test/mobil.mjs`, knappt 150 stycken. Var och en sparas som en skärmbild (`test/shots/mobil-<namn>.png`) och mäts:

- allt som går att trycka på, utom länkar mitt i en mening, är minst 44 x 44 px och täcks inte av något annat
- inget sticker ut utanför skärmen, måste dras i sidled eller är avklippt
- ingen text krockar med annan text
- exempeltexten ryms i fälten, och texten i dem är minst 16 px (annars zoomar en iPhone in)
- varje dialog har en knapp längst ner, nära tummen

Varje fel blir en egen rad i resultatet. **Bygger du en ny sida eller dialog: lägg till en rad i `test/mobil.mjs`.** `mobil-bredder` tar alla sidor i 390 och 430 px bredd, den senare i mörkt läge. `mobil-en-hand` provar det man gör med tummen och med tangentbordet uppe. Bilderna är till för att titta på. De jämförs inte med äldre bilder, eftersom exempeldatan räknas från dagens datum.

**Språken.** Hjälpen till testerna ligger i `test/sprak.mjs`.

- `sprak-enhet` jämför språkfilerna med varandra och läser koden för att hitta texter som saknas, är överflödiga, får fel värden eller står kvar på svenska i koden. Svensk text som ska stå där, som frågorna till AI:n, räknas upp i `SWEDISH_OK`.
- `mobil-engelska-*` går igenom alla scener i `test/mobil.mjs` på engelska. De mäts på samma sätt som de svenska, eftersom orden har andra längder. Dessutom läses allt som syns och allt som en skärmläsare läser upp: varje ord ska finnas i den engelska språkfilen eller exempeldatan. `demo-engelska` gör samma sak med demon, i dator och telefon, och `filer-engelska` med filerna som sparas och mejlet till MT.
- `fraga-sprak-enhet` och `fraga-sprak` ställer frågor på ett språk till manualer på det andra. `monster-enhet` provar mönstren som läser det någon har skrivit, på båda språken.
- `logg-sprak`, `sprak-skrivet` och `demo-sprak` provar vad som händer när språket byts: loggens rader följer med, det som är skrivet i ett formulär står kvar och demon ändrar inte personens eget val.

**Tillgängligheten.** `accessible()` i `test/a11y.mjs` körs efter varje scen, i telefonens bredd (`mobil-*`) och i ett brett fönster (`dator-*`). Den går igenom sidan med axe-core och mäter det som axe inte klarar: kontrasten för text, exempeltext, ikoner, fältkanter och fokusram, att det som har fokus syns och inte täcks, och att manualens text är märkt med rätt språk. Det som händer när någon trycker och skriver har egna tester:

- `tangentbord-*` går igenom sidor, dialoger, flikar, listor och linjediagrammet utan mus. Fokus får aldrig försvinna.
- `skarmlasare-personal` och `skarmlasare-ansvarig` lyssnar på det som läses upp. Varje ändring ska sägas en gång.
- `manualens-sprak` visar en engelsk manual i den svenska appen.
- `mindre-rorelse` kontrollerar att inget rör sig när systemet ber om det, och `hog-kontrast` att det valda syns när systemet byter ut färgerna.
- `mobil-forstorad-*` visar scenerna i 320 x 256 px, som en dator med 400 % förstoring. `mobil-textavstand-*` visar dem med större avstånd mellan rader, ord och bokstäver. Här mäts bara att allt får plats.

axe-core installeras från npm. Kör `npm install` i `test/` igen om du har installerat testerna tidigare.

Testerna använder samma typsnitt som appen, Atkinson Hyperlegible. Här installeras det från npm, eftersom testerna inte går ut på nätet.

Den simulerade databasen (`test/mock.js`) beter sig som artefaktens: hämtad data går inte att ändra på plats, och en egen ändring syns i appen redan innan sparandet är klart. `window.__dbReads` räknar läsningarna som appen gör själv. `window.__MOCK_OPTS.failWrite` är ett reguljärt uttryck: skrivningar vars sökväg stämmer med det misslyckas, med felkoden i `failCode`. Manualerna till testerna av uppladdningen byggs i minnet i `test/filer.mjs`, även en trasig, en skannad, en med lösenord och en så lång man vill (`bigManual`). Med `holdPdf` väntar läsningen på en bestämd sida, så att ett test kan prova appen under tiden. Filer som appen laddar ner hamnar i `test/shots`, där också filer från tidigare körningar ligger kvar. Ett test som kontrollerar en nedladdning ska därför hämta filen med `savedFile(namn)`, som bara ser filer från det test som körs.

**Mätning.** `node matning.mjs` mäter appen med manualer på 300 och 500 sidor, och med 40 manualer på 300 sidor, i en simulerad telefon med fyra gånger långsammare processor. För varje steg visas hur lång tid det tar och den längsta stund som appen inte svarar på tryck ("Stopp"). Det tar några minuter. Ändrar du inläsningen eller sökningen: mät före och efter på samma dator, utan att något annat körs. `node matning.mjs ../../annan/index.html` mäter en annan byggd fil. Inställningarna står överst i filen. Mätningen ingår inte i testsviten. `stora-manualer-enhet` och `stor-manual-*` kontrollerar i stället att pauserna finns och att appen svarar medan en fil läses, utan att bero på hur snabb datorn är.

På en egen dator (Windows, Mac eller Linux) där Playwright inte finns installerat: kör först `npm install playwright` och `npx playwright install chromium` i `test/`.

Testerna hittar sina filer själva. Peka ut Playwright med `PLAYWRIGHT=/sökväg/till/playwright/index.mjs` om det inte är installerat i `test/`, och Chrome med `CHROME=/sökväg/till/chrome` om du vill använda en annan webbläsare än Playwrights. Testet `fristaende` kör appen utan Claude-miljö mot ett simulerat Anthropic API.

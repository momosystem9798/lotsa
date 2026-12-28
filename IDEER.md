# Idéer

Förslag på nya funktioner från den veckovisa forskningskörningen (se "Automatiska körningar" i `CLAUDE.md`). **Inget här byggs förrän ägaren har flyttat det till `BACKLOG.md`.** Ägaren kan också skriva egna idéer här.

Varje förslag följer mallen nedan och bedöms mot `VISION.md`. Nyaste veckan överst. Förslag som ägaren har tagit ställning till flyttas till "Beslutade" med beslutet.

## Mall för ett förslag

```
### Nr. Kort namn
**Problem:** vilket problem det löser och för vem (vårdpersonal, MT eller chefer).
**Belägg:** vad som visar att problemet finns, med länkar till källorna.
**Förslag:** vad Cleamu skulle göra, i 2–4 meningar.
**Passar Cleamu:** hur det stärker riktningen i VISION.md.
**Svårighet:** liten / medel / stor, och varför.
**MDR- och integritetsrisk:** ingen / låg / hög, och varför.
**Status:** Föreslagen
```

## Förslag

### 2026-12-27

Numren fortsätter nästa vecka, så ett förslag behåller alltid sitt nummer. Ska bara ett byggas före Techarena den 3–4 februari: ta 1. Det är litet, och Värderapporten kan då visa varför ärendena kommer in, inte bara hur många de är. Det som prövades men inte blev förslag står i `ANDRINGSLOGG.md`, i posten "Veckans idéer" med samma datum.

### 1. Orsak när ett ärende stängs

**Problem:** MT och chefer ser i Värderapporten hur många felanmälningar som har kommit in, men inte varför. När ett ärende blir klart sparas bara status och tid. Orsaken står i bästa fall i en kommentar. Därför går det inte att se om en modell ger många ärenden för att den går sönder, för att fel tillbehör levereras eller för att personalen behöver utbildning.

**Belägg:**
- Danderyds sjukhus saknar en samlad redovisning av reparationer och en analys av avvikelser med medicinteknik, skriver Region Stockholms revisorer. MT arbetar med att ta fram indikatorer ([rapport 14/2025](https://www.regionstockholm.se/4971ce/contentassets/1fe508c79bc94d0ebf7d6b35beb2c03c/projektrapport-14-2025-medicintekniska-produkter-i-halso--och-sjukvarden.pdf), s. 19).
- Efter en händelse kan det vara oklart om felet ligger i produkten eller i hur den har använts, säger företrädare för medicinteknisk säkerhet i vården till Riksrevisionen ([RiR 2024:23](https://data.riksdagen.se/dokument/HCB523.html), s. 38).
- På universitetssjukhuset Careggi i Florens slutade 684 av 3 581 avhjälpande åtgärder (19 %) med "inget fel hittat" ([studie från 2019](https://link.springer.com/article/10.1007/s11517-019-02021-x)). Författarna anser ändå inte att det lönar sig att utbilda personalen bara för att få ner den siffran.
- Orsaken får inte bli ett sätt att skylla på personalen. På ett sjukhus räknades omkring ett dussin händelser med infusionspumpar som sjuksköterskornas misstag, men felet satt i pumparna ([Lipschultz 2014](https://meridian.allenpress.com/bit/article-pdf/48/4/288/1481015/0899-8205-48_4_288.pdf)).

**Förslag:** När MT sätter ett ärende till Klar väljer de en orsak i en kort lista, till exempel tekniskt fel, tillbehör eller batteri, handhavande, otydlig manual eller inget fel hittat. Värderapporten visar orsakerna per modell och avdelning. Är handhavande vanligast länkar rapporten till enhetens apparatkörkort. Återkommer "inget fel hittat" föreslår den att MT frågar avdelningen vad som hände.

**Passar Cleamu:** Stärker punkt 2 i "Det som gör Cleamu svårt att kopiera": data som visar var utbildning eller utrustning brister. MT-chefen får något konkret att ta med till inköp, till tillverkaren eller till den som planerar utbildningen.

**Svårighet:** Liten. Ett nytt fält i ärendet (`src/js/14-tickets.js`), ett nytt avsnitt i Värderapporten (`src/js/12-report.js`) och orsaker i exempeldatan på båda språken.

**MDR- och integritetsrisk:** Låg. Orsaken gäller utrustningen, och vem som anmälde sparas inte. Små tal kan ändå peka ut en liten avdelning, så handhavande bör visas först när det finns tillräckligt många ärenden, till exempel fem.

**Status:** Föreslagen

### 2. Svar till avdelningen som felanmälde

**Problem:** Vårdpersonal som felanmäler får inte veta vad som hände. De ser status på enhetens sida så länge ärendet är öppet, men rutan försvinner när MT sätter det till Klar, och MT:s kommentarer syns bara i ärendekön. I demon skriver MT till exempel att förrådet hade levererat fel filter. Det får avdelningen som anmälde aldrig veta.

**Belägg:**
- "Att göra en registrering tar tid och om effekten inte blir synlig i verksamheten är incitamentet att registrera låg", skriver Region Stockholms revisorer om avvikelser med utrustning i hemmet ([rapport 12/2023](https://www.regionstockholm.se/4ada02/siteassets/om-region-stockholm/om-region-stockholm/rapporter-fran-regionrevisorerna/2023/projektrapport-12-2023-patientsaker-hantering-av-medicinteknisk-utrustning-i-hemmet.pdf), s. 21).
- Bristande återkoppling från Läkemedelsverket minskar viljan att anmäla, enligt företrädare för vården ([RiR 2024:23](https://data.riksdagen.se/dokument/HCB523.html), s. 38).
- Minst fem av 16 studier om sjuksköterskor på sjukhus nämner utebliven återkoppling som ett hinder för att rapportera ([Smit och Peddle 2025](https://pmc.ncbi.nlm.nih.gov/articles/PMC12155484)).
- Resultatet av utredningar ska föras tillbaka till verksamheten ([HSLF-FS 2021:52](https://lagen.nu/hslf-fs/2021:52), 5 kap. 9 §).
- Källorna handlar om avvikelser, negativa händelser och tillbud. Ingen av dem mäter vanliga felanmälningar till MT.

**Förslag:** När MT sätter ett ärende till Klar kan de skriva ett kort svar till avdelningen, skilt från de interna kommentarerna. Svaret syns på enhetens sida en tid, till exempel två veckor, och går att hitta med ärendenumret. Är svaret bra att kunna fler gånger gör MT det till ett lokalt tips med ett tryck.

**Passar Cleamu:** Personal som ser att en anmälan leder till något fortsätter att anmäla, och då blir MT:s data bättre (punkt 2 i "Det som gör Cleamu svårt att kopiera"). Demon kan visa hela kedjan: larm, felanmälan, åtgärd och svar.

**Svårighet:** Liten. Rutan på enhetens sida finns redan. Förslag 1 ändrar samma steg, så de byggs enklast tillsammans. I fristående läge syns svaret bara i samma webbläsare, precis som ärendena i dag.

**MDR- och integritetsrisk:** Låg. Svaret är fritext som personalen läser, så det behöver personnummerspärren och en påminnelse om att inte skriva patientuppgifter. Kommentarer som redan är skrivna ska förbli interna.

**Status:** Föreslagen

### 3. Praktiskt moment i apparatkörkortet

**Problem:** Kompetensintyget visar att en person har läst avsnitt ur manualen och klarat ett kunskapsprov. Det visar inte att någon har sett personen hantera apparaten. Den delen ligger kvar på papper, så verksamhetschefen saknar en samlad bild av vem som kan vad.

**Belägg:**
- På Danderyds sjukhus dokumenteras genomgångar av apparater med checklistor, och superanvändare granskar och signerar körkort. Rollen "är inte formaliserad", och utan styrdokument är det svårt att följa upp utbildningen ([rapport 14/2025](https://www.regionstockholm.se/4971ce/contentassets/1fe508c79bc94d0ebf7d6b35beb2c03c/projektrapport-14-2025-medicintekniska-produkter-i-halso--och-sjukvarden.pdf), s. 17–18).
- Region Kronobergs [utbildningsbevis för trakealvård](https://www.regionkronoberg.se/contentassets/508270330c294bcf8d659c732664678c/2019-utbildningsbevis-trak-kombination.pdf) visar arbetssättet på papper: en teoridel och en praktisk checklista där handledare och deltagare signerar varje moment, bland annat skötsel av sugaggregat.
- Personalen ska ha kunskap om produkternas funktion, risker och hantering ([HSLF-FS 2021:52](https://lagen.nu/hslf-fs/2021:52), 3 kap. 3 §). Föreskriften kräver inte uttryckligen ett praktiskt prov.
- Det brittiska systemet [e-Quip](https://www.e-quip.uk.net/namdet/) skiljer i sin kompetensmatris på den som får använda en apparat och den som får utbilda andra.

**Förslag:** Den som är ansvarig väljer några praktiska moment till kursen bland manualens egna steg, till exempel uppstart, kontroll före användning och larmtest. En superanvändare bockar av dem i telefonen, bredvid kollegan. Intyget och kompetensmatrisen visar teori och praktik var för sig, med datum och vem som signerade.

**Passar Cleamu:** Stärker punkt 1 i "Det som gör Cleamu svårt att kopiera": kompetensintyg som ersätter papperslistor. Intyget blir mer värt för en chef som ska visa att personalen kan utrustningen, och momenten hör till en manualversion precis som resten av kursen.

**Svårighet:** Medel. Superanvändare är en ny roll per enhet, och kursen, intyget, matrisen och PDF:erna behöver ändras. Utan inloggning är signaturen bara ett namn som någon skriver. Det räcker i demon men inte i en pilot.

**MDR- och integritetsrisk:** Låg. Namnet på den som signerade sparas utöver dagens namn och avdelning. Momenten gäller apparaten och aldrig vård av en patient, och de väljs ur manualen i stället för att skrivas fritt.

**Status:** Föreslagen

### 4. Säkerhetsmeddelanden på enhetens sida

**Problem:** Tillverkaren skickar ut ett säkerhetsmeddelande (FSN) när en produkt behöver rättas eller användas på ett annat sätt. Meddelandet når vårdgivaren, men inte alltid vårdpersonalen som står vid apparaten. Då kan Cleamu visa ett korrekt citat ur en manual som tillverkaren har varnat för, utan att det syns.

**Belägg:**
- Många vårdgivare saknar rutiner och system för att sprida säkerhetsmeddelanden till de användare som berörs, enligt Riksrevisionens intervjuer ([RiR 2024:23](https://data.riksdagen.se/dokument/HCB523.html), s. 49).
- Information från tillverkare och myndigheter ska finnas tillgänglig för personalen ([HSLF-FS 2021:52](https://lagen.nu/hslf-fs/2021:52), 2 kap. 2 § punkt 5).
- Norges läkemedelsmyndighet räknar säkerhetsmeddelandet som en del av bruksanvisningen. Den som tar emot det ansvarar för att alla berörda får det ([DMP](https://dmp.no/en/medical-devices/for-helsetjenesten/korrigerende-sikkerhetstiltak-pa-utstyr-i-helsetjenesten)).

**Förslag:** MT lägger in tillverkarens meddelande som PDF och kopplar det till enheten, på samma sätt som en manual. Enhetens sida och svaren om enheten får en banderoll som öppnar meddelandet i tillverkarens egen text. MT avslutar banderollen när apparaten är åtgärdad eller manualen är utbytt, och loggen visar när den fanns.

**Passar Cleamu:** Stärker punkt 3 i "Det som gör Cleamu svårt att kopiera", spårbarhet: personalen ser vad som gäller nu, inte bara vad manualen sa när den skrevs. Det här är inte tillverkarportalen, som ska vänta. MT lägger in meddelandena, så det behövs inga nya behörigheter eller avtal. Idén fanns i `research_notes/Lotsa förbättringar 2026-11-22.md` (förbättring 3), men utan uppgiften från Riksrevisionen.

**Svårighet:** Medel. Uppladdning, sidvisning och banderoller finns. Nytt är en dokumenttyp till, och att meddelandet ska synas i chatten, larmläget och nattläget. Bygg det efter "En manual för flera enheter" i `BACKLOG.md`, så att ett meddelande kan gälla flera enheter.

**MDR- och integritetsrisk:** Låg. Cleamu visar tillverkarens text och bedömer aldrig risken. Banderollen ska säga att bara meddelanden som MT har lagt in visas, så att ingen tror att listan är komplett. Inget hämtas från externa tjänster.

**Status:** Föreslagen

## Beslutade

Inga än.

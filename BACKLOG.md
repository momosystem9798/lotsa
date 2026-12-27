# Backlog

Det här är listan som de automatiska byggkörningarna arbetar från (se "Automatiska körningar" i `CLAUDE.md`). **Ägaren bestämmer vad som står här och i vilken ordning.** Byggkörningen tar den översta punkten under "Att bygga" som inte är påbörjad.

Statusar: `[ ]` att bygga · `[~]` påbörjad (med länk till pull request) · `[x]` klar (flyttas till "Klart" med länk).

## Att bygga (i prioritetsordning)

1. [~] **Uppladdning av flera manualer på en gång** ([pull request 11](https://github.com/momosystem9798/lotsa/pull/11)). Välj flera PDF:er, se förlopp per fil och koppla varje manual till en apparat. Felhantering när OCR eller tolkning misslyckas: ett fel i en fil stoppar inte de andra. *Klart när:* minst fem PDF:er kan laddas upp i en omgång, varav en trasig, och de andra hamnar rätt.
2. [~] **Prestanda med stora manualer** ([pull request 12](https://github.com/momosystem9798/lotsa/pull/12)). Mät och förbättra laddning och sökning med manualer på 300–500 sidor. *Klart när:* mätvärden före och efter står i ANDRINGSLOGG.md och appen går att använda i mobilen medan en stor manual läses in.
3. [~] **Engelska, del 1: språkval och demon** ([pull request 13](https://github.com/momosystem9798/lotsa/pull/13)). Välj svenska eller engelska i appen. Valet sparas per person, och första gången följer det webbläsarens språk (svenska om språket inte stöds). Flytta texterna till en språkfil per språk, så att fler språk kan läggas till utan att ändra vyerna. Översätt menyn, startsidan, demon och Om-sidan. Den engelska demon behöver en påhittad manual på engelska, eftersom svaren är ordagranna citat. Länken `#demo-en` startar demon på engelska. Ska vara klar före Techarena 3 februari 2027. *Klart när:* hela demon går att köra på engelska utan ett svenskt ord.
4. [ ] **Engelska, del 2: resten av appen.** Alla övriga vyer, dialoger, felmeddelanden, PDF:er (snabbkort, etiketter, intyg, rapport) och mejl. Manualens text visas alltid på manualens eget språk och översätts aldrig. Frågor på engelska ska hitta rätt i en svensk manual och tvärtom. *Klart när:* ett test går igenom alla vyer på engelska och inte hittar någon text som saknar översättning.
5. [ ] **Tillgänglighetsgranskning (WCAG 2.1 AA).** Kontrast, tangentbordsnavigering, fokusmarkering, etiketter för skärmläsare och respekt för "reducerad rörelse". Rätta det som hittas, på båda språken.
6. [ ] **Påminnelser om kompetensintyg.** Visa i appen för personal och MT när ett intyg går ut inom 30 dagar eller blir ogiltigt efter en ny manualversion. Inga e-postutskick ännu.

## Vänta med (beslutat av ägaren 2026-12-27)

Målet nu är en MVP. De här byggs inte förrän ägaren säger till.

- **Tillverkarportal**: tillverkare som själva laddar upp manualer och säkerhetsmeddelanden. Kräver beslut om behörigheter och affärsmodell.
- **Gemensam lagring (backend)** för fristående läge, så att kollegor delar data. Behövs före en riktig pilot. Kräver beslut om var data ska lagras.
- **Fler språk** än svenska och engelska.

## Klart

- Mobilgenomgång ([pull request 8](https://github.com/momosystem9798/lotsa/pull/8)).
- Länk som startar demon direkt, `#demo` ([pull request 7](https://github.com/momosystem9798/lotsa/pull/7)).
- Demoläge inför Techarena ([pull request 6](https://github.com/momosystem9798/lotsa/pull/6)).
- Steg 1–5 i `feature/cleamu-plattform` (pull request 5): namnbyte till Cleamu, apparatkörkort, Värderapport, fotografera displayen och felanmälan till MT.

# Backlog

Det här är listan som de automatiska byggkörningarna arbetar från (se "Automatiska körningar" i `CLAUDE.md`). **Ägaren bestämmer vad som står här och i vilken ordning.** Byggkörningen tar den översta punkten under "Att bygga" som inte är påbörjad.

Statusar: `[ ]` att bygga · `[~]` påbörjad (med länk till pull request) · `[x]` klar (flyttas till "Klart" med länk).

## Att bygga (i prioritetsordning)

1. [~] **Demoläge inför Techarena (3–4 februari 2027).** En guidad demo på cirka 3 minuter med en påhittad avdelning: fråga om ett larm, fotografera displayen, felanmälan, kompetensmatris och Värderapport. Ska gå att starta med en knapp och fungera utan API-nyckel (förinspelade svar). Tydligt märkt som demo. Väntar på godkännande i [pull request 6](https://github.com/momosystem9798/lotsa/pull/6).
2. [ ] **Mobilgenomgång.** Gå igenom alla vyer i 360–430 px bredd. Stora tryckytor (minst 44 px), inget som hamnar utanför skärmen, snabbt att använda med en hand. Rätta det som hittas och lägg till skärmbildstester i mobilbredd.
3. [ ] **Tillgänglighetsgranskning (WCAG 2.1 AA).** Kontrast, tangentbordsnavigering, fokusmarkering, etiketter för skärmläsare och respekt för "reducerad rörelse". Rätta det som hittas.
4. [ ] **Påminnelser om kompetensintyg.** Visa i appen för personal och MT när ett intyg går ut inom 30 dagar eller blir ogiltigt efter en ny manualversion. Inga e-postutskick ännu.
5. [ ] **Uppladdning av flera manualer på en gång.** Välj flera PDF:er, se förlopp per fil och koppla varje manual till en apparat. Felhantering när OCR eller tolkning misslyckas.
6. [ ] **Prestanda med stora manualer.** Mät och förbättra laddning och sökning med manualer på 300–500 sidor. Skriv resultatet i ANDRINGSLOGG.md.

## Behöver beslut av ägaren innan bygge

- **Engelsk version av gränssnittet** (internationell ambition). Vilka delar och när?
- **Tillverkarportal**: tillverkare som själva laddar upp manualer och säkerhetsmeddelanden. Kräver beslut om behörigheter och affärsmodell.
- **Gemensam backend** för fristående läge, så att kollegor delar data. Kräver beslut om var data ska lagras.

## Klart

- Steg 1–5 i `feature/cleamu-plattform` (pull request 5): namnbyte till Cleamu, apparatkörkort, Värderapport, fotografera displayen och felanmälan till MT.

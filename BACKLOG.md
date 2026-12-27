# Backlog

Det här är listan som de automatiska byggkörningarna arbetar från (se "Automatiska körningar" i `CLAUDE.md`). **Ägaren bestämmer vad som står här och i vilken ordning.** Byggkörningen tar den översta punkten under "Att bygga" som inte är påbörjad.

Statusar: `[ ]` att bygga · `[~]` påbörjad (med länk till pull request) · `[x]` klar (flyttas till "Klart" med länk).

## Att bygga (i prioritetsordning)

1. [~] **Engelska, del 2: resten av appen** ([pull request 15](https://github.com/momosystem9798/lotsa/pull/15)). Alla övriga vyer, dialoger, felmeddelanden, PDF:er (snabbkort, etiketter, intyg, rapport) och mejl. Manualens text visas alltid på manualens eget språk och översätts aldrig. Frågor på engelska ska hitta rätt i en svensk manual och tvärtom. *Klart när:* ett test går igenom alla vyer på engelska och inte hittar någon text som saknar översättning.
2. [~] **En manual för flera enheter** (byggs i grenen `auto/2026-12-27-manual-flera-enheter`). Samma manual ska kunna gälla flera enheter i biblioteket, till exempel fem likadana pumpar, och bara laddas upp en gång. Vid uppladdning föreslår appen alla enheter av samma modell, och ansvarig väljer vilka. En ny version ersätter den gamla på alla enheterna, och berörda kompetensintyg blir ogiltiga som i dag. Manualer som redan är sparade ska fungera som förut. *Klart när:* en manual kan kopplas till flera enheter, ny version slår igenom på alla och en enhet kan kopplas bort utan att de andra påverkas.
3. [ ] **Tillgänglighetsgranskning (WCAG 2.1 AA).** Kontrast, tangentbordsnavigering, fokusmarkering, etiketter för skärmläsare och respekt för "reducerad rörelse". Rätta det som hittas, på båda språken.
4. [ ] **Påminnelser om kompetensintyg.** Visa i appen för personal och MT när ett intyg går ut inom 30 dagar eller blir ogiltigt efter en ny manualversion. Inga e-postutskick ännu.

## Vänta med (beslutat av ägaren 2026-12-27)

Målet nu är en MVP. De här byggs inte förrän ägaren säger till.

- **Tillverkarportal**: tillverkare som själva laddar upp manualer och säkerhetsmeddelanden. Kräver beslut om behörigheter och affärsmodell.
- **Gemensam lagring (backend)** för fristående läge, så att kollegor delar data. Behövs före en riktig pilot. Kräver beslut om var data ska lagras.
- **Fler språk** än svenska och engelska.

## Klart

- Engelska, del 1: språkval och demon ([pull request 13](https://github.com/momosystem9798/lotsa/pull/13)).
- Prestanda med stora manualer ([pull request 12](https://github.com/momosystem9798/lotsa/pull/12)).
- Uppladdning av flera manualer på en gång ([pull request 11](https://github.com/momosystem9798/lotsa/pull/11)).
- Mobilgenomgång ([pull request 8](https://github.com/momosystem9798/lotsa/pull/8)).
- Länk som startar demon direkt, `#demo` ([pull request 7](https://github.com/momosystem9798/lotsa/pull/7)).
- Demoläge inför Techarena ([pull request 6](https://github.com/momosystem9798/lotsa/pull/6)).
- Steg 1–5 i `feature/cleamu-plattform` (pull request 5): namnbyte till Cleamu, apparatkörkort, Värderapport, fotografera displayen och felanmälan till MT.

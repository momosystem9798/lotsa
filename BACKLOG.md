# Backlog

Det här är listan som de automatiska byggkörningarna arbetar från (se "Automatiska körningar" i `CLAUDE.md`). **Ägaren bestämmer vad som står här och i vilken ordning.** Byggkörningen tar den översta punkten under "Att bygga" som inte är påbörjad.

Statusar: `[ ]` att bygga · `[~]` påbörjad (med länk till pull request) · `[x]` klar (flyttas till "Klart" med länk).

## Att bygga (i prioritetsordning)

1. [ ] **En kurs för alla enheter med samma manual.** Apparatkörkortet och kompetensintyget ska höra till manualen i stället för till varje enhet, så att den som använder fem likadana pumpar gör provet en gång. Intyget gäller alla enheter som har manualen, även en som kopplas till senare. Enheter med egen manual har egen kurs som i dag. Kompetensmatrisen, påminnelserna och PDF:en visar en rad per manual. Kurser och intyg som redan är sparade ska fortsätta att gälla. *Klart när:* ett godkänt prov ger ett intyg som syns på alla enheter med manualen, en ny version gör det ogiltigt på alla, och en enhet som kopplas bort inte längre omfattas.

## Vänta med (beslutat av ägaren 2026-12-27)

Målet nu är en MVP. De här byggs inte förrän ägaren säger till.

- **Tillverkarportal**: tillverkare som själva laddar upp manualer och säkerhetsmeddelanden. Kräver beslut om behörigheter och affärsmodell.
- **Gemensam lagring (backend)** för fristående läge, så att kollegor delar data. Behövs före en riktig pilot. Kräver beslut om var data ska lagras.
- **Fler språk** än svenska och engelska.

## Klart

- En manual för flera enheter ([pull request 19](https://github.com/momosystem9798/lotsa/pull/19)).
- Påminnelser om kompetensintyg ([pull request 18](https://github.com/momosystem9798/lotsa/pull/18)).
- Tillgänglighetsgranskning, WCAG 2.1 AA ([pull request 16](https://github.com/momosystem9798/lotsa/pull/16)).
- Engelska, del 2: resten av appen ([pull request 15](https://github.com/momosystem9798/lotsa/pull/15)).
- Engelska, del 1: språkval och demon ([pull request 13](https://github.com/momosystem9798/lotsa/pull/13)).
- Prestanda med stora manualer ([pull request 12](https://github.com/momosystem9798/lotsa/pull/12)).
- Uppladdning av flera manualer på en gång ([pull request 11](https://github.com/momosystem9798/lotsa/pull/11)).
- Mobilgenomgång ([pull request 8](https://github.com/momosystem9798/lotsa/pull/8)).
- Länk som startar demon direkt, `#demo` ([pull request 7](https://github.com/momosystem9798/lotsa/pull/7)).
- Demoläge inför Techarena ([pull request 6](https://github.com/momosystem9798/lotsa/pull/6)).
- Steg 1–5 i `feature/cleamu-plattform` (pull request 5): namnbyte till Cleamu, apparatkörkort, Värderapport, fotografera displayen och felanmälan till MT.

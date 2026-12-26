# Cleamu – vision och riktning

Den här filen styr vad som byggs. Den läses av alla, och särskilt av de automatiska Claude-körningarna (se "Automatiska körningar" i `CLAUDE.md`) varje gång de startar. Bara ägaren ändrar den.

## Vad Cleamu är

Cleamu är ett tekniskt användarstöd för medicinteknisk utrustning på sjukhus. Personalen får svar ur tillverkarens egen bruksanvisning, med källa (manual, version, sida och avsnitt). Svaret är alltid manualens egen text, aldrig AI-skriven text.

## Vart vi är på väg

Från "sök i manualen" till **sjukhusets kunskapssystem för all utrustning**. Det ska vara den plats där personal lär sig, hittar svar och felanmäler, och där MT och chefer ser vad som händer med utrustningen.

## Vem vi bygger för

| Grupp | Behov | Vad de bryr sig om |
| --- | --- | --- |
| Vårdpersonal (sjuksköterskor, undersköterskor, nyanställda, vikarier) | Snabba, säkra svar vid apparaten, ofta stressat och i mobilen | Få steg, tydligt språk, fungerar med handskar och i nattläge |
| MT-avdelningen (medicinteknik) | Färre onödiga ärenden, bättre felanmälningar, kontroll över manualversioner | Tid, spårbarhet, att personalen kan utrustningen |
| Verksamhetschefer | Bevis på att personalen har kompetens, och vad det sparar | Kompetensintyg, rapporter, krav från Socialstyrelsen och IVO |

**Köparen är oftast MT-chefen eller verksamhetschefen.** Funktioner som ger dem underlag (rapporter, kompetensmatris, spårbarhet) väger tungt.

## Det som gör Cleamu svårt att kopiera

1. Kompetensintyg per apparat (apparatkörkort) som ersätter papperslistor.
2. Data om vad personalen faktiskt frågar om och felanmäler, som visar var utbildning eller utrustning brister.
3. Spårbarhet: varje svar och varje intyg är kopplat till en viss manualversion.
4. På sikt: tillverkare som själva lägger upp manualer och säkerhetsmeddelanden.

## Gränser som aldrig får passeras

- **Inga kliniska råd.** Ingen diagnos, behandling, dosering, tolkning av patientvärden eller kliniskt beslutsstöd. Sådant kan göra Cleamu till en medicinteknisk produkt enligt MDR. Använd orden "tekniskt användarstöd", "kompetensintyg" och "felanmälan".
- **Ingen patientdata** någonstans: inte i frågor, ärenden, foton, loggar eller exempeldata.
- **Manualen är enda källan.** AI väljer bara ut manualens egna rader. Står svaret inte i manualen säger appen det och hänvisar till MT.
- **Inga riktiga API-nycklar eller hemligheter** i repot.
- **Ingen integration som skickar data till nya externa tjänster** utan att ägaren först har sagt ja.

## Prioriteringar just nu (vintern 2026–2027)

1. En stabil, imponerande demo inför Techarena 3–4 februari 2027 och Sting-ansökan i augusti 2027.
2. Det som MT och chefer skulle betala för: kompetensintyg, rapporter och felanmälan, välputsat och pålitligt.
3. Mobil, tillgänglighet och prestanda: appen används vid apparaten, ofta i telefonen.
4. Hellre färre funktioner som fungerar riktigt bra än många halvfärdiga.

## Hur nya idéer bedöms

Ett förslag passar Cleamu om det:
- löser ett verkligt problem för någon av grupperna ovan, gärna med en källa som visar att problemet finns,
- stärker något i "Det som gör Cleamu svårt att kopiera",
- håller sig innanför gränserna ovan,
- går att bygga i små steg och testa i prototypen.

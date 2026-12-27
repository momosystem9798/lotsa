/* ===== Cleamu: gränssnittets texter på svenska =====
   Varje språk har en egen fil, src/lang/<kod>.js, med samma nycklar. Koden hämtar en text med T('avsnitt.nyckel', { värden })
   (01-util.js). Svenskan är grunden och läses in först.
   - {namn} i texten byts mot ett värde. {brand} är appens namn och {n} ett tal.
   - { one: '…', other: '…' } är en text som böjs efter talet n. Språk med fler former än två har fler, se Intl.PluralRules.
   - Skriv hela meningar. Ordföljden skiljer mellan språk, så en mening får inte sättas ihop av flera nycklar i koden.
   - Manualens text, exempeldatan (src/demo.js och src/demo-<kod>.js) och prompterna till AI:n ligger inte här.
   Så läggs ett språk till: README, avsnittet Språk. Testet sprak-enhet jämför filerna med varandra och med koden. */
const LANGS = {};
LANGS.sv = {
  name: 'Svenska',
  locale: 'sv-SE',
  switchTo: 'Byt till svenska',
  /* Ord och knappar som används på flera ställen */
  common: {
    close: 'Stäng',
    cancel: 'Avbryt',
    save: 'Spara',
    remove: 'Ta bort',
    edit: 'Ändra',
    retry: 'Försök igen',
    back: 'Tillbaka',
    next: 'Nästa',
    done: 'Klar',
    yes: 'Ja',
    no: 'Nej',
    show: 'Visa',
    copied: 'Kopierat',
    and: 'och',
    more: 'Mer',
    device: 'Enhet',
    equipment: 'Utrustning',
    dept: 'Avdelning',
    manual: 'Manual',
    maker: 'Tillverkare',
    model: 'Modell',
    name: 'Namn',
    alarm: 'Larm',
    alarmCode: 'Larmkod',
    question: 'Fråga',
    questions: 'Frågor',
    type: 'Typ',
    missing: 'Saknas',
    sample: 'Exempel',
    sampleData: 'Exempeldata',
    allDevices: 'Alla enheter',
    allDepts: 'Alla avdelningar',
    unknownDevice: 'Okänd enhet',
    mtOnCall: 'MT-jour',
    page: 'Sida',
    pageN: 'Sida {page}',
    licence: 'Apparatkörkort',
    nightMode: 'Nattläge',
    quickCard: 'Snabbkort',
    pnrText: 'Texten ser ut att innehålla ett personnummer. Ta bort det.',
    ocr: 'OCR',
    copyTitle: 'Kopiera texten',
    copyHelp: 'Automatisk kopiering tilläts inte här. Markera texten och kopiera den.'
  },
  /* Datum och tid */
  time: {
    today: 'i dag {time}',
    yesterday: 'i går {time}',
    daysAgo: '{n} dagar sedan, {time}',
    ageUnknown: 'okänd ålder',
    ageNew: 'under en månad',
    nYears: { one: '{n} år', other: '{n} år' },
    nMonths: { one: '{n} mån', other: '{n} mån' },
    months: ['jan', 'feb', 'mar', 'apr', 'maj', 'jun', 'jul', 'aug', 'sep', 'okt', 'nov', 'dec'],
    monthsLong: ['januari', 'februari', 'mars', 'april', 'maj', 'juni', 'juli', 'augusti', 'september', 'oktober', 'november', 'december']
  },
  /* Menyn, ramen runt sidorna och API-nyckeln (10-app.js) */
  nav: {
    ask: 'Fråga',
    worksAnyway: 'Manualer, larmkoder och snabbkort fungerar ändå.',
    language: 'Språk',
    nowIn: 'Appen visas nu på svenska.',
    title: '{brand} – tekniskt användarstöd för medicinteknisk utrustning',
    description: '{brand} är ett tekniskt användarstöd för vårdpersonal. Svaren kommer ur tillverkarens bruksanvisning, med sidhänvisning.',
    menu: 'Meny',
    mainMenu: 'Huvudmeny',
    quickMenu: 'Snabbmeny',
    toHome: '{brand}, till startsidan',
    tagline: 'Manualen som svarar',
    role: 'Roll',
    staff: 'Personal',
    admin: 'Ansvarig',
    demo: 'Demo, 3 minuter',
    viewAs: 'Visa appen som',
    tour: 'Rundtur',
    startTour: 'Starta rundturen',
    inDemo: 'Demo med påhittad avdelning och påhittade uppgifter. Inget sparas.',
    slow: 'Lagringen svarar inte ännu. Exempeldatan visas, men sparade manualer och tips kan saknas tills den svarar.',
    noStore: 'Den här visningen har ingen lagring. Det du lägger till finns kvar tills sidan stängs.',
    readOnly: 'Skrivskyddad visning. Det du lägger till finns kvar tills sidan stängs.',
    addKey: 'Lägg in nyckel',
    notNow: 'Inte nu',
    keyTitle: 'API-nyckel för AI-svar',
    keyInfo: 'Utanför Claude hämtar {brand} sina AI-svar direkt från Anthropic API. Skapa en nyckel i Claude Console (console.anthropic.com) och klistra in den här.',
    keyWhere: 'Nyckeln sparas bara i den här webbläsaren och skickas bara till Anthropic. Varje person och dator behöver en egen. Använd en nyckel med en låg kostnadsgräns och lägg inte in den på delade datorer.',
    key: 'API-nyckel',
    keyRemove: 'Ta bort nyckeln',
    keyEmpty: 'Klistra in nyckeln först.',
    keyWrong: 'Det ser inte ut som en API-nyckel från Anthropic. Den börjar med sk-ant-.',
    keyNotSaved: 'Nyckeln kunde inte sparas i den här webbläsaren.',
    keySaved: 'Nyckeln är sparad. AI-svar är påslagna.',
    keyGone: 'Nyckeln är borttagen.',
    nowAdmin: 'Du ser nu appen som ansvarig.',
    nowStaff: 'Du ser nu appen som personal.',
    pages: {
      hem: 'Hem',
      enheter: 'Utrustning',
      fraga: 'Fråga manualerna',
      larm: 'Larmkod',
      natt: 'Nattläge',
      korkort: 'Apparatkörkort',
      oversikt: 'Översikt',
      rapport: 'Värderapport',
      arenden: 'Ärenden',
      granska: 'Granska',
      kompetens: 'Kompetens',
      manualer: 'Manualer',
      logg: 'Logg',
      installningar: 'Inställningar',
      om: 'Om {brand}'
    }
  },
  /* Om-sidan (09-about-tour.js) */
  about: {
    exQuote: '”{alarm} (hög prioritet)”',
    exAlarm: 'E-23 OCKLUSION NEDSTRÖMS',
    hours: { one: '{n} timme', other: '{n} timmar' },
    heroTitle: 'Rätt handgrepp, direkt ur manualen',
    lead: 'Klockan tre på natten finns ingen att ringa. {brand} är ett tekniskt användarstöd för medicinteknisk utrustning. Det visar hur utrustningen startas, vad larmet betyder och hur den rengörs, och alltid sidan i tillverkarens bruksanvisning som svaret bygger på.',
    startDemo: 'Starta demon, 3 minuter',
    openApp: 'Öppna appen',
    exQ: 'Pumpen visar E-23. Vad gör jag?',
    exCause: 'Stopp i slangen mellan pumpen och patienten.',
    exStopped: 'Infusionen har stoppats.',
    exStep1: 'Tryck på TYSTA LARM.',
    exStep2: 'Följ slangen och kontrollera klämmor, kranar och veck.',
    exStep3: 'Åtgärda hindret och tryck på START.',
    exWhere: 'Sida 7, 5.1 Larmkoder',
    exChecked: 'Citat kontrollerat',
    problem: 'Problemet',
    p1Title: 'Lappar på maskinerna',
    p1Text: 'Handskrivna lathundar tejpas upp, blir gamla och stämmer till slut inte med gällande bruksanvisning.',
    p2Title: 'Funktioner som inte används',
    p2Text: 'Utrustningen kan mer än personalen hinner lära sig. Manualen ligger i en pärm eller långt ner på intranätet.',
    p3Title: 'Ingen att fråga på natten',
    p3Text: 'Medicinteknik och tillverkarens support har stängt. Larmet går ändå, och patienten väntar.',
    how: 'Så fungerar det',
    h1Title: 'Ladda upp manualen',
    h1Text: 'Tillverkarens PDF kopplas till enhet, avdelning och version. Skannade sidor tolkas med OCR.',
    h2Title: 'Fråga eller skriv larmkoden',
    h2Text: 'I mobilen, på surfplattan eller via QR-koden på enheten. Nattläget har stora knappar.',
    h3Title: 'Svar på svenska med källa',
    h3Text: 'Numrerade steg, sida och avsnitt. Citatet kontrolleras ordagrant mot manualtexten.',
    h4Title: 'Ansvariga ser behoven',
    h4Text: 'Vanligaste frågorna, kunskapsluckor och gamla manualer samlas i en översikt.',
    benefit: 'Nyttan',
    b1Text: 'uppskattad sparad tid per månad på fem enheter, när varje svar sparar {min} minuters letande',
    b2Text: 'av frågorna besvarade direkt ur manualen, utan samtal till MT eller kollega',
    b3Text: 'av frågorna ställs mellan 22 och 06, när ingen annan svarar',
    b4Text: 'Siffrorna kommer från appens påhittade exempeldata och visar hur nyttan redovisas för en verksamhet. De är inte uppmätta resultat.',
    safety: 'Säkerhet och regelefterlevnad',
    s1Title: 'Inga patientuppgifter',
    s1Text: 'Skriv aldrig patientuppgifter i {brand}. Appen kontrollerar fritextfält och stoppar text som ser ut att innehålla personnummer innan den sparas eller skickas till AI.',
    s2Title: 'Bara manualen som källa',
    s2Text: 'Svaret är tillverkarens egen text ur bruksanvisningen, ordagrant. AI:n väljer bara ut avsnittet och skriver aldrig något själv. Hittas inget avsnitt visas inget svar, bara sökträffar och kontakt till MT.',
    s3Title: 'Källhänvisning',
    s3Text: 'Varje utdrag anger manual, version och sida och öppnar sidan i manualen. AI:n kan bara peka på rader som finns i manualen.',
    s4Title: 'Inga kliniska bedömningar',
    s4Text: 'Frågor om dosering och patientinställningar får ett fast besked som hänvisar till ordination och lokala rutiner.',
    s5Title: 'Hänvisning till medicinteknik',
    s5Text: 'Vid fel som kan påverka patientsäkerheten visas ”Kontakta medicinteknik” med numret till MT-jouren.',
    s6Title: 'Versionshantering',
    s6Text: 'Varje svar visar manualens version. Gamla manualer flaggas, och larmregister och snabbkort nollställs när en ny version laddas upp.',
    s7Title: 'Mänsklig granskning',
    s7Text: 'Lokala tips visas först när en ansvarig har godkänt dem. AI-skapade snabbkort är utkast tills de har granskats, och kan först då skrivas ut.',
    s8Title: 'Spårbarhet',
    s8Text: 'Händelseloggen visar vad som ändrats och när. Frågeloggen är anonym och sparar aldrig vem som frågade.',
    features: 'Funktioner',
    f1Title: 'Fråga manualen',
    f1Text: 'Per enhet eller över alla. Svaret är avsnittet ur manualen, ordagrant.',
    f2Title: 'Larmkodsläge',
    f2Text: 'Betydelse, orsak och åtgärd direkt ur larmregistret.',
    f3Title: 'Fotografera displayen',
    f3Text: 'Läser av tillverkare, modell och larmkod och öppnar rätt apparat. Bilden sparas aldrig.',
    f4Title: 'Källvisare',
    f4Text: 'Manualsidan visas med utdraget överstruket.',
    f5Title: 'Steg för steg',
    f5Text: 'Granskade snabbkort och larmkort, ett handgrepp i taget med stor text.',
    f6Text: 'Stora knappar, dämpat ljus och tre genvägar.',
    f7Text: 'Ersätter de tejpade lapparna och skrivs ut med QR-kod.',
    f8Title: 'Lokala tips',
    f8Text: 'Från personalen, tydligt märkta och godkända av ansvarig.',
    f9Text: 'Korta kurser ur manualen med prov och kompetensintyg som PDF. Granskas av ansvarig.',
    f10Title: 'Felanmälan till MT',
    f10Text: 'Förifylld med enhet, larmkod och det som redan har provats. MT följer ärendet i en ärendekö med status och kommentarer.',
    f11Text: 'Frågor, sparad tid, utbildningsbehov och manualer att se över.',
    f12Text: 'Lösta problem utan MT och uppskattad besparing per period, som PDF på en sida.',
    f13Title: 'Reservläge utan AI',
    f13Text: 'Snabbkort, larmregister och sökning fungerar ändå.',
    noteTitle: 'Det här är en demo',
    noteText: 'Enheter, tillverkare, manualer och statistik är påhittade. {brand} är en prototyp. Tjänsten är inte CE-märkt och inte validerad för kliniskt bruk. Inför skarp drift behövs regulatorisk bedömning, informationssäkerhetsgranskning och inloggning via vårdgivarens system.'
  },
  /* Rundturen och guidens ruta (09-about-tour.js) */
  tour: {
    progress: '{i} av {of}',
    omni: {
      title: 'Ett fält för allt',
      text: 'Sök en enhet, skriv en larmkod eller ställ en fråga. Svaren kommer bara ur tillverkarnas bruksanvisningar.'
    },
    devices: {
      title: 'Utrustningsbiblioteket',
      text: 'Alla enheter med sina manualer. Sök på namn eller filtrera per avdelning. Märkningen visar om en manual behöver ses över eller om en enhet har en öppen felanmälan.'
    },
    ask: {
      title: 'Fråga manualen',
      text: 'Svaret är avsnittet ur tillverkarens bruksanvisning, ordagrant, med de rader som besvarar frågan markerade. {brand} skriver aldrig egen text. Står det inte i manualen visas inget svar.'
    },
    source: {
      title: 'Källan går att kontrollera',
      text: 'Varje utdrag anger enhet, manual, version, sida och avsnitt. Ett tryck på utdraget öppnar manualsidan med stycket överstruket.'
    },
    alarm: {
      title: 'Larmkodsläge',
      text: 'Skriv koden från displayen och få manualens eget larmstycke direkt, med orsak och åtgärd som tillverkaren skrivit dem. Kräver felet tekniker visas numret till MT-jouren.'
    },
    card: {
      title: 'Snabbkort i stället för lappar',
      text: 'Uppstart, vanliga larm och rengöring med manualens egna rader. AI:n väljer bara ut raderna. Kortet granskas av en ansvarig och skrivs ut med QR-kod till enheten.'
    },
    night: {
      text: 'Stora knappar, dämpat ljus och tre genvägar. Uppstart och rengöring visas direkt från snabbkortet, utan väntan.'
    },
    review: {
      title: 'Ansvariga godkänner',
      text: 'Tips från personalen visas först när MT eller vårdenhetschef har godkänt dem. Här hamnar också flaggade svar och frågor som manualen inte kunde besvara. Felanmälningar till MT har en egen ärendekö.'
    },
    value: {
      title: 'Nyttan i siffror',
      text: 'Vad personalen frågar om, vilka enheter som kräver mest stöd, uppskattad sparad tid och när på dygnet behovet finns. Underlag för utbildning och inköp.'
    },
    versions: {
      title: 'Versionskontroll',
      text: 'Varje svar visar vilken manualversion det bygger på. Gamla manualer flaggas, och larmkoderna jämförs när en ny version laddas upp.'
    },
    end: {
      title: 'Det var rundturen',
      text: 'Prova själv: ställ en egen fråga, ladda upp en PDF som ansvarig eller skriv ut en QR-etikett. Den här sidan sammanfattar problemet, lösningen och säkerheten.'
    },
    needsSample: 'Rundturen använder exempeldatan. Slå på den under Inställningar.',
    stop: 'Avsluta',
    again: 'Kör igen'
  },
  /* Demon (15-demo.js) */
  demo: {
    question: 'Pumpen visar E-23. Vad gör jag?',
    start: {
      title: 'Ett pass på {dept}',
      text: 'Demon tar ungefär tre minuter och följer personalen från ett larm till verksamhetens siffror. Avdelningen, utrustningen, personalen och siffrorna är påhittade. Inget av det som visas sparas.'
    },
    ask: {
      title: 'Fråga om ett larm',
      text: 'En infusionspump larmar och visar E-23. Personalen frågar med egna ord. Svaret är tillverkarens egen text ur bruksanvisningen, ordagrant, med orsak och åtgärd.'
    },
    source: {
      text: 'Ett tryck öppnar sidan i manualen med stycket markerat. {brand} skriver aldrig egna råd. Står svaret inte i manualen säger appen det och hänvisar till medicinteknik (MT).'
    },
    solved: {
      title: 'Löst utan att ringa MT',
      text: 'Slangen hade ett veck. Personalen svarar Ja på frågan om problemet löstes. Svaret är anonymt och räknas i Värderapporten.'
    },
    photo: {
      text: 'Senare under passet visar pumpen ett larm som ingen känner igen. Personalen fotograferar displayen. Appen påminner om att inga patientuppgifter får synas, och bilden sparas aldrig.'
    },
    read: {
      title: 'Appen läser av bilden',
      text: 'Tillverkare, modell och larmkod läses av, och rätt apparat hittas i biblioteket. Personalen ser alltid vad som lästes av och kan rätta det. I demon är avläsningen förberedd, annars gör AI:n den.'
    },
    tech: {
      title: 'Det här larmet kräver en tekniker',
      text: 'Enligt manualen är E-90 till E-99 tekniska fel. Pumpen ska tas ur drift och MT kontaktas. Numret till MT-jouren och knappen för felanmälan finns på larmkortet.'
    },
    form: {
      title: 'Felanmälan är nästan ifylld',
      text: 'Enheten, inventarienumret, larmkoden och en beskrivning följer med. Personalen kryssar i vad som är gjort och hur bråttom det är. Text som ser ut att innehålla ett personnummer stoppas.'
    },
    queue: {
      title: 'MT får ärendet i sin kö',
      text: 'MT ser vad som har hänt, vad som är gjort och hur bråttom det är. När MT ändrar status ser personalen det på enhetens sida.'
    },
    comp: {
      title: 'Vem kan utrustningen?',
      text: 'Personalen går korta kurser ur manualen och får kompetensintyg. Matrisen visar vem på {dept} som har ett giltigt intyg. När en ny version av manualen kommer behöver kursen göras om.'
    },
    value: {
      title: 'Värdet i siffror',
      text: 'Värderapporten visar hur många problem som löstes utan MT och vad det motsvarar i tid och pengar. Den går att ladda ner som PDF på en sida. Siffrorna här är påhittade exempel, inte uppmätta resultat.'
    },
    end: {
      title: 'Det var demon',
      text: 'Från larm till svar, felanmälan och uppföljning, med tillverkarens manual som enda källa. Tryck på Klar för att prova själv, eller kör demon igen.'
    },
    starting: 'Appen startar. Försök igen om en stund.',
    reading: 'Manualer läses in. Starta demon när det är klart.',
    aiBusy: 'AI:n arbetar fortfarande. Starta demon när den är klar.',
    saving: 'Appen sparar fortfarande. Försök igen om en stund.',
    label: 'Demo',
    badge: 'Demo med påhittade uppgifter'
  },
  /* Inställningar (07-admin.js) */
  settings: {
    orgDefault: 'Demosjukhuset'
  },
  /* Delar som flera sidor använder: svar, källvisare, larmkort, snabbkort (05-ui.js) */
  ui: {
    unread: { one: 'Texten i manualen för {names} kunde inte läsas in. Försök igen eller ladda om sidan.', other: 'Texten i manualerna för {names} kunde inte läsas in. Försök igen eller ladda om sidan.' },
    nMore: '{n} till',
    ifuIn: 'bruksanvisning',
    stepDone: 'Klart, nästa steg',
    noMt: 'Inget nummer till MT är inlagt. Följ avdelningens rutin.',
    noMtDev: 'Inget nummer till MT är inlagt för enheten. Följ avdelningens rutin.',
    alarmFoot: 'Kod, rubrik och prioritet ur larmregistret.',
    shouldCheck: 'bör kontrolleras',
    aiUnreviewed: 'tolkad av AI och inte granskad',
    stepsSub: '{device}, ur manualen sida {page}',
    ocrPage: 'OCR, maskinellt tolkad sida',
    ocrScan: 'OCR, maskinellt tolkad skannad sida',
    fromManual: 'Ur manualen, ordagrant',
    fromManualOcr: 'Ur manualen (sidor märkta OCR är tolkade maskinellt)',
    codeInText: 'Koden finns inte i larmregistret, men nämns i manualen. Här är manualens egen text.',
    codeInTextFor: 'Koden finns inte i larmregistret för {devices}, men nämns i manualen. Här är manualens egen text.',
    devPage: '{device}, sida {page}',
    pageIn: 'sida {page}',
    codeNotInDev: 'Koden {code} finns inte i manualen för {device}. Kontrollera att koden är rätt avläst.',
    codeNotInAny: 'Koden {code} finns inte i någon av manualerna. Kontrollera att koden är rätt avläst.',
    codeNotInRead: 'Koden {code} finns inte i någon av manualerna som gick att läsa in. Kontrollera att koden är rätt avläst.',
    insteadDev: 'Du får i stället de sidor i manualen som matchar frågan bäst, och du kan slå upp larmkoder.',
    insteadAll: 'Du får i stället de sidor i manualerna som matchar frågan bäst.',
    askAll: { one: 'Ställ en fråga så söker {brand} i manualen. Nämn gärna vilken utrustning det gäller.', other: 'Ställ en fråga så söker {brand} i alla {n} manualer. Nämn gärna vilken utrustning det gäller.' },
    earlierVer: 'tidigare version',
    replacedVer: '{version} (ersatt)',
    basedOn: 'Bygger på {docs}',
    searchedIn: { one: 'Sökte i {n} manual', other: 'Sökte i {n} manualer' },
    textOcr: 'Text ur tillverkarens bruksanvisning. Sidor märkta OCR är skannade och tolkade maskinellt, jämför med originalet.',
    textPlain: 'Text ur tillverkarens bruksanvisning, oförändrad.',
    pickedAuto: 'Urvalet av avsnitt är automatiskt. Öppna sidan för att läsa hela avsnittet.',
    searchSelf: { one: 'Sök själv i manualen ({n} sida med orden i frågan)', other: 'Sök själv i manualen ({n} sidor med orden i frågan)' },
    moreHits: 'Fler sökträffar i manualen ({n})',
    tipsForDev: { one: '{n} lokalt tips finns för enheten', other: '{n} lokala tips finns för enheten' },
    copyOcr: 'Text ur tillverkarens bruksanvisning. Sidor märkta OCR är tolkade maskinellt.',
    copyPlain: 'Text ur tillverkarens bruksanvisning. Urvalet av avsnitt är automatiskt.',
    reasons: {
      wrong: 'Stämmer inte med manualen',
      unclear: 'Otydligt eller ofullständigt',
      device: 'Fel enhet eller fel avsnitt',
      other: 'Annat'
    },
    excerpt: 'Utdrag',
    cats: {
      infusion: 'Infusion',
      monitor: 'Patientövervakning',
      suction: 'Sug',
      diathermy: 'Diatermi',
      ventilator: 'Ventilator',
      ecg: 'EKG',
      defib: 'Defibrillator',
      other: 'Övrigt'
    },
    kinds: {
      start: 'Uppstart',
      alarm: 'Larm och fel',
      clean: 'Rengöring',
      other: 'Övrigt'
    },
    notAll: 'Alla manualer är inte med',
    phi: 'Skriv aldrig namn, personnummer eller andra patientuppgifter. Svaren bygger på manualen och ersätter inte klinisk bedömning.',
    gone: 'Manualen finns inte längre.',
    ifu: 'Bruksanvisning',
    replaced: 'Manualen har bytts ut',
    replacedInfo: 'Svaret byggde på en tidigare version. Citatet markeras inte här. Ställ frågan igen.',
    old: 'Manualen är äldre än {n} månader. Kontrollera att det är gällande version.',
    quoteHere: 'Citatet står här',
    readByOcr: 'Tolkad med OCR',
    prevPage: 'Föregående sida',
    prev: 'Föregående',
    nextPage: 'Nästa sida',
    steps: 'Steg för steg',
    stepOf: 'Steg {i} av {of}',
    contactMt: 'Kontakta medicinteknik (MT)',
    support: 'Tillverkarens support',
    report: 'Anmäl till MT',
    fromPage: 'Ur manualen, sida {page}, ordagrant',
    noBlock: 'Larmstycket hittades inte i manualtexten. Öppna manualen på sidan {page} och läs där.',
    needsTech: 'Enligt larmregistret ska utrustningen tas ur drift eller kontrolleras av tekniker.',
    notVerified: 'Citatet kunde inte kontrolleras mot manualtexten. Läs sidan i manualen innan du agerar.',
    readPage: 'Läs i manualen, sida {page}',
    notInManual: 'Det står inte i manualen',
    ifRight: 'Stämmer koden: kontakta MT eller tillverkarens support.',
    onlyCode: 'Skriv bara larmkoden, inga personuppgifter.',
    lookingUp: 'Slår upp {code}',
    lookupStopped: 'Uppslaget avbröts.',
    shortcuts: {
      start: 'Hur startar jag?',
      startQ: 'Hur startar jag enheten och gör den klar för användning?',
      alarm: 'Larm eller fel',
      cleanQ: 'Hur rengör och desinfekterar jag enheten efter användning, och vilka medel får jag använda?'
    },
    askDevice: 'Fråga om enheten',
    yourQ: 'Din fråga',
    sendQ: 'Skicka frågan',
    noPatient: 'Skriv aldrig patientuppgifter.',
    askLead: 'Fråga om {device}. {brand} visar avsnittet ur bruksanvisningen som besvarar frågan, med sidhänvisning. Det ersätter inte klinisk bedömning.',
    examples: {
      clean: 'Hur rengör jag patientmonitorn mellan patienter?',
      vacuum: 'Sugen når inte fullt vakuum, vad kontrollerar jag?',
      check: 'Hur gör jag kontroll före användning på ventilatorn?'
    },
    olderThan: 'Manualen är äldre än {n} månader',
    ocrPageLong: 'Sidan är skannad och tolkad maskinellt (OCR). Jämför med originalsidan.',
    sameWarnings: 'Varningar i samma avsnitt av manualen',
    noManual: 'Det finns ingen manual att söka i',
    noneInPart: 'Inget utdrag i de sökta avsnitten av manualen besvarar frågan',
    noneFound: 'Inget utdrag i manualen besvarar frågan',
    noClinical: 'Ingen klinisk bedömning',
    replacedSince: 'Manualen har bytts ut sedan svaret gavs',
    replacedSinceInfo: 'Utdraget kommer från en tidigare version. Ställ frågan igen innan du agerar.',
    readOrCall: 'Läs i manualen eller kontakta MT eller tillverkarens support.',
    rightSec: 'Rätt avsnitt',
    wrongSec: 'Fel avsnitt',
    flagged: 'Flaggat',
    flagBtn: 'Flagga fel',
    copyEx: 'Kopiera utdraget',
    searching: 'Söker i manualen',
    hitsTitle: 'Sökträffar i manualen',
    notSent: 'Frågan skickades inte',
    notSentPnr: 'Texten ser ut att innehålla ett personnummer. Ta bort alla patientuppgifter och ställ frågan igen.',
    noAi: 'Sökning utan AI',
    bestPages: 'Här är de sidor i manualen som matchar frågan bäst.',
    noPages: 'Inga sidor i manualen matchar frågan.',
    wrong: 'Något gick fel.',
    patientQ: '(patientfråga, texten sparas inte)',
    lookingUpCode: 'Slår upp larmkoden',
    stopped: 'Frågan avbröts.',
    copyReplaced: 'VARNING: Manualen har bytts ut sedan utdraget hämtades.',
    copiedEx: 'Utdraget är kopierat',
    flagTitle: 'Flagga svaret som felaktigt',
    flagInfo: 'Frågan, svaret och manualversionen sparas så att en ansvarig kan granska. Inga uppgifter om dig sparas.',
    flagWhat: 'Vad är fel?',
    comment: 'Kommentar',
    flagPh: 'Beskriv kort vad som borde stå. Inga patientuppgifter.',
    flagSend: 'Flagga svaret',
    commentPnr: 'Kommentaren ser ut att innehålla ett personnummer. Ta bort det.',
    flagNotSaved: 'Flaggningen kunde inte sparas. Försök igen.',
    flagThanks: 'Tack. Svaret är flaggat för granskning.'
  },
  /* Lagringen (02-store.js) */
  store: {
    full: 'Lagringen är full. Ta bort äldre manualer eller data och försök igen.',
    readOnly: 'Den här visningen kan inte spara. Det du gör finns kvar tills sidan stängs.',
    onlyHereReport: 'Appen körs fristående, så siffrorna gäller bara det som har gjorts i den här webbläsaren. Frågor och ärenden från andra datorer syns inte här.',
    onlyHereQueue: 'Appen körs fristående, så kön finns bara i den här webbläsaren. Ärenden från andra datorer syns inte här.',
    onlyHereCourses: 'Appen körs fristående, så kurserna och intygen finns bara i den här webbläsaren. Intyg från andra datorer syns inte här.',
    ticket: {
      new: 'Ny',
      doing: 'Pågår',
      done: 'Klar'
    },
    noManual: 'Manual saknas',
    noIssued: 'Utgivningsdatum saknas',
    check: 'Bör kontrolleras',
    current: 'Aktuell',
    none: 'Ingen manual',
    noVersion: 'Version saknas',
    verIssued: '{version}, utgiven {date}',
    noText: 'Manualens text kunde inte läsas in. Försök igen eller ladda om sidan. Hjälper det inte behöver manualen laddas upp igen.'
  },
  /* Manualtexten (03-text.js) */
  text: {
    swedish: 'svenska',
    english: 'engelska',
    unknownLang: 'okänt språk',
    prioHigh: 'Hög prioritet',
    prioMedium: 'Medelhög prioritet',
    prioLow: 'Låg prioritet'
  },
  /* AI:n: fel och röstinmatning (04-ai.js) */
  ai: {
    needsKey: 'AI-svar är avstängda tills en API-nyckel för Claude läggs in.',
    notInView: 'AI-svar är inte tillgängliga i den här visningen.',
    notAllowed: 'AI-svar är inte tillåtna i den här visningen.',
    notHere: 'AI-svar är inte tillgängliga här.',
    noAnswer: 'AI-tjänsten svarade inte. Försök igen om en stund.',
    detail: '(Fel från tjänsten: {detail})',
    micNotAllowed: 'Röstinmatning är inte tillåten här. Skriv i stället.',
    micLang: 'Diktering på svenska stöds inte här. Tryck igen för att prova med webbläsarens språk.',
    micNone: 'Röstinmatning är inte tillgänglig här.',
    micFailed: 'Röstinmatningen kunde inte starta. Försök igen.',
    notAllowedLong: 'AI-svar är inte tillåtna i den här visningen. Du kan fortfarande söka i manualen, slå upp larmkoder och läsa snabbkort.',
    rateLimited: 'Det ställs för många frågor just nu, eller så är din användningsgräns nådd. Vänta en stund och försök igen.',
    session: 'Du behöver logga in i Claude igen för att få AI-svar.',
    refused: 'Frågan kunde inte besvaras. Formulera om den och försök igen.',
    tooLarge: 'Underlaget blev för stort. Välj en enhet eller ställ en snävare fråga.',
    badImage: 'Bilden kunde inte läsas. Prova en annan fil.',
    badJson: 'AI:n gav ett svar som inte gick att tolka. Försök igen.',
    noKey: 'AI-svar kräver en API-nyckel. Lägg in den under Inställningar eller via rutan högst upp.',
    badKey: 'API-nyckeln godtogs inte. Kontrollera den under Inställningar.',
    billing: 'API-kontot saknar krediter. Fyll på i Claude Console och försök igen.',
    offline: 'Kunde inte nå AI-tjänsten. Kontrollera internetanslutningen och försök igen.',
    sdk: 'AI-biblioteket kunde inte laddas. Kontrollera internetanslutningen och ladda om sidan.',
    localOffline: 'Den lokala AI:n svarar inte. Starta om {brand} och försök igen.',
    localError: 'Den lokala AI:n gav ett fel. Försök igen eller starta om {brand}.',
    unverified: 'AI:n pekade inte ut rader som finns i manualen, så inget utdrag visas.',
    localLoading: 'Den lokala AI:n startar fortfarande. Vänta en halv minut och försök igen.',
    noImages: 'Den här visningen kan inte skicka bilder till AI:n, så skannade sidor kan inte tolkas här.',
    noClinical: '{brand} gör inga kliniska bedömningar. Följ ordinationen, fråga ansvarig läkare och följ lokala rutiner.',
    noExcerpt: 'Inget utdrag i manualen besvarar frågan.',
    mic: 'Tala in'
  }
};

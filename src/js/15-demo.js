/* ===== Cleamu: demoläget =====
   En guidad demo på ungefär tre minuter: ett pass på en påhittad avdelning, från frågan om ett larm till
   Värderapporten. Den startas med en knapp och går utan AI. Svaren slås upp i exempelmanualen och avläsningen av
   bilden är förberedd (PHOTO_DEMOS i 13-photo.js).

   Demon körs i en sandlåda. S.sandbox stänger av den riktiga lagringen (02-store.js) och AI:n (04-ai.js), och minnet,
   de personliga valen och chattarna byts mot tomma. När demon är slut läggs allt tillbaka. Därför sparas inget som
   visas, och inget av det som redan finns i appen syns eller ändras. */
const SHOW = { keep: null, waiting: false };
const SHOW_DEV = 'flow300', SHOW_CODE = 'E-92', SHOW_TICKET = 'demo-felanmalan';
const SHOW_DEPT = (DEMO.devices.find(d => d.id === SHOW_DEV) || {}).dept || '';

/* Varje steg börjar från ett tomt minne och lägger själv till det som ska synas. Då blir det rätt även med Tillbaka
   och Kör igen. */
function showReset() {
  MEM = new Map();
  CHATS.clear();
  S.prefs.recents = [];
  Object.assign(UI, { devTab: {}, alarmDev: '', pendingAlarm: null, kompTab: 'intyg', kompDept: '', tk: { st: 'open', urg: '', dept: '', dev: '', q: '' } });
  Object.assign(REP, { days: 90, from: '', to: '', st: null, prev: null });
  applySettings();
}

/* ----- Det som ska synas i stegen ----- */
async function showQuestion(solved = 0) {
  const q = 'Pumpen visar E-23. Vad gör jag?', alarm = await lookupAlarm('E-23', SHOW_DEV);
  UI.devTab[SHOW_DEV] = 'fraga';
  chatOf(SHOW_DEV).msgs = [{ id: uid(), role: 'q', text: q },
    { id: uid(), role: 'a', key: SHOW_DEV, deviceId: SHOW_DEV, q, kind: 'alarm', state: 'alarm', code: 'E-23', alarm, fb: 0, solved, logP: Promise.resolve(null) }];
}
function showPhoto() {
  openPhoto();
  ACT.photoDemo({ dataset: { id: 'tekniskt' } });
}
async function showAlarm() {
  const i = $('#alCode');
  if (i) i.value = SHOW_CODE;
  await runAlarm(SHOW_CODE, SHOW_DEV, $('#alOut'));
}
/* Formuläret som personen har fyllt i det. Det skickas aldrig: ärendet i de följande stegen läggs in av showTicket. */
function showForm() {
  ACT.report($('#alOut [data-act="report"]'));
  $('#rpOos').checked = true;
  $$('.modal input[name="tried"]').forEach(x => { x.checked = true; });
}
async function showTicket() {
  const d = deviceById(SHOW_DEV), b = (await lookupAlarm(SHOW_CODE, SHOW_DEV)).results[0].block, now = Date.now();
  await addDoc('reports', { deviceId: d.id, serial: d.inventoryNo, dept: d.dept, code: SHOW_CODE, what: alarmWhat(SHOW_CODE, b.head, { source: 'larm', mt: true }),
    tried: [lookedUp(SHOW_CODE), ...b.steps], outOfService: true, urgency: 'today', source: 'larm', status: 'new', createdAt: now, updatedAt: now }, SHOW_TICKET);
}

/* ----- Stegen (se guiden i 09-about-tour.js) ----- */
const SHOW_STEPS = [
  { route: '#hem', sel: null, title: 'Ett pass på ' + SHOW_DEPT,
    text: `Demon tar ungefär tre minuter och följer personalen från ett larm till verksamhetens siffror. Avdelningen, utrustningen, personalen och siffrorna är påhittade. Inget av det som visas sparas.` },
  { route: `#enhet-${SHOW_DEV}`, pre: () => showQuestion(), sel: '#devPanel .alarm-card', title: 'Fråga om ett larm',
    text: 'En infusionspump larmar och visar E-23. Personalen frågar med egna ord. Svaret är tillverkarens egen text ur bruksanvisningen, ordagrant, med orsak och åtgärd.' },
  { route: `#enhet-${SHOW_DEV}`, pre: () => showQuestion(), before: () => ACT.alarmSrc($('#devPanel [data-act="alarmSrc"]')), sel: '.drawer', title: 'Källan går att kontrollera',
    text: `Ett tryck öppnar sidan i manualen med stycket markerat. ${BRAND} skriver aldrig egna råd. Står svaret inte i manualen säger appen det och hänvisar till medicinteknik (MT).` },
  { route: `#enhet-${SHOW_DEV}`, pre: () => showQuestion(1), sel: '#devPanel .solved', title: 'Löst utan att ringa MT',
    text: 'Slangen hade ett veck. Personalen svarar Ja på frågan om problemet löstes. Svaret är anonymt och räknas i Värderapporten.' },
  { route: '#larm', before: showPhoto, sel: '.modal', title: 'Fotografera displayen',
    text: 'Senare under passet visar pumpen ett larm som ingen känner igen. Personalen fotograferar displayen. Appen påminner om att inga patientuppgifter får synas, och bilden sparas aldrig.' },
  { route: '#larm', keep: () => !!PHOTO.o, before: async () => { if (!PHOTO.o) showPhoto(); await ACT.photoRead(); }, sel: '.modal', title: 'Appen läser av bilden',
    text: 'Tillverkare, modell och larmkod läses av, och rätt apparat hittas i biblioteket. Personalen ser alltid vad som lästes av och kan rätta det. I demon är avläsningen förberedd, annars gör AI:n den.' },
  { route: '#larm', pre: () => { UI.alarmDev = SHOW_DEV; }, before: showAlarm, sel: '#alOut .alarm-card', title: 'Det här larmet kräver en tekniker',
    text: 'Enligt manualen är E-90 till E-99 tekniska fel. Pumpen ska tas ur drift och MT kontaktas. Numret till MT-jouren och knappen för felanmälan finns på larmkortet.' },
  { route: '#larm', pre: () => { UI.alarmDev = SHOW_DEV; }, before: async gone => { await showAlarm(); if (!gone()) showForm(); }, sel: '.modal', title: 'Felanmälan är nästan ifylld',
    text: 'Enheten, inventarienumret, larmkoden och en beskrivning följer med. Personalen kryssar i vad som är gjort och hur bråttom det är. Text som ser ut att innehålla ett personnummer stoppas.' },
  { route: '#arenden', role: 'admin', pre: showTicket, sel: `#tkList .tk-row[data-id="${SHOW_TICKET}"]`, title: 'MT får ärendet i sin kö',
    text: 'MT ser vad som har hänt, vad som är gjort och hur bråttom det är. När MT ändrar status ser personalen det på enhetens sida.' },
  { route: '#kompetens', role: 'admin', pre: async () => { UI.kompDept = SHOW_DEPT; await showTicket(); }, sel: '#kompBody .table-wrap', title: 'Vem kan utrustningen?',
    text: `Personalen går korta kurser ur manualen och får kompetensintyg. Matrisen visar vem på ${SHOW_DEPT} som har ett giltigt intyg. När en ny version av manualen kommer behöver kursen göras om.` },
  { route: '#rapport', role: 'admin', pre: showTicket, sel: '#repBody .rep-hero', title: 'Värdet i siffror',
    text: 'Värderapporten visar hur många problem som löstes utan MT och vad det motsvarar i tid och pengar. Den går att ladda ner som PDF på en sida. Siffrorna här är påhittade exempel, inte uppmätta resultat.' },
  { route: '#hem', sel: null, title: 'Det var demon',
    text: 'Från larm till svar, felanmälan och uppföljning, med tillverkarens manual som enda källa. Tryck på Klar för att prova själv, eller kör demon igen.' }
].map(s => ({ ...s, pre: async gone => { showReset(); if (s.pre) await s.pre(gone); } }));

/* ----- Start och slut ----- */
/* Arbete i bakgrunden som ska sparas när det är klart. Det får inte hamna i sandlådan. */
const showBusy = () => GEN.busy || cardsBusy > 0 || [...CHATS.values()].some(c => c.busy);
ACT.demo = async () => {
  if (TOUR.on || SHOW.waiting) return;
  if (!S.ready) { toast('Appen startar. Försök igen om en stund.'); return; }
  SHOW.waiting = true;
  const saved = await storeIdle();
  SHOW.waiting = false;
  if (TOUR.on) return;
  if (batchBusy()) { toast('Manualer läses in. Starta demon när det är klart.'); return; }
  if (showBusy()) { toast('AI:n arbetar fortfarande. Starta demon när den är klar.'); return; }
  if (!saved) { toast('Appen sparar fortfarande. Försök igen om en stund.'); return; }
  closeAllOverlays();
  SHOW.keep = { mem: MEM, prefs: S.prefs, chats: [...CHATS], ui: { ...UI }, rep: { ...REP }, batch: BATCH.items, hash: location.hash || '#hem' };
  S.sandbox = true;
  BATCH.items = []; /* manualer som väntar på att sparas (16-batch.js) får inte sparas i sandlådan */
  S.prefs = { ...clone(DEFAULT_PREFS), introHidden: true };
  showReset();
  tourStart({ steps: SHOW_STEPS, label: 'Demo', badge: 'Demo med påhittade uppgifter', again: true, onEnd: showStop });
};
/* Länken #demo startar demon direkt. Adressen byts till startsidan, så att demon inte startar om när den är slut eller
   när sidan laddas om. Pågår demon eller rundturen redan är länken en vanlig länk till startsidan. */
function takeDemoLink() {
  if (!/^#demo$/i.test(location.hash) || TOUR.on) return false;
  try { history.replaceState(history.state, '', '#hem'); } catch (e) { return false; }
  return true;
}
/* Allt som fanns innan demon läggs tillbaka, och personen kommer tillbaka till sidan där den startades. */
function showStop() {
  const k = SHOW.keep;
  SHOW.keep = null;
  S.sandbox = false;
  MEM = k.mem; S.prefs = k.prefs; BATCH.items = k.batch;
  CHATS.clear();
  k.chats.forEach(([key, c]) => CHATS.set(key, c));
  Object.keys(UI).forEach(key => { delete UI[key]; });
  Object.assign(UI, k.ui);
  Object.assign(REP, k.rep, { st: null, prev: null });
  applySettings();
  /* Knappen som startade demon har ritats om. Fokus läggs på den nya, i första hand den på sidan. */
  const back = () => {
    const b = [...$$('#view [data-act="demo"]'), ...$$('[data-act="demo"]')].find(x => x.getClientRects().length);
    if (b && document.activeElement === document.body) b.focus({ preventScroll: true });
  };
  if (location.hash === k.hash) { render(); back(); }
  else { waitRoute().then(back); location.hash = k.hash; }
}

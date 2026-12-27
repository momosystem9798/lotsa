/* ===== Cleamu: demoläget =====
   En guidad demo på ungefär tre minuter: ett pass på en påhittad avdelning, från frågan om ett larm till
   Värderapporten. Den startas med en knapp och går utan AI. Svaren slås upp i exempelmanualen och avläsningen av
   bilden är förberedd (PHOTO_DEMOS i 13-photo.js).

   Demon körs i en sandlåda. S.sandbox stänger av den riktiga lagringen (02-store.js) och AI:n (04-ai.js), och minnet,
   de personliga valen och chattarna byts mot tomma. När demon är slut läggs allt tillbaka. Därför sparas inget som
   visas, och inget av det som redan finns i appen syns eller ändras. */
const SHOW = { keep: null, waiting: false };
const SHOW_DEV = 'flow300', SHOW_CODE = 'E-92', SHOW_TICKET = 'demo-felanmalan';
const showDept = () => (DEMO.devices.find(d => d.id === SHOW_DEV) || {}).dept || '';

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
  const q = T('demo.question'), alarm = await lookupAlarm('E-23', SHOW_DEV);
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
const showSteps = () => [
  { route: '#hem', sel: null, title: T('demo.start.title', { dept: showDept() }),
    text: T('demo.start.text') },
  { route: `#enhet-${SHOW_DEV}`, pre: () => showQuestion(), sel: '#devPanel .alarm-card', title: T('demo.ask.title'),
    text: T('demo.ask.text') },
  { route: `#enhet-${SHOW_DEV}`, pre: () => showQuestion(), before: () => ACT.alarmSrc($('#devPanel [data-act="alarmSrc"]')), sel: '.drawer', title: T('tour.source.title'),
    text: T('demo.source.text') },
  { route: `#enhet-${SHOW_DEV}`, pre: () => showQuestion(1), sel: '#devPanel .solved', title: T('demo.solved.title'),
    text: T('demo.solved.text') },
  { route: '#larm', before: showPhoto, sel: '.modal', title: T('about.f3Title'),
    text: T('demo.photo.text') },
  { route: '#larm', keep: () => !!PHOTO.o, before: async () => { if (!PHOTO.o) showPhoto(); await ACT.photoRead(); }, sel: '.modal', title: T('demo.read.title'),
    text: T('demo.read.text') },
  { route: '#larm', pre: () => { UI.alarmDev = SHOW_DEV; }, before: showAlarm, sel: '#alOut .alarm-card', title: T('demo.tech.title'),
    text: T('demo.tech.text') },
  { route: '#larm', pre: () => { UI.alarmDev = SHOW_DEV; }, before: async gone => { await showAlarm(); if (!gone()) showForm(); }, sel: '.modal', title: T('demo.form.title'),
    text: T('demo.form.text') },
  { route: '#arenden', role: 'admin', pre: showTicket, sel: `#tkList .tk-row[data-id="${SHOW_TICKET}"]`, title: T('demo.queue.title'),
    text: T('demo.queue.text') },
  { route: '#kompetens', role: 'admin', pre: async () => { UI.kompDept = showDept(); await showTicket(); }, sel: '#kompBody .table-wrap', title: T('demo.comp.title'),
    text: T('demo.comp.text', { dept: showDept() }) },
  { route: '#rapport', role: 'admin', pre: showTicket, sel: '#repBody .rep-hero', title: T('demo.value.title'),
    text: T('demo.value.text') },
  { route: '#hem', sel: null, title: T('demo.end.title'),
    text: T('demo.end.text') }
].map(s => ({ ...s, pre: async gone => { showReset(); if (s.pre) await s.pre(gone); } }));

/* ----- Start och slut ----- */
/* Arbete i bakgrunden som ska sparas när det är klart. Det får inte hamna i sandlådan. */
const showBusy = () => GEN.busy || cardsBusy > 0 || [...CHATS.values()].some(c => c.busy);
ACT.demo = () => startDemo();
/* lang är språket i länken. Utan språk visas demon på det språk som appen har. */
async function startDemo(lang = '') {
  if (TOUR.on || SHOW.waiting) return;
  if (!S.ready) { toast(T('demo.starting')); return; }
  SHOW.waiting = true;
  const saved = await storeIdle();
  SHOW.waiting = false;
  if (TOUR.on) return;
  if (batchBusy()) { toast(T('demo.reading')); return; }
  if (showBusy()) { toast(T('demo.aiBusy')); return; }
  if (!saved) { toast(T('demo.saving')); return; }
  closeAllOverlays();
  SHOW.keep = { mem: MEM, prefs: S.prefs, chats: [...CHATS], ui: { ...UI }, rep: { ...REP }, batch: BATCH.items, hash: location.hash || '#hem' };
  S.sandbox = true;
  BATCH.items = []; /* manualer som väntar på att sparas (16-batch.js) får inte sparas i sandlådan */
  S.prefs = { ...clone(DEFAULT_PREFS), introHidden: true };
  if (lang && lang !== I18N.code) useLang(lang);
  showReset();
  tourStart({ steps: showSteps(), label: T('demo.label'), badge: T('demo.badge'), again: true, onEnd: showStop });
}
/* Länken #demo startar demon direkt, och #demo-en startar den på engelska. Adressen byts till startsidan, så att demon
   inte startar om när den är slut eller när sidan laddas om. Pågår demon eller rundturen redan är länken en vanlig länk
   till startsidan. Svarar med språket i länken, eller null om det inte är en länk till demon. Den som inte har valt
   språk får behålla länkens språk efter demon (myLang i 10-app.js). */
function takeDemoLink() {
  const m = location.hash.toLowerCase().match(/^#demo(?:-([a-z]{2}))?$/);
  if (!m || TOUR.on) return null;
  try { history.replaceState(history.state, '', '#hem'); } catch (e) { return null; }
  if (LANG_CODES.includes(m[1])) linkLang = m[1];
  return { lang: LANG_CODES.includes(m[1]) ? m[1] : '' };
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
  useLang(myLang());
  /* Knappen som startade demon har ritats om. Fokus läggs på den nya, i första hand den på sidan. */
  const back = () => {
    const b = [...$$('#view [data-act="demo"]'), ...$$('[data-act="demo"]')].find(x => x.getClientRects().length);
    if (b && document.activeElement === document.body) b.focus({ preventScroll: true });
  };
  if (location.hash === k.hash) { render(); back(); }
  else { waitRoute().then(back); location.hash = k.hash; }
}

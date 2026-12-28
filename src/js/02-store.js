/* ===== Cleamu: tillstånd, lagring och exempeldata ===== */
const COLLS = ['devices', 'manuals', 'tips', 'flags', 'reports', 'courses', 'certs', 'staff'];
const DEFAULT_SETTINGS = {
  /* Namnen är exempel på det språk som visas, tills någon har sparat egna. */
  get orgName() { return T('settings.orgDefault'); }, get mtName() { return T('common.mtOnCall'); },
  staleMonths: 36, minutesPerAnswer: 6, demoMode: true, aiTier: 'quick',
  baseUrl: '', mtPhone: '', mtHours: '', gapsDone: {}, certMonths: 12,
  /* Värderapportens antaganden: tid och timkostnad för ett MT-ärende som personalen löste själv. */
  mtMinutes: 20, hourCost: 450,
  /* Felanmälningar: app (bara i appen) eller mail (också e-post), adress per avdelning och en standardadress. */
  ticketMode: 'app', ticketMailDefault: '', ticketMail: []
};
/* Personliga val innan något har sparats. Demon (15-demo.js) börjar också från dem. lang är tomt tills personen har
   valt språk, se myLang i 10-app.js. */
const DEFAULT_PREFS = { favorites: null, recents: [], role: 'staff', introHidden: false, tourSeen: false, me: null, lang: '' };
const S = {
  caps: { db: null, user: null, sample: null, downloads: null, dictation: null },
  ready: false, live: false, readOnly: false, canWrite: null, slow: false,
  sandbox: false, /* sant medan demon visas: inget läses från eller sparas i den riktiga lagringen (15-demo.js) */
  uid: null, isOwner: false,
  images: false, /* kan AI:n ta emot bilder i den här visningen? */
  settings: { ...DEFAULT_SETTINGS },
  prefs: clone(DEFAULT_PREFS),
  aiOff: false, aiNote: ''
};

/* ----- Lagring: riktig databas när den finns, annars minne för den här visningen ----- */
let MEM = new Map(); /* byts mot ett tomt minne medan demon visas */
const TOMB = '__lotsa_deleted__'; /* intern markering i minnet, sparas aldrig */
const liveColl = new Map();
const watchers = new Set();
let dataRev = 0;
const memoStore = new Map();
function memo(key, fn) {
  const m = memoStore.get(key);
  if (m && m.rev === dataRev) return m.v;
  const v = fn();
  memoStore.set(key, { rev: dataRev, v });
  return v;
}
const splitPath = path => { const p = path.split('/'); return { coll: p.slice(0, -1).join('/'), id: p[p.length - 1] }; };
function mergedColl(coll) {
  const out = new Map((!S.sandbox && liveColl.get(coll)) || []);
  for (const [path, v] of MEM) {
    const c = splitPath(path);
    if (c.coll !== coll) continue;
    if (v === TOMB) out.delete(c.id); else out.set(c.id, v);
  }
  return out;
}
let emitQueued = false;
function emit() {
  dataRev++;
  if (emitQueued) return;
  emitQueued = true;
  requestAnimationFrame(() => { emitQueued = false; watchers.forEach(fn => { try { fn(); } catch (e) { console.error(e); } }); });
}
function demote(e) {
  const code = e && e.code;
  if (code === 'quota_exceeded') { toast(T('store.full'), 'crit'); return false; }
  const perm = ['not_granted', 'revoked', 'capability_disabled', 'capability_removed'].includes(code) || (code === 'invalid_argument' && S.canWrite !== true);
  if (!perm) return false;
  if (!S.readOnly) {
    S.readOnly = true;
    toast(T('store.readOnly'));
    emit();
  }
  return true;
}
/* Läser ett dokument direkt från databasen när den delas (artefakten), annars från lagringen.
   Används före beslut som inte får bygga på en gammal kopia, som att godkänna ett snabbkort.
   Går en delad databas inte att läsa kastas felet vidare: då ska åtgärden avbrytas, inte bygga på
   en gammal kopia. */
async function freshDoc(path) {
  if (S.live && S.caps.db && !S.sandbox) { const s = await S.caps.db.doc(path).get(); return s.exists ? s.data() : null; }
  return store.get(path);
}
/* Manualen, färskt läst. En exempelmanual utan sparade ändringar finns bara i exempeldatan. */
async function freshManual(m) {
  const o = await freshDoc(`manuals/${m.id}`), base = m.demo ? DEMO.manuals.find(x => x.id === m.id) : null;
  if (!o) return base || null;
  return base && o.bundled !== false ? { ...base, ...o } : o;
}
/* En skrivning i taget per dokument, i den ordning de görs. Annars kan två snabba ändringar av samma dokument,
   till exempel en kommentar och ett statusbyte, skriva över varandra. */
const writing = new Map();
function inTurn(path, fn) {
  const prev = writing.get(path), p = prev ? prev.then(fn, fn) : fn();
  writing.set(path, p);
  const done = () => { if (writing.get(path) === p) writing.delete(path); };
  p.then(done, done);
  return p;
}
/* Väntar tills allt som håller på att sparas är klart, högst ms. Pausen fångar sådant som sparas i flera steg,
   till exempel ett godkännande som först läser manualen. Svarar sant om inget längre väntar. */
async function storeIdle(ms = 4000) {
  const end = Date.now() + ms;
  do {
    await Promise.race([Promise.allSettled([...writing.values()]), sleep(Math.max(0, end - Date.now()))]);
    await sleep(200);
  } while (writing.size && Date.now() < end);
  return !writing.size;
}
const store = {
  useLive() { return S.live && !S.readOnly && !S.sandbox; },
  set(path, data) { data = clone(data); return inTurn(path, () => this.setNow(path, data)); },
  update(path, data) { data = clone(data); return inTurn(path, () => this.updateNow(path, data)); },
  del(path) { return inTurn(path, () => this.delNow(path)); },
  async setNow(path, data) {
    if (this.useLive()) {
      try { await S.caps.db.doc(path).set(data); return; }
      catch (e) { if (!demote(e)) throw e; }
    }
    MEM.set(path, data); emit();
  },
  /* Sammanfogar fält. Skapar dokumentet om det saknas. */
  async updateNow(path, data) {
    if (this.useLive()) {
      try { await S.caps.db.doc(path).update(data); return; }
      catch (e) {
        if (e && e.code === 'invalid_argument') {
          let exists = null;
          try { exists = (await S.caps.db.doc(path).get()).exists; } catch (e1) { exists = null; }
          if (exists === false) {
            try { await S.caps.db.doc(path).set(data); return; }
            catch (e2) { if (!demote(e2)) throw e2; }
          } else if (!demote(e)) throw e;
        } else if (!demote(e)) throw e;
      }
    }
    const cur = MEM.has(path) && MEM.get(path) !== TOMB ? MEM.get(path) : await this.get(path);
    MEM.set(path, deepMerge(cur || {}, data)); emit();
  },
  async delNow(path) {
    if (this.useLive()) {
      try { await S.caps.db.doc(path).delete(); return; }
      catch (e) { if (!demote(e)) throw e; }
    }
    MEM.set(path, TOMB); emit();
  },
  async get(path) {
    if (MEM.has(path)) { const v = MEM.get(path); return v === TOMB ? null : v; }
    if (S.sandbox) return null;
    const c = splitPath(path), lc = liveColl.get(c.coll);
    if (lc && lc.has(c.id)) return lc.get(c.id);
    if (S.live && !lc) {
      try { const s = await S.caps.db.doc(path).get(); return s.exists ? s.data() : null; } catch (e) { return null; }
    }
    return null;
  },
  async list(coll) {
    const m = new Map(), mem = MEM;
    if (S.live && !S.sandbox) {
      try { const qs = await S.caps.db.collection(coll).get(); qs.docs.forEach(d => m.set(d.id, d.data())); } catch (e) { /* visa det som finns */ }
    }
    for (const [path, v] of mem) {
      const c = splitPath(path);
      if (c.coll !== coll) continue;
      if (v === TOMB) m.delete(c.id); else m.set(c.id, v);
    }
    return m;
  }
};
/* Skrivningar som hör ihop: alla görs, eller ingen. Varje steg är [gör, ångra]. Går ett steg fel ångras det och de som är
   gjorda, baklänges. Ett fel kan komma fast skrivningen hann fram. Därför ångras också steget som gick fel, och ångra får
   inte förutsätta att något hände. Går även ångra fel är databasen borta. Då slutar det där, så att inget som används tas
   bort. */
async function allOrNone(steps) {
  let i = 0;
  try { for (; i < steps.length; i++) await steps[i][0](); }
  catch (e) {
    try { for (; i >= 0; i--) await steps[i][1](); } catch (e2) { console.warn('Städning efter fel:', e2); }
    throw e;
  }
}

/* Var det som sparas hamnar: shared (databasen som alla i artefakten delar), browser (fristående läge, bara i den
   här webbläsaren) eller memory (visningen kan inte spara, så det finns bara tills sidan stängs). Fråga efter att
   något har sparats: först då syns det om visningen är skrivskyddad. */
const savedWhere = () => (!store.useLive() ? 'memory' : STANDALONE ? 'browser' : 'shared');
/* Fristående delas ingen data. Vyer som sammanställer personalens arbete säger det, annars ser de ut att gälla alla. */
const onlyHere = key => (STANDALONE && !S.sandbox ? T(key) : '');

/* ----- Start: hämta funktionerna från värden och börja lyssna ----- */
/* Bilder kan bara skickas när värden säger det (limits().images). En artefakt måste ha deklarerat det. */
async function checkImages() {
  const s = S.caps.sample, lim = s && s.limits ? await s.limits().catch(() => null) : null;
  S.images = !!(lim && lim.images && lim.images.maxCount !== 0);
}
async function initCaps() {
  const c = window.claude;
  const use = n => (c && typeof c.use === 'function') ? Promise.resolve().then(() => c.use(n)).catch(() => null) : Promise.resolve(null);
  const names = ['db', 'user', 'sample', 'downloads', 'dictation'];
  const res = await Promise.all(names.map(use));
  names.forEach((n, i) => { S.caps[n] = res[i] || null; });
  if (S.caps.user) {
    try {
      S.uid = await S.caps.user.id();
      S.isOwner = await S.caps.user.isOwner();
      S.canWrite = await S.caps.user.can('data.write');
    } catch (e) { /* läsningar ska aldrig avvisas, men appen klarar sig utan */ }
  }
  await checkImages();
  S.live = !!S.caps.db;
  if (S.live && S.canWrite === false) S.readOnly = true;
}
function startData(onReady) {
  let done = false;
  const finish = () => { if (done) return; done = true; S.ready = true; onReady(); };
  if (!S.live) { applySettings(); finish(); return; }
  const timer = setTimeout(() => { S.slow = true; applySettings(); finish(); emit(); }, 10000);
  const need = new Set([...COLLS, 'settings']);
  const got = coll => {
    need.delete(coll);
    if (coll === 'settings') applySettings();
    if (!need.size) { clearTimeout(timer); if (S.slow) { S.slow = false; } finish(); }
    emit();
  };
  for (const coll of [...COLLS, 'settings']) {
    S.caps.db.collection(coll).onSnapshot(qs => {
      const m = new Map();
      qs.docs.forEach(d => m.set(d.id, d.data()));
      liveColl.set(coll, m);
      got(coll);
    }, err => {
      console.warn('Lagring:', coll, err && err.code);
      got(coll);
    });
  }
}
function applySettings() {
  const doc = { ...(mergedColl('settings').get('app') || {}) };
  /* Formuläret sparar alla fält. Ett exempelnamn som har följt med är inte valt av någon och ska följa språket. */
  for (const [k, key] of [['orgName', 'settings.orgDefault'], ['mtName', 'common.mtOnCall']]) if (LANG_CODES.some(c => TEXTS[c][key] === doc[k])) delete doc[k];
  S.settings = { ...DEFAULT_SETTINGS, ...doc, gapsDone: { ...(doc.gapsDone || {}) } };
  dataRev++;
}
async function saveSettings(patch) {
  S.settings = { ...S.settings, ...patch };
  await store.update('settings/app', patch);
  applySettings();
}

/* ----- Exempeldata -----
   Svaren är manualens egna ord, så exempeldatan finns på varje språk i appen. Den svenska (src/demo.js) är grunden.
   De andra (src/demo-<kod>.js) har bara texterna: tider, sidor, larmkoder och rätta svar kommer från den svenska.
   Enheterna och personalen har samma id på alla språk, så att det som sparas i appen hör till samma enhet. Allt annat får
   språket sist i sitt id, till exempel m-flow300-en. Ändras ett exempel på ett språk hamnar texten då inte i det andra. */
const DEMO_IDS = {}, DEMO_SETS = {}, DEMO_SHARED = ['devices', 'staff'];
const demoRev = m => 1 + parseInt(hashKey(JSON.stringify([m.version, m.pages])).slice(1), 36); /* se manRev */
function demoSets() {
  if (DEMO_SETS.sv) return;
  DEMO.manuals.forEach(m => { m.rev = demoRev(m); });
  DEMO_SETS.sv = DEMO;
  for (const [code, texts] of Object.entries(window.LOTSA_DEMO_TEXTS || {})) {
    if (!LANG_CODES.includes(code)) continue;
    const set = DEMO_SETS[code] = clone(DEMO);
    for (const c of COLLS) set[c].forEach((x, i) => {
      set[c][i] = { ...demoMerge(x, (texts[c] || {})[x.id]), id: DEMO_SHARED.includes(c) ? x.id : demoId(x.id, code) };
    });
    set.manuals.forEach(m => { m.rev = demoRev(m); });
    set.stats = demoMerge(set.stats, texts.stats);
  }
  for (const c of COLLS) DEMO_IDS[c] = new Set(Object.values(DEMO_SETS).flatMap(d => d[c].map(x => x.id)));
}
const demoId = (id, code) => (code === 'sv' ? id : `${id}-${code}`);
/* Lägger texterna b över exemplet a. I en lista hör texten ihop med raden på samma plats. En ren text i stället för ett
   objekt är radens text. */
function demoMerge(a, b) {
  if (b === undefined) return a;
  if (isObj(a) && typeof b === 'string') return { ...a, text: b };
  if (Array.isArray(a) && a.some(isObj)) return a.map((x, i) => demoMerge(x, b[i]));
  if (isObj(a) && isObj(b)) return Object.fromEntries([...new Set([...Object.keys(a), ...Object.keys(b)])].map(k => [k, demoMerge(a[k], b[k])]));
  return b;
}
/* Är rev en av enhetens exempelmanualer, på något språk? Exempelmanualen är samma manual även om språket byts. */
const sampleRev = (rev, deviceId) => Object.values(DEMO_SETS).some(d => d.manuals.some(m => m.deviceId === deviceId && sameRev(rev, m)));
/* Det som sparats om ett exempel gäller på det språk där ändringen gjordes. Undantagen gäller på alla språk: exemplet är
   borttaget, eller så har enheten fått en egen manual eller en kurs gjord ur den. En enhet har högst en manual. */
const replacesDemo = (coll, deviceId, o) => !!o && (!!o.deleted || (coll === 'manuals' && o.bundled === false) || (coll === 'courses' && !!o.rev && !sampleRev(o.rev, deviceId)));
/* Ett sådant dokument som sparades när ett annat språk visades. */
function demoElsewhere(coll, b, over) {
  if (DEMO_SHARED.includes(coll)) return null;
  const base = I18N.code === 'sv' ? b.id : b.id.slice(0, -(I18N.code.length + 1));
  for (const id of LANG_CODES.map(c => demoId(base, c))) if (id !== b.id && replacesDemo(coll, b.deviceId, over.get(id))) return { ...over.get(id), id };
  return null;
}
/* Byter exempeldatan till språket code. */
function useDemo(code) {
  demoSets();
  DEMO = DEMO_SETS[code] || DEMO_SETS.sv;
  hydrateDemo();
}
/* Tiderna räknas om från i dag, så att exemplen alltid känns aktuella. Görs en gång per språk. */
function hydrateDemo() {
  demoSets();
  if (DEMO.hydrated) return;
  DEMO.hydrated = true;
  DEMO.manuals.forEach(m => {
    m.uploadedAt = relToMs(m.uploadedRel);
    if (m.card) { m.card.madeAt = relToMs(m.card.madeRel); if (m.card.approvedRel) m.card.approvedAt = relToMs(m.card.approvedRel); m.card = verbatimCard(m); }
    (m.history || []).forEach(h => { h.replacedAt = relToMs(h.replacedRel); });
  });
  for (const c of ['tips', 'flags', 'reports']) DEMO[c].forEach(x => {
    x.createdAt = relToMs(x.rel);
    if (x.decidedRel) x.decidedAt = relToMs(x.decidedRel);
    if (x.updatedRel) x.updatedAt = relToMs(x.updatedRel);
    Object.values(x.comments || {}).forEach(n => { n.t = relToMs(n.rel); });
    x.seedStatus = x.status;
  });
  hydrateCourseDemo();
}
function mergeManual(b, o) {
  if (o.bundled === false) return { ...o, id: b.id, deviceId: b.deviceId, demo: false };
  return { ...b, ...o, id: b.id, demo: true, alarms: { ...(b.alarms || {}), ...(o.alarms || {}) }, card: o.card || b.card, history: o.history || b.history };
}
function all(coll) {
  return memo('all:' + coll, () => {
    const over = mergedColl(coll), out = [];
    if (S.settings.demoMode) {
      for (const b of DEMO[coll]) {
        const o = over.get(b.id), own = replacesDemo(coll, b.deviceId, o) ? null : demoElsewhere(coll, b, over);
        if (own) { if (!own.deleted) out.push(own); }
        else if (!o) out.push({ ...b, demo: true });
        else if (!o.deleted) out.push(coll === 'manuals' ? mergeManual(b, o) : { ...b, ...o, id: b.id, demo: true });
      }
    }
    /* En egen manual för en exempelenhet ligger på exemplets plats. En egen enhet kan ha samma manual, så den är kvar
       också när exempeldatan är avstängd. */
    const kept = o => coll === 'manuals' && o.bundled === false && !S.settings.demoMode;
    for (const [id, o] of over) {
      if (o.deleted || (DEMO_IDS[coll].has(id) && !kept(o))) continue;
      out.push({ ...o, id });
    }
    return out;
  });
}
/* I namnordning. Likadana enheter ligger i ordning efter avdelning och inventarienummer. */
const devices = () => memo('devices', () => all('devices').slice().sort((a, b) => byText(a.name, b.name) || byText(a.dept || '', b.dept || '') || byText(a.inventoryNo || '', b.inventoryNo || '')));
const deviceById = id => devices().find(d => d.id === id) || null;
/* Flera enheter kan ha samma manual, till exempel fem likadana pumpar. Enheten pekar på sin manual med manualId.
   - Saknas manualId, som på enheter från äldre versioner av appen, gäller manualen vars deviceId är enhetens id. Samma
     sak om manualen som enheten pekar på är borttagen. Så visas exempelmanualen igen när en egen manual har raderats.
   - NO_MANUAL betyder att enheten är bortkopplad och står utan manual.
   - En exempelmanual har ett id per språk (demoId). Enheten pekar på det svenska, vilket språk som än visas. */
const NO_MANUAL = 'none';
const manualMap = () => memo('manualMap', () => {
  const byId = new Map(), home = new Map();
  for (const m of all('manuals')) { byId.set(m.id, m); if (!home.has(m.deviceId)) home.set(m.deviceId, m); }
  const at = id => (DEMO_IDS.manuals.has(id) ? LANG_CODES.map(c => byId.get(demoId(id, c))).find(Boolean) : byId.get(id));
  return new Map(devices().map(d => [d.id, d.manualId === NO_MANUAL ? null : (d.manualId && at(d.manualId)) || home.get(d.id) || null]));
});
const manualFor = dev => (dev && manualMap().get(dev.id)) || null;
/* Manualerna som någon enhet har, var och en en gång. */
const manuals = () => memo('manuals', () => { const used = new Set(manualMap().values()); return all('manuals').filter(m => used.has(m)); });
const manualById = id => manuals().find(m => m.id === id) || null;
/* Enheterna som har manualen. */
const manualUsers = () => memo('manualUsers', () => { const by = new Map(); for (const d of devices()) { const m = manualFor(d); if (m) by.set(m.id, [...(by.get(m.id) || []), d]); } return by; });
const devicesOf = m => (m && manualUsers().get(m.id)) || [];
/* Enhetens namn i en lista. Heter flera enheter likadant står också avdelning och inventarienummer. */
const nameCount = () => memo('nameCount', () => { const n = new Map(); for (const d of devices()) n.set(d.name, (n.get(d.name) || 0) + 1); return n; });
const fullName = d => [d.name, d.dept, d.inventoryNo].filter(Boolean).join(', ');
/* Detsamma i en vy. Avdelningen och inventarienumret bryts inte isär när raden är smal. */
const nameTpl = d => { const at = [d.dept, d.inventoryNo].filter(Boolean).join(', '); return html`${d.name}${at && html`, <span class="unit">${at}</span>`}`; };
const isTwin = d => nameCount().get(d.name) > 1;
const labelOf = d => (!d ? '' : isTwin(d) ? fullName(d) : d.name);
const deviceName = id => labelOf(deviceById(id)) || T('common.unknownDevice');
/* Det som står under namnet: avdelningen, och inventarienumret när flera enheter heter likadant. */
const whereOf = d => [d.dept, isTwin(d) && d.inventoryNo].filter(Boolean).join(', ');
/* Namnet i ett filnamn. Etiketterna för likadana enheter får var sitt. */
const fileLabel = d => [d.name, isTwin(d) && (d.inventoryNo || d.dept)].filter(Boolean).map(slug).join('-');
/* Namnet på en enhet när more till har samma manual: "Infusionspump Flow 300 och 4 till". */
const andMore = (name, more) => (more > 0 ? T('share.more', { name, n: more }) : name);
const forDevices = coll => memo('fd:' + coll, () => { const ids = new Set(devices().map(d => d.id)); return all(coll).filter(x => ids.has(x.deviceId)).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0)); });
const tips = () => forDevices('tips');
const flags = () => forDevices('flags');
const reports = () => forDevices('reports');
const depts = () => memo('depts', () => [...new Set(devices().map(d => d.dept).filter(Boolean))].sort(byText));
/* Felanmälningar har status new (Ny), doing (Pågår) eller done (Klar). Äldre anmälningar har open och closed. */
const TICKET_STATUS = textMap('store.ticket', ['new', 'doing', 'done']);
const ticketStatus = r => (r.status === 'open' ? 'new' : r.status === 'closed' ? 'done' : TICKET_STATUS[r.status] ? r.status : 'new');
const ticketOpen = r => ticketStatus(r) !== 'done';
const openReportsFor = id => reports().filter(r => r.deviceId === id && ticketOpen(r));
const openReportFor = id => openReportsFor(id)[0] || null;

function manualStatus(m) {
  if (!m) return { key: 'none', label: T('store.noManual'), cls: 'b-crit', ic: 'warn' };
  const mo = monthsSince(m.issued);
  if (mo === null) return { key: 'unknown', label: T('store.noIssued'), cls: 'b-warn', ic: 'warn', months: null };
  if (mo >= S.settings.staleMonths) return { key: 'stale', label: T('store.check'), cls: 'b-warn', ic: 'clock', months: mo };
  return { key: 'ok', label: T('store.current'), cls: 'b-ok', ic: 'check', months: mo };
}
function verLine(m) {
  if (!m) return T('store.none');
  const version = m.version || T('store.noVersion');
  return m.issued ? T('store.verIssued', { version, date: fmtDate(m.issued) }) : version;
}
const contactsOf = d => {
  const c = (d && d.contacts) || {};
  const mt = { name: S.settings.mtName, phone: S.settings.mtPhone, hours: S.settings.mtHours, ...(c.mt || {}) };
  if (!mt.phone && S.settings.mtPhone) { mt.phone = S.settings.mtPhone; mt.name = mt.name || S.settings.mtName; }
  return { mt, support: c.support || {} };
};

/* ----- Manualtext -----
   Texten ligger i delar (parts) bredvid manualen och läses in först när den behövs. Går den inte att läsa, helt eller
   delvis, blir svaret en tom lista och manualen hamnar i unread. Då får inget säga att något inte står i manualen. */
const noText = () => T('store.noText');
const pageCache = new Map(), unread = new Set();
async function pagesOf(m) {
  if (!m) return [];
  if (m.pages) return m.pages;
  const key = m.id + ':' + (m.uploadedAt || 0);
  return pageCache.get(key) || shared('text:' + key, async () => {
    const parts = await store.list(`manuals/${m.id}/parts`);
    const arr = [...parts.values()].filter(p => !p.rev || p.rev === m.uploadedAt).sort((a, b) => (a.i || 0) - (b.i || 0)).flatMap(p => p.pages || []);
    const whole = arr.length >= (m.textPages || 1);
    if (whole) { pageCache.set(key, arr); unread.delete(m.id); } else unread.add(m.id);
    return whole ? arr : [];
  });
}
/* Enheterna vars manual senast inte gick att läsa in. Likadana enheter nämns en gång. */
const unreadNames = () => (unread.size ? [...new Set(devices().filter(d => unread.has((manualFor(d) || {}).id)).map(d => d.name))] : []);
/* Släpper en manuals text och sökindex ur minnet, eller alla manualers utan id. */
function forgetText(id = '') {
  for (const c of [pageCache, indexCache, chunkCache]) for (const k of [...c.keys()]) if (!id || k.startsWith(id + ':') || k.startsWith(id + '#')) c.delete(k);
}
async function writeParts(manualId, pages, rev) {
  const parts = [];
  let cur = [], size = 0;
  for (const p of pages) {
    const bytes = new Blob([JSON.stringify(p)]).size + 2;
    if (cur.length && size + bytes > 170000) { parts.push(cur); cur = []; size = 0; }
    cur.push(p.text.length > 60000 ? { ...p, text: p.text.slice(0, 60000) } : p);
    size += bytes;
    await breathe();
  }
  if (cur.length) parts.push(cur);
  for (let i = 0; i < parts.length; i++) await store.set(`manuals/${manualId}/parts/${rev}-${i}`, { rev, i, pages: parts[i] });
  return parts.length;
}
async function deleteParts(manualId, keepRev) {
  const parts = await store.list(`manuals/${manualId}/parts`);
  for (const [id, p] of parts) if (!keepRev || p.rev !== keepRev) await store.del(`manuals/${manualId}/parts/${id}`);
}

/* ----- Personliga val: favoriter, senast använda och roll ----- */
async function loadPrefs() {
  let p = null;
  if (S.live && S.uid) {
    try { const s = await S.caps.db.doc(`data/users/${S.uid}/prefs`).get(); if (s.exists) p = s.data(); } catch (e) { /* faller tillbaka nedan */ }
  }
  /* Nyckeln lotsa-prefs behålls från det gamla namnet, annars försvinner sparade favoriter och roll. */
  if (!p) { try { p = JSON.parse(localStorage.getItem('lotsa-prefs') || 'null'); } catch (e) { p = null; } }
  if (p) Object.assign(S.prefs, { lang: '' }, p);
}
let prefsRO = false;
/* Får med sig valen som ska sparas. En sparning som väntar när demon startar sparar då personens egna val, inte demons. */
const prefsSoon = debounce(async own => {
  const data = clone(own);
  try { localStorage.setItem('lotsa-prefs', JSON.stringify(data)); } catch (e) { /* utan webblagring gäller valen bara nu */ }
  if (S.live && S.uid && !prefsRO && !S.readOnly) {
    try { await S.caps.db.doc(`data/users/${S.uid}/prefs`).set(data); } catch (e) { prefsRO = true; }
  }
}, 900);
const savePrefs = () => { if (!S.sandbox) prefsSoon(S.prefs); };
function favorites() {
  if (Array.isArray(S.prefs.favorites)) return S.prefs.favorites;
  return S.settings.demoMode ? ['flow300', 'vac20'] : [];
}
function recents() {
  if (S.prefs.recents && S.prefs.recents.length) return S.prefs.recents;
  return S.settings.demoMode ? ['flow300', 'vistam5', 'aer5'] : [];
}
function toggleFav(id) {
  const f = favorites().slice();
  const i = f.indexOf(id);
  if (i >= 0) f.splice(i, 1); else f.unshift(id);
  S.prefs.favorites = f; savePrefs();
}
function touchRecent(id) {
  const r = (S.prefs.recents || []).filter(x => x !== id);
  r.unshift(id);
  S.prefs.recents = r.slice(0, 6); savePrefs();
}
const isAdmin = () => S.prefs.role === 'admin';

/* ----- Anonym frågelogg och händelselogg ----- */
let logsCache = null;
async function logQuestion(e) {
  const id = uid(), day = dayKey();
  try { await store.update(`logs/${day}`, { entries: { [id]: { t: Date.now(), ...e } } }); } catch (err) { console.warn('Logg:', err); }
  logsCache = null;
  return { id, day };
}
async function logPatch(ref, patch) {
  if (!ref) return;
  try { await store.update(`logs/${ref.day}`, { entries: { [ref.id]: patch } }); } catch (err) { console.warn('Logg:', err); }
  logsCache = null;
}
async function loadLogs() {
  /* mem: demon har ett eget minne, och dess logg får inte blandas ihop med den riktiga. lang: en avvisad patientfråga
     har en text i stället för frågan, och den visas på läsarens språk. */
  if (logsCache && logsCache.mem === MEM && logsCache.lang === I18N.code && Date.now() - logsCache.at < 15000) return logsCache.rows;
  const mem = MEM, m = await store.list('logs');
  const rows = [];
  for (const [day, doc] of m) for (const [id, e] of Object.entries((doc && doc.entries) || {})) rows.push({ id, day, ...e, q: txText(e.q) });
  rows.sort((a, b) => b.t - a.t);
  logsCache = { at: Date.now(), rows, mem, lang: I18N.code };
  return rows;
}
/* msg är det som hände, som tx(…) eller en lista (01-util.js), så att raden kan visas på båda språken. by är vem som
   gjorde det, för ansvarigas åtgärder. Det personalen gör (felanmälan, intyg, flaggat svar) loggas utan person: skicka
   då by som tom sträng. */
async function audit(type, d, msg, by = S.uid || '') {
  try { await store.update(`audit/${dayKey().slice(0, 7)}`, { entries: { [uid()]: { t: Date.now(), type, d: d || '', msg: Array.isArray(msg) ? msg.filter(Boolean) : msg, by } } }); } catch (err) { console.warn('Händelselogg:', err); }
}
/* Exempeldatan och händelser från äldre versioner av appen har en färdig text i stället för msg. */
const eventText = e => txText(e.msg || e.text || '');
async function loadAudit() {
  const m = await store.list('audit');
  const rows = [];
  for (const doc of m.values()) for (const e of Object.values((doc && doc.entries) || {})) rows.push(e);
  if (S.settings.demoMode && DEMO.stats) DEMO.stats.audit.forEach(a => rows.push({ t: relToMs(a), type: a.type, d: a.d, text: a.text, demo: true }));
  return rows.sort((a, b) => b.t - a.t);
}

/* ----- Ändringar ----- */
/* Exempeldatans tider räknas om från i dag (hydrateDemo). När någon ändrar ett exempel sparas tiderna som visas nu,
   annars hamnar ändringen i morgon före händelser som den kom efter. */
function demoTimes(coll, id) {
  if (!['tips', 'flags', 'reports'].includes(coll) || !DEMO_IDS[coll].has(id)) return {};
  const b = DEMO[coll].find(x => x.id === id), o = mergedColl(coll).get(id) || {}, out = {};
  if (!b) return {}; /* ett exempel på ett annat språk */
  for (const k of ['createdAt', 'updatedAt', 'decidedAt']) if (b[k] && o[k] === undefined) out[k] = b[k];
  const notes = Object.entries(b.comments || {}).filter(([k]) => !(o.comments || {})[k]);
  if (notes.length) out.comments = Object.fromEntries(notes.map(([k, { rel, ...n }]) => [k, n]));
  return out;
}
const saveDoc = (coll, id, patch) => store.update(`${coll}/${id}`, deepMerge(demoTimes(coll, id), patch));
async function addDoc(coll, data, id = uid()) { await store.set(`${coll}/${id}`, { ...data, createdAt: data.createdAt || Date.now() }); return id; }
async function removeManual(m) { await deleteParts(m.id); await store.del(`manuals/${m.id}`); forgetText(m.id); }
/* Tar bort enheten och det som hör till den. Manualen är kvar så länge någon annan enhet har den. */
async function removeDevice(id) {
  const m = manualFor(deviceById(id));
  if (m && !m.demo && devicesOf(m).length === 1) await removeManual(m);
  for (const coll of ['tips', 'flags', 'reports', 'courses', 'certs']) for (const x of all(coll)) if (x.deviceId === id && !x.demo) await store.del(`${coll}/${x.id}`);
  await store.del(`devices/${id}`);
}
/* Återställer exempeldatan: allt som ändrats i exemplen går tillbaka till ursprungsläget. En egen manual som bara
   exempelenheter har används inte efter det, så den tas också bort. Har en egen enhet den är den kvar. */
async function resetDemo() {
  const own = manuals().filter(m => !m.demo), held = new Set(own.filter(m => devicesOf(m).some(d => !d.demo)).map(m => m.id));
  for (const coll of COLLS) {
    for (const id of mergedColl(coll).keys()) {
      if (!DEMO_IDS[coll].has(id) || held.has(id)) continue;
      if (coll === 'manuals') await deleteParts(id);
      await store.del(`${coll}/${id}`);
    }
  }
  for (const m of own) if (!held.has(m.id)) await removeManual(m);
  forgetText();
}
/* Raderar allt som lagts till i appen: egna enheter, manualer, tips, flaggor, felanmälningar, kurser,
   kompetensintyg, personal och loggar. */
async function wipeOwn() {
  for (const coll of COLLS) {
    for (const id of mergedColl(coll).keys()) {
      if (DEMO_IDS[coll].has(id)) continue;
      if (coll === 'manuals') await deleteParts(id);
      await store.del(`${coll}/${id}`);
    }
  }
  for (const coll of ['logs', 'audit']) for (const id of (await store.list(coll)).keys()) await store.del(`${coll}/${id}`);
  logsCache = null; forgetText();
}

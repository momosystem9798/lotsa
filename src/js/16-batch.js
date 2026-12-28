/* ===== Cleamu: flera manualer på en gång (#uppladdning) =====
   Varje vald fil är ett eget kort med eget förlopp och egna fel, så ett fel i en fil stoppar aldrig de andra. Stegen är
   desamma som i guiden i 08-files.js. Inget sparas förrän den ansvariga har sett vilken enhet varje manual hör till.
   Filerna finns bara i minnet tills de är sparade. De ligger kvar när man byter sida i appen. Därför sparas korten inga
   färdiga meningar: err är felets kod, och hint, note och saveErr är funktioner som visas med txText. */
const BATCH = { items: [], lanes: new Set(), saving: false, seen: '', depts: new Set() };
const nameOf = d => d.name + (whereOf(d) ? ` (${whereOf(d)})` : '');

/* En fil vars namn innehåller ett personnummer läses aldrig, och namnet visas utan numret. */
function batchItem(file) {
  const pnr = findPNR(file.name).length > 0;
  return { id: uid(), file: pnr ? null : file, name: maskPNR(file.name, T('upload.maskMark')).text, job: pnr ? '' : 'read', on: false, ctl: null, link: null, left: [], prog: 0, progText: '',
    err: pnr ? 'pnr' : '', again: false, note: '', saveErr: '', pages: null, bad: [], masked: [], scanned: [],
    target: '', hint: '', guess: { target: '' }, pick: new Map(), only: null, saved: '', diff: '', diffKey: '', saving: false, done: null,
    meta: { name: '', manufacturer: '', model: '', category: 'other', dept: '', inventoryNo: '', version: '', issued: '', lang: '' } };
}
/* Kortets läge: done (sparad), save (sparas), busy (arbetar), wait (väntar på sin tur), fail (kunde inte läsas),
   todo (något saknas) eller ok (klar att spara). */
const batchState = it => (it.done ? 'done' : it.saving ? 'save' : it.on ? 'busy' : it.job ? 'wait' : !it.pages ? 'fail' : batchNeeds(it).length ? 'todo' : 'ok');
/* Enheterna som kortets manual gäller (uploadPlan i 19-share.js): den som är vald under Kopplas till, och de som är valda i
   listan med likadana enheter. Enheter som en annan fil hör till föreslås inte. */
let batchMemo = null;
/* Alla kort jämförs med varandra. Därför räknas varje kort en gång medan fn körs. */
function batchOnce(fn) { batchMemo = new Map(); try { return fn(); } finally { batchMemo = null; } }
function batchPlan(it) {
  if (batchMemo && batchMemo.has(it)) return batchMemo.get(it);
  const skip = BATCH.items.flatMap(o => (o === it ? [] : o.done ? o.done.ids : [o.target]));
  const p = uploadPlan({ dev: it.target === 'new' ? null : deviceById(it.target) || undefined, x: it.meta, pick: it.pick, saved: it.saved, skip, only: it.only });
  if (batchMemo) batchMemo.set(it, p);
  return p;
}
const batchIds = it => [it.target, ...(it.pages ? batchPlan(it).also.map(d => d.id) : [])].filter(deviceById);
/* Enheterna som är valda för fler än en av filerna. En enhet har en manual. */
function batchClash() {
  if (batchMemo && batchMemo.has('clash')) return batchMemo.get('clash');
  const ids = BATCH.items.filter(o => !o.done).flatMap(batchIds), twice = new Set(ids.filter((id, i) => ids.indexOf(id) !== i));
  if (batchMemo) batchMemo.set('clash', twice);
  return twice;
}
/* Vad som saknas innan manualen kan sparas. */
function batchNeeds(it) {
  const x = it.meta, miss = [], out = [];
  if (it.pages.every(isBlank)) out.push(T('batch.noText'));
  if (!it.target) out.push(T('batch.pickDevice'));
  else if (it.target === 'new') { if (!x.name.trim()) miss.push(T('batch.need.name')); if (!x.dept.trim()) miss.push(T('batch.need.dept')); }
  else if (!deviceById(it.target)) out.push(T('batch.deviceGone'));
  if (batchIds(it).some(id => batchClash().has(id))) out.push(T('batch.twice'));
  if (!x.version.trim()) miss.push(T('batch.need.version'));
  if (!x.issued) miss.push(T('batch.need.issued')); else if (x.issued > dayKey() || x.issued < '1950') out.push(T('batch.checkIssued'));
  if (Object.values(x).some(v => findPNR(v).length)) out.push(T('common.pnrText'));
  return miss.length ? [...out, T('batch.fillIn', { list: listText(miss) })] : out;
}
const batchBusy = () => BATCH.saving || BATCH.items.some(x => x.job);
/* Arbete som försvinner om sidan stängs: filer som läses eller är lästa men inte sparade. */
const batchUnsaved = () => BATCH.items.filter(x => !x.done && (x.job || x.pages));

/* ----- Vilken enhet hör manualen till? -----
   Modellen eller enhetens namn ska stå som egna ord i filnamnet eller på manualens två första sidor. "Flow300" och
   "flow-300" är Flow 300, men "Flow 3000" är en annan modell. Tillverkaren ska också stå där, utom när modellen har både
   bokstäver och siffror och står i filnamnet. Kan flera modeller stämma väljs ingen enhet: en manual på fel enhet är värre
   än en manual som någon får peka ut själv. Är enheterna likadana väljs en av dem, och de andra föreslås i listan. */
const plainWords = s => ' ' + (String(s || '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().match(/\p{L}+|\d+(?:[.,]\d+)*/gu) || []).join(' ') + ' ';
function matchDevice(fileName, pages) {
  const inName = plainWords(fileName.replace(/\.[^.]+$/, '')), inText = plainWords(pages.slice(0, 2).map(p => p.text).join('\n'));
  const hits = devices().map(d => {
    const keys = [d.model, d.name].map(plainWords).filter(k => k.trim()), longest = where => keys.filter(k => where.includes(k)).sort((a, b) => b.length - a.length)[0] || '';
    const file = longest(inName), text = longest(inText), key = file.length > text.length ? file : text;
    const maker = plainWords(d.manufacturer).split(' ').find(w => w.length > 2) || '', made = !!maker && (inName + inText).includes(` ${maker} `);
    const own = /\p{L}/u.test(key) && /\d/.test(key) && key.replace(/ /g, '').length > 3;
    return { d, key, file, text, own, sure: made || (own && (!!file || !d.manufacturer)), score: (file ? 2 : 0) + (text ? 1 : 0) };
  }).filter(x => x.key && (x.sure || x.own));
  /* "Vista M5 Plus" går före "Vista M5" när den längre modellen står på samma ställen. */
  const best = hits.filter(b => !hits.some(a => a.key !== b.key && a.key.includes(b.key) && (a.file || !b.file) && (a.text || !b.text)));
  const sure = best.filter(x => x.sure), top = sure.filter(x => x.score === Math.max(...sure.map(y => y.score)));
  const one = top.find(x => manualFor(x.d)) || top[0], like = x => x === one || likeModel(modelKey(x.d), modelKey(one.d));
  if (one && top.every(like) && (one.text || !sure.some(x => !like(x) && x.text))) return { target: one.d.id, hint: () => T(one.file ? 'batch.hint.file' : 'batch.hint.text') };
  const some = (sure.length ? sure : best).slice(0, 4).map(x => nameOf(x.d));
  if (some.length) return { target: '', hint: () => T('batch.hint.some', { n: some.length, names: listText(some) }) };
  return { target: 'new', hint: devices().length ? () => T('batch.hint.none') : '' };
}
/* Enhetens namn ur filnamnet: "Flow_300-bruksanvisning_RevD (1).pdf" blir "Flow 300". Säger filnamnet inget används den
   första raden på manualens framsida, det vill säga om det står bruksanvisning eller liknande på den. */
const MANUAL_WORDS = "instructions? for use|(?:user|operator|owner|operating|instruction)(?:'?s)? (?:manual|guide|handbook|instructions?)|quick (?:guide|reference)|bruksanvisning(?:en|ar)?|användar(?:manual|handbok|guide|instruktion)(?:en)?|instruktionsbok|handbok|snabbguide|manual(?:en)?|ifu|dfu";
const TITLE_PAGE = new RegExp(`(?<![\\p{L}\\d])(?:${MANUAL_WORDS})(?![\\p{L}\\d])`, 'iu');
const NAME_NOISE = [
  /\(\d+\)/g,
  /(?<!\d)(?:(?:19|20)\d{2}[- .]?(?:0[1-9]|1[0-2])[- .]?(?:0[1-9]|[12]\d|3[01])|(?:19|20)\d{2}[- .](?:0[1-9]|1[0-2])|20[12]\d)(?!\d)/g,
  /(?<![\p{L}\d])(?:rev(?:ision)?[ .]*(?:[a-z]{1,2}|[a-z]?\d[\d.]*)|(?:version|ver|utgåva|edition|issue)[ .]*(?:\d[\d.]*|[a-z])|v\d+(?:\.\d+)+)(?![\p{L}\d])/giu,
  new RegExp(`(?<![\\p{L}\\d])(?:${MANUAL_WORDS}|rev(?:ision)?|version|utgåva|kopia|copy|slutlig|final|skannad|scanned|scan)(?![\\p{L}\\d])`, 'giu'),
  /(?<![\p{L}\d])\d{6,}(?![\p{L}\d])/gu
];
function cleanName(s) {
  let t = NAME_NOISE.reduce((v, re) => v.replace(re, ' '), s).replace(/\(\s*\)|\[\s*\]/g, ' ');
  for (let was = ''; was !== t;) { was = t; t = t.replace(/\s+/g, ' ').replace(/^[\s,.;:_–-]+|[\s,.;:_–(-]+$/g, '').replace(/(?:^|[\s_(-]+)(?:sv|se|swe|svenska|swedish|en|eng|gb|us|engelska|english)\)?$/i, ''); }
  return /\p{L}{2}/u.test(t) ? t[0].toUpperCase() + t.slice(1, 80) : '';
}
function guessName(fileName, pages) {
  let s = fileName.replace(/\.[^.]+$/, '').replace(/\+/g, ' ');
  try { s = decodeURIComponent(s); } catch (e) { /* ett vanligt procenttecken */ }
  s = s.normalize('NFC').replace(/_+/g, ' ');
  if (!/\s/.test(s.trim())) s = s.replace(/-+/g, ' '); /* bindestreck som mellanslag, men MX-500 behålls i "MX-500 manual" */
  const front = pages.length && TITLE_PAGE.test(pages[0].text) ? pages[0].text.split('\n').map(l => l.trim()).filter(l => l.length > 3 && l.length < 61 && !/[.!?:]$/.test(l)) : [];
  return cleanName(s) || front.map(cleanName).find(v => v && !/^(?:sida|page|innehåll|contents|table of contents|kapitel|chapter)(?!\p{L})/iu.test(v)) || '';
}
/* Gissningarna görs om efter OCR. De ersätter bara tomma fält och tidigare gissningar, aldrig det personen har skrivit.
   Finns manualen redan i appen (it.saved) gäller uppgifterna som står där, och en enhet som har den. */
function batchGuess(it, read) {
  const was = manualById(it.saved), home = was && devicesOf(was)[0], g = was || read;
  const put = (o, k, v) => { if (v && (!o[k] || o[k] === it.guess[k])) { o[k] = v; it.guess[k] = v; } };
  put(it.meta, 'version', g.version || findVersion(it.name.replace(/\.[^.]+$/, '').replace(/_/g, ' ')));
  put(it.meta, 'issued', g.issued); put(it.meta, 'lang', g.lang); put(it.meta, 'name', home ? home.name : guessName(it.name, it.pages));
  if (it.target === it.guess.target) { const m = home ? { target: home.id, hint: '' } : matchDevice(it.name, it.pages); it.target = it.guess.target = m.target; it.hint = m.hint; }
}

/* ----- Arbetet -----
   Filerna läses i en kö och AI:n arbetar i en annan, en sak i taget i varje. Då kan man rätta de första korten medan
   resten läses, och en lång OCR håller inte upp de andra filerna. */
const LANES = { read: ['read'], ai: ['ocr', 'fill'] };
const JOBS = {
  read: { label: textMap('batch.job.read', ['wait', 'text', 'badge']),
    async run(it) {
      const say = (k, text) => batchStep(it, k, text), link = it.link || startRead(it.file, say, it.ctl);
      link.say = say;
      if (link.last) say(...link.last); /* från guiden: förloppet fortsätter där det var */
      it.link = null; /* Försök igen läser filen från början */
      const r = await link.p;
      if (r.doc) r.doc.destroy();
      const saved = await findSaved(r.pages, deviceById(it.target));
      Object.assign(it, { pages: r.pages, bad: r.bad, masked: r.masked, scanned: r.scanned, saved });
      batchGuess(it, r);
    },
    fail(it, e) { it.err = fileFail(e) && fileCode(e); it.again = ['lib', 'slow', 'gone', 'read'].includes(it.err); } },
  ocr: { label: textMap('batch.job.ocr', ['wait', 'text', 'badge']),
    async run(it) {
      let doc = null;
      try {
        doc = await openPdfDoc(await loadPdfJs(), it.file, it.ctl.signal);
        it.note = await ocrInto(it.pages, doc, it.left.length ? it.left : it.scanned.slice(0, OCR_MAX), (k, text) => batchStep(it, k, text), it.ctl.signal);
      } finally { it.left = []; if (doc) doc.destroy(); }
      it.masked = [...new Set([...it.masked, ...await maskPages(it.pages)])];
      it.scanned = blankPages(it.pages);
      it.saved = await findSaved(it.pages, deviceById(it.target));
      batchGuess(it, { ...guessVersion(it.pages), lang: detectLang(it.pages.map(p => p.text).join(' ')) });
    },
    fail(it, e) { it.note = fileFail(e) && (() => fileFail(e)); } },
  fill: { label: textMap('batch.job.fill', ['wait', 'text', 'badge']),
    async run(it) {
      if (!aiReady()) throw Object.assign(new Error('ai'), { why: aiWhy() });
      const was = canon(it.meta);
      fillMeta(it.meta, await autofillMeta(it.pages), it.target === 'new');
      if (canon(it.meta) === was) it.note = () => T('batch.noMore');
    },
    fail(it, e) { it.note = (e && e.why) || aiFail(e); } }
};
async function batchLane(lane) {
  if (BATCH.lanes.has(lane)) return;
  BATCH.lanes.add(lane);
  for (let it; (it = BATCH.items.find(x => LANES[lane].includes(x.job)));) {
    const job = JOBS[it.job];
    Object.assign(it, { on: true, ctl: it.ctl || new AbortController(), prog: 0, progText: () => job.label.text });
    batchSoon();
    try { await job.run(it); }
    catch (e) { console.warn('Flera manualer:', e); job.fail(it, e); }
    finally { Object.assign(it, { on: false, ctl: null, job: '' }); }
    batchSoon();
  }
  BATCH.lanes.delete(lane);
  if (!batchBusy()) batchReady();
}
/* Den som har gått vidare i appen får veta när filerna är klara, och kommer tillbaka med ett tryck. */
function batchReady() {
  const n = batchUnsaved().length, bad = BATCH.items.filter(x => x.err).length;
  if (ROUTE.name === 'uppladdning' || !isAdmin() || S.sandbox || !(n || bad)) return;
  const say = [n && T('batch.nRead', { n }), bad && T('batch.nBad', { n: bad })].filter(Boolean).join(', ');
  toast(html`${say}. <a href="#uppladdning">${T(n ? 'batch.checkSave' : 'batch.showFail')}</a>`, n ? '' : 'crit');
}
function batchQueue(items, job) {
  items.forEach(it => Object.assign(it, { job, note: '', err: '', saveErr: '' }));
  batchDraw();
  batchLane(job === 'read' ? 'read' : 'ai');
}
function batchAdd(files) {
  let same = 0;
  if (!BATCH.saving) BATCH.items = BATCH.items.filter(x => !x.done); /* en ny omgång */
  const add = [...files].map(f => {
    /* En fil som inte gick att läsa ersätts när någon väljer en ny med samma namn. */
    const old = BATCH.items.find(x => x.file && x.file.name === f.name && (x.err || (x.file.size === f.size && x.file.lastModified === f.lastModified)));
    if (old && !old.err) { same++; return null; }
    if (old) BATCH.items.splice(BATCH.items.indexOf(old), 1);
    const it = batchItem(f);
    BATCH.items.push(it);
    return it;
  }).filter(Boolean);
  if (same) toast(T('batch.already', { n: same }));
  batchQueue(add.filter(it => it.job), 'read');
}
/* Från guiden Lägg till enhet, när flera filer väljs där. */
function batchOpen(files) { location.hash = '#uppladdning'; batchAdd(files); }
/* Från guiden, när någon vill använda appen medan filen läses eller tolkas. st är guidens läge: antingen en läsning som
   pågår (link) eller sidorna som är lästa, där nums är de som är kvar att tolka. Det som är ifyllt följer med. */
function batchTake(st, nums = []) {
  const it = batchItem(st.file);
  Object.assign(it, { target: st.dev ? st.dev.id : '', pick: st.pick, saved: st.saved });
  if (st.link) {
    Object.assign(it, { link: st.link, ctl: st.link.ctl });
    st.link.p.then(r => { if (r.doc) r.doc.destroy(); r.doc = null; }, () => { /* felet visas på kortet */ });
  } else {
    Object.assign(it, { job: '', pages: st.pages, bad: st.bad, masked: st.masked, scanned: st.scanned, left: nums });
    batchGuess(it, { ...guessVersion(it.pages), lang: st.meta.lang });
    Object.entries(st.meta).forEach(([k, v]) => { if (v) it.meta[k] = v; });
  }
  if (!BATCH.saving) BATCH.items = BATCH.items.filter(x => !x.done);
  BATCH.items.push(it);
  if (it.link || nums.length) batchQueue([it], it.link ? 'read' : 'ocr'); else batchDraw();
}
/* Vilka larmkoder skiljer den nya manualen från den som ersätts? Räknas om när enheten byts eller sidor har tolkats. */
function batchDiff(it) {
  const m = it.pages && !it.done ? manualsOn(batchPlan(it).change)[0] : null, key = m ? [m.id, manRev(m), it.pages.filter(p => p.ocr).length].join() : '';
  if (key === it.diffKey) return;
  Object.assign(it, { diffKey: key, diff: '' });
  if (key) codeDiff(m, it.pages).then(t => { if (it.diffKey === key) { it.diff = t; batchSoon(); } }).catch(e => console.warn('Larmkoder:', e));
}

/* ----- Sidan -----
   Korten ritas om del för del, och bara delar som har ändrats. Fälten ritas aldrig om medan man skriver, och en knapp
   byts inte ut under fingret varje gång ett förlopp går framåt. */
let batchQueued = false;
function batchSoon() {
  if (batchQueued) return;
  batchQueued = true;
  requestAnimationFrame(() => { batchQueued = false; batchDraw(); });
}
const batchCard = it => document.getElementById('b-' + it.id);
const batchOf = el => BATCH.items.find(x => x.id === el.dataset.id);
function showStep(it) {
  const c = batchCard(it), t = c && $('[data-r="text"]', c), b = c && $('[role="progressbar"]', c);
  if (t && it.on) t.textContent = txText(it.progText);
  if (b) { b.setAttribute('aria-valuenow', String(it.prog)); b.firstElementChild.style.width = it.prog + '%'; }
}
function batchStep(it, k, text) { it.prog = Math.round(k * 100); it.progText = text; showStep(it); }

const BATCH_BADGE = { save: ['b-brand', 'clock'], fail: ['b-crit', 'warn'], todo: ['b-warn', 'edit'], ok: ['b-ok', 'check'], done: ['b-ok', 'check'], busy: ['b-brand', 'clock'], wait: ['', 'clock'] };
function cardHead(it, st) {
  const [cls, ic] = BATCH_BADGE[st], label = st === 'busy' ? JOBS[it.job].label.badge : T('batch.st.' + st), n = it.pages ? it.pages.length : 0;
  return html`<div class="bcard-h"><div class="grow"><h2 class="bcard-n" id="b-n-${it.id}">${it.name}</h2>${n ? html`<span class="row-sub">${it.meta.lang ? T('batch.pagesIn', { n, lang: langName(it.meta.lang) }) : T('batch.nPages', { n })}</span>` : ''}</div>
    <span class="badge ${cls}">${icon(ic)}${label}</span>${st === 'save' || st === 'done' ? '' : html`<button type="button" class="btn btn-s btn-icon btn-quiet" data-act="batchDrop" data-id="${it.id}" aria-label="${T('certs.removeName', { name: it.name })}" title="${T('common.remove')}">${icon('x')}</button>`}</div>`;
}
function cardWork(it, st) {
  if (st === 'fail') return html`<div class="notice crit">${icon('warn')}<div>${FILE_FAIL[it.err]}${it.again ? html`<br><button type="button" class="btn btn-s" data-act="batchAgain" data-id="${it.id}">${T('common.retry')}</button>` : ''}</div></div>`;
  if (it.saveErr && !it.done) return html`<div class="notice crit">${icon('warn')}<div>${txText(it.saveErr)}</div></div>`;
  if (st !== 'busy' && st !== 'wait') return '';
  return html`<div class="stack"><div class="typing">${st === 'busy' ? dots() : ''}<span data-r="text">${JOBS[it.job].label[st === 'busy' ? 'text' : 'wait']}</span><span class="sp"></span>${it.job === 'ocr' ? html`<button type="button" class="btn btn-s" data-act="batchStop" data-id="${it.id}">${T('common.cancel')}</button>` : ''}</div>
    ${st === 'busy' && it.job !== 'fill' ? html`<div class="progress" role="progressbar" aria-label="${T('batch.progress')}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><i style="width:0"></i></div>` : ''}</div>`;
}
/* Listan är densamma på alla kort. */
const batchOptions = () => memo('batchOptions', () => {
  const ds = devices(), group = (label, list) => (list.length ? html`<optgroup label="${label}">${list.map(d => html`<option value="${d.id}">${labelOf(d)}</option>`)}</optgroup>` : '');
  return html`<option value="">${T('batch.choose')}</option><option value="new">${T('batch.newDevice')}</option>${group(T('batch.without'), ds.filter(d => !manualFor(d)))}${group(T('batch.with'), ds.filter(d => manualFor(d)))}`;
});
/* Heter flera enheter likadant står avdelningen och inventarienumret också under listan. I en telefon får slutet av namnet
   inte plats i den, och det är där de skiljer sig åt. */
const cardLink = it => {
  const d = deviceById(it.target), hint = [d && isTwin(d) && whereOf(d) + '.', it.hint && txText(it.hint)].filter(Boolean).join(' ');
  return html`<div class="field w2"><label for="b-target-${it.id}">${T('batch.belongs')}</label><select class="select" id="b-target-${it.id}" data-change="batchTarget" data-id="${it.id}" required>${batchOptions()}</select>${hint ? html`<span class="hint">${hint}</span>` : ''}</div>`;
};
function cardForm(it) {
  const id = it.id, inp = (k, label, max, more = '', cls = '') => html`<div class="field ${cls}"><label for="b-${k}-${id}">${label}</label><input class="input" id="b-${k}-${id}" name="${k}" data-input="batch" data-change="batch" data-id="${id}" maxlength="${max}" ${raw(more)}></div>`;
  const sel = (k, label, opts) => html`<div class="field"><label for="b-${k}-${id}">${label}</label><select class="select" id="b-${k}-${id}" name="${k}" data-change="batch" data-id="${id}">${opts.map(([v, t]) => html`<option value="${v}">${t}</option>`)}</select></div>`;
  const isNew = it.target === 'new', lang = sel('lang', T('upload.lang'), langOptions());
  return html`${isNew ? html`${inp('name', T('upload.devName'), 80, 'required', 'w2')}${inp('dept', T('common.dept'), 60, 'required list="bDepts"', 'w2')}` : ''}
    ${inp('version', T('edit.version'), 40, 'required')}${inp('issued', T('upload.issued'), 10, `type="date" required max="${dayKey()}"`)}
    <details class="bmore"><summary>${T('batch.moreInfo')}</summary><div class="bform">${isNew ? html`${inp('manufacturer', T('common.maker'), 60)}${inp('model', T('common.model'), 60)}${sel('category', T('common.type'), Object.entries(CATS))}${inp('inventoryNo', T('device.assetNo'), 40)}` : ''}${lang}</div></details>`;
}
function cardNote(it, st) {
  const x = it.meta, box = (cls, ic, title, text) => html`<div class="notice ${cls}">${icon(ic)}<div>${title ? html`<strong>${title}</strong>` : ''}${text}</div></div>`;
  if (st === 'done') {
    const { lost, courses, deviceId, ids } = it.done, d = deviceById(deviceId);
    return html`<div class="rowflex"><span class="grow">${T('batch.savedFor', { device: andMore(d ? d.name : T('batch.theDevice'), ids.length - 1) })}</span><a class="btn btn-s" href="#enhet-${deviceId}">${T('batch.toDevice')}</a></div>
      ${lost || courses ? box('warn', 'award', courses > 1 ? T('share.redo', { n: courses }) : T('upload.redoTitle'), html`${lost ? T('batch.certsLost', { n: lost }) : ''}<br>${ids.length > 1 ? html`<a class="btn btn-s" href="#kompetens" data-act="kompOpen" data-tab="kurser">${T('certs.toCourses')}</a>` : html`<a class="btn btn-s" href="#kursadmin-${deviceId}">${T('upload.toCourse')}</a>`}`) : ''}`;
  }
  if (!it.pages) return '';
  const dev = deviceById(it.target), plan = batchPlan(it), olds = plan.same ? [] : manualsOn(plan.change), old = olds[0], own = !!old && old === manualFor(dev);
  const same = v => String(v || '').trim().toLowerCase(), needs = st === 'todo' ? batchNeeds(it) : [];
  const twin = it.target === 'new' && same(x.name) && (devices().find(d => same(d.name) === same(x.name)) || BATCH.items.find(o => o !== it && !o.done && o.target === 'new' && same(o.meta.name) === same(x.name)));
  const others = it.target === 'new' && x.dept.trim() ? BATCH.items.filter(o => o !== it && !o.done && o.target === 'new' && o.pages && !o.meta.dept.trim()).length : 0;
  return html`${needs.length ? html`<p class="bneed">${icon('edit', 'ic-s')}<span>${needs.join(' ')}</span></p>` : ''}
    ${others ? html`<div><button type="button" class="btn btn-s" data-act="batchDept" data-id="${it.id}">${T('batch.sameDept', { dept: x.dept.trim() })}</button></div>` : ''}
    ${it.note ? box('warn', 'warn', '', txText(it.note)) : ''}
    ${maskedNote(it.masked)}${badNote(it.bad)}${it.job === 'ocr' ? '' : scannedNote(it.scanned, t => html`<button type="button" class="btn btn-s" data-act="batchOcr" data-id="${it.id}" ${it.job || it.saving ? 'disabled' : ''}>${t}</button>`)}
    ${plan.same ? savedNote(plan.same, dev) : ''}
    ${old ? box(own && (same(old.version) === same(x.version) || (x.issued && old.issued && x.issued < old.issued)) ? 'warn' : '', 'info', olds.length > 1 ? T('share.replacesN', { n: olds.length }) : T('batch.replaces', { version: verLine(old) }), [own && (same(old.version) === same(x.version) ? T('batch.sameVer') : x.issued && old.issued && x.issued < old.issued ? T('batch.older') : ''), txText(it.diff), T('batch.reset')].filter(Boolean).join(' ')) : ''}
    ${twin ? box('warn', 'info', '', T(twin.meta ? 'batch.twinFile' : 'batch.twin', { name: x.name.trim() })) : ''}`;
}
/* Kortets skal och fält finns kvar så länge kortet finns. Värdena skrivs in i fälten bara när de skiljer sig, så att
   markören står kvar. */
function drawCard(it) {
  let c = batchCard(it);
  if (!c) {
    c = document.createElement('article');
    c.id = 'b-' + it.id; c.className = 'panel bcard'; c.setAttribute('aria-labelledby', 'b-n-' + it.id);
    setHTML(c, html`<div data-r="head"></div><div data-r="work"></div><fieldset class="bform" data-r="fields" hidden><legend class="sr">${T('batch.infoFor', { name: it.name })}</legend><div class="bpart" data-r="link"></div><div class="bpart" data-r="form"></div><div class="stack bwide" data-r="also" data-picks></div></fieldset><div class="stack" data-r="note"></div>`);
    $('#bList').append(c);
  }
  batchDiff(it);
  const st = batchState(it), r = n => $(`[data-r="${n}"]`, c), f = r('fields');
  repaint(r('head'), cardHead(it, st));
  repaint(r('work'), cardWork(it, st));
  showStep(it);
  f.hidden = !it.pages || !!it.done;
  f.disabled = it.saving;
  if (!f.hidden) {
    repaint(r('link'), cardLink(it));
    repaint(r('form'), cardForm(it), it.target === 'new' ? 'new' : 'old');
    const sel = $('[data-change="batchTarget"]', f);
    if (sel.value !== it.target) sel.value = it.target;
    for (const el of $$('[name]', f)) {
      const v = it.meta[el.name];
      if (el.value === v) continue;
      el.value = v;
      if (el.value !== v) { it.meta[el.name] = el.value; batchSoon(); } /* ett datum som inte finns, till exempel 31 februari */
    }
    const p = batchPlan(it);
    drawPicks(r('also'), { title: T('share.title'), hint: T('share.hint'), list: p.list, pick: it.pick, def: p.def, info: d => uploadInfo(d, it.meta), say: () => { const q = batchPlan(it); return effectsOf(q.change, [], q.same); }, after: batchSoon });
  }
  repaint(r('note'), cardNote(it, st));
}
/* AI:n kan fylla i uppgifter som saknas. Det görs bara när någon trycker på knappen, eftersom det kostar. */
const batchFillable = () => (aiReady() ? BATCH.items.filter(x => x.pages && !x.pages.every(isBlank) && !x.job && !x.done && !x.saving && (!x.meta.version.trim() || !x.meta.issued || (x.target === 'new' && !(x.meta.name.trim() && x.meta.manufacturer.trim() && x.meta.model.trim())))) : []);
function batchTools(n) {
  if (!BATCH.items.length) return html`<label class="drop" id="bDrop" for="bFile">${icon('upload', 'ic-xl')}<strong>${T('batch.pick')}</strong><span class="hint">${T('batch.drop')}</span></label>`;
  const again = BATCH.items.filter(x => x.again && !x.job).length, fill = batchFillable().length, all = n.done > 0 && n.done + n.fail === BATCH.items.length; /* inget mer att spara */
  return html`${all ? html`<div class="notice ok">${icon('check')}<div><strong>${T('batch.nSaved', { n: n.done })}</strong>${savedWhere() === 'memory' ? T('batch.onlyMemory') + ' ' : ''}${T('batch.nextStep')}</div></div>` : ''}
    <div class="rowflex btools"><label class="btn" for="bFile">${icon('plus')}${T('batch.addFiles')}</label>
      ${fill ? html`<button type="button" class="btn" data-act="batchFill">${icon('spark')}${T('batch.fill')}</button>` : ''}
      ${again > 1 ? html`<button type="button" class="btn" data-act="batchAgain">${T('batch.retryN', { n: again })}</button>` : ''}</div>
    ${fill ? html`<p class="hint mt8">${T('batch.fillInfo')}</p>` : ''}`;
}
function batchDraw() {
  const list = $('#bList');
  if (!list) { batchNotice(); return; }
  const n = { wait: 0, busy: 0, fail: 0, todo: 0, ok: 0, save: 0, done: 0 };
  batchOnce(() => batchPaint(list, n));
}
function batchPaint(list, n) {
  BATCH.items.forEach(it => { n[batchState(it)]++; });
  repaint($('#bTools'), batchTools(n));
  [...list.children].forEach(c => { if (!BATCH.items.some(it => 'b-' + it.id === c.id)) c.remove(); });
  BATCH.items.forEach(drawCard);
  repaint($('#bDepts'), html`${[...new Set([...depts(), ...BATCH.depts])].map(v => html`<option value="${v}"></option>`)}`);
  const work = n.wait + n.busy, left = BATCH.items.length - n.done;
  $('#bBar').hidden = !left;
  const parts = [['done', n.done], ['save', n.save], ['work', work], ['ok', n.ok], ['todo', n.todo], ['fail', n.fail]].filter(x => x[1]).map(([k, v]) => T('batch.say.' + k, { n: v })).join(', ');
  const s = $('#bStat'), text = parts ? parts[0].toUpperCase() + parts.slice(1) + '.' : '';
  if (s.textContent !== text) s.textContent = text; /* samma element hela tiden, så att skärmläsare läser upp ändringen */
  repaint($('#bNext'), n.todo ? html`<button type="button" class="linkbtn" data-act="batchNext">${T('batch.showNext')}</button>` : '');
  repaint($('#bGo'), left > n.fail ? html`<button type="button" class="btn btn-primary" data-act="batchSave" ${n.ok && !BATCH.saving ? '' : 'disabled'}>${n.ok ? T('batch.saveN', { n: n.ok }) : T('common.save')}</button>` : '');
}
/* På sidan Manualer: filer som läses eller väntar på att sparas. */
function batchNotice() {
  const n = batchUnsaved().length;
  repaint($('#manBatch'), n ? html`<div class="notice" style="margin-bottom:14px">${icon('info')}<div><strong>${T('batch.nUnsaved', { n })}</strong>${T(batchBusy() ? 'batch.working' : 'batch.kept')}<br><a class="btn btn-s" href="#uppladdning">${T('batch.resume')}</a></div></div>` : '');
}
/* Filfältet ligger utanför delarna som ritas om. Byts det ut medan filväljaren är öppen kommer filerna aldrig fram. */
V.uppladdning = {
  render(el) {
    if (adminGate(el)) return;
    setHTML(el, html`<a class="back" href="#manualer">${icon('left', 'ic-s')}${T('nav.pages.manualer')}</a><div class="page-head"><h1 class="h1">${T('batch.title')}</h1></div>
      <p class="page-sub">${T('batch.intro')}</p>
      <input type="file" id="bFile" class="sr" accept="${FILE_TYPES}" multiple data-change="batchFiles"><div id="bTools"></div><div class="stack mt14" id="bList"></div><datalist id="bDepts"></datalist>
      <div class="bbar" id="bBar" hidden><div class="grow"><div class="bstat" id="bStat" role="status" tabindex="-1"></div><div id="bNext"></div></div><div id="bGo"></div></div>`);
    batchDraw();
  },
  update() { batchDraw(); }
};

/* ----- Åtgärder ----- */
ACT.batchNew = () => { if (!BATCH.saving) BATCH.items = BATCH.items.filter(x => !x.done); location.hash = '#uppladdning'; };
CHANGE.batchFiles = el => { const files = [...el.files]; el.value = ''; if (files.length) batchAdd(files); };
CHANGE.batchTarget = el => { const it = batchOf(el); if (it) { it.target = el.value; it.hint = ''; batchDraw(); } };
INPUT.batch = el => { const it = batchOf(el); if (it) { it.meta[el.name] = el.value; it.saveErr = ''; batchSoon(); } };
CHANGE.batch = el => { if (el.name === 'dept' && el.value.trim()) BATCH.depts.add(el.value.trim()); INPUT.batch(el); }; /* avdelningen föreslås på de andra korten */
ACT.batchDept = el => {
  const it = batchOf(el), v = it ? it.meta.dept.trim() : '';
  if (v) BATCH.items.forEach(o => { if (!o.done && o.target === 'new' && !o.meta.dept.trim()) o.meta.dept = v; });
  batchDraw();
};
ACT.batchAgain = el => batchQueue(BATCH.items.filter(x => x.again && !x.job && (!el.dataset.id || x.id === el.dataset.id)), 'read');
ACT.batchOcr = el => { const it = batchOf(el); if (it && !it.job) batchQueue([it], 'ocr'); };
ACT.batchFill = () => batchQueue(batchFillable(), 'fill');
ACT.batchStop = el => { const it = batchOf(el); if (!it) return; if (it.ctl) it.ctl.abort(); else { it.job = ''; batchDraw(); } };
/* Uppgifter som personen har skrivit, eller sidor som AI:n har tolkat, tas inte bort av ett tryck bredvid. */
ACT.batchDrop = async el => {
  const it = batchOf(el);
  if (!it || it.saving) return;
  const mine = it.pages && (it.pages.some(p => p.ocr) || Object.entries(it.meta).some(([k, v]) => v && v !== (it.guess[k] || (k === 'category' ? 'other' : ''))));
  if (mine && !(await confirmBox({ title: T('batch.dropTitle'), text: T('batch.dropText', { name: it.name }), ok: T('common.remove'), danger: true }))) return;
  const i = BATCH.items.indexOf(it);
  if (i < 0 || it.saving) return;
  if (it.ctl) it.ctl.abort();
  BATCH.items.splice(i, 1);
  batchDraw();
  const next = BATCH.items[i] || BATCH.items[i - 1], b = (next && $('[data-act="batchDrop"]', batchCard(next))) || $('#bFile');
  if (b) b.focus();
};
/* Går till nästa kort som saknar något, och till det första fältet som är tomt. */
ACT.batchNext = () => {
  const todo = BATCH.items.filter(x => batchState(x) === 'todo'), at = todo.findIndex(x => x.id === BATCH.seen), it = todo[(at + 1) % todo.length];
  if (!it) return;
  BATCH.seen = it.id;
  const c = batchCard(it), f = $('.bform .input:invalid,.bform .select:invalid', c) || $('.select', c);
  c.scrollIntoView({ block: 'center' });
  if (f) f.focus({ preventScroll: true });
};
ACT.batchSave = async () => {
  const ready = batchOnce(() => BATCH.items.filter(x => batchState(x) === 'ok'));
  if (BATCH.saving || !ready.length) return;
  /* Enheterna som frågan räknar upp är de som får manualen, också om någon annan lägger till en likadan enhet under tiden. */
  const picks = ready.map(it => batchPlan(it).also.map(d => d.id));
  ready.forEach((it, i) => { it.only = picks[i]; });
  try { await batchAsk(ready); } finally { ready.forEach(it => { it.only = null; }); batchDraw(); }
};
/* Frågar och sparar sedan en manual i taget. Går en inte att spara fortsätter de andra, utom när lagringen är full. */
async function batchAsk(ready) {
  const alsoOf = it => it.only.map(deviceById).filter(Boolean);
  const row = it => {
    const d = deviceById(it.target), { same } = batchPlan(it), also = alsoOf(it), old = d && !same ? manualFor(d) : null, v = it.meta.version.trim();
    const name = d ? d.name : it.meta.name.trim(), at = d ? whereOf(d) : it.meta.dept.trim();
    /* Heter de andra enheterna likadant räcker det att skriva var de finns. */
    const few = also.slice(0, 40).map(x => [x.name !== name && x.name, x.dept, x.inventoryNo].filter(Boolean).join(', ') || x.name);
    const list = html`${few.map((x, i) => html`<span class="unit">${x}${i < few.length - 1 ? ';' : ''}</span> `)}`;
    return html`<li><strong>${name}${at && html` <span class="unit">(${at})</span>`}</strong><span>${d ? '' : T('batch.newDevice') + '. '}${old ? T('batch.willReplace', { version: v, old: old.version || T('batch.nowManual') }) : v}</span>${also.length ? html`<span>${T('share.also', { list: andMore(list, also.length - 40) })}</span>` : ''}<span class="small muted">${it.name}</span></li>`;
  };
  const yes = await confirmBox({ title: T('batch.saveTitle', { n: ready.length }), text: html`<p>${T('batch.checkEach')}</p><ul class="blist">${ready.map(row)}</ul>`, ok: T('common.save') });
  const todo = batchOnce(() => ready.filter(x => BATCH.items.includes(x) && batchState(x) === 'ok'));
  if (!yes || BATCH.saving || !todo.length) return;
  BATCH.saving = true;
  todo.forEach(it => { it.saving = true; it.saveErr = ''; });
  batchDraw();
  let ok = 0, full = false;
  for (const it of todo) {
    if (!full && !batchNeeds(it).length) {
      try {
        const also = alsoOf(it), r = await saveManual({ dev: deviceById(it.target), also, x: Object.fromEntries(Object.entries(it.meta).map(([k, v]) => [k, v.trim()])), fileName: it.file.name, pages: it.pages });
        it.done = { ...r, ids: [r.deviceId, ...also.map(d => d.id)] };
        it.pages = it.file = null; ok++;
      } catch (e) { console.warn('Spara manual:', e); it.saveErr = () => saveFail(e); full = !!e && e.code === 'quota_exceeded'; }
    }
    it.saving = false;
    batchSoon();
  }
  BATCH.saving = false;
  batchDraw();
  if (ok === todo.length) toast(T('batch.nSaved', { n: ok }) + '.');
  else {
    toast(T('batch.someSaved', { some: nf(ok), n: todo.length }), 'crit');
    const c = todo.filter(it => it.saveErr).map(batchCard).find(Boolean);
    if (c) c.scrollIntoView({ block: 'start' });
  }
  const s = $('#bBar') && !$('#bBar').hidden ? $('#bStat') : $('#bFile');
  if (s && focusFree()) s.focus();
}

/* Filer kan släppas var som helst på sidan. Annars öppnar webbläsaren en PDF som hamnar bredvid rutan, och då försvinner
   allt som inte är sparat. */
const batchDrag = e => ROUTE.name === 'uppladdning' && !!e.dataTransfer && [...e.dataTransfer.types].includes('Files');
const batchOver = on => { const d = $('#bDrop'); if (d) d.classList.toggle('is-over', on); };
document.addEventListener('dragover', e => { if (batchDrag(e)) { e.preventDefault(); batchOver(true); } });
document.addEventListener('dragleave', e => { if (!e.relatedTarget) batchOver(false); });
document.addEventListener('drop', e => {
  if (!batchDrag(e)) return;
  e.preventDefault(); batchOver(false);
  if (!isAdmin() || overlays.length || TOUR.on) return;
  const got = [...e.dataTransfer.items].filter(i => i.kind === 'file').map(i => ({ dir: !!((i.webkitGetAsEntry && i.webkitGetAsEntry()) || {}).isDirectory, file: i.getAsFile() }));
  if (got.some(x => x.dir)) toast(T('batch.folders'), 'crit');
  const files = got.filter(x => !x.dir && x.file).map(x => x.file);
  if (files.length) batchAdd(files);
});
/* Webbläsaren frågar innan sidan stängs om det finns manualer som inte är sparade. */
window.addEventListener('beforeunload', e => { if (batchUnsaved().length || (SHOW.keep && SHOW.keep.batch.length)) { e.preventDefault(); e.returnValue = ''; } });

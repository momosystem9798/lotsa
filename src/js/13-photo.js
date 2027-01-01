/* ===== Cleamu: fotografera apparaten, typskylten eller displayen =====
   Personalen fotograferar apparaten och AI:n läser av tillverkare, modell, larmkod och larmtext
   (readDevicePhoto i 04-ai.js). Avläsningen matchas mot apparatbiblioteket. Personen ser alltid vad
   som lästes av och kan rätta det innan apparaten eller larmläget öppnas.
   Integritet: bilden sparas aldrig. Den finns bara i minnet medan dialogen är öppen och skickas bara
   för avläsning. Liknar något i avläsningen ett personnummer avbryts allt och inget av det visas. */
const PHOTO_MAX = 1568; /* längsta sidan i pixlar: räcker för att läsa en display och håller bilden liten */
const PHOTO = { o: null, blob: null, canvas: null, ctl: null, read: null, demo: '', pick: '', manual: false };
const PHOTO_EMPTY = { maker: '', model: '', code: '', text: '' };
/* S.images säger om visningen kan skicka bilder till AI:n (checkImages i 02-store.js). */
const photoCanRead = () => aiReady() && !localAi() && S.images;
/* Kameraknappen visas när AI:n kan läsa bilder, eller med exempeldata (exempelbilderna kräver ingen AI). */
const photoOn = () => photoCanRead() || !!S.settings.demoMode;
const photoBtn = (from, cls = 'btn-quiet') => (photoOn() ? html`<button type="button" class="btn btn-icon ${cls}" data-act="photo" data-from="${from}" aria-label="${T('photo.shoot')}" title="${T('photo.shoot')}">${icon('camera')}</button>` : '');

/* ----- Exempelbilder -----
   Påhittade bilder för att prova flödet utan kamera. Avläsningen är förberedd och går inte via
   AI:n, så exemplen fungerar även utan AI. Personnumret är Skatteverkets testnummer. Bilden med guide
   visas bara i demon (15-demo.js). */
const PHOTO_DEMOS = [
  { id: 'larm', get label() { return T('photo.demoAlarm'); }, read: { tillverkare: 'Demovia Medical', modell: 'Flow 300', kod: 'E-23', get larmtext() { return T('photo.occlusion'); } },
    svg: () => demoDisplay({ head: T('photo.highPrio'), code: 'E-23', text: T('photo.occlusion'), maker: 'Demovia Medical', model: 'Flow 300' }) },
  { id: 'skylt', get label() { return T('photo.demoPlate'); }, read: { tillverkare: 'Modellia Medical', modell: 'Vac 20', kod: '', larmtext: '' },
    svg: () => demoPlate({ maker: 'Modellia Medical', model: 'Vac 20', kind: T('photo.suction') }) },
  { id: 'okand', get label() { return T('photo.demoUnknown'); }, read: { tillverkare: 'Fingera Medical', modell: 'Lux 7', kod: 'A-12', get larmtext() { return T('photo.sensor'); } },
    svg: () => demoDisplay({ head: T('photo.alarmHead'), code: 'A-12', text: T('photo.sensor'), maker: 'Fingera Medical', model: 'Lux 7', bar: '#b8641c' }) },
  { id: 'pnr', get label() { return T('photo.demoPnr'); }, read: { tillverkare: 'Exempla Care', modell: 'Vista M5', kod: 'T-112', larmtext: 'PATIENT 19121212-1212' },
    svg: () => demoDisplay({ head: 'PATIENT 19121212-1212', code: 'T-112', text: T('photo.probe'), maker: 'Exempla Care', model: 'Vista M5', bar: '#35525a' }) },
  { id: 'tekniskt', guide: true, get label() { return T('photo.demoTech'); }, read: { tillverkare: 'Demovia Medical', modell: 'Flow 300', kod: 'E-92', get larmtext() { return T('photo.techFault'); } },
    svg: () => demoDisplay({ head: T('photo.highPrio'), code: 'E-92', text: T('photo.techFault'), maker: 'Demovia Medical', model: 'Flow 300' }) }
];
function demoDisplay({ head, code, text, maker, model, bar = '#c8372d' }) {
  return `<svg viewBox="0 0 240 160" aria-hidden="true" focusable="false" xmlns="http://www.w3.org/2000/svg">
<rect x="3" y="3" width="234" height="154" rx="16" fill="#cfd6da" stroke="#97a3a9" stroke-width="2"/>
<rect x="16" y="16" width="164" height="112" rx="8" fill="#0f2328"/>
<path d="M24 16h148a8 8 0 0 1 8 8v16H16V24a8 8 0 0 1 8-8z" fill="${bar}"/>
<text x="26" y="33" font-size="10.5" font-weight="700" fill="#fff">${esc(head)}</text>
<text x="26" y="78" font-family="ui-monospace,Menlo,Consolas,monospace" font-size="30" font-weight="700" fill="#fff">${esc(code)}</text>
<text x="26" y="100" font-size="11" font-weight="600" fill="#e3ecee">${esc(text)}</text>
<text x="26" y="118" font-size="9" fill="#8ea6ad">${esc(maker)}</text>
<circle cx="208" cy="38" r="11" fill="#f2f4f5" stroke="#8a969b"/><circle cx="208" cy="70" r="11" fill="#f2f4f5" stroke="#8a969b"/><circle cx="208" cy="102" r="11" fill="#d9483c" stroke="#8a969b"/>
<text x="16" y="147" font-size="12" font-weight="800" fill="#2f3f46">${esc(model)}</text>
</svg>`;
}
function demoPlate({ maker, model, kind }) {
  return `<svg viewBox="0 0 240 160" aria-hidden="true" focusable="false" xmlns="http://www.w3.org/2000/svg">
<rect x="3" y="3" width="234" height="154" rx="16" fill="#dfe4e7" stroke="#a5b0b5" stroke-width="2"/>
<rect x="30" y="20" width="180" height="120" rx="8" fill="#f8f7f1" stroke="#7d8a90" stroke-width="2"/>
<text x="44" y="46" font-size="15" font-weight="800" fill="#1d2b30">${esc(maker)}</text>
<text x="44" y="68" font-size="12" fill="#1d2b30">${esc(T('common.model'))}: <tspan font-weight="700">${esc(model)}</tspan></text>
<text x="44" y="87" font-size="10" fill="#3c4b51">${esc(kind)}</text>
<text x="44" y="106" font-size="9.5" fill="#3c4b51">230 V ~ 50 Hz, 90 VA</text>
<text x="44" y="123" font-size="9.5" fill="#3c4b51">${esc(T('photo.madeIn', { year: 2023 }))}</text>
</svg>`;
}

/* ----- Dialogen ----- */
ACT.photo = () => openPhoto();
function openPhoto() {
  if (PHOTO.o) PHOTO.o.close();
  photoReset();
  PHOTO.o = modal(html`<div class="photo" data-photo></div>`, { onClose: photoReset });
  drawPhoto('intro');
}
/* Allt om bilden glöms när dialogen stängs. */
function photoReset() {
  if (PHOTO.ctl) PHOTO.ctl.abort();
  Object.assign(PHOTO, { o: null, blob: null, canvas: null, ctl: null, read: null, demo: '', pick: '', manual: false });
}
const photoHead = (title) => html`<div class="modal-h"><h2 class="h2" tabindex="-1" data-focus>${title}</h2><button type="button" class="btn btn-icon btn-quiet" data-act="closeOverlay" aria-label="${T('common.close')}">${icon('x')}</button></div>`;
function photoTpl(state, msg) {
  if (state === 'intro') {
    const can = photoCanRead();
    return html`${photoHead(T('photo.title'))}
      <div class="modal-b">
        <div class="notice warn photo-remind" role="note">${icon('shield')}<div><strong>${T('photo.remind')}</strong>${T('photo.remindInfo')}</div></div>
        <p>${T('photo.info')}</p>
        ${can ? html`<div class="photo-pick">
            <label class="btn btn-primary btn-lg"><input type="file" id="phCam" class="sr" accept="image/*" capture="environment" data-change="photoFile">${icon('camera')}${T('photo.take')}</label>
            <label class="btn btn-lg"><input type="file" id="phFile" class="sr" accept="image/jpeg,image/png,image/webp" data-change="photoFile">${icon('upload')}${T('photo.choose')}</label>
          </div>`
          : html`<div class="notice">${icon('info')}<div>${!aiReady() ? html`${T('photo.needsAi')} ${aiWhyBtn()}` : localAi() ? T('photo.localNo') : T('photo.viewNo')} ${T('photo.orElse')}</div></div>`}
        ${S.settings.demoMode ? html`<div><h3 class="h3">${T('photo.tryIt')}</h3><p class="small muted">${T('photo.tryInfo')}</p>
          <div class="photo-demos">${PHOTO_DEMOS.filter(d => !d.guide).map(d => html`<button type="button" class="photo-demo" data-act="photoDemo" data-id="${d.id}">${raw(d.svg())}<span>${d.label}</span></button>`)}</div></div>` : ''}
        <p><button type="button" class="linkbtn" data-act="photoManual">${T('photo.manualInstead')}</button></p>
      </div>
      <div class="modal-f m-only"><button type="button" class="btn" data-act="closeOverlay">${T('common.close')}</button></div>`;
  }
  if (state === 'preview') {
    const demo = PHOTO_DEMOS.find(d => d.id === PHOTO.demo);
    return html`${photoHead(T('photo.check'))}
      <div class="modal-b">
        <div class="photo-frame" data-frame>${demo ? raw(demo.svg()) : ''}</div>
        <div class="notice warn">${icon('shield')}<div><strong>${T('photo.anyPatient')}</strong>${T('photo.retakeIf')} ${demo ? T('photo.demoRead') : T('photo.onlyRead')}</div></div>
      </div>
      <div class="modal-f"><button type="button" class="btn" data-act="photoAgain">${T('photo.again')}</button><button type="button" class="btn btn-primary" data-act="photoRead">${T('photo.read')}</button></div>`;
  }
  if (state === 'busy') {
    return html`${photoHead(T('photo.title'))}
      <div class="modal-b"><div class="typing">${dots()}<span>${msg || T('photo.reading')}</span></div></div>
      <div class="modal-f"><button type="button" class="btn" data-act="photoAgain">${T('common.cancel')}</button></div>`;
  }
  if (state === 'blocked') {
    return html`${photoHead(T('photo.aborted'))}
      <div class="modal-b"><div class="notice crit" role="alert">${icon('warn')}<div><strong>${T('photo.pnrFound')}</strong>${T('photo.pnrInfo')}</div></div></div>
      <div class="modal-f"><button type="button" class="btn" data-act="closeOverlay">${T('common.close')}</button><button type="button" class="btn btn-primary" data-act="photoAgain">${T('photo.again')}</button></div>`;
  }
  if (state === 'error') {
    return html`${photoHead(T('photo.failed'))}
      <div class="modal-b"><div class="notice warn" role="alert">${icon('warn')}<div>${msg}</div></div></div>
      <div class="modal-f"><button type="button" class="btn" data-act="photoManual">${T('photo.pickSelf')}</button>${PHOTO.blob || PHOTO.demo ? html`<button type="button" class="btn" data-act="photoRead">${T('common.retry')}</button>` : ''}<button type="button" class="btn btn-primary" data-act="photoAgain">${T('photo.again')}</button></div>`;
  }
  /* Resultat: det som lästes av, i fält som går att rätta, och matchningen mot biblioteket. */
  const r = PHOTO.read || PHOTO_EMPTY, demo = PHOTO_DEMOS.find(d => d.id === PHOTO.demo);
  const fld = (id, label, val, max, cls = '', ph = '') => html`<div class="field"><label for="${id}">${label}</label><input class="input ${cls}" id="${id}" value="${val}" maxlength="${max}" placeholder="${ph}" autocomplete="off" spellcheck="false" data-input="photoField"></div>`;
  return html`${photoHead(PHOTO.manual ? T('photo.pick') : T('photo.result'))}
    <div class="modal-b">
      <p class="small muted">${PHOTO.manual ? T('photo.typeOrPick') : demo ? T('photo.demoResult') : T('photo.aiResult')}</p>
      <div class="formgrid">${fld('phMaker', T('common.maker'), r.maker, 60)}${fld('phModel', T('common.model'), r.model, 60)}${fld('phCode', T('common.alarmCode'), r.code, 24, 'code', T('alarm.eg', { code: 'E-23' }))}${fld('phText', T('alarm.text'), r.text, 120)}</div>
      <div class="photo-match" data-ph-match aria-live="polite"></div>
    </div>
    <div class="modal-f" data-ph-foot></div>`;
}
function drawPhoto(state, msg = '') {
  if (!PHOTO.o) return;
  const box = $('[data-photo]', PHOTO.o.body);
  setHTML(box, photoTpl(state, msg));
  if (state === 'preview' && PHOTO.canvas) $('[data-frame]', box).appendChild(PHOTO.canvas);
  if (state === 'result') drawPhotoMatch();
  const f = $('[data-focus]', box);
  if (f) f.focus();
  if (state === 'busy') announce(msg || T('photo.reading'));
}
ACT.photoAgain = () => { if (PHOTO.ctl) PHOTO.ctl.abort(); Object.assign(PHOTO, { blob: null, canvas: null, read: null, demo: '', pick: '', manual: false }); drawPhoto('intro'); };
ACT.photoDemo = el => { PHOTO.demo = el.dataset.id; PHOTO.blob = null; PHOTO.canvas = null; drawPhoto('preview'); };
ACT.photoManual = () => { if (PHOTO.ctl) PHOTO.ctl.abort(); Object.assign(PHOTO, { blob: null, canvas: null, demo: '', pick: '', manual: true, read: { ...PHOTO_EMPTY } }); drawPhoto('result'); };

/* Bilden förminskas och kodas om till JPEG. Det tar också bort metadata som plats och tid. */
CHANGE.photoFile = async el => {
  const file = el.files && el.files[0];
  el.value = '';
  if (!file || !PHOTO.o) return;
  if (file.type && !/^image\//.test(file.type)) { drawPhoto('error', T('photo.notImage')); return; }
  /* Avbryter personen, eller stänger dialogen, medan bilden förbereds släpps bilden utan att visas. */
  if (PHOTO.ctl) PHOTO.ctl.abort();
  const ctl = PHOTO.ctl = new AbortController(), gone = () => ctl.signal.aborted || PHOTO.ctl !== ctl || !PHOTO.o;
  drawPhoto('busy', T('photo.preparing'));
  let shot;
  try { shot = await shrinkPhoto(file); }
  catch (e) { if (!gone()) { PHOTO.ctl = null; drawPhoto('error', T('photo.notOpened')); } return; }
  if (gone()) return;
  Object.assign(PHOTO, shot, { ctl: null, demo: '' });
  drawPhoto('preview');
};
async function shrinkPhoto(file) {
  const bmp = await createImageBitmap(file);
  try {
    const k = Math.min(1, PHOTO_MAX / Math.max(bmp.width, bmp.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(bmp.width * k)); canvas.height = Math.max(1, Math.round(bmp.height * k));
    canvas.getContext('2d').drawImage(bmp, 0, 0, canvas.width, canvas.height);
    canvas.setAttribute('role', 'img');
    canvas.setAttribute('aria-label', T('photo.imageLabel'));
    const blob = await new Promise((res, rej) => canvas.toBlob(b => (b ? res(b) : rej(new Error('toBlob'))), 'image/jpeg', 0.85));
    return { blob, canvas };
  } finally { if (bmp.close) bmp.close(); }
}

ACT.photoRead = async () => {
  const demo = PHOTO_DEMOS.find(d => d.id === PHOTO.demo);
  if (!PHOTO.o || (!demo && !PHOTO.blob)) return;
  if (PHOTO.ctl) PHOTO.ctl.abort();
  const ctl = PHOTO.ctl = new AbortController();
  drawPhoto('busy');
  let r;
  try {
    if (demo) { await new Promise(res => setTimeout(res, 350)); r = { ...demo.read }; }
    else r = await readDevicePhoto(PHOTO.blob, ctl.signal);
  } catch (e) {
    if (ctl.signal.aborted || PHOTO.ctl !== ctl) return;
    PHOTO.ctl = null;
    const code = e && e.code;
    drawPhoto('error', code === 'images_unavailable' ? T('photo.viewNo') + ' ' + T('photo.orElse') : (aiFail(e) || T('photo.abortedMsg')));
    return;
  }
  if (ctl.signal.aborted || PHOTO.ctl !== ctl || !PHOTO.o) return;
  /* Bilden behövs inte längre. */
  Object.assign(PHOTO, { ctl: null, blob: null, canvas: null });
  const read = cleanReading(r);
  if (read.blocked) { Object.assign(PHOTO, { read: null, demo: '' }); drawPhoto('blocked'); return; }
  delete read.blocked;
  Object.assign(PHOTO, { read, pick: '', manual: false });
  drawPhoto('result');
};

/* Bara de fyra fälten används. Liknar något i svaret ett personnummer, eller har modellen markerat
   patientuppgifter, stoppas hela avläsningen. */
const PHOTO_CODE_OK = /^[\p{L}\p{N}][\p{L}\p{N}\s\-–‑.:]{0,19}$/u;
function cleanReading(r) {
  const o = isObj(r) ? r : {};
  const str = (v, n) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, n) : '');
  const code = str(o.kod, 24).toUpperCase();
  const read = { maker: str(o.tillverkare, 60), model: str(o.modell, 60), code: PHOTO_CODE_OK.test(code) ? code : '', text: str(o.larmtext, 120) };
  const blocked = o.patientuppgifter === true || findPNR(JSON.stringify(o)).length > 0 || Object.values(read).some(v => findPNR(v).length > 0);
  return { ...read, blocked };
}

/* ----- Matchning mot apparatbiblioteket ----- */
const squash = s => String(s || '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '');
const wordsOf = s => String(s || '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
/* 3 = samma modell, 2 = avläsningen innehåller modellen, 1 = modellen eller namnet innehåller avläsningen. */
function modelScore(d, model) {
  if (model.length < 2) return 0;
  const dm = squash(d.model), dn = squash(d.name);
  if (dm && dm === model) return 3;
  if (dm.length >= 3 && model.includes(dm)) return 2;
  if (model.length >= 3 && ((dm && dm.includes(model)) || dn.includes(model))) return 1;
  return 0;
}
function makerHit(d, raw) {
  const a = squash(raw), b = squash(d.manufacturer);
  if (a.length < 3 || !b) return 0;
  if (a === b || a.includes(b) || b.includes(a)) return 1;
  const w = wordsOf(raw)[0] || '', v = wordsOf(d.manufacturer)[0] || '';
  return w.length >= 4 && w === v ? 1 : 0;
}
/* Larmtexten (OCKLUSION NEDSTRÖMS) hittar koden i larmregistret när den bara står vid en kod. */
function alarmByText(alarms, text) {
  const t = squash(text);
  if (t.length < 5) return '';
  const hits = Object.entries(alarms || {}).filter(([, e]) => { const l = squash(e && !e.range ? e.label : ''); return l.length >= 5 && (t.includes(l) || l.includes(t)); });
  return hits.length === 1 ? hits[0][0] : '';
}
function photoRow(d, r) {
  const m = manualFor(d), alarms = m ? alarmsOf(m) : {};
  const hit = r.code && canonCode(r.code) ? matchAlarm(alarms, r.code) : null;
  const textKey = hit ? '' : alarmByText(alarms, r.text);
  return { d, manual: !!m, model: modelScore(d, squash(r.model)), maker: makerHit(d, r.maker), codeKey: hit ? hit.key : textKey, viaText: !!textKey };
}
/* match: en apparat. choose: flera kan stämma. none: inget i biblioteket stämmer. empty: inget lästes av.
   Har en modell lästs av måste modellen stämma. Annars avgör tillverkaren och larmkoden (eller larmtexten). */
function photoMatch(r) {
  const rows = devices().map(d => photoRow(d, r));
  const model = squash(r.model), maker = squash(r.maker);
  if (!(model || maker || canonCode(r.code) || squash(r.text))) return { status: 'empty', rows: [], sugg: [] };
  let list;
  if (model.length >= 2) list = rows.filter(x => x.model);
  else {
    list = maker ? rows.filter(x => x.maker) : [];
    const coded = (list.length ? list : rows).filter(x => x.codeKey);
    if (coded.length) list = coded;
  }
  const rank = x => x.model * 4 + x.maker * 2 + (x.codeKey ? 1 : 0);
  list.sort((a, b) => rank(b) - rank(a));
  if (list.length > 1 && rank(list[0]) > rank(list[1])) list = [list[0]];
  if (list.length === 1) return { status: 'match', rows: list, sugg: [] };
  if (list.length > 1) return { status: 'choose', rows: list, sugg: [] };
  const sugg = rows.filter(x => x.maker || x.codeKey).sort((a, b) => rank(b) - rank(a)).slice(0, 4);
  return { status: 'none', rows: [], sugg };
}

function photoFields() {
  const v = id => { const el = PHOTO.o && $('#' + id, PHOTO.o.body); return el ? el.value.replace(/\s+/g, ' ').trim() : ''; };
  return { maker: v('phMaker'), model: v('phModel'), code: v('phCode').toUpperCase(), text: v('phText') };
}
INPUT.photoField = debounce(() => { if (!PHOTO.o) return; PHOTO.read = photoFields(); drawPhotoMatch(); }, 250);
ACT.photoPick = el => { PHOTO.pick = el.dataset.id || ''; drawPhotoMatch(); const b = PHOTO.o && $('[data-ph-foot] .btn-primary', PHOTO.o.body); if (b) b.focus(); };
CHANGE.photoPickSel = el => { if (el.value) ACT.photoPick({ dataset: { id: el.value } }); };

const candTpl = x => html`<button type="button" class="photo-cand" data-act="photoPick" data-id="${x.d.id}">${devIcon(x.d)}<span class="grow"><strong>${x.d.name}</strong><span class="small muted">${[makerLine(x.d), whereOf(x.d)].filter(Boolean).join(', ')}</span></span>${icon('right')}</button>`;
const CAND_FEW = 6; /* fler än så, till exempel tio likadana pumpar, väljs i en lista */
const pickSelTpl = (list = devices()) => html`<div class="field"><label for="phPick">${T('photo.pickSelf')}</label><select class="select" id="phPick" data-change="photoPickSel"><option value="">${T('photo.pick')}</option>${list.map(d => html`<option value="${d.id}">${labelOf(d)}</option>`)}</select></div>`;
function whyText(x, r, picked) {
  if (picked) return T('photo.byYou');
  const d = x.d, codeRead = !!canonCode(r.code), codeHit = codeRead && x.codeKey && !x.viaText;
  if (x.model === 3) return x.maker ? T('photo.bothMatch') : T('photo.modelMatch');
  if (x.model) return T('photo.modelLike', { model: d.model || d.name });
  if (x.maker && x.codeKey) return codeHit ? T('photo.makerCode', { code: r.code }) : T('photo.makerText');
  if (x.maker) return T('photo.makerMatch');
  if (codeHit) return T('photo.onlyCode', { code: r.code, device: d.name });
  return T('photo.onlyText', { device: d.name });
}
function drawPhotoMatch() {
  if (!PHOTO.o) return;
  const box = $('[data-ph-match]', PHOTO.o.body), foot = $('[data-ph-foot]', PHOTO.o.body);
  if (!box || !foot) return;
  const r = PHOTO.read || PHOTO_EMPTY, again = html`<button type="button" class="btn" data-act="photoAgain">${icon('camera')}${PHOTO.manual ? T('alarm.photoBtn') : T('photo.again')}</button>`;
  if (Object.values(r).some(v => findPNR(v).length)) {
    setHTML(box, html`<div class="notice crit" role="alert">${icon('warn')}<div><strong>${T('photo.pnrRemove')}</strong>${T('photo.pnrFields')}</div></div>`);
    setHTML(foot, again);
    return;
  }
  const m = photoMatch(r), pd = PHOTO.pick && deviceById(PHOTO.pick);
  const x = pd ? photoRow(pd, r) : m.status === 'match' ? m.rows[0] : null;
  if (x) {
    const d = x.d, codeRead = !!canonCode(r.code);
    /* Koden för larmläget: den avlästa koden, eller koden som larmtexten står vid i manualen. */
    const code = codeRead ? r.code : x.viaText ? x.codeKey : '';
    const notes = [];
    if (codeRead && x.manual && !x.codeKey) notes.push(T('photo.codeMissing', { code: r.code }));
    if (codeRead && x.viaText) notes.push(T('photo.codeAtText', { code: r.code, other: x.codeKey }));
    if (!codeRead && x.viaText) notes.push(T('photo.textAt', { code: x.codeKey }));
    if (!x.manual) notes.push(T('photo.noManual'));
    const useCode = codeRead && x.viaText ? x.codeKey : code;
    setHTML(box, html`<h3 class="h3">${pd ? T('photo.chosenDevice') : T('photo.foundDevice')}</h3>
      <div class="filecard">${devIcon(d)}<div class="grow"><strong>${d.name}</strong><div class="small muted">${[makerLine(d), whereOf(d)].filter(Boolean).join(', ')}</div></div><span class="badge b-ok">${icon('check')}${pd ? T('photo.chosen') : T('photo.found')}</span></div>
      <p class="small">${whyText(x, r, !!pd)} ${notes.join(' ')} ${m.status !== 'match' || pd ? html`<button type="button" class="linkbtn" data-act="photoPick" data-id="">${T('photo.change')}</button>` : ''}</p>`);
    setHTML(foot, html`${again}${x.manual && useCode
      ? html`<button type="button" class="btn" data-act="photoGo" data-go="device" data-id="${d.id}">${T('photo.open')}</button><button type="button" class="btn btn-primary" data-act="photoGo" data-go="alarm" data-id="${d.id}" data-code="${useCode}">${icon('bell')}${T('photo.lookUp', { code: useCode })}</button>`
      : html`<button type="button" class="btn btn-primary" data-act="photoGo" data-go="device" data-id="${d.id}">${T('photo.openDevice', { device: d.name })}</button>`}`);
    return;
  }
  const codeRead = !!canonCode(r.code);
  const allBtn = codeRead ? html`<button type="button" class="btn btn-primary" data-act="photoGo" data-go="alarm" data-id="" data-code="${r.code}">${icon('bell')}${T('photo.searchAll', { code: r.code })}</button>` : '';
  if (m.status === 'choose') {
    setHTML(box, html`<h3 class="h3">${T('photo.several')}</h3><p class="small">${T('photo.severalInfo')}</p><div class="photo-cands">${m.rows.slice(0, CAND_FEW).map(candTpl)}</div>${m.rows.length > CAND_FEW ? pickSelTpl(m.rows.map(x => x.d)) : ''}`);
    setHTML(foot, html`${again}${allBtn}`);
    return;
  }
  setHTML(box, html`<div class="notice">${icon('search-x')}<div>${m.status === 'empty'
      ? (PHOTO.manual ? html`<strong>${T('photo.pick')}</strong>${T('photo.pickInfo')}` : html`<strong>${T('photo.nothing')}</strong>${T('photo.nothingInfo')}`)
      : html`<strong>${T('photo.notFound')}</strong>${T('photo.notFoundInfo')}`}</div></div>
    ${m.sugg.length ? html`<div><h3 class="h3">${T('photo.maybe')}</h3><div class="photo-cands">${m.sugg.map(candTpl)}</div></div>` : ''}
    ${pickSelTpl()}`);
  setHTML(foot, html`${again}<button type="button" class="btn" data-act="photoGo" data-go="library">${T('home.showAll')}</button>${allBtn}`);
}

/* Öppnar apparaten eller larmläget. Bilden och avläsningen glöms när dialogen stängs. */
ACT.photoGo = el => {
  const pnr = PHOTO.o && $$('[data-input="photoField"]', PHOTO.o.body).find(i => findPNR(i.value).length);
  if (pnr) { badField(pnr, T('photo.pnrToast')); return; }
  const go = el.dataset.go, id = el.dataset.id || '', code = el.dataset.code || '';
  if (PHOTO.o) PHOTO.o.close();
  if (go === 'alarm') openAlarmWith(code, id);
  else if (go === 'device' && id) location.hash = '#enhet-' + id;
  else location.hash = '#enheter';
};
function openAlarmWith(code, dev) {
  const f = $('#alCode') && $('#alCode').form;
  if (ROUTE.name === 'larm' && f) {
    f.elements.code.value = code;
    if (f.elements.scope) { f.elements.scope.value = dev || ''; UI.alarmDev = f.elements.scope.value; drawAlarmChips(); }
    FORM.alarm(f);
    return;
  }
  UI.pendingAlarm = { code, dev };
  location.hash = '#larm';
}

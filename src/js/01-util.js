'use strict';
/* ===== Cleamu: grundfunktioner ===== */
/* Exempeldatan på det språk som visas. Den heter window.LOTSA_DEMO från tiden då appen hette Lotsa. Namnet syns
   aldrig för användaren, och demo.js, build.mjs och testerna använder det, så det behålls. Byts i useDemo (02-store.js). */
let DEMO = window.LOTSA_DEMO || { devices: [], manuals: [], tips: [], flags: [], reports: [], courses: [], certs: [], staff: [], stats: null };
for (const k of ['courses', 'certs', 'staff']) if (!Array.isArray(DEMO[k])) DEMO[k] = [];
/* Appens adress (artefakten, eller sidan själv i fristående läge). Används i QR-koder. Kan ändras under Inställningar. */
const ARTIFACT_URL = STANDALONE && /^https?:$/.test(location.protocol) ? location.href.split('#')[0] : 'https://claude.ai/artifact/Ld1mdvoVqrePFL7QeFHrdD';
const BRAND = 'Cleamu';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ESC[c]);
const raw = s => ({ __raw: String(s ?? '') });
const isRaw = v => v && typeof v === 'object' && typeof v.__raw === 'string';
function part(v) {
  if (v === null || v === undefined || v === false || v === true) return '';
  if (Array.isArray(v)) return v.map(part).join('');
  if (isRaw(v)) return v.__raw;
  return esc(v);
}
/* Mallsträng som alltid escapar insatta värden. Text från databasen, manualer och AI går aldrig in som HTML. */
function html(strings, ...vals) {
  let out = '';
  strings.forEach((s, i) => { out += s; if (i < vals.length) out += part(vals[i]); });
  return raw(out);
}
const setHTML = (el, tpl) => { if (el) el.innerHTML = part(tpl); };
const icon = (name, cls = '') => raw(`<svg class="ic ${cls}" viewBox="0 0 24 24" aria-hidden="true"><use href="#i-${name}"/></svg>`);

const pad = n => String(n).padStart(2, '0');
const dayKey = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const monthName = d => I18N.texts['time.months'][d.getMonth()];
function fmtDate(v) {
  if (!v) return '';
  const d = typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) ? new Date(v + 'T12:00:00') : new Date(v);
  if (isNaN(d)) return '';
  return `${d.getDate()} ${monthName(d)} ${d.getFullYear()}`;
}
const fmtTime = v => { const d = new Date(v); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };
function fmtWhen(v) {
  if (!v) return '';
  const d = new Date(v), now = new Date();
  const days = Math.round((new Date(now.getFullYear(), now.getMonth(), now.getDate()) - new Date(d.getFullYear(), d.getMonth(), d.getDate())) / 864e5);
  if (days === 0) return T('time.today', { time: fmtTime(d) });
  if (days === 1) return T('time.yesterday', { time: fmtTime(d) });
  if (days < 7) return T('time.daysAgo', { n: days, time: fmtTime(d) });
  return `${d.getDate()} ${monthName(d)}${d.getFullYear() !== now.getFullYear() ? ' ' + d.getFullYear() : ''} ${fmtTime(d)}`;
}
function relToMs(rel) {
  if (!rel) return 0;
  const d = new Date();
  const [h, m] = rel.hm.split(':').map(Number);
  d.setHours(h, m, 0, 0);
  d.setDate(d.getDate() - rel.da);
  if (d.getTime() > Date.now()) d.setDate(d.getDate() - 1);
  return d.getTime();
}
function monthsSince(iso) {
  if (!iso) return null;
  const d = new Date(iso + (String(iso).length === 10 ? 'T12:00:00' : ''));
  if (isNaN(d)) return null;
  const n = new Date();
  return Math.max(0, (n.getFullYear() - d.getFullYear()) * 12 + (n.getMonth() - d.getMonth()) - (n.getDate() < d.getDate() ? 1 : 0));
}
function ageLabel(m) {
  if (m === null) return T('time.ageUnknown');
  if (m < 1) return T('time.ageNew');
  const y = Math.floor(m / 12), r = m % 12;
  return [y ? T('time.nYears', { n: y }) : '', r ? T('time.nMonths', { n: r }) : ''].filter(Boolean).join(' ');
}
const nf = n => Number(n).toLocaleString(I18N.locale);
const uid = () => Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-5);
const slug = s => String(s).toLowerCase().replace(/[åä]/g, 'a').replace(/ö/g, 'o').replace(/é/g, 'e').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 28) || 'enhet';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const sum = a => a.reduce((s, v) => s + v, 0);
const isObj = v => v && typeof v === 'object' && !Array.isArray(v);
const clone = v => (v === undefined ? undefined : JSON.parse(JSON.stringify(v)));
const sleep = ms => new Promise(r => setTimeout(r, ms));
const nextFrame = () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));

/* ----- Språk -----
   Texten i gränssnittet ligger i en fil per språk, src/lang/<kod>.js, och hämtas med T('avsnitt.nyckel', { värden }).
   - {namn} i texten byts mot värdet med samma namn. {brand} är alltid appens namn, och {n} skrivs som ett tal.
   - Har texten formerna one och other väljs form efter talet n.
   - Är ett värde en mall, till exempel en länk, blir svaret en mall. Texten runt den är fortfarande ren text.
   Slå upp texten när den ska visas. En text som sparas i en konstant följer inte med när språket byts. Tabeller med
   texter görs med textMap, eller med get label() { return T('…'); }.
   Manualens text, exempeldatan och prompterna till AI:n ligger inte i språkfilerna. */
const LANG_CODES = Object.keys(LANGS);
const TEXTS = Object.fromEntries(LANG_CODES.map(c => [c, flatTexts(LANGS[c])]));
const I18N = { code: '', texts: {}, locale: '', plural: null };
/* Ett avsnitt, eller en text med böjningsformer: { one: '…', other: '…' }. */
function flatTexts(o, pre = '', out = {}) {
  for (const [k, v] of Object.entries(o)) {
    if (isObj(v) && !Object.keys(v).every(x => /^(zero|one|two|few|many|other)$/.test(x))) flatTexts(v, pre + k + '.', out);
    else out[pre + k] = v;
  }
  return out;
}
function setLang(code) {
  const texts = TEXTS[code];
  Object.assign(I18N, { code, texts, locale: texts.locale, plural: new Intl.PluralRules(texts.locale) });
}
setLang('sv');
function T(key, p = {}) {
  let t = I18N.texts[key];
  if (t === undefined) { console.error(`Texten ${key} saknas i src/lang/${I18N.code}.js`); t = TEXTS.sv[key] ?? key; }
  if (isObj(t)) t = t[I18N.plural.select(Number(p.n))] || t.other;
  if (!t.includes('{')) return t;
  /* Vartannat stycke är ett namn. */
  const bits = t.split(/\{(\w+)\}/), vals = bits.map((k, i) => {
    if (i % 2 === 0) return k;
    if (k === 'brand') return BRAND;
    if (!(k in p) || p[k] === undefined) { console.error(`Värdet ${k} saknas till texten ${key}`); return ''; }
    return k === 'n' && typeof p.n === 'number' ? nf(p.n) : p[k];
  });
  return vals.some(v => isRaw(v) || Array.isArray(v)) ? raw(vals.map(part).join('')) : vals.map(v => (v === null || v === false ? '' : v)).join('');
}
/* En text som sparas, till exempel i händelseloggen, sparas som nyckel och värden och inte som en färdig mening. Då
   visas den på det språk som läsaren har valt: txText(tx('log.ev.tipOk')). Ett värde kan själv vara en tx(…). Flera
   meningar skrivs i en lista. Text som en person har skrivit, och text från äldre versioner av appen, är en vanlig
   sträng och visas som den är. Nycklarna ligger kvar i det som är sparat, så de får aldrig byta namn eller tas bort.
   De står i listan SAVED i test/sprak.mjs.
   En text som bara ligger kvar i minnet medan personen gör annat, till exempel ett besked på ett kort, är en funktion:
   () => T('…'). Då följer den också med när språket byts, och nyckeln är inte låst. */
const tx = (key, p) => (p ? { key, p } : { key });
const txText = v => (typeof v === 'function' ? v() : Array.isArray(v) ? v.map(txText).filter(Boolean).join(' ') : isObj(v) ? (v.key ? T(v.key, Object.fromEntries(Object.entries(v.p || {}).map(([k, x]) => [k, txText(x)]))) : '') : v);
/* En tabell med texter som följer språket: textMap('ui.cats', ['ecg']).ecg är T('ui.cats.ecg'). */
const textMap = (pre, keys) => Object.defineProperties({}, Object.fromEntries(keys.map(k => [k, { enumerable: true, get: () => T(`${pre}.${k}`) }])));
/* Bokstavsordning på det språk som visas. */
const byText = (a, b) => String(a).localeCompare(String(b), I18N.locale);

/* ----- Långa arbeten i korta bitar -----
   Webbläsaren kan varken rita eller ta emot tryck medan ett skript räknar. En manual på 500 sidor tar några tiondels
   sekunder att gå igenom i en telefon, och mer om flera manualer söks. Därför lämnar långa arbeten över till
   webbläsaren ungefär var åttonde millisekund: await breathe() mellan varven. Bitarna räknas gemensamt, så två arbeten
   samtidigt ger inte dubbelt så långa stopp. */
const SLICE = 8;
/* Ett meddelande till sig själv, inte setTimeout: i en flik i bakgrunden bromsas setTimeout till en gång i sekunden. */
const yieldNow = (() => {
  if (typeof MessageChannel !== 'function') return () => sleep(0);
  const ch = new MessageChannel(), wait = [];
  ch.port1.onmessage = () => { const go = wait.shift(); if (go) go(); };
  return () => new Promise(r => { wait.push(r); ch.port2.postMessage(0); });
})();
let sliceAt = 0;
async function breathe() {
  const used = Date.now() - sliceAt;
  if (used >= 0 && used < SLICE) return; /* mindre än noll: klockan har ställts om */
  await yieldNow();
  sliceAt = Date.now();
}
/* Kör en generator med andrum mellan stegen. Samma generator kan köras rakt igenom där svaret behövs direkt. */
async function inSteps(job) {
  for (;;) {
    const r = job.next();
    if (r.done) return r.value;
    await breathe();
  }
}
/* Ett arbete som flera väntar på görs bara en gång. */
const running = new Map();
function shared(key, fn) {
  if (!running.has(key)) running.set(key, fn().finally(() => running.delete(key)));
  return running.get(key);
}
/* Kör fn på allt i listan, högst n åt gången. */
async function inLanes(list, n, fn) {
  let i = 0;
  await Promise.all(Array.from({ length: Math.min(n, list.length) }, async () => { while (i < list.length) await fn(list[i++]); }));
}

function debounce(fn, ms) { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; }
function deepMerge(a, b) {
  if (!isObj(a) || !isObj(b)) return clone(b);
  const o = { ...a };
  for (const k of Object.keys(b)) o[k] = isObj(b[k]) && isObj(a[k]) ? deepMerge(a[k], b[k]) : clone(b[k]);
  return o;
}
const hashKey = s => { let h = 5381; for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) >>> 0; return 'k' + h.toString(36); };
const listText = a => (a.length > 1 ? `${a.slice(0, -1).join(', ')} ${T('common.and')} ${a[a.length - 1]}` : a.join(''));
const trunc = (s, n) => { s = String(s || ''); return s.length > n ? s.slice(0, n - 1).trimEnd() + '…' : s; };
/* Samma innehåll ger samma text, oavsett i vilken ordning fälten står. */
const canon = v => JSON.stringify(v, (k, x) => (isObj(x) ? Object.fromEntries(Object.keys(x).sort().map(y => [y, x[y]])) : x));

/* ----- Manualens utgåva -----
   Kurser, kompetensintyg, snabbkort och svar hör till en viss uppladdning av manualen. En uppladdad manual
   känns igen på när den laddades upp. Exempelmanualernas uppladdningstid räknas om från i dag (hydrateDemo),
   så de har i stället ett fast tal, rev, räknat ur texten. Annars skulle allt som gjorts ur en exempelmanual
   se ut att höra till en gammal manual dagen efter. */
const manRev = m => (m ? m.rev || m.uploadedAt || 0 : 0);
/* Tidigare sparades exempelmanualens uppladdningstid som utgåva. Den känns igen på klockslaget. */
function sameRev(rev, m) {
  if (!m) return false;
  rev = Number(rev) || 0;
  if (rev === manRev(m)) return true;
  return !!m.rev && !!m.uploadedRel && rev > 1e12 && rev % 60000 === 0 && fmtTime(rev) === m.uploadedRel.hm;
}

const scripts = new Map();
function loadScript(src) {
  if (!scripts.has(src)) {
    scripts.set(src, new Promise((res, rej) => {
      const s = document.createElement('script');
      s.src = src; s.async = true;
      s.onload = () => res();
      s.onerror = () => { scripts.delete(src); rej(new Error('Kunde inte ladda ' + src)); };
      document.head.append(s);
    }));
  }
  return scripts.get(src);
}

/* ----- Aviseringar och överlägg ----- */
/* msg är text eller en mall med en länk. En länk ska hinna läsas och tryckas på, så den visas längre. I en telefon ligger
   aviseringen över sidans överkant. Därför visas bara den senaste med länk, och den försvinner när man har följt länken. */
function toast(msg, kind = '') {
  const el = document.createElement('div'), link = isRaw(msg);
  if (link) $$('#toasts .has-link').forEach(x => x.remove());
  el.className = `toast ${kind} ${link ? 'has-link' : ''}`;
  el.setAttribute('role', kind === 'crit' ? 'alert' : 'status');
  setHTML(el, html`${icon(kind === 'crit' ? 'warn' : 'check')}<span>${msg}</span>`);
  if (link) el.addEventListener('click', e => { if (e.target.closest('a')) setTimeout(() => el.remove(), 0); });
  $('#toasts').append(el);
  setTimeout(() => el.remove(), link ? 9000 : kind === 'crit' ? 6500 : 3800);
}
const overlays = [];
function overlayTabStops(node) {
  return [...node.querySelectorAll('button,[href],input,textarea,select,[tabindex],[contenteditable],summary')]
    .filter(el => el.tabIndex >= 0 && !el.matches(':disabled') && !el.closest('[inert]') &&
      el.getClientRects().length && getComputedStyle(el).visibility === 'visible')
    .sort((a, b) => (a.tabIndex || Infinity) - (b.tabIndex || Infinity));
}
/* Väljare som hittar samma knapp eller fält igen när listan runt det har ritats om. */
function focusSel(el) {
  if (!el || !el.dataset) return '';
  if (el.id) return '#' + CSS.escape(el.id);
  if (!el.dataset.act) return '';
  return Object.entries(el.dataset).map(([k, v]) => `[data-${k.replace(/[A-Z]/g, c => '-' + c.toLowerCase())}="${CSS.escape(v)}"]`).join('');
}
function openOverlay(node, { onClose } = {}) {
  const prev = document.activeElement, sel = focusSel(prev);
  let back = null;
  $('#overlays').append(node);
  const o = {
    node,
    close() {
      if (!node.isConnected) return;
      node.remove();
      if (back) back.destroy();
      const i = overlays.indexOf(o);
      if (i >= 0) overlays.splice(i, 1);
      if (onClose) onClose();
      /* Fokus går tillbaka dit personen var, även om listan har ritats om medan rutan var öppen. */
      const from = prev && prev.isConnected ? prev : sel && $(sel);
      if (from && from.focus) from.focus();
    }
  };
  overlays.push(o);
  /* Bakåt i en Android-telefon stänger rutan i stället för att byta sida. I guiden går Bakåt till förra steget. */
  if (window.CloseWatcher && !TOUR.on) { back = new CloseWatcher(); back.onclose = () => o.close(); }
  node.tabIndex = -1;
  const stops = overlayTabStops(node);
  (stops.find(el => el.hasAttribute('autofocus')) || stops[0] || node).focus();
  return o;
}
function closeAllOverlays() { [...overlays].reverse().forEach(o => o.close()); }
/* Under rundturen och demon ligger guidens ruta över dialogerna och har tangentbordet (09-about-tour.js). */
document.addEventListener('keydown', e => {
  const overlay = overlays[overlays.length - 1];
  if (!overlay || TOUR.on) return;
  if (e.key === 'Escape') { e.preventDefault(); overlay.close(); return; }
  if (e.key !== 'Tab') return;
  const stops = overlayTabStops(overlay.node), index = stops.indexOf(document.activeElement);
  if (index < 0 || (e.shiftKey ? index === 0 : index === stops.length - 1)) {
    e.preventDefault();
    (stops[e.shiftKey ? stops.length - 1 : 0] || overlay.node).focus();
  }
});
document.addEventListener('focusin', e => {
  const overlay = overlays[overlays.length - 1];
  if (overlay && !TOUR.on && !overlay.node.contains(e.target)) {
    (overlayTabStops(overlay.node)[0] || overlay.node).focus();
  }
});
function modal(tpl, { wide = false, onClose } = {}) {
  const s = document.createElement('div');
  s.className = 'scrim';
  setHTML(s, html`<div class="modal ${wide ? 'wide' : ''}" role="dialog" aria-modal="true">${tpl}</div>`);
  const o = openOverlay(s, { onClose });
  s.addEventListener('mousedown', e => { if (e.target === s) o.close(); });
  o.body = s.firstElementChild;
  return o;
}
function drawer(tpl, { onClose } = {}) {
  const w = document.createElement('div');
  setHTML(w, html`<div class="drawer-scrim" data-act="closeOverlay"></div><aside class="drawer" role="dialog" aria-modal="true">${tpl}</aside>`);
  const o = openOverlay(w, { onClose });
  o.body = w.querySelector('.drawer');
  return o;
}
/* text är en mening eller en mall, till exempel en lista med det som ska sparas. */
function confirmBox({ title, text, ok = 'OK', danger = false }) {
  return new Promise(resolve => {
    let done = false;
    const m = modal(html`
      <div class="modal-h"><h2 class="h2">${title}</h2></div>
      <div class="modal-b">${isRaw(text) ? text : html`<p>${text}</p>`}</div>
      <div class="modal-f"><button class="btn" data-x="no">${T('common.cancel')}</button><button class="btn ${danger ? 'btn-crit' : 'btn-primary'}" data-x="yes" autofocus>${ok}</button></div>`,
      { onClose: () => { if (!done) resolve(false); } });
    m.body.addEventListener('click', e => {
      const b = e.target.closest('[data-x]');
      if (!b) return;
      done = true; m.close(); resolve(b.dataset.x === 'yes');
    });
  });
}
async function copyText(text, okMsg = T('common.copied')) {
  try { await navigator.clipboard.writeText(text); toast(okMsg); }
  catch (e) {
    modal(html`<div class="modal-h"><h2 class="h2">${T('common.copyTitle')}</h2><button class="btn btn-icon btn-quiet" data-act="closeOverlay" aria-label="${T('common.close')}">${icon('x')}</button></div>
      <div class="modal-b"><p class="hint">${T('common.copyHelp')}</p><textarea class="textarea" rows="10" readonly autofocus>${text}</textarea></div>
      <div class="modal-f m-only"><button type="button" class="btn" data-act="closeOverlay">${T('common.close')}</button></div>`);
  }
}

/* ----- Händelser: en lyssnare per typ, åtgärder slås upp på data-attribut ----- */
const ACT = {}, FORM = {}, INPUT = {}, CHANGE = {};
document.addEventListener('click', e => {
  const el = e.target.closest('[data-act]');
  if (!el || el.disabled) return;
  const fn = ACT[el.dataset.act];
  if (!fn) return;
  if (el.tagName === 'A' && (el.getAttribute('href') || '#') === '#') e.preventDefault();
  fn(el, e);
});
document.addEventListener('submit', e => {
  const f = e.target.closest('form');
  if (!f) return;
  e.preventDefault();
  const fn = FORM[f.dataset.form];
  if (fn) fn(f, e);
});
document.addEventListener('input', e => {
  const el = e.target.closest('[data-input]');
  if (el && INPUT[el.dataset.input]) INPUT[el.dataset.input](el, e);
});
document.addEventListener('change', e => {
  const el = e.target.closest('[data-change]');
  if (el && CHANGE[el.dataset.change]) CHANGE[el.dataset.change](el, e);
});
ACT.closeOverlay = () => { if (overlays.length) overlays[overlays.length - 1].close(); };
/* Formulär som skapar något: ett dubbelklick skapar inte två. */
const once = fn => async (f, e) => {
  if (f.dataset.busy) return;
  f.dataset.busy = '1';
  try { await fn(f, e); } finally { delete f.dataset.busy; }
};
const formData = f => Object.fromEntries([...new FormData(f).entries()].map(([k, v]) => [k, typeof v === 'string' ? v.trim() : v]));

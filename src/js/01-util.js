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
/* Mallsträng som alltid escapar insatta värden. Text från databasen, manualer och AI går aldrig in som HTML. Sant och
   falskt ritas inte, utom i ett aria-attribut: aria-pressed="" säger inget till skärmläsaren. */
function html(strings, ...vals) {
  let out = '';
  strings.forEach((s, i) => { out += s; if (i < vals.length) out += typeof vals[i] === 'boolean' && /\saria-[a-z]+="$/.test(s) ? vals[i] : part(vals[i]); });
  return raw(out);
}
/* Ritar en mall i ett element. Fokus stannar på samma knapp eller fält när det ritas om, se keepFocus. */
function setHTML(el, tpl) {
  if (!el) return;
  painted.delete(el);
  if (el !== document.activeElement) keepFocus(el);
  el.innerHTML = part(tpl);
  tieNames(el);
}
/* Ritar bara om mallen har ändrats sedan sist, och svarar om den gjorde det. key är det som avgör. Utan den byts en knapp
   ut under fingret, och skärmläsaren läser om raden, varje gång något annat på sidan ändras. */
const painted = new WeakMap();
function repaint(el, tpl, key = part(tpl)) {
  if (!el || painted.get(el) === key) return false;
  setHTML(el, tpl);
  painted.set(el, key);
  return true;
}
/* Byter ut hela elementet mot en mall. */
function swapHTML(el, tpl) {
  if (!el) return;
  const box = el.parentElement;
  keepFocus(el);
  el.outerHTML = part(tpl);
  if (box) tieNames(box);
}
/* Vad en knapp i en lista gäller, för skärmläsare. Annars heter alla knappar i listan likadant. */
const srFor = text => html`<span class="sr">: ${trunc(String(text || ''), 80).replace(/\s+\S*…$/, '…')}</span>`;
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
/* Midnatt när dagen började, och antalet dagar från a till b enligt kalendern: från 23.50 till 00.10 är det en dag. */
const dayStart = t => { const d = new Date(t); return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime(); };
const daysBetween = (a, b) => Math.round((dayStart(b) - dayStart(a)) / 864e5);
function fmtWhen(v) {
  if (!v) return '';
  const d = new Date(v), now = new Date(), days = daysBetween(d, now);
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

/* ----- Fokus -----
   Vyerna ritas om med innerHTML, och då försvinner knappen eller fältet som har fokus. Den som använder tangentbord eller
   skärmläsare hamnar annars överst på sidan. Därför minns setHTML vad som hade fokus och ger tillbaka det när allt är
   ritat: till samma knapp eller fält om det finns kvar, annars till raden som tog platsen i listan, annars till närmaste
   rubrik ovanför. Fokus går aldrig vidare till en annan likadan knapp, för då kan nästa tryck på Enter träffa fel rad.
   Koden som ritar om kan flytta fokus själv. Då rör setHTML det inte. */
const HEADS = 'h1,h2,h3', ITEMS = '.rows > *,.stack > *,.tiles > *,.chat-log > *,tbody > tr,ul > li,ol > li';
const shown = el => el.getClientRects().length > 0;
/* Syns någon del av elementet just nu, utan att man rullar? */
const inSight = el => { const r = el.getBoundingClientRect(), m = (el.closest('#main,[role="dialog"]') || document.body).getBoundingClientRect(); return r.bottom > m.top && r.top < m.bottom; };
/* Väljaren som hittar samma sak igen. data-ctx är nytt varje gång och räknas därför inte. */
function focusKey(el) {
  if (el.id) return '#' + CSS.escape(el.id);
  const use = a => (a.name.startsWith('data-') && a.name !== 'data-ctx') || /^(?:href|name|type|role)$/.test(a.name) || (a.name === 'value' && /^(?:radio|checkbox)$/.test(el.type));
  return el.tagName.toLowerCase() + [...el.attributes].filter(use).map(a => `[${a.name}="${CSS.escape(a.value)}"]`).join('');
}
const headsOver = (el, area) => $$(HEADS, area).filter(h => shown(h) && h.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING).reverse();
const headName = h => (h ? h.tagName + h.textContent : '');
function focusTrace(el) {
  const area = el.closest('[role="dialog"],#view') || document.body, key = focusKey(el), same = $$(key, area), item = el.closest(ITEMS);
  const row = item && area.contains(item.parentElement) ? item.parentElement : null;
  let caret = null;
  if (/^(?:INPUT|TEXTAREA)$/.test(el.tagName)) try { caret = el.selectionStart === null ? null : [el.selectionStart, el.selectionEnd]; } catch (e) { /* fältet har ingen markör */ }
  return { area, key, n: same.length, at: same.indexOf(el), heads: headsOver(el, area).map(headName), caret, parked: el === parked, seen: inSight(el),
    row: row && { cls: row.tagName.toLowerCase() + [...row.classList].map(c => '.' + CSS.escape(c)).join(''), at: [...row.children].indexOf(item), under: headName(headsOver(row, area)[0]) } };
}
/* Samma knapp eller fält som förut. Finns flera likadana ska de vara lika många som förut, eller bara en under samma rubrik. */
function sameAgain(t) {
  if (!t.area.isConnected) return null;
  const all = $$(t.key, t.area);
  if (all.length === t.n) return all[t.at] || null;
  const near = all.filter(el => headName(headsOver(el, t.area)[0]) === t.heads[0]);
  return near.length === 1 ? near[0] : null;
}
/* Det som hade fokus är borta. parked är raden eller rubriken där fokus väntar på att personen går vidare. */
let parked = null;
function park(el) {
  if (!el) return;
  parked = el;
  if (el.tabIndex < 0) el.tabIndex = -1;
  const name = el.tagName === 'DIV' && !el.hasAttribute('role') && $('strong,a,h2,h3', el);
  if (name) { el.setAttribute('role', 'group'); el.setAttribute('aria-label', name.textContent.trim()); }
  el.focus({ preventScroll: true });
}
function focusNear(t) {
  const area = t && t.area.isConnected && t.area !== document.body ? t.area : $('#view');
  const list = t && t.row && $$(t.row.cls, area).find(l => l.children.length && headName(headsOver(l, area)[0]) === t.row.under);
  const heads = $$(HEADS, area).filter(shown), row = list && list.children[Math.min(t.row.at, list.children.length - 1)];
  park(row || (t && t.heads.map(x => heads.find(h => headName(h) === x)).find(Boolean)) || heads[0] || $('#main'));
  if (row && t.seen && !inSight(row)) row.scrollIntoView({ block: 'nearest' }); /* listan blev kortare och flyttade sig */
}
/* Ingen knapp och inget fält har fokus: sidan är nyss ritad, eller så är det som hade fokus borta. */
const focusFree = () => { const a = document.activeElement; return !a || a === document.body || a === parked; };
let lost = null;
/* Anropas innan innehållet i box försvinner. */
function keepFocus(box) {
  const a = document.activeElement;
  if (!a || a === document.body || !box.contains(a)) return;
  if (!lost) queueMicrotask(giveFocus);
  lost = focusTrace(a);
}
function giveFocus() {
  const t = lost; lost = null;
  if (document.activeElement && document.activeElement !== document.body) return;
  const el = sameAgain(t);
  if (el && t.parked) { park(el); return; }
  if (el) el.focus({ preventScroll: true });
  if (!el || document.activeElement !== el) focusNear(t);
  else if (t.caret) el.setSelectionRange(...t.caret);
}
/* Sidans rubrik, när personen har gått till en ny sida eller hoppat förbi menyn. */
const focusHead = () => park($$('#view h1').find(shown) || $('#main'));

/* ----- Namn och beskrivningar för skärmläsare -----
   En dialog heter som sin rubrik, och hjälptexten under ett fält hör till fältet. */
function tieNames(el) {
  for (const h of $$('.field > .hint', el)) {
    const f = $('input,select,textarea', h.parentElement);
    if (!f || !f.id || f.hasAttribute('aria-describedby')) continue;
    if (!h.id) h.id = f.id + '-h';
    f.setAttribute('aria-describedby', h.id);
  }
  watchTables(el);
  const d = el.closest('[role="dialog"]') || $('[role="dialog"]', el), h = d && !d.hasAttribute('aria-label') && $(HEADS, d);
  if (!h) return;
  if (!h.id) h.id = 'dlg-' + uid();
  d.setAttribute('aria-labelledby', h.id);
}
/* En tabell som är bredare än sin ruta rullas i sidled. Finns det inget att tabba till i den blir rutan ett tabbstopp som
   heter som rubriken ovanför, så att den går att rulla med piltangenterna. */
let tables = null;
function watchTables(el) {
  const list = $$('.table-wrap', el);
  if (!list.length) return;
  tables = tables || new ResizeObserver(all => all.forEach(({ target: b }) => {
    if (!b.isConnected) { tables.unobserve(b); return; }
    const on = b.scrollWidth > b.clientWidth + 1 && !$('a,button', b), h = on && headsOver(b, b.closest('[role="dialog"],#view') || document.body)[0];
    for (const a of ['tabindex', 'role', 'aria-labelledby']) b.removeAttribute(a);
    if (!h) return;
    if (!h.id) h.id = 'h-' + uid();
    b.tabIndex = 0; b.setAttribute('role', 'region'); b.setAttribute('aria-labelledby', h.id);
  }));
  list.forEach(b => tables.observe(b));
}
/* Flikar: namn på raden, och kopplingen mellan den valda fliken och innehållet. Anropas när flikarna är ritade. */
function linkTabs(list, panel) {
  const h = $('#view h1');
  if (!list || !panel) return;
  if (h) { if (!h.id) h.id = 'pageHead'; list.setAttribute('aria-labelledby', h.id); }
  for (const t of $$('[role="tab"]', list)) {
    t.id = `${list.id}-${t.dataset.tab}`;
    t.setAttribute('aria-controls', panel.id);
    if (t.getAttribute('aria-selected') === 'true') { panel.setAttribute('role', 'tabpanel'); panel.setAttribute('aria-labelledby', t.id); }
  }
}
/* Pilarna, Home och End går mellan flikarna. Enter eller mellanslag väljer. */
document.addEventListener('keydown', e => {
  const tab = e.target.closest && e.target.closest('[role="tab"]'), list = tab && tab.closest('[role="tablist"]');
  if (!list || TOUR.on || e.ctrlKey || e.altKey || e.metaKey) return;
  const all = $$('[role="tab"]', list), i = all.indexOf(tab), to = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: -1 }[e.key];
  if (to === undefined) return;
  e.preventDefault();
  all[(to + all.length) % all.length].focus();
});
/* Säger något för den som använder skärmläsare. Används när något ändras på sidan utan att fokus flyttas dit, till exempel
   antalet träffar. wait är längre medan man skriver, så att bara det sista sägs. Är en dialog öppen läggs texten i den: en
   del skärmläsare läser bara det som finns i dialogen. */
let annT = 0;
function announce(msg, wait = 80) {
  clearTimeout(annT);
  annT = setTimeout(() => {
    const top = overlays[overlays.length - 1], d = top && !TOUR.on && (top.node.matches('[role="dialog"]') ? top.node : $('[role="dialog"]', top.node));
    let el = d ? $(':scope > .live', d) : $('#live');
    if (d && !el) { el = document.createElement('div'); el.className = 'sr live'; el.setAttribute('role', 'status'); d.append(el); }
    if (!el) return;
    el.textContent = '';
    if (msg) annT = setTimeout(() => { el.textContent = msg; }, 60);
  }, wait);
}

/* ----- Aviseringar och överlägg ----- */
/* msg är text eller en mall med en länk. Aviseringen ligger kvar så länge att den hinner läsas, och så länge man pekar på
   den eller har fokus i den. En länk ska också hinna tryckas på, så den visas längre. I en telefon ligger aviseringen över
   sidans överkant. Därför visas bara den senaste med länk, och den försvinner när man har följt länken. Behållaren har
   aria-live. mute: skärmläsaren har redan läst samma text någon annanstans, till exempel vid ett fält. */
function toast(msg, kind = '', { mute = false } = {}) {
  const el = document.createElement('div'), link = isRaw(msg);
  if (link) $$('#toasts .has-link').forEach(x => x.remove());
  el.className = `toast ${kind} ${link ? 'has-link' : ''}`;
  if (mute) el.setAttribute('aria-hidden', 'true');
  setHTML(el, html`${icon(kind === 'crit' ? 'warn' : 'check')}<span>${msg}</span>`);
  if (link) el.addEventListener('click', e => { if (e.target.closest('a')) setTimeout(() => el.remove(), 0); });
  $('#toasts').append(el);
  const ms = Math.min(15000, Math.max(link ? 9000 : kind === 'crit' ? 6500 : 3800, 1500 + 70 * el.textContent.length));
  let t = 0;
  const stay = () => clearTimeout(t), go = () => { stay(); t = setTimeout(() => el.remove(), ms); };
  for (const ev of ['pointerenter', 'focusin']) el.addEventListener(ev, stay);
  for (const ev of ['pointerleave', 'focusout']) el.addEventListener(ev, go);
  go();
}
/* Fel i ett fält. Texten visas som avisering och står kvar vid fältet, som får fokus. Märkningen försvinner när fältet
   ändras. Skärmläsaren läser texten när fältet får fokus. Den som redan står i det skulle inte höra något, så då sägs den. */
function badField(el, msg) {
  toast(msg, 'crit', { mute: true });
  okField(el);
  const p = document.createElement('p'), box = el.closest('.field');
  p.className = box ? 'field-err' : 'sr'; p.id = 'err-' + uid(); p.textContent = msg;
  (box || el.parentElement).append(p);
  el.setAttribute('aria-invalid', 'true');
  el.dataset.err = p.id;
  el.setAttribute('aria-describedby', [p.id, el.getAttribute('aria-describedby')].filter(Boolean).join(' '));
  if (document.activeElement === el) announce(msg); else el.focus();
}
function okField(el) {
  const id = el.dataset.err, p = id && document.getElementById(id);
  if (!id) return;
  delete el.dataset.err;
  if (p) p.remove();
  el.removeAttribute('aria-invalid');
  const rest = (el.getAttribute('aria-describedby') || '').split(' ').filter(x => x && x !== id).join(' ');
  if (rest) el.setAttribute('aria-describedby', rest); else el.removeAttribute('aria-describedby');
}
for (const ev of ['input', 'change']) document.addEventListener(ev, e => { if (e.target.dataset && e.target.dataset.err) okField(e.target); });
const overlays = [];
function overlayTabStops(node) {
  return [...node.querySelectorAll('button,[href],input,textarea,select,[tabindex],[contenteditable],summary')]
    .filter(el => el.tabIndex >= 0 && !el.matches(':disabled') && !el.closest('[inert]') &&
      el.getClientRects().length && getComputedStyle(el).visibility === 'visible')
    .sort((a, b) => (a.tabIndex || Infinity) - (b.tabIndex || Infinity));
}
/* Det som ligger under en öppen ruta går varken att nå med tangentbord eller skärmläsare. I guiden är sidan kvar. */
const shade = () => { const app = $('#app'); if (app) app.inert = overlays.length > 0 && !TOUR.on; };
function openOverlay(node, { onClose } = {}) {
  const prev = document.activeElement, was = prev && prev !== document.body ? focusTrace(prev) : null;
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
      shade();
      if (onClose) onClose();
      /* Fokus går tillbaka dit personen var, även om listan har ritats om medan rutan var öppen. */
      const from = prev && prev.isConnected ? prev : was && sameAgain(was);
      if (from && from.focus) from.focus();
      if (was && !TOUR.on && document.activeElement === document.body) focusNear(was);
    }
  };
  overlays.push(o);
  shade();
  /* Bakåt i en Android-telefon stänger rutan i stället för att byta sida. I guiden går Bakåt till förra steget. */
  if (window.CloseWatcher && !TOUR.on) { back = new CloseWatcher(); back.onclose = () => o.close(); }
  node.tabIndex = -1;
  focusFirst(node);
  return o;
}
/* När en ruta har öppnats: fokus på det som har autofocus, annars på det första som går att trycka på.
   Knapparna i en dialogs fot syns redan. Ändå rullar webbläsaren rutan när en av dem får fokus, och då är rubriken borta när
   texten är lång. Därför får de fokus utan att något rullas, så länge foten sitter fast. */
function focusFirst(node) {
  const stops = overlayTabStops(node), el = stops.find(x => x.hasAttribute('autofocus')) || stops[0] || node, foot = el.closest('.modal-f');
  el.focus({ preventScroll: !!foot && getComputedStyle(foot).position === 'sticky' });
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
  /* Ett klick bredvid stänger, men bara om det både började och slutade bredvid. Den som ångrar sig kan dra tillbaka. */
  let down = null;
  s.addEventListener('pointerdown', e => { down = e.target; });
  s.addEventListener('click', e => { if (e.target === s && down === s) o.close(); });
  o.body = s.firstElementChild;
  return o;
}
function drawer(tpl, { onClose } = {}) {
  const w = document.createElement('div');
  setHTML(w, html`<div class="drawer-scrim" data-act="closeOverlay"></div><div class="drawer" role="dialog" aria-modal="true">${tpl}</div>`);
  const o = openOverlay(w, { onClose });
  o.body = w.querySelector('.drawer');
  return o;
}
/* text är en mening eller en mall, till exempel en lista med det som ska sparas. */
function confirmBox({ title, text, ok = 'OK', danger = false }) {
  return new Promise(resolve => {
    let done = false;
    const id = 'say-' + uid();
    const m = modal(html`
      <div class="modal-h"><h2 class="h2">${title}</h2></div>
      <div class="modal-b" id="${id}">${isRaw(text) ? text : html`<p>${text}</p>`}</div>
      <div class="modal-f"><button class="btn" data-x="no">${T('common.cancel')}</button><button class="btn ${danger ? 'btn-crit' : 'btn-primary'}" data-x="yes" autofocus>${ok}</button></div>`,
      { onClose: () => { if (!done) resolve(false); } });
    m.body.setAttribute('aria-describedby', id);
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
      <div class="modal-b"><p class="hint">${T('common.copyHelp')}</p><textarea class="textarea" rows="10" readonly autofocus aria-label="${T('common.copyTitle')}">${text}</textarea></div>
      <div class="modal-f m-only"><button type="button" class="btn" data-act="closeOverlay">${T('common.close')}</button></div>`);
  }
}

/* ----- Händelser: en lyssnare per typ, åtgärder slås upp på data-attribut ----- */
const ACT = {}, FORM = {}, INPUT = {}, CHANGE = {};
document.addEventListener('click', e => {
  const el = e.target.closest('[data-act]');
  if (!el || el.disabled || el.getAttribute('aria-disabled') === 'true') return;
  const fn = ACT[el.dataset.act];
  if (!fn) return;
  if (el.tagName === 'A' && (el.getAttribute('href') || '#') === '#') e.preventDefault();
  /* Safari ger inte en knapp fokus när man klickar på den. Då finns inget att gå tillbaka till när en dialog stängs. */
  if (document.activeElement === document.body && el.tabIndex >= 0) el.focus({ preventScroll: true });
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
/* En knapp som arbetar tar inte emot fler tryck. Med disabled skulle den tappa fokus, så den märks i stället. */
const hold = (el, on = true) => { if (on) el.setAttribute('aria-disabled', 'true'); else el.removeAttribute('aria-disabled'); };
ACT.closeOverlay = () => { if (overlays.length) overlays[overlays.length - 1].close(); };
/* Formulär som skapar något: ett dubbelklick skapar inte två. */
const once = fn => async (f, e) => {
  if (f.dataset.busy) return;
  f.dataset.busy = '1';
  try { await fn(f, e); } finally { delete f.dataset.busy; }
};
const formData = f => Object.fromEntries([...new FormData(f).entries()].map(([k, v]) => [k, typeof v === 'string' ? v.trim() : v]));

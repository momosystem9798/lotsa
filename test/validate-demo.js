// Kontrollerar att exempeldatan hänger ihop: larmregister, snabbkort och statistik mot manualtexten, på varje språk.
// Körs av testet exempeldata-enhet i run.mjs, eller för sig: node test/validate-demo.js
const fs = require('fs'), vm = require('vm'), path = require('path');
const SRC = path.join(__dirname, '../src');
const names = (dir, re) => fs.readdirSync(path.join(SRC, dir)).filter(f => re.test(f)).map(f => path.join(dir, f));
const src = file => fs.readFileSync(path.join(SRC, file), 'utf8');
const ctx = { STANDALONE: null, console, setTimeout, clearTimeout, requestAnimationFrame: f => setTimeout(f, 0), addEventListener() {}, navigator: {}, Blob, URL, V: {}, UI: {},
  document: { addEventListener() {}, querySelector: () => null, documentElement: { classList: { toggle() {}, add() {}, remove() {} } } },
  location: { hash: '', protocol: 'file:', href: 'file:///index.html' }, localStorage: { getItem: () => null, setItem() {} } };
ctx.window = ctx;
vm.createContext(ctx);
/* Samma filer och ordning som i build.mjs: den svenska exempeldatan är grunden och kommer först. */
for (const f of ['demo.js', ...names('.', /^demo-[a-z]+\.js$/), ...names('lang', /\.js$/).sort().reverse(), 'js/01-util.js', 'js/02-store.js', 'js/03-text.js']) vm.runInContext(src(f), ctx);
const F = vm.runInContext('({ DEMO_SETS, demoSets, LANG_CODES, verifyQuote, alarmBlock, matchAlarm, findPNR, canonCode, looksLikeCode, detectLang, extractCodes })', ctx);
F.demoSets();
const base = F.DEMO_SETS.sv;
let bad = 0;
const fail = m => { bad++; console.log('FEL:', m); };

for (const [code, D] of Object.entries(F.DEMO_SETS)) {
  const err = m => fail(`${code}: ${m}`);
  const devIds = new Set(D.devices.map(d => d.id));
  for (const m of D.manuals) {
    if (!devIds.has(m.deviceId)) err(m.id + ': okänd enhet');
    const lang = F.detectLang(m.pages.map(p => p.text).join(' '));
    if (lang !== m.lang) err(`${m.id}: språk ${lang} != ${m.lang}`);
    for (const [k, e] of Object.entries(m.alarms)) {
      const p = m.pages.find(x => x.n === e.sida);
      if (!p) { err(`${m.id} ${k}: sida ${e.sida} saknas`); continue; }
      const b = F.alarmBlock(p.text, e.rad || k);
      if (!b) err(`${m.id} ${k}: hittar inte stycket på sida ${e.sida}`);
      else { const t = p.text.slice(b.start, b.end); if (e.label && !t.includes(e.label)) err(`${m.id} ${k}: larmtexten "${e.label}" står inte i stycket: ${t.slice(0, 60)}`); }
      if (!e.range && !F.matchAlarm(m.alarms, k)) err(`${m.id} ${k}: matchAlarm misslyckas`);
    }
    const found = F.extractCodes(m.pages).map(F.canonCode);
    for (const k of Object.keys(m.alarms)) if (!m.alarms[k].range && !found.includes(F.canonCode(k))) err(`${m.id} ${k}: extractCodes hittar inte koden (${found.join(',')})`);
    for (const key of ['uppstart', 'rengoring']) {
      const b = m.card[key], v = F.verifyQuote(m.pages, b.sida, b.citat);
      if (!v.ok) err(`${m.id} kort ${key}: citatet finns inte: ${b.citat}`);
      else if (v.page !== b.sida) err(`${m.id} kort ${key}: citatet står på sida ${v.page}, inte ${b.sida}`);
      const p = m.pages.find(x => x.n === b.sida);
      if (!p.text.includes(b.avsnitt)) err(`${m.id} kort ${key}: avsnittet "${b.avsnitt}" står inte på sidan`);
    }
    for (const a of m.card.larm) if (!F.matchAlarm(m.alarms, a.kod.split(/ till | to /)[0])) err(`${m.id} kort: larmkod ${a.kod} finns inte i registret`);
    /* Innehållsförteckningen, versionen och hänvisningarna till andra sidor stämmer med manualen själv. */
    if (!m.pages[0].text.includes(m.version)) err(`${m.id}: versionen ${m.version} står inte på första sidan`);
    if (m.card.version !== m.version) err(`${m.id}: snabbkortet hör till ${m.card.version}, inte ${m.version}`);
    for (const [, title, n] of m.pages[0].text.matchAll(/^(\d .+), (?:sida|page) (\d+)$/gm)) if (!m.pages.find(p => p.n === Number(n)).text.startsWith(title)) err(`${m.id}: sida ${n} börjar inte med "${title}"`);
    console.log(code, m.id, m.pages.length, 'sidor,', m.pages.reduce((s, p) => s + p.text.length, 0), 'tecken,', Object.keys(m.alarms).length, 'larm');
  }
  for (const c of ['tips', 'flags', 'reports', 'courses', 'certs']) for (const x of D[c]) if (!devIds.has(x.deviceId)) err(`${c} ${x.id}: okänd enhet`);
  for (const q of D.stats.questions) if (!devIds.has(q.d)) err('statistik: okänd enhet ' + q.d);
  for (const r of D.stats.recent) if (!devIds.has(r.d)) err('logg: okänd enhet ' + r.d);
  const alarmsOf = id => (D.manuals.find(m => m.deviceId === id) || {}).alarms || {};
  for (const [d, codes] of Object.entries(D.stats.history.codes)) for (const [c] of codes) if (!F.matchAlarm(alarmsOf(d), c)) err(`historik: ${d} har inget larm ${c}`);
  for (const r of D.reports) if (r.code && !F.matchAlarm(alarmsOf(r.deviceId), r.code)) err(`${r.id} har koden ${r.code}, som inte står i larmregistret`);
  for (const f of D.flags) if (!D.manuals.some(m => m.deviceId === f.deviceId && m.version === f.version)) err(`${f.id}: versionen ${f.version} är inte manualens`);
  /* Matrisen hittar en persons intyg med namnet och avdelningen. */
  const who = new Set(D.staff.map(p => p.name + '|' + p.dept)), depts = new Set(D.devices.map(d => d.dept));
  for (const z of D.certs) if (!who.has(z.name + '|' + z.dept)) err(`intyg ${z.id}: ${z.name}, ${z.dept} finns inte bland personalen`);
  for (const x of [...D.staff, ...D.reports]) if (!depts.has(x.dept)) err(`${x.id}: ingen enhet finns på ${x.dept}`);
  for (const c of D.courses) for (const x of c.depts) if (!depts.has(x)) err(`${c.id}: ingen enhet finns på ${x}`);
}

/* En översatt exempeldata har samma rader som den svenska, och ingen text är glömd. Texter får vara lika bara om de är
   namn, koder eller står i en manual som är på engelska även i den svenska exempeldatan. */
const same = new Set(['id', 'deviceId', 'manualId', 'status', 'urgency', 'source', 'prio', 'hm', 'issued', 'version', 'phone', 'email', 'manufacturer', 'model', 'category', 'inventoryNo', 'serial', 'code', 'kod', 'tema', 'type', 'st', 'd', 'k', 'reason', 'codes', 'range', 'rad', 'lang']);
const already = new Set(base.manuals.filter(m => m.lang === 'en').map(m => m.deviceId));
const walk = (a, b, at, out) => {
  if (Array.isArray(a) && Array.isArray(b) && a.length !== b.length) out.push(`${at}: ${b.length} rader i stället för ${a.length}`);
  if (a && typeof a === 'object') { for (const k of new Set([...Object.keys(a), ...Object.keys(b || {})])) if (!same.has(k)) walk(a[k], (b || {})[k], `${at}.${k}`, out); }
  else if (typeof a === 'string' && (typeof b !== 'string' || !b.trim())) out.push(`${at}: texten saknas`);
  else if (typeof a === 'string' && a === b && /\p{L}{3}/u.test(a) && !F.looksLikeCode(a)) out.push(`${at}: "${a.slice(0, 60)}" är inte översatt`);
  else if (typeof b === 'string' && /[åäö]/i.test(b)) out.push(`${at}: "${b.slice(0, 60)}" har svenska bokstäver`);
};
for (const [code, D] of Object.entries(F.DEMO_SETS)) {
  if (code === 'sv') continue;
  const texts = ctx.window.LOTSA_DEMO_TEXTS[code];
  for (const c of Object.keys(texts)) if (c !== 'stats') for (const id of Object.keys(texts[c])) if (!(base[c] || []).some(x => x.id === id)) fail(`${code}: ${c} ${id} finns inte i den svenska exempeldatan`);
  for (const c of ['questions', 'recent', 'audit']) if (texts.stats[c].length !== base.stats[c].length) fail(`${code}: stats.${c} har ${texts.stats[c].length} rader i stället för ${base.stats[c].length}`);
  for (const [id, x] of Object.entries(texts.courses)) for (const c of ['modules', 'questions']) if (x[c] && x[c].length !== base.courses.find(y => y.id === id)[c].length) fail(`${code}: ${id} har ${x[c].length} rader i ${c}`);
  const out = [], names = new Set([...base.staff.map(p => p.name), 'Demovia support', 'Exempla service', 'Modellia service', 'Fikta service', 'Testura support']);
  for (const c of ['devices', 'manuals', 'tips', 'flags', 'reports', 'courses', 'certs', 'staff']) base[c].forEach((x, i) => {
    /* Manualen på engelska: bara kursens frågor och det som står runt manualen är översatt. */
    const own = already.has(x.deviceId) && (c === 'manuals' || c === 'courses'), found = [];
    walk(c === 'manuals' && own ? {} : x, c === 'manuals' && own ? {} : D[c][i], `${c}.${x.id}`, found);
    out.push(...found.filter(f => !(own && /\.citat/.test(f))));
  });
  walk(base.stats, D.stats, 'stats', out);
  for (const f of out) if (![...names].some(n => f.includes(`"${n}"`))) fail(`${code}: ${f}`);
  /* Rätt svar ska stå på samma plats, så att det är samma fråga. */
  for (const c of D.courses) c.questions.forEach((q, i) => { if (q.options.length !== 4) fail(`${code}: ${c.id} fråga ${i + 1} har ${q.options.length} svar`); });
}

const qs = base.stats.questions, tot = qs.reduce((s, q) => s + q.n, 0);
console.log('språk', Object.keys(F.DEMO_SETS).join(', '), '| frågor totalt', tot, '| obesvarade', qs.filter(q => !q.a).reduce((s, q) => s + q.n, 0), '| timmar', base.stats.hours.reduce((s, v) => s + v, 0), '| jitter', base.stats.jitter.length);
if (F.LANG_CODES.length !== Object.keys(F.DEMO_SETS).length) fail(`appen har språken ${F.LANG_CODES.join(', ')} men exempeldatan finns bara på ${Object.keys(F.DEMO_SETS).join(', ')}`);
// personnummerspärr
const pn = [['Patient 19121212-1212 larmar', 1], ['121212-1212', 1], ['inventarie MT-10482 visar E-23', 0], ['ring 08-465 004 10', 0], ['20250314 är datumet', 0], ['pumpen 8112189876 larmar', 1]];
for (const [t, n] of pn) if (F.findPNR(t).length !== n) fail(`PNR: "${t}" gav ${F.findPNR(t).length}, väntade ${n}`);
for (const [t, ok] of [['E-23', true], ['e23', true], ['Err 11', true], ['T-112', true], ['F5', true], ['V-215', true], ['hur startar jag', false], ['batteri', false], ['2025', false]]) if (F.looksLikeCode(t) !== ok) fail(`looksLikeCode(${t}) != ${ok}`);
console.log(bad ? bad + ' fel' : 'Exempeldatan är konsekvent');
process.exit(bad ? 1 : 0);

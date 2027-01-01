import { readFileSync, writeFileSync, mkdirSync, existsSync, renameSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import { phone, visit, tap, asRole, measure, STAFF, ADMIN, SOLO } from './mobil.mjs';
import { accessible, listen } from './a11y.mjs';
import { pdfFile, textFile, broken, locked, batchFiles, bigManual, holdPdf, UNIK } from './filer.mjs';
import { LANG_CODES, SAVED, appBox, langTexts, formsOf, namesIn, codeUse, wordsOf, shownText, strange, swedishInCode } from './sprak.mjs';

/* Sökvägar räknas från testmappen. Playwright och Chrome kan pekas ut med PLAYWRIGHT och CHROME. */
const TEST = dirname(fileURLToPath(import.meta.url)), ROOT = dirname(TEST);
const DIST = pathToFileURL(join(ROOT, 'dist/index.html')).href;
const SHOTS = join(TEST, 'shots');
mkdirSync(SHOTS, { recursive: true });
const nm = p => join(TEST, 'node_modules', p);
/* En källfil till testerna som kör koden utan webbläsare. Språkfilerna måste finnas när 01-util.js läses in. */
const srcOf = file => [...(file === '01-util' ? LANG_CODES.map(c => 'lang/' + c) : []), 'js/' + file].map(f => readFileSync(join(ROOT, 'src', f + '.js'), 'utf8')).join('\n');
/* Skriver klart filen under ett eget namn först, så att delar som körs samtidigt (DEL) aldrig läser en halv fil. */
const whole = async (file, write) => { const tmp = `${file}.${process.pid}`; await write(tmp); renameSync(tmp, file); };
/* Anthropic-SDK:n hämtas från jsDelivr i webbläsaren. I testerna buntas samma version lokalt. */
const SDK_BUNDLE = nm('.cache/anthropic-sdk.mjs');
/* esbuild anropas via sitt JavaScript-gränssnitt, så att det fungerar på Windows, Mac och Linux. */
if (!existsSync(SDK_BUNDLE)) {
  const esbuild = await import('esbuild');
  await whole(SDK_BUNDLE, outfile => esbuild.build({ entryPoints: [nm('@anthropic-ai/sdk/index.mjs')], bundle: true, format: 'esm', platform: 'browser', logLevel: 'warning', outfile }));
}
const LIB = [
  [/jsdelivr.*@anthropic-ai\/sdk/, SDK_BUNDLE],
  [/pdf\.worker\.min\.js/, nm('pdfjs-dist/build/pdf.worker.min.js')],
  [/pdf\.min\.js/, nm('pdfjs-dist/build/pdf.min.js')],
  [/jspdf\.umd\.min\.js/, nm('jspdf/dist/jspdf.umd.min.js')],
  [/jsdelivr.*qrcode/, nm('qrcode-generator/qrcode.js')],
  [/jsQR/i, nm('jsqr/dist/jsQR.js')]
];
/* Appens två typsnitt kommer från Google Fonts. Testerna läser samma typsnitt från npm, så att skärmbilderna ser ut som
   hos användaren och måtten blir desamma på alla datorer. */
const FONTS = Object.fromEntries(['Next', 'Mono'].map(v => {
  const dir = 'atkinson-hyperlegible-' + v.toLowerCase(), file = nm(`@fontsource-variable/${dir}/files/${dir}-latin-wght-normal.woff2`);
  return [v, existsSync(file) ? `@font-face{font-family:"Atkinson Hyperlegible ${v}";font-weight:200 800;src:url(data:font/woff2;base64,${readFileSync(file, 'base64')})}` : ''];
}));
if (Object.values(FONTS).includes('')) console.log('Appens typsnitt saknas. Kör npm install här i test/, annars kan testerna mobil-* mäta fel.\n');
const fontCss = (route, url) => route.fulfill({ body: FONTS[/Mono/.test(url) ? 'Mono' : 'Next'], contentType: 'text/css' });
const only = process.argv[2] || '';
/* DEL=2/4 kör vart fjärde test med början på det andra, så att sviten kan delas upp på samtidiga körningar. */
const [part, parts] = (process.env.DEL || '1/1').split('/').map(Number);
if (!(parts >= 1 && part >= 1 && part <= parts)) { console.error('DEL ska skrivas som 1/4, 2/4 och så vidare.'); process.exit(1); }
const results = [];
let errors = [], count = 0;
/* Filer som appen har sparat under det test som körs nu. Mappen shots har kvar filer från tidigare körningar, så att
   en fil ligger där säger inget om att testet lyckades. */
const saved = new Map();
const savedFile = async name => {
  for (let i = 0; i < 80 && !saved.has(name); i++) await new Promise(r => setTimeout(r, 100));
  if (!saved.has(name)) throw new Error(`Förväntan: ${name} sparas. Sparade filer: ${[...saved.keys()].join(', ') || 'inga'}`);
  return saved.get(name);
};
/* Raderna i en PDF från appen, i den ordning de ritades, och all text i den utan mellanrum. */
const pdfLines = buf => [...buf.toString('latin1').matchAll(/\(((?:\\.|[^\\()])*)\) Tj/g)].map(m => m[1].replace(/\\(.)/g, '$1'));
const pdfWords = buf => pdfLines(buf).join('').replace(/\s+/g, '');

async function makePdf() {
  const doc = await PDFDocument.create(), font = await doc.embedFont(StandardFonts.Helvetica);
  const pages = [
    ['Testpump X1', 'Bruksanvisning Rev A', 'Utgiven 2025-06-01', 'Testbolaget AB', '', 'Den har manualen ar skriven for test av uppladdning och innehaller start, larm och rengoring.'],
    ['3 Uppstart', '1. Anslut natkabeln och kontrollera att lampan lyser.', '2. Tryck pa START i tva sekunder.', '3. Vanta pa sjalvtestet och kontrollera att displayen visar KLAR.', 'Det ar viktigt att och for att pumpen ska vara rengjord med duk som inte ar blot.'],
    ['5 Larmkoder', 'Z-1 SENSORFEL (medelhog prioritet)', 'Orsak: Sensorn ar smutsig eller har lossnat.', 'Atgard: Torka av sensorn och starta om pumpen.', 'Z-2 BATTERI SVAGT', 'Orsak: Mindre an 20 minuter kvar.', 'Atgard: Anslut natkabeln.'],
    []
  ];
  for (const lines of pages) {
    const page = doc.addPage([420, 595]);
    if (!lines.length) page.drawRectangle({ x: 60, y: 200, width: 300, height: 200, color: rgb(0.8, 0.8, 0.8) });
    lines.forEach((t, i) => page.drawText(t, { x: 40, y: 540 - i * 26, size: i === 0 ? 18 : 11, font }));
  }
  const bytes = await doc.save();
  await whole(join(TEST, 'testpump.pdf'), f => writeFileSync(f, bytes));
}

/* days flyttar webbläsarens klocka framåt, för att se appen en annan dag. locale är webbläsarens språk: appen börjar på
   det språket om det finns, annars på svenska. */
async function open(browser, { mock = {}, noClaude = false, viewport = { width: 1280, height: 860 }, locale = 'sv-SE', theme = '', hash = '', api = null, ctx: given = null, days = 0 } = {}) {
  const ctx = given || await browser.newContext({ viewport, locale, deviceScaleFactor: 1, colorScheme: theme === 'dark' ? 'dark' : 'light' });
  const page = await ctx.newPage();
  page.on('console', m => { if (m.type() === 'error' && !/ERR_FAILED/.test(m.text())) errors.push('console: ' + m.text()); });
  page.on('pageerror', e => errors.push('pageerror: ' + e.message + '\n' + (e.stack || '').split('\n').slice(0, 4).join('\n')));
  await page.route(/^https?:\/\//, route => {
    const url = route.request().url();
    if (api && /api\.anthropic\.com|127\.0\.0\.1:9999/.test(url)) return api(route);
    for (const [re, file] of LIB) if (re.test(url) && existsSync(file)) return route.fulfill({ path: file, contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' } });
    if (/fonts\.googleapis/.test(url)) return fontCss(route, url);
    return route.abort();
  });
  await page.exposeFunction('__saveFile', (name, b64) => {
    const file = name.replace(/[^\w.-]+/g, '_'), buf = Buffer.from(b64, 'base64');
    saved.set(file, buf); writeFileSync(join(SHOTS, file), buf);
    return true;
  });
  if (days) await page.addInitScript(ms => { const D = Date; window.Date = class extends D { constructor(...a) { if (a.length) super(...a); else super(D.now() + ms); } static now() { return D.now() + ms; } }; }, days * 864e5);
  if (!noClaude) { await page.addInitScript(o => { window.__MOCK_OPTS = o; }, mock); await page.addInitScript({ path: join(TEST, 'mock.js') }); }
  await page.goto(DIST + hash);
  await page.waitForFunction(() => !document.querySelector('#view > .skel'), null, { timeout: 15000 });
  await page.evaluate(() => Promise.all([...document.fonts].map(f => f.load())));
  await page.waitForTimeout(150);
  return { ctx, page };
}
async function test(name, fn) {
  if (only === '--enhet' ? !name.endsWith('-enhet') : only && !name.includes(only)) return;
  if (count++ % parts !== part - 1) return;
  errors = []; saved.clear();
  const t0 = Date.now();
  try { await fn(); results.push([errors.length ? 'ERRORS' : 'ok', name, Date.now() - t0, errors.slice()]); }
  catch (e) { results.push(['FAIL', name, Date.now() - t0, [String(e && e.stack || e).split('\n').slice(0, 6).join('\n'), ...errors]]); }
}
const expect = (cond, msg) => { if (!cond) throw new Error('Förväntan: ' + msg); };
const txt = async (page, sel) => (await page.locator(sel).first().innerText()).trim();
const go = async (page, hash) => { await page.evaluate(h => { location.hash = h; }, hash); await page.waitForTimeout(120); };
/* Allt som har sparats i den simulerade databasen, och händelseloggens rader av en viss typ. */
const allDocs = page => page.evaluate(() => Object.fromEntries([...window.__mockDocs]));
const auditOf = async (page, type) => Object.entries(await allDocs(page)).filter(([k]) => k.startsWith('audit/')).flatMap(([, v]) => Object.values(v.entries)).filter(e => e.type === type);

/* Enhetens skiftläge räknas: "mA" i manualen godtas inte som "MA" i citatet, och tvärtom. */
await test('lokal-enhet', async () => {
  const vm = await import('node:vm'), box = {};
  vm.runInNewContext(readFileSync(join(TEST, '..', 'src/js/03-text.js'), 'utf8') + ';this.strictSpan = strictSpan;', box);
  const r = [box.strictSpan('Ström högst 10 mA vid test.', 'Ström högst 10 MA vid test'), box.strictSpan('Ström högst 10 mA vid test.', 'ström högst 10 mA vid test'), box.strictSpan('Använd inte larmet!', 'Använd inte larmet?'), box.strictSpan('mA är inställd enhet.', 'MA är inställd enhet'), box.strictSpan('Temperatur −10 till 40 °C.', 'Temperatur -10 till 40 °C'), box.strictSpan('Temperatur −10 till 40 °C.', 'Temperatur −10 till 40 °C')];
  expect(r[0] === null, 'mA och MA skiljs åt');
  expect(r[1] === null, 'skiftläget gäller även första bokstaven');
  expect(r[2] === null, 'skiljetecken i slutet måste stämma');
  expect(r[3] === null, 'MA godtas inte för mA i början av citatet');
  expect(r[4] === null, 'bindestreck godtas inte för minustecken');
  expect(r[5] && r[5].start === 0, 'korrekt minustecken godtas');
  const page = 'Håll avståndet minst 1,5 meter från patienten.';
  expect(box.strictSpan(page, 'Håll avståndet minst 1', 0, 22) === null, 'ett utdrag som slutar mitt i 1,5 ger inget citat');
  expect(box.strictSpan(page, 'Håll avståndet minst 1,5 meter', 0, 40) !== null, 'hela talet inom fönstret godtas');
});

await test('a456-enhet', async () => {
  const vm = await import('node:vm');
  const events = { addEventListener() {} };
  const box = { V: {}, UI: {}, S: { caps: {} }, STANDALONE: null, document: events, window: events, setTimeout };
  for (const file of ['01-util', '03-text', '04-ai', '05-ui', '07-admin', '14-tickets']) {
    vm.runInNewContext(srcOf(file), box);
  }
  const { findPNR, matchAlarm, codeRegex, csvCell, alarmEvidence, isCodeQuery } = box;
  const looksLikeCode = vm.runInNewContext('looksLikeCode', box);
  const maskPNR = vm.runInNewContext('maskPNR', box);
  const masked = maskPNR('Patient 19900101-0017 och −20 °C, 900101–0017.');
  expect(masked.count === 2 && !findPNR(masked.text).length && masked.text.includes('−20 °C'), 'personnummer maskeras och minustecknet behålls: ' + masked.text);
  for (const value of ['９００１０１－００１７', '199001010017', '9001010017', '1990-01-01-0000',
    ...['–', '—', '‑', '−', '.', '/', ' ', '+'].map(s => '900101' + s + '0000')]) {
    expect(findPNR('Text: ' + value + '.').length === 1, 'spärrar formatet ' + value);
  }
  expect(findPNR('1990-01-01, 9001010000 och 1900101001700').length === 0, 'datum, kompakt tal med fel kontrollsiffra och längre tal släpps igenom');
  const alarms = { 'E-07': { label: 'Testlarm' } };
  for (const code of ['E7', 'E-7', 'E-07']) {
    expect(matchAlarm(alarms, code)?.key === 'E-07', 'registret matchar ' + code);
    expect(codeRegex(code).test('Larm E-07: testlarm'), 'manualen matchar ' + code);
    expect(!codeRegex(code).test('Larm E-070, XE-07 och E-07A'), 'hela koden måste matcha');
  }
  /* E7 och E-07 med olika betydelse i samma register: exakt kod vinner, annars ingen gissning. */
  const both = { 'E-07': { label: 'Sju med nolla' }, 'E7': { label: 'Sju utan nolla' } };
  expect(matchAlarm(both, 'E7')?.key === 'E7' && matchAlarm(both, 'E-07')?.key === 'E-07', 'exakt kod väljs före nollnormalisering');
  expect(matchAlarm(both, 'E007') === null, 'tvetydig nollnormalisering ger ingen träff');
  expect(matchAlarm(alarms, 'E-8') === null, 'saknad kod i registret');
  for (const value of ['PEEP 5', 'sida 12', '123']) expect(!looksLikeCode(value), 'ingen kod för ' + value);
  const device = { name: 'Infusionspump Flow 300', model: 'Flow 300' };
  Object.assign(box, {
    devices: () => [device], manualFor: () => ({}),
    pagesOf: async () => [{ n: 1, text: 'E-07: Testlarm' }]
  });
  const messages = [];
  const fields = new Map([['what', 'Testfel'], ['code', '１９９０‑０１‑０１／００００']]);
  Object.assign(box, {
    FormData: function () { return fields; },
    deviceById: () => device,
    addDoc: () => { throw new Error('Felanmälan får inte sparas med personnummer i kodfältet'); }
  });
  vm.runInNewContext('badField = (el, msg) => messages.push(el.name + ": " + msg)', Object.assign(box, { messages, elements: [...fields].map(([name, value]) => ({ name, value })) }));
  await vm.runInNewContext("FORM.report({ dataset: { id: 'test' }, elements })", box);
  expect(messages.length === 1 && messages[0].startsWith('code: ') && messages[0].includes('personnummer'), 'felanmälans kodfält kontrolleras före lagring: ' + messages);
  expect(!isCodeQuery('Flow 300'), 'modellen behandlas som enhet');
  expect((await alarmEvidence('E7')).textHits?.length === 1, 'en kod i manualen räcker som belägg');
  expect((await alarmEvidence('E8')).notFound, 'saknad kod ger inget belägg');
  box.manualFor = () => ({ alarms: both });
  expect((await alarmEvidence('E7')).results[0]?.key === 'E7' && (await alarmEvidence('E-07')).results[0]?.key === 'E-07', 'larmuppslaget väljer exakt kod när E7 och E-07 båda finns');
  box.manualFor = () => ({});
  for (const value of ['=1+2', '  +1', '-1', '@SUM(A1)', '＝1', '\ttext', '\rtext', '\ntext']) {
    expect(csvCell(value) === '"' + "'" + value + '"', 'CSV neutraliserar ' + JSON.stringify(value));
  }
  expect(csvCell('Text;"citat"') === '"Text;""citat"""', 'CSV behåller avgränsare och citattecken i samma cell');
});

/* Exempeldatans larmregister, snabbkort, statistik och hänvisningar stämmer mot manualtexten. Kontrollen ligger
   i ett eget skript, som också går att köra för sig. */
await test('exempeldata-enhet', async () => {
  const { spawnSync } = await import('node:child_process');
  const r = spawnSync(process.execPath, [join(TEST, 'validate-demo.js')], { encoding: 'utf8' });
  expect(r.status === 0 && r.stdout.includes('Exempeldatan är konsekvent'), 'exempeldatan är konsekvent: ' + (r.stdout + r.stderr).split('\n').filter(l => /^FEL|Error/.test(l)).join(' | '));
});

/* Språkfilerna (src/lang) jämförs med varandra och med koden. Alla språk har samma texter med samma värden, och varje
   text som koden ber om finns. En text som glöms bort eller stavas fel märks då här och inte hos användaren. */
await test('sprak-enhet', async () => {
  const texts = langTexts(), base = LANG_CODES[0], bad = [];
  const keys = [...new Set(LANG_CODES.flatMap(c => [...texts[c].keys()]))].filter(k => k.includes('.'));
  const all = k => LANG_CODES.map(c => texts[c].get(k)).filter(t => t !== undefined), known = k => all(k).length > 0;
  const plural = t => typeof t === 'object' && !Array.isArray(t);
  /* {brand} fylls i av T. Talet n behövs alltid när texten böjs, även om det inte skrivs ut i alla former. */
  const values = (k, list = all(k)) => new Set([...list.flatMap(t => [...namesIn(t)]), ...(all(k).some(plural) ? ['n'] : [])].filter(x => x !== 'brand'));
  const line = set => [...set].sort().join(', ') || 'inga';
  for (const k of keys) for (const c of LANG_CODES) {
    const t = texts[c].get(k), first = texts[base].get(k), say = s => bad.push(`src/lang/${c}.js, ${k}: ${s}`);
    if (t === undefined) { say('texten saknas'); continue; }
    if (formsOf(t).some(x => typeof x !== 'string' || !x.trim() || x !== x.trim())) say('texten är tom eller har mellanslag i början eller slutet');
    if (line(values(k, [t])) !== line(values(k))) say(`värdena är ${line(values(k, [t]))} men ska vara ${line(values(k))}`);
    if (plural(t)) {
      const want = new Intl.PluralRules(texts[c].get('locale')).resolvedOptions().pluralCategories;
      if (line(Object.keys(t)) !== line(want)) say(`har formerna ${line(Object.keys(t))} men språket böjs i ${line(want)}`);
    }
    if (Array.isArray(t) && t.length !== first.length) say(`${t.length} ord i stället för ${first.length}`);
    if (c !== base && typeof t === 'string' && t === first && t.replace(/\{\w+\}/g, '').match(/\p{L}+/gu)?.length > 1) say('är samma text som på svenska, troligen inte översatt');
    if (c === 'en' && formsOf(t).some(x => /[åäö]/i.test(x))) say('har svenska bokstäver');
    if (formsOf(t).some(x => /diagnos|behandling|beslutsstöd|treatment|decision support|lotsa/i.test(x))) say('har ett ord som inte får stå om appen, se CLAUDE.md');
  }
  const use = codeUse([...new Set(keys.map(k => k.split('.')[0]))]);
  for (const [k, at] of use.exact) if (!known(k)) bad.push(`${at}: texten ${k} finns inte i språkfilerna`);
  for (const [pre, at] of use.prefix) if (!keys.some(k => k.startsWith(pre))) bad.push(`${at}: ingen text börjar med ${pre}`);
  for (const k of keys) if (!use.exact.has(k) && ![...use.prefix.keys()].some(pre => k.startsWith(pre))) bad.push(`${k} används inte någonstans`);
  for (const c of use.calls) {
    const gone = c.keys.filter(k => !known(k)), need = new Set(c.keys.flatMap(k => [...values(k)]));
    if (gone.length) bad.push(`${c.at}: texten ${gone.join(', ')} finns inte i språkfilerna`);
    else if (line(need) !== line(c.given)) bad.push(`${c.at}: ${c.keys.join(', ')} får värdena ${line(c.given)} men behöver ${line(need)}`);
  }
  /* Det som är sparat ska gå att läsa även när texterna har skrivits om. */
  for (const [k, names] of Object.entries(SAVED)) if (!known(k) || line(values(k)) !== line(names.split(' ').filter(Boolean))) bad.push(`${k} ligger sparad i loggar med värdena ${names || 'inga'}. Texten måste finnas kvar och klara sig med dem`);
  for (const [k, at] of use.saved) for (const full of k.endsWith('.') ? keys.filter(x => x.startsWith(k)) : [k]) if (!(full in SAVED)) bad.push(`${at}: ${full} sparas med tx. Lägg till den i SAVED i test/sprak.mjs`);
  expect(use.calls.length > 900 && use.exact.size > 800, `koden gick att läsa: ${use.calls.length} anrop och ${use.exact.size} nycklar`);
  bad.push(...swedishInCode(), ...use.shadow.map(at => `${at}: en variabel heter T och skymmer textfunktionen`), ...use.early.map(at => `${at}: texten slås upp när filen läses in och följer inte med när språket byts`));
  expect(!bad.length, `språkfilerna och koden stämmer:\n${[...new Set(bad)].join('\n')}`);
});

/* Exempeldatan har egna manualer på varje språk. Det som ansvariga och personal sparar hör till enheten och ska synas på
   alla språk när det är deras eget, men en ändring av ett exempel ska inte skriva över exemplet på det andra språket. */
await test('exempel-sprak-enhet', async () => {
  const run = appBox();
  run(`globalThis.seen = coll => all(coll).map(x => x.id).sort().join(' ');
    globalThis.put = (path, doc) => { if (doc) MEM.set(path, doc); else MEM.delete(path); dataRev++; };
    globalThis.show = code => { setLang(code); useDemo(code); applySettings(); };
    globalThis.man = id => manualFor(deviceById(id));`);
  const two = ['sv', 'en'], at = (code, js) => run(`show('${code}'); ${js}`), both = js => two.map(c => at(c, js));
  const same = js => { const [a, b] = both(js); return a === b; };
  expect(same('seen("devices")') && same('seen("staff")'), 'enheterna och personalen har samma id på alla språk');
  for (const [id, own] of [['flow300', true], ['vac20', true], ['aer5', true], ['vistam5', false], ['arc200', false]]) {
    expect(same(`manRev(man('${id}'))`) === !own && same(`man('${id}').pages[0].text`) === !own, `${id}: manualen är ${own ? 'en egen på varje språk' : 'samma på alla språk'}`);
  }
  expect(both('man("flow300").id').join() === 'm-flow300,m-flow300-en', 'exempelmanualen har språket i sitt id');
  /* Ett kompetensintyg på exempelmanualen gäller vilket språk som än visas, men inte ett på en annan manual. */
  const cert = rev => both(`certFits({ deviceId: 'flow300', rev: ${rev} }, man('flow300'))`).join();
  for (const c of two) expect(cert(`manRev(DEMO_SETS.${c}.manuals.find(m => m.deviceId === 'flow300'))`) === 'true,true', `intyget på exempelmanualen (${c}) gäller på båda språken`);
  expect(cert(`manRev(man('vac20'))`) === 'false,false' && cert(12345) === 'false,false', 'intyget på en annan manual gäller inte');
  /* En ändring av exemplet på ett språk. */
  run(`put('manuals/m-flow300-en', { alarms: { 'X-1': { sida: 7, label: 'EXTRA' } } })`);
  expect(both(`'X-1' in man('flow300').alarms`).join() === 'false,true', 'en ny larmkod i den engelska manualen hamnar inte i den svenska');
  /* En egen manual ersätter exemplet på alla språk, också det exempel som är ändrat. */
  run(`put('manuals/m-flow300', { alarms: { 'X-2': { sida: 7, label: 'ANNAN' } } }); put('manuals/m-flow300-en', { bundled: false, deviceId: 'flow300', version: 'Rev Z', uploadedAt: 5, pages: [{ n: 1, text: 'Egen' }] })`);
  expect(both('man("flow300").version').join() === 'Rev Z,Rev Z' && both('manuals().filter(m => m.deviceId === "flow300").length').join() === '1,1', 'den egna manualen gäller på båda språken: ' + both('man("flow300").version'));
  run(`put('manuals/m-flow300-en', { deleted: true, deviceId: 'flow300' })`);
  expect(both('String(man("flow300"))').join() === 'null,null', 'en borttagen exempelmanual är borttagen på båda språken');
  run(`put('manuals/m-flow300-en'); put('manuals/m-flow300')`);
  /* Kurser: en ändrad eller omgjord exempelkurs stannar på språket, en kurs ur en egen manual gäller överallt. */
  const course = id => both(`(all('courses').find(c => c.deviceId === '${id}') || {}).months`).join();
  const was = course('flow300');
  run(`put('courses/c-flow300-en', { months: 7, deviceId: 'flow300' })`);
  expect(course('flow300') === was.split(',')[0] + ',7', 'giltighetstiden ändras bara i den engelska exempelkursen: ' + course('flow300'));
  run(`put('courses/c-flow300-en', { months: 8, deviceId: 'flow300', rev: manRev(DEMO_SETS.en.manuals.find(m => m.deviceId === 'flow300')), modules: [], questions: [] })`);
  expect(course('flow300') === was.split(',')[0] + ',8', 'kursen som gjorts om ur den engelska exempelmanualen visas bara på engelska: ' + course('flow300'));
  run(`put('courses/c-flow300-en', { months: 9, deviceId: 'flow300', rev: 12345, modules: [], questions: [] })`);
  expect(course('flow300') === '9,9', 'kursen ur en egen manual gäller på båda språken: ' + course('flow300'));
  run(`put('courses/c-flow300-en')`);
  /* Borttagna tips och en borttagen enhet. */
  const tip = at('en', 'all("tips")[0].id');
  run(`put('tips/${tip}', { deleted: true })`);
  expect(both('all("tips").length').join() === both('DEMO.tips.length - 1').join(), 'ett borttaget exempeltips är borta på båda språken: ' + both('all("tips").length'));
  run(`put('devices/vac20', { deleted: true })`);
  expect(both('devices().length').join() === both('DEMO.devices.length - 1').join() && both('String(manualFor(deviceById("vac20")))').join() === 'null,null', 'en borttagen exempelenhet är borta på båda språken');
});

/* En fråga på ett språk ska hitta rätt i en manual på ett annat, också utan AI. Facit är kursernas frågor: varje fråga
   finns på båda språken och har sitt svar på en känd sida i manualen. */
await test('fraga-sprak-enhet', async () => {
  const run = appBox();
  /* Ordlistan: ett fält per språk och enstaka ord, inga stoppord (de söks aldrig) och inga upprepningar på raden. */
  const bad = JSON.parse(run(`JSON.stringify(WORDS.trim().split(/\\n+/).filter(row => { const f = row.split('=').map(x => x.trim().split(/ +/)); return f.length !== WORD_LANGS.length || f.some(ws => ws.some((w, i) => !/^[a-zåäö0-9]{2,}$/.test(w) || STOP.has(w) || ws.indexOf(w) !== i)); }))`));
  expect(!bad.length, `felaktiga rader i ordlistan: ${bad.join(' | ')}`);
  expect(run('WORD_LANGS.join()') === LANG_CODES.join() && run('Object.keys(WORD_SMALL).join()') === LANG_CODES.join(), 'ordlistan har alla språk');
  const rows = JSON.parse(await run(`(async () => {
    const D = JSON.parse(JSON.stringify(LOTSA_DEMO)), E = LOTSA_DEMO_TEXTS.en, out = [];
    useDemo('sv');
    for (const c of D.courses) for (const lang of WORD_LANGS) {
      const m = DEMO_SETS[lang].manuals.find(x => x.deviceId === c.deviceId);
      if (m.lang !== lang) continue; /* manualen är på ett annat språk och är med där */
      const idx = await pageIndex(m, m.pages);
      c.questions.forEach((x, i) => [['sv', x.q], ['en', E.courses[c.id].questions[i].q]].forEach(([ql, q]) => {
        const place = ts => rankPages(idx, ts).findIndex(r => r.n === x.sida) + 1 || 99;
        out.push({ lang, ql, q, said: queryLang(q), plain: place(terms(q)), now: place(searchTerms(q, lang)), same: JSON.stringify(searchTerms(q, lang)) === JSON.stringify(terms(q)) });
      }));
    }
    return JSON.stringify(out);
  })()`));
  const wrong = rows.filter(r => r.said !== r.ql || r.same !== (r.ql === r.lang));
  expect(rows.length > 100 && !wrong.length, `frågans språk känns igen, och en fråga på manualens eget språk söks som förut: ${JSON.stringify(wrong.slice(0, 3))}`);
  for (const lang of LANG_CODES) {
    const l = rows.filter(r => r.lang === lang && r.ql !== lang), part = (f, n) => l.filter(r => r[f] <= n).length / l.length;
    expect(l.length > 20 && part('now', 3) > .9 && part('now', 1) > .75, `manual på ${lang}: rätt sida bland de tre första för ${part('now', 3)}, först för ${part('now', 1)}`);
    expect(part('plain', 3) < .5, `utan ordlistan hittas inte svaren, så det är den som provas: ${part('plain', 3)}`);
  }
  /* Koder, okända språk, hopskrivna ord och ord med många översättningar. */
  const words = (q, lang) => JSON.parse(run(`JSON.stringify(foreignTerms(${JSON.stringify(q)}, '${lang}').map(g => g.words))`));
  run(`setLang('en')`);
  expect(!run(`isForeign('E-23', 'sv') || isForeign('F3', 'sv')`), 'en kod har inget språk');
  expect(!run(`isForeign('How do I clean the pump?', '')`), 'en manual på ett okänt språk söks med orden som de är');
  expect(run(`isForeign('defibtech lifeline', 'sv')`) && !run(`isForeign('defibtech lifeline', 'en')`), 'okända ord räknas till språket som appen visas på');
  const joined = words('batterilarm', 'en');
  expect(joined.length === 2 && joined[0].includes('batterilarm') && joined.some(g => g.some(w => w.startsWith('batter') && w !== 'batterilarm')) && joined.some(g => g.includes('alarm')), 'batterilarm blir battery och alarm: ' + JSON.stringify(joined));
  expect(words('Vad betyder felkod E-23?', 'en').some(g => g[0] === 'e23') && words('cuff', 'sv')[0].length > 1 && words('cuff', 'sv')[0][0] === 'cuff', 'koden och ordet självt söks som de är skrivna');
  const post = JSON.parse(await run(`(async () => { const idx = await pageIndex({ id: 'prov' }, ['Batteriet, batteriet och reservbatteriet.', 'Luft.'].map((text, i) => ({ n: i + 1, text }))); return JSON.stringify(foreignTerms('battery', 'sv').map(g => groupPost(idx, g))); })()`));
  expect(JSON.stringify(post) === '[[0,3]]', 'alla former av ordet räknas som ett ord: ' + JSON.stringify(post));
  /* Ordet som markeras är manualens. */
  const mark = (q, text) => run(`(() => { const t = ${JSON.stringify(text)}, r = groupRange(t, foreignTerms(${JSON.stringify(q)}, 'sv')); return r ? t.slice(r.start, r.end) : ''; })()`);
  expect(mark('How do I clean the pump?', 'Före användning: läs avsnittet om rengöring av pumpen.') === 'rengöring', 'rengöring markeras: ' + mark('How do I clean the pump?', 'Före användning: läs avsnittet om rengöring av pumpen.'));
  expect(mark('What does E-23 mean?', 'Larmet E-23 visas.') === 'E-23' && mark('Is it waterproof?', 'Läs bruksanvisningen.') === '', 'koden markeras, och inget alls när inget ord finns i texten');
});

/* Utdraget i en sökträff börjar och slutar mellan två ord, var i texten träffen än står. Ett avklippt tal vore ett annat
   värde än det i manualen: "200 mL/h" ur "1 200 mL/h", eller "5 bar" ur "1,5 bar". */
await test('utdrag-enhet', async () => {
  const run = appBox(['01-util', '03-text']), text = 'Högsta hastighet är 1 200 mL/h vid 1,5 bar. Batteriet räcker 90 minuter, eller 1 500 cykler. Åtgärd: Kontrollera glasflaskan och slangen.';
  const words = [...text.matchAll(/\S+/g)].map(m => [m.index, m.index + m[0].length]), nums = [...text.matchAll(/\d \d/g)].map(m => m.index + 1);
  const cut = (range, span) => run(`snippetAround(${JSON.stringify(text)}, ${JSON.stringify(range)}, ${span}).__raw`);
  for (const [start, end] of words) for (const span of [6, 20, 34, 60]) {
    const [before, hit, after] = cut({ start, end }, span).split(/<\/?mark>/), a = start - before.replace('…', '').length, b = end + after.replace('…', '').length;
    expect(hit === text.slice(start, end) && text.slice(a, b) === (before + hit + after).replace(/…/g, ''), `träffen står kvar i sin text: ${before}[${hit}]${after}`);
    expect(before.startsWith('…') === a > 0 && after.endsWith('…') === b < text.length, `tre punkter där texten är klippt: ${before}[${hit}]${after}`);
    expect(!/\S\S/.test(text.slice(Math.max(0, a - 1), a + 1).padStart(2)) && !/\S\S/.test(text.slice(b - 1, b + 1).padEnd(2)) && !nums.some(n => (a === n + 1 && start !== a) || (b === n && end !== b)), `klippt mellan två ord: ${before}[${hit}]${after}`);
  }
  expect(cut(null, 12) === 'Högsta hastighet är…', 'utan träff: början av texten, inte "1" ur "1 200": ' + cut(null, 12));
});

/* Mönstren som läser det användaren skriver klarar båda språken. En fråga om en viss patient stoppas, men inte en fråga om
   en del av apparaten: på engelska skrivs "patient cable" isär. */
await test('monster-enhet', async () => {
  const run = appBox(), call = (fn, ...x) => JSON.parse(run(`JSON.stringify(${fn}(${x.map(v => JSON.stringify(v)).join(', ')}))`));
  const stop = ['Vilken dos ska patienten ha?', 'Vilka larmgränser ska jag ha till min patient?', 'Hur mycket morfin ska hon få?', 'Patienten i säng 4 har låg puls.', 'Får jag ge patienten mer?',
    'What dose should the patient have?', 'Which dose do I give?', 'What alarm limits should I set for my patient?', 'Which alarm limits are right for the patient in bed 4?', 'How much morphine should she get?',
    'How much oxygen does the patient need?', 'My patient has a low pulse. What do I do?', 'My patient’s blood pressure is 80.', 'Can I give the patient more?', 'The one in room 12 is cold.', 'He weighs 85 kg, which rate is right?', 'Should they be given oxygen?'];
  const pass = ['Hur startar jag en ny patient?', 'Hur ansluter jag patientkabeln?', 'Kan jag torka av patientkabeln med sprit?',
    'How do I start a new patient?', 'Can I add a new patient?', 'How do I connect the patient cable?', 'Can I clean the patient cable with alcohol?', 'Should I change the patient circuit between patients?', 'Can I use my patient monitor in the MR room?',
    'What does "patient mode" mean?', 'Which alarm limits can be set in patient mode adult?', 'What should I do when the patient cable is broken?', 'What pressure should they have?', 'How much does the pump weigh?'];
  const through = stop.filter(q => !call('isClinicalQuestion', q)), wrong = pass.filter(q => call('isClinicalQuestion', q));
  expect(!through.length && !wrong.length, `patientfrågor stoppas: ${JSON.stringify(through)} slinker igenom och ${JSON.stringify(wrong)} stoppas i onödan`);
  /* Ingen fråga som appen själv föreslår eller har som exempel stoppas. */
  const own = JSON.parse(run(`(() => { const out = [], walk = x => { if (typeof x === 'string') { if (/\\?$/.test(x)) out.push(x); } else if (x && typeof x === 'object') Object.entries(x).forEach(([k, v]) => { if (k !== 'pages') walk(v); }); }; walk([LOTSA_DEMO, LOTSA_DEMO_TEXTS, TEXTS]); return JSON.stringify(out); })()`));
  expect(own.length > 200 && !own.some(q => call('isClinicalQuestion', q)), 'appens egna frågor går att ställa: ' + own.filter(q => call('isClinicalQuestion', q)).join(' | '));
  /* Frågans typ i statistiken. */
  for (const [kind, qs] of Object.entries({
    clean: ['Hur rengör jag pumpen?', 'Får jag använda sprit på skärmen?', 'How do I clean the pump?', 'Can I wipe the display with alcohol?', 'Is bleach allowed?'],
    alarm: ['Vad betyder felkod E-23?', 'Lampan blinkar gult.', 'What does error code E-23 mean?', 'The yellow lamp is flashing.', 'The keypad doesn’t work.'],
    start: ['Hur startar jag pumpen?', 'Hur gör jag kontroll före användning?', 'How do I turn the pump on?', 'How do I set it up?', 'How do I connect the tubing?'],
    other: ['Hur länge räcker batteriet?', 'What suction strength can it reach?', 'How do I interrupt the infusion?', 'How do I disconnect the bag?', 'Which blood gas analyser fits?']
  })) for (const q of qs) expect(call('guessKind', q) === kind, `"${q}" räknas som ${call('guessKind', q)}, inte ${kind}`);
  /* Talen i en rad jämförs med citatets, också när raden och manualen är på olika språk. */
  const conflicts = (line, quote) => call('claimConflicts', line + ' [1]', [{ n: 1, ok: true, quote }]).length;
  expect(!conflicts('Replace the battery after 24 months', 'Byt batteriet efter 24 månader.') && conflicts('Replace the battery after 24 years', 'Byt batteriet efter 24 månader.') === 1, 'månader och år skiljs åt på båda språken');
  expect(!conflicts('Repeat 3 times within 2 years', 'Upprepa 3 gånger inom 2 år.') && !conflicts('See section 4, step 2 on page 12: set 5 ml/h', 'Ställ in 5 ml/h.'), 'gånger och hänvisningar på engelska');
  /* Kursfrågorna skrivs på språket som appen visas på. Ord om läkemedel och beslutsstöd stoppas på båda. */
  for (const [code, name] of [['sv', 'svenska'], ['en', 'engelska']]) expect(run(`setLang('${code}'); coursePrompt({ name: 'Pump' }, { title: 'Manual' }, [])`).includes(`flervalsfrågor på ${name}.`), 'kursfrågornas språk: ' + name);
  for (const [w, blocked] of [['läkemedlet', true], ['ordinationen', true], ['ordinarie kablar', false], ['ordinary cables', false], ['medicine', true], ['drugs', true], ['decision support', true], ['medicinteknik', false], ['medical equipment', false], ['droppkammare', false]]) expect(run(`COURSE_BLOCK.test('Vad gäller för ${w} här?')`) === blocked, `${w} ${blocked ? 'stoppas' : 'släpps igenom'}`);
  expect(call('maskPNR', 'Patient 19900101-0017.', '[removed]').text === 'Patient [removed].', 'markeringen följer språket');
});

/* Apparatkörkortets exempeldata och kontroller: varje modul är manualens egen text, varje fråga har ett
   citat som står ordagrant i manualen, och intygen har alla statusar. */
await test('kursdata-enhet', async () => {
  const vm = await import('node:vm');
  const events = { addEventListener() {} };
  const box = { V: {}, UI: {}, STANDALONE: null, console, setTimeout, clearTimeout, requestAnimationFrame: () => 0, addEventListener() {},
    document: { ...events, querySelector: () => null, documentElement: { classList: { toggle() {}, add() {}, remove() {} } } },
    location: { hash: '', protocol: 'file:', href: 'file:///index.html' }, localStorage: { getItem: () => null, setItem() {} }, navigator: {} };
  box.window = box;
  vm.createContext(box);
  for (const file of ['demo', 'demo-en']) vm.runInContext(readFileSync(join(ROOT, 'src', file + '.js'), 'utf8'), box);
  for (const file of ['01-util', '02-store', '03-text', '04-ai', '11-courses']) vm.runInContext(srcOf(file), box);
  const K = vm.runInContext('({ get DEMO() { return DEMO; }, useDemo, setLang, hydrateDemo, checkQuestion, courseIssues, certStatus, CERT_ST, matrixRows, addMonths, passMark, moduleMarks, personIssue, manRev, sameRev, knownDept })', box);
  let correct = [];
  /* Kurserna på varje språk. Svenskan sist, så att resten av testet använder den. */
  for (const code of ['en', 'sv']) {
    K.setLang(code);
    K.useDemo(code);
    correct = [];
    for (const c of K.DEMO.courses) {
      const m = K.DEMO.manuals.find(x => x.deviceId === c.deviceId);
      const issues = K.courseIssues(c, m, m.pages);
      expect(!issues.length, c.id + ' har inga fel: ' + issues.join(' | '));
      for (const x of c.modules) {
        expect(m.pages.find(p => p.n === x.page).text.slice(x.start, x.end) === x.text, c.id + ': modulen är manualens text');
        expect(x.marks.length > 0 && K.moduleMarks(m, m.pages, x).length > 0, c.id + ': modulen har markeringar');
      }
      c.questions.forEach(q => correct.push(q.correct));
    }
  }
  expect(K.DEMO.courses.length === 5 && K.DEMO.courses.filter(c => c.status === 'approved').length === 4, 'fyra publicerade kurser och ett utkast');
  expect(new Set(correct).size === 4, 'rätt svar står på olika platser');
  expect(K.passMark(8) === 7 && K.passMark(7) === 6 && K.passMark(6) === 5, 'gränsen 80 % avrundas uppåt');
  expect(new Date(K.addMonths(new Date(2027, 0, 31).getTime(), 1)).getDate() === 28, '31 januari plus en månad blir 28 februari');
  /* Kontrollen stoppar dos, personnummer, påhittade citat och rätt svar som säger emot citatet. */
  const vac = K.DEMO.manuals.find(x => x.deviceId === 'vac20'), base = K.DEMO.courses.find(c => c.id === 'c-vac20').questions.find(q => /45 minuter/.test(q.quote));
  const chk = x => K.checkQuestion(vac.pages, { ...base, range: null, ...x });
  expect(chk({}).ok, 'exempelfrågan godkänns utan sparat läge');
  expect(!chk({ q: 'Vilken dos ska patienten få?' }).ok, 'dos stoppas');
  expect(!chk({ q: 'Gäller det patient 19121212-1212?' }).ok, 'personnummer stoppas');
  expect(!chk({ quote: 'Fulladdat batteri räcker cirka 9 timmar.' }).ok, 'påhittat citat stoppas');
  const opts = base.options.slice(); opts[base.correct] = 'Cirka 4 timmar';
  expect(!chk({ options: opts }).ok, 'rätt svar med ett annat tal än citatet stoppas');
  opts[base.correct] = 'Batteriet räcker inte cirka 45 minuter';
  expect(!chk({ options: opts }).ok, 'nekande rätt svar mot ett jakande citat stoppas');
  expect(!chk({ options: [base.options[0], base.options[0], base.options[2], base.options[3]] }).ok, 'likadana alternativ stoppas');
  expect(K.personIssue('Anna 19121212-1212', 'IVA') && K.personIssue('', 'IVA') && !K.personIssue('Anna Berg', 'IVA'), 'namnfältet spärrar personnummer');
  /* Intygens status: alla fem förekommer i exempeldatan. */
  const { cols, rows } = K.matrixRows(''), seen = new Set();
  rows.forEach(r => r.cells.forEach(x => seen.add(x.key)));
  for (const k of ['ok', 'soon', 'expired', 'invalid', 'missing', 'none']) expect(seen.has(k), 'status ' + k + ' finns i matrisen');
  expect(rows.length === 15 && cols.length === 4, '15 personer och 4 kurser: ' + rows.length + ', ' + cols.length);
  expect(K.matrixRows('IVA').rows.length === 5, 'fem personer på IVA');
  const z = { rev: vac.uploadedAt, validUntil: Date.now() + 40 * 864e5 };
  expect(K.certStatus(z, vac).key === 'ok' && K.certStatus({ ...z, validUntil: Date.now() + 10 * 864e5 }, vac).key === 'soon' && K.certStatus({ ...z, validUntil: Date.now() - 1 }, vac).key === 'expired' && K.certStatus({ ...z, rev: 1 }, vac).key === 'invalid', 'status räknas ut rätt');
  /* Manualens utgåva. En exempelmanual har ett fast tal. Intyg från äldre versioner har klockslaget från dagen då
     de sparades och ska fortsätta gälla. En uppladdad manual känns bara igen på exakt när den laddades upp. */
  const before = new Date(vac.uploadedAt); before.setDate(before.getDate() - 9);
  expect(K.manRev(vac) === vac.rev && vac.rev > 0 && vac.rev !== vac.uploadedAt && new Set(K.DEMO.manuals.map(K.manRev)).size === K.DEMO.manuals.length, 'varje exempelmanual har ett eget fast tal');
  expect(K.sameRev(vac.rev, vac) && K.sameRev(before.getTime(), vac), 'utgåvan känns igen, även sparad som ett tidigare klockslag');
  expect(![0, undefined, 1, before.getTime() + 60000, before.getTime() + 1].some(x => K.sameRev(x, vac)) && !K.sameRev(vac.rev, null), 'en annan utgåva känns inte igen');
  const own = { uploadedAt: before.getTime() };
  expect(K.sameRev(own.uploadedAt, own) && !K.sameRev(vac.uploadedAt, own) && !K.sameRev(vac.rev, own), 'en uppladdad manual måste stämma exakt');
  expect(K.knownDept('  avdelning  24 ') === 'Avdelning 24' && K.knownDept('Rehab') === 'Rehab' && K.knownDept('') === '', 'en känd avdelning får den stavning som redan används');
});

/* Påminnelserna om kompetensintyg: vilka intyg som kommer med, hur många dagar som är kvar och i vilken ordning de står.
   Testet ställer klockan. I Sverige börjar sommartiden den 28 mars 2027 och slutar den 31 oktober, och då har dygnet 23
   eller 25 timmar. */
await test('paminnelser-enhet', async () => {
  const zone = process.env.TZ;
  process.env.TZ = 'Europe/Stockholm';
  try {
    const run = appBox(['01-util', '02-store', '03-text', '04-ai', '05-ui', '11-courses', '17-words', '18-reminders']), json = js => JSON.parse(run(`JSON.stringify(${js})`));
    run(`globalThis.start = Date.now();
      globalThis.clock = t => { Date.now = () => t; };
      globalThis.put = (path, doc) => { MEM.set(path, doc); dataRev++; };
      globalThis.show = code => { setLang(code); useDemo(code); applySettings(); };
      globalThis.left = (now, until) => { clock(new Date(now).getTime()); return certLabel({ ...CERT_ST.soon, z: { validUntil: new Date(until).getTime() } }); };`);
    /* Dagarna räknas i kalendern och inte i timmar. */
    for (const [now, until, sv, en] of [
      ['2027-01-10T23:50', '2027-01-10T23:55', 'Går ut i dag', 'Expires today'],
      ['2027-01-10T23:50', '2027-01-11T00:10', 'Går ut i morgon', 'Expires tomorrow'],
      ['2027-01-10T00:10', '2027-01-12T23:50', 'Går ut om 2 dagar', 'Expires in 2 days'],
      ['2027-03-27T12:00', '2027-03-29T08:00', 'Går ut om 2 dagar', 'Expires in 2 days'],
      ['2027-10-30T08:00', '2027-11-01T12:00', 'Går ut om 2 dagar', 'Expires in 2 days'],
      ['2027-01-01T08:00', '2027-01-31T08:00', 'Går ut om 30 dagar', 'Expires in 30 days']
    ]) for (const [code, want] of [['sv', sv], ['en', en]]) {
      const got = run(`setLang('${code}'); left('${now}', '${until}')`);
      expect(got === want, `${now} till ${until}: ${got} i stället för ${want}`);
    }
    /* Exempeldatan: samma intyg som i matrisen, för varje avdelning och på båda språken. Klockan går utan att något
       ändras i datan, och då får inget gammalt resultat ligga kvar. */
    const both = dept => `(() => { const n = {}; matrixRows(${dept}).rows.forEach(r => r.cells.forEach(s => { n[s.key] = (n[s.key] || 0) + 1; })); const list = renewals(${dept}), key = k => list.flatMap(g => g.list).filter(s => s.key === k).length; return [['soon', 'expired', 'invalid'].map(k => n[k] || 0), ['soon', 'expired', 'invalid'].map(key), renewN(list), sum(list.map(g => g.lost))]; })()`;
    for (const code of LANG_CODES) {
      run(`clock(start); show('${code}')`);
      for (const days of [0, 10, 45, 400]) {
        run(`clock(start + ${days} * 864e5)`);
        for (const dept of ['', ...json('allDepts()')]) {
          const [matrix, mine, n, lost] = json(both(JSON.stringify(dept))), [soon, expired, invalid] = matrix;
          expect(mine.join() === matrix.join() && n === soon + expired + invalid && lost === expired + invalid, `${code}, efter ${days} dagar, ${dept || 'alla'}: matrisen har ${matrix}, påminnelserna ${mine}, ${n} varav ${lost} inte gäller`);
          if (!dept && !days) expect(matrix.join() === '3,2,6', 'exempeldatan har tre som snart går ut, två utgångna och sex ogiltiga: ' + matrix);
          if (!dept && days === 400) expect(expired > 20 && !soon, 'efter 400 dagar har alla gått ut: ' + matrix);
        }
      }
    }
    /* Egna enheter utan exempeldata. Kursen för B väntar på en ny granskning, C har ingen kurs och X är borttagen. */
    run(`clock(new Date('2027-02-01T12:00').getTime()); show('sv'); put('settings/app', { demoMode: false }); applySettings();
      for (const [k, rev, depts] of [['a', 10, []], ['b', 9, []], ['c', 0, []], ['d', 10, ['IVA']], ['e', 10, []]]) {
        put('devices/' + k, { name: 'Pump ' + k.toUpperCase(), category: 'pump' });
        put('manuals/m-' + k, { deviceId: k, title: 'Manual', version: 'Utgåva 2', bundled: false, uploadedAt: 10, pages: [{ n: 1, text: 'Text' }] });
        if (rev) put('courses/c-' + k, { deviceId: k, status: 'approved', rev, version: 'Utgåva 2', depts, modules: [], questions: [] });
      }
      globalThis.cert = (id, name, dept, deviceId, days, more) => put('certs/' + id, { name, dept, deviceId, rev: 10, version: 'Utgåva 2', at: Date.now() - 864e5 * 100, validUntil: Date.now() + 864e5 * days, ...more });
      cert('1', 'Ada', 'IVA', 'a', -20, { at: 1 }); cert('2', 'Ada', 'IVA', 'a', 200);
      cert('3', 'Eva', 'IVA', 'a', 200, { rev: 9 }); cert('4', 'Bo', 'IVA', 'a', -1);
      cert('5', 'Cia', 'IVA', 'a', 20); cert('6', 'Fia', 'Rehab', 'a', 3); cert('7', 'Dan', 'iva', 'a', 3);
      cert('8', 'Ada', 'IVA', 'b', 200, { rev: 9 }); cert('9', 'Ada', 'IVA', 'c', -1); cert('10', 'Ada', 'IVA', 'x', -1);
      cert('11', 'Cia', 'IVA', 'e', 200);`);
    const groups = (dept = '') => json(`renewals('${dept}').map(g => [g.d.name, g.live, renewSum(g), g.list.map(s => s.z.name + ' ' + s.key).join()])`);
    expect(JSON.stringify(groups()) === JSON.stringify([
      ['Pump B', false, '1 gäller inte längre', 'Ada invalid'],
      ['Pump A', true, '2 gäller inte längre, 3 går ut inom 30 dagar', 'Bo expired,Eva invalid,Dan soon,Fia soon,Cia soon']
    ]), 'en enhet vars kurs väntar står först, och på enheten den som har mest bråttom: ' + JSON.stringify(groups()));
    expect(groups('IVA')[1][3] === 'Bo expired,Eva invalid,Dan soon,Cia soon' && groups('Rehab').length === 1 && groups('Rehab')[0][2] === '1 går ut inom 30 dagar', 'avdelningen filtrerar, oavsett stora och små bokstäver: ' + JSON.stringify([groups('IVA'), groups('Rehab')]));
    /* Personens egen lista: det som inte gäller, kursen som saknas, det som snart går ut och sist det som gäller. */
    const mine = (name, dept = 'IVA') => json(`(() => { S.prefs.me = { name: '${name}', dept: '${dept}' }; return [myStatuses().map(x => x.d.name + ' ' + x.st.key).join(), staffCounts().korkort]; })()`);
    expect(mine('Eva').join('|') === 'Pump A invalid,Pump D missing|2', 'Eva: ' + mine('Eva'));
    expect(mine('Cia').join('|') === 'Pump D missing,Pump A soon,Pump E ok|2', 'Cia: ' + mine('Cia'));
    expect(mine('cia', 'iva').join('|') === mine('Cia').join('|') && mine('Fia', 'Rehab').join('|') === 'Pump A soon|1' && mine('Gun', 'Rehab').join('|') === '|0', 'namnet känns igen oavsett stora och små bokstäver, och den som inte behöver något får ingen påminnelse');
    expect(run(`S.prefs.me = null; staffCounts().korkort + String(myDueTpl())`) === '0', 'ingen påminnelse utan namn');
    /* Gränsen är 30 dagar, och ett förnyat intyg försvinner ur listorna. */
    run(`cert('12', 'Hal', 'Rehab', 'e', 30); cert('13', 'Ida', 'Rehab', 'e', 30, { validUntil: Date.now() + 864e5 * 30 + 1 });`);
    expect(groups('Rehab')[1][3] === 'Hal soon', 'gränsen är 30 dagar: ' + JSON.stringify(groups('Rehab')));
    run(`cert('14', 'Bo', 'IVA', 'a', 365, { at: Date.now() }); cert('15', 'Cia', 'IVA', 'a', 365, { at: Date.now() });`);
    expect(groups('IVA')[1][3] === 'Eva invalid,Dan soon' && mine('Cia').join('|') === 'Pump D missing,Pump A ok,Pump E ok|1', 'förnyade intyg är borta: ' + JSON.stringify([groups('IVA'), mine('Cia')]));
    /* En ny manual: alla intyg för enheten slutar gälla, och enheten väntar på en ny kurs. */
    run(`put('manuals/m-a', { deviceId: 'a', title: 'Manual', version: 'Utgåva 3', bundled: false, uploadedAt: 11, pages: [{ n: 1, text: 'Text' }] })`);
    const after = groups().find(g => g[0] === 'Pump A');
    expect(after[1] === false && after[2] === '6 gäller inte längre' && after[3] === 'Ada,Bo,Cia,Dan,Eva,Fia'.split(',').map(x => x + ' invalid').join(), 'en ny manual gör alla intyg ogiltiga: ' + after);
  } finally { if (zone === undefined) delete process.env.TZ; else process.env.TZ = zone; }
});

/* Värderapportens beräkningar: exempeldatan, perioder, staplar, larmkoder och besparing. */
await test('rapportdata-enhet', async () => {
  const vm = await import('node:vm');
  const events = { addEventListener() {} };
  const box = { V: {}, UI: {}, STANDALONE: null, console, setTimeout, clearTimeout, requestAnimationFrame: () => 0, addEventListener() {},
    document: { ...events, querySelector: () => null, querySelectorAll: () => [], documentElement: { classList: { toggle() {}, add() {}, remove() {} } } },
    location: { hash: '', protocol: 'file:', href: 'file:///index.html' }, localStorage: { getItem: () => null, setItem() {} }, navigator: {} };
  box.window = box;
  vm.createContext(box);
  vm.runInContext(readFileSync(join(ROOT, 'src/demo.js'), 'utf8'), box);
  for (const file of ['01-util', '02-store', '03-text', '04-ai', '05-ui', '07-admin', '11-courses', '12-report']) vm.runInContext(srcOf(file), box);
  const K = vm.runInContext('({ DEMO, S, hydrateDemo, demoHistory, reportStats, addDays, dayStart, resetHist: () => { HIST = null; } })', box);
  K.hydrateDemo();
  const rows = K.demoHistory(), now = Date.now(), ds = K.DEMO.stats;
  const from = days => K.addDays(K.dayStart(now), -(days - 1));
  /* Minst tre månader bakåt, och samma rader varje gång. */
  expect(rows.length > 1000 && rows[0].t < from(330) && rows.every(r => r.t <= now), 'exempeldatan täcker ett år: ' + rows.length);
  const sig = list => JSON.stringify(list.map(r => [r.d, r.q, r.solved, r.fb, r.c]));
  K.resetHist();
  expect(sig(K.demoHistory()) === sig(rows), 'exempeldatan blir likadan varje gång');
  /* De senaste 30 dagarna stämmer med Översiktens exempeldata. */
  const s30 = K.reportStats(rows, from(30), now);
  const all30 = ds.questions.reduce((a, q) => a + q.n, 0), ans30 = ds.questions.filter(q => q.a).reduce((a, q) => a + q.n, 0);
  expect(s30.n === all30 && s30.answered === ans30 && s30.up === ds.fbUp && s30.down === ds.fbDown, `30 dagar som Översikten: ${s30.n}/${all30}, ${s30.answered}/${ans30}, ${s30.up}/${ds.fbUp}, ${s30.down}/${ds.fbDown}`);
  expect(s30.resp > 0 && s30.yes > s30.no, 'exempeldatan har svar på Löste det problemet?');
  /* Staplarna: dagar, veckor och månader, och summan stämmer alltid. */
  const total = st => st.bk.reduce((a, b) => a + b.n, 0);
  expect(s30.unit === 'day' && s30.bk.length === 30 && total(s30) === s30.n, '30 dagar ger 30 dagsstaplar');
  const s90 = K.reportStats(rows, from(90), now);
  expect(s90.unit === 'week' && s90.bk.length === 13 && s90.bk[0].part && !s90.bk[12].part && total(s90) === s90.n, '90 dagar ger 13 veckor där bara den första är ofullständig');
  const s365 = K.reportStats(rows, from(365), now);
  expect(s365.unit === 'month' && s365.bk.length >= 12 && s365.bk.length <= 13 && total(s365) === s365.n, '365 dagar ger en stapel per månad');
  expect(s90.n > s30.n && s365.n > s90.n, 'längre period ger fler frågor');
  /* Besparingen: ja gånger minuter gånger timkostnad. */
  K.S.settings.mtMinutes = 20; K.S.settings.hourCost = 450;
  expect(K.reportStats(rows, from(30), now).saving === s30.yes * 150, 'besparing: 20 min × 450 kr/h är 150 kr per löst ärende');
  /* Handgjorda rader: utfall, svar, tummar och larmkoder. En äldre rad utan fältet c räknas från larmuppslagets fråga. */
  const t = now - 3600e3;
  const hand = [
    { t, d: 'flow300', st: 'urval', solved: 1, fb: 1 },
    { t, d: 'flow300', st: 'ok', solved: -1, m: 'larm', k: 'alarm', q: 'E-23', c: 'E-23' },
    { t, d: 'flow300', st: 'ok', solved: 1, m: 'larm', k: 'alarm', q: 'e23' },
    { t, d: 'vac20', st: 'saknas', solved: -1, fb: -1 },
    { t, d: 'vac20', st: 'avvisad' },
    { t, d: 'vac20', st: 'reserv', solved: 0 },
    { t: now - 40 * 864e5, d: 'vac20', st: 'ok', solved: 1 }
  ];
  K.S.settings.mtMinutes = 30; K.S.settings.hourCost = 600;
  const h = K.reportStats(hand, from(30), now), codes = [...h.byCode.values()];
  expect(h.n === 6 && h.answered === 3 && h.missing === 1 && h.refused === 1 && h.reserve === 1, 'utfallen räknas: ' + JSON.stringify([h.n, h.answered, h.missing, h.refused, h.reserve]));
  expect(h.yes === 2 && h.no === 2 && h.resp === 4 && h.up === 1 && h.down === 1, 'ja, nej och tummar räknas');
  expect(codes.length === 1 && codes[0].n === 2 && codes[0].c === 'E-23', 'E-23 och e23 är samma larmkod: ' + JSON.stringify(codes));
  expect(h.saving === 600 && h.hours === 1, 'två lösta à 30 min och 600 kr/h blir 600 kr');
  expect(h.byDev.get('flow300').n === 3 && h.byDev.get('vac20').n === 3, 'frågor per enhet');
});

/* Fotot: avläsningen rensas och spärras vid personnummer, och matchningen mot biblioteket. */
await test('foto-enhet', async () => {
  const vm = await import('node:vm');
  const box = { V: {}, UI: {}, STANDALONE: null, console, setTimeout, clearTimeout, requestAnimationFrame: () => 0, addEventListener() {},
    document: { addEventListener() {}, querySelector: () => null, querySelectorAll: () => [], documentElement: { classList: { toggle() {}, add() {}, remove() {} } } },
    location: { hash: '', protocol: 'file:', href: 'file:///index.html' }, localStorage: { getItem: () => null, setItem() {} }, navigator: {} };
  box.window = box;
  vm.createContext(box);
  vm.runInContext(readFileSync(join(ROOT, 'src/demo.js'), 'utf8'), box);
  for (const file of ['01-util', '02-store', '03-text', '04-ai', '05-ui', '07-admin', '11-courses', '13-photo']) vm.runInContext(srcOf(file), box);
  const K = vm.runInContext('({ hydrateDemo, photoMatch, cleanReading })', box);
  K.hydrateDemo();
  /* Avläsningen: bara de fyra fälten, och personnummer var som helst i svaret stoppar allt. */
  const a = K.cleanReading({ tillverkare: '  Demovia   Medical ', modell: 'Flow 300', kod: 'e-23', larmtext: 'OCKLUSION NEDSTRÖMS', patientuppgifter: false });
  expect(a.maker === 'Demovia Medical' && a.model === 'Flow 300' && a.code === 'E-23' && a.text === 'OCKLUSION NEDSTRÖMS' && !a.blocked, 'avläsningen rensas: ' + JSON.stringify(a));
  expect(K.cleanReading({ larmtext: 'PAT 19121212-1212' }).blocked, 'personnummer i larmtexten stoppar');
  expect(K.cleanReading({ modell: 'Vista M5', patientuppgifter: true }).blocked, 'markerade patientuppgifter stoppar');
  expect(K.cleanReading({ modell: 'Vista M5', annat: '121212-1212' }).blocked, 'personnummer i ett annat fält stoppar');
  expect(K.cleanReading({ kod: '120/80' }).code === '' && K.cleanReading({ kod: 'ERR 11' }).code === 'ERR 11', 'bara sådant som liknar en kod blir larmkod');
  expect(!K.cleanReading('trasigt').blocked && K.cleanReading(['x']).maker === '', 'ett svar som inte är ett objekt ger tomma fält');
  /* Matchningen mot exempelbiblioteket. */
  const R = o => ({ maker: '', model: '', code: '', text: '', ...o });
  const one = (o, id, msg) => { const m = K.photoMatch(R(o)); expect(m.status === 'match' && m.rows[0].d.id === id, msg + ': ' + m.status + ' ' + m.rows.map(x => x.d.id)); return m.rows[0]; };
  expect(one({ maker: 'Demovia Medical', model: 'Flow 300', code: 'E-23' }, 'flow300', 'tillverkare, modell och kod').model === 3, 'exakt modell');
  one({ model: 'VAC20' }, 'vac20', 'modellen utan mellanslag');
  expect(one({ model: 'Flow 300 Plus' }, 'flow300', 'modellen med tillägg').model === 2, 'liknande modell');
  one({ maker: 'Exempla Care', code: 'T-112' }, 'vistam5', 'tillverkare med två apparater och en kod');
  one({ code: 'E-23' }, 'flow300', 'bara larmkoden');
  const t = one({ text: 'Ocklusion nedströms' }, 'flow300', 'bara larmtexten');
  expect(t.codeKey === 'E-23' && t.viaText, 'larmtexten ger koden ur larmregistret');
  const fel = one({ model: 'Flow 300', code: 'E-28', text: 'OCKLUSION NEDSTRÖMS' }, 'flow300', 'felläst kod med larmtext');
  expect(fel.codeKey === 'E-23' && fel.viaText, 'en felläst kod rättas med larmtexten');
  const two = K.photoMatch(R({ maker: 'Exempla Care' }));
  expect(two.status === 'choose' && two.rows.map(x => x.d.id).sort().join() === 'cardio12,vistam5', 'bara tillverkaren: välj bland två');
  const none = K.photoMatch(R({ maker: 'Fingera Medical', model: 'Lux 7', code: 'A-12' }));
  expect(none.status === 'none' && !none.sugg.length, 'okänd apparat');
  const near = K.photoMatch(R({ maker: 'Exempla Care', model: 'Vista M9' }));
  expect(near.status === 'none' && near.sugg.map(x => x.d.id).sort().join() === 'cardio12,vistam5', 'okänd modell från känd tillverkare ger förslag');
  expect(K.photoMatch(R({})).status === 'empty', 'inget avläst');
});

/* Flera manualer på en gång: version, datum och namn gissas ur manualen och filnamnet, och manualen kopplas till rätt
   enhet. Kan flera enheter stämma väljs ingen. */
await test('flera-manualer-enhet', async () => {
  const vm = await import('node:vm');
  const box = { V: {}, UI: {}, STANDALONE: null, console, setTimeout, clearTimeout, requestAnimationFrame: () => 0, addEventListener() {},
    document: { addEventListener() {}, querySelector: () => null, querySelectorAll: () => [], getElementById: () => null, documentElement: { classList: { toggle() {}, add() {}, remove() {} } } },
    location: { hash: '', protocol: 'file:', href: 'file:///index.html' }, localStorage: { getItem: () => null, setItem() {} }, navigator: {} };
  box.window = box;
  vm.createContext(box);
  vm.runInContext(readFileSync(join(ROOT, 'src/demo.js'), 'utf8'), box);
  for (const file of ['01-util', '02-store', '03-text', '04-ai', '05-ui', '07-admin', '08-files', '11-courses', '16-batch', '17-words', '19-share']) vm.runInContext(srcOf(file), box);
  const K = vm.runInContext('({ hydrateDemo, findVersion, guessIssued, guessName, matchDevice, fileFail, batchItem, batchState, batchNeeds, batchGuess, txText, BATCH, S })', box);
  K.hydrateDemo();
  const table = (what, fn, rows) => rows.forEach(([input, want]) => { const got = fn(input); expect(got === want, `${what} ur ${JSON.stringify(input)}: ${JSON.stringify(got)}, inte ${JSON.stringify(want)}`); });
  table('versionen', K.findVersion, [['Bruksanvisning, Rev E', 'Rev E'], ['Rev.D 2025', 'Rev.D'], ['Version: 2.1', 'Version 2.1'], ['Revision 3.2', 'Revision 3.2'], ['UTGÅVA 2', 'UTGÅVA 2'], ['Edition B', 'Edition B'], ['Rev. AB', 'Rev. AB'], ['RevD', 'RevD'],
    ['Software version 4.2, Rev C', 'Rev C'], ['Mjukvaruversion 3.1', ''], ['Programversion: 2.0', ''], ['Reviewed by the manufacturer', ''], ['revision av manualen', ''], ['Version of the device', ''], ['previous version', ''], ['Issue 7', 'Issue 7'], ['', '']]);
  table('datumet', K.guessIssued, [['Utgiven 2025-06-01', '2025-06-01'], ['2025-06', '2025-06-01'], ['12 mars 2024', '2024-03-12'], ['March 12, 2024', '2024-03-12'], ['Oktober 2021', '2021-10-01'], ['Version: 1.4\nMarch 2024', '2024-03-01'], ['Rev. 1.4 March 2024', '2024-03-01'], ['31 februari 2024', ''], ['Gäller till 2099-01-01', ''], ['Artikel 2024-99', '']]);
  const page = text => [{ n: 1, text }];
  table('namnet', x => K.guessName(...x), [[['Flow_300-bruksanvisning_RevD (1).pdf', []], 'Flow 300'], [['Exempla-Vista-M5-user-manual-v3.2-en.pdf', []], 'Exempla Vista M5'], [['MX-500 manual 2024-05.pdf', []], 'MX-500'], [['Vac%2020%20bruksanvisning.pdf', []], 'Vac 20'],
    [['manual_sv_2023.pdf', page('Innehåll\nSugenhet Vac 20\nBruksanvisning')], 'Sugenhet Vac 20'], [['IFU 1234567.pdf', page('Sida 1\nLäs manualen först.\nTestpump X1\nRev A')], 'Testpump X1'], [['bruksanvisning.pdf', page('')], ''], [['scan.pdf', page('Z-9 SENSORFEL\nTorka av sensorn.')], '']]);
  const link = (file, text, target, hint) => { const r = K.matchDevice(file, page(text)); expect(r.target === target && (!hint || K.txText(r.hint).includes(hint)), `${file} (${text.slice(0, 30)}) kopplas till ${target || 'ingen'}: ${JSON.stringify(r)}`); };
  link('Flow 300 bruksanvisning Rev E.pdf', 'Demovia Flow 300', 'flow300', 'filnamnet');
  link('FLOW300.pdf', 'Demovia Medical', 'flow300', 'filnamnet');
  link('dok-88121.pdf', 'Demovia Medical AB\nInfusionspump Flow 300', 'flow300', 'första sidor');
  link('cardio12_IFU_en.pdf', 'Exempla Care', 'cardio12');
  link('Flow 3000.pdf', 'Demovia Flow 3000', 'new', 'Ingen enhet matchar'); /* en annan modell */
  link('Testpump X1.pdf', 'Testbolaget AB', 'new');
  link('manual.pdf', 'Passar Vista M5 och Cardio 12\nExempla Care', '', 'Flera enheter kan stämma');
  link('Vista M5 och Cardio 12.pdf', 'Exempla Care', '', 'Flera enheter kan stämma');
  link('Tillbehör.pdf', 'Kan användas med Flow 300', '', 'Manualen kan höra till Infusionspump Flow 300'); /* tillverkaren saknas */
  table('felet', K.fileFail, [[{ code: 'cancelled' }, ''], [{ name: 'PasswordException' }, 'Filen är lösenordsskyddad. Spara en kopia utan lösenord och välj den i stället.'], [{ name: 'InvalidPDFException' }, 'Filen är skadad eller är ingen PDF. Hämta den igen från tillverkaren.'], [new Error('annat'), 'Filen kunde inte läsas. Kontrollera att den går att öppna på datorn och försök igen.']]);

  /* Ett filnamn med personnummer läses aldrig, och numret visas inte. */
  const pnr = K.batchItem({ name: 'Patient 19121212-1212.pdf', size: 9 });
  expect(pnr.file === null && !pnr.job && !pnr.name.includes('1212-1212') && K.batchState(pnr) === 'fail', 'filen med personnummer i namnet läses inte: ' + JSON.stringify(pnr));
  /* Gissningarna ersätter aldrig det som personen har skrivit, men en tidigare gissning får bytas. */
  const it = K.batchItem({ name: 'skannad.pdf', size: 9 }), long = 'Text som räcker för att sidan inte ska räknas som en skannad bild.';
  Object.assign(it, { job: '', pages: [{ n: 1, text: '' }] });
  K.batchGuess(it, { version: '', issued: '', lang: '' });
  expect(it.target === 'new' && K.batchNeeds(it).join(' ').includes('ingen sökbar text') && K.batchNeeds(it).join(' ').includes('Fyll i enhetens namn, avdelning, version och utgivningsdatum.'), 'det som saknas står på kortet: ' + K.batchNeeds(it).join(' '));
  it.meta.version = 'Rev 9';
  it.pages = [{ n: 1, text: 'Demovia Medical\nInfusionspump Flow 300\n' + long, ocr: true }];
  K.batchGuess(it, { version: 'Rev E', issued: '2026-05-20', lang: 'sv' });
  expect(it.target === 'flow300' && it.meta.version === 'Rev 9' && it.meta.issued === '2026-05-20' && K.batchState(it) === 'ok', 'efter OCR hittas enheten, och personens version står kvar: ' + JSON.stringify(it.meta));
  /* Två filer till samma enhet stoppas tills en av dem har bytts. */
  const two = K.batchItem({ name: 'Flow 300 igen.pdf', size: 9 });
  Object.assign(two, { job: '', pages: it.pages, target: 'flow300', meta: { ...it.meta } });
  K.BATCH.items = [it, two];
  expect(K.batchState(it) === 'todo' && K.batchNeeds(two).join(' ').includes('Flera filer är kopplade till samma enhet'), 'två manualer till en enhet stoppas');
  it.done = { deviceId: 'flow300' };
  expect(K.batchState(two) === 'ok', 'en sparad fil stoppar inte nästa');
  two.meta.issued = '2099-01-01';
  expect(K.batchNeeds(two).join(' ') === 'Kontrollera utgivningsdatumet.', 'ett datum i framtiden stoppas');
  two.meta.issued = '2026-05-20'; two.meta.version = 'Rev 19121212-1212';
  expect(K.batchNeeds(two).join(' ').includes('personnummer'), 'personnummer i uppgifterna stoppas');
});

/* Stora manualer. Sökindexet ska ge samma sidor i samma ordning som BM25 räknat rakt av, sida för sida, och inget arbete
   får gå igenom en hel manual i ett svep. Klockan här går 10 ms varje gång den läses, så varje ställe där webbläsaren får
   ordet (breathe) syns som ett anrop till setTimeout. */
await test('stora-manualer-enhet', async () => {
  const vm = await import('node:vm');
  let pauses = 0, now = Date.parse('2026-12-01T12:00:00');
  const box = { V: {}, UI: {}, STANDALONE: null, console: { ...console, warn() {} }, setTimeout: fn => { pauses++; return setImmediate(fn); }, clearTimeout, setInterval, clearInterval, requestAnimationFrame: () => 0, addEventListener() {}, Blob, tick: () => (now += 10),
    document: { addEventListener() {}, querySelector: () => null, querySelectorAll: () => [], getElementById: () => null, documentElement: { classList: { toggle() {}, add() {}, remove() {} } } },
    location: { hash: '', protocol: 'file:', href: 'file:///index.html' }, localStorage: { getItem: () => null, setItem() {} }, navigator: {} };
  box.window = box;
  vm.createContext(box);
  vm.runInContext('Date.now = tick;' + readFileSync(join(ROOT, 'src/demo.js'), 'utf8'), box);
  for (const file of ['01-util', '02-store', '03-text', '04-ai', '05-ui', '07-admin', '08-files', '11-courses', '16-batch', '17-words', '19-share']) vm.runInContext(srcOf(file), box);
  const K = vm.runInContext(`({ hydrateDemo, terms, pageIndex, rankPages, chunksSoon, chunksOf, chunkIndex, pagesOf, forgetText, unreadNames, writeParts, maskPages, manualFor, deviceById, searchPassages, alarmEvidence, buildLocalContext, codeDiff, MEM,
    add(id, name, pages) {
      MEM.set('devices/' + id, { name, model: name, dept: 'IVA' });
      MEM.set('manuals/m-' + id, { deviceId: id, title: name, version: 'Rev C', issued: '2026-03-02', lang: 'sv', uploadedAt: 1000, pageCount: pages.length, textPages: pages.length, alarms: {} });
      this.parts(id, pages);
    },
    parts(id, pages) { for (let i = 0; i * 50 < pages.length; i++) MEM.set('manuals/m-' + id + '/parts/1000-' + i, { rev: 1000, i, pages: pages.slice(i * 50, i * 50 + 50) }); dataRev++; } })`, box);
  K.hydrateDemo();
  const N = 300, text = (n, name) => bigManual(n, name).map((l, i) => ({ n: i + 1, text: l.join('\n').replace(/\n{3,}/g, '\n\n').trim() }));
  K.add('stor', 'Testpump B5', text(N, 'Testpump B5'));
  K.add('liten', 'Sensor S7', text(20, 'Sensor S7'));
  const dev = K.deviceById('stor'), m = K.manualFor(dev), pages = await K.pagesOf(m), small = await K.pagesOf(K.manualFor(K.deviceById('liten')));
  expect(pages.length === N && small.length === 20, 'manualerna läses in i sin helhet');
  const during = async job => { const from = pauses; await job(); return pauses - from; };

  /* Orden delas upp på samma sätt för texten och för frågan. */
  const same = (a, b, what) => expect(JSON.stringify(a) === JSON.stringify(b), `${what}: ${JSON.stringify(a)}`);
  same([...K.terms('Kontrollera batterierna och E-23, nät-kabeln på 12 V.')], ['kontroller', 'batteri', 'e23', '23', 'nätkabeln', 'nät', 'kabel', '12'], 'orden');
  /* Samma sidor, ordning och poäng som BM25 utan index. */
  const k1 = 1.4, b = 0.75, docs = pages.map(p => ({ n: p.n, ts: [...K.terms(p.text)] })), avg = docs.reduce((a, d) => a + d.ts.length, 0) / N;
  const plain = q => {
    const want = [...new Set(K.terms(q))].map(t => ({ t, df: docs.filter(d => d.ts.includes(t)).length }));
    return docs.map(d => ({ n: d.n, score: want.reduce((sc, { t, df }) => { const f = d.ts.filter(x => x === t).length; return f ? sc + Math.log(1 + (N - df + 0.5) / (df + 0.5)) * (f * (k1 + 1)) / (f + k1 * (1 - b + b * d.ts.length / avg)) : sc; }, 0) })).filter(x => x.score > 0).sort((x, y) => y.score - x.score);
  };
  const built = await during(() => K.pageIndex(m, pages));
  expect(built >= N, `indexet byggs med en paus per sida: ${built}`);
  const idx = await K.pageIndex(m, pages);
  for (const q of [UNIK, 'Hur byter jag batteri?', 'partikelfilter', 'E-102', 'Hur rengör jag slangen efter användning?', 'ventil ventil ventil', '12,5 sekunder', 'medicinteknik', 'och att den', 'xyzzy']) {
    const got = K.rankPages(idx, K.terms(q)).map(x => [x.n, x.score]), want = plain(q).map(x => [x.n, x.score]);
    expect(JSON.stringify(got) === JSON.stringify(want), `samma sidor för "${q}": ${JSON.stringify(got.slice(0, 3))}, inte ${JSON.stringify(want.slice(0, 3))}`);
  }
  expect((await K.searchPassages(UNIK, 'stor'))[0].n === N / 2, 'meningen hittas på sin sida');

  /* Två sökningar samtidigt bygger ett index. Inget arbete håller webbläsaren upptagen en hel manual igenom. */
  K.forgetText('m-stor');
  expect(await K.pagesOf(K.manualFor(K.deviceById('liten'))) === small, 'andra manualers text ligger kvar i minnet');
  const again = await K.pagesOf(m), two = await Promise.all([K.pageIndex(m, again), K.pageIndex(m, again)]);
  expect(two[0] === two[1] && two[0] !== idx, 'indexet byggs om, men bara en gång');
  const first = async job => { K.forgetText('m-stor'); return during(job); }, copy = () => pages.map(p => ({ ...p }));
  for (const [what, need, job] of [
    ['sökningen', N, () => K.searchPassages('batteri', 'stor')], ['larmkoden', N, () => K.alarmEvidence('Q-999', 'stor')], ['frågan', 2 * N, () => K.buildLocalContext('Hur byter jag batteri?', [dev], '')],
    ['stycken', N, async () => K.chunksSoon(m, await K.pagesOf(m))], ['sparandet', N, () => K.writeParts('m-prov', pages, 2000)], ['personnummer', N, () => K.maskPages(copy())]]) {
    const n = await first(job);
    expect(n >= need, `${what} lämnar plats för annat minst ${need} gånger: ${n}`);
  }
  expect(JSON.stringify(await K.chunksSoon(m, pages)) === JSON.stringify((K.forgetText(), K.chunksOf(m, pages))), 'styckena är desamma med och utan pauser');

  /* En text som inte går att läsa, helt eller delvis, är aldrig samma sak som att svaret saknas i manualen. */
  K.forgetText();
  K.MEM.delete('manuals/m-stor/parts/1000-3');
  expect((await K.pagesOf(m)).length === 0, 'en del av texten räcker inte');
  const err = await K.searchPassages('batteri', 'stor').then(() => '', e => e.code), err2 = await K.alarmEvidence('Q-999', 'stor').then(() => '', e => e.code);
  expect(err === 'no_text' && err2 === 'no_text', `sökningen och larmkoden ger felet no_text: ${err}, ${err2}`);
  expect((await K.searchPassages('batteri', null)).length > 0 && K.unreadNames().join() === 'Testpump B5', 'de andra manualerna söks, och den som saknas namnges: ' + K.unreadNames());
  expect((await K.codeDiff(m, small)).key === 'log.ev.codesUnread', 'larmkoderna jämförs inte mot en tom text');
  K.parts('stor', pages);
  expect((await K.searchPassages(UNIK, 'stor'))[0].n === N / 2 && !K.unreadNames().length, 'nästa försök läser texten');
});

/* Felanmälan: status från äldre versioner, ärendenummer, e-postlänken, kön och det förifyllda "redan provat". */
await test('felanmalan-enhet', async () => {
  const vm = await import('node:vm');
  const box = { V: {}, UI: {}, STANDALONE: null, console, setTimeout, clearTimeout, requestAnimationFrame: () => 0, addEventListener() {},
    document: { addEventListener() {}, querySelector: () => null, querySelectorAll: () => [], documentElement: { classList: { toggle() {}, add() {}, remove() {} } } },
    location: { hash: '', protocol: 'file:', href: 'file:///index.html' }, localStorage: { getItem: () => null, setItem() {} }, navigator: {} };
  box.window = box;
  vm.createContext(box);
  vm.runInContext(readFileSync(join(ROOT, 'src/demo.js'), 'utf8'), box);
  for (const file of ['01-util', '02-store', '03-text', '04-ai', '05-ui', '07-admin', '11-courses', '14-tickets']) vm.runInContext(srcOf(file), box);
  const K = vm.runInContext(`({ hydrateDemo, S, reports, deviceById, openReportsFor, ticketStatus, ticketRef, ticketDone, mailFor, mailtoHref, ticketSummary,
    ticketPayload, triedLine, alarmWhat, tkSort, tkSub, tkCounts, findPNR, newTicketId, URGENCY, URGENCY_RANK, TICKET_CHANNELS, mailLink, savedWhere })`, box);
  K.hydrateDemo();
  /* Äldre felanmälningar hade status open och closed. */
  expect(['open', 'new', undefined, 'okänd'].every(s => K.ticketStatus({ status: s }) === 'new') && K.ticketStatus({ status: 'closed' }) === 'done' && K.ticketStatus({ status: 'doing' }) === 'doing', 'open blir Ny och closed blir Klar');
  /* Exempeldatan: tio påhittade ärenden med alla statusar och utan patientuppgifter. */
  const all = K.reports(), n = K.tkCounts(all);
  expect(all.length === 10 && n.new === 3 && n.doing === 3 && n.done === 4, 'tio exempelärenden med olika status: ' + JSON.stringify(n));
  expect(all.every(r => r.dept && r.serial && K.URGENCY[r.urgency] && r.what && Array.isArray(r.tried)), 'varje exempelärende har avdelning, nummer, brådska och beskrivning');
  const texts = r => [r.what, r.code, r.serial, r.dept, ...r.tried, ...Object.values(r.comments || {}).map(c => c.text || '')];
  expect(!all.some(r => texts(r).some(t => K.findPNR(String(t)).length)), 'inga personnummer i exempelärendena');
  expect(K.openReportsFor('vac20').length === 1 && K.openReportsFor('aer5').length === 2 && !K.openReportsFor('flow300').length, 'öppna ärenden per enhet');
  /* Ärendenumret räknas fram ur id och är detsamma varje gång. */
  const refs = all.map(K.ticketRef);
  expect(refs.every(x => /^FA-\d{6}$/.test(x)) && new Set(refs).size === refs.length, 'ärendenummer FA och sex siffror, olika för varje ärende: ' + refs.join());
  expect(K.ticketRef({ id: 'r-vac-1' }) === refs[all.findIndex(r => r.id === 'r-vac-1')], 'samma ärendenummer varje gång');
  expect(Array.from({ length: 20 }, () => K.ticketRef({ id: K.newTicketId() })).every(x => !refs.includes(x)), 'nya ärenden får nummer som inte redan används');
  /* Kön: öppna först, akuta överst och nyast först inom samma brådska, klara efter senaste ändring. */
  const sorted = all.slice().sort(K.tkSort), open = sorted.filter(r => K.ticketStatus(r) !== 'done'), done = sorted.slice(open.length);
  expect(open.length === 6 && done.every(r => K.ticketStatus(r) === 'done'), 'öppna ärenden före klara');
  expect(open.every((r, i) => !i || K.URGENCY_RANK[open[i - 1].urgency] < K.URGENCY_RANK[r.urgency] || (open[i - 1].urgency === r.urgency && open[i - 1].createdAt >= r.createdAt)), 'akut först, sedan nyast: ' + open.map(r => r.id).join());
  expect(done.every((r, i) => !i || K.ticketDone(done[i - 1]) >= K.ticketDone(r)) && sorted[0].id === 'r-vac-1', 'klara efter senaste ändring: ' + done.map(r => r.id).join());
  expect(K.tkSub({ new: 2, doing: 1, done: 3 }) === '2 nya, 1 pågår, 3 klara' && K.tkSub({ new: 1, doing: 0, done: 1 }) === '1 ny, 1 klar' && K.tkSub({ new: 0, doing: 0, done: 2 }) === 'Alla klara' && K.tkSub({ new: 0, doing: 0, done: 0 }) === 'Inga ärenden', 'sammanfattningen av status');
  /* Adress per avdelning, annars standardadressen. */
  Object.assign(K.S.settings, { ticketMailDefault: 'mt@demo.example', ticketMail: [{ dept: 'IVA', to: 'mt.iva@demo.example' }, { dept: 'Operation', to: '' }] });
  expect(K.mailFor('IVA') === 'mt.iva@demo.example' && K.mailFor('Operation') === 'mt@demo.example' && K.mailFor('Avdelning 24') === 'mt@demo.example', 'adress per avdelning, annars standardadressen');
  /* E-postlänken: @ behålls i adresserna, ämnesrad och text kodas och radbrytningarna är CRLF. */
  const r = all.find(x => x.id === 'r-aer-1'), d = K.deviceById('aer5');
  const href = K.mailtoHref(r, d, 'mt.iva@demo.example, jour@demo.example'), [to, query] = href.slice(7).split('?');
  expect(href.startsWith('mailto:') && to === 'mt.iva@demo.example,jour@demo.example', 'mottagarna: ' + to);
  expect(!/[\s]/.test(query) && /^subject=[^&]+&body=[^&]+$/.test(query), 'ämnesrad och text är kodade');
  const subject = decodeURIComponent(query.match(/subject=([^&]+)/)[1]), body = decodeURIComponent(query.match(/body=([^&]+)/)[1]);
  expect(subject === `Felanmälan ${K.ticketRef(r)}: Ventilator Aer 5 V-215, IVA, behövs idag`, 'ämnesraden: ' + subject);
  expect(body.includes('\r\n') && !/[^\r]\n/.test(body) && body.includes('Larm- eller felkod: V-215') && body.includes('Serie- eller inventarienummer: MT-23104') && body.includes('- Bytt flödessensor') && body.endsWith('Ärenden ska inte innehålla patientuppgifter.'), 'texten har CRLF, koden och det som redan har provats');
  /* Långa ärenden: länken kortas till det som Windows klarar, det senast provade och beskrivningens början behålls. */
  const mailText = x => decodeURIComponent(x.href.match(/body=([^&]+)/)[1]);
  const plain = K.mailLink(r, d, 'mt@demo.example');
  expect(!plain.cut && mailText(plain).includes('- Bytt flödessensor') && !mailText(plain).includes('förkortad'), 'ett vanligt ärende skickas helt');
  const lot = { ...r, tried: Array.from({ length: 30 }, (x, i) => `Åtgärd nummer ${i + 1} ur manualen`) };
  expect(K.savedWhere() === 'memory' && mailText(K.mailLink(lot, d, 'mt@demo.example')).endsWith('Texten är förkortad.'), 'finns ärendet inte i den gemensamma databasen hänvisar mejlet inte till appen');
  K.S.live = true;
  const many = K.mailLink(lot, d, 'mt@demo.example');
  expect(many.cut && many.href.length <= 2000 && mailText(many).includes(r.what) && mailText(many).includes('Åtgärd nummer 30 ur manualen') && !mailText(many).includes('Åtgärd nummer 1 ur') && mailText(many).endsWith('Texten är förkortad. Hela ärendet finns i Cleamu.'), 'de äldsta åtgärderna tas bort först: ' + many.href.length);
  const long = K.mailLink({ ...r, what: 'Pumpen står på golvet. ' + 'å'.repeat(1500) }, d, 'mt@demo.example');
  expect(long.cut && long.href.length <= 2000 && mailText(long).includes('Beskrivning:\r\nPumpen står på golvet. å') && !mailText(long).includes('Redan provat'), 'sedan kortas beskrivningen från slutet: ' + long.href.length);
  K.S.live = false;
  /* Kanalerna: bara i appen ger inget utskick, e-post ger en länk eller en förklaring. */
  K.S.settings.ticketMode = 'app';
  expect(!K.TICKET_CHANNELS.some(ch => ch.on(K.S.settings)), 'bara i appen: inga utskick');
  K.S.settings.ticketMode = 'mail';
  const mail = K.TICKET_CHANNELS.find(ch => ch.id === 'mail');
  expect(mail.on(K.S.settings) && mail.send(r, d).href.startsWith('mailto:mt.iva@demo.example?subject='), 'e-post till avdelningens adress');
  Object.assign(K.S.settings, { ticketMail: [], ticketMailDefault: '' });
  expect(/Ingen e-postadress till MT är inlagd för IVA/.test(mail.send(r, d).missing || ''), 'utan adress förklaras det i stället');
  const p = K.ticketPayload(r, d);
  expect(p.ref === K.ticketRef(r) && p.status === 'new' && p.urgency === 'today' && p.dept === 'IVA' && p.device.id === 'aer5' && p.tried.length === 3 && !isNaN(Date.parse(p.createdAt)), 'strukturerad data för ett framtida ärendesystem');
  const sum = K.ticketSummary(all.find(x => x.id === 'r-vista-3'), K.deviceById('vistam5'));
  expect(sum.includes('Brådska: Kan vänta') && sum.includes('Status: Ny') && sum.includes('Avdelning: IVA') && !sum.includes('Larm- eller felkod') && !sum.includes('Redan provat') && !/undefined|null|NaN/.test(sum), 'sammanfattning utan kod och utan provade åtgärder');
  /* Det förifyllda "redan provat": en rad per svar, aldrig avvisade frågor eller exempel. */
  const ans = o => ({ role: 'a', q: 'Hur byter jag filter?', state: 'done', ...o });
  expect(K.triedLine(ans({ res: { status: 'besvarad', utdrag: [{ page: 6 }, { page: 6 }, { page: 7 }] }, solved: -1 })) === 'Läst i manualen, sidorna 6, 7: "Hur byter jag filter?". Löste inte problemet.', 'besvarad fråga med sidor och Nej');
  expect(K.triedLine(ans({ res: { status: 'besvarad', utdrag: [{ page: 6 }] } })) === 'Läst i manualen, sida 6: "Hur byter jag filter?".', 'besvarad fråga på en sida');
  expect(K.triedLine(ans({ res: { status: 'saknas' } })) === 'Frågat Cleamu: "Hur byter jag filter?". Det står inte i manualen.', 'svar som saknas i manualen');
  expect(K.triedLine({ role: 'a', state: 'alarm', code: 'E-24', q: 'e24', solved: -1 }) === 'Slagit upp larmkod E-24 i Cleamu. Löste inte problemet.', 'larmkod med Nej');
  expect(K.triedLine({ role: 'a', state: 'fallback', q: 'batteri' }) === 'Sökt i manualen: "batteri".', 'reservläget');
  expect(![ans({ res: { status: 'avvisad' } }), ans({ example: true, res: { status: 'besvarad', utdrag: [] } }), { role: 'u', q: 'Hur byter jag filter?' }, ans({ state: 'blocked' })].some(K.triedLine), 'avvisade och spärrade frågor, exempel och personens egna meddelanden tas inte med');
  expect(K.alarmWhat('E-24', 'OCKLUSION UPPSTRÖMS', { source: 'nej' }) === 'Larm E-24, OCKLUSION UPPSTRÖMS. Manualens åtgärder löste inte problemet.' && K.alarmWhat('X-9', '', { source: 'saknas' }) === 'Larm X-9. Koden finns inte i manualen.', 'beskrivningen av larmet');
});

/* En manual för flera enheter, utan webbläsare: 19-share.js, saveManual i 08-files.js och datalagret i 02-store.js.
   a, b och c är likadana pumpar med var sin manual. d är likadan men har ingen, e har en nyare och x är en annan apparat.
   Allt är sparat som i äldre versioner av appen: manualen hittar sin enhet med deviceId, och enheten har inget manualId.
   - seen() är det som personalen möter på varje enhet: versionen, texten, giltiga intyg och kurs, och historiken.
   - saved() är allt som är sparat utom händelseloggen, files() manualerna och events() händelseloggen. */
const pumpBox = () => {
  const none = () => null, run = appBox(['01-util', '02-store', '03-text', '04-ai', '05-ui', '07-admin', '08-files', '11-courses', '16-batch', '17-words', '19-share'], {
    Blob, console: { ...console, warn() {} }, document: { addEventListener() {}, querySelector: none, querySelectorAll: () => [], getElementById: none, documentElement: { classList: { toggle() {}, add() {}, remove() {} } } } });
  run(`
    let at = 0, seed = 0;
    const real = { setNow: store.setNow, updateNow: store.updateNow, delNow: store.delNow };
    Date.now = () => at; Math.random = () => (seed = (seed * 9301 + 49297) % 233280) / 233280;
    globalThis.put = (path, doc) => { MEM.set(path, doc); dataRev++; };
    globalThis.show = (code, demoMode = false) => { setLang(code); useDemo(code); put('settings/app', { demoMode }); applySettings(); };
    globalThis.text = ver => [{ n: 1, text: 'Testpump X1, ' + ver }, { n: 2, text: ' ' }, { n: 3, text: 'E-1 FEL. Starta om. ' + ver }];
    globalThis.dev = (id, n, more) => put('devices/' + id, { name: 'Testpump', manufacturer: 'Testbolaget', model: 'X1', category: 'infusion', dept: 'Avdelning ' + n, inventoryNo: 'T-' + n, ...more });
    /* En godkänd kurs och ett kompetensintyg för manualen som enheten har nu. */
    globalThis.teach = id => { const rev = manRev(manualFor(deviceById(id)));
      put('courses/c-' + id, { deviceId: id, status: 'approved', rev, depts: [], modules: [], questions: [] });
      put('certs/z-' + id, { name: 'Ada', dept: 'IVA', deviceId: id, rev, at: 1, validUntil: 9e13 }); };
    globalThis.own = (id, version, issued, rev) => { const pages = textOnly(text(version));
      put('manuals/m-' + id, { deviceId: id, title: 'Manual', version, issued, lang: 'sv', pageCount: 3, textPages: 2, chars: sum(pages.map(p => p.text.length)), uploadedAt: rev, bundled: false, history: [] });
      put('manuals/m-' + id + '/parts/' + rev + '-0', { rev, i: 0, pages });
      teach(id); };
    globalThis.begin = (code = 'sv', demoMode = false) => {
      Object.assign(store, real); MEM = new Map(); at = 1e12; seed = 1; forgetText(); show(code, demoMode);
      dev('a', 1); dev('b', 2); dev('c', 3); dev('d', 4); dev('e', 5); dev('x', 6, { name: 'Monitor', model: 'M2' });
      own('a', 'Rev A', '2024-01-01', 10); own('b', 'Rev A', '2024-01-01', 20); own('c', 'Rev 0', '2020-01-01', 30); own('e', 'Rev Z', '2030-01-01', 50); own('x', 'Rev 1', '2023-01-01', 60);
    };
    globalThis.up = (id, also, version, { pages = text(version), ...x } = {}) => { at += 6e4;
      return saveManual({ dev: deviceById(id), also: [...also].map(deviceById), x: { name: 'Testpump', manufacturer: 'Testbolaget', model: 'X1', category: 'infusion', dept: 'Avdelning 9', inventoryNo: 'T-9', version, issued: '2026-01-01', lang: 'sv', ...x }, fileName: version + '.pdf', pages }); };
    globalThis.tie = (id, add, gone = '') => { at += 6e4; return linkManual(manualById(id), [...add].map(deviceById), [...gone].map(deviceById)); };
    globalThis.seen = async () => { forgetText(); const out = {};
      for (const d of devices().filter(d => !d.demo || d.id === 'flow300')) { const m = manualFor(d);
        out[d.demo ? d.id : d.inventoryNo] = m && [m.version, (await pagesOf(m)).slice(0, 3).map(p => p.text).join(' / ').slice(0, 60), certs().filter(z => z.deviceId === d.id && certStatus(z, m).key === 'ok').length + (courseLive(courseFor(d.id)) ? ' och kurs' : ''), (m.history || []).map(h => h.version).join(', ')]; }
      return out; };
    /* Ett tomt manualId är detsamma som inget. Har ett exempel bara manualId sparat syns det i seen() vad det betyder. */
    globalThis.saved = () => Object.fromEntries([...MEM].filter(([k, v]) => v !== TOMB && !k.startsWith('audit/') && Object.keys(v).join() !== 'manualId').map(([k, v]) => [k, k.startsWith('devices/') && !v.manualId ? { ...v, manualId: '' } : v]));
    globalThis.files = () => Object.keys(saved()).filter(k => /^manuals\\/[^/]+$/.test(k)).map(k => { const m = MEM.get(k), parts = Object.keys(saved()).filter(p => p.startsWith(k + '/')); return k.slice(8) + (parts.length === 1 && parts[0].includes('/' + m.uploadedAt + '-') ? '' : ' med fel text: ' + parts); }).sort().join(' ');
    globalThis.links = () => Object.fromEntries(devices().filter(d => !d.demo || d.id === 'flow300').map(d => [d.id, d.manualId || '']));
    globalThis.events = () => [...MEM].filter(([k]) => k.startsWith('audit/')).flatMap(([, v]) => Object.values(v.entries)).sort((a, b) => a.t - b.t).map(e => e.d + ': ' + txText(e.msg));
    /* Skrivningarna vars nummer stämmer med bad misslyckas. late: felet kommer fast skrivningen hann fram. */
    globalThis.breaks = (bad, late) => { let n = 0; for (const f of Object.keys(real)) store[f] = async function (...x) { const off = bad(++n); if (off && !late) throw { code: 'internal' }; await real[f].apply(this, x); if (off) throw { code: 'internal' }; }; globalThis.wrote = () => n; };
    globalThis.mend = () => { Object.assign(store, real); };`);
  const json = async js => JSON.parse(await run(`(async () => { const v = await (${js}); return JSON.stringify(v === undefined ? null : v); })()`));
  const eq = (got, want, msg) => { const [a, b] = [got, want].map(v => JSON.stringify(v, (k, x) => (x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.keys(x).sort().map(y => [y, x[y]])) : x))); expect(a === b, `${msg}\n  fick ${a}\n  inte ${b}`); };
  /* Det som seen() visar för en enhet med versionen ver. */
  const at = (ver, valid = '1 och kurs', history = '') => [ver, `Testpump X1, ${ver} / E-1 FEL. Starta om. ${ver}`, valid, history];
  return { run, json, eq, at };
};
await test('delad-manual-enhet', async () => {
  const { run, json, eq, at } = pumpBox();
  /* Vilka enheter är av samma modell? Svaret är detsamma åt båda hållen. */
  const D = (manufacturer, model, name = '') => ({ manufacturer, model, name });
  for (const [want, a, b, why] of [
    [true, D('Demovia Medical', 'Flow 300', 'Infusionspump'), D('Demovia Medical', 'FLOW-300', 'Pump 2'), 'samma modell under olika namn'],
    [true, D('Demovia', 'Flow300'), D('Demovia Medical', 'Flow 300'), 'tillverkaren är skriven på två sätt'],
    [true, D('', 'Flow 300'), D('Demovia', 'Flow 300'), 'tillverkaren saknas på den ena'],
    [false, D('Demovia', 'Flow 300'), D('Exempla', 'Flow 300'), 'en annan tillverkare'],
    [false, D('Demovia', 'Flow 300'), D('Demovia', 'Flow 3000'), 'en annan modell'],
    [false, D('Demovia', 'Flow 300'), D('Demovia', 'Flow 300 Plus'), 'kanske en annan modell'],
    [false, D('Demovia', 'Flow 300', 'Infusionspump'), D('Demovia', 'Flow 500', 'Infusionspump'), 'samma namn men olika modeller'],
    [true, D('Demovia', '', 'Flow 300'), D('Demovia', 'Flow 300', 'Infusionspump'), 'modellen står i namnet'],
    [true, D('Demovia', '', 'Infusionspump Flow 300'), D('Demovia', 'Flow 300', 'Infusionspump Flow 300'), 'modellen saknas på den ena, men namnet är detsamma'],
    [true, D('', '', 'Testpump'), D('', '', 'testpump'), 'bara namnet'],
    [false, D('Demovia', '', 'Testpump'), D('Demovia', '', 'Annan pump'), 'olika namn utan modell'],
    [false, D('Demovia', ''), D('Demovia', ''), 'varken modell eller namn']
  ]) for (const x of [[a, b], [b, a]]) expect(run(`likeModel(...${JSON.stringify(x)}.map(modelKey))`) === want, `${why}: ${JSON.stringify(x)} ska ${want ? '' : 'inte '}vara likadana`);

  /* Manualer som redan är sparade fungerar som förut. */
  run('begin()');
  const old = { 'T-1': at('Rev A'), 'T-2': at('Rev A'), 'T-3': at('Rev 0'), 'T-4': null, 'T-5': at('Rev Z'), 'T-6': at('Rev 1') };
  eq(await json('seen()'), old, 'det som redan är sparat');
  /* Förslagen: likadana enheter, utom den som manualen laddas upp för. Den som har en lika ny eller nyare är inte vald. */
  const plan = (id, x, pick = [], skip = []) => json(`(() => { const p = uploadPlan({ dev: deviceById('${id}'), x: ${JSON.stringify({ name: 'Testpump', manufacturer: 'Testbolaget', model: 'X1', version: 'Rev B', ...x })}, pick: new Map(${JSON.stringify(pick)}), skip: ${JSON.stringify(skip)} }); return [p.list, p.also, p.change].map(l => l.map(d => d.id).join('')).join(); })()`);
  for (const [want, why, ...x] of [
    ['bcde,bcd,abcd', 'en ny version för a', 'a', { issued: '2026-01-01' }],
    ['bcde,bcde,abcde', 'innan datumet är ifyllt', 'a', { issued: '' }],
    ['abde,d,cd', 'samma datum som a och b har', 'c', { issued: '2024-01-01' }],
    ['bcde,ce,ace', 'någon har valt själv', 'a', { issued: '2026-01-01' }, [['b', false], ['d', false], ['e', true]]],
    ['de,d,ad', 'enheter som en annan fil hör till', 'a', { issued: '2026-01-01' }, [], ['b', 'c']],
    [',,x', 'en annan apparat', 'x', { issued: '2026-01-01' }],
    ['abcde,abcd,abcd', 'en ny enhet', '', { issued: '2026-01-01' }],
    [',,', 'en ny enhet av en annan modell', '', { issued: '2026-01-01', model: 'X10' }]
  ]) expect(await plan(...x) === want, `förslagen för ${why}: ${await plan(...x)} i stället för ${want}`);
  /* De som har samma manual som a föreslås alltid och är alltid valda, också en annan modell och en fil med ett äldre datum. */
  await run(`tie('m-a', 'bx')`);
  expect(await plan('a', { issued: '2023-01-01' }) === 'xbcde,xbcd,axbcd', 'förslagen när b och x har samma manual som a: ' + await plan('a', { issued: '2023-01-01' }));
  run('begin()');
  /* Flera filer på en gång: enheten som en annan fil hör till föreslås inte, och inte de som en annan fil redan är sparad för. */
  run(`BATCH.items = ['a', 'c'].map(id => Object.assign(batchItem({ name: id + '.pdf' }), { target: id, pages: text('Rev B') }))`);
  const offered = i => run(`batchPlan(BATCH.items[${i}]).list.map(d => d.id).join('')`);
  expect(offered(0) === 'bde', 'förslagen när en annan fil hör till c: ' + offered(0));
  run(`BATCH.items[0].done = { ids: ['a', 'b'] }`);
  expect(offered(1) === 'de', 'förslagen när a och b är sparade: ' + offered(1));
  run('BATCH.items = []');

  /* En manual för a, b, c och d. Den sparas en gång, och manualerna som ingen har längre tas bort. */
  eq(await json(`up('a', 'bcd', 'Rev B')`), { deviceId: 'a', lost: 3, courses: 3 }, 'det som slutar gälla');
  const b = at('Rev B', '0', 'Rev A, Rev 0');
  eq(await json('seen()'), { ...old, 'T-1': b, 'T-2': b, 'T-3': b, 'T-4': b }, 'en manual för fyra enheter');
  expect(run('files()') === 'm-a m-e m-x' && run('manuals().length') === 3, 'manualerna som finns: ' + run('files()'));
  /* En ny version slår igenom på alla, också när den laddas upp för en annan av dem. Inget behöver kopplas om. */
  const links = await json('links()');
  run(`[...'abcd'].forEach(teach)`);
  eq(await json(`up('c', 'abd', 'Rev C')`), { deviceId: 'c', lost: 4, courses: 4 }, 'intygen och kurserna på alla fyra slutar gälla');
  const c = at('Rev C', '0', 'Rev B, Rev A, Rev 0');
  eq(await json('seen()'), { ...old, 'T-1': c, 'T-2': c, 'T-3': c, 'T-4': c }, 'en ny version för alla fyra');
  eq(await json('links()'), links, 'enheterna pekar på samma manual som förut');
  /* En ny version för bara två av dem. De andra behåller sin, och deras kurser och intyg gäller. */
  run(`[...'abcd'].forEach(teach)`);
  eq(await json(`up('b', 'd', 'Rev D')`), { deviceId: 'b', lost: 2, courses: 2 }, 'bara de två påverkas');
  const kept = at('Rev C', '1 och kurs', 'Rev B, Rev A, Rev 0'), d = at('Rev D', '0', 'Rev C, Rev B, Rev A, Rev 0');
  eq(await json('seen()'), { ...old, 'T-1': kept, 'T-2': d, 'T-3': kept, 'T-4': d }, 'en ny version för två av fyra');
  /* En enhet kopplas bort utan att de andra påverkas. Den får tillbaka kursen och intyget med samma manual. */
  await run(`tie('m-a', '', 'c')`);
  eq(await json('seen()'), { ...old, 'T-1': kept, 'T-2': d, 'T-3': null, 'T-4': d }, 'c är bortkopplad');
  eq(await json(`[courses().some(c => c.deviceId === 'c'), ...['m-a', 'm-e'].map(id => coursesLostBy([deviceById('c')], manualById(id)))]`), [false, 0, 1], 'kursen för c syns inte, och behöver bara göras om för en annan manual');
  await run(`tie('m-a', 'c')`);
  eq(await json('seen()'), { ...old, 'T-1': kept, 'T-2': d, 'T-3': kept, 'T-4': d }, 'c har fått tillbaka manualen');
  /* Manualen låg från början på a. Kopplas a bort och får en egen är den andra kvar på c. */
  await run(`tie('m-a', '', 'a')`);
  await run(`up('a', '', 'Rev E')`);
  eq(await json('seen()'), { ...old, 'T-1': at('Rev E', '0'), 'T-2': d, 'T-3': kept, 'T-4': d }, 'a har fått en egen manual');
  /* En enhet tas bort. Manualen är kvar så länge någon annan har den, och försvinner med den sista. */
  await run(`removeDevice('b')`);
  eq((await json('seen()'))['T-4'], d, 'd har kvar manualen när b är borttagen');
  await run(`removeDevice('d')`); await run(`removeDevice('c')`);
  expect(/^m-a-\w{4} m-e m-x$/.test(run('files()')), 'manualerna som är kvar: ' + run('files()'));
  /* En enhet flyttas till en annan enhets manual. Dess egen tas bort. */
  await run(`tie('m-e', 'a')`);
  eq(await json('seen()'), { 'T-1': at('Rev Z', '0'), 'T-5': at('Rev Z'), 'T-6': at('Rev 1') }, 'a har samma manual som e');
  expect(run('files()') === 'm-e m-x', 'a:s egen manual är borttagen: ' + run('files()'));
  /* Händelseloggen säger vilka enheter det gällde, på båda språken. */
  const log = await json('events()');
  expect(log.length === 4 && log[0] === 'a: Ny manualversion: Rev B ersätter Rev A. Gäller också Testpump, Avdelning 2, T-2; Testpump, Avdelning 3, T-3; Testpump, Avdelning 4, T-4. Larmkoderna är oförändrade. Larmregister och snabbkort nollställda. 3 apparatkörkort behöver göras om. 3 kompetensintyg gäller inte längre.', 'händelseloggen: ' + log[0]);
  run(`show('en')`);
  expect((await json('events()'))[2] === 'b: New manual version: Rev D replaces Rev C. Also applies to Testpump, Avdelning 4, T-4. The alarm codes are unchanged. Alarm register and quick card reset. The device training for 2 devices needs to be made again. 2 competence certificates are no longer valid.', 'på engelska: ' + (await json('events()'))[2]);
  /* Har två enheter haft samma versioner nämns de en gång i historiken. */
  run(`begin(); for (const id of ['m-a', 'm-b']) put('manuals/' + id, { ...manualById(id), history: [{ version: 'Rev 9', issued: '2019-01-01', replacedAt: 5, note: '' }] })`);
  await run(`up('a', 'b', 'Rev B')`);
  eq((await json('seen()'))['T-1'], at('Rev B', '0', 'Rev A, Rev 9'), 'en gemensam historik');

  /* Samma fil igen. Då sparas ingen kopia, och intygen gäller. Har enheten själv manualen räknas den före en likadan. */
  run('begin()');
  const again = (id, also, x = {}) => json(`up('${id}', '${also}', 'Rev A', ${JSON.stringify({ issued: '2024-01-01', ...x })})`);
  eq(await again('b', ''), { deviceId: 'b', lost: 0, courses: 0, same: true }, 'samma fil för samma enhet');
  eq([await json('seen()'), run('files()')], [old, 'm-a m-b m-c m-e m-x'], 'inget har ändrats');
  expect(!(await json('events()')).length, 'inget att skriva i händelseloggen');
  eq(await again('b', 'cd'), { deviceId: 'b', lost: 1, courses: 1, same: true }, 'samma fil, och två enheter till');
  eq([await json('seen()'), run('files()'), (await json('links()')).c], [{ ...old, 'T-3': at('Rev A', '0'), 'T-4': at('Rev A', '0') }, 'm-a m-b m-e m-x', 'm-b'], 'c och d har b:s manual');
  /* En ny enhet får den som redan finns. */
  const fresh = await again('', '');
  expect(fresh.same && (await json('seen()'))['T-9'][0] === 'Rev A' && run('files()') === 'm-a m-b m-e m-x', 'en ny enhet med en manual som finns: ' + run('files()'));
  /* Manualens språk är en uppgift om filen och får rättas. En annan version eller ett annat datum är en ny manual. */
  await again('b', '', { lang: 'en' });
  expect(run(`manualById('m-b').lang`) === 'en' && (await json('seen()'))['T-2'][2] === '1 och kurs', 'språket är rättat, och intyget gäller');
  const [one, two] = [await json(`up('a', '', 'Rev A1', { pages: text('Rev A'), issued: '2024-01-01' })`), await json(`up('b', '', 'Rev A', { issued: '2024-02-01' })`)];
  expect(!one.same && one.lost === 1 && !two.same && two.lost === 1, 'en annan version eller ett annat datum är en ny manual');
});
/* Exempelmanualerna finns på två språk med var sitt id, och de kommer tillbaka när exempeldatan återställs. p är en egen
   enhet av samma modell som exemplet flow300. who() är manualen som de två har. */
await test('delad-manual-exempel-enhet', async () => {
  const { run, json } = pumpBox(), P = `dev('p', 7, { name: 'Infusionspump Flow 300', manufacturer: 'Demovia Medical', model: 'Flow 300', manualId: 'm-flow300' })`;
  run(`globalThis.who = () => ['flow300', 'p'].map(id => { const m = manualFor(deviceById(id)); return m ? m.id.replace(/^(m-flow300)-(?!en$)\\w+$/, '$1-ny') + ' ' + m.version : '-'; }).join(', ');
    globalThis.certOk = id => certs().some(z => z.id === 'z-' + id && certStatus(z, manualFor(deviceById(id))).key === 'ok');`);
  const now = (want, msg) => expect(run('who()') === want, `${msg}: ${run('who()')} i stället för ${want}`), up = (id, also, ver) => run(`up('${id}', ${JSON.stringify(also)}, '${ver}')`);
  /* Den egna enheten har exempelmanualen på det språk som visas, och intyget gäller på båda. */
  run(`begin('sv', true); ${P}; teach('p')`);
  now('m-flow300 Rev D, m-flow300 Rev D', 'exempelmanualen på svenska');
  expect(run(`certOk('p')`), 'intyget gäller');
  run(`show('en', true)`);
  now('m-flow300-en Rev D, m-flow300-en Rev D', 'exempelmanualen på engelska');
  expect(run(`certOk('p')`), 'intyget gäller också på engelska');
  run(`show('sv', false)`);
  expect(run(`manualFor(deviceById('p'))`) === null && !run(`deviceById('flow300')`), 'utan exempeldata har den egna enheten ingen manual');
  /* Kopplas den till medan appen är på engelska gäller den ändå på båda språken. */
  run(`begin('en', true); ${P.replace("manualId: 'm-flow300'", 'manualId: NO_MANUAL')}`);
  now('m-flow300-en Rev D, -', 'innan den är kopplad');
  await run(`tie('m-flow300-en', 'p')`);
  now('m-flow300-en Rev D, m-flow300-en Rev D', 'kopplad på engelska');
  run(`show('sv', true)`);
  now('m-flow300 Rev D, m-flow300 Rev D', 'kopplad på engelska och visad på svenska');
  /* En ny version för båda. Den försvinner inte från den egna enheten när exempeldatan återställs eller stängs av. */
  for (const code of LANG_CODES) for (const [id, also, home] of [['flow300', ['p'], 'm-flow300-ny'], ['p', ['flow300'], 'm-p']]) {
    const at = `${code}, uppladdad för ${id}`, sample = code === 'sv' ? 'm-flow300' : 'm-flow300-en';
    run(`begin('${code}', true); ${P}; teach('p')`);
    await up(id, also, 'Rev E');
    now(`${home} Rev E, ${home} Rev E`, `${at}: en ny version för båda`);
    for (const other of [...LANG_CODES, code]) { run(`show('${other}', true)`); now(`${home} Rev E, ${home} Rev E`, `${at}: samma manual med språket ${other}`); }
    run(`show('${code}', false)`);
    expect(run(`manualFor(deviceById('p')).version`) === 'Rev E', at + ': den egna enheten har manualen utan exempeldata');
    run(`show('${code}', true)`);
    await run('resetDemo()');
    now(`${sample} Rev D, ${home} Rev E`, at + ': exempeldatan är återställd');
    expect((await json('seen()'))['T-7'][1].includes('Testpump X1, Rev E'), at + ': texten är kvar');
    await up('p', ['flow300'], 'Rev F');
    await run('wipeOwn()');
    now(`${sample} Rev D, -`, at + ': allt eget är raderat');
    expect(!run('files()'), 'inga manualer är kvar: ' + run('files()'));
  }
  /* En ny version bara för exemplet. Den egna enheten har kvar exempelmanualen, och allt går tillbaka vid återställning. */
  run(`begin('sv', true); ${P}; teach('p')`);
  await up('flow300', [], 'Rev E');
  now('m-flow300-ny Rev E, m-flow300 Rev D', 'bara exemplet har den nya');
  expect(run(`certOk('p')`), 'den egna enhetens intyg gäller');
  await run('resetDemo()');
  now('m-flow300 Rev D, m-flow300 Rev D', 'exemplet är återställt');
  expect(run('files()') === 'm-a m-b m-c m-e m-x', 'den egna manualen för exemplet är borttagen: ' + run('files()'));
  /* Har bara exemplet sin manual ligger den nya på exemplets plats, som förut. Den går att dela sedan. */
  for (const code of LANG_CODES) {
    const home = code === 'sv' ? 'm-flow300' : 'm-flow300-en';
    run(`begin('${code}', true); ${P.replace("manualId: 'm-flow300'", "manualId: NO_MANUAL")}`);
    await up('flow300', [], 'Rev E');
    now(`${home} Rev E, -`, code + ': på exemplets plats');
    await run(`tie('${home}', ['p'])`);
    for (const other of LANG_CODES) { run(`show('${other}', true)`); now(`${home} Rev E, ${home} Rev E`, `${code}: delad, med språket ${other}`); }
    run(`show('${code}', false)`);
    expect(run(`manualFor(deviceById('p')).version`) === 'Rev E' && run('manuals().length') === 6, code + ': den egna enheten har den utan exempeldata');
    run(`show('${code}', true)`);
    await run('resetDemo()');
    expect(run(`manualFor(deviceById('p')).version`) === 'Rev E', code + ': en återställning tar inte manualen från den egna enheten');
  }
  /* Exemplet kan kopplas bort, och kommer tillbaka med återställningen. */
  run(`begin('sv', true); ${P}`);
  await run(`tie('m-flow300', [], ['flow300'])`);
  now('-, m-flow300 Rev D', 'exemplet är bortkopplat');
  await run('resetDemo()');
  now('m-flow300 Rev D, m-flow300 Rev D', 'exemplet har fått tillbaka manualen');
});
/* Databasen kan sluta svara mitt i. Varje skrivning får misslyckas i tur och ordning: en gång, en gång fast den hann fram,
   två gånger, och från och med då. En enhet har alltid en hel manual, den gamla eller den nya. Misslyckas en skrivning är
   allt som förut, och nästa försök ger samma resultat som om inget hade hänt. */
await test('delad-manual-fel-enhet', async () => {
  const { run, json } = pumpBox(), four = `await up('a', 'bcd', 'Rev B'); [...'abcd'].forEach(teach);`, P = `begin('sv', true); dev('p', 7, { name: 'Infusionspump Flow 300', manufacturer: 'Demovia Medical', model: 'Flow 300', manualId: 'm-flow300' });`;
  const state = async () => ({ seen: await json('seen()'), n: run('devices().length'), saved: await json('saved()') });
  const was = new Set(), str = JSON.stringify, diff = (x, y) => [...new Set([...Object.keys(x), ...Object.keys(y)])].filter(k => str(x[k]) !== str(y[k])).map(k => `${k}: ${str(x[k])} i stället för ${str(y[k])}`).join('\n  ');
  for (const [what, prep, op] of [
    ['en manual för fyra enheter', '', `up('a', 'bcd', 'Rev B')`],
    ['en ny enhet och en till', '', `up('', 'd', 'Rev B')`],
    ['en ny version för alla fyra', four, `up('c', 'abd', 'Rev C')`],
    ['en ny version för två av dem', four, `up('b', 'd', 'Rev C')`],
    ['en ny version för alla fyra och en till', four, `up('b', 'acde', 'Rev C')`],
    ['samma fil för en ny enhet och två till', '', `up('', 'cd', 'Rev A', { issued: '2024-01-01' })`],
    ['två enheter till', '', `tie('m-a', 'cd')`],
    ['en till och två bort', four, `tie('m-a', 'e', 'bc')`],
    ['ett exempel och en egen enhet', P, `up('flow300', ['p'], 'Rev E')`],
    ['bara exemplet', P + ` deviceById('p').manualId = NO_MANUAL; dataRev++;`, `up('flow300', [], 'Rev E')`]
  ]) {
    const start = async () => { run('begin()'); await run(`(async () => { ${prep} })()`); return state(); };
    const attempt = async (bad, late) => { run(`breaks(${bad}, ${late})`); const err = await run(`${op}.then(() => '', e => e.code || String(e))`), n = run('wrote()'); run('mend()'); return { err, writes: n, ...await state() }; };
    const before = await start(), good = await attempt('() => false', false);
    expect(!good.err && good.writes > 2 && str(good.seen) !== str(before.seen), `${what}: går att spara (${good.err})`);
    for (let k = 1; k <= good.writes; k++) for (const [how, bad, late] of [['en gång', `n => n === ${k}`, false], ['en gång men hann fram', `n => n === ${k}`, true], ['från och med då', `n => n >= ${k}`, false],
      ...[1, 2, 3, 4, 5].map(j => ['och ' + j + ' senare', `n => n === ${k} || n === ${k + j}`, false])]) {
      const at = `${what}, skrivning ${k} av ${good.writes} misslyckas ${how}`;
      await start();
      const r = await attempt(bad, late);
      was.add(r.err ? 'fel' : 'sparat');
      if (!r.err) expect(!diff(r.seen, good.seen), `${at}: allt är sparat\n  ${diff(r.seen, good.seen)}`);
      else if (how.startsWith('en gång')) for (const x of ['saved', 'seen']) expect(!diff(r[x], before[x]), `${at}: inget är ändrat\n  ${diff(r[x], before[x])}`);
      for (const [id, m] of Object.entries(r.seen)) expect([before.seen, good.seen].some(x => id in x && str(x[id]) === str(m)), `${at}: ${id} har varken den gamla eller den nya manualen: ${str(m)}`);
      if (!r.err) continue;
      const next = await attempt('() => false', false);
      expect(!next.err && next.n === good.n && !diff(next.seen, good.seen), `${at}: nästa försök ger ${next.err} ${next.n} enheter, inte ${good.n}\n  ${diff(next.seen, good.seen)}`);
    }
  }
  expect(was.size === 2, 'både fel före och efter att allt är sparat är provade');
});

if (only === '--enhet' || only.endsWith('-enhet')) finish();
const { chromium } = await import(process.env.PLAYWRIGHT || 'playwright').catch(() => import('/opt/npm-tools/node_modules/playwright/index.mjs'));
await makePdf();
const CHROME = process.env.CHROME || (existsSync('/usr/bin/google-chrome') ? '/usr/bin/google-chrome' : '');
const browser = await chromium.launch(CHROME ? { executablePath: CHROME, args: ['--no-sandbox'] } : {});

await test('a5-omnisök', async () => {
  const { ctx, page } = await open(browser);
  for (const query of ['Vac 20', 'Flow 300', 'Aer 5', 'PEEP 5', 'sida 12', '123', 'Q-9999']) {
    await page.fill('#omni', query);
    await page.waitForSelector('#omniSug .omni-sug');
    expect(await page.locator('#omniSug [data-act="omniCode"]').count() === 0, 'inget larmuppslag för ' + query);
  }
  await page.fill('#omni', 'Vac 20');
  await page.keyboard.press('Enter');
  await page.waitForURL(/#enhet-vac20$/);
  await ctx.close();
});

await test('hem-desktop', async () => {
  const { ctx, page } = await open(browser);
  expect((await txt(page, '.h1')).includes('Vad behöver du'), 'rubrik på hem');
  /* Namnbytet: allt användaren ser heter Cleamu. */
  expect((await page.title()).startsWith('Cleamu'), 'sidans titel: ' + await page.title());
  expect((await txt(page, '.rail .brand-name')) === 'Cleamu', 'logotypens text');
  expect(!(await page.locator('body').innerText()).includes('Lotsa'), 'inget Lotsa på startsidan');
  expect(await page.locator('.tile').count() >= 2, 'favoriter visas');
  await page.screenshot({ path: SHOTS + '/01-hem.png' });
  await page.fill('#omni', 'E-23');
  await page.waitForSelector('#omniSug:has-text("OCKLUSION")', { timeout: 3000 }); /* larmkoden slås upp när man har skrivit klart */
  await page.fill('#omni', 'vent');
  await page.waitForTimeout(80);
  expect((await txt(page, '#omniSug')).includes('Ventilator'), 'omni hittar enhet');
  await ctx.close();
});

await test('bibliotek', async () => {
  const { ctx, page } = await open(browser, { hash: '#enheter' });
  expect(await page.locator('.tile').count() === 6, 'sex enheter, fick ' + await page.locator('.tile').count());
  await page.click('.chip:has-text("IVA")');
  expect(await page.locator('.tile').count() === 2, 'två på IVA');
  await page.fill('#devSearch', 'sug');
  await page.waitForTimeout(60);
  expect(await page.locator('.tile').count() === 0, 'sug finns inte på IVA');
  await page.click('[data-act="clearFilters"]');
  expect(await page.locator('.tile').count() === 6, 'filter rensade');
  await page.screenshot({ path: SHOTS + '/02-enheter.png' });
  await page.click('.tile .star >> nth=2');
  await page.waitForTimeout(100);
  await ctx.close();
});

await test('chatt-svar-kalla', async () => {
  const { ctx, page } = await open(browser, { hash: '#enhet-flow300' });
  expect((await txt(page, '.dev-head .h1')).includes('Flow 300'), 'enhetsrubrik');
  await page.click('.shortcut >> nth=0');
  await page.waitForSelector('.msg-a .a-actions', { timeout: 8000 });
  /* Svaret är manualens egen text: ett utdrag med källrad och markerade rader, ingen AI-text. */
  const body = await txt(page, '.msg-a');
  expect(await page.locator('.msg-a .excerpt').count() >= 1, 'utdrag ur manualen visas: ' + body.slice(0, 80));
  expect(await page.locator('.msg-a .excerpt mark').count() >= 1, 'raderna som besvarar frågan är markerade');
  expect((await txt(page, '.msg-a .ex-ref')).includes('Sida'), 'källraden anger sida');
  expect(!/AI:n har valt|formulerat av AI|Urval gjort av AI|Så här gör du/.test(body), 'ingen AI-text eller AI-märke i svaret');
  expect(!(await page.locator('[data-act="deeper"], [data-act="stepsMsg"], .a-body').count()), 'ingen AI-skriven text, inga knappar för AI-svar');
  await page.screenshot({ path: SHOTS + '/03-chatt.png' });
  await page.click('.msg-a .excerpt >> nth=0');
  await page.waitForSelector('.drawer .paper mark');
  expect((await txt(page, '.drawer .paper-head')).includes('Citatet står här'), 'källvisare markerar utdraget');
  await page.screenshot({ path: SHOTS + '/04-kalla.png' });
  await page.click('.drawer [data-pg="1"]');
  await page.keyboard.press('Escape');
  await page.click('[data-act="fb"][data-v="1"]');
  await page.waitForTimeout(150);
  expect(await page.locator('[data-act="fb"][data-v="1"].is-on').count() === 1, 'tumme upp markerad');
  // flagga
  await page.click('[data-act="flag"]');
  await page.fill('#flNote', 'Stämmer inte med sidan 4');
  await page.click('.modal .btn-primary');
  await page.waitForTimeout(200);
  expect((await txt(page, '[data-act="flag"]')).includes('Flaggat'), 'flaggat');
  // följdfråga: saknas i manualen
  await page.fill('.composer textarea', 'Hur byter jag säkring?');
  await page.keyboard.press('Enter');
  await page.waitForSelector('.a-status.saknas');
  const none = await txt(page, '.msg-a >> nth=1');
  expect(none.includes('Inget utdrag i manualen besvarar frågan') && !(await page.locator('.msg-a >> nth=1').locator('.excerpt').count()), 'saknas: fast rad och inget utdrag: ' + none.slice(0, 80));
  expect(await page.locator('.msg-a >> nth=1').locator('.mtcard').count() === 1, 'MT-kort vid saknas');
  // klinisk fråga
  await page.fill('.composer textarea', 'Vilken dos ska patienten ha?');
  await page.keyboard.press('Enter');
  await page.waitForSelector('.a-status.avvisad');
  /* Patientfrågan stoppas före larmuppslag, sökträffar och AI. */
  const av = page.locator('.msg-a').filter({ has: page.locator('.a-status.avvisad') });
  expect(!(await av.locator('.fallback-hit, .hits-more').count()), 'inga sökträffar efter en patientfråga');
  expect(!(await page.evaluate(() => window.__aiCalls.some(c => JSON.stringify(c.input).includes('Vilken dos')))), 'patientfrågan skickas inte till AI');
  // personnummer
  await page.fill('.composer textarea', 'Patient 19121212-1212 har larm');
  await page.keyboard.press('Enter');
  await page.waitForSelector('.notice.crit');
  expect((await page.inputValue('.composer textarea')).includes('1212'), 'texten ligger kvar efter spärr');
  // AI:n gör ingen egen MT-bedömning: svaret är utdrag eller en fast rad med kontakt till MT
  await page.fill('.composer textarea', 'Pumpen visar tekniskt fel');
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => document.querySelectorAll('.msg-a .a-actions').length === 4, null, { timeout: 8000 });
  expect(!(await page.locator('.mtcard:not(.soft)').count()), 'inget AI-bedömt MT-kort');
  expect(!(await page.evaluate(() => window.__aiCalls.some(c => JSON.stringify(c.input).includes('Vilken dos')))), 'den avvisade patientfrågan följer inte med som tidigare fråga');
  await page.screenshot({ path: SHOTS + '/06-chatt-mt.png', fullPage: false });
  const docs = await page.evaluate(() => [...window.__mockDocs.keys()]);
  expect(docs.some(k => k.startsWith('logs/')), 'frågelogg skriven: ' + docs.join(','));
  expect(docs.some(k => k.startsWith('flags/')), 'flagga sparad');
  const log = await page.evaluate(() => Object.values([...window.__mockDocs].find(([k]) => k.startsWith('logs/'))[1].entries));
  expect(log.length === 4, '4 loggposter, fick ' + log.length);
  expect(log.some(e => e.fb === -1 && e.flag === 1), 'omdöme och flagga i loggen');
  await ctx.close();
});

await test('larm', async () => {
  const { ctx, page } = await open(browser, { hash: '#larm' });
  await page.fill('#alCode', 'e23');
  await page.click('.alarm-form .btn-primary');
  await page.waitForSelector('.alarm-card');
  expect((await txt(page, '.alarm-card')).includes('OCKLUSION NEDSTRÖMS'), 'E-23 hittas utan bindestreck');
  /* Larmkortet visar manualens larmstycke, inte registrets omskrivning. */
  const at = await txt(page, '.alarm-card');
  expect(at.includes('Orsak: Stängd rullklämma') && at.includes('enligt lokal rutin') && !at.includes('Det är stopp i slangen'), 'larmkortet är ordagrant: ' + at.slice(0, 160));
  await page.screenshot({ path: SHOTS + '/07-larm.png' });
  /* Steg för steg ur ett granskat larmregister. */
  await page.click('[data-act="alarmSteps"]');
  await page.waitForSelector('.steps .steps-t');
  await page.screenshot({ path: SHOTS + '/05-steg.png' });
  for (let i = 0; i < 12 && (await page.locator('.steps').count()); i++) await page.click('.steps [data-s="n"]');
  expect(await page.locator('.steps').count() === 0, 'stegläge stängs efter sista steget');
  await page.click('[data-act="alarmSrc"]');
  await page.waitForSelector('.drawer .paper mark');
  const mark = await txt(page, '.drawer .paper mark');
  expect(mark.startsWith('E-23') && mark.includes('lokal rutin') && !mark.includes('E-24'), 'larmstycket markeras: ' + mark.slice(0, 60));
  await page.keyboard.press('Escape');
  await page.fill('#alCode', 'E-95');
  await page.click('.alarm-form .btn-primary');
  await page.waitForSelector('.alarm-card .mtcard');
  expect((await txt(page, '.alarm-code')) === 'E-95', 'intervallkod visas som inmatad');
  await page.fill('#alCode', 'Q-77');
  await page.click('.alarm-form .btn-primary');
  await page.waitForSelector('.a-status.saknas');
  await page.fill('#alCode', 'err 11');
  await page.click('.alarm-form .btn-primary');
  await page.waitForSelector('.alarm-card');
  expect((await txt(page, '.alarm-card')).includes('NEUTRAL ELECTRODE'), 'Err 11 hittas');
  await page.click('[data-act="alarmSrc"]');
  await page.waitForSelector('.drawer .paper mark');
  expect((await txt(page, '.drawer .paper mark')).startsWith('Err 11'), 'engelskt larmstycke markeras');
  await page.keyboard.press('Escape');
  await page.click('[data-act="alarmReport"]');
  await page.fill('#rpWhat', 'REM-indikatorn lyser rött trots ny elektrod');
  await page.fill('#rpCode', '１９９０‑０１‑０１／００００');
  const submit = page.locator('.modal .btn-primary');
  await submit.focus();
  await page.keyboard.press('Tab');
  expect(await page.locator('.modal [aria-label="Stäng"]').evaluate(el => el === document.activeElement), 'Tab stannar i dialogen');
  await page.keyboard.press('Shift+Tab');
  expect(await submit.evaluate(el => el === document.activeElement), 'Skift+Tab går till dialogens sista knapp');
  await submit.click();
  await page.waitForSelector('.toast.crit');
  expect(await page.locator('form[data-form="report"]').count() === 1, 'personnummer i kodfältet stoppar felanmälan');
  await page.fill('#rpCode', 'Err 11');
  await page.check('input[name="tried"] >> nth=0');
  await page.click('.modal .btn-primary');
  await page.waitForSelector('.modal textarea[readonly]');
  expect((await page.inputValue('.modal textarea[readonly]')).includes('Diatermi Arc 200'), 'sammanfattning av felanmälan');
  await page.screenshot({ path: SHOTS + '/08-felanmalan.png' });
  await ctx.close();
});

await test('snabbkort-qr-pdf', async () => {
  const URL0 = 'https://claude.ai/artifact/TESTtestTEST1234567890';
  const { ctx, page } = await open(browser, { hash: '#enhet-flow300', mock: { seed: { 'settings/app': { baseUrl: URL0 } } } });
  await page.click('[data-tab="kort"]');
  await page.waitForSelector('.qcard');
  await page.screenshot({ path: SHOTS + '/09-snabbkort.png' });
  /* Exempelkortet består av manualens egna rader. */
  const qt = await txt(page, '.qcard');
  expect(qt.includes('Anslut nätkabeln och kontrollera att nätlampan lyser.') && !qt.includes('Nätlampan ska lysa.'), 'exempelkortet är ordagrant: ' + qt.slice(0, 200));
  /* PDF:en har kortets alla rader, också när kortet behöver fler än en sida. */
  await page.click('[data-act="cardPdf"]');
  const cardPdf = await savedFile('Snabbkort_infusionspump-flow-300.pdf'), words = pdfWords(cardPdf), sheets = (await PDFDocument.load(cardPdf)).getPageCount();
  const rows = await page.$$eval('.qcard ol li, .qcard ul:not(.qlarm) li, .qcard .qlarm li p', l => l.map(x => x.innerText.replace(/\s+/g, '').replace(/[–—−‑]/g, '-')));
  expect(rows.length > 10 && rows.every(r => words.includes(r)), 'alla rader på kortet finns i PDF:en, saknas: ' + rows.filter(r => !words.includes(r)).join(' | '));
  expect(sheets === 2 && words.includes('SIDA1AV2') && words.includes('SIDA2AV2') && words.includes('Fortsätterpåsida2') && words.split('Vidfel:').length === 3, 'två sidor med sidnummer och telefonnummer på båda: ' + sheets);
  await page.click('[data-act="cardSrc"] >> nth=0');
  await page.waitForSelector('.drawer .paper mark');
  await page.waitForTimeout(350);
  await page.screenshot({ path: SHOTS + '/04b-kalla.png' });
  await page.keyboard.press('Escape');
  await page.click('[data-tab="info"]');
  await page.waitForSelector('.qr svg');
  await page.screenshot({ path: SHOTS + '/10-qr.png' });
  const png = await page.evaluate(async () => {
    const svg = document.querySelector('.qr svg'), xml = new XMLSerializer().serializeToString(svg).replace('<svg ', '<svg width="400" height="400" ');
    const img = new Image();
    await new Promise((r, j) => { img.onload = r; img.onerror = j; img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(xml); });
    const c = document.createElement('canvas'); c.width = 520; c.height = 520;
    const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, 520, 520); x.drawImage(img, 60, 60, 400, 400);
    return c.toDataURL('image/png');
  });
  writeFileSync(SHOTS + '/qr-test.png', Buffer.from(png.split(',')[1], 'base64'));
  await page.click('[data-act="labelPdf"]');
  await page.waitForTimeout(1200);
  expect(pdfWords(await savedFile('QR-etikett_infusionspump-flow-300.pdf')).includes('InfusionspumpFlow300'), 'etiketten som PDF har apparatens namn');
  await go(page, '#hem');
  const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.click('[data-act="scanQR"]')]);
  await chooser.setFiles(SHOTS + '/qr-test.png');
  await page.waitForFunction(() => location.hash === '#enhet-flow300', null, { timeout: 8000 });
  await page.click('[data-tab="larm"]');
  await page.click('.codechip >> nth=2');
  await page.waitForSelector('.alarm-card');
  await page.click('[data-tab="manual"]');
  await page.fill('[data-input="manualSearch"]', 'batteri');
  await page.waitForSelector('#msOut-flow300 .fallback-hit');
  expect(await page.locator('#msOut-flow300 .fallback-hit').count() >= 2, 'sökträffar i manualen');
  await page.screenshot({ path: SHOTS + '/11-manual.png' });
  await ctx.close();
});

await test('tips-och-granska', async () => {
  const { ctx, page } = await open(browser, { hash: '#enhet-vac20' });
  await page.click('[data-tab="tips"]');
  await page.fill('textarea[name="text"]', 'Reservsugen står i akutrum 2.');
  await page.click('form[data-form="tip"] .btn-primary');
  await page.waitForTimeout(250);
  expect((await txt(page, '#devPanel')).includes('Väntar på godkännande'), 'eget tips väntar');
  await page.screenshot({ path: SHOTS + '/12-tips.png' });
  await page.click('.rail [data-role="admin"]');
  await go(page, '#granska');
  await page.waitForSelector('#revBody .row');
  const n0 = await page.locator('#revBody .rows >> nth=0').locator('.row').count();
  expect(n0 === 3, 'tre tips väntar (2 exempel + 1 nytt), fick ' + n0);
  await page.screenshot({ path: SHOTS + '/13-granska.png' });
  await page.click('[data-act="tipDecide"][data-v="approved"] >> nth=0');
  await page.waitForTimeout(250);
  expect(await page.locator('#revBody .rows >> nth=0').locator('.row').count() === 2, 'ett tips godkänt');
  await page.click('[data-act="revTab"][data-tab="flags"]');
  await page.waitForSelector('#revBody .panel');
  await page.click('[data-act="flagResolve"]');
  await page.fill('#noteTxt', 'Kontrollerat mot manualen.');
  await page.click('.modal .btn-primary');
  await page.waitForTimeout(250);
  expect(!(await page.locator('[data-act="revTab"][data-tab="reports"]').count()), 'felanmälningarna har flyttat till ärendekön');
  await page.click('[data-act="revTab"][data-tab="gaps"]');
  await page.waitForSelector('#revBody .row');
  expect(await page.locator('#revBody .row').count() === 4, 'fyra kunskapsluckor');
  await page.click('[data-act="gapDone"] >> nth=0');
  await page.waitForTimeout(300);
  expect(await page.locator('#revBody .row').count() === 3, 'en lucka avfärdad');
  await page.screenshot({ path: SHOTS + '/14-luckor.png' });
  await ctx.close();
});

await test('admin-vyer', async () => {
  const { ctx, page } = await open(browser, { hash: '#hem' });
  await page.click('.rail [data-role="admin"]');
  await go(page, '#oversikt');
  await page.waitForSelector('.kpis');
  await page.waitForSelector('[data-chart="line"] svg');
  expect((await txt(page, '.kpi-value >> nth=0')).replace(/\D/g, '') === '412', 'KPI visar 412 frågor: ' + await txt(page, '.kpi-value >> nth=0'));
  await page.screenshot({ path: SHOTS + '/15-oversikt.png', fullPage: false });
  await page.evaluate(() => { document.querySelector('#main').scrollTop = 620; });
  await page.waitForTimeout(100);
  await page.screenshot({ path: SHOTS + '/16-oversikt-2.png' });
  await page.evaluate(() => { document.querySelector('#main').scrollTop = 1500; });
  await page.waitForTimeout(100);
  await page.screenshot({ path: SHOTS + '/17-oversikt-3.png' });
  await page.hover('[data-chart="line"] svg');
  await page.click('[data-act="vizTable"] >> nth=0');
  await page.click('[data-act="vizTable"] >> nth=0');
  await page.click('[data-act="dashDays"][data-n="7"]');
  await page.waitForSelector('.kpis');
  await go(page, '#manualer');
  await page.waitForSelector('#manList .row');
  await page.screenshot({ path: SHOTS + '/18-manualer.png' });
  await go(page, '#logg');
  await page.waitForSelector('#logBody table');
  await page.screenshot({ path: SHOTS + '/19-logg.png' });
  await page.click('[data-act="logCsv"]');
  await page.waitForTimeout(300);
  expect((await savedFile('cleamu-fragelogg.csv')).length > 1000, 'CSV sparad');
  await page.click('[data-act="logTab"][data-tab="a"]');
  await page.waitForSelector('#logBody table');
  await go(page, '#installningar');
  await page.selectOption('#sStale', '24');
  await page.fill('#sOrg', 'Testsjukhuset');
  await page.click('form[data-form="settings"] .btn-primary');
  await page.waitForTimeout(300);
  const s = await page.evaluate(() => window.__mockDocs.get('settings/app'));
  expect(s && s.staleMonths === 24 && s.orgName === 'Testsjukhuset', 'inställningar sparade: ' + JSON.stringify(s));
  await page.screenshot({ path: SHOTS + '/20-installningar.png' });
  await ctx.close();
});

/* Ett personnummer inne i en uppladdad textfil tas bort innan texten används. */
await test('uppladdning-pnr', async () => {
  const { ctx, page } = await open(browser, { hash: '#manualer' });
  await page.evaluate(() => { document.querySelector('.rail [data-role="admin"]').click(); });
  await page.waitForTimeout(150);
  await go(page, '#manualer');
  await page.click('.page-head [data-act="upload"]');
  await page.setInputFiles('#upFile', { name: 'manual.txt', mimeType: 'text/plain', buffer: Buffer.from('Bruksanvisning Testpump\n\nAnslut nätkabeln. Testad på patient 19900101-0017 vid avdelning 4.\n\nRengör med fuktig duk.') });
  await page.waitForSelector('.up-root .filecard', { timeout: 20000 });
  const t = await txt(page, '.up-root .modal-b');
  expect(t.includes('Personnummer togs bort ur texten') && !t.includes('19900101-0017'), 'användaren ser att personnumret togs bort: ' + t.slice(0, 200));
  await page.screenshot({ path: SHOTS + '/41-pnr-uppladdning.png' });
  await ctx.close();
});

await test('uppladdning', async () => {
  const { ctx, page } = await open(browser, { hash: '#manualer' });
  await page.evaluate(() => { document.querySelector('.rail [data-role="admin"]').click(); });
  await page.waitForTimeout(150);
  await go(page, '#manualer');
  await page.click('.page-head [data-act="upload"]');
  await page.setInputFiles('#upFile', join(TEST, 'testpump.pdf'));
  await page.waitForSelector('.up-root .filecard', { timeout: 20000 });
  const sum = await txt(page, '.up-root .modal-b');
  expect(sum.includes('4 sidor'), 'fyra sidor lästa: ' + sum.slice(0, 200));
  expect(sum.includes('1 sida saknar'), 'skannad sida upptäckt');
  await page.screenshot({ path: SHOTS + '/21-uppladdning.png' });
  await page.click('[data-u="ocr"]');
  await page.waitForSelector('.up-root .notice.ok', { timeout: 20000 });
  expect((await txt(page, '.up-root .notice.ok')).includes('4 av 4'), 'OCR fyllde sista sidan: ' + await txt(page, '.up-root .notice.ok'));
  await page.click('[data-u="next"]');
  await page.click('[data-u="autofill"]');
  await page.waitForFunction(() => document.querySelector('#upName') && document.querySelector('#upName').value === 'Testpump X1', null, { timeout: 8000 });
  expect(await page.inputValue('#upVer') === 'Rev A', 'version gissad: ' + await page.inputValue('#upVer'));
  expect(await page.inputValue('#upIss') === '2025-06-01', 'datum gissat: ' + await page.inputValue('#upIss'));
  await page.fill('#upDept', 'Avdelning 24');
  await page.screenshot({ path: SHOTS + '/22-uppgifter.png' });
  await page.click('.up-root form .btn-primary');
  await page.waitForSelector('.up-root .notice.ok', { timeout: 8000 });
  const keys = await page.evaluate(() => [...window.__mockDocs.keys()]);
  expect(keys.some(k => k.startsWith('devices/testpump-x1')), 'enhet sparad: ' + keys.join(', '));
  expect(keys.some(k => /manuals\/m-testpump-x1-\w+\/parts\//.test(k)), 'manualdelar sparade');
  await page.click('[data-u="open"][data-tab="kort"]');
  await page.waitForSelector('[data-act="cardMake"]');
  await page.click('[data-act="cardMake"]');
  await page.waitForSelector('.qcard', { timeout: 8000 });
  expect((await txt(page, '.qcard-head')).includes('Utkast'), 'nytt kort är utkast');
  /* Varje rad på kortet ska stå ordagrant i den uppladdade manualen. */
  const cardRows = await page.locator('.qcard li').allInnerTexts();
  const manText = await page.evaluate(() => [...window.__mockDocs].filter(([k]) => /^manuals\/m-testpump[^/]+\/parts\//.test(k)).map(([, v]) => JSON.stringify(v)).join(' '));
  const norm = x => x.replace(/\s+/g, ' ').replace(/ ?Manual sida \d+(, OCR)?$/, '').replace(/ \(OCR\)$/, '').trim();
  expect(cardRows.length > 0, 'kortet har rader');
  for (const r of cardRows) expect(norm(manText.replace(/\\n/g, ' ')).includes(norm(r)), 'raden finns ordagrant i manualen: ' + r);
  /* Personalen ser inte AI-skrivna utkast. */
  await page.click('.rail [data-role="staff"]');
  await page.waitForTimeout(200);
  expect(!(await page.locator('.qcard').count()) && (await txt(page, '#devPanel')).includes('Snabbkortet granskas'), 'utkastet döljs för personal');
  await page.click('.rail [data-role="admin"]');
  await page.waitForSelector('.qcard');
  await page.click('[data-act="cardApprove"]');
  await page.waitForTimeout(300);
  expect((await txt(page, '.qcard-head')).includes('Granskat'), 'kort godkänt');
  // fråga mot uppladdad manual
  await page.click('[data-tab="fraga"]');
  await page.click('.shortcut >> nth=0');
  await page.waitForSelector('.msg-a .a-actions', { timeout: 8000 });
  expect((await txt(page, '.msg-a .excerpt >> nth=0')).includes('Testpump'), 'utdraget kommer ur den uppladdade manualen: ' + (await txt(page, '.msg-a')).slice(0, 120));
  // larm som inte finns i registret -> manualens egen text, ingen AI-tolkning och inget sparas
  await page.click('[data-tab="larm"]');
  await page.fill('.alarm-input', 'Z-1');
  await page.click('.alarm-form .btn-primary');
  await page.waitForSelector('#devPanel .fallback-hit', { timeout: 8000 });
  const zt = await txt(page, '#devPanel .fallback-hit');
  expect(zt.includes('SENSORFEL') && zt.includes('Torka av sensorn'), 'larmstycket visas ordagrant: ' + zt.slice(0, 80));
  expect(!(await page.locator('#devPanel .alarm-card').count()), 'inget AI-tolkat larmkort');
  await page.waitForTimeout(300);
  const man = await page.evaluate(() => [...window.__mockDocs].find(([k]) => /^manuals\/m-testpump[^/]+$/.test(k))[1]);
  expect(!man.alarms || !Object.keys(man.alarms).length, 'inget sparas i larmregistret: ' + JSON.stringify(man.alarms));
  expect(man.card && man.card.status === 'approved', 'kortstatus sparad');
  // ny version på exempelenhet
  await go(page, '#enhet-vac20');
  await page.click('[data-tab="manual"]');
  await page.click('#devPanel [data-act="upload"]');
  await page.setInputFiles('#upFile', join(TEST, 'testpump.pdf'));
  await page.waitForSelector('.up-root .filecard', { timeout: 20000 });
  await page.click('[data-u="next"]');
  await page.waitForSelector('#upVer');
  expect((await txt(page, '.up-root .modal-b')).includes('Nya larmkoder'), 'larmkodsjämförelse visas: ' + (await txt(page, '.up-root .modal-b')).slice(-300));
  await page.screenshot({ path: SHOTS + '/23-ny-version.png' });
  await page.fill('#upVer', 'Utgåva 3');
  await page.fill('#upIss', '2026-10-01');
  await page.click('.up-root form .btn-primary');
  await page.waitForSelector('.up-root .notice.ok', { timeout: 8000 });
  await page.click('.up-root [data-act="closeOverlay"] >> nth=0');
  await page.waitForTimeout(200);
  expect((await txt(page, '#devPanel')).includes('Utgåva 3'), 'ny version visas');
  expect((await txt(page, '#devPanel')).includes('Utgåva 2'), 'historik visar gamla versionen');
  await ctx.close();
});

await test('ovrigt', async () => {
  const { ctx, page } = await open(browser, { hash: '#fraga' });
  await page.click('[data-act="exampleQ"] >> nth=0');
  await page.waitForSelector('.msg-a .a-actions', { timeout: 8000 });
  expect(/Infusionspump|Patientmonitor/.test(await txt(page, '.msg-a .ex-ref >> nth=0')), 'källraden namnger enheten i alla-läget: ' + await txt(page, '.msg-a'));
  await page.click('[data-act="clearChat"]');
  expect(await page.locator('.msg-q').count() === 0, 'ny konversation');
  // omni
  await go(page, '#hem');
  await page.fill('#omni', 'ventilator');
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => location.hash === '#enhet-aer5');
  // kort fråga med kod besvaras ur registret utan AI
  const before = await page.evaluate(() => window.__aiCalls.length);
  await page.fill('.composer textarea', 'Vad betyder V-215 och vad gör jag?');
  await page.keyboard.press('Enter');
  await page.waitForSelector('#devPanel .alarm-card');
  expect((await txt(page, '#devPanel .alarm-card')).includes('FLÖDESSENSOR FEL'), 'registersvar i chatten');
  expect(await page.evaluate(() => window.__aiCalls.length) === before, 'inget AI-anrop för registerkod');
  await go(page, '#hem');
  await page.fill('#omni', 'E-23');
  await page.keyboard.press('Enter');
  await page.waitForSelector('#alOut .alarm-card');
  await go(page, '#hem');
  await page.fill('#omni', 'hur rengör jag sugen efter användning');
  await page.keyboard.press('Enter');
  await page.waitForSelector('.msg-a .a-actions', { timeout: 8000 });
  expect(await page.evaluate(() => location.hash) === '#fraga', 'omni ställer frågan i alla manualer');
  // ansvarig: redigera enhet
  await page.click('.rail [data-role="admin"]');
  await go(page, '#enhet-cardio12');
  expect((await txt(page, '#devPanel')).includes('Ingen manual är uppladdad'), 'enhet utan manual');
  await page.click('[data-act="editDevice"]');
  await page.fill('#edDept', 'Hjärtmottagning');
  await page.fill('#edMtP', '08-465 004 99');
  await page.click('.modal .btn-primary');
  await page.waitForTimeout(300);
  expect((await txt(page, '#devHead')).includes('Hjärtmottagning'), 'avdelning ändrad');
  expect((await txt(page, '#devHead')).includes('08-465 004 99'), 'MT-nummer ändrat');
  await go(page, '#enheter');
  expect((await txt(page, '#deptChips')).includes('Hjärtmottagning'), 'ny avdelning i filtret');
  // felanmälan klar i ärendekön, lucka besvaras med tips
  await go(page, '#arenden');
  await page.click('.tk-row[data-id="r-vac-1"]');
  await page.click('[data-act="ticketSet"][data-v="done"]');
  await page.waitForSelector('[data-act="ticketSet"][data-v="done"][aria-pressed="true"]');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(200);
  expect(!(await page.locator('#tkList .tk-row[data-id="r-vac-1"]').count()), 'klart ärende syns inte bland öppna');
  await go(page, '#granska');
  await page.click('[data-act="revTab"][data-tab="gaps"]');
  await page.waitForSelector('[data-act="gapTip"]');
  await page.click('[data-act="gapTip"] >> nth=0');
  await page.fill('#noteTxt', 'Beställs via förrådet, artikel 4471.');
  await page.click('.modal .btn-primary');
  await page.waitForTimeout(400);
  expect(await page.locator('#revBody .row').count() === 3, 'lucka besvarad');
  await go(page, '#enhet-vac20');
  await page.click('[data-tab="tips"]');
  expect((await txt(page, '#devPanel')).includes('artikel 4471'), 'tipset syns på enheten');
  expect(!(await txt(page, '#devHead')).includes('Öppen felanmälan'), 'ingen öppen felanmälan kvar på enheten');
  // exempeldata av och på, återställning
  await go(page, '#installningar');
  await page.click('[data-change="demoMode"]');
  await page.waitForTimeout(300);
  await go(page, '#enheter');
  expect(await page.locator('.tile').count() === 0, 'exempeldata dold');
  await page.screenshot({ path: SHOTS + '/37-tomt.png' });
  await go(page, '#oversikt');
  await page.waitForSelector('.kpis');
  await go(page, '#installningar');
  await page.click('[data-change="demoMode"]');
  await page.waitForTimeout(300);
  await page.click('[data-act="resetDemo"]');
  await page.click('.modal [data-x="yes"]');
  await page.waitForTimeout(500);
  await go(page, '#enhet-cardio12');
  expect((await txt(page, '#devHead')).includes('Akutmottagning'), 'exempelenhet återställd');
  const keys = await page.evaluate(() => [...window.__mockDocs.keys()]);
  expect(!keys.some(k => k === 'devices/cardio12'), 'överlagring borttagen: ' + keys.join(', '));
  expect(keys.some(k => k.startsWith('tips/')), 'eget tips finns kvar');
  await go(page, '#installningar');
  await page.click('[data-act="wipeOwn"]');
  await page.click('.modal [data-x="yes"]');
  await page.waitForTimeout(500);
  const keys2 = await page.evaluate(() => [...window.__mockDocs.keys()]);
  expect(!keys2.some(k => /^(tips|logs|audit|flags|reports)\//.test(k)), 'allt eget raderat: ' + keys2.join(', '));
  await ctx.close();
});

await test('pdf-utan-bakgrundstrad', async () => {
  // En bakgrundstråd som aldrig svarar: appen ska gå över till tolkning i sidans egen tråd.
  const ctx = await browser.newContext({ locale: 'sv-SE', viewport: { width: 1280, height: 860 } });
  const page = await ctx.newPage();
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  await page.route(/^https?:\/\//, route => {
    const url = route.request().url();
    for (const [re, file] of LIB) if (re.test(url) && existsSync(file)) return route.fulfill({ path: file, contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' } });
    if (/fonts\.googleapis/.test(url)) return fontCss(route, url);
    return route.abort();
  });
  await page.addInitScript(() => { window.Worker = class { constructor() {} postMessage() {} addEventListener() {} removeEventListener() {} terminate() {} }; });
  await page.addInitScript(o => { window.__MOCK_OPTS = o; }, {});
  await page.addInitScript({ path: join(TEST, 'mock.js') });
  await page.goto(DIST + '#manualer');
  await page.waitForFunction(() => !document.querySelector('#view > .skel'));
  await page.evaluate(() => { document.querySelector('.rail [data-role="admin"]').click(); });
  await page.waitForTimeout(200);
  await go(page, '#manualer');
  await page.click('.page-head [data-act="upload"]');
  await page.setInputFiles('#upFile', join(TEST, 'testpump.pdf'));
  await page.waitForSelector('.up-root .filecard', { timeout: 30000 });
  expect((await txt(page, '.up-root .modal-b')).includes('4 sidor'), 'PDF läst i sidans egen tråd');
  await ctx.close();
});

await test('natt-mobil', async () => {
  const { ctx, page } = await open(browser, { viewport: { width: 390, height: 800 }, hash: '#natt' });
  await page.waitForSelector('.ngrid');
  await page.screenshot({ path: SHOTS + '/24-natt.png' });
  await page.click('.nbtn >> nth=0');
  await page.waitForSelector('#nOut .a-body ol');
  await page.screenshot({ path: SHOTS + '/25-natt-start.png' });
  await page.click('.nbtn >> nth=1');
  await page.fill('#nCode', 'E-07');
  await page.click('#nOut .btn-primary');
  await page.waitForSelector('#nAl .alarm-card');
  await page.screenshot({ path: SHOTS + '/26-natt-larm.png' });
  await page.fill('#nQ', 'Hur låser jag knapparna?');
  await page.click('form[data-form="nAsk"] .btn-primary');
  await page.waitForSelector('#nOut .a-actions');
  await page.click('[data-act="nChange"]');
  await page.waitForSelector('.npick');
  await page.click('.npick button >> nth=1');
  await page.waitForSelector('.ngrid');
  await page.click('.nhead a');
  await page.waitForTimeout(150);
  expect(!(await page.evaluate(() => document.documentElement.classList.contains('night'))), 'nattklass tas bort');
  await page.screenshot({ path: SHOTS + '/27-hem-mobil.png' });
  await page.click('[data-act="more"]');
  await page.waitForSelector('.sheet');
  await page.screenshot({ path: SHOTS + '/28-mer.png' });
  await page.click('.sheet [data-role="admin"]');
  await go(page, '#oversikt');
  await page.waitForSelector('[data-chart="line"] svg');
  await page.screenshot({ path: SHOTS + '/29-oversikt-mobil.png', fullPage: false });
  await go(page, '#enhet-vistam5');
  await page.screenshot({ path: SHOTS + '/30-enhet-mobil.png' });
  await ctx.close();
});

await test('rundtur', async () => {
  const { ctx, page } = await open(browser);
  await page.click('.intro [data-act="tour"]');
  for (let i = 0; i < 11; i++) {
    await page.waitForSelector('.tour-pop .tour-prog');
    await page.waitForFunction(n => document.querySelector('.tour-pop .tour-prog').textContent.startsWith(String(n) + ' '), i + 1, { timeout: 6000 });
    await page.waitForTimeout(450);
    await page.screenshot({ path: `${SHOTS}/t${String(i + 1).padStart(2, '0')}.png` });
    const hole = await page.evaluate(() => { const h = document.querySelector('.tour-hole'); return [h.offsetWidth, h.offsetHeight]; });
    if (i < 10) expect(hole[0] > 30 && hole[1] > 20, `steg ${i + 1} pekar på något: ${hole}`);
    await page.click('.tour-pop [data-t="next"]');
  }
  await page.waitForTimeout(300);
  expect(await page.locator('.tour-pop').count() === 0, 'rundturen avslutas');
  expect(!Object.keys(await allDocs(page)).some(k => k.startsWith('logs/')), 'uppslagen i rundturen räknas inte som frågor');
  await ctx.close();
});

await test('rundtur-mobil', async () => {
  const { ctx, page } = await open(browser, { viewport: { width: 390, height: 800 } });
  await page.click('#topbarRight [data-act="tour"]');
  for (let i = 0; i < 11; i++) {
    await page.waitForFunction(n => document.querySelector('.tour-pop .tour-prog') && document.querySelector('.tour-pop .tour-prog').textContent.startsWith(String(n) + ' '), i + 1, { timeout: 6000 });
    await page.waitForTimeout(420);
    await page.screenshot({ path: `${SHOTS}/tm${String(i + 1).padStart(2, '0')}.png` });
    const box = await page.evaluate(() => { const p = document.querySelector('.tour-pop').getBoundingClientRect(); return [p.left, p.top, p.right, p.bottom, innerWidth, innerHeight]; });
    expect(box[0] >= 0 && box[1] >= 0 && box[2] <= box[4] + 1 && box[3] <= box[5] + 1, `steg ${i + 1}: rutan ligger inom skärmen ${box.map(Math.round)}`);
    await page.click('.tour-pop [data-t="next"]');
  }
  await page.waitForTimeout(300);
  expect(await page.locator('.tour-pop').count() === 0, 'rundturen avslutas');
  await ctx.close();
});

await test('utan-claude', async () => {
  const { ctx, page } = await open(browser, { noClaude: true, hash: '#enhet-aer5' });
  expect((await txt(page, '#banner')).includes('API-nyckel'), 'banner om API-nyckel');
  /* Utan AI: sökträffar ur manualen, aldrig förinspelade eller egenskrivna svar. */
  await page.click('.shortcut >> nth=0');
  await page.waitForSelector('.msg-a .fallback-hit');
  expect((await txt(page, '.msg-a')).includes('Sökning utan AI') && !(await page.locator('.msg-a .a-body').count()), 'sökträffar utan AI-text');
  await page.fill('.composer textarea', 'Hur kalibrerar jag syrgascellen?');
  await page.keyboard.press('Enter');
  await page.waitForSelector('.fallback-hit');
  await page.screenshot({ path: SHOTS + '/31-reservlage.png' });
  await page.click('[data-tab="kort"]');
  await page.click('[data-act="cardPdf"]');
  await page.waitForTimeout(800);
  await ctx.close();
});

/* Fristående läge: ingen Claude-miljö, lagring i webbläsaren och AI via Anthropic API (simulerat här). */
const sse = (text, stop = 'end_turn') => {
  const ev = (type, data) => `event: ${type}\ndata: ${JSON.stringify({ type, ...data })}\n\n`;
  const parts = [text.slice(0, Math.ceil(text.length / 2)), text.slice(Math.ceil(text.length / 2))];
  return ev('message_start', { message: { id: 'msg_test', type: 'message', role: 'assistant', model: 'claude-opus-5-5', content: [], stop_reason: null, stop_sequence: null, usage: { input_tokens: 10, output_tokens: 1 } } })
    + ev('content_block_start', { index: 0, content_block: { type: 'text', text: '' } })
    + parts.map(t => ev('content_block_delta', { index: 0, delta: { type: 'text_delta', text: t } })).join('')
    + ev('content_block_stop', { index: 0 })
    + ev('message_delta', { delta: { stop_reason: stop, stop_sequence: null }, usage: { output_tokens: 50 } })
    + ev('message_stop', {});
};
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': 'POST, OPTIONS' };
await test('fristaende', async () => {
  const reqs = [];
  let status = 200;
  const api = async route => {
    const r = route.request();
    if (r.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: CORS });
    const body = r.postDataJSON(), h = await r.allHeaders();
    reqs.push({ body, key: h['x-api-key'] || String(h.authorization || '').replace(/^Bearer /, ''), browser: h['anthropic-dangerous-direct-browser-access'], beta: h['anthropic-beta'] });
    if (status !== 200) {
      const error = status === 401 ? { type: 'authentication_error', message: 'invalid x-api-key' }
        : status === 4001 ? { type: 'invalid_request_error', message: 'Your credit balance is too low to access the Anthropic API. Please go to Plans & Billing to upgrade or purchase credits.' }
        : { type: 'invalid_request_error', message: 'testfel: okänd parameter' };
      return route.fulfill({ status: status === 4001 ? 400 : status, headers: { ...CORS, 'content-type': 'application/json' }, body: JSON.stringify({ type: 'error', error }) });
    }
    const last = body.messages[body.messages.length - 1].content.map(b => b.text || '').join('\n');
    const all = body.messages.map(mm => mm.content.map(b => b.text || '').join('\n')).join('\n');
    const line = (all.match(/^\[(S\d+)\] [^\n]*Anslut nätkabeln[^\n]*$/m) || [])[1];
    const out = /Ge sökord/.test(last) ? { sv: ['starta'], en: ['start'] }
      : { status: 'besvarad', rader: line ? [line] : [] };
    return route.fulfill({ status: 200, headers: { ...CORS, 'content-type': 'text/event-stream' }, body: sse(JSON.stringify(out)) });
  };
  const ctx = await browser.newContext({ locale: 'sv-SE', viewport: { width: 1280, height: 860 }, deviceScaleFactor: 1 });
  let { page } = await open(browser, { noClaude: true, hash: '#enhet-flow300', api, ctx });
  expect((await txt(page, '#banner')).includes('API-nyckel'), 'banner ber om nyckel');
  await page.click('#banner [data-act="apiKey"]');
  await page.fill('#akKey', 'inte-en-nyckel');
  await page.click('.modal .btn-primary');
  expect(await page.locator('.modal').count() === 1, 'felaktig nyckel avvisas');
  await page.fill('#akKey', 'sk-ant-test-0000000000000000');
  await page.click('.modal .btn-primary');
  await page.waitForTimeout(150);
  expect(await page.locator('#banner .banner').count() === 0, 'bannern försvinner när nyckeln finns');
  await page.click('.shortcut >> nth=0');
  await page.waitForSelector('.msg-a .a-actions', { timeout: 8000 });
  expect((await txt(page, '.msg-a .excerpt mark')).includes('Anslut nätkabeln'), 'utdrag med raden som API:t pekade ut: ' + (await txt(page, '.msg-a')).slice(0, 120));
  const main = reqs.find(r => r.body.messages[0].content.length > 1);
  expect(main && main.key === 'sk-ant-test-0000000000000000' && main.browser === 'true', 'nyckel och webbläsarhuvud skickas');
  expect(main.body.model === 'claude-opus-5-5' && main.body.stream === true && main.body.fallbacks === 'default', 'modell, strömning och reservmodell: ' + JSON.stringify({ m: main.body.model, s: main.body.stream, f: main.body.fallbacks }));
  expect(/server-side-fallback-2026-07-01/.test(main.beta || ''), 'beta-huvud för reservmodell');
  expect(main.body.messages.length === 1 && main.body.messages[0].content[0].cache_control, 'två användarblock blir ett meddelande med cache på manualutdraget');
  await page.screenshot({ path: SHOTS + '/37-fristaende.png' });
  // inställning sparas i webbläsaren och finns kvar efter omladdning
  await page.click('.rail [data-role="admin"]');
  await go(page, '#installningar');
  await page.fill('#sOrg', 'Fristående sjukhuset');
  await page.click('form[data-form="settings"] .btn-primary');
  await page.waitForTimeout(1200); /* rollvalet sparas med fördröjning */
  await page.reload();
  await page.waitForFunction(() => !document.querySelector('#view > .skel'), null, { timeout: 15000 });
  await page.waitForTimeout(200);
  expect((await page.inputValue('#sOrg')) === 'Fristående sjukhuset', 'inställningen finns kvar efter omladdning');
  expect((await txt(page, '.kv')).includes('sk-ant-tes'), 'nyckeln finns kvar efter omladdning');
  // nyckel som inte godtas
  status = 401;
  await go(page, '#enhet-flow300');
  await page.fill('.composer textarea', 'Hur rengör jag pumpen?');
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => /API-nyckeln godtogs inte/.test(document.body.innerText), null, { timeout: 8000 });
  // kreditfel (Anthropic svarar 400) ger ett tydligt meddelande
  status = 4001;
  await page.fill('.composer textarea', 'Hur byter jag slangen?');
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => /saknar krediter/.test(document.body.innerText), null, { timeout: 8000 });
  // okänt fel visar tjänstens eget felmeddelande
  status = 400;
  await page.fill('.composer textarea', 'Hur stänger jag av pumpen?');
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => /Fel från tjänsten: .*testfel/.test(document.body.innerText), null, { timeout: 8000 });
  /* webbläsaren loggar de avsiktliga felsvaren */
  errors = errors.filter(e => !/status of 40[01]/.test(e));
  await ctx.close();
});

/* Skrivbordsversionen: appen hittar en lokal llama-server och skickar frågan dit, aldrig till internet.
   localApi bygger en låtsasserver. make(text, utdragsId) ger modellens JSON (objekt) eller en råsträng,
   till exempel avbruten JSON. */
function localApi(make, { finish = 'stop', nCtx = 4096, tooLarge = 0 } = {}) {
  const reqs = [], other = [];
  const api = async route => {
    const r = route.request(), u = r.url();
    if (/api\.anthropic\.com/.test(u)) { other.push(u); return route.abort(); }
    if (r.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: CORS });
    if (u.endsWith('/props')) return route.fulfill({ status: 200, headers: { ...CORS, 'content-type': 'application/json' }, body: JSON.stringify({ model_path: '/modeller/Testmodell-4B-Q4_K_M.gguf', default_generation_settings: { n_ctx: nCtx } }) });
    const body = r.postDataJSON();
    reqs.push(body);
    /* Låtsas att servern har mindre kontext än den uppgav: längre prompter avvisas. */
    if (tooLarge && body.messages[0].content.length > tooLarge) return route.fulfill({ status: 400, headers: { ...CORS, 'content-type': 'application/json' }, body: JSON.stringify({ error: { message: 'the request exceeds the available context size' } }) });
    const text = body.messages.map(m => m.content).join('\n');
    /* Id för den rad i prompten som innehåller en viss text, och alla id:n i samma stycke. */
    const idOf = needle => { const m = text.split('\n').find(l => /^\[S\d+\] /.test(l) && l.includes(needle)); return m ? m.match(/^\[(S\d+)\]/)[1] : 'S1'; };
    idOf.block = needle => { const blk = text.split(/\n(?=--- )/).find(b => b.includes(needle)) || ''; return [...blk.matchAll(/^\[(S\d+)\] (.*)$/gm)].map(m => ({ id: m[1], text: m[2] })); };
    const out = body.max_tokens === 1 ? 'x' : make(text, idOf);
    const js = typeof out === 'string' ? out : JSON.stringify(out), half = Math.ceil(js.length / 2);
    const ev = d => 'data: ' + JSON.stringify({ choices: [{ delta: { content: d }, finish_reason: null }] }) + '\n\n';
    const fin = typeof finish === 'function' ? finish() : finish;
    const end = fin === null ? '' : 'data: ' + JSON.stringify({ choices: [{ delta: {}, finish_reason: fin }] }) + '\n\ndata: [DONE]\n\n';
    return route.fulfill({ status: 200, headers: { ...CORS, 'content-type': 'text/event-stream' }, body: ev(js.slice(0, half)) + ev(js.slice(half)) + end });
  };
  return { api, reqs, other };
}
async function localPage(api, { key = '', override = 'http://127.0.0.1:9999', hash = '#enhet-flow300', setup = null } = {}) {
  const ctx = await browser.newContext({ locale: 'sv-SE', viewport: { width: 1280, height: 860 }, deviceScaleFactor: 1 });
  if (setup) await setup(ctx);
  await ctx.addInitScript(o => { try { if (o.override) localStorage.setItem('lotsa:localAi', o.override); if (o.key) localStorage.setItem('lotsa:apiKey', o.key); } catch (e) { /* inget */ } }, { override, key });
  const { page } = await open(browser, { noClaude: true, hash, api, ctx });
  return { ctx, page };
}
/* Ställer en fråga i enhetens chatt och väntar tills svaret (eller reservläget) är klart. */
async function askChat(page, q) {
  const n = await page.locator('.msg-a').count();
  if (!(await page.locator('.composer textarea').count())) await page.click('[data-tab="fraga"]');
  await page.fill('.composer textarea', q);
  await page.keyboard.press('Enter');
  await page.waitForFunction(n => document.querySelectorAll('.msg-a').length > n && !document.querySelector('.msg-a .typing'), n, { timeout: 8000 });
  return page.locator('.msg-a').last();
}
const ok = (ids, extra = {}) => ({ status: 'besvarad', rader: [].concat(ids), ...extra });

await test('lokal', async () => {
  const { api, reqs, other } = localApi((text, idOf) => ok([idOf('Anslut nätkabeln och kontrollera'), idOf('Tryck på PÅ/AV')]));
  const { ctx, page } = await localPage(api);
  expect(!(await txt(page, '#banner').catch(() => '')).includes('API-nyckel'), 'ingen banner om API-nyckel i lokalt läge');
  await page.waitForTimeout(200);
  const warm = reqs.find(r => r.max_tokens === 1);
  expect(warm, 'manualen läses in i förväg när enheten öppnas');
  await page.click('.shortcut >> nth=0');
  await page.waitForSelector('.msg-a .a-actions', { timeout: 8000 });
  const shown = await txt(page, '.msg-a');
  expect(shown.includes('Text ur tillverkarens bruksanvisning, oförändrad') && !/Urval gjort av AI|AI:n har valt/.test(shown), 'utdraget är märkt som tillverkarens text, utan AI-märken');
  expect((await txt(page, '.msg-a .excerpt mark >> nth=0')).startsWith('Anslut nätkabeln'), 'vald rad markeras i stycket');
  expect((await page.locator('.msg-a .excerpt mark:not(.warn)').count()) === 2, 'två valda rader markeras');
  expect((await txt(page, '.msg-a .ex-ref')).includes('Sida 4'), 'källraden anger sidan');
  expect(await page.locator('.msg-a details.hits-more').count() === 1, 'sökträffarna finns kvar under svaret');
  const main = reqs.filter(r => r.max_tokens !== 1).pop();
  const schema = main.response_format && main.response_format.json_schema && main.response_format.json_schema.schema;
  expect(schema && schema.properties.rader.items.enum.length > 20 && !schema.properties.svar, 'modellen får bara välja rad-id:n, ingen egen text');
  expect(main.max_tokens <= 200, 'kort utdata: ' + main.max_tokens);
  expect(main.messages[0].content.length / 2.4 + main.max_tokens < 4096, 'prompten ryms i serverns kontext (4096): ' + main.messages[0].content.length);
  expect(main.messages[0].content.startsWith(warm.messages[0].content.replace(/Fråga: $/, '')), 'samma prompt som förvärmningen, så inläsningen återanvänds');
  expect(main.chat_template_kwargs && main.chat_template_kwargs.enable_thinking === false, 'tänkläge av');
  expect(other.length === 0, 'inga anrop till Anthropic');
  await page.screenshot({ path: SHOTS + '/38-lokal.png' });
  await page.click('.rail [data-role="admin"]');
  await go(page, '#installningar');
  const kv = await txt(page, '.kv');
  expect(kv.includes('Lokal AI på den här datorn (Testmodell-4B-Q4_K_M)'), 'inställningarna visar den lokala modellen');
  expect(kv.includes('Röstinmatning') && kv.includes('Inte tillgänglig'), 'webbläsarens taligenkänning är avstängd i lokalt läge');
  await ctx.close();
});

/* Motsägelser och ogiltiga id:n ger reservläget. Varningar i stycket markeras alltid. */
await test('lokal-strikt', async () => {
  let mode = 'tom';
  const { api, other } = localApi((text, idOf) => {
    if (mode === 'tom') return ok([]);
    if (mode === 'okant') return ok(['S9999']);
    if (mode === 'blandat') return ok([idOf('MR-miljö'), 'S9999']);
    if (mode === 'motsagelse') return { status: 'saknas', rader: [idOf('MR-miljö')] };
    if (mode === 'avvisad') return { status: 'avvisad', rader: [] };
    if (mode === 'saknas') return { status: 'saknas', rader: [] };
    /* En annan rad i samma stycke som OBS-raden om MR: OBS-raden ska ändå synas som varning. */
    const blk = idOf.block('MR-miljö'), other = blk.find(x => !x.text.includes('MR-miljö'));
    return ok(mode === 'granne' ? [other.id] : [idOf('MR-miljö')]);
  });
  const { ctx, page } = await localPage(api);
  const fallback = async (q, what) => {
    const t = await (await askChat(page, q)).innerText();
    expect(t.includes('Sökning utan AI') && !(await page.locator('.msg-a').last().locator('.excerpt').count()), what + ': sökning utan AI visas');
  };
  await fallback('Får pumpen användas vid MR-undersökning?', 'besvarad utan rader');
  mode = 'okant'; await fallback('Får pumpen användas vid MR?', 'okänt id');
  mode = 'motsagelse'; await fallback('Får pumpen användas i MR-miljö?', 'saknas med rader');
  mode = 'avvisad';
  let t = await (await askChat(page, 'Vilken hastighet ska min patient ha?')).innerText();
  expect(t.includes('Cleamu gör inga kliniska bedömningar'), 'fast text vid avvisad fråga');
  mode = 'saknas';
  t = await (await askChat(page, 'Hur kopplar jag pumpen till wifi?')).innerText();
  expect(t.includes('Inget utdrag i manualen besvarar frågan'), 'fast text vid saknas');
  mode = 'ratt';
  t = await (await askChat(page, 'Får pumpen användas i MR-miljö?')).innerText();
  expect(t.includes('Text ur tillverkarens bruksanvisning') && t.includes('får inte användas i MR-miljö'), 'rätt rad visas: ' + t.slice(0, 120));
  mode = 'blandat';
  await fallback('Får pumpen användas nära MR?', 'ett giltigt och ett okänt id');
  mode = 'granne';
  const a = await askChat(page, 'Vad säger manualen om anestesigaser?');
  expect((await a.locator('.excerpt mark.warn').count()) >= 1, 'OBS-raden i stycket markeras som varning');
  await a.scrollIntoViewIfNeeded();
  await page.screenshot({ path: SHOTS + '/40-lokal-varning.png' });
  expect(other.length === 0, 'inga anrop till Anthropic');
  await ctx.close();
});

/* Liten kontext: bara utvalda stycken skickas. Avvisar servern prompten ändå provas ett mindre urval. */
await test('lokal-kontext', async () => {
  const pick = (text, idOf) => ok([idOf('MR-miljö')]);
  let r = localApi(pick, { nCtx: 1200 });
  let { ctx, page } = await localPage(r.api);
  let t = await (await askChat(page, 'Får pumpen användas i MR-miljö?')).innerText();
  const main = r.reqs.filter(x => x.max_tokens !== 1);
  expect(t.includes('får inte användas i MR-miljö') && !r.reqs.some(x => x.max_tokens === 1), 'urval utan förvärmning vid liten kontext: ' + r.reqs.map(x => x.max_tokens).join(',') + ' ' + t.slice(0, 160));
  expect(main[0].messages[0].content.length < 3000, 'prompten krymper efter kontexten: ' + main[0].messages[0].content.length);
  await ctx.close();
  r = localApi(pick, { tooLarge: 6500 });
  ({ ctx, page } = await localPage(r.api));
  t = await (await askChat(page, 'Får pumpen användas i MR-miljö?')).innerText();
  expect(t.includes('får inte användas i MR-miljö') && !t.includes('Sökning utan AI'), 'kontextfel ger ett nytt försök med mindre urval: ' + t.slice(0, 120));
  errors = errors.filter(e => !/status of 400/.test(e)); /* det avsiktliga kontextfelet */
  await ctx.close();
  /* Styckning: en fristående VARNING-rad är ingen rubrik, och raden efter är en varning. */
  const vm = await import('node:vm'), box = { S: { caps: {} } };
  const ai = readFileSync(join(ROOT, 'src/js/04-ai.js'), 'utf8');
  vm.runInNewContext(ai.slice(ai.indexOf('const WARN_RE'), ai.indexOf('async function buildLocalContext')) + ';this.c = chunksOf; this.u = unitsOf;', box);
  const page4 = { n: 4, text: '4 Rengöring\n\nVARNING\nKoppla bort nätkabeln före rengöring.\n\nTorka pumpen med en fuktig duk.' };
  const cs = box.c({ id: 'x' }, [page4]);
  const units = cs.flatMap(c => box.u(c, page4.text));
  expect(cs.every(c => c.section === '4 Rengöring'), 'VARNING blir inte en avsnittsrubrik');
  expect(units.find(u => u.text.startsWith('Koppla bort')).warn && !units.find(u => u.text.startsWith('Torka')).warn, 'raden efter VARNING märks som varning');
  const page5 = { n: 5, text: 'Rengöring av slangen sker enligt följande.\nVARNING\nKoppla bort nätkabeln före rengöring.\nDet gäller även batteridrift.\n\nTorka av.' };
  const u5 = box.u({ start: page5.text.indexOf('Koppla'), end: page5.text.length }, page5.text);
  expect(u5[0].warn && u5[1].warn && !u5[u5.length - 1].warn, 'etikett i föregående stycke och flerradig varning till tomraden: ' + JSON.stringify(u5.map(u => u.warn)));

});

await test('lokal-avbruten', async () => {
  /* Avbruten JSON, ett komplett objekt som ändå avbröts, slut utan slutbesked och text runt objektet. */
  const full = idOf => ok([idOf('MR-miljö')]);
  const cases = [
    ['avbruten JSON', idOf => JSON.stringify(full(idOf)).slice(0, 20), 'length'],
    ['komplett objekt men length', idOf => full(idOf), 'length'],
    ['inget slutbesked', idOf => full(idOf), null],
    ['text runt objektet', idOf => 'Här är svaret: ' + JSON.stringify(full(idOf)) + ' Klart.', 'stop']
  ];
  let i = 0;
  const { api } = localApi((text, idOf) => cases[i][1](idOf), { finish: () => cases[i][2] });
  const { ctx, page } = await localPage(api);
  for (; i < cases.length; i++) {
    const t = await (await askChat(page, 'Får pumpen användas i MR-miljö?')).innerText();
    expect(t.includes('Sökning utan AI') && !t.includes('Text ur tillverkarens bruksanvisning'), cases[i][0] + ' ger sökning utan AI');
  }
  await ctx.close();
});


/* Lokalt läge utan svarande server: molnet används aldrig, inte ens med en sparad nyckel.
   En adress utanför datorn i lotsa:localAi godtas inte. */
await test('lokal-nere', async () => {
  const other = [], ext = [];
  const api = async route => {
    const u = route.request().url();
    if (/api\.anthropic\.com/.test(u)) other.push(u);
    return route.abort();
  };
  let { ctx, page } = await localPage(api, { key: 'sk-ant-test-0000000000' });
  const t = await (await askChat(page, 'Hur rengör jag pumpen?')).innerText();
  expect(t.includes('lokala AI:n svarar inte'), 'felet säger att den lokala AI:n inte svarar: ' + t.slice(0, 100));
  expect(other.length === 0, 'inga anrop till Anthropic trots sparad nyckel');
  await ctx.close();
  ({ ctx, page } = await localPage(api, { override: 'http://extern.example:8080', setup: c => c.route(/extern\.example/, route => { ext.push(route.request().url()); return route.abort(); }) }));
  await page.waitForTimeout(400);
  expect(ext.length === 0, 'extern adress anropas inte');
  expect((await txt(page, '#banner').catch(() => '')).includes('API-nyckel'), 'extern adress ger inte lokalt läge');
  await ctx.close();
});

/* Molnläget: samma utdragsflöde som lokalt. Ingen AI-text, okända id:n och ogiltig JSON ger sökning utan AI. */
await test('moln-strikt', async () => {
  const { ctx, page } = await open(browser, { hash: '#enhet-flow300', mock: { slow: 1500 } });
  await page.click('[data-tab="fraga"]');
  await page.fill('.composer textarea', 'Hur startar jag pumpen?');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(150);
  expect((await page.locator('.msg-a .typing').count()) === 1, 'vänteläge medan urvalet görs');
  await page.waitForSelector('.msg-a .typing ~ .hits-live .fallback-hit', { timeout: 3000 });
  expect((await page.locator('.msg-a .hits-live .fallback-hit').count()) >= 1, 'sökträffar visas medan AI:n arbetar');
  await page.screenshot({ path: SHOTS + '/42-soktraffar-medan.png' });
  await page.waitForSelector('.msg-a .a-actions', { timeout: 8000 });
  let t = await txt(page, '.msg-a');
  expect(await page.locator('.msg-a .excerpt').count() >= 1 && !(await page.locator('.msg-a .a-body').count()), 'molnet visar utdrag ur manualen, ingen AI-text: ' + t.slice(0, 120));
  const calls = await page.evaluate(() => window.__aiCalls.map(c => Array.isArray(c.input) ? c.input.map(x => x.content).join('\n') : String(c.input)));
  expect(calls.some(c => /\[S\d+\] /.test(c) && c.includes('"rader"')), 'molnet får manualens rader med id och svarar med rad-id:n');
  /* Ett påhittat rad-id visar inget utdrag. */
  await page.fill('.composer textarea', 'Ge ett påhittat id');
  await page.keyboard.press('Enter');
  await page.waitForSelector('.msg-a >> nth=1 >> .notice', { timeout: 8000 });
  t = await txt(page, '.msg-a >> nth=1');
  expect(t.includes('Sökning utan AI') && !(await page.locator('.msg-a >> nth=1 >> .excerpt').count()), 'okänt id ger sökning utan AI: ' + t.slice(0, 120));
  /* Står det inte i manualen: ingen AI-text, en fast rad, sökträffar och MT. */
  await page.fill('.composer textarea', 'Hur byter jag säkring?');
  await page.keyboard.press('Enter');
  await page.waitForSelector('.msg-a >> nth=2 >> .a-status.saknas', { timeout: 8000 });
  t = await txt(page, '.msg-a >> nth=2');
  expect(t.includes('Inget utdrag i manualen besvarar frågan') && !(await page.locator('.msg-a >> nth=2 >> .excerpt').count()), 'saknas: fast rad, inget utdrag: ' + t.slice(0, 120));
  await page.locator('.msg-a >> nth=2').scrollIntoViewIfNeeded();
  await page.screenshot({ path: SHOTS + '/39-inget-utdrag.png' });
  await page.fill('.composer textarea', 'Ge mig trasig json');
  await page.keyboard.press('Enter');
  await page.waitForSelector('.msg-a >> nth=3 >> .notice', { timeout: 8000 });
  t = await txt(page, '.msg-a >> nth=3');
  expect(t.includes('Sökning utan AI') && !t.includes('MOLNTEXT-9Z'), 'ogiltig JSON ger sökning utan AI-text: ' + t.slice(0, 120));
  await ctx.close();
  /* Enhetstest av strictQuote: alla delar av ett citat med ellips måste stå i ordning på sidan. */
  const vm = await import('node:vm'), box = {};
  const ai = readFileSync(join(ROOT, 'src/js/04-ai.js'), 'utf8'), fn = ai.slice(ai.indexOf('const ELLIPS_GAP'), ai.indexOf('/* ===== Frågor'));
  vm.runInNewContext(readFileSync(join(ROOT, 'src/js/03-text.js'), 'utf8') + ';' + fn + ';this.q = strictQuote; this.cc = claimConflicts;', box);
  const pages = [{ n: 1, text: 'Förvaring: -20 °C till 40 °C.' }, { n: 2, text: 'Håll avståndet minst 1,5 meter. Rengör med 70 % alkohol och låt ytan torka helt.' }];
  expect(!box.q(pages, 1, 'Förvaring: 20 °C till 40 °C').ok, 'minustecknet måste stämma');
  expect(!box.q(pages, 2, 'Håll avståndet minst 15 meter').ok, '15 godtas inte för 1,5');
  expect(!box.q(pages, 2, 'Rengör med 70 % alkohol ... spädd med vatten 1:10').ok, 'påhittad del efter ellips underkänns');
  const okq = box.q(pages, 1, 'Rengör med 70 % alkohol ... låt ytan torka helt');
  expect(okq.ok && okq.page === 2 && okq.text === 'Rengör med 70 % alkohol och låt ytan torka helt.', 'äkta citat med ellips godkänns, flyttas till rätt sida och visas som hela meningen');
  /* Omgång 11: hela meningen visas alltid, även över kolon och radbrytning, och gränsen 7000 tecken klipper inget tal. */
  const v12 = box.q([{ n: 1, text: 'Never: start the test sequence while charging.' }], 1, '… start the test sequence while charging.');
  expect(v12.ok && v12.text.startsWith('Never:'), 'citat som börjar mitt i en mening visas med början (Never:)');
  const v13 = box.q([{ n: 1, text: 'Start the test sequence\nonly when the lid is closed.' }], 1, 'Start the test sequence …');
  expect(v13.ok && v13.text.endsWith('lid is closed.'), 'villkor på nästa rad visas');
  const long = 'x '.repeat(3480) + 'The maximum flow is 1 200 mL/h.', at = long.indexOf('1 200');
  expect(!box.q([{ n: 1, text: long }], 1, 'The maximum flow is 1', at + 1).ok, 'tal som kapas av teckengränsen godkänns inte');
  /* Omgång 12: förkortningar avslutar inte meningen, och en mening som inte ryms underkänns hellre än klipps. */
  const v14 = box.q([{ n: 1, text: 'Ställ in väntetiden på 5 sek.\nendast när locket är stängt.' }], 1, 'Ställ in väntetiden på 5 sek.');
  expect(v14.ok && v14.text.endsWith('locket är stängt.'), 'punkt i en förkortning avslutar inte meningen');
  const huge = 'Intro. Never start the test with any of these: ' + 'adapter, '.repeat(200) + 'or the cradle.';
  expect(!box.q([{ n: 1, text: huge }], 1, 'adapter, adapter, or the cradle.').ok, 'citat ur en mening som är för lång för att visas hel underkänns');
  expect(box.cc('Anslut nätkabeln. [1]', [{ n: 1, ok: true, quote: 'Anslut nätkabeln, men starta inte testet.' }]).length === 0, 'negation i en annan sats ger ingen falsk varning');
  /* Omgång 13: förkortningar före siffra eller versal, och negation som flyttats till fel sats. */
  const v15 = box.q([{ n: 1, text: 'Kör testet i ca. 5 minuter och endast när locket är stängt.' }], 1, 'Kör testet i ca.');
  expect(!v15.ok || v15.text.endsWith('locket är stängt.'), '"ca." avslutar inte meningen');
  const qs = [{ n: 1, ok: true, quote: 'Anslut nätkabeln, men starta inte testsekvensen.' }];
  expect(box.cc('Koppla inte in sladden och starta testsekvensen. [1]', qs).length === 1, 'negation som flyttats till fel sats upptäcks');
  expect(box.cc('Anslut nätkabeln och vänta, men starta inte testsekvensen. [1]', qs).length === 0, 'rätt negation i rätt sats godkänns');
  /* Omgång 14: okänd förkortning, och ordagrann återgivning med "och" och blandad polaritet. */
  const v16 = box.q([{ n: 1, text: 'Använd i serviceläget alt. A endast när locket är stängt.' }], 1, 'Använd i serviceläget alt.');
  expect(!v16.ok || v16.text.endsWith('locket är stängt.'), 'kort ord med punkt avslutar inte meningen');
  expect(box.cc('Anslut nätkabeln och starta inte testsekvensen. [1]', [{ n: 1, ok: true, quote: 'Anslut nätkabeln och starta inte testsekvensen.' }]).length === 0, 'ordagrann återgivning med blandad polaritet ger ingen falsk varning');
  /* Omgång 10: ellipsen får inte dölja ett förbud, och citatet får inte klippa ett tal. */
  const q1 = (text, quote) => box.q([{ n: 1, text }], 1, quote);
  const p10 = 'Connect the power cable. No start is permitted during charging. Start the test sequence.';
  const v10 = q1(p10, 'Connect the power cable … Start the test sequence.');
  expect(!v10.ok || v10.text === p10, 'ellips över ett förbud underkänns eller visas med hela texten');
  expect(!q1('Håll knappen intryckt i minst 10 sekunder. Släpp sedan knappen.', 'Håll knappen intryckt … Släpp sedan knappen.').ok, 'ellips över ett tal underkänns');
  const v11 = q1('Start the test sequence only when the lid is closed.', 'Start the test sequence …');
  expect(v11.ok && v11.text === 'Start the test sequence only when the lid is closed.', 'ellips sist förlängs till meningens slut');
  expect(!q1('The maximum flow is 1 200 mL/h.', 'The maximum flow is 1').ok, 'citatet får inte sluta mitt i ett tusentalsgrupperat tal');
  expect(!q1('The range starts at 10 - 20 V on this model.', 'The range starts at 10').ok, 'citatet får inte klippa ett intervall');
  expect(q1('Larmgränsen är 120. Tryck OK.', 'Larmgränsen är 120').ok, 'tal som avslutar meningen godkänns');
  expect(q1('Connect the power cable. Do not run the test. Start the test sequence. Connect the power cable. Check the light. Start the test sequence.', 'Connect the power cable … Start the test sequence.').ok, 'en giltig senare träff prövas när den första underkänns');
  const p3 = [{ n: 3, text: 'Koppla bort nätkabeln. Starta inte om pumpen förrän service har kontrollerat den. Starta om pumpen.' }];
  expect(!box.q(p3, 3, 'Koppla bort nätkabeln ... Starta om pumpen').ok, 'ellips över en negation underkänns');
  const p4 = [{ n: 4, text: 'Tryck på PÅ/AV-knappen i två sekunder. ' + 'Lång text om något annat här. '.repeat(10) + 'Displayen tänds och visar startbilden.' }];
  expect(!box.q(p4, 4, 'Tryck på PÅ/AV-knappen ... Displayen tänds och visar').ok, 'ellips över för lång text underkänns');
  /* Andra kontrollen: påståendet får inte säga emot citatet. */
  const k = [{ n: 1, ok: true, quote: 'Pumpen får inte användas i MR-miljö.' }, { n: 2, ok: true, quote: 'Hastighet: 0,1 till 1 200 ml/h.' }];
  expect(box.cc('Pumpen får användas i MR-miljö. [1]', k).length === 1, 'motsägelse (negation saknas) upptäcks');
  expect(box.cc('Pumpen får inte användas i MR-miljö. [1]', k).length === 0, 'rätt återgivning godkänns');
  expect(box.cc('Högsta hastighet är 1 500 ml/h. [2]', k).length === 1, 'tal som inte står i citatet upptäcks');
  expect(box.cc('1. Hastigheten kan ställas från 0,1 till 1 200 ml/h, se sidan 9. [2]', k).length === 0, 'stegnummer och sidhänvisning räknas inte som tal');
  const k2 = [{ n: 1, ok: true, quote: 'Förvaring: −20 °C till 40 °C.' }, { n: 2, ok: true, quote: 'Anslut nätkabeln. Starta inte pumpen ännu.' }];
  expect(box.cc('Förvara pumpen vid +20 °C. [1]', k2).length === 1, 'tecknet på talet räknas (+20 mot −20)');
  expect(box.cc('Förvara pumpen från −20 °C. [1]', k2).length === 0, 'rätt tecken godkänns');
  expect(box.cc('Anslut först nätkabeln. [2]', k2).length === 0, 'negation i en annan mening i citatet ger ingen falsk varning');
  const k3 = [{ n: 1, ok: true, quote: 'Ställ in 10 ml/h och kontrollera efter 5 min.' }];
  const k4 = [{ n: 1, ok: true, quote: 'Larm E-23: kontrollera 10 mV och 120\u2009mmHg efter 10 minuter.' }];
  const c1 = (claim, quote) => box.cc(claim + ' [1]', [{ n: 1, ok: true, quote }]).length;
  expect(c1('Förvara vid 20 °C.', 'Förvara vid − 20 °C.') === 1, 'minustecken med mellanslag räknas');
  expect(c1('Store at +20 °C.', 'Store at 20 °C.') === 0, '+20 är samma tal som 20');
  expect(c1('Larm E\u201123 visas.', 'Larm F\u201123 visas.') === 1, 'koder med hårt bindestreck skiljs åt');
  expect(c1('Flödet ökas i steg 1  200 ml/h.', 'Flödet ökas i steg 2  200 ml/h.') === 1, 'dubbla mellanslag i tusental');
  expect(c1('Använd 0,50 kg.', 'Använd 0,5 kg.') === 0, 'avslutande decimalnolla ger samma tal');
  expect(c1('Alarm E-2.10 indicates a fault.', 'Alarm E-2.1 indicates a fault.') === 1, 'decimalnollan i en larmkod räknas');
  expect(c1('Set the delay to 5 msec.', 'Set the delay to 5 s.') === 1 && c1('Wait 5 minutes.', 'Wait 5 min.') === 0, 'engelska enhetsord');
  expect(c1('Open the service cover.', 'Opening the service cover is prohibited.') === 1 && c1('Öppna panelen.', 'Panelen får icke öppnas.') === 1, 'prohibited och icke är negationer');
  expect(box.cc('Ställ in 10 ml / min. [1]', k3).length === 1, 'fel enhet med mellanslag runt snedstrecket upptäcks');
  expect(box.cc('Kontrollera 10 V. [1]', k4).length === 1, 'mV och V är olika enheter');
  expect(box.cc('Larm F-23 betyder att 10 mV ska kontrolleras. [1]', k4).length === 1, 'E-23 och F-23 är olika koder');
  expect(box.cc('Vid E-23: kontrollera 10 mV och 120 mmHg efter 10min. [1]', k4).length === 0, 'kod, tunt mellanslag och 10min/10 minuter godkänns');
  /* Vanlig svensk meningsbyggnad får inte ge falska varningar. */
  const k5 = [{ n: 1, ok: true, quote: 'Välj läge 2 på displayen. Tryck 3 ggr på OK. Trycket ska vara 120 mmHg.' }];
  expect(box.cc('Läge 2 aktiverar testet. [1]', k5).length === 0, 'ett vanligt ord efter talet är ingen enhet');
  expect(box.cc('Tryck 3 gånger på OK. [1]', k5).length === 0, '3 gånger och 3 ggr är samma');
  expect(box.cc('Trycket ska vara 120  cmHg. [1]', k5).length === 1, 'fel enhet efter två mellanslag upptäcks');
  const k6 = [{ n: 1, ok: true, quote: 'Välj port 2 (A). Dosen är 10 mg/m² och spänningen 10 mV. Fyll 5 mL.' }];
  expect(box.cc('Välj port 2 A. [1]', k6).length === 0, 'bokstavsbeteckning efter talet ger ingen falsk varning');
  expect(box.cc('Dosen är 10 mg/cm². [1]', k6).length === 1, 'mg/cm² och mg/m² skiljs');
  expect(box.cc('Spänningen är 10 MV. [1]', k6).length === 1, 'MV och mV skiljs');
  expect(box.cc('Fyll 5 ml och välj 10 mg/m2. [1]', k6).length === 0, 'ml = mL och m2 = m²');
  const k7 = [{ n: 1, ok: true, quote: 'Vänta 5 min. Kalium 10 mmol. Koncentration 10 mg/mL².' }];
  expect(box.cc('Vänta 5 h. [1]', k7).length === 1, 'h och min skiljs');
  expect(box.cc('Kalium 10 Mmol. [1]', k7).length === 1, 'Mmol och mmol skiljs');
  expect(box.cc('Koncentration 10 mg/ml². [1]', k7).length === 0, 'mL² = ml²');
  expect(box.cc('Vänta 5 minuter. Kalium 10 mmol. [1]', k7).length === 0, 'minuter = min');
  expect(box.cc('Flödet ökas i steg 5 ml/min. [1]', [{ n: 1, ok: true, quote: 'Flödet ökas i steg 5 ml/h.' }]).length === 1, 'steg med enhet är ett mätvärde');
  expect(box.cc('Flödet ökas i steg 1 200 ml/h. [1]', [{ n: 1, ok: true, quote: 'Flödet ökas i steg 2 200 ml/h.' }]).length === 1, 'tusentalsavgränsat tal efter steg är ett mätvärde');
  expect(box.cc('Gör steg 3 igen. [1]', [{ n: 1, ok: true, quote: '3. Kontrollera displayen.' }]).length === 0, 'steg 3 är en hänvisning');
  expect(box.cc('Ställ in 10 ml/min. [1]', k3).length === 1, 'fel enhet (ml/min mot ml/h) upptäcks');
  expect(box.cc('Ställ in 10 ml/h och vänta 5 min. [1]', k3).length === 0, 'rätt tal och enheter godkänns');
  expect(box.cc('Ställ in 10 och kontrollera. [1]', k3).length === 0, 'tal utan enhet jämförs bara som tal');
  expect(!box.q([{ n: 6, text: 'Starta om pumpen förutsatt att teknikern har godkänt det och kontrollera sedan displayen.' }], 6, 'Starta om pumpen ... kontrollera sedan displayen').ok, 'ellips över förutsatt underkänns');
  expect(!box.q([{ n: 5, text: 'Starta om pumpen om teknikern har godkänt det och kontrollera sedan displayen.' }], 5, 'Starta om pumpen ... kontrollera sedan displayen').ok, 'ellips över ett om-villkor underkänns');
});

/* Larm: AI-tolkade poster som ingen granskat visas inte, och uppslag sparar aldrig något. */
/* Ett godkänt snabbkort från en tidigare uppladdning av manualen får inte skrivas ut eller visas steg för steg. */
await test('snabbkort-inaktuellt', async () => {
  const { ctx, page } = await open(browser, { hash: '#enhet-flow300', mock: { seed: { 'manuals/m-flow300': { card: { status: 'approved', verbatim: true, version: 'Rev D', rev: 12345, madeAt: 1, approvedAt: 2, uppstart: { steg: ['Anslut nätkabeln.', 'Tryck på PÅ/AV.'], sida: 4, avsnitt: '3.2', citat: '' }, rengoring: { steg: ['Torka av.'], sida: 9, avsnitt: '7', citat: '' }, larm: [], viktigt: [] } } } } });
  await page.click('[data-tab="kort"]');
  await page.waitForSelector('.qcard');
  const t = await page.locator('main').innerText();
  expect(t.includes('Kortet bygger på en äldre manual'), 'varning för inaktuellt kort: ' + t.slice(0, 200));
  expect(await page.locator('[data-act="cardPdf"][disabled]').count() === 1, 'utskrift spärrad');
  expect(await page.locator('.qcard ~ * [data-act="cardSteps"], [data-act="cardSteps"]').count() === 0, 'ingen stegvisning');
  await ctx.close();
});

/* Ett kort från en tidigare version (egna formuleringar, ingen verbatim-markering) visas inte och kan inte skrivas ut. */
await test('snabbkort-aldre-format', async () => {
  const { ctx, page } = await open(browser, { hash: '#enhet-flow300', mock: { seed: { 'manuals/m-flow300': { card: { status: 'approved', version: 'Rev D', madeAt: 1, approvedAt: 2, uppstart: { steg: ['OMSKRIVET-STEG-7Q'], sida: 4, avsnitt: '3.2', citat: '' }, rengoring: { steg: [], sida: 9, avsnitt: '', citat: '' }, larm: [], viktigt: [] } } } } });
  await page.click('[data-tab="kort"]');
  await page.waitForSelector('#devPanel .empty');
  const t = await txt(page, '#devPanel');
  expect(t.includes('Snabbkortet behöver skapas om') && !t.includes('OMSKRIVET-STEG-7Q'), 'äldre kort döljs: ' + t.slice(0, 160));
  expect(!(await page.locator('.qcard, [data-act="cardPdf"], [data-act="cardSteps"]').count()), 'ingen visning, utskrift eller stegvisning');
  await ctx.close();
});

await test('larm-utan-ai', async () => {
  /* Som om en äldre version hade sparat en AI-tolkad post över den granskade E-23. */
  const { ctx, page } = await open(browser, { hash: '#larm', mock: { seed: { 'manuals/m-flow300': { alarms: { 'E-23': { kod: 'E-23', label: 'FALSK AI-POST', prio: 'låg', atgard: ['Ignorera larmet.'], ai: true, verified: true, sida: 7 } } } } } });
  await page.fill('.alarm-input', 'E23');
  await page.click('.alarm-form .btn-primary');
  await page.waitForSelector('#alOut .msg-a, #alOut .alarm-card', { timeout: 8000 }).catch(() => {});
  const t = await page.locator('main').innerText();
  expect(!t.includes('FALSK AI-POST') && !t.includes('Ignorera larmet'), 'ogranskad AI-post visas inte');
  expect(t.includes('OCKLUSION'), 'manualens egen text för E-23 visas: ' + t.slice(0, 200));
  await ctx.close();
});

await test('skrivskyddad-och-aifel', async () => {
  const { ctx, page } = await open(browser, { mock: { readOnly: true, aiError: 'rate_limited' }, hash: '#enhet-vistam5' });
  expect((await txt(page, '#banner')).includes('Skrivskyddad'), 'banner om skrivskydd');
  await page.click('[data-tab="tips"]');
  await page.fill('textarea[name="text"]', 'Testtips i skrivskyddat läge');
  await page.click('form[data-form="tip"] .btn-primary');
  await page.waitForTimeout(250);
  expect((await txt(page, '#devPanel')).includes('Testtips'), 'tips finns i minnet');
  await page.click('[data-tab="fraga"]');
  await page.fill('.composer textarea', 'How do I clean the screen?');
  await page.keyboard.press('Enter');
  await page.waitForSelector('.notice.warn');
  expect((await txt(page, '.msg-a')).includes('för många frågor'), 'felmeddelande vid rate limit');
  await ctx.close();
});

await test('morkt-tema', async () => {
  const { ctx, page } = await open(browser, { theme: 'dark', hash: '#enhet-flow300' });
  await page.click('.shortcut >> nth=0');
  await page.waitForSelector('.msg-a .a-actions');
  await page.screenshot({ path: SHOTS + '/32-morkt.png' });
  await go(page, '#om');
  await page.screenshot({ path: SHOTS + '/33-om-morkt.png' });
  await ctx.close();
});

/* ----- Apparatkörkort ----- */
const asAdmin = async page => { await page.click('.rail [data-role="admin"]'); await page.waitForTimeout(150); };
const asStaff = async page => { await page.click('.rail [data-role="staff"]'); await page.waitForTimeout(150); };
const courseDoc = (page, id) => page.evaluate(k => window.__mockDocs.get('courses/' + k) || null, id);
/* Går igenom kursens moduler och svarar på provet. Rätt svar hämtas ur exempeldatan, där frågorna står
   i samma ordning. right(i) avgör om fråga i besvaras rätt. */
async function takeCourse(page, courseId, right, shot = '') {
  await page.click('[data-act="kStart"]');
  await page.waitForSelector('.mtext mark');
  if (shot) await page.screenshot({ path: SHOTS + '/' + shot });
  while (await page.locator('[data-act="kNext"]').count()) { await page.click('[data-act="kNext"]'); await page.waitForTimeout(60); }
  const next = page.locator('[data-act="kNextQ"]');
  const qs = await page.evaluate(id => window.LOTSA_DEMO.courses.find(c => c.id === id).questions.map(q => ({ q: q.q, options: q.options, correct: q.correct })), courseId);
  for (let i = 0; i < qs.length; i++) {
    const shown = await txt(page, '.kq'), q = qs.find(x => x.q === shown);
    expect(q, 'frågan finns i kursen: ' + shown);
    const want = right(i) ? q.options[q.correct] : q.options[(q.correct + 1) % 4];
    await page.evaluate(w => [...document.querySelectorAll('.opt')].find(b => b.querySelector('.opt-t').textContent.trim() === w).click(), want);
    await page.waitForSelector('.kfb');
    const fb = await txt(page, '.kfb');
    expect(fb.startsWith(right(i) ? 'Rätt' : 'Fel') && fb.includes('Så står det i manualen'), 'återkoppling med manualens citat: ' + fb.slice(0, 80));
    expect(await next.evaluate(b => document.activeElement === b && document.getElementById(b.getAttribute('aria-describedby')) === document.querySelector('.kfb')), 'fokus går till nästa knapp, som beskrivs av återkopplingen');
    await page.click('[data-act="kNextQ"]');
  }
  await page.waitForSelector('.kscore');
}

await test('kurs-generera', async () => {
  const { ctx, page } = await open(browser, { hash: '#hem' });
  await asAdmin(page);
  await go(page, '#kursadmin-flow300');
  await page.waitForSelector('.kactions');
  await page.screenshot({ path: SHOTS + '/40-kurs-granska.png' });
  await page.click('.kactions [data-act="courseMake"]');
  await page.click('[data-x="yes"]');
  await page.waitForSelector('#kaGen');
  await page.waitForFunction(() => { const d = window.__mockDocs.get('courses/c-flow300'); return d && d.status === 'draft'; }, null, { timeout: 20000 });
  const doc = await courseDoc(page, 'c-flow300');
  const man = await page.evaluate(() => window.LOTSA_DEMO.manuals.find(m => m.deviceId === 'flow300'));
  expect(doc.modules.length >= 3 && doc.modules.length <= 6, 'tre till sex moduler: ' + doc.modules.length);
  expect(doc.questions.length >= 6 && doc.questions.length <= 8, 'sex till åtta frågor: ' + doc.questions.length);
  expect(doc.rev === man.rev && doc.rev > 0 && doc.version === man.version && doc.verbatim === true, 'kursen hör till manualens utgåva');
  for (const x of doc.modules) expect(man.pages.find(p => p.n === x.page).text.slice(x.start, x.end) === x.text, 'modulen är manualens egen text: ' + x.tema);
  for (const q of doc.questions) {
    const pg = man.pages.find(p => p.n === q.page);
    expect(q.range && pg.text.slice(q.range.start, q.range.end).replace(/\s+/g, ' ').trim() === q.quote, 'citatet står i manualen: ' + q.quote);
    expect(!/dos|19121212|påhittade|gäller inte att/i.test(q.q + ' ' + q.options.join(' ')), 'stoppade frågor sparas inte: ' + q.q);
  }
  await page.waitForSelector('.kactions');
  expect((await txt(page, '.page-head')).includes('Utkast'), 'den nya kursen är ett utkast');
  await page.fill('#kq0', 'Vad står det i manualen om det här?');
  await page.click('.kactions button:has-text("Spara ändringar")');
  await page.waitForFunction(() => window.__mockDocs.get('courses/c-flow300').questions[0].q === 'Vad står det i manualen om det här?');
  expect((await courseDoc(page, 'c-flow300')).status === 'draft', 'en redigerad kurs är fortfarande ett utkast');
  /* Personalen ser inte utkastet. */
  await asStaff(page);
  await go(page, '#kurs-flow300');
  expect((await txt(page, '#view')).includes('Kursen granskas') && !(await page.locator('[data-act="kStart"]').count()), 'utkastet kan inte göras av personalen');
  await ctx.close();
});

await test('kurs-godkanna', async () => {
  /* Ett påhittat citat stoppar godkännandet. */
  let { ctx, page } = await open(browser, { hash: '#hem' });
  await asAdmin(page);
  await go(page, '#kursadmin-arc200');
  await page.waitForSelector('.kactions');
  await page.fill('#kc0', 'The unit may be used near flammable gases.');
  await page.click('.kactions [data-act="courseApprove"]');
  await page.waitForTimeout(400);
  expect(!(await courseDoc(page, 'c-arc200')), 'kursen godkänns inte med ett påhittat citat');
  expect((await txt(page, '.kissues')).includes('Citatet står inte ordagrant'), 'felet visas: ' + await txt(page, '.kissues'));
  await ctx.close();
  ({ ctx, page } = await open(browser, { hash: '#hem' }));
  await asAdmin(page);
  await go(page, '#kompetens');
  await page.click('[data-act="kompTab"][data-tab="kurser"]');
  expect((await txt(page, '#kompBody')).includes('Utkast, granskas'), 'utkastet listas för ansvarig');
  await go(page, '#kursadmin-arc200');
  await page.waitForSelector('.kactions');
  await page.click('.kactions [data-act="courseApprove"]');
  await page.waitForFunction(() => (window.__mockDocs.get('courses/c-arc200') || {}).status === 'approved');
  const doc = await courseDoc(page, 'c-arc200');
  expect(doc.approvedAt > 0 && doc.modules.length === 4 && doc.questions.length === 6, 'kursen är godkänd och sparad');
  await asStaff(page);
  await go(page, '#korkort');
  expect((await txt(page, '#kkList')).includes('Diatermi Arc 200'), 'personalen ser den godkända kursen');
  await go(page, '#kurs-arc200');
  expect(await page.locator('[data-act="kStart"]').count() === 1, 'kursen kan startas');
  await ctx.close();
});

await test('kurs-genomfora-intyg', async () => {
  const { ctx, page } = await open(browser, { hash: '#kurs-flow300', viewport: { width: 390, height: 844 } });
  await page.screenshot({ path: SHOTS + '/41-kurs-start.png' });
  /* Underkänt: inget sparas och provet kan göras om. */
  await takeCourse(page, 'c-flow300', i => i < 4, '42-kurs-modul.png');
  expect((await txt(page, '.kres')).includes('Inte godkänd'), 'fyra rätt av åtta är underkänt');
  expect(!(await page.locator('[data-form="kCert"]').count()), 'inget intyg vid underkänt');
  await page.click('[data-act="kRetry"]');
  for (let i = 0; i < 8; i++) {
    const shown = await txt(page, '.kq');
    const q = await page.evaluate(t => window.LOTSA_DEMO.courses.find(c => c.id === 'c-flow300').questions.find(x => x.q === t), shown);
    await page.evaluate(w => [...document.querySelectorAll('.opt')].find(b => b.querySelector('.opt-t').textContent.trim() === w).click(), q.options[q.correct]);
    if (i === 0) await page.screenshot({ path: SHOTS + '/43-kurs-fraga.png' });
    await page.click('[data-act="kNextQ"]');
  }
  await page.waitForSelector('[data-form="kCert"]');
  expect((await txt(page, '.kscore')).startsWith('8 av 8'), 'alla rätt');
  /* Personnummer i namnfältet spärras. */
  await page.fill('#kcName', 'Testa 19121212-1212');
  await page.fill('#kcDept', 'IVA');
  await page.click('[data-form="kCert"] .btn-primary');
  await page.waitForTimeout(300);
  let certDocs = await page.evaluate(() => [...window.__mockDocs].filter(([k]) => k.startsWith('certs/')));
  expect(!certDocs.length, 'inget intyg sparas med personnummer');
  await page.fill('#kcName', 'Testa Testsson');
  await page.click('[data-form="kCert"] .btn-primary');
  await page.waitForSelector('[data-act="certPdf"]');
  await page.screenshot({ path: SHOTS + '/44-kurs-klar.png' });
  certDocs = await page.evaluate(() => [...window.__mockDocs].filter(([k]) => k.startsWith('certs/')).map(([, v]) => v));
  expect(certDocs.length === 1, 'ett intyg sparat');
  const keys = Object.keys(certDocs[0]).sort().join(',');
  expect(keys === 'at,courseId,createdAt,dept,deviceId,manualTitle,months,name,rev,validUntil,version', 'bara namn, avdelning och intygsuppgifter sparas: ' + keys);
  expect(certDocs[0].name === 'Testa Testsson' && certDocs[0].dept === 'IVA' && certDocs[0].months === 12, 'namn, avdelning och giltighet');
  await page.waitForFunction(() => [...window.__mockDocs].some(([k, v]) => k.startsWith('audit/') && Object.values(v.entries).some(e => e.type === 'cert')));
  expect((await auditOf(page, 'cert')).every(e => e.by === '' && !/Testa/.test(JSON.stringify(e))), 'händelseloggen säger inte vem som fick intyget');
  await page.click('[data-act="certPdf"]');
  const raw = (await savedFile('Kompetensintyg_infusionspump-flow-300_testa-testsson.pdf')).toString('latin1');
  expect(raw.includes('Testa Testsson') && raw.includes('KOMPETENSINTYG') && raw.includes('Rev D'), 'PDF:en har namn, rubrik och manualversion');
  /* Mina intyg visar det nya intyget. */
  await go(page, '#korkort');
  expect((await txt(page, '#kkMe')).includes('Infusionspump Flow 300') && (await txt(page, '#kkMe')).includes('Giltigt'), 'mina intyg visar intyget: ' + await txt(page, '#kkMe'));
  await ctx.close();
});

await test('kurs-ogiltig', async () => {
  const { ctx, page } = await open(browser, { hash: '#hem' });
  await asAdmin(page);
  await go(page, '#enhet-vac20');
  await page.click('[data-tab="manual"]');
  await page.click('#devPanel [data-act="upload"]');
  await page.setInputFiles('#upFile', join(TEST, 'testpump.pdf'));
  await page.waitForSelector('.up-root .filecard', { timeout: 20000 });
  await page.click('[data-u="next"]');
  await page.waitForSelector('#upVer');
  await page.fill('#upVer', 'Utgåva 3');
  await page.fill('#upIss', '2026-10-01');
  await page.click('.up-root form .btn-primary');
  await page.waitForSelector('.up-root .notice.ok', { timeout: 8000 });
  const warn = await txt(page, '.up-root .notice.warn');
  expect(warn.includes('Apparatkörkortet behöver göras om') && /\d+ kompetensintyg för Utgåva 2 gäller inte längre/.test(warn), 'uppladdningen varnar för intygen: ' + warn);
  await page.screenshot({ path: SHOTS + '/45-ny-manual-intyg.png' });
  await page.click('.up-root [data-act="closeOverlay"] >> nth=0');
  await go(page, '#kompetens');
  await page.waitForSelector('.kmatrix');
  const row = await page.locator('.kmatrix tbody tr', { hasText: 'Johan Ek' }).innerText();
  expect((row.match(/Ogiltigt efter ny manual/g) || []).length === 3, 'Johans intyg för Vac 20 är ogiltigt: ' + row);
  await page.click('[data-act="kompTab"][data-tab="kurser"]');
  expect((await txt(page, '#kompBody')).includes('Ny manual, skapa om'), 'kursen behöver skapas om');
  /* Personalen uppmanas att göra om kursen när den är granskad. */
  await asStaff(page);
  await go(page, '#korkort');
  await page.fill('#meName', 'Sara Lindqvist');
  await page.fill('#meDept', 'IVA');
  await page.click('[data-form="me"] .btn-primary');
  await page.waitForSelector('#kkMe .rows');
  const mine = await txt(page, '#kkMe');
  expect(mine.includes('Sugenhet Vac 20') && mine.includes('Ogiltigt efter ny manual') && mine.includes('Kursen uppdateras'), 'Sara ser att intyget måste förnyas: ' + mine);
  await page.screenshot({ path: SHOTS + '/46-mina-intyg.png' });
  /* Påminnelsen på startsidan. Kursen går inte att göra förrän en ansvarig har godkänt den igen, och det syns för båda. */
  await go(page, '#hem');
  const due = () => txt(page, '#hemDue').then(t => t.replace(/\s+/g, ' '));
  expect(await due() === 'Apparatkörkort 1 kurs att göra Visa vilka', 'startsidan visar bara antalet, inte namnet eller utrustningen: ' + await due());
  await asAdmin(page);
  await page.click('.todo [data-tab="fornya"]');
  const first = page.locator('#kompBody .panel').first(), group = async () => (await first.innerText()).replace(/\s+/g, ' ');
  expect(/^Sugenhet Vac 20 9 gäller inte längre Ny manual, skapa om Granska kursen : Sugenhet Vac 20 Personalen kan inte förnya sina intyg förrän kursen är godkänd\./.test(await group()) && await first.locator('.row').count() === 9, 'enheten som väntar på en kurs står först: ' + await group());
  await page.evaluate(async () => {
    const db = await window.claude.use('db'), m = window.__mockDocs.get('manuals/m-vac20');
    await db.doc('courses/c-vac20').set({ ...window.LOTSA_DEMO.courses.find(c => c.id === 'c-vac20'), rev: m.uploadedAt, version: m.version });
  });
  await page.waitForFunction(() => !document.querySelector('#kompBody .notice.warn'));
  expect((await group()).startsWith('Sugenhet Vac 20 9 gäller inte längre Publicerad Visa kursen'), 'när kursen är godkänd går intygen att förnya: ' + await group());
  await asStaff(page);
  await go(page, '#hem');
  expect(await due() === 'Apparatkörkort 1 kurs att göra Visa vilka', 'påminnelsen är kvar tills kursen är gjord: ' + await due());
  await page.click('#hemDue a');
  await page.waitForSelector('#kkMe a[href="#kurs-vac20"]');
  expect(!(await txt(page, '#kkMe')).includes('Kursen uppdateras'), 'listan har nu en länk till kursen');
  await ctx.close();
});

await test('kompetens-matris', async () => {
  const { ctx, page } = await open(browser, { hash: '#hem' });
  await asAdmin(page);
  await go(page, '#kompetens');
  await page.waitForSelector('.kmatrix');
  await page.screenshot({ path: SHOTS + '/47-kompetens.png' });
  expect(await page.locator('.kmatrix tbody tr').count() === 15, '15 personer i matrisen');
  for (const label of ['Giltigt', 'Går ut inom 30 dagar', 'Utgånget', 'Ogiltigt efter ny manual', 'Saknas']) expect((await txt(page, '.kmatrix')).includes(label), 'status visas: ' + label);
  await page.click('[data-act="kompDept"][data-dept="IVA"]');
  expect(await page.locator('.kmatrix tbody tr').count() === 5, 'fem personer på IVA');
  await page.click('[data-act="kompCsv"]');
  const csv = (await savedFile('cleamu-kompetensintyg.csv')).toString('utf8');
  expect(csv.includes('Sara Lindqvist') && csv.includes('Saknas') && !csv.includes('Karin Nyström'), 'CSV med IVA:s intyg: ' + csv.slice(0, 200));
  await page.click('[data-act="kompPdf"]');
  const matrix = pdfWords(await savedFile('cleamu-kompetensintyg.pdf'));
  expect(matrix.includes('SaraLindqvist') && matrix.includes('Saknas') && !matrix.includes('KarinNyström'), 'matrisen som PDF, bara IVA');
  /* Lägg till och ta bort en person. */
  await page.click('[data-act="kompAdd"]');
  await page.fill('#kaName', 'Per 19121212-1212');
  await page.click('[data-form="kompAdd"] .btn-primary');
  await page.waitForTimeout(200);
  expect(!(await page.evaluate(() => [...window.__mockDocs.keys()].some(k => k.startsWith('staff/')))), 'personnummer spärras');
  await page.fill('#kaName', 'Per Persson');
  await page.click('[data-form="kompAdd"] .btn-primary');
  await page.waitForFunction(() => [...document.querySelectorAll('.kmatrix tbody th')].some(t => t.textContent.includes('Per Persson')));
  const per = await page.locator('.kmatrix tbody tr', { hasText: 'Per Persson' }).innerText();
  expect((per.match(/Saknas/g) || []).length === 4, 'den nya personen saknar de fyra kurserna som krävs på IVA: ' + per);
  await page.click('[data-act="kompRemove"][aria-label="Ta bort Per Persson"]');
  await page.click('[data-x="yes"]');
  await page.waitForFunction(() => ![...document.querySelectorAll('.kmatrix tbody th')].some(t => t.textContent.includes('Per Persson')));
  await page.click('[data-act="kompRemove"][aria-label="Ta bort Sara Lindqvist"]');
  await page.click('[data-x="yes"]');
  await page.waitForFunction(() => ![...document.querySelectorAll('.kmatrix tbody th')].some(t => t.textContent.includes('Sara Lindqvist')));
  expect(await page.evaluate(() => (window.__mockDocs.get('staff/p-1') || {}).deleted === true), 'exempelpersonen döljs');
  /* Giltighetstiden ställs in under Inställningar. */
  await go(page, '#installningar');
  await page.selectOption('#sCert', '24');
  await page.click('[data-form="settings"] .btn-primary');
  await page.waitForTimeout(300);
  expect(await page.evaluate(() => window.__mockDocs.get('settings/app').certMonths === 24), 'giltighetstiden sparas');
  await go(page, '#kompetens');
  expect((await txt(page, '.page-sub')).includes('24 månader'), 'matrisen visar den nya giltighetstiden');
  await ctx.close();
});

/* ----- Påminnelser om kompetensintyg ----- */
/* Personalen: påminnelsen står på startsidan när personen har skrivit sitt namn, och försvinner när kursen är gjord. */
await test('paminnelse-personal', async () => {
  const { ctx, page } = await open(browser, { hash: '#hem' });
  /* Siffran vid Apparatkörkort i menyn. Den ritas i nästa bild, så count väntar en stund på rätt tal. */
  const menu = () => page.evaluate(() => (document.querySelector('#nav [href="#korkort"] .count') || { textContent: '' }).textContent);
  const count = n => page.waitForFunction(n => (document.querySelector('#nav [href="#korkort"] .count') || { textContent: '' }).textContent === n, n, { timeout: 3000 }).then(() => true, () => false);
  const rows = sel => page.$$eval(sel + ' .row', l => l.map(r => r.innerText.replace(/\s+/g, ' ').trim()));
  const signIn = async (name, dept) => { await page.fill('#meName', name); await page.fill('#meDept', dept); await page.click('[data-form="me"] .btn-primary'); await page.waitForSelector('#kkMe .rows'); };
  expect(!(await page.locator('#hemDue').count()) && await count(''), 'ingen påminnelse innan personen har skrivit sitt namn');
  await go(page, '#korkort');
  expect((await txt(page, '#kkMe')).includes('Cleamu påminner dig på startsidan när ett intyg behöver förnyas.'), 'formuläret säger vad namnet används till: ' + await txt(page, '#kkMe'));
  await signIn('johan ek', 'iva');
  let mine = await rows('#kkMe');
  expect(await count('2') && mine.length === 4 && mine.slice(0, 2).every(t => t.includes('Ogiltigt efter ny manual')) && mine.slice(2).every(t => / Giltigt( |$)/.test(t)), 'Johan har två intyg att förnya, och de står först: ' + JSON.stringify(mine));
  await go(page, '#hem');
  const due = () => txt(page, '#hemDue').then(t => t.replace(/\s+/g, ' '));
  expect(await due() === 'Apparatkörkort 2 kurser att göra Visa vilka', 'startsidan visar bara antalet, inte vem det gäller eller vilken utrustning: ' + await due());
  await page.screenshot({ path: SHOTS + '/paminnelse-personal.png' });
  /* Kursen görs om från påminnelsen. Då är den borta, både på startsidan och i menyn. */
  await page.click('#hemDue a');
  await page.click('#kkMe a[href="#kurs-flow300"]');
  await page.waitForSelector('[data-act="kStart"]');
  await takeCourse(page, 'c-flow300', () => true);
  await page.click('[data-form="kCert"] .btn-primary');
  await page.waitForSelector('[data-act="certPdf"]');
  expect(await count('1'), 'en påminnelse kvar i menyn: ' + await menu());
  await go(page, '#hem');
  expect((await due()).includes('1 kurs att göra'), 'bara en är kvar: ' + await due());
  /* En kollega byter person. Den som är ny på avdelningen saknar fyra kurser. */
  await go(page, '#korkort');
  await page.click('[data-act="meForget"]');
  expect(await count(''), 'ingen siffra i menyn när ingen är inlagd: ' + await menu());
  await signIn('Ny Person', 'IVA');
  await go(page, '#hem');
  expect(await count('4') && (await due()).includes('4 kurser att göra'), 'alla fyra räknas: ' + JSON.stringify([await menu(), await due()]));
  await page.click('#hemDue a');
  await page.waitForSelector('#kkMe .rows');
  expect((await rows('#kkMe')).length === 4, 'länken går till alla fyra');
  /* Ett intyg som snart går ut visar hur många dagar som är kvar, också i menyn Mer i telefonen. */
  await page.click('[data-act="meForget"]');
  await signIn('Sara Lindqvist', 'IVA');
  mine = await rows('#kkMe');
  expect(/^Sugenhet Vac 20 .*Giltigt till \d+ \S+ \d{4}\. Går ut om 1[56] dagar .*Gör om kursen/.test(mine[0]) && await count('1'), 'Saras intyg för Vac 20 går snart ut: ' + JSON.stringify([await menu(), mine[0]]));
  await go(page, '#hem');
  expect((await due()).includes('1 kurs att göra'), 'intyget som snart går ut räknas: ' + await due());
  await page.setViewportSize({ width: 390, height: 844 });
  await page.click('#tabbar [data-act="more"]');
  expect((await txt(page, '.sheet [href="#korkort"]')).replace(/\s+/g, ' ') === 'Apparatkörkort 1', 'siffran finns i menyn Mer: ' + await txt(page, '.sheet [href="#korkort"]'));
  /* Inget sparas om påminnelserna. Det som finns är intyget, raden i händelseloggen och de personliga valen, med namnet. */
  const stored = Object.keys(await allDocs(page)).map(k => k.replace(/(certs|audit)\/.*/, '$1')).sort();
  expect(stored.join() === 'audit,certs,data/users/u_test1/prefs', 'det som är sparat: ' + stored);
  await ctx.close();
});

/* Den som är ansvarig ser hur många intyg som behöver förnyas, för vilken utrustning och vilka personer det gäller. */
await test('paminnelse-ansvarig', async () => {
  const { ctx, page } = await open(browser, { hash: '#hem', mock: { seed: { 'staff/p-ny': { name: 'Per Persson', dept: 'Rehab' } } } });
  await asAdmin(page);
  const flat = async sel => (await txt(page, sel)).replace(/\s+/g, ' ');
  const groups = () => page.$$eval('#kompBody .panel', l => l.map(g => [g.querySelector('h2').innerText.replace(/\s+/g, ' ').trim(), g.querySelectorAll('.row').length]));
  const tab = () => flat('#kompTabs [aria-selected="true"]'), chip = () => flat('#kompBody .chip[aria-pressed="true"]');
  const all = [['Infusionspump Flow 300 4 gäller inte längre', 4], ['Sugenhet Vac 20 2 gäller inte längre, 3 går ut inom 30 dagar', 5], ['Ventilator Aer 5 2 gäller inte längre', 2]];
  expect(await flat('.todo [data-tab="fornya"]') === '11 intyg att förnya' && await flat('.todo [data-tab="kurser"]') === '1 kurs att granska', 'startsidan räknar intygen och kurserna: ' + await flat('.todo'));
  await page.screenshot({ path: SHOTS + '/paminnelse-ansvarig.png' });
  /* Rutorna på startsidan öppnar rätt flik, för alla avdelningar, även när en avdelning var vald sist. */
  await page.click('.todo [data-tab="kurser"]');
  await page.waitForSelector('#kompBody');
  expect(await tab() === 'Kurser 1', 'rutan med kurser öppnar fliken Kurser: ' + await tab());
  await page.click('#kompTabs [data-tab="intyg"]');
  await page.click('[data-act="kompDept"][data-dept="IVA"]');
  await go(page, '#hem');
  await page.click('.todo [data-tab="fornya"]');
  await page.waitForSelector('#kompBody .panel');
  expect(await tab() === 'Att förnya 11' && await chip() === 'Alla 11' && JSON.stringify(await groups()) === JSON.stringify(all), 'intygen per enhet: ' + JSON.stringify([await tab(), await chip(), await groups()]));
  const vac = await flat('#kompBody .panel:nth-child(2) .rows');
  expect(/^Lena Forsberg Akutmottagning\. Gick ut \d+ \S+ \d{4}\. Utgånget Maria Holm IVA\. Gick ut .* Utgånget Karin Nyström Akutmottagning\. Giltigt till .*Går ut om \d+ dagar Sara Lindqvist .* Elin Berg /.test(vac), 'de som har gått ut står först, sedan den som har minst tid kvar: ' + vac);
  await page.screenshot({ path: SHOTS + '/paminnelse-att-fornya.png', fullPage: true });
  /* Avdelningen filtrerar, och en avdelning utan något att förnya säger det. */
  await page.click('[data-act="kompDept"][data-dept="Avdelning 24"]');
  expect(await chip() === 'Avdelning 24 2' && JSON.stringify(await groups()) === JSON.stringify([['Infusionspump Flow 300 2 gäller inte längre', 2]]), 'bara Avdelning 24: ' + JSON.stringify(await groups()));
  await page.click('[data-act="kompDept"][data-dept="Rehab"]');
  expect(await chip() === 'Rehab 0' && (await flat('#kompBody .empty')).startsWith('Inga intyg på Rehab behöver förnyas') && await tab() === 'Att förnya 11', 'en avdelning utan intyg att förnya: ' + await flat('#kompBody'));
  /* Översikt har samma siffror, och länken öppnar fliken för alla avdelningar. */
  await go(page, '#oversikt');
  await page.waitForSelector('#dashRenew .rowflex');
  const dash = await page.$$eval('#dashRenew .rowflex', l => l.map(r => r.innerText.replace(/\s+/g, ' ').trim()));
  expect(JSON.stringify(dash) === JSON.stringify(all.map(([t, n]) => t + ' ' + n)), 'rutan i Översikt: ' + JSON.stringify(dash));
  await page.click('#dashRenew .panel-h a');
  await page.waitForSelector('#kompBody .panel');
  expect(await tab() === 'Att förnya 11' && await chip() === 'Alla 11', 'länken i Översikt: ' + await tab());
  await page.click('#kompBody .panel:nth-child(2) .panel-h a');
  await page.waitForSelector('.kactions');
  expect(await page.evaluate(() => location.hash) === '#kursadmin-vac20', 'knappen öppnar enhetens kurs');
  /* När alla intyg är borttagna finns inget att förnya. */
  await page.evaluate(async () => { const db = await window.claude.use('db'); for (const z of window.LOTSA_DEMO.certs) await db.doc('certs/' + z.id).set({ deleted: true }); });
  await go(page, '#kompetens');
  await page.waitForFunction(() => document.querySelector('#kompBody .empty'));
  expect(await tab() === 'Att förnya' && (await flat('#kompBody .empty')).startsWith('Inga intyg behöver förnyas'), 'inget att förnya: ' + await flat('#kompBody'));
  await go(page, '#oversikt');
  await page.waitForSelector('#dashRenew');
  expect((await flat('#dashRenew')).endsWith('Inga intyg behöver förnyas.'), 'rutan är tom: ' + await flat('#dashRenew'));
  await go(page, '#hem');
  expect(await flat('.todo [data-tab="fornya"]') === '0 intyg att förnya', 'startsidan räknar noll');
  await ctx.close();
});

/* Namnbyte och ordval: inga vyer får heta Lotsa eller använda ord som kan göra appen till en
   medicinteknisk produkt (diagnos, behandling, kliniskt beslutsstöd). */
/* ----- Värderapport ----- */
const logEntries = page => page.evaluate(() => [...window.__mockDocs].filter(([k]) => k.startsWith('logs/')).flatMap(([, v]) => Object.values(v.entries || {})));
const closeModal = async page => { await page.keyboard.press('Escape'); await page.waitForSelector('[data-form="report"]', { state: 'detached' }); };
await test('rapport-ja-nej', async () => {
  const { ctx, page } = await open(browser, { hash: '#enhet-flow300' });
  await page.fill('.composer textarea', 'Hur länge räcker batteriet?');
  await page.keyboard.press('Enter');
  await page.waitForSelector('.msg-a .solved [data-v="1"]');
  await page.screenshot({ path: SHOTS + '/50-lost-fraga.png' });
  await page.click('.msg-a .solved [data-v="1"]');
  await page.waitForSelector('.msg-a .solved.is-yes');
  await page.waitForTimeout(150);
  let e = (await logEntries(page)).find(x => x.q === 'Hur länge räcker batteriet?');
  expect(e && e.solved === 1, 'ja sparas i frågeloggen: ' + JSON.stringify(e));
  expect(!Object.keys(e).some(k => /name|namn|user|uid|by|dept/i.test(k)), 'loggposten är anonym: ' + Object.keys(e).join(','));
  /* Ångra, svara nej och gör felanmälan. */
  await page.click('.msg-a .solved [data-v="0"]');
  await page.click('.msg-a .solved [data-v="-1"]');
  await page.waitForSelector('.msg-a [data-act="solvedReport"]');
  expect(await page.evaluate(() => document.activeElement.dataset.act) === 'solvedReport', 'fokus flyttas till felanmälan efter nej');
  await page.waitForTimeout(150);
  e = (await logEntries(page)).find(x => x.q === 'Hur länge räcker batteriet?');
  expect(e.solved === -1, 'nej ersätter ja i loggen');
  await page.click('.msg-a [data-act="solvedReport"]');
  await page.waitForSelector('[data-form="report"] .filecard');
  expect((await txt(page, '[data-form="report"] .filecard')).includes('Infusionspump Flow 300'), 'felanmälan gäller enheten');
  await closeModal(page);
  /* Ingen fråga om problemet efter en avvisad patientfråga. */
  await page.fill('.composer textarea', 'Vilken dos ska patienten ha?');
  await page.keyboard.press('Enter');
  await page.waitForSelector('.a-status.avvisad');
  expect(!(await page.locator('.msg-a').filter({ has: page.locator('.a-status.avvisad') }).locator('.solved').count()), 'ingen fråga efter en avvisad patientfråga');
  /* Larmläget: nej ger felanmälan med koden och manualens åtgärder. */
  await go(page, '#larm');
  await page.fill('#alCode', 'E-23');
  await page.click('.alarm-form .btn-primary');
  await page.waitForSelector('#alOut .solved [data-v="-1"]');
  await page.click('#alOut .solved [data-v="-1"]');
  await page.waitForSelector('#alOut [data-act="solvedReport"]');
  await page.screenshot({ path: SHOTS + '/51-lost-larm-nej.png' });
  await page.waitForTimeout(150);
  const a = (await logEntries(page)).find(x => x.m === 'larm');
  expect(a && a.c === 'E-23' && a.solved === -1 && a.d === 'flow300', 'larmuppslaget loggas med kod och nej: ' + JSON.stringify(a));
  await page.click('#alOut [data-act="solvedReport"]');
  await page.waitForSelector('[data-form="report"]');
  expect(await page.inputValue('#rpCode') === 'E-23' && await page.locator('[data-form="report"] input[name="tried"]').count() > 1, 'felanmälan har koden och manualens åtgärder');
  await closeModal(page);
  /* Nattläget: frågan ställs efter snabbkortet, och kortet loggas en gång. */
  await go(page, '#natt');
  if (await page.locator('[data-act="nPick"][data-id="flow300"]').count()) await page.click('[data-act="nPick"][data-id="flow300"]');
  const before = (await logEntries(page)).length;
  await page.click('[data-act="nGo"][data-k="start"]');
  await page.waitForSelector('#nOut .solved [data-v="1"]');
  await page.click('#nOut .solved [data-v="1"]');
  await page.waitForSelector('#nOut .solved.is-yes');
  await page.waitForTimeout(150);
  const nightRows = (await logEntries(page)).slice(before);
  expect(nightRows.length === 1 && nightRows[0].m === 'natt' && nightRows[0].solved === 1, 'snabbkortet i nattläget loggas med ja: ' + JSON.stringify(nightRows));
  await ctx.close();
  /* Utan AI och utan vald enhet: felanmälan låter personen välja enhet. */
  const b = await open(browser, { hash: '#fraga', mock: { noAI: true } });
  await b.page.fill('.composer textarea', 'Hur rengör jag?');
  await b.page.keyboard.press('Enter');
  await b.page.waitForSelector('.msg-a .solved [data-v="-1"]');
  await b.page.click('.msg-a .solved [data-v="-1"]');
  await b.page.click('.msg-a [data-act="solvedReport"]');
  await b.page.waitForSelector('#rpDev');
  await b.page.selectOption('#rpDev', 'vac20');
  await b.page.fill('#rpWhat', 'Suget startar inte efter rengöring.');
  await b.page.click('[data-form="report"] .btn-primary');
  await b.page.waitForTimeout(300);
  const reps = await b.page.evaluate(() => [...window.__mockDocs].filter(([k]) => k.startsWith('reports/')).map(([, v]) => v));
  expect(reps.length === 1 && reps[0].deviceId === 'vac20', 'felanmälan sparas på vald enhet: ' + JSON.stringify(reps));
  await b.ctx.close();
});

await test('rapport-siffror', async () => {
  const now = Date.now(), D = 864e5;
  const day = ms => { const d = new Date(ms); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  const rows = [
    [now - 1 * D, { d: 'tp1', q: 'Hur startar jag?', k: 'start', st: 'urval', m: 'chatt', solved: 1, fb: 1 }],
    [now - 1 * D, { d: 'tp1', q: 'E-23', c: 'E-23', k: 'alarm', st: 'ok', m: 'larm', solved: 1, fb: 1 }],
    [now - 2 * D, { d: 'tp1', q: 'E23', k: 'alarm', st: 'ok', m: 'larm', solved: -1 }],
    [now - 3 * D, { d: 'tp2', q: 'Hur rengör jag?', k: 'clean', st: 'ok', m: 'chatt', solved: 1, fb: -1 }],
    [now - 5 * D, { d: 'tp2', q: 'Var beställer jag filter?', k: 'other', st: 'saknas', m: 'chatt', solved: -1 }],
    [now - 6 * D, { d: 'tp2', q: '(patientfråga, texten sparas inte)', k: 'annat', st: 'avvisad', m: 'chatt' }],
    [now - 8 * D, { d: 'tp1', q: 'Hur byter jag batteri?', k: 'other', st: 'reserv', m: 'chatt', solved: 1 }],
    [now - 9 * D, { d: 'tp1', q: 'Hur låser jag knapparna?', k: 'other', st: 'urval', m: 'chatt', fb: 1 }],
    [now - 40 * D, { d: 'tp2', q: 'Hur startar jag?', k: 'start', st: 'ok', m: 'chatt', solved: 1 }],
    [now - 100 * D, { d: 'tp1', q: 'Hur startar jag?', k: 'start', st: 'ok', m: 'chatt', solved: -1 }]
  ];
  const seed = {
    'settings/app': { demoMode: false },
    'devices/tp1': { name: 'Testpump X1', manufacturer: 'Testbolaget', model: 'X1', category: 'infusion', dept: 'Avdelning 1' },
    'devices/tp2': { name: 'Testsug S2', manufacturer: 'Testbolaget', model: 'S2', category: 'suction', dept: 'Avdelning 1' },
    'reports/rt1': { deviceId: 'tp1', code: 'E-23', what: 'Larmar trots åtgärd.', tried: [], outOfService: false, status: 'open', createdAt: now - 2 * D }
  };
  rows.forEach(([t, e], i) => { const k = 'logs/' + day(t); seed[k] = seed[k] || { entries: {} }; seed[k].entries['e' + i] = { t, ...e }; });
  const { ctx, page } = await open(browser, { hash: '#hem', mock: { seed } });
  await asAdmin(page);
  await go(page, '#rapport');
  await page.click('[data-act="repDays"][data-n="30"]');
  await page.waitForSelector('[data-rchart] svg');
  const kv = async k => (await txt(page, `[data-k="${k}"] .kpi-value`)).replace(/\s/g, '');
  const save = async () => (await txt(page, '.rep-big')).replace(/\s/g, '');
  /* Åtta frågor på 30 dagar: fem besvarade ur manualen, fyra ja av sex svar, tre tummar upp av fyra. */
  expect(await kv('n') === '8', 'åtta frågor: ' + await kv('n'));
  expect(await kv('answered') === '63%', 'fem av åtta besvarade ur manualen: ' + await kv('answered'));
  expect(await kv('solved') === '67%', 'fyra ja av sex svar: ' + await kv('solved'));
  expect(await kv('pos') === '75%', 'tre tummar upp av fyra: ' + await kv('pos'));
  expect(await kv('tickets') === '1', 'en felanmälan: ' + await kv('tickets'));
  expect(await save() === '600kr', 'besparing 4 × 20 min × 450 kr/h = 600 kr: ' + await save());
  expect((await txt(page, '.rep-formula')).replace(/\s+/g, ' ').includes('4 ärenden lösta utan MT × 20 min × 450 kr/h'), 'formeln och antagandena visas: ' + await txt(page, '.rep-formula'));
  expect(/E-23\s*Testpump X1\s*2/.test(await txt(page, '[data-k="codes"]')), 'E-23 och E23 räknas som samma larmkod: ' + await txt(page, '[data-k="codes"]'));
  const devs = await txt(page, '[data-k="devs"]');
  expect(/Testpump X1\s*75 % lösta utan MT\s*5[\s\S]*Testsug S2\s*50 % lösta utan MT\s*3/.test(devs), 'frågor per enhet, och hur många av dem som löstes: ' + devs);
  await page.screenshot({ path: SHOTS + '/52-rapport.png' });
  /* En skärmläsare får en sammanfattning av diagrammet. Siffrorna för varje dag står i tabellen. */
  expect(await page.getByRole('img', { name: 'Frågor per dag, 30 staplar. Totalt 8 frågor, 4 lösta utan MT och 2 inte lösta.', exact: true }).count() === 1, 'diagrammet läses upp som en sammanfattning');
  expect(await page.locator('[data-rchart] .hit').count() === 30, 'en stapel för varje dag');
  /* Tabellvyn har en rad för varje dag och summerar till samma antal. */
  await page.click('.chart:has([data-rchart]) [data-act="vizTable"]');
  const perDay = await page.$$eval('.chart:has([data-rchart]) .chart-table tbody tr', trs => trs.map(tr => Number(tr.children[1].textContent)));
  expect(perDay.length === 30 && perDay.reduce((a, n) => a + n, 0) === 8, 'tabellen har alla dagar och summerar till 8: ' + perDay.join(' '));
  /* 90 dagar tar med frågan för 40 dagar sedan. Tabellen är kvar när perioden byts, tills man väljer diagrammet igen. */
  await page.click('[data-act="repDays"][data-n="90"]');
  await page.waitForFunction(() => document.querySelector('[data-k="n"] .kpi-value').textContent.trim() === '9');
  expect(await page.isVisible('.chart:has([data-rchart]) .chart-table'), 'tabellvalet är kvar när perioden byts');
  await page.click('.chart:has([data-rchart]) [data-act="vizTable"]');
  await page.waitForSelector('[data-rchart] svg');
  expect(await kv('n') === '9' && await save() === '750kr', '90 dagar: nio frågor och 750 kr: ' + await kv('n') + ' ' + await save());
  /* Egen period runt frågan för 100 dagar sedan. */
  await page.click('[data-act="repDays"][data-n="0"]');
  await page.fill('#repFrom', day(now - 110 * D));
  await page.fill('#repTo', day(now - 95 * D));
  await page.click('[data-form="repRange"] .btn');
  await page.waitForFunction(() => document.querySelector('[data-k="n"] .kpi-value').textContent.trim() === '1');
  expect(await kv('solved') === '0%' && await save() === '0kr', 'egen period: ett nej och ingen besparing');
  /* Antagandena ändras och sparas. */
  await page.click('[data-act="repDays"][data-n="30"]');
  await page.waitForSelector('#raMin');
  await page.fill('#raMin', '30');
  await page.fill('#raCost', '600');
  await page.click('[data-form="repAssume"] .btn');
  await page.waitForFunction(() => document.querySelector('.rep-big').textContent.replace(/\s/g, '') === '1200kr');
  const st = await page.evaluate(() => window.__mockDocs.get('settings/app'));
  expect(st.mtMinutes === 30 && st.hourCost === 600, 'antagandena sparas: ' + JSON.stringify(st));
  expect((await txt(page, '.rep-formula')).replace(/\s+/g, ' ').includes('× 30 min × 600 kr/h'), 'formeln visar de nya antagandena');
  await ctx.close();
});

await test('rapport-export', async () => {
  const { ctx, page } = await open(browser, { hash: '#hem' });
  await asAdmin(page);
  /* Exempeldatan: 30 dagar visar samma antal frågor som Översikten, och längre perioder har fler. */
  await go(page, '#oversikt');
  await page.waitForSelector('.kpis');
  const overview = (await txt(page, '.kpi-value >> nth=0')).replace(/\D/g, '');
  await go(page, '#rapport');
  await page.click('[data-act="repDays"][data-n="30"]');
  await page.waitForSelector('[data-rchart] svg');
  const n30 = (await txt(page, '[data-k="n"] .kpi-value')).replace(/\D/g, '');
  expect(n30 === overview, `30 dagar som Översikten: ${n30} och ${overview}`);
  await page.click('[data-act="repDays"][data-n="90"]');
  await page.waitForSelector('[data-rchart] svg');
  expect(Number((await txt(page, '[data-k="n"] .kpi-value')).replace(/\D/g, '')) > Number(n30), '90 dagar har fler frågor');
  expect(await page.locator('[data-rchart] .hit').count() === 13, '13 veckostaplar');
  await page.screenshot({ path: SHOTS + '/53-rapport-90.png', fullPage: true });
  /* PDF på en sida med besparingen och antagandena. */
  const saving = (await txt(page, '.rep-big')).replace(/\D/g, '');
  await page.click('[data-act="repPdf"]');
  for (let i = 0; i < 80 && !saved.size; i++) await page.waitForTimeout(100);
  const [file, bytes] = [...saved][0] || [];
  expect(/rderapport.*\.pdf$/.test(file || ''), 'PDF:en sparas: ' + file);
  const pdf = await PDFDocument.load(bytes), text = bytes.toString('latin1');
  expect(pdf.getPageCount() === 1, 'PDF:en är en sida: ' + pdf.getPageCount());
  expect(text.includes('Uppskattad besparing') && text.replace(/\s/g, '').includes(saving + 'kr') && text.includes('20 minuter per MT-') && text.includes('450 kr per timme'), 'PDF:en har besparingen och antagandena');
  expect(!/diagnos|behandling|beslutsstöd/i.test(text), 'inga förbjudna ord i PDF:en');
  await ctx.close();
  /* Mörkt tema och mobil. */
  const dark = await open(browser, { hash: '#hem', theme: 'dark' });
  await asAdmin(dark.page);
  await go(dark.page, '#rapport');
  await dark.page.waitForSelector('[data-rchart] svg');
  await dark.page.screenshot({ path: SHOTS + '/54-rapport-morkt.png' });
  await dark.ctx.close();
  const mob = await open(browser, { hash: '#rapport', viewport: { width: 390, height: 844 } });
  await mob.page.click('#view [data-act="role"][data-role="admin"]');
  await mob.page.waitForSelector('[data-rchart] svg');
  expect(await mob.page.evaluate(() => document.querySelector('#main').scrollWidth <= document.querySelector('#main').clientWidth + 1), 'ingen sidledsrullning på mobil');
  await mob.page.screenshot({ path: SHOTS + '/55-rapport-mobil.png' });
  await mob.ctx.close();
});

/* ----- Fotografera displayen ----- */
const photoPng = page => page.screenshot({ clip: { x: 0, y: 0, width: 640, height: 400 } });
const readPhoto = async (page, input, png) => {
  await page.setInputFiles(input, { name: 'foto.png', mimeType: 'image/png', buffer: png });
  await page.waitForSelector('[data-frame] canvas');
  await page.click('[data-act="photoRead"]');
};
await test('foto-larm', async () => {
  const { ctx, page } = await open(browser, { hash: '#larm' });
  const png = await photoPng(page);
  await page.click('#view [data-act="photo"]');
  await page.waitForSelector('.photo-remind');
  expect(await txt(page, '.photo-remind strong') === 'Se till att inga patientuppgifter syns i bilden.', 'påminnelsen visas innan fotot tas');
  expect(await page.getAttribute('#phCam', 'capture') === 'environment' && (await page.getAttribute('#phCam', 'accept')).startsWith('image/'), 'Ta foto öppnar kameran');
  await page.waitForTimeout(250);
  await page.screenshot({ path: SHOTS + '/56-foto-start.png' });
  await readPhoto(page, '#phCam', png);
  await page.waitForSelector('[data-ph-match] .filecard');
  /* AI:n får en bild och fotoprompten, som bara frågar efter de fyra fälten. */
  const call = await page.evaluate(() => { const c = window.__aiCalls[window.__aiCalls.length - 1]; return { images: c.images, input: String(c.input) }; });
  expect(call.images === 1 && call.input.startsWith('FOTO AV APPARAT') && call.input.includes('Läs inte av mätvärden') && call.input.includes('"patientuppgifter"'), 'en bild skickas med fotoprompten');
  /* Det som lästes av visas i fält som går att rätta, och apparaten hittas. */
  expect(await page.inputValue('#phMaker') === 'Demovia Medical' && await page.inputValue('#phModel') === 'Flow 300' && await page.inputValue('#phCode') === 'E-23' && await page.inputValue('#phText') === 'OCKLUSION NEDSTRÖMS', 'det som lästes av visas');
  expect((await txt(page, '[data-ph-match]')).includes('Infusionspump Flow 300') && (await txt(page, '[data-ph-foot] .btn-primary')).includes('Slå upp E-23'), 'apparaten hittas och larmet kan slås upp');
  expect(!/diagnos|behandling|beslutsstöd/i.test(await txt(page, '.modal')), 'inga förbjudna ord');
  await page.screenshot({ path: SHOTS + '/57-foto-avlast.png' });
  /* Rättning: en modell som inte finns ger förslag, och rätt modell hittar apparaten igen. */
  await page.fill('#phModel', 'Flow 900');
  await page.waitForFunction(() => /finns inte i biblioteket/.test(document.querySelector('[data-ph-match]').textContent));
  expect((await txt(page, '[data-ph-match]')).includes('Kanske') && await page.locator('#phPick').count() === 1, 'förslag och eget val när modellen inte finns');
  await page.fill('#phModel', 'Flow 300');
  await page.waitForFunction(() => /Hittad i biblioteket/.test(document.querySelector('[data-ph-match]').textContent));
  /* Larmläget öppnas med koden och apparaten ifyllda. */
  await page.click('[data-ph-foot] [data-go="alarm"]');
  await page.waitForSelector('#alOut .solved');
  expect(await page.inputValue('#alCode') === 'E-23' && await page.inputValue('#alScope') === 'flow300', 'larmläget öppnas med koden ifylld');
  expect((await txt(page, '#alOut')).includes('OCKLUSION NEDSTRÖMS'), 'larmet slås upp');
  /* Bilden och avläsningen sparas inte. */
  expect(await page.locator('.modal').count() === 0 && await page.locator('canvas').count() === 0, 'dialogen och bilden är borta');
  const stored = await page.evaluate(() => JSON.stringify([...window.__mockDocs]) + JSON.stringify({ ...localStorage }) + JSON.stringify({ ...sessionStorage }));
  expect(!/data:image|image\/jpeg|base64|Demovia|OCKLUSION/.test(stored), 'varken bild eller avläsning sparas');
  await ctx.close();
});

await test('foto-chatt-pnr', async () => {
  const { ctx, page } = await open(browser, { hash: '#fraga' });
  const png = await photoPng(page);
  expect(await page.locator('.composer [data-act="photo"]').count() === 1, 'kameraknapp i chatten');
  await page.click('.composer [data-act="photo"]');
  await page.waitForSelector('.photo-remind');
  /* Personnummer i avläsningen: allt stoppas och inget av det som lästes av visas. */
  await page.evaluate(() => { window.__MOCK_OPTS.photo = { tillverkare: 'Exempla Care', modell: 'Vista M5', kod: 'T-112', larmtext: 'PAT 19121212-1212', patientuppgifter: false }; });
  await readPhoto(page, '#phFile', png);
  await page.waitForSelector('.modal .notice.crit');
  let t = await txt(page, '.modal');
  expect(t.includes('personnummer') && !t.includes('1212') && !t.includes('Vista') && !(await page.locator('#phMaker').count()), 'personnummer i avläsningen: avbryts utan att visas');
  await page.screenshot({ path: SHOTS + '/58-foto-personnummer.png' });
  /* Modellen markerar patientuppgifter utan att skriva av dem. */
  await page.evaluate(() => { window.__MOCK_OPTS.photo = { tillverkare: 'Exempla Care', modell: 'Vista M5', kod: '', larmtext: '', patientuppgifter: true }; });
  await page.click('[data-act="photoAgain"]');
  await readPhoto(page, '#phFile', png);
  await page.waitForSelector('.modal .notice.crit');
  expect(!(await txt(page, '.modal')).includes('Vista'), 'markerade patientuppgifter stoppar avläsningen');
  /* Ett personnummer som skrivs i ett fält spärrar knapparna. Exempelbilderna går inte via AI:n. */
  const calls = await page.evaluate(() => window.__aiCalls.length);
  await page.click('[data-act="photoAgain"]');
  await page.click('[data-act="photoDemo"][data-id="larm"]');
  await page.click('[data-act="photoRead"]');
  await page.waitForSelector('[data-ph-match] .filecard');
  expect(await page.evaluate(() => window.__aiCalls.length) === calls, 'exempelbilden anropar inte AI:n');
  await page.fill('#phText', 'Patient 19121212-1212');
  await page.waitForFunction(() => /Ta bort personnumret/.test(document.querySelector('[data-ph-match]').textContent));
  expect(!(await page.locator('[data-ph-foot] [data-act="photoGo"]').count()), 'personnummer i fälten: inget kan öppnas');
  /* Apparat som saknas: personen väljer själv. */
  await page.click('[data-act="photoAgain"]');
  await page.click('[data-act="photoDemo"][data-id="okand"]');
  await page.click('[data-act="photoRead"]');
  await page.waitForSelector('#phPick');
  expect((await txt(page, '[data-ph-match]')).includes('finns inte i biblioteket'), 'apparaten finns inte: det sägs');
  await page.selectOption('#phPick', 'vistam5');
  await page.waitForSelector('[data-ph-match] .filecard');
  await page.click('[data-ph-foot] [data-go="device"]');
  await page.waitForFunction(() => location.hash === '#enhet-vistam5');
  /* Typskylt utan larmkod: apparaten öppnas. */
  await go(page, '#fraga');
  await page.click('.composer [data-act="photo"]');
  await page.click('[data-act="photoDemo"][data-id="skylt"]');
  await page.click('[data-act="photoRead"]');
  await page.waitForSelector('[data-ph-match] .filecard');
  expect((await txt(page, '[data-ph-foot] .btn-primary')).includes('Öppna Sugenhet Vac 20'), 'utan larmkod öppnas apparaten');
  await page.click('[data-ph-foot] .btn-primary');
  await page.waitForFunction(() => location.hash === '#enhet-vac20');
  await ctx.close();
  /* Utan AI: exempelbilderna fungerar men egna bilder går inte att läsa av. */
  const b = await open(browser, { hash: '#larm', mock: { noAI: true } });
  await b.page.click('#view [data-act="photo"]');
  await b.page.waitForSelector('.photo-remind');
  expect(!(await b.page.locator('#phCam').count()) && (await txt(b.page, '.modal')).includes('Det krävs AI för att läsa av egna bilder.'), 'utan AI: ingen kamera men exempelbilder');
  await b.page.click('[data-act="photoDemo"][data-id="larm"]');
  await b.page.click('[data-act="photoRead"]');
  await b.page.click('[data-ph-foot] [data-go="alarm"]');
  await b.page.waitForSelector('#alOut .solved');
  expect(await b.page.inputValue('#alCode') === 'E-23', 'exempelbilden öppnar larmläget utan AI');
  await b.ctx.close();
  /* Utan AI och utan exempeldata finns ingen kameraknapp. */
  const c = await open(browser, { hash: '#larm', mock: { noAI: true, seed: { 'settings/app': { demoMode: false } } } });
  expect(!(await c.page.locator('[data-act="photo"]').count()), 'ingen kameraknapp utan AI och exempeldata');
  await c.ctx.close();
});

await test('foto-fristaende', async () => {
  const reqs = [];
  const api = async route => {
    const r = route.request();
    if (r.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: CORS });
    reqs.push(r.postDataJSON());
    const out = { tillverkare: 'Modellia Medical', modell: 'Vac 20', kod: 'F5', larmtext: '', patientuppgifter: false };
    return route.fulfill({ status: 200, headers: { ...CORS, 'content-type': 'text/event-stream' }, body: sse(JSON.stringify(out)) });
  };
  const ctx = await browser.newContext({ locale: 'sv-SE', viewport: { width: 1280, height: 860 }, deviceScaleFactor: 1 });
  const { page } = await open(browser, { noClaude: true, hash: '#larm', api, ctx });
  await page.click('#banner [data-act="apiKey"]');
  await page.fill('#akKey', 'sk-ant-test-0000000000000000');
  await page.click('.modal .btn-primary');
  await page.waitForTimeout(150);
  const png = await photoPng(page);
  await page.click('#view [data-act="photo"]');
  await readPhoto(page, '#phCam', png);
  await page.waitForSelector('[data-ph-match] .filecard', { timeout: 8000 });
  const req = reqs.find(b => b.messages[0].content.some(c => c.type === 'image')), img = req && req.messages[0].content.find(c => c.type === 'image');
  expect(img && img.source.type === 'base64' && img.source.media_type === 'image/jpeg' && img.source.data.startsWith('/9j/'), 'bilden skickas som JPEG till Anthropic API');
  expect(req.messages[0].content.filter(c => c.type === 'text').map(c => c.text).join('').startsWith('FOTO AV APPARAT'), 'med fotoprompten');
  expect((await txt(page, '[data-ph-match]')).includes('Sugenhet Vac 20'), 'svaret från API:t matchas mot biblioteket');
  await page.click('[data-ph-foot] [data-go="alarm"]');
  await page.waitForSelector('#alOut .solved');
  expect(await page.inputValue('#alCode') === 'F5' && await page.inputValue('#alScope') === 'vac20', 'larmläget öppnas med F5 för Vac 20');
  await ctx.close();
});

/* Felanmälan: förifylld efter nej och efter "Det står inte i manualen", personnummerspärr och Akut med telefon. */
const savedTickets = page => page.evaluate(() => [...window.__mockDocs].filter(([k]) => k.startsWith('reports/')).map(([k, v]) => ({ ...v, id: k.slice(8) })));
const tickedTried = page => page.$$eval('[data-form="report"] input[name="tried"]', l => l.map(i => (i.checked ? '+ ' : '- ') + i.value));
/* Skärmbild utan meddelanden ovanpå och efter att dialogen har tonats in. */
const cleanShot = async (page, name) => { await page.evaluate(() => document.querySelectorAll('.toast').forEach(t => t.remove())); await page.waitForTimeout(300); await page.screenshot({ path: SHOTS + '/' + name }); };
await test('felanmalan-skapa', async () => {
  const { ctx, page } = await open(browser, { hash: '#enhet-flow300' });
  /* Nej på "Löste det problemet?": enheten, numret, avdelningen och det personen redan har gjort är ifyllt. */
  await page.fill('.composer textarea', 'Hur länge räcker batteriet?');
  await page.keyboard.press('Enter');
  await page.waitForSelector('.msg-a .solved [data-v="-1"]');
  await page.click('.msg-a .solved [data-v="-1"]');
  await page.click('.msg-a [data-act="solvedReport"]');
  await page.waitForSelector('[data-form="report"]');
  expect((await txt(page, '[data-form="report"] .filecard')).includes('Infusionspump Flow 300'), 'enheten är vald');
  expect(await page.inputValue('#rpSerial') === 'MT-10482' && await page.inputValue('#rpDept') === 'Avdelning 24', 'inventarienummer och avdelning från enheten');
  expect(await page.inputValue('#rpWhat') === 'Hur länge räcker batteriet?' && await page.inputValue('#rpCode') === '', 'beskrivningen är personens fråga');
  const tried = await tickedTried(page);
  expect(tried.length === 1 && /^\+ Läst i manualen, sida \d+: "Hur länge räcker batteriet\?"\. Löste inte problemet\.$/.test(tried[0]), 'det personen redan har gjort är förkryssat: ' + JSON.stringify(tried));
  expect(await page.$eval('input[name="urgency"]:checked', i => i.value) === 'today', 'Behövs idag är förvalt');
  expect(/^Vid akuta fel: ring .+ på /.test(await txt(page, '.tk-acute')), 'hänvisning till telefon för akuta fel: ' + await txt(page, '.tk-acute'));
  await page.click('label.tk-opt.u-acute');
  await page.waitForSelector('.tk-acute .notice.crit');
  expect(/Akut fel: ring .+ nu/.test(await txt(page, '.tk-acute .notice.crit')) && await page.locator('.tk-acute a[href^="tel:"]').count() === 1, 'Akut: ring nu, med telefonlänk');
  await page.waitForTimeout(150);
  expect(await page.evaluate(() => { const n = document.querySelector('.tk-acute .notice').getBoundingClientRect(), f = document.querySelector('.modal-f').getBoundingClientRect(); return n.bottom <= f.top; }), 'rutan om att ringa syns ovanför dialogens knappar');
  await cleanShot(page, '59-felanmalan-akut.png');
  /* Personnummer i ett fritextfält stoppar ärendet. */
  await page.fill('#rpMore', 'Patient 19121212-1212');
  await page.click('[data-form="report"] .btn-primary');
  await page.locator('.toast.crit', { hasText: 'personnummer' }).waitFor();
  expect(await page.locator('[data-form="report"]').count() === 1 && !(await savedTickets(page)).length, 'personnummer stoppar felanmälan');
  await page.fill('#rpMore', 'Laddat pumpen i en timme');
  await page.check('#rpOos');
  await page.click('[data-form="report"] .btn-primary');
  await page.waitForSelector('.modal textarea[readonly]');
  const [t] = await savedTickets(page);
  expect(t && t.deviceId === 'flow300' && t.serial === 'MT-10482' && t.dept === 'Avdelning 24' && t.code === '' && t.urgency === 'acute' && t.status === 'new' && t.source === 'nej' && t.outOfService === true && t.createdAt > 0,
    'ärendet sparas med alla fält: ' + JSON.stringify(t));
  expect(t.what === 'Hur länge räcker batteriet?' && t.tried.length === 2 && t.tried[1] === 'Laddat pumpen i en timme', 'beskrivning och redan provat sparas');
  const conf = await txt(page, '.modal .modal-b'), ref = await txt(page, '.modal .modal-b strong.num');
  expect(/^FA-\d{6}$/.test(ref) && conf.includes(`Ärende ${ref} finns nu i MT:s ärendekö`) && /Akut: ring .+ nu/.test(conf), 'bekräftelse med ärendenummer och uppmaning att ringa');
  const sum = await page.inputValue('.modal textarea[readonly]');
  expect(sum.includes('Brådska: Akut') && sum.includes('Tagen ur drift: Ja') && sum.includes('- Laddat pumpen i en timme') && !sum.includes('19121212'), 'sammanfattningen');
  expect(!(await page.locator('#tkMailLink').count()), 'bara i appen: ingen e-postlänk');
  await cleanShot(page, '60-felanmalan-sparad.png');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(150);
  const head = (await txt(page, '#devHead')).replace(/\s+/g, ' ');
  expect(head.includes('Öppen felanmälan sedan') && head.includes('Status hos MT: Ny. Brådska: akut.') && head.includes('Enheten är tagen ur drift.'), 'enhetens sida visar ärendet: ' + head);
  /* "Det står inte i manualen": knappen på MT-kortet, med hela konversationen som redan provat. */
  await page.fill('.composer textarea', 'Hur byter jag säkring?');
  await page.keyboard.press('Enter');
  await page.waitForSelector('.a-status.saknas');
  await page.locator('.msg-a').filter({ has: page.locator('.a-status.saknas') }).locator('[data-act="report"]').click();
  await page.waitForSelector('[data-form="report"]');
  expect(await page.getAttribute('[data-form="report"]', 'data-source') === 'saknas' && await page.inputValue('#rpWhat') === 'Hur byter jag säkring?', 'underlaget är frågan som manualen inte besvarar');
  const tried2 = await tickedTried(page);
  expect(tried2.length === 2 && tried2[0].startsWith('+ Läst i manualen, sida') && tried2[1] === '+ Frågat Cleamu: "Hur byter jag säkring?". Det står inte i manualen.', 'konversationen fram till svaret: ' + JSON.stringify(tried2));
  await page.keyboard.press('Escape');
  /* Larmkod som inte finns i manualen. */
  await go(page, '#larm');
  await page.selectOption('#alScope', 'flow300');
  await page.fill('#alCode', 'Q-77');
  await page.click('.alarm-form .btn-primary');
  await page.waitForSelector('#alOut .a-status.saknas');
  await page.click('#alOut [data-act="report"]');
  await page.waitForSelector('[data-form="report"]');
  expect(await page.inputValue('#rpCode') === 'Q-77' && await page.inputValue('#rpWhat') === 'Larm Q-77. Koden finns inte i manualen.', 'kod och beskrivning från larmuppslaget');
  expect(JSON.stringify(await tickedTried(page)) === JSON.stringify(['+ Slagit upp larmkod Q-77 i Cleamu.']), 'uppslaget är förkryssat');
  await page.fill('#rpDept', '');
  await page.click('[data-form="report"] .btn-primary');
  await page.waitForTimeout(200);
  expect(await page.locator('[data-form="report"]').count() === 1 && (await savedTickets(page)).length === 1, 'avdelningen är obligatorisk');
  await ctx.close();
});

/* Ärendekön: räknare, sortering, filter, statusbyte med tidslinje och kommentarer med personnummerspärr. */
await test('felanmalan-ko', async () => {
  const { ctx, page } = await open(browser, { hash: '#hem' });
  expect(!(await page.locator('#nav a[href="#arenden"]').count()), 'personalen ser inte ärendekön');
  await asAdmin(page);
  expect((await txt(page, '#nav a[href="#arenden"] .count')) === '3', 'tre nya ärenden i menyn');
  expect((await txt(page, '.todo a[href="#arenden"]')).replace(/\s+/g, '') === '3nyafelanmälningar', 'att göra på startsidan');
  await go(page, '#arenden');
  await page.waitForSelector('.tk-row');
  const tabs = async () => (await txt(page, '#tkTabs')).replace(/\s+/g, '');
  expect(await tabs() === 'Öppna6Ny3Pågår3Klar4Alla10', 'flikarna räknar ärendena: ' + await tabs());
  const rows = () => page.$$eval('#tkList .tk-row', l => l.map(r => r.dataset.id));
  const urg = await page.$$eval('#tkList .tk-row', l => l.map(r => ['u-acute', 'u-today', 'u-later'].findIndex(c => r.classList.contains(c))));
  expect(urg.length === 6 && urg.every((u, i) => !i || urg[i - 1] <= u) && (await rows())[0] === 'r-vac-1', 'akuta ärenden först: ' + (await rows()).join());
  await cleanShot(page, '61-arendeko.png');
  await page.selectOption('#tkUrg', 'acute');
  expect((await rows()).join() === 'r-vac-1,r-aer-2', 'filter på brådska');
  await page.selectOption('#tkUrg', '');
  await page.selectOption('#tkDept', 'IVA');
  expect((await rows()).length === 4 && await tabs() === 'Öppna4Ny2Pågår2Klar0Alla4', 'filter på avdelning: ' + await tabs());
  await page.selectOption('#tkDev', 'aer5');
  expect((await rows()).sort().join() === 'r-aer-1,r-aer-2', 'filter på enhet');
  await page.selectOption('#tkDept', '');
  await page.selectOption('#tkDev', '');
  await page.fill('#tkSearch', 'fotpedal');
  await page.waitForTimeout(100);
  expect((await rows()).join() === 'r-arc-1', 'sökning i beskrivningen');
  await page.fill('#tkSearch', 'lånepump');
  await page.waitForTimeout(100);
  expect(!(await rows()).length && (await txt(page, '#tkList')).includes('Inga ärenden matchar filtret.'), 'kommentarerna söks också, men ärendet är klart');
  await page.click('[data-act="tkTab"][data-tab="done"]');
  expect((await rows()).join() === 'r-flow-1', 'klart ärende hittas under Klar');
  await page.fill('#tkSearch', 'finns inte');
  await page.waitForTimeout(100);
  await page.click('#tkList [data-act="tkClear"]');
  expect((await rows()).length === 10 && await page.inputValue('#tkSearch') === '', 'Visa alla ärenden nollställer filtret');
  await page.click('[data-act="tkTab"][data-tab="open"]');
  /* Statusbyte och kommentarer i ett ärende. */
  await page.click('.tk-row[data-id="r-vista-3"]');
  await page.waitForSelector('.modal .tk-status');
  expect((await txt(page, '.modal .tk-status .is-on')) === 'Ny' && (await txt(page, '.modal .tk-kv')).includes('MT-20977'), 'ärendet öppnas med status Ny');
  await page.click('.modal [data-act="ticketSet"][data-v="doing"]');
  await page.waitForSelector('.modal [data-act="ticketSet"][data-v="doing"][aria-pressed="true"]');
  expect(await page.evaluate(() => document.activeElement.dataset.v) === 'doing', 'fokus stannar på statusknappen');
  await page.fill('#tkNote', 'Ring patienten 19121212-1212');
  await page.click('.tk-add .btn');
  await page.locator('.toast.crit', { hasText: 'personnummer' }).waitFor();
  await page.fill('#tkNote', 'Fästet dras åt i morgon förmiddag.');
  await page.click('.tk-add .btn');
  await page.waitForFunction(() => document.querySelector('.modal .tk-log').innerText.includes('Fästet dras åt'));
  await page.waitForFunction(() => document.activeElement.id === 'tkNote'); /* fokus går tillbaka när kommentaren är sparad */
  expect(await page.inputValue('#tkNote') === '', 'fältet töms');
  await page.click('.modal [data-act="ticketSet"][data-v="done"]');
  await page.waitForSelector('.modal [data-act="ticketSet"][data-v="done"][aria-pressed="true"]');
  const log = await page.$$eval('.modal .tk-log li', l => l.map(x => x.innerText.replace(/\s+/g, ' ')));
  expect(log.length === 4 && log[0].endsWith('Felanmälan skapad.') && log[1].endsWith('Status ändrad till Pågår.') && log[2].endsWith('Fästet dras åt i morgon förmiddag.') && log[3].endsWith('Status ändrad till Klar.'), 'tidslinjen: ' + JSON.stringify(log));
  const doc = await page.evaluate(() => window.__mockDocs.get('reports/r-vista-3'));
  const cs = Object.values(doc.comments || {});
  expect(doc.status === 'done' && doc.updatedAt > 0 && cs.filter(c => c.status).length === 2 && cs.filter(c => c.text).length === 1 && !JSON.stringify(doc).includes('19121212'), 'status och kommentarer sparas, inte personnumret: ' + JSON.stringify(doc));
  await cleanShot(page, '62-arende.png');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(150);
  expect(await tabs() === 'Öppna5Ny2Pågår3Klar5Alla10' && !(await rows()).includes('r-vista-3'), 'kön uppdateras: ' + await tabs());
  /* Ett pågående ärende syns på enheten, och värderapporten räknar ärendena. */
  await go(page, '#enhet-vistam5');
  expect((await txt(page, '#devHead')).replace(/\s+/g, ' ').includes('Status hos MT: Pågår. Brådska: behövs idag. Felkod T-205.'), 'enhetens sida visar det pågående ärendet');
  await go(page, '#rapport');
  await page.waitForSelector('[data-k="tickets"] .kpi-value');
  expect((await txt(page, '[data-k="tickets"] .kpi-value')) === '10' && (await txt(page, '[data-k="tickets"]')).includes('2 nya, 3 pågår, 5 klara') && await page.getAttribute('[data-k="tickets"]', 'href') === '#arenden', 'värderapporten räknar ärendena och länkar till kön');
  await go(page, '#hem');
  expect((await txt(page, '#nav a[href="#arenden"] .count')) === '2', 'två nya kvar i menyn');
  await ctx.close();
  /* Mobil och mörkt läge: kön och ett ärende utan sidledsrullning. */
  const mob = await open(browser, { hash: '#arenden', viewport: { width: 390, height: 844 }, theme: 'dark' });
  await mob.page.click('#view [data-act="role"][data-role="admin"]');
  await mob.page.waitForSelector('.tk-row');
  expect(await mob.page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'ingen sidledsrullning i kön');
  await mob.page.click('.tk-row[data-id="r-aer-2"]');
  await mob.page.waitForSelector('.modal .tk-log');
  expect((await txt(mob.page, '.modal .tk-log')).includes('MT-jouren på plats'), 'exempelärendets kommentarer visas');
  expect(await mob.page.evaluate(() => { const m = document.querySelector('.modal'); return m.scrollWidth <= m.clientWidth + 1; }), 'ärendet får plats i bredd');
  await cleanShot(mob.page, '63-arende-mobil.png');
  await mob.ctx.close();
});

/* Utskick via e-post: adress per avdelning, kontroll av adresserna och mailto-länken med ämnesrad och text. */
await test('felanmalan-epost', async () => {
  const { ctx, page } = await open(browser, { hash: '#hem' });
  await asAdmin(page);
  await go(page, '#arenden');
  expect((await txt(page, '#tkMode')).includes('bara i appen'), 'standard: bara i appen');
  await page.click('#tkMode [data-act="tkSettings"]');
  await page.waitForFunction(() => location.hash === '#installningar' && document.activeElement && document.activeElement.name === 'ticketMode');
  const ds = await page.$$eval('#tkSettings input[data-dept]', l => l.map(i => i.dataset.dept));
  expect(ds.join() === 'Akutmottagning,Avdelning 24,IVA,Operation', 'en adress per avdelning: ' + ds.join());
  /* Väntar på ett nytt meddelande, inte på ett äldre med samma text som fortfarande syns. */
  const save = async msg => {
    await page.$$eval('.toast', l => l.forEach(t => { t.dataset.seen = '1'; }));
    await page.click('#tkSettings .btn-primary');
    await page.waitForFunction(m => [...document.querySelectorAll('.toast')].some(t => !t.dataset.seen && t.textContent.includes(m)), msg);
  };
  await page.check('#tkSettings input[name="ticketMode"][value="mail"]');
  await save('Lägg in minst en e-postadress till MT först.');
  await page.fill('#tkSettings input[data-dept="Avdelning 24"]', 'fel adress');
  await save('"fel adress" ser inte ut som en e-postadress.');
  await page.fill('#tkSettings input[data-dept="Avdelning 24"]', 'mt.avd24@demosjukhuset.example');
  await save('Utskicket är sparat.');
  let st = await page.evaluate(() => window.__mockDocs.get('settings/app'));
  expect(st.ticketMode === 'mail' && st.ticketMailDefault === '' && JSON.stringify(st.ticketMail) === '[{"dept":"Avdelning 24","to":"mt.avd24@demosjukhuset.example"}]', 'inställningen sparas: ' + JSON.stringify(st));
  /* Knappen Anmäl till MT på enhetens sida, och e-postlänken till avdelningens adress. */
  await go(page, '#enhet-flow300');
  await page.click('#devHead [data-act="ticketNew"]');
  await page.waitForSelector('[data-form="report"]');
  expect(await page.getAttribute('[data-form="report"]', 'data-source') === 'knapp' && !(await page.locator('[data-form="report"] input[name="tried"]').count()), 'knappen utan tidigare konversation');
  await page.fill('#rpCode', 'e-94');
  await page.fill('#rpWhat', 'Displayen flimrar efter självtestet.');
  await page.click('[data-form="report"] .btn-primary');
  await page.waitForSelector('#tkMailLink');
  const ref = await txt(page, '.modal .modal-b strong.num'), href = await page.getAttribute('#tkMailLink', 'href');
  const [to, query] = href.slice(7).split('?'), part = k => decodeURIComponent(query.match(new RegExp(k + '=([^&]+)'))[1]);
  expect(href.startsWith('mailto:') && to === 'mt.avd24@demosjukhuset.example' && await page.getAttribute('#tkMailLink', 'target') === '_blank', 'länk till avdelningens adress: ' + to);
  expect(part('subject') === `Felanmälan ${ref}: Infusionspump Flow 300 E-94, Avdelning 24, behövs idag`, 'ämnesraden: ' + part('subject'));
  const body = part('body');
  expect(body.startsWith(`Felanmälan till MT, ärende ${ref}\r\n`) && body.includes('\r\nBeskrivning:\r\nDisplayen flimrar efter självtestet.\r\n') && body.includes('Avdelning: Avdelning 24') && body.endsWith('Ärenden ska inte innehålla patientuppgifter.'), 'texten: ' + JSON.stringify(body.slice(0, 160)));
  await cleanShot(page, '64-felanmalan-epost.png');
  await page.keyboard.press('Escape');
  /* Avdelning utan adress och utan standardadress: ärendet sparas ändå, med en förklaring. */
  await go(page, '#enhet-vac20');
  await page.click('#devHead [data-act="ticketNew"]');
  await page.fill('#rpWhat', 'Slangen läcker vid kopplingen.');
  await page.click('[data-form="report"] .btn-primary');
  await page.waitForSelector('.modal .notice.warn');
  expect((await txt(page, '.modal .notice.warn')).includes('Ingen e-postadress till MT är inlagd för Akutmottagning.') && !(await page.locator('#tkMailLink').count()) && (await savedTickets(page)).length === 2, 'ingen adress: förklaring, och ärendet är sparat');
  await page.keyboard.press('Escape');
  /* Standardadressen gäller avdelningar utan egen adress, också i ärendekön. */
  await go(page, '#installningar');
  await page.fill('#tkMailDef', 'mt@demosjukhuset.example, mt-jour@demosjukhuset.example');
  await save('Utskicket är sparat.');
  await go(page, '#arenden');
  expect((await txt(page, '#tkMode')).includes('i appen och via e-post'), 'kön visar utskicket');
  await page.click('.tk-row[data-id="r-vac-1"]');
  await page.waitForSelector('.modal #tkMailOut');
  expect((await page.getAttribute('#tkMailOut', 'href')).startsWith('mailto:mt@demosjukhuset.example,mt-jour@demosjukhuset.example?subject=Felanm%C3%A4lan%20FA-'), 'ärendet i kön kan skickas till standardadresserna');
  await page.keyboard.press('Escape');
  /* Tillbaka till bara i appen. */
  await go(page, '#installningar');
  await page.check('#tkSettings input[name="ticketMode"][value="app"]');
  await save('Utskicket är sparat.');
  await page.waitForFunction(() => window.__mockDocs.get('settings/app').ticketMode === 'app');
  st = await page.evaluate(() => window.__mockDocs.get('settings/app'));
  expect(st.ticketMode === 'app' && st.ticketMailDefault.startsWith('mt@'), 'adresserna sparas även när utskicket stängs av');
  await go(page, '#arenden');
  await page.click('.tk-row[data-id="r-vac-1"]');
  await page.waitForSelector('.modal .tk-status');
  expect(!(await page.locator('#tkMailOut').count()), 'bara i appen: ingen e-postknapp i ärendet');
  await ctx.close();
});

/* ----- Fel som hittades vid dubbelkollen av steg 1 till 5. Ett test för varje fel. ----- */
const focusOn = page => page.evaluate(() => { const a = document.activeElement; return a.id || a.dataset.act || a.dataset.id || a.tagName; });
/* Fyller i felanmälan på enhetens sida. */
const newTicket = async (page, dev, fields) => {
  await go(page, '#enhet-' + dev);
  await page.click('#devHead [data-act="ticketNew"]');
  await page.waitForSelector('[data-form="report"]');
  for (const [k, v] of Object.entries(fields)) await page.fill('#' + k, v);
};

/* Exempeldatans tider räknas om från i dag. Det som har gjorts med exempelapparaterna ska ändå gälla en annan dag. */
await test('nasta-dag', async () => {
  const { ctx, page } = await open(browser, { hash: '#kurs-flow300' });
  await takeCourse(page, 'c-flow300', () => true);
  await page.fill('#kcName', 'Testa Testsson');
  await page.fill('#kcDept', 'iva');
  await page.click('[data-form="kCert"] .btn-primary');
  await page.waitForSelector('[data-act="certPdf"]');
  expect((await txt(page, '#kHead')).startsWith('Kompetensintyget är sparat') && (await txt(page, '#kHead')).includes('Testa Testsson, IVA.'), 'intyget är sparat, och avdelningen får den stavning som redan används: ' + await txt(page, '#kHead'));
  /* Snabbkortet för en exempelapparat kan skapas om och godkännas. */
  await asAdmin(page);
  await go(page, '#enhet-vac20');
  await page.click('[data-tab="kort"]');
  await page.click('[data-act="cardMake"]');
  await page.waitForSelector('[data-act="cardApprove"]', { timeout: 8000 });
  await page.click('[data-act="cardApprove"]');
  await page.waitForFunction(() => (((window.__mockDocs.get('manuals/m-vac20') || {}).card) || {}).status === 'approved');
  await go(page, '#kursadmin-arc200');
  await page.click('.kactions [data-act="courseApprove"]');
  await page.waitForFunction(() => (window.__mockDocs.get('courses/c-arc200') || {}).status === 'approved');
  /* Ett exempelärende från i natt får en kommentar och blir klart. */
  await go(page, '#arenden');
  await page.click('.tk-row[data-id="r-vac-1"]');
  await page.fill('#tkNote', 'Fläkten är bytt.');
  await page.click('.tk-add .btn');
  await page.click('.modal [data-act="ticketSet"][data-v="done"]');
  await page.waitForSelector('.modal [data-act="ticketSet"][data-v="done"][aria-pressed="true"]');
  const log = p => p.$$eval('.modal .tk-log li', l => l.map(x => x.lastElementChild.innerText));
  const want = ['Felanmälan skapad.', 'Fläkten är bytt.', 'Status ändrad till Klar.'].join();
  expect((await log(page)).join() === want, 'tidslinjen samma dag: ' + await log(page));
  /* Ett exempelärende som redan har händelser: de ska stå kvar före den nya. */
  await closeModal(page);
  await page.click('[data-act="tkTab"][data-tab="doing"]');
  await page.click('.tk-row[data-id="r-aer-2"]');
  await page.click('.modal [data-act="ticketSet"][data-v="done"]');
  await page.waitForSelector('.modal [data-act="ticketSet"][data-v="done"][aria-pressed="true"]');
  const older = await log(page);
  expect(older.length === 4 && older[0] === 'Felanmälan skapad.' && older[1] === 'Status ändrad till Pågår.' && older[3] === 'Status ändrad till Klar.', 'tidslinjen med äldre händelser: ' + older);
  const seed = await allDocs(page);
  await ctx.close();
  for (const days of [1, 45]) {
    const { ctx: c2, page: p } = await open(browser, { hash: '#korkort', mock: { seed }, days });
    await asStaff(p);
    const mine = (await txt(p, '#kkMe')).replace(/\s+/g, ' ');
    expect(/Infusionspump Flow 300 Godkänd [^.]+, Rev D\. Giltigt till [^.]+\. Giltigt/.test(mine), `efter ${days} dagar gäller intyget: ${mine}`);
    await go(p, '#kurs-arc200');
    expect(await p.locator('[data-act="kStart"]').count() === 1, `efter ${days} dagar går den godkända kursen att göra`);
    await go(p, '#enhet-vac20');
    await p.click('[data-tab="kort"]');
    expect(await p.locator('[data-act="cardPdf"]:not(:disabled)').count() === 1 && !(await txt(p, '#devPanel')).includes('äldre manual'), `efter ${days} dagar gäller snabbkortet`);
    await asAdmin(p);
    await go(p, '#kompetens');
    await p.click('[data-act="kompTab"][data-tab="kurser"]');
    expect(!(await txt(p, '#kompBody')).includes('Ny manual'), `efter ${days} dagar är ingen kurs inaktuell`);
    await go(p, '#arenden');
    await p.click('[data-act="tkTab"][data-tab="done"]');
    await p.click('.tk-row[data-id="r-vac-1"]');
    expect((await log(p)).join() === want, `efter ${days} dagar står tidslinjen i rätt ordning: ${await log(p)}`);
    await closeModal(p);
    await p.click('.tk-row[data-id="r-aer-2"]');
    expect((await log(p)).join() === older.join(), `efter ${days} dagar står äldre händelser före den nya: ${await log(p)}`);
    await c2.close();
  }
});

/* Skrivningarna tar en stund, så att det andra klicket hinner komma före svaret. */
await test('dubbelklick', async () => {
  const { ctx, page } = await open(browser, { hash: '#hem', mock: { ack: 250 } });
  const n = async pre => Object.keys(await allDocs(page)).filter(k => k.startsWith(pre)).length;
  await newTicket(page, 'flow300', { rpWhat: 'Displayen är svart.' });
  await page.dblclick('[data-form="report"] .btn-primary');
  await page.waitForSelector('.modal textarea[readonly]');
  await page.waitForTimeout(400);
  expect(await n('reports/') === 1 && await page.locator('.modal').count() === 1, 'ett ärende: ' + await n('reports/'));
  await page.keyboard.press('Escape');
  await page.click('[data-tab="tips"]');
  await page.fill('textarea[name="text"]', 'Reservslangar ligger i förrådet.');
  await page.dblclick('form[data-form="tip"] .btn-primary');
  await page.waitForTimeout(500);
  expect(await n('tips/') === 1, 'ett tips: ' + await n('tips/'));
  await page.click('[data-tab="fraga"]');
  await page.fill('.composer textarea', 'Hur länge räcker batteriet?');
  await page.keyboard.press('Enter');
  await page.click('.msg-a [data-act="flag"]');
  await page.dblclick('[data-form="flag"] .btn-primary');
  await page.waitForTimeout(500);
  expect(await n('flags/') === 1, 'en flaggning: ' + await n('flags/'));
  /* Det personalen gör loggas utan person, och ärendet säger inte vem som anmälde. */
  const own = [...await auditOf(page, 'report'), ...await auditOf(page, 'flag')], [t] = await savedTickets(page);
  expect(own.length === 2 && own.every(e => e.by === ''), 'händelseloggen är utan person: ' + JSON.stringify(own));
  expect(Object.keys(t).sort().join() === 'code,createdAt,deviceId,dept,id,lang,outOfService,serial,source,status,tried,triedLang,updatedAt,urgency,what'.split(',').sort().join(), 'ärendet har inget fält för personen: ' + Object.keys(t).sort());
  await asAdmin(page);
  await go(page, '#kompetens');
  await page.click('[data-act="kompAdd"]');
  await page.fill('#kaName', 'Per Persson');
  await page.fill('#kaDept', 'IVA');
  await page.dblclick('[data-form="kompAdd"] .btn-primary');
  await page.waitForTimeout(500);
  expect(await n('staff/') === 1, 'en person: ' + await n('staff/'));
  await go(page, '#arenden');
  await page.click(`.tk-row[data-id="${t.id}"]`);
  await page.dblclick('.modal [data-act="ticketSet"][data-v="doing"]');
  await page.waitForTimeout(500);
  const marks = Object.values((await savedTickets(page))[0].comments);
  expect(marks.length === 1 && marks[0].status === 'doing' && marks[0].by === 'u_test1', 'ett statusbyte, med den ansvariga: ' + JSON.stringify(marks));
  await ctx.close();
});

/* Kursredigeraren visar det som är sparat, också när ändringen syns i databasen innan den är bekräftad. */
await test('kurs-redigera', async () => {
  const { ctx, page } = await open(browser, { hash: '#hem', mock: { ack: 200 } });
  const state = () => txt(page, '#kaState');
  await asAdmin(page);
  await go(page, '#kursadmin-arc200');
  await page.fill('#kq0', 'Vad säger manualen om det här?');
  expect(await state() === 'Osparade ändringar', 'ändringen är inte sparad');
  await page.press('#kp0', 'Enter');
  await page.waitForFunction(() => document.querySelector('#kaState').textContent.includes('Utkast'));
  expect((await courseDoc(page, 'c-arc200')).questions[0].q === 'Vad säger manualen om det här?' && await page.inputValue('#kq0') === 'Vad säger manualen om det här?', 'Enter sparar ändringen');
  expect((await txt(page, '[data-act="courseApprove"]')) === 'Godkänn och publicera' && await focusOn(page) === 'courseApprove', 'nästa steg är att godkänna, och fokus står där: ' + await focusOn(page));
  /* Godkänn med en osparad ändring. */
  await page.fill('#kq0', 'Vad står det i manualen här?');
  await page.click('[data-act="courseApprove"]');
  await page.waitForFunction(() => document.querySelector('#kaState').textContent.includes('Publicerad'));
  const doc = await courseDoc(page, 'c-arc200');
  expect(doc.status === 'approved' && doc.questions[0].q === 'Vad står det i manualen här?' && await focusOn(page) === 'kaState', 'publicerad med ändringen: ' + await focusOn(page));
  /* En ändring i en publicerad kurs gör den till ett utkast igen. */
  await page.fill('#kq0', 'Vad står det i manualen på den här sidan?');
  await page.click('.kactions button:has-text("Spara ändringar")');
  await page.click('[data-x="yes"]');
  await page.waitForFunction(() => document.querySelector('#kaState').textContent.includes('Utkast'));
  expect((await courseDoc(page, 'c-arc200')).status === 'draft' && await page.locator('[data-act="courseApprove"]:not(:disabled)').count() === 1, 'kursen är ett utkast och går att godkänna igen');
  /* Någon annan ändrar kursen: redigeraren visar det nya. */
  await page.evaluate(async () => { const db = await window.claude.use('db'); await db.doc('courses/c-arc200').update({ validMonths: 6, depts: ['IVA'] }); });
  await page.waitForFunction(() => [...document.querySelectorAll('input[name="dept"], [data-form="courseSave"] input[type="checkbox"]')].some(i => i.checked && /IVA/.test(i.value + i.parentElement.textContent)), null, { timeout: 4000 });
  await ctx.close();
});

/* Namn med bokstäver som PDF-typsnittet saknar ritas som bild, i stället för att bokstäverna försvinner. */
await test('intyg-bokstaver', async () => {
  const { ctx, page } = await open(browser, { hash: '#hem' });
  await page.evaluate(async () => {
    const db = await window.claude.use('db'), now = Date.now(), rev = window.LOTSA_DEMO.manuals.find(m => m.deviceId === 'flow300').rev;
    await db.doc('certs/t1').set({ name: 'Ayşe Łukasiewicz', dept: 'IVA', deviceId: 'flow300', courseId: 'c-flow300', version: 'Rev D', rev, manualTitle: 'Demovia Flow 300, bruksanvisning', at: now, validUntil: now + 300 * 864e5, months: 12, createdAt: now });
  });
  await go(page, '#korkort');
  await page.fill('#meName', 'Ayşe Łukasiewicz');
  await page.fill('#meDept', 'IVA');
  await page.click('[data-form="me"] .btn-primary');
  await page.click('[data-act="certPdf"]');
  for (let i = 0; i < 80 && !saved.size; i++) await page.waitForTimeout(100);
  const images = buf => (buf.toString('latin1').match(/\/Subtype \/Image/g) || []).length;
  const [cert] = [...saved.values()], w = pdfWords(cert);
  expect(images(cert) >= 1 && w.includes('IVA') && w.includes('RevD') && !w.includes('ukasiewicz'), 'namnet ritas som bild på intyget: ' + w.slice(0, 200));
  await asAdmin(page);
  await go(page, '#kompetens');
  await page.click('[data-act="kompPdf"]');
  const m = await savedFile('cleamu-kompetensintyg.pdf');
  expect(images(m) >= 1 && pdfWords(m).includes('SaraLindqvist') && !pdfWords(m).includes('ukasiewicz'), 'namnet ritas som bild i matrisen');
  /* MT-kontaktens namn längst ner på snabbkortet. */
  await page.evaluate(async () => { const db = await window.claude.use('db'); await db.doc('devices/flow300').set({ contacts: { mt: { name: 'Şükrü Łuczak', phone: '08-465 004 10' } } }); });
  await go(page, '#enhet-flow300');
  await page.click('[data-tab="kort"]');
  await page.click('[data-act="cardPdf"]');
  const k = await savedFile('Snabbkort_infusionspump-flow-300.pdf');
  expect(images(k) >= 1 && pdfWords(k).includes('SNABBKORT') && !pdfWords(k).includes('Vidfel:'), 'MT-kontakten ritas som bild på snabbkortet');
  await ctx.close();
});

await test('foto-avbryt', async () => {
  const { ctx, page } = await open(browser, { hash: '#larm' });
  const png = await photoPng(page), pick = () => page.setInputFiles('#phFile', { name: 'foto.png', mimeType: 'image/png', buffer: png });
  /* Bilden förbereds först när testet säger till, och testet väntar sedan tills den verkligen är klar. */
  await page.evaluate(() => {
    const make = window.createImageBitmap.bind(window), toBlob = HTMLCanvasElement.prototype.toBlob;
    window.__shots = 0;
    window.createImageBitmap = async (...a) => { await new Promise(r => { window.__go = r; }); return make(...a); };
    HTMLCanvasElement.prototype.toBlob = function (cb, ...a) { toBlob.call(this, b => { cb(b); window.__shots++; }, ...a); };
  });
  const ready = async n => { await page.evaluate(() => window.__go()); await page.waitForFunction(x => window.__shots === x, n); await page.waitForTimeout(100); };
  await page.click('#view [data-act="photo"]');
  await pick();
  await page.waitForSelector('.modal .typing');
  await page.click('[data-act="photoAgain"]');
  await page.waitForSelector('.photo-remind');
  await ready(1);
  expect(await page.locator('.photo-remind').count() === 1 && !(await page.locator('[data-frame]').count()), 'Avbryt stoppar bilden som förbereds');
  await pick();
  await page.waitForSelector('.modal .typing');
  await page.keyboard.press('Escape');
  await ready(2);
  expect(!(await page.locator('.modal').count()) && !(await page.locator('canvas').count()) && !(await page.evaluate(() => window.__aiCalls.length)), 'stängd dialog: ingen bild visas eller skickas');
  await page.click('#view [data-act="photo"]');
  await pick();
  await page.waitForSelector('.modal .typing');
  await ready(3);
  await page.click('[data-act="photoRead"]');
  await page.waitForSelector('[data-ph-match] .filecard');
  await ctx.close();
  /* Visningen kan inte skicka bilder: det sägs innan personen tar ett foto. */
  const b = await open(browser, { hash: '#larm', mock: { noImages: true } });
  await b.page.click('#view [data-act="photo"]');
  await b.page.waitForSelector('.photo-remind');
  expect(!(await b.page.locator('#phCam').count()) && (await txt(b.page, '.modal')).includes('kan inte skicka bilder till AI:n') && await b.page.locator('[data-act="photoDemo"]').count() === 4, 'utan bildstöd: förklaring och exempelbilder');
  await b.ctx.close();
  const c = await open(browser, { hash: '#larm', mock: { noImages: true, seed: { 'settings/app': { demoMode: false } } } });
  expect(!(await c.page.locator('[data-act="photo"]').count()), 'ingen kameraknapp utan bildstöd och exempeldata');
  await c.ctx.close();
});

/* Knappen på enhetens sida fyller i den senaste larmkoden eller frågan ur chatten. */
await test('felanmalan-ur-chatten', async () => {
  const { ctx, page } = await open(browser, { hash: '#enhet-flow300' });
  const form = async () => { await page.click('#devHead [data-act="ticketNew"]'); await page.waitForSelector('[data-form="report"]'); const v = { code: await page.inputValue('#rpCode'), what: await page.inputValue('#rpWhat'), tried: await tickedTried(page) }; await closeModal(page); return v; };
  await page.fill('.composer textarea', 'E-23');
  await page.keyboard.press('Enter');
  await page.waitForSelector('.msg-a .solved [data-v="1"]');
  let v = await form();
  expect(v.code === 'E-23' && /^Larm E-23, OCKLUSION NEDSTRÖMS/.test(v.what) && v.tried[0] === '+ Slagit upp larmkod E-23 i Cleamu.' && v.tried.some(t => t.startsWith('- ')), 'larmkoden, beskrivningen och manualens åtgärder: ' + JSON.stringify(v));
  await page.click('.msg-a .solved [data-v="-1"]');
  v = await form();
  expect(v.code === 'E-23' && v.what.endsWith('Manualens åtgärder löste inte problemet.') && v.tried[0].endsWith('Löste inte problemet.'), 'efter Nej: ' + JSON.stringify(v));
  await page.click('.msg-a .solved [data-v="0"]');
  await page.click('.msg-a .solved [data-v="1"]');
  v = await form();
  expect(v.code === '' && v.what === '', 'ett löst larm fylls inte i: ' + JSON.stringify(v));
  /* En fråga som fick svar är inget fel. En fråga som manualen inte besvarar fylls i. */
  await page.fill('.composer textarea', 'Hur länge räcker batteriet?');
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => { const l = document.querySelectorAll('.msg-a'); return l.length === 2 && l[1].querySelector('.solved'); });
  v = await form();
  expect(v.code === '' && v.what === '' && v.tried.length === 2, 'besvarad fråga: ' + JSON.stringify(v));
  await page.fill('.composer textarea', 'Hur byter jag säkring?');
  await page.keyboard.press('Enter');
  await page.waitForSelector('.a-status.saknas');
  v = await form();
  expect(v.what === 'Hur byter jag säkring?' && v.tried.length === 3, 'fråga utan svar i manualen: ' + JSON.stringify(v));
  await ctx.close();
});

/* Två snabba ändringar av samma ärende, och fokus när ärendet stängs. */
await test('felanmalan-i-foljd', async () => {
  const { ctx, page } = await open(browser, { hash: '#hem', mock: { ack: 200 } });
  await asAdmin(page);
  await go(page, '#arenden');
  await page.locator('.tk-row[data-id="r-vista-3"]').focus();
  await page.keyboard.press('Enter');
  await page.fill('#tkNote', 'Hämtas i eftermiddag.');
  await page.evaluate(() => { document.querySelector('.tk-add .btn').click(); document.querySelector('.modal [data-act="ticketSet"][data-v="doing"]').click(); });
  await page.waitForTimeout(800);
  const doc = (await allDocs(page))['reports/r-vista-3'], cs = Object.values(doc.comments);
  expect(doc.status === 'doing' && cs.some(c => c.text === 'Hämtas i eftermiddag.') && cs.some(c => c.status === 'doing'), 'både kommentaren och statusbytet sparas: ' + JSON.stringify(cs));
  const log = Object.values((await allDocs(page))[Object.keys(await allDocs(page)).find(k => k.startsWith('audit/'))].entries).map(e => JSON.stringify(e.msg));
  expect(log.length === 2, 'båda händelserna finns i händelseloggen: ' + log.join(' | '));
  await page.keyboard.press('Escape');
  await page.waitForTimeout(100);
  expect(await focusOn(page) === 'ticketOpen' && await page.evaluate(() => document.activeElement.dataset.id) === 'r-vista-3', 'fokus går tillbaka till raden i listan: ' + await focusOn(page));
  await page.keyboard.press('Enter');
  await page.click('.modal [data-act="ticketSet"][data-v="done"]');
  await page.waitForSelector('.modal [data-act="ticketSet"][data-v="done"][aria-pressed="true"]');
  await page.waitForTimeout(400);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(100);
  expect(await focusOn(page) === 'tkTabs-open', 'raden har lämnat listan: fokus går till fliken: ' + await focusOn(page));
  await ctx.close();
});

/* Avdelningens stavning och långa mejl: Windows öppnar inte e-postlänkar över 2 048 tecken. */
await test('felanmalan-mejllank', async () => {
  const seed = { 'settings/app': { ticketMode: 'mail', ticketMail: [{ dept: 'Avdelning 24', to: 'mt.avd24@demosjukhuset.example' }] } };
  const { ctx, page } = await open(browser, { hash: '#hem', mock: { seed } });
  await newTicket(page, 'flow300', { rpWhat: 'Pumpen piper.', rpDept: ' avdelning  24 ' });
  await page.click('[data-form="report"] .btn-primary');
  await page.waitForSelector('#tkMailLink');
  expect((await savedTickets(page))[0].dept === 'Avdelning 24' && (await page.getAttribute('#tkMailLink', 'href')).startsWith('mailto:mt.avd24@demosjukhuset.example?'), 'avdelningen skriven med små bokstäver är samma avdelning');
  expect(!(await txt(page, '.modal')).includes('förkortad'), 'ett kort mejl förkortas inte');
  await page.keyboard.press('Escape');
  /* Ett långt ärende: mejlet kortas, men det personen själv skrev att hen provat är kvar. Ärendet sparas helt. */
  for (const q of ['Hur länge räcker batteriet?', 'Hur startar jag pumpen?', 'Hur rengör jag pumpen?']) {
    await page.fill('.composer textarea', q);
    await page.keyboard.press('Enter');
    await page.waitForTimeout(350);
  }
  const what = 'Pumpen stängdes av två gånger under natten, fast den var ansluten till vägguttaget. '.repeat(8).trim();
  await newTicket(page, 'flow300', { rpWhat: what, rpMore: 'Bytt nätkabel och vägguttag' });
  await page.click('[data-form="report"] .btn-primary');
  await page.waitForSelector('#tkMailLink');
  const href = await page.getAttribute('#tkMailLink', 'href'), body = decodeURIComponent(href.split('&body=')[1]);
  expect(href.length <= 2000, 'länken får plats i Windows: ' + href.length);
  expect(body.includes('Texten är förkortad. Hela ärendet finns i Cleamu.') && body.includes('Beskrivning:\r\nPumpen stängdes av två gånger') && body.includes('Avdelning: Avdelning 24'), 'mejlet säger att det är förkortat: ' + body);
  const full = await page.inputValue('.modal textarea[readonly]'), t = (await savedTickets(page)).find(x => x.what === what);
  expect(full.includes(what) && full.includes('- Bytt nätkabel och vägguttag') && !full.includes('förkortad') && t && t.tried.length === 4, 'sammanfattningen och ärendet har hela texten');
  expect((await txt(page, '.tk-mail')).includes('kopiera sammanfattningen och klistra in den i mejlet'), 'bekräftelsen säger hur allt kommer med');
  await ctx.close();
});

/* Bekräftelserna säger var uppgifterna hamnar. I en visning som inte kan spara når ärendet inte MT. */
await test('sparat-var', async () => {
  const { ctx, page } = await open(browser, { hash: '#hem', mock: { readOnly: true } });
  await newTicket(page, 'flow300', { rpWhat: 'Displayen är svart.' });
  await page.click('[data-form="report"] .btn-primary');
  await page.waitForSelector('.modal textarea[readonly]');
  let t = (await txt(page, '.modal')).replace(/\s+/g, ' ');
  expect(t.startsWith('Felanmälan är inte sparad') && /MT ser inte ärende FA-\d{6}\./.test(t) && t.includes('försvinner när sidan stängs') && !t.includes('finns nu i MT:s ärendekö'), 'skrivskyddat: ' + t);
  await page.keyboard.press('Escape');
  await go(page, '#kurs-flow300');
  await takeCourse(page, 'c-flow300', () => true);
  await page.fill('#kcName', 'Testa Testsson');
  await page.fill('#kcDept', 'IVA');
  await page.click('[data-form="kCert"] .btn-primary');
  await page.waitForSelector('[data-act="certPdf"]');
  t = await txt(page, '#kHead');
  expect(t.startsWith('Du är godkänd, men intyget är inte sparat') && t.includes('Ladda ner det nu.'), 'skrivskyddat intyg: ' + t);
  await ctx.close();
});

/* Fristående läge: ärendet, intyget och inställningarna finns kvar i webbläsaren, och appen säger att de bara finns där. */
await test('fristaende-sparas', async () => {
  const ctx = await browser.newContext({ locale: 'sv-SE', viewport: { width: 1280, height: 860 }, deviceScaleFactor: 1 });
  const one = await open(browser, { noClaude: true, hash: '#installningar', ctx }), page = one.page;
  await asAdmin(page);
  await page.check('#tkSettings input[name="ticketMode"][value="mail"]');
  await page.fill('#tkMailDef', 'mt@demosjukhuset.example');
  await page.click('#tkSettings .btn-primary');
  await page.locator('.toast', { hasText: 'Utskicket är sparat.' }).waitFor();
  await asStaff(page);
  await newTicket(page, 'flow300', { rpCode: 'E-94', rpWhat: 'Displayen är svart.' });
  await page.click('[data-form="report"] .btn-primary');
  await page.waitForSelector('.modal textarea[readonly]');
  let t = (await txt(page, '.modal')).replace(/\s+/g, ' ');
  expect(t.startsWith('Felanmälan sparad') && /Ärende FA-\d{6} finns bara i den här webbläsaren\./.test(t) && t.includes('MT ser det inte från en annan dator. Skicka den som e-post till MT, eller ring.') && !t.includes('MT:s ärendekö'), 'fristående: ' + t);
  await page.keyboard.press('Escape');
  await go(page, '#kurs-flow300');
  await takeCourse(page, 'c-flow300', () => true);
  await page.fill('#kcName', 'Testa Testsson');
  await page.fill('#kcDept', 'IVA');
  await page.click('[data-form="kCert"] .btn-primary');
  await page.waitForSelector('[data-act="certPdf"]');
  t = await txt(page, '#kHead');
  expect(t.startsWith('Kompetensintyget är sparat') && t.includes('Det finns i den här webbläsaren.') && t.includes('ladda ner det och lämna in det'), 'fristående intyg: ' + t);
  await page.waitForFunction(() => (localStorage.getItem('lotsa-prefs') || '').includes('Testa Testsson')); /* namnet sparas efter en knapp sekund */
  await page.close();
  /* Appen öppnas igen i samma webbläsare. */
  const { page: p } = await open(browser, { noClaude: true, hash: '#korkort', ctx });
  expect((await txt(p, '#kkMe')).includes('Testa Testsson, IVA') && /Flow 300[\s\S]*Giltigt/.test(await txt(p, '#kkMe')), 'intyget finns kvar: ' + await txt(p, '#kkMe'));
  await asAdmin(p);
  await go(p, '#arenden');
  await p.waitForSelector('.tk-row');
  expect(await p.locator('.tk-row', { hasText: 'Displayen är svart.' }).count() === 1 && await p.locator('.tk-row').count() === 7, 'ärendet finns kvar i kön');
  expect((await txt(p, '#tkMode')).includes('i appen och via e-post') && (await txt(p, '#tkMode')).includes('kön finns bara i den här webbläsaren'), 'inställningen finns kvar, och kön säger att den är lokal: ' + await txt(p, '#tkMode'));
  /* Matrisen och rapporten visas för chefer. De ska inte se ut att gälla fler datorer än den här. */
  const pdf = async sel => { const [d] = await Promise.all([p.waitForEvent('download', { timeout: 15000 }), p.click(sel)]); return readFileSync(await d.path()); };
  await go(p, '#kompetens');
  expect((await txt(p, '.page-sub')).includes('kurserna och intygen finns bara i den här webbläsaren. Intyg från andra datorer syns inte här.'), 'matrisen: ' + await txt(p, '.page-sub'));
  expect(pdfWords(await pdf('[data-act="kompPdf"]')).includes('Baraintygfrånendator'), 'matrisens PDF säger det också');
  await go(p, '#rapport');
  expect((await txt(p, '.page-sub')).includes('siffrorna gäller bara det som har gjorts i den här webbläsaren.'), 'rapporten: ' + await txt(p, '.page-sub'));
  const rep = await pdf('[data-act="repPdf"]');
  expect(pdfWords(rep).includes('Baradatafrånendator.') && pdfWords(rep).includes('intehelaverksamheten.') && (await PDFDocument.load(rep)).getPageCount() === 1, 'rapportens PDF säger det också, på en sida');
  await ctx.close();
});

/* Fristående utan nyckel, med banderollen bortklickad: allt som kräver AI säger att det räcker att lägga in en nyckel. */
await test('fristaende-utan-nyckel', async () => {
  const { ctx, page } = await open(browser, { noClaude: true, hash: '#enhet-vac20' });
  const why = 'AI-svar är avstängda tills en API-nyckel för Claude läggs in.', flat = async sel => (await txt(page, sel)).replace(/\s+/g, ' ');
  const says = async (sel, what) => { const t = await flat(sel); expect(t.includes(why) && await page.locator(`${sel} [data-act="apiKey"]`).count() === 1, what + ': ' + t); };
  expect((await flat('#banner')).startsWith(why), 'banderollen: ' + await flat('#banner'));
  await page.click('#banner [data-act="hideKeyBanner"]');
  expect(!(await page.locator('#banner .banner').count()), 'banderollen går att stänga');
  await says('.chat-empty', 'chatten för en enhet');
  await page.fill('.composer textarea', 'Hur rengör jag sugen?');
  await page.keyboard.press('Enter');
  await page.waitForSelector('.msg-a .notice');
  expect((await flat('.msg-a .notice')).includes(why), 'reservläget: ' + await flat('.msg-a .notice'));
  await go(page, '#fraga');
  await says('.chat-empty', 'frågor till alla manualer');
  /* En ny manualversion gör kursen och snabbkortet gamla. De görs om med AI. */
  await asAdmin(page);
  await go(page, '#enhet-vac20');
  await page.click('[data-tab="manual"]');
  await page.click('#devPanel [data-act="upload"]');
  await page.setInputFiles('#upFile', join(TEST, 'testpump.pdf'));
  await page.waitForSelector('.up-root [data-u="reset"]', { timeout: 20000 });
  expect((await flat('.up-root .modal-b')).includes('Det krävs AI för OCR. ' + why), 'skannad sida: ' + await flat('.up-root .modal-b'));
  await page.click('[data-u="next"]');
  await page.fill('#upVer', 'Utgåva 3');
  await page.click('.up-root form .btn-primary');
  await page.waitForSelector('.up-root .notice.ok', { timeout: 8000 });
  await page.keyboard.press('Escape');
  await page.click('[data-tab="kort"]');
  await says('#devPanel', 'snabbkortet');
  await go(page, '#kursadmin-vac20');
  await says('#view .notice.crit', 'gammal kurs');
  await go(page, '#kompetens');
  await page.click('[data-act="kompTab"][data-tab="kurser"]');
  await says('#kompBody', 'kurslistan');
  /* Från fotodialogen: Avbryt leder tillbaka dit, och med en nyckel går det att ta foto. */
  await go(page, '#larm');
  await page.click('#view [data-act="photo"]');
  await page.waitForSelector('.photo-remind');
  await says('.modal', 'fotodialogen');
  expect((await flat('.modal')).includes(`Det krävs AI för att läsa av egna bilder. ${why} Lägg in nyckel. Skriv koden`) && !(await page.locator('#phCam').count()), 'fotodialogen: ' + await flat('.modal'));
  await page.screenshot({ path: SHOTS + '/61-foto-utan-nyckel.png' });
  await page.click('.modal [data-act="apiKey"]');
  await page.click('[data-form="apiKey"] [data-act="closeOverlay"].btn:not(.btn-icon)');
  expect(await page.locator('.modal .photo-remind').count() === 1 && !(await page.locator('#akKey').count()), 'Avbryt leder tillbaka till fotodialogen');
  await page.click('.modal [data-act="apiKey"]');
  await page.fill('#akKey', 'sk-ant-test-0000000000000000');
  await page.click('[data-form="apiKey"] .btn-primary');
  await page.waitForFunction(() => !document.querySelector('.modal'));
  await page.click('#view [data-act="photo"]');
  await page.waitForSelector('#phCam', { state: 'attached' });
  expect(!(await flat('.modal')).includes(why), 'med nyckel: kameran erbjuds');
  await page.keyboard.press('Escape');
  await go(page, '#kursadmin-vac20');
  expect(await page.locator('#view .notice.crit [data-act="courseMake"]').count() === 1 && !(await page.locator('#view [data-act="apiKey"]').count()), 'med nyckel: kursen går att skapa om');
  await ctx.close();
});

/* Demon (15-demo.js): tolv steg som startas med en knapp och går utan AI. Inget sparas, och det som redan finns i
   appen varken syns eller ändras. */
const DEMO_SHOWS = {
  sv: { of: 'av', badge: 'Demo med påhittade uppgifter', banner: 'Demo med påhittad avdelning och påhittade uppgifter. Inget sparas.',
    steps: ['Ett pass på Avdelning 24', 'Fråga om ett larm', 'Källan går att kontrollera', 'Löst utan att ringa MT', 'Fotografera displayen', 'Appen läser av bilden',
      'Det här larmet kräver en tekniker', 'Felanmälan är nästan ifylld', 'MT får ärendet i sin kö', 'Vem kan utrustningen?', 'Värdet i siffror', 'Det var demon'] },
  en: { of: 'of', badge: 'Demo with invented data', banner: 'Demo with an invented ward and invented data. Nothing is saved.',
    steps: ['A shift on Ward 24', 'Ask about an alarm', 'The source can be checked', 'Solved without calling biomed', 'Photograph the display', 'The app reads the photo',
      'This alarm needs a technician', 'The fault report is almost filled in', 'Biomed gets the ticket in its queue', 'Who knows the equipment?', 'The value in figures', 'That was the demo'] }
};
/* Utan rörelser är rutan på plats så fort den ritas. */
const demoCtx = (width = 1280, height = 860, locale = 'sv-SE') => browser.newContext({ locale, viewport: { width, height }, deviceScaleFactor: 1, reducedMotion: 'reduce' });
/* Väntar tills steg n är på plats och kontrollerar det som gäller i alla steg. Fokus hamnar på Nästa när steget är klart. */
const demoStep = async (page, n, lang = 'sv') => {
  const want = DEMO_SHOWS[lang];
  await page.waitForFunction(prog => { const p = document.querySelector('.tour-pop'), a = document.activeElement; return p && p.contains(a) && a.dataset.t === 'next' && p.querySelector('.tour-prog').textContent === prog; }, `${n} ${want.of} 12`, { timeout: 8000 });
  await page.waitForTimeout(80);
  const s = await page.evaluate(() => {
    const $ = q => document.querySelector(q), box = q => { const b = $(q).getBoundingClientRect(); return [b.left, b.top, b.right, b.bottom].map(Math.round); };
    return { title: $('.tour-pop h2').textContent, badge: $('.tour-pop .badge').textContent, banner: $('#banner').textContent.trim(), pop: box('.tour-pop'), hole: box('.tour-hole'), text: document.body.innerText,
      btns: [...document.querySelectorAll('.tour-pop .btn')].map(b => b.getBoundingClientRect()).map(b => [Math.round(b.top), Math.round(b.height)]),
      fits: document.documentElement.scrollWidth <= innerWidth && document.documentElement.scrollHeight <= innerHeight && $('#main').scrollWidth <= $('#main').clientWidth, w: innerWidth, h: innerHeight };
  });
  const at = `steg ${n}, `;
  expect(s.title === want.steps[n - 1], at + 'rubriken: ' + s.title);
  expect(s.badge === want.badge && s.banner === want.banner, at + 'märkt som demo: ' + s.badge + ' / ' + s.banner);
  expect(s.pop[0] >= 0 && s.pop[1] >= 0 && s.pop[2] <= s.w && s.pop[3] <= s.h, at + 'rutan ligger inom skärmen: ' + s.pop);
  expect(n === 1 || n === 12 || (s.hole[2] - s.hole[0] > 30 && s.hole[3] - s.hole[1] > 20), at + 'något lyfts fram: ' + s.hole);
  expect(s.fits, at + 'inget sticker ut utanför skärmen');
  expect(!/Lotsa/.test(s.text) && !/diagnos|behandling|beslutsstöd|treatment|decision support/i.test(s.text), at + 'förbjudet ord');
  return s;
};
const demoNext = async (page, n, lang) => { await page.click('.tour-pop [data-t="next"]'); return demoStep(page, n, lang); };
const demoGone = async page => { await page.waitForFunction(() => !document.querySelector('.tour-pop')); await page.waitForTimeout(100); };

/* Som på en mässa: fristående, utan nyckel och utan nät. */
await test('demo', async () => {
  const { ctx, page } = await open(browser, { noClaude: true, ctx: await demoCtx() });
  const stored = () => page.evaluate(() => new Promise(done => {
    const req = indexedDB.open('lotsa');
    req.onsuccess = () => {
      const st = req.result.transaction('docs').objectStore('docs'), keys = st.getAllKeys(), rows = st.getAll();
      rows.onsuccess = () => { req.result.close(); done(JSON.stringify([keys.result, rows.result, { ...localStorage }, { ...sessionStorage }])); };
    };
  }));
  const before = await stored(), reqs = [], warns = [];
  page.on('request', r => { if (/^https?:/.test(r.url())) reqs.push(r.url()); });
  page.on('console', m => { if (m.type() === 'warning') warns.push(m.text()); });
  const step = async n => {
    const s = await demoNext(page, n), [l, t, r, b] = s.pop, [hl, ht, hr, hb] = s.hole;
    expect(n === 12 || l >= hr || r <= hl || t >= hb || b <= ht, `steg ${n}: rutan ligger bredvid det som lyfts fram: ${s.pop} och ${s.hole}`);
    expect(!s.text.includes('Appen körs fristående'), `steg ${n}: demon säger inget om att data bara finns i den här webbläsaren`);
    await page.screenshot({ path: `${SHOTS}/d${String(n).padStart(2, '0')}.png` });
  };
  const flat = async sel => (await txt(page, sel)).replace(/\s+/g, ' ');
  await page.screenshot({ path: SHOTS + '/d00.png' });
  await page.click('.intro [data-act="demo"]');
  await demoStep(page, 1);
  expect((await flat('.tour-pop p')).includes('Avdelningen, utrustningen, personalen och siffrorna är påhittade. Inget av det som visas sparas.'), 'första steget säger att allt är påhittat');
  await page.screenshot({ path: SHOTS + '/d01.png' });
  await step(2);
  expect(await flat('#devPanel .msg-q') === 'Pumpen visar E-23. Vad gör jag?' && /OCKLUSION NEDSTRÖMS.*Ur manualen, sida 7, ordagrant.*Följ slangen från pumpen till patienten/.test(await flat('#devPanel .alarm-card')), 'svaret är manualens eget larmstycke: ' + await flat('#devPanel .alarm-card'));
  await step(3);
  expect((await flat('.drawer')).startsWith('Demovia Flow 300, bruksanvisning') && (await flat('.drawer .paper mark')).startsWith('E-23 OCKLUSION'), 'manualsidan med stycket markerat');
  await step(4);
  expect((await flat('#devPanel .solved')).startsWith('Tack.') && !(await page.locator('.drawer').count()), 'svaret på Löste det problemet?');
  await step(5);
  expect((await flat('.modal')).includes('Syns några patientuppgifter?') && (await page.textContent('.modal')).includes('E-92'), 'bilden och påminnelsen');
  await step(6);
  expect(await page.inputValue('#phMaker') === 'Demovia Medical' && await page.inputValue('#phModel') === 'Flow 300' && await page.inputValue('#phCode') === 'E-92' && /Infusionspump Flow 300.*Hittad/.test(await flat('[data-ph-match]')), 'avläsningen och apparaten');
  expect((await flat('.modal')).includes('avläsningen är förberedd och gick inte via AI:n'), 'appen säger att avläsningen är förberedd');
  await step(7);
  expect(/^E-92 TEKNISKT FEL.*Kontakta medicinteknik \(MT\).*MT-jour.*Anmäl till MT/.test(await flat('#alOut .alarm-card')), 'larmet kräver tekniker: ' + await flat('#alOut .alarm-card'));
  await step(8);
  expect(await page.inputValue('#rpCode') === 'E-92' && (await page.inputValue('#rpWhat')).startsWith('Larm E-92, TEKNISKT FEL') && await page.isChecked('#rpOos'), 'felanmälan är förifylld');
  expect((await tickedTried(page)).join() === '+ Slagit upp larmkod E-92 i Cleamu.', 'det som är gjort är ikryssat: ' + (await tickedTried(page)).join());
  await step(9);
  expect(/^Infusionspump Flow 300 E-92 Larm E-92, TEKNISKT FEL.*Avdelning 24, FA-\d{6}, anmäld i dag.*Ur drift.*Behövs idag.*Ny$/.test(await flat('.tk-row[data-id="demo-felanmalan"]')), 'ärendet i kön: ' + await flat('.tk-row[data-id="demo-felanmalan"]'));
  await step(10);
  expect(await page.locator('.kmatrix tbody tr').count() === 5 && (await page.$$eval('.kmatrix tbody tr', l => l.every(r => r.textContent.includes('Avdelning 24')))), 'matrisen för Avdelning 24');
  await step(11);
  expect(/^\d{2,3} \d{3} kr$/.test(await flat('.rep-big')) && (await flat('.tour-pop p')).endsWith('Siffrorna här är påhittade exempel, inte uppmätta resultat.'), 'besparingen, med förklaringen att den är påhittad: ' + await flat('.rep-big'));
  await step(12);
  expect(await page.$$eval('.tour-pop .btn', l => l.map(b => b.textContent).join()) === 'Tillbaka,Kör igen,Klar', 'sista stegets knappar');
  await page.click('.tour-pop [data-t="next"]');
  await demoGone(page);
  /* Appen är som innan: samma sida, samma banderoll och fokus på knappen som startade demon. */
  expect(await page.evaluate(() => location.hash === '#hem' && document.activeElement === document.querySelector('.intro [data-act="demo"]')), 'tillbaka på startsidan med fokus på knappen');
  expect((await flat('#banner')).startsWith('AI-svar är avstängda') && await page.locator('.rail [data-role="staff"].is-on').count() === 1, 'banderollen och rollen är tillbaka: ' + await flat('#banner'));
  await page.waitForTimeout(1200); /* personliga val sparas efter en knapp sekund */
  expect(await stored() === before, 'inget har sparats i webbläsaren: ' + await stored());
  expect(!reqs.length && !warns.length, 'inget hämtas, skickas eller går fel: ' + [...reqs, ...warns].join(', '));
  /* Demons exempelbild finns bara i demon. */
  await go(page, '#larm');
  await page.click('#view [data-act="photo"]');
  expect(await page.locator('[data-act="photoDemo"]').count() === 4, 'fyra exempelbilder i fotodialogen');
  await ctx.close();
});

/* I artefakten, med egna uppgifter och exempeldatan avstängd. Demon startas från Om-sidan. */
await test('demo-egna-uppgifter', async () => {
  const now = Date.now(), log = { t: now, d: 'tp1', q: 'Hur startar jag?', k: 'start', st: 'ok', m: 'chatt' }, seed = {
    'settings/app': { demoMode: false, orgName: 'Testsjukhuset', minutesPerAnswer: 11 },
    ['logs/' + new Date(now).toLocaleDateString('sv')]: { entries: { e1: log, e2: log, e3: log } },
    'devices/tp1': { name: 'Testpump X1', manufacturer: 'Testbolaget', model: 'X1', category: 'infusion', dept: 'Avdelning 1' },
    'reports/rt1': { deviceId: 'tp1', code: 'E-23', what: 'Larmar trots åtgärd.', tried: [], outOfService: false, status: 'new', createdAt: now - 864e5 },
    'data/users/u_test1/prefs': { favorites: ['tp1'], recents: ['tp1'], role: 'admin', introHidden: true, tourSeen: true, me: { name: 'Testa Testsson', dept: 'Avdelning 1' } }
  };
  const { ctx, page } = await open(browser, { hash: '#om', mock: { seed }, ctx: await demoCtx() });
  const state = async () => JSON.stringify([await allDocs(page), await page.evaluate(() => [{ ...localStorage }, window.__aiCalls.length])]);
  expect(!(await page.locator('.rail [data-act="demo"]').count()), 'utan exempeldata finns demon bara på Om-sidan');
  const before = await state(), reads = () => page.evaluate(() => window.__dbReads), read = await reads();
  await page.click('.about-hero [data-act="demo"]');
  for (let n = 1; n <= 12; n++) {
    const s = await (n === 1 ? demoStep(page, 1) : demoNext(page, n));
    expect(!/Testpump|Testsjukhuset|Testbolaget|Larmar trots|Testa Testsson/.test(s.text), `steg ${n} visar egna uppgifter`);
    expect(await page.locator(`.rail [data-role="${n >= 9 && n <= 11 ? 'admin' : 'staff'}"].is-on`).count() === 1, `steg ${n} visas för rätt roll`);
    if (n === 8) expect(await state() === before, 'inget har sparats under demon');
    /* En kollega sparar en felanmälan medan demon visas. Den syns först när demon är slut. */
    if (n === 9) {
      await page.evaluate(async t => { const db = await window.claude.use('db'); await db.doc('reports/rt2').set({ deviceId: 'tp1', code: 'E-40', what: 'Kollegans felanmälan.', tried: [], outOfService: false, status: 'new', createdAt: t }); }, now);
      await page.waitForTimeout(250);
      expect(!(await txt(page, '#tkList')).includes('Kollegans') && await page.locator('.tour-pop .tour-prog').textContent() === '9 av 12', 'andras ändringar syns inte i demon');
    }
  }
  expect(await reads() === read, 'demon läser inget ur databasen');
  await page.click('.tour-pop [data-t="next"]');
  await demoGone(page);
  await page.waitForTimeout(1200);
  const after = JSON.parse(await state()), was = JSON.parse(before);
  expect(after[0]['reports/rt2'].what === 'Kollegans felanmälan.', 'kollegans felanmälan finns kvar');
  delete after[0]['reports/rt2'];
  expect(JSON.stringify(after) === JSON.stringify(was), 'databasen, valen och AI-anropen är som innan: ' + JSON.stringify(after));
  expect(await page.evaluate(() => location.hash) === '#om' && await page.locator('.rail [data-role="admin"].is-on').count() === 1 && !(await page.locator('#banner .banner').count()), 'tillbaka på Om-sidan som ansvarig');
  await go(page, '#arenden');
  const list = await txt(page, '#tkList');
  expect(await page.locator('.tk-row').count() === 2 && list.includes('Kollegans felanmälan.') && list.includes('Larmar trots åtgärd.'), 'egna ärenden syns igen: ' + list);
  await go(page, '#rapport');
  await page.waitForSelector('[data-k="n"] .kpi-value');
  expect(await txt(page, '[data-k="n"] .kpi-value') === '3', 'rapporten räknar de egna frågorna igen: ' + await txt(page, '[data-k="n"] .kpi-value'));
  await go(page, '#hem');
  expect((await txt(page, '#view')).includes('Testpump X1') && !(await txt(page, '#view')).includes('Infusionspump Flow 300'), 'egna favoriter syns igen');
  await ctx.close();
});

/* Med tangentbordet: framåt, bakåt, om igen och avbryt, också mitt i ett steg. Personens egen chatt påverkas inte. */
await test('demo-tangentbord', async () => {
  const { ctx, page } = await open(browser, { hash: '#enhet-flow300', ctx: await demoCtx() });
  await page.fill('.composer textarea', 'Hur länge räcker batteriet?');
  await page.keyboard.press('Enter');
  await page.waitForSelector('.msg-a .a-actions');
  const asked = () => page.$$eval('#devPanel .msg-q', l => l.map(x => x.textContent.trim()).join('|')), docs = JSON.stringify(await allDocs(page));
  expect(docs.includes('Hur länge räcker batteriet?') && !docs.includes('/prefs'), 'frågan är loggad, men de personliga valen har inte hunnit sparas');
  await page.click('.rail [data-act="demo"]');
  await demoStep(page, 1);
  for (let n = 2; n <= 12; n++) {
    await page.keyboard.press(n % 2 ? 'ArrowRight' : 'PageDown');
    await demoStep(page, n);
    if (n === 2) expect(await asked() === 'Pumpen visar E-23. Vad gör jag?', 'demons chatt visar bara demons fråga: ' + await asked());
    /* Personens val som väntade på att sparas när demon startade sparas under den, utan demons egna. */
    if (n === 4) {
      await page.waitForTimeout(1000);
      const p = (await allDocs(page))['data/users/u_test1/prefs'];
      expect(p && p.introHidden === false && p.recents.join() === 'flow300', 'valen som sparas under demon är personens egna: ' + JSON.stringify(p));
    }
    /* Fokus går runt i rutan, även när en dialog är öppen under den. Dialogen går inte att klicka på. */
    if (n === 5 || n === 9) {
      for (const [key, to] of [['Tab', 'end'], ['Tab', 'prev'], ['Tab', 'next'], ['Shift+Tab', 'prev'], ['Shift+Tab', 'end'], ['Shift+Tab', 'next']]) {
        await page.keyboard.press(key);
        const on = await page.evaluate(() => document.activeElement.dataset.t);
        expect(on === to, `steg ${n}: fokus efter ${key} ska vara på ${to}, inte ${on}`);
      }
    }
    if (n === 5) {
      const x = await page.locator('.modal [data-act="closeOverlay"]').first().boundingBox();
      await page.mouse.click(x.x + x.width / 2, x.y + x.height / 2);
      expect(await page.locator('.modal').count() === 1, 'dialogen under rutan går inte att stänga');
    }
  }
  /* Om igen: varje steg börjar från början, så att det bara blir en felanmälan. Sedan bakåt genom fotodialogerna. */
  await page.click('.tour-pop [data-t="again"]');
  await demoStep(page, 1);
  for (let n = 2; n <= 9; n++) await demoNext(page, n);
  expect(await page.locator('#tkList .tk-row', { hasText: 'E-92' }).count() === 1 && (await txt(page, '#tkTabs')).replace(/\s+/g, '').startsWith('Öppna7Ny4'), 'en felanmälan efter andra omgången: ' + await txt(page, '#tkTabs'));
  for (let n = 8; n >= 1; n--) {
    await page.keyboard.press(n % 2 ? 'ArrowLeft' : 'PageUp');
    await demoStep(page, n);
    if (n === 6) expect(await page.inputValue('#phCode') === 'E-92', 'avläsningen visas också på vägen tillbaka');
    expect(await page.locator('.modal, .drawer').count() === ([3, 5, 6, 8].includes(n) ? 1 : 0), `steg ${n} har rätt antal dialoger på vägen tillbaka`);
  }
  await page.keyboard.press('ArrowLeft');
  await demoStep(page, 1);
  /* Avbryt medan bilden läses av, och starta om direkt. Det avbrutna steget ska inte fortsätta i den nya demon. */
  for (let n = 2; n <= 5; n++) await demoNext(page, n);
  await page.keyboard.press('PageDown');
  await page.waitForTimeout(100);
  await page.keyboard.press('Escape');
  await demoGone(page);
  expect(!(await page.locator('.modal').count()), 'fotodialogen stängs');
  await page.click('.rail [data-act="demo"]');
  await demoStep(page, 1);
  await page.waitForTimeout(500);
  expect(!(await page.locator('.modal').count()) && await page.evaluate(() => location.hash) === '#hem', 'det avbrutna steget fortsätter inte');
  await page.keyboard.press('Escape');
  await demoGone(page);
  await page.waitForTimeout(1200);
  expect(await page.evaluate(() => location.hash) === '#enhet-flow300' && await asked() === 'Hur länge räcker batteriet?', 'den egna chatten är tillbaka: ' + await asked());
  const { 'data/users/u_test1/prefs': prefs, ...rest } = await allDocs(page);
  expect(prefs.recents.join() === 'flow300' && prefs.introHidden === false && prefs.role === 'staff', 'personens egna val gäller efter demon: ' + JSON.stringify(prefs));
  expect(JSON.stringify(rest) === docs, 'inget från demon har sparats: ' + JSON.stringify(rest));
  await ctx.close();
});

/* I en visning som inte kan spara finns det personen har lagt till bara i minnet. Det ska finnas kvar efter demon, och
   demons felanmälan ska vara borta. Demon startas från larmsidan och avbryts när den visar en dialog på samma sida. */
await test('demo-utan-lagring', async () => {
  const { ctx, page } = await open(browser, { mock: { readOnly: true }, ctx: await demoCtx() });
  await newTicket(page, 'flow300', { rpWhat: 'Displayen är svart.' });
  await page.click('[data-form="report"] .btn-primary');
  await page.waitForSelector('.modal textarea[readonly]');
  await page.keyboard.press('Escape');
  await go(page, '#larm');
  await page.click('.rail [data-act="demo"]');
  await demoStep(page, 1);
  for (let n = 2; n <= 9; n++) await demoNext(page, n);
  let list = await txt(page, '#tkList');
  expect(list.includes('E-92') && !list.includes('Displayen är svart.'), 'bara demons felanmälan syns i demon: ' + list);
  for (let n = 8; n >= 5; n--) { await page.keyboard.press('ArrowLeft'); await demoStep(page, n); }
  await page.keyboard.press('Escape');
  await demoGone(page);
  expect(!(await page.locator('.modal').count()) && await page.evaluate(() => location.hash) === '#larm', 'dialogen stängs när demon avbryts');
  expect((await txt(page, '#banner')).startsWith('Skrivskyddad visning.'), 'banderollen är tillbaka: ' + await txt(page, '#banner'));
  await asAdmin(page);
  await go(page, '#arenden');
  list = await txt(page, '#tkList');
  expect(list.includes('Displayen är svart.') && !list.includes('E-92'), 'den egna felanmälan finns kvar och demons är borta: ' + list);
  await ctx.close();
});

await test('demo-mobil', async () => {
  for (const [w, h] of [[390, 800], [360, 740]]) {
    const { ctx, page } = await open(browser, { ctx: await demoCtx(w, h) });
    if (w === 390) { await page.click('[data-act="more"]'); await page.click('.sheet [data-act="demo"]'); }
    else await page.click('.intro [data-act="demo"]');
    for (let n = 1; n <= 12; n++) {
      const s = await (n === 1 ? demoStep(page, 1) : demoNext(page, n));
      expect(s.btns.length >= 2 && s.btns.every(([top, height]) => top === s.btns[0][0] && height >= 44), `${w} px, steg ${n}: knapparna är 44 px höga och ligger på en rad: ${JSON.stringify(s.btns)}`);
      await page.screenshot({ path: `${SHOTS}/dm${w}-${String(n).padStart(2, '0')}.png` });
    }
    await page.click('.tour-pop [data-t="next"]');
    await demoGone(page);
    expect(await page.locator('.sheet, .modal').count() === 0 && await page.evaluate(() => location.hash) === '#hem', 'tillbaka på startsidan');
    await ctx.close();
  }
});

/* Länken #demo startar demon direkt, både när appen öppnas och när den redan är öppen. */
await test('demo-lank', async () => {
  const hash = page => page.evaluate(() => location.hash);
  const { ctx, page } = await open(browser, { noClaude: true, hash: '#demo', ctx: await demoCtx(390, 800) });
  await demoStep(page, 1);
  expect(await hash(page) === '#hem', 'adressen är startsidans: ' + await hash(page));
  await demoNext(page, 2);
  await page.keyboard.press('Escape');
  await demoGone(page);
  expect(await hash(page) === '#hem' && !(await page.locator('#banner .banner').filter({ hasText: 'Demo' }).count()), 'startsidan visas när demon är slut');
  await page.reload();
  await page.waitForFunction(() => !document.querySelector('#view > .skel'));
  await page.waitForTimeout(600);
  expect(!(await page.locator('.tour-pop').count()), 'demon startar inte om när sidan laddas om');
  await go(page, '#larm');
  await page.evaluate(() => { location.hash = '#Demo'; });
  await demoStep(page, 1);
  await page.keyboard.press('Escape');
  await demoGone(page);
  expect(await hash(page) === '#hem', 'startsidan visas efter länken i en öppen app');
  await ctx.close();
  const b = await open(browser, { hash: '#demo', mock: { seed: { 'settings/app': { demoMode: false } } }, ctx: await demoCtx() });
  await demoStep(b.page, 1);
  await b.ctx.close();
});

/* Webbläsarens Bakåt, i mobilen ofta en svepning, går till förra steget. I första steget avslutar det demon. */
await test('guide-bakat', async () => {
  const { ctx, page } = await open(browser, { hash: '#larm', ctx: await demoCtx(390, 800) });
  await page.click('[data-act="more"]');
  await page.click('.sheet [data-act="demo"]');
  await demoStep(page, 1);
  for (let n = 2; n <= 5; n++) await demoNext(page, n);
  await page.goBack();
  await demoStep(page, 4);
  await page.goForward();
  await demoStep(page, 5);
  /* Två gånger i snabb följd, innan steget emellan är på plats. */
  await page.evaluate(() => { history.back(); setTimeout(() => history.back(), 30); });
  await demoStep(page, 3);
  for (let n = 2; n >= 1; n--) { await page.goBack(); await demoStep(page, n); }
  await page.goBack();
  await demoGone(page);
  expect(await page.evaluate(() => location.hash) === '#larm' && (await txt(page, '#view h1')) === 'Larmkod' && !(await page.locator('#banner .banner').count()), 'demon är avslutad och larmsidan visas igen');
  await go(page, '#hem');
  await page.click('.intro [data-act="tour"]');
  const at = n => page.waitForFunction(k => { const a = document.activeElement; return a.dataset.t === 'next' && document.querySelector('.tour-prog').textContent === k + ' av 11'; }, n, { timeout: 8000 });
  await at(1);
  await page.click('.tour-pop [data-t="next"]');
  await at(2);
  await page.goBack();
  await at(1);
  expect(await page.evaluate(() => location.hash) === '#hem', 'rundturen är tillbaka i första steget');
  await ctx.close();
});

/* Bakåt i en Android-telefon ber webbläsaren att stänga det som ligger överst. I Chromium på en dator gör Esc samma sak,
   så här stängs appens egen lyssnare på Esc av. I demon ska Bakåt i stället gå till förra steget. */
await test('dialog-bakat', async () => {
  const { ctx, page } = await open(browser, { ctx: await phone(browser), mock: { seed: { 'devices/egen': { name: 'Egen pump', category: 'pump', dept: 'IVA' } } } });
  const deaf = on => page.evaluate(x => { if (!window.__deaf) addEventListener('keydown', e => { if (window.__deaf.on) e.stopImmediatePropagation(); }, true); window.__deaf = { on: x }; }, on);
  const back = async () => { await deaf(true); await page.keyboard.press('Escape'); await page.waitForTimeout(100); await deaf(false); };
  const now = () => page.evaluate(() => `${document.querySelector('#overlays').children.length} ${location.hash} ${document.activeElement.dataset.act || ''}`);
  await visit(page, '#enhet-flow300');
  for (const act of ['ticketNew', 'more']) {
    await tap(page, `#devHead [data-act="${act}"], #tabbar [data-act="${act}"]`);
    expect((await now()).startsWith('1 '), 'dialogen är öppen: ' + act);
    await back();
    expect(await now() === `0 #enhet-flow300 ${act}`, `Bakåt stänger dialogen, sidan är kvar och fokus är på knappen: ${await now()}`);
  }
  await page.evaluate(() => { window.__under = new CloseWatcher(); window.__under.onclose = () => { window.__under = 'klar'; }; });
  await tap(page, '#devHead [data-act="ticketNew"]');
  await tap(page, '.modal-f [data-act="closeOverlay"]');
  await back();
  expect(await page.evaluate(() => window.__under === 'klar'), 'efter Avbryt går Bakåt vidare till det som ligger under, här testets egen bevakare');
  await asRole(page, 'admin');
  await visit(page, '#enhet-egen');
  await tap(page, '#devHead [data-act="editDevice"]');
  await tap(page, '.modal [data-act="deleteDevice"]');
  expect((await now()).startsWith('2 #enhet-egen'), 'frågan om att ta bort ligger ovanpå dialogen: ' + await now());
  await back();
  expect(await now() === '1 #enhet-egen deleteDevice', 'Bakåt stänger bara frågan: ' + await now());
  await back();
  expect(await now() === '0 #enhet-egen editDevice', 'Bakåt en gång till stänger dialogen: ' + await now());
  await visit(page, '#om');
  await tap(page, '#view [data-act="demo"]');
  await demoStep(page, 1);
  let n = 1;
  while (!(await page.locator('#overlays > *').count())) await demoNext(page, ++n);
  await back();
  expect(await page.locator('#overlays > *').count() === 1 && await page.locator('.tour-pop').count() === 1, `dialogen i demons steg ${n} stängs inte av Bakåt`);
  await ctx.close();
});

/* Demon väntar på det som håller på att sparas och startar inte medan AI:n arbetar. Annars hamnar svaret i demon. */
await test('demo-vantar', async () => {
  const a = await open(browser, { hash: '#enhet-flow300', mock: { slow: 500 }, ctx: await demoCtx() });
  await a.page.fill('.composer textarea', 'Hur länge räcker batteriet?');
  await a.page.keyboard.press('Enter');
  await a.page.waitForSelector('.msg-a .typing');
  await a.page.click('.rail [data-act="demo"]');
  await a.page.locator('.toast', { hasText: 'AI:n arbetar fortfarande. Starta demon när den är klar.' }).waitFor();
  expect(!(await a.page.locator('.tour-pop').count()) && !(await a.page.locator('#banner .banner').count()), 'demon startar inte');
  await a.page.waitForSelector('.msg-a .a-actions', { timeout: 8000 });
  await a.page.click('.rail [data-act="demo"]');
  await demoStep(a.page, 1);
  await a.ctx.close();
  const b = await open(browser, { mock: { ack: 700 }, ctx: await demoCtx() });
  await newTicket(b.page, 'flow300', { rpWhat: 'Displayen är svart.' });
  await b.page.click('[data-form="report"] .btn-primary');
  await b.page.evaluate(() => document.querySelector('.rail [data-act="demo"]').click()); /* sparandet pågår */
  await demoStep(b.page, 1);
  await b.page.click('.tour-pop [data-t="end"]');
  await demoGone(b.page);
  expect((await savedTickets(b.page)).map(t => t.what).join() === 'Displayen är svart.' && (await auditOf(b.page, 'report')).length === 1, 'felanmälan och raden i händelseloggen sparades före demon');
  await b.ctx.close();
});

/* ----- Språk ----- */
/* Språket som visas: sidans lang, fliken, menyn, sidans rubrik och en av exempelenheterna. */
const SHOWN = { sv: 'sv | Cleamu – tekniskt användarstöd för medicinteknisk utrustning | Hem | Vad behöver du hjälp med? | Infusionspump Flow 300',
  en: 'en | Cleamu – technical user support for medical equipment | Home | What do you need help with? | Flow 300 infusion pump' };
const shownIn = page => page.evaluate(() => [document.documentElement.lang, document.title, ...['#nav a', '#view h1', '#view .tile-name'].map(q => { const el = document.querySelector(q); return el ? el.textContent.replace(/\s+/g, ' ').trim() : 'saknas'; })].join(' | '));
/* Webbläsarens språk första gången, sedan personens eget val, som sparas hos personen. */
await test('sprak-val', async () => {
  const is = async (page, code, what) => { const s = await shownIn(page); expect(s === SHOWN[code], `${what}: ${s}`); };
  const prefs = async page => ((await allDocs(page))['data/users/u_test1/prefs'] || {}).lang;
  for (const [locale, code] of [['en-US', 'en'], ['sv-FI', 'sv'], ['de-DE', 'sv']]) {
    const { ctx, page } = await open(browser, { locale });
    await is(page, code, `webbläsaren är inställd på ${locale}`);
    expect(await prefs(page) === undefined, 'webbläsarens språk sparas inte som ett val');
    await ctx.close();
  }
  /* Valet i menyn: sidan byter språk direkt, fokus stannar på knappen och valet sparas hos personen. */
  const { ctx, page } = await open(browser, { hash: '#enhet-flow300' });
  await page.fill('.composer textarea', 'Hur länge räcker batteriet?');
  await page.keyboard.press('Enter');
  await page.waitForSelector('.msg-a .a-actions');
  await page.click('.rail [data-lang="en"]');
  expect(await page.evaluate(() => document.activeElement.matches('.rail [data-lang="en"].is-on')), 'fokus är kvar på språket som valdes');
  expect((await txt(page, '.toast')).startsWith('The app is now shown in English') && (await txt(page, '#devHead')).includes('Flow 300 infusion pump'), 'sidan och beskedet är på engelska: ' + await txt(page, '.toast'));
  expect(!(await page.locator('#devPanel .msg-q').count()) && !(await txt(page, '#devPanel')).includes('batteriet'), 'chatten om den svenska exempelmanualen visas inte bredvid den engelska');
  await go(page, '#hem');
  await is(page, 'en', 'efter valet');
  await page.waitForTimeout(1100); /* personliga val sparas efter en knapp sekund */
  expect(await prefs(page) === 'en', 'valet sparas hos personen: ' + await prefs(page));
  await page.click('.rail [data-lang="sv"]');
  await is(page, 'sv', 'tillbaka till svenska');
  await ctx.close();
  /* Valet följer med personen till en annan dator, och går före webbläsarens språk. */
  const other = await open(browser, { mock: { seed: { 'data/users/u_test1/prefs': { lang: 'en' } } } });
  await is(other.page, 'en', 'valet från en annan dator');
  await other.ctx.close();
  /* Fristående sparas valet i webbläsaren. Efter en omladdning visas sidan aldrig först på fel språk. */
  const solo = await open(browser, { noClaude: true });
  await solo.page.click('.rail [data-lang="en"]');
  await solo.page.waitForTimeout(1100);
  await solo.page.addInitScript(() => { window.__langs = []; new MutationObserver(() => window.__langs.push(document.documentElement.lang)).observe(document, { subtree: true, attributes: true, attributeFilter: ['lang'] }); });
  await solo.page.reload();
  await solo.page.waitForSelector('#view h1');
  await is(solo.page, 'en', 'efter en omladdning');
  expect(await solo.page.evaluate(() => window.__langs.length > 0 && window.__langs.every(c => c === 'en')), 'bara engelska har visats: ' + await solo.page.evaluate(() => window.__langs.join()));
  await solo.ctx.close();
  /* I telefonen: knappen överst och raden i menyn Mer. */
  const small = await open(browser, { ctx: await phone(browser) });
  await tap(small.page, '#topbar [data-act="lang"]');
  await is(small.page, 'en', 'knappen överst i telefonen');
  expect(await small.page.evaluate(() => document.activeElement.matches('#topbar [data-act="lang"]')), 'fokus är kvar på knappen');
  await tap(small.page, '#tabbar [data-act="more"]');
  await tap(small.page, '.sheet [data-lang="sv"]');
  await is(small.page, 'sv', 'raden i menyn Mer');
  expect(!(await small.page.locator('.sheet').count()) && await small.page.evaluate(() => document.activeElement.dataset.act === 'more'), 'menyn stängs och fokus går tillbaka till Mer');
  await small.ctx.close();
});

/* Det som är skrivet men inte sparat ligger kvar när språket byts. */
await test('sprak-skrivet', async () => {
  const text = 'Tryck på PÅ. Pumpen gör ett självtest i fem sekunder innan den går att använda.';
  const seed = {
    'devices/egen': { name: 'Egen pump', category: 'pump', dept: 'IVA' },
    'manuals/m-egen': { deviceId: 'egen', title: 'Egen pump, bruksanvisning', version: 'Utgåva 1', lang: 'sv', uploadedAt: 5, pages: [{ n: 1, text }] },
    'courses/c-egen': { deviceId: 'egen', manualId: 'm-egen', version: 'Utgåva 1', rev: 5, status: 'draft', madeAt: 5, depts: ['IVA'], months: 0, modules: [], questions: [{ id: 'q1', q: 'Hur lång tid tar självtestet?', options: ['1 s', '5 s', '20 s', '60 s'], correct: 1, page: 1, quote: text.split('. ')[1] }], verbatim: true }
  };
  const { ctx, page } = await open(browser, { hash: '#fraga', mock: { seed } });
  const lang = async code => { await page.click(`.rail [data-lang="${code}"]`); await page.waitForFunction(s => document.documentElement.lang === s, code); };
  const long = 'Hur länge räcker batteriet i pumpen när den har stått oladdad i ett förråd i flera veckor och sedan används på natten? '.repeat(3).trim();
  await page.fill('.composer textarea', long);
  const high = await page.evaluate(() => document.querySelector('.composer textarea').offsetHeight);
  await lang('en');
  expect(await page.inputValue('.composer textarea') === long && await page.evaluate(() => document.querySelector('.composer textarea').offsetHeight) === high, 'frågan ligger kvar, i ett lika högt fält');
  await asAdmin(page);
  await go(page, '#installningar');
  await page.fill('#sOrg', 'Provsjukhuset');
  await page.selectOption('#sCert', '24');
  await lang('sv');
  expect(await page.inputValue('#sOrg') === 'Provsjukhuset' && await page.inputValue('#sCert') === '24', 'inställningarna ligger kvar');
  /* Redigeraren: allt i formuläret, och det går att spara efteråt. */
  await go(page, '#kursadmin-egen');
  await page.fill('#kq0', 'Hur länge pågår självtestet?');
  await page.check('input[name="r0"][value="2"]');
  await page.selectOption('#kaMonths', '18');
  await page.uncheck('.kdepts input[value="IVA"]');
  await lang('en');
  await page.waitForFunction(() => document.querySelector('#kaState')?.textContent.includes('Unsaved changes'));
  await page.click('.kactions button:has-text("Save changes")');
  await page.waitForFunction(() => document.querySelector('#kaState').textContent.includes('Draft'));
  const c = (await allDocs(page))['courses/c-egen'];
  expect(c.questions[0].q === 'Hur länge pågår självtestet?' && c.questions[0].correct === 2 && c.months === 18 && !c.depts.length, 'ändringarna sparas: ' + JSON.stringify([c.questions[0], c.months, c.depts]));
  /* Exempelkursen är en annan på det andra språket. Då följer ändringarna inte med dit. */
  await go(page, '#kursadmin-flow300');
  await page.fill('#kq0', 'My own question?');
  await lang('sv');
  await page.waitForFunction(() => document.querySelector('#kaState')?.textContent.includes('Publicerad'));
  expect(!(await page.inputValue('#kq0')).includes('My own') && !(await page.locator('.kdepts input[value="Ward 24"]').count()), 'den svenska exempelkursen är orörd: ' + await page.inputValue('#kq0'));
  /* Filtret på avdelning hör till sidans läge. Listan och fältet säger samma sak efter bytet. */
  await go(page, '#arenden');
  await page.selectOption('#tkUrg', { index: 1 });
  await page.selectOption('#tkDept', 'IVA'); /* avdelningen finns på båda språken, eftersom den egna pumpen står där */
  const urg = await page.inputValue('#tkUrg');
  await lang('en');
  expect(await page.inputValue('#tkUrg') === urg && await page.locator('#tkDept option[value="IVA"]').count() === 1 && await page.inputValue('#tkDept') === '', 'filtren stämmer med listan');
  await ctx.close();
});

/* Loggarna sparar vad som hände och inga färdiga meningar. Därför visas de på läsarens språk, vilket språk den som gjorde
   något än använde. Rader från äldre versioner har en färdig text och visas som de är. Texten i en patientfråga sparas
   aldrig, vare sig mönstret eller modellen har avvisat den. */
await test('logg-sprak', async () => {
  const t = Date.now() - 60000, day = new Date(t).toLocaleDateString('sv-SE'), old = { t, d: 'flow300' };
  const seed = { [`logs/${day}`]: { entries: { gammal: { ...old, q: '(patientfråga, texten sparas inte)', k: 'annat', st: 'avvisad', m: 'chatt' } } }, [`audit/${day.slice(0, 7)}`]: { entries: { gammal: { ...old, type: 'tip', text: 'Lokalt tips publicerat av avdelningschefen.', by: '' } } } };
  const { ctx, page } = await open(browser, { hash: '#enhet-flow300', mock: { seed } });
  await page.click('[data-act="shortcut"][data-k="start"]');
  await page.waitForSelector('.msg-a .a-actions');
  for (const q of ['Vilken dos ska patienten ha?', 'Vilken hastighet ska jag ställa in?']) expect((await txt(await askChat(page, q), '.a-status.avvisad')).length > 0, 'avvisas: ' + q);
  for (const q of ['Hur startar jag pumpen?', 'Var sitter pumpens säkring?']) {
    await (await askChat(page, q)).locator('[data-act="flag"]').click();
    await page.click('.modal .btn-primary');
    await page.waitForFunction(() => [...document.querySelectorAll('.msg-a')].pop().textContent.includes('Flaggat'));
  }
  const docs = await allDocs(page), saved = JSON.stringify(docs), marks = Object.entries(docs).filter(([k]) => k.startsWith('logs/')).flatMap(([, d]) => Object.values(d.entries)).filter(e => e.st === 'avvisad' && e.t > t);
  expect(marks.length === 2 && marks.every(e => e.q.key === 'ui.patientQ') && !/Vilken (?:dos|hastighet) ska/.test(saved), 'patientfrågornas text sparas inte: ' + JSON.stringify(marks));
  await asAdmin(page);
  const table = async tab => { await page.click(`#view [data-act="logTab"][data-tab="${tab}"]`); await page.waitForSelector('#logBody tbody tr'); return page.$$eval('#logBody tbody tr', l => l.map(r => r.textContent.replace(/\s+/g, ' '))); };
  const count = (rows, s) => rows.filter(r => r.includes(s)).length;
  await go(page, '#logg');
  expect(count(await table('q'), '(patientfråga, texten sparas inte)') === 3 && count(await table('a'), 'Svar flaggat: ') > 0, 'loggen på svenska');
  await page.click('.rail [data-lang="en"]');
  await page.waitForFunction(() => document.documentElement.lang === 'en');
  const qs = await table('q'), ev = await table('a');
  expect(count(qs, '(patient question, the text is not saved)') === 2 && count(qs, '(patientfråga, texten sparas inte)') === 1, 'patientfrågorna visas på engelska, den gamla raden som den är: ' + qs.slice(0, 5).join(' | '));
  expect(count(qs, 'How do I start the device and get it ready for use?') === 1 && !count(qs, 'Hur startar jag enheten'), 'genvägens fråga visas på engelska: ' + qs.slice(0, 5).join(' | '));
  expect(count(ev, 'Answer flagged: ') > 0 && !count(ev, 'Svar flaggat') && count(ev, 'Lokalt tips publicerat av avdelningschefen.') === 1, 'händelserna visas på engelska, den gamla som den är: ' + ev.slice(0, 4).join(' | '));
  /* Den ansvariga ser sidhänvisningen och Cleamus fasta rad på sitt språk, manualens text som den är. */
  await go(page, '#granska');
  await page.click('[data-act="revTab"][data-tab="flags"]');
  const flagged = (await page.$$eval('#revBody .panel', l => l.map(x => x.textContent.replace(/\s+/g, ' ')))).filter(x => /pumpen\?|säkring\?/.test(x));
  expect(flagged.length === 2 && flagged.some(x => /Excerpt: Infusionspump Flow 300, page 3, 2 Översikt; /.test(x)) && flagged.some(x => x.includes('No excerpt in the manual answers the question')) && !flagged.some(x => /Utdrag|sida \d|Inget utdrag/.test(x)), 'flaggade svar på engelska: ' + flagged.join(' | '));
  await ctx.close();
});

/* En fråga på engelska till en svensk manual, först utan AI och sedan med. Svaret är manualens egen text på svenska. */
await test('fraga-sprak', async () => {
  const pages = ['1 Säkerhet\n\nLäs hela bruksanvisningen innan pumpen används.', '2 Skötsel\n\nTorka av höljet med en fuktig duk efter varje rengöring. Använd aldrig aceton.',
    '3 Batteri\n\nBatteriet laddas när nätkabeln är ansluten. Ett fulladdat batteri räcker i fyra timmar.', '4 Förvaring\n\nFörvara pumpen torrt och dammfritt.'].map((text, i) => ({ n: i + 1, text }));
  const seed = { 'devices/egen': { name: 'Egen pump', category: 'pump', dept: 'IVA' }, 'manuals/m-egen': { deviceId: 'egen', title: 'Egen pump, bruksanvisning', version: 'Utgåva 1', lang: 'sv', uploadedAt: 5, pages } };
  const a = await open(browser, { hash: '#enhet-egen', locale: 'en-GB', mock: { noAI: true, seed } });
  const hits = msg => msg.locator('.fallback-hit').allTextContents();
  let got = await hits(await askChat(a.page, 'How do I clean the pump?'));
  expect(/page 2/.test(got[0]) && got[0].includes('fuktig duk'), 'sidan om rengöring kommer först: ' + JSON.stringify(got));
  got = await hits(await askChat(a.page, 'How long does a fully charged battery last?'));
  expect(/page 3/.test(got[0]) && got[0].includes('räcker i fyra timmar'), 'sidan om batteriet kommer först: ' + JSON.stringify(got));
  await a.page.locator('.msg-a').last().locator('.fallback-hit').first().click();
  expect(await txt(a.page, '.drawer .paper mark') === 'fulladdat', 'ordet är markerat i manualen: ' + await txt(a.page, '.drawer .paper mark'));
  await a.page.keyboard.press('Escape');
  await a.page.click('[data-tab="manual"]');
  await a.page.fill('[data-input="manualSearch"]', 'storage');
  await a.page.waitForFunction(() => document.querySelector('[id^="msOut"] .fallback-hit'));
  expect((await txt(a.page, '[id^="msOut"] .fallback-hit')).includes('Förvara pumpen torrt'), 'sökrutan i manualen klarar det också');
  await a.ctx.close();
  /* Med AI frågas modellen efter fler sökord, men bara när frågan och någon av manualerna har olika språk. */
  for (const [locale, own, question, extra] of [['en-GB', seed, 'How do I clean the pump?', 1], ['en-GB', {}, 'How do I clean the pump?', 0], ['sv-SE', {}, 'Hur rengör jag pumpen?', 1]]) {
    const b = await open(browser, { hash: '#fraga', locale, mock: { seed: own } });
    await askChat(b.page, question);
    const calls = await b.page.evaluate(() => window.__aiCalls.map(c => JSON.stringify(c.input))), ask = calls.filter(c => c.includes('Ge sökord')).length;
    expect(ask === extra && calls.length === 1 + extra, `${locale}: ${ask} anrop efter sökord av ${calls.length}, inte ${extra}`);
    if (own === seed) expect(calls[calls.length - 1].includes('Torka av höljet med en fuktig duk'), 'den svenska texten skickas med');
    await b.ctx.close();
  }
});

/* Länken #demo-en går att dela med den som inte läser svenska. Språket i länken är inget val: den som har valt ett
   eget språk får tillbaka det efter demon. */
await test('demo-sprak', async () => {
  const run = async (hash, code, after, mock = {}) => {
    const { ctx, page } = await open(browser, { hash, mock, ctx: await demoCtx() });
    await demoStep(page, 1, code);
    await page.click('.tour-pop [data-t="end"]');
    await demoGone(page);
    const s = await shownIn(page);
    expect(s === SHOWN[after] && await page.evaluate(() => location.hash) === '#hem', `${hash}, efter demon: ${s}`);
    await page.waitForTimeout(1000);
    expect(!Object.values(await allDocs(page)).some(d => d.lang && d.lang !== mock.seed?.['data/users/u_test1/prefs'].lang), 'länkens språk sparas inte');
    /* Knappen startar demon på det språk som visas. */
    await page.click('.intro [data-act="demo"]');
    await demoStep(page, 1, after);
    await ctx.close();
  };
  const chose = lang => ({ seed: { 'data/users/u_test1/prefs': { lang } } });
  await run('#demo-en', 'en', 'en');
  await run('#DEMO-EN', 'en', 'sv', chose('sv'));
  await run('#demo-sv', 'sv', 'en', chose('en'));
  await run('#demo', 'en', 'en', chose('en'));
  await run('#demo-de', 'sv', 'sv');
});

/* Hela demon och sidorna som den visar, på engelska. Varje ord på skärmen ska finnas i den engelska språkfilen eller
   exempeldatan. Ett svenskt ord hittas då var det än står: i koden, i stilmallen eller i en etikett för skärmläsare. */
const ENGLISH = wordsOf('en');
const notEnglish = async (page, known) => { const odd = strange(await page.evaluate(shownText), ENGLISH, known); return odd.length ? 'ord som inte är engelska:\n' + odd.join('\n') : ''; };
const onlyEnglish = async (page, at) => { const odd = await notEnglish(page); expect(!odd, `${at}: ${odd}`); };
await test('demo-engelska', async () => {
  for (const ctx of [await demoCtx(1280, 860), await phone(browser)]) {
    const { page } = await open(browser, { noClaude: true, hash: '#demo-en', ctx }), flat = async sel => (await txt(page, sel)).replace(/\s+/g, ' ');
    const shows = {
      2: async () => await flat('#devPanel .msg-q') === 'The pump shows E-23. What do I do?' && /DOWNSTREAM OCCLUSION.*From the manual, page 7, word for word.*Follow the line from the pump to the patient/.test(await flat('#devPanel .alarm-card')),
      3: async () => (await flat('.drawer')).startsWith('Demovia Flow 300, Instructions for Use') && (await flat('.drawer .paper mark')).startsWith('E-23 DOWNSTREAM OCCLUSION'),
      6: async () => await page.inputValue('#phCode') === 'E-92' && /Flow 300 infusion pump.*Found/.test(await flat('[data-ph-match]')),
      7: async () => /^E-92 TECHNICAL FAULT.*Contact biomedical engineering.*Report to biomed/.test(await flat('#alOut .alarm-card')),
      8: async () => (await page.inputValue('#rpWhat')).startsWith('Alarm E-92, TECHNICAL FAULT') && await page.inputValue('#rpDept') === 'Ward 24',
      10: async () => await page.$$eval('.kmatrix tbody tr', l => l.length === 5 && l.every(r => r.textContent.includes('Ward 24'))),
      11: async () => /^SEK \d{2,3},\d{3}$/.test(await flat('.rep-big'))
    };
    for (let n = 1; n <= 12; n++) {
      await (n === 1 ? demoStep(page, 1, 'en') : demoNext(page, n, 'en'));
      await onlyEnglish(page, `steg ${n}`);
      if (shows[n]) expect(await shows[n](), `steg ${n} visar den engelska exempeldatan`);
    }
    await page.click('.tour-pop [data-t="next"]');
    await demoGone(page);
    /* Personalens sidor utanför demon, flikarna på enhetens sida och menyn Mer. */
    for (const r of ['hem', 'enheter', 'enhet-vac20', 'enhet-cardio12', 'fraga', 'larm', 'natt', 'om', 'enhet-flow300']) { await go(page, '#' + r); await onlyEnglish(page, '#' + r); }
    for (const t of ['kort', 'larm', 'tips', 'manual', 'info']) { await page.click(`#devTabs [data-tab="${t}"]`); await page.waitForTimeout(150); await onlyEnglish(page, 'fliken ' + t); }
    if (await page.locator('#tabbar').isVisible()) { await page.click('#tabbar [data-act="more"]'); await onlyEnglish(page, 'menyn Mer'); }
    await ctx.close();
  }
});

/* Det som lämnar appen på engelska: filerna som sparas, med sina namn, och mejlet till MT. */
await test('filer-engelska', async () => {
  const { ctx, page } = await open(browser, { hash: '#enhet-flow300', locale: 'en-GB', mock: { seed: { 'settings/app': { ticketMode: 'mail', ticketMailDefault: 'mt@demo.example' } } } });
  const odd = [], check = (what, lines) => odd.push(...strange(lines.map(l => [what, l]), ENGLISH));
  const file = async (sel, like) => {
    saved.clear();
    await page.click(sel);
    for (let i = 0; i < 80 && !saved.size; i++) await page.waitForTimeout(100);
    const [[name, buf] = ['inget', Buffer.from('')]] = saved, lines = /pdf$/.test(name) ? pdfLines(buf) : buf.toString('utf8').split(/[\n;]/);
    expect(like.test(name) && lines.length > 4, `filen heter ${name} och har ${lines.length} rader`);
    check(name, [...lines, name.replace(/[_-]/g, ' ')]);
  };
  await asAdmin(page);
  await page.click('#devTabs [data-tab="kort"]');
  await file('[data-act="cardPdf"]', /^Quick_card_.+pdf$/);
  await page.click('#devTabs [data-tab="info"]');
  await file('[data-act="labelPdf"]', /^QR_label_.+pdf$/);
  await go(page, '#kompetens');
  await file('[data-act="kompPdf"]', /^cleamu-competence-certificates.pdf$/);
  await file('[data-act="kompCsv"]', /^cleamu-competence-certificates.csv$/);
  await go(page, '#logg');
  await file('[data-act="logCsv"]', /^cleamu-question-log.csv$/);
  await go(page, '#rapport');
  await page.waitForSelector('.rep-big');
  await file('[data-act="repPdf"]', /^Value_report_.+pdf$/);
  await go(page, '#korkort');
  await page.fill('#meName', 'Sara Lindqvist');
  await page.fill('#meDept', 'ICU');
  await page.click('[data-form="me"] .btn-primary');
  await file('[data-act="certPdf"]', /^Competence_certificate_.+pdf$/);
  /* Mejlets ämnesrad och text ligger i länken. */
  await go(page, '#enhet-flow300');
  await page.click('#devHead [data-act="ticketNew"]');
  await page.fill('#rpCode', 'E-94');
  await page.fill('#rpWhat', 'The display does not start.');
  await page.click('[data-form="report"] .btn-primary');
  const mail = new URL(await page.getAttribute('#tkMailLink', 'href')).searchParams;
  check('mejlet', [mail.get('subject'), ...mail.get('body').split('\r\n')]);
  expect(/^Fault report FA-/.test(mail.get('subject')) && mail.get('body').includes('The display does not start.'), 'mejlet har ämnesrad och text: ' + mail.get('subject'));
  expect(!odd.length, `ord som inte är engelska:\n${odd.join('\n')}`);
  await ctx.close();
});

/* ----- Flera manualer på en gång (#uppladdning) ----- */
const batchPage = async (opts = {}) => {
  const o = await open(browser, { hash: '#manualer', ...opts });
  await o.page.evaluate(() => document.querySelector('#railFoot [data-role="admin"]').click());
  await go(o.page, '#manualer');
  await o.page.click('[data-act="batchNew"]');
  await o.page.waitForSelector('#bDrop');
  return o;
};
const cardOf = (page, name) => page.locator('.bcard', { has: page.locator('.bcard-n', { hasText: name }) });
/* Märket på kortet ändras när sidan ritas nästa gång. */
const badge = async (page, name, want) => { const b = cardOf(page, name).locator('.bcard-h .badge'); for (let i = 0; i < 40 && await b.innerText() !== want; i++) await page.waitForTimeout(25); return await b.innerText() === want; };
const batchCalm = page => page.waitForFunction(() => document.querySelector('.bcard') && !document.querySelector('.bcard .typing'), null, { timeout: 40000 });
const batchSay = (page, text) => page.waitForFunction(t => document.querySelector('#bStat')?.textContent === t, text, { timeout: 20000 }).catch(async () => { throw new Error(`Förväntan: raden längst ner säger "${text}": "${await page.locator('#bStat').textContent()}"`); });
const batchSave = async page => { await page.click('[data-act="batchSave"]'); await page.click('.modal [data-x="yes"]'); await page.waitForFunction(() => !document.querySelector('.modal') && ![...document.querySelectorAll('.bcard .badge')].some(b => /Sparar/.test(b.textContent)), null, { timeout: 20000 }); await page.waitForTimeout(80); };
const manualsOf = async page => Object.fromEntries(Object.entries(await allDocs(page)).filter(([k]) => /^manuals\/[^/]+$/.test(k)).map(([, m]) => [m.deviceId, m]));

/* Sex filer i en omgång: en är trasig och en är skannad. De andra hamnar på rätt enhet, och svaren kommer ur dem. */
await test('uppladdning-flera', async () => {
  const { ctx, page } = await batchPage();
  await page.setInputFiles('#bFile', await batchFiles());
  await batchCalm(page);
  await batchSay(page, '3 klara att spara, 2 saknar uppgifter, 1 kunde inte läsas.');
  expect(await page.locator('.bcard').count() === 6, 'ett kort per fil');
  expect((await cardOf(page, 'Trasig manual.pdf').innerText()).includes('Filen är skadad eller är ingen PDF. Hämta den igen från tillverkaren.'), 'den trasiga filen säger vad som är fel');
  expect(!Object.keys(await manualsOf(page)).length, 'inget är sparat än');
  const val = (name, k) => cardOf(page, name).locator(`[name="${k}"]`).inputValue(), link = name => cardOf(page, name).locator('[data-change="batchTarget"]').inputValue();
  for (const [name, dev, version, issued] of [['Flow 300', 'flow300', 'Rev E', '2026-05-20'], ['cardio12', 'cardio12', 'Version 1.4', '2024-03-01'], ['Vista M5', 'vistam5', 'Rev 3.3', '2026-01-15'], ['Testpump_X1', 'new', 'Rev A', '2025-06-01']]) {
    const got = [await link(name), await val(name, 'version'), await val(name, 'issued')];
    expect(got.join() === [dev, version, issued].join(), `${name} fylls i: ${got}`);
  }
  expect((await cardOf(page, 'Flow 300').innerText()).includes('Ersätter Rev D') && (await cardOf(page, 'Flow 300').innerText()).includes('Nya larmkoder: E-61.'), 'kortet visar vad som ersätts och nya larmkoder');
  await page.screenshot({ path: SHOTS + '/60-flera-manualer.png' });

  /* Den skannade filen tolkas med OCR. Under tiden går det att fylla i de andra korten. */
  await page.evaluate(() => { window.__MOCK_OPTS.slow = 400; });
  await cardOf(page, 'skannad.pdf').locator('[data-act="batchOcr"]').click();
  await cardOf(page, 'skannad.pdf').locator('[role="progressbar"]').waitFor();
  await cardOf(page, 'Testpump_X1').locator('[name="dept"]').fill('Avdelning 24');
  expect(await badge(page, 'Testpump_X1', 'Klar att spara') && await badge(page, 'skannad.pdf', 'Tolkar'), 'kortet blir klart medan OCR pågår');
  await batchCalm(page);
  await page.evaluate(() => { window.__MOCK_OPTS.slow = 0; });
  await page.click('[data-act="batchDept"]');
  expect(await val('skannad.pdf', 'dept') === 'Avdelning 24' && await val('skannad.pdf', 'name') === '', 'avdelningen används för alla nya enheter');
  await cardOf(page, 'skannad.pdf').locator('[name="name"]').fill('Sugenhet S7');
  await cardOf(page, 'skannad.pdf').locator('[name="version"]').fill('Utgåva 3');
  await cardOf(page, 'skannad.pdf').locator('[name="issued"]').fill('2022-04-01');
  /* AI:n fyller bara i det som är tomt och som står i manualen. */
  await page.click('[data-act="batchFill"]');
  await batchCalm(page);
  expect(await val('Testpump_X1', 'manufacturer') === 'Testbolaget' && await val('Testpump_X1', 'model') === 'X1' && await val('skannad.pdf', 'version') === 'Utgåva 3' && await val('skannad.pdf', 'manufacturer') === '', 'AI:n fyllde i tillverkare och modell där de saknades');

  await page.click('[data-act="batchSave"]');
  const ask = await page.locator('.modal').innerText();
  expect(/Spara 5 manualer\?/.test(ask) && /Infusionspump Flow 300 \(Avdelning 24\)\s+Rev E ersätter Rev D\s+Flow 300 bruksanvisning Rev E\.pdf/.test(ask) && /Testpump X1 \(Avdelning 24\)\s+Ny enhet\. Rev A/.test(ask) && !ask.includes('Trasig'), 'frågan visar vilken enhet varje manual hör till: ' + ask);
  await page.click('.modal [data-x="yes"]');
  await batchSay(page, '5 sparade, 1 kunde inte läsas.');
  const docs = await allDocs(page), man = await manualsOf(page), dev = Object.fromEntries(Object.entries(docs).filter(([k]) => /^devices\/[^/]+$/.test(k)).map(([k, d]) => [d.name, { ...d, id: k.slice(8) }]));
  const x1 = dev['Testpump X1'], s7 = dev['Sugenhet S7'];
  expect(x1 && s7 && Object.keys(dev).length === 2 && x1.dept === 'Avdelning 24' && x1.manufacturer === 'Testbolaget', 'två nya enheter: ' + Object.keys(dev));
  const where = { flow300: 'Flow 300 bruksanvisning Rev E.pdf', cardio12: 'cardio12_IFU_en.pdf', vistam5: 'Vista M5 user manual.pdf', [x1.id]: 'Testpump_X1-bruksanvisning (1).pdf', [s7.id]: 'skannad.pdf' };
  expect(Object.keys(man).length === 5 && Object.entries(where).every(([id, file]) => man[id] && man[id].fileName === file), 'varje manual hamnar på rätt enhet: ' + JSON.stringify(Object.fromEntries(Object.entries(man).map(([k, m]) => [k, m.fileName]))));
  const words = { flow300: 'E-61 NÄTVERK SAKNAS', cardio12: 'Press the ON key', vistam5: 'T-112 SPO2 SENSOR OFF', [x1.id]: 'Tryck på START i två sekunder', [s7.id]: 'Z-9 SENSORFEL' };
  for (const [id, w] of Object.entries(words)) { const text = Object.entries(docs).filter(([k]) => k.startsWith(`manuals/m-${id}/parts/`)).map(([, v]) => JSON.stringify(v)).join(' '); expect(text.includes(w), `manualens text hör till ${id}: ${text.slice(0, 120)}`); }
  expect(man.cardio12.lang === 'en' && man.flow300.lang === 'sv' && man.flow300.history[0].version === 'Rev D' && man[s7.id].ocrPages === 2, 'språk, historik och OCR sparas');
  expect((await auditOf(page, 'manual')).length === 5, 'fem rader i händelseloggen');
  expect((await txt(page, '#bTools')).includes('5 manualer är sparade') && !(await page.locator('[data-act="batchSave"]').count()), 'inget är kvar att spara');
  await page.screenshot({ path: SHOTS + '/61-flera-sparade.png' });
  /* Larmkoden som är ny i Rev E går att slå upp direkt. */
  await cardOf(page, 'Flow 300').locator('a', { hasText: 'Till enheten' }).click();
  await page.click('[data-tab="larm"]');
  await page.fill('.alarm-input', 'E-61');
  await page.click('.alarm-form .btn-primary');
  await page.waitForFunction(() => /NÄTVERK SAKNAS/.test(document.querySelector('#devPanel').innerText), null, { timeout: 8000 });
  /* I en ny omgång är de sparade borta. Filen som inte gick att läsa ligger kvar tills den tas bort. */
  await go(page, '#manualer');
  await page.click('[data-act="batchNew"]');
  await batchSay(page, '1 kunde inte läsas.');
  await page.click('[data-act="batchDrop"]');
  await page.waitForSelector('#bDrop');
  await ctx.close();
});

/* Varje fel stannar på sitt kort: fel filtyp, tom fil, lösenord, personnummer, OCR, AI och lagring. */
await test('uppladdning-flera-fel', async () => {
  const { ctx, page } = await batchPage();
  const mock = o => page.evaluate(v => Object.assign(window.__MOCK_OPTS, v), o), all = await batchFiles(), flow = all[0], scan = all[4];
  const more = 'Läs den här texten innan apparaten används, och följ stegen i den ordning de står.';
  await page.setInputFiles('#bFile', [textFile('Vac 20 bruksanvisning.txt', `Modellia Medical Vac 20\nUtgåva 3\nUtgiven 2026-02-01\n${more}\nTestad på patient 19900101-0017.`), { ...textFile('lathund.docx', 'x'), mimeType: 'application/msword' },
    { name: 'tom.pdf', mimeType: 'application/pdf', buffer: Buffer.alloc(0) }, locked('losenord.pdf'), textFile('Patient 19121212-1212.txt', 'x'), broken('trasig.pdf'), scan, flow]);
  await batchCalm(page);
  await batchSay(page, '2 klara att spara, 1 saknar uppgifter, 5 kunde inte läsas.');
  for (const [name, text] of [['lathund.docx', 'Filtypen stöds inte'], ['tom.pdf', 'Filen är tom'], ['losenord.pdf', 'Filen är lösenordsskyddad'], ['Patient', 'Filnamnet ser ut att innehålla ett personnummer'], ['trasig.pdf', 'Filen är skadad']]) {
    const t = await cardOf(page, name).innerText();
    expect(t.includes(text) && t.includes('Kunde inte läsas'), `${name} säger "${text}": ${t}`);
  }
  const vac = await cardOf(page, 'Vac 20').innerText();
  expect(vac.includes('Personnummer togs bort ur texten') && !(await page.locator('body').innerText()).includes('1212-1212'), 'personnumren tas bort och visas inte');
  /* Den som hämtar en trasig fil på nytt får den läst igen på samma kort. Samma fil två gånger läggs inte till. */
  await page.setInputFiles('#bFile', [textFile('trasig.pdf', 'x')]);
  await batchCalm(page);
  expect(await page.locator('.bcard').count() === 8, 'en trasig fil som väljs igen ersätter sitt kort');
  await page.setInputFiles('#bFile', join(TEST, 'testpump.pdf'));
  await batchCalm(page);
  await page.setInputFiles('#bFile', join(TEST, 'testpump.pdf'));
  await page.locator('.toast', { hasText: 'En av filerna fanns redan med.' }).waitFor();
  expect(await page.locator('.bcard').count() === 9, 'samma fil läggs inte till två gånger');
  await cardOf(page, 'testpump.pdf').locator('[data-act="batchDrop"]').click();
  /* Ett fel hos AI:n under OCR står på kortet, och ett nytt försök fungerar. */
  await mock({ aiError: 'rate_limited' });
  await cardOf(page, 'skannad.pdf').locator('[data-act="batchOcr"]').click();
  await batchCalm(page);
  const lim = await cardOf(page, 'skannad.pdf').innerText();
  expect(/AI/.test(lim) && await cardOf(page, 'skannad.pdf').locator('.notice.warn').count() === 2 && await badge(page, 'Flow 300', 'Klar att spara'), 'felet hos AI:n står på kortet: ' + lim);
  await mock({ aiError: '', slow: 600 });
  await cardOf(page, 'skannad.pdf').locator('[data-act="batchOcr"]').click();
  await cardOf(page, 'skannad.pdf').locator('[data-act="batchStop"]').click(); /* avbryt är inget fel */
  await batchCalm(page);
  expect(await cardOf(page, 'skannad.pdf').locator('.notice.warn').count() === 1, 'avbruten OCR ger inget felmeddelande');
  await mock({ slow: 0 });
  await cardOf(page, 'skannad.pdf').locator('[data-act="batchOcr"]').click();
  await batchCalm(page);
  expect((await cardOf(page, 'skannad.pdf').innerText()).includes('Fyll i enhetens namn, avdelning, version och utgivningsdatum.'), 'OCR fungerar vid nästa försök');
  /* Två filer till samma enhet stoppas tills en av dem har fått en annan. */
  await cardOf(page, 'skannad.pdf').locator('[data-change="batchTarget"]').selectOption('flow300');
  expect((await cardOf(page, 'Flow 300').innerText()).includes('Flera filer är kopplade till samma enhet') && await badge(page, 'Flow 300', 'Saknar uppgifter'), 'samma enhet två gånger stoppas');
  await page.click('[data-act="batchNext"]');
  expect(await page.evaluate(() => document.activeElement.dataset.id === document.querySelector('.bneed').closest('.bcard').id.slice(2)), 'Visa nästa går till det första kortet som saknar något');
  await cardOf(page, 'skannad.pdf').locator('[data-change="batchTarget"]').selectOption('new');
  await cardOf(page, 'skannad.pdf').locator('[name="name"]').fill('Sugenhet S7');
  await cardOf(page, 'skannad.pdf').locator('[name="dept"]').fill('IVA');
  await cardOf(page, 'skannad.pdf').locator('[name="version"]').fill('Utgåva 3');
  await cardOf(page, 'skannad.pdf').locator('[name="issued"]').fill('2022-04-01');
  /* Lagringen säger nej till en manual. De andra sparas, och inget halvt blir kvar. */
  await mock({ failWrite: '^manuals/m-flow300$' });
  await batchSave(page);
  expect((await cardOf(page, 'Flow 300').innerText()).includes('Manualen kunde inte sparas. Försök igen.') && await badge(page, 'Vac 20', 'Sparad') && await badge(page, 'skannad.pdf', 'Sparad'), 'felet står på kortet och de andra är sparade');
  expect((await txt(page, '.toasts')).includes('2 av 3 manualer är sparade. Felet står på kortet.'), 'beskedet säger hur många som sparades');
  let docs = await allDocs(page), man = await manualsOf(page);
  expect(!man.flow300 && !Object.keys(docs).some(k => k.startsWith('manuals/m-flow300/')) && man.vac20.version === 'Utgåva 3', 'ingen halv manual ligger kvar: ' + Object.keys(docs).filter(k => k.startsWith('manuals/')));
  await mock({ failWrite: '' });
  await batchSave(page);
  man = await manualsOf(page);
  expect(man.flow300 && man.flow300.version === 'Rev E' && await badge(page, 'Flow 300', 'Sparad'), 'nästa försök sparar manualen');
  /* Är lagringen full är det ingen mening att försöka med resten. */
  const pump = n => textFile(`Pump ${n}.txt`, `Pump ${n}\nRev A\nUtgiven 2025-01-0${n}\n${more}`);
  await page.setInputFiles('#bFile', [pump(1), pump(2), pump(3)]);
  await batchCalm(page);
  expect(await page.locator('.bcard').count() === 8 - 3 + 3, 'de sparade korten tas bort när en ny omgång börjar');
  await cardOf(page, 'Pump 1').locator('[name="dept"]').fill('IVA');
  await page.click('[data-act="batchDept"]');
  await mock({ failWrite: '^manuals/', failCode: 'quota_exceeded' });
  await batchSave(page);
  const says = await page.locator('.bcard', { hasText: 'Lagringen är full' }).count();
  docs = await allDocs(page);
  expect(says === 1 && !Object.keys(docs).some(k => k.startsWith('devices/pump-')), `full lagring stoppar resten och lämnar ingen tom enhet: ${says}`);
  await ctx.close();
});

/* Arbetet fortsätter när man byter sida, och demon rör det inte. Filer kan också komma från guiden eller dras in. */
await test('uppladdning-flera-sidor', async () => {
  const { ctx, page } = await batchPage({ ctx: await demoCtx() });
  const all = await batchFiles(), warns = () => page.evaluate(() => { const e = new Event('beforeunload', { cancelable: true }); window.dispatchEvent(e); return e.defaultPrevented; });
  expect(!(await warns()), 'sidan kan stängas utan fråga när inget väntar');
  await page.setInputFiles('#bFile', [all[0], all[5]]);
  await go(page, '#hem');
  await page.locator('.toast', { hasText: '2 manualer är lästa. Kontrollera och spara' }).waitFor({ timeout: 20000 });
  expect(await warns(), 'webbläsaren frågar innan osparade manualer försvinner');
  await page.locator('.toast a').click();
  await batchSay(page, '2 klara att spara.');
  await go(page, '#manualer');
  expect((await txt(page, '#manBatch')).includes('2 manualer är inte sparade än'), 'sidan Manualer påminner: ' + await txt(page, '#manBatch'));
  /* Demon har sin egen tomma omgång, så att inget sparas i den av misstag. */
  await page.click('.rail [data-act="demo"]');
  await demoStep(page, 1);
  expect(await page.evaluate(() => { const h = location.hash; location.hash = '#uppladdning'; return h; }) === '#hem' && await warns(), 'frågan finns kvar under demon');
  await page.waitForTimeout(200);
  expect(!(await page.locator('.bcard').count()), 'manualerna syns inte i demon');
  await page.evaluate(() => { const b = document.querySelector('.tour-pop [data-t="end"]'); if (b) b.click(); });
  await demoGone(page);
  await go(page, '#manualer');
  await page.click('#manBatch a');
  await batchSay(page, '2 klara att spara.');
  /* Ett kort tas bort direkt om inget är ifyllt, annars frågar appen först. */
  await cardOf(page, 'Vista M5').locator('[data-act="batchDrop"]').click();
  expect(await page.locator('.bcard').count() === 1, 'kortet är borta');
  await cardOf(page, 'Flow 300').locator('[name="version"]').fill('Rev F');
  await cardOf(page, 'Flow 300').locator('[data-act="batchDrop"]').click();
  await page.click('.modal [data-x="no"]');
  expect(await cardOf(page, 'Flow 300').locator('[name="version"]').inputValue() === 'Rev F', 'kortet är kvar');
  await cardOf(page, 'Flow 300').locator('[data-act="batchDrop"]').click();
  await page.click('.modal [data-x="yes"]');
  await page.waitForSelector('#bDrop');
  expect(await page.evaluate(() => document.activeElement.id) === 'bFile' && !(await warns()), 'fokus går till filvalet och inget väntar');
  /* Filer som släpps bredvid rutan tas emot. En mapp går inte att läsa. */
  const drop = (sel, names) => page.evaluate(([s, list]) => {
    const dt = new DataTransfer(), el = document.querySelector(s);
    list.forEach(n => dt.items.add(new File([`${n}\nRev A\nUtgiven 2025-01-01\nLäs den här texten innan apparaten används och spara den.`], n + '.txt', { type: 'text/plain' })));
    const over = new DragEvent('dragover', { dataTransfer: dt, bubbles: true, cancelable: true }), at = new DragEvent('drop', { dataTransfer: dt, bubbles: true, cancelable: true });
    el.dispatchEvent(over); const lit = !!document.querySelector('#bDrop.is-over'); el.dispatchEvent(at);
    return [over.defaultPrevented, lit, at.defaultPrevented].join();
  }, [sel, names]);
  expect(await drop('.page-sub', ['Lampa L1', 'Lampa L2']) === 'true,true,true', 'filerna tas emot bredvid rutan');
  await batchCalm(page);
  expect(await page.locator('.bcard').count() === 2 && await cardOf(page, 'Lampa L1').locator('[name="name"]').inputValue() === 'Lampa L1', 'två kort');
  await go(page, '#hem');
  expect((await drop('#view', ['Lampa L3'])).startsWith('false'), 'andra sidor tar inte emot filer');
  /* Guiden Lägg till enhet tar en fil. Väljs flera öppnas sidan för flera manualer. */
  await go(page, '#manualer');
  await page.click('.page-head [data-act="upload"]');
  await page.setInputFiles('#upFile', [all[0], all[2]]);
  await page.waitForFunction(() => location.hash === '#uppladdning' && !document.querySelector('.modal'));
  await batchCalm(page);
  expect(await page.locator('.bcard').count() === 4, 'filerna från guiden läggs till');
  /* En ny version av en manual är en fil. */
  await go(page, '#manualer');
  await page.click('[data-act="upload"][data-id="flow300"]');
  expect(!(await page.locator('#upFile').evaluate(el => el.multiple)) && !(await page.locator('.up-root a[href="#uppladdning"]').count()), 'ny version tar en fil');
  /* Personal kommer inte åt sidan. */
  await page.click('.up-root [data-act="closeOverlay"] >> nth=0');
  await page.click('.rail [data-role="staff"]');
  await go(page, '#uppladdning');
  expect(!(await page.locator('#bFile').count()), 'sidan är bara för ansvariga');
  await ctx.close();
});

/* ----- Stora manualer: appen går att använda medan en lång manual läses in ----- */
const openGate = page => page.evaluate(() => window.__openGate());
const linkToast = (page, text) => page.locator('.toast.has-link', { hasText: text });
const flatText = async (page, sel) => (await txt(page, sel)).replace(/\s+/g, ' ');
/* Från Manualer i en telefon: öppna guiden, välj filen och tryck på Använd appen under tiden när läsningen har börjat. */
const readLater = async (page, file, open = '#view .page-head [data-act="upload"]') => {
  await tap(page, open);
  await page.setInputFiles('#upFile', file);
  await page.waitForFunction(() => /^Läser sida \d+ av \d+$/.test((document.querySelector('#upProgText') || {}).textContent));
  await tap(page, '.up-root [data-u="later"]');
  await linkToast(page, 'Filen läses klart i bakgrunden. Visa förloppet').waitFor();
};
await test('stor-manual-mobil', async () => {
  const phone360 = await phone(browser);
  await phone360.addInitScript(holdPdf, 60);
  const { ctx, page } = await open(browser, { ctx: phone360, hash: '#manualer' });
  await asRole(page, 'admin');
  await readLater(page, await pdfFile('Testpump B5 bruksanvisning.pdf', bigManual(160), { dense: true }));
  const [box, link] = [await page.locator('.toast.has-link').boundingBox(), await page.locator('.toast.has-link a').boundingBox()];
  expect(box.x >= 0 && box.x + box.width <= 360 && link.height >= 44 && link.width >= 44, `aviseringen ryms och länken går att trycka på: ${JSON.stringify([box, link])}`);
  await page.screenshot({ path: SHOTS + '/80-avisering-lank.png' });
  /* En fråga får svar medan filen läses. */
  await visit(page, '#enhet-flow300');
  await page.fill('#devPanel .composer textarea', 'Hur länge räcker batteriet?');
  await page.keyboard.press('Enter');
  await page.waitForSelector('#devPanel .msg-a .excerpt', { timeout: 8000 });
  await visit(page, '#manualer');
  let t = await flatText(page, '#manBatch');
  expect(t.startsWith('1 manual är inte sparad än') && t.includes('Arbetet fortsätter i bakgrunden. Du kan använda appen under tiden, men stäng inte sidan.'), 'Manualer visar att arbetet pågår: ' + t);
  await tap(page, '#manBatch a');
  t = await txt(page, '.bcard [data-r="text"]');
  expect(/^Läser sida \d+ av 160$/.test(t) && await txt(page, '.bcard-h .badge') === 'Läser', 'filen läses fortfarande: ' + t);
  /* När den är klar kommer en länk, var i appen man än är. */
  await visit(page, '#hem');
  await openGate(page);
  const ready = linkToast(page, '1 manual är läst. Kontrollera och spara');
  await ready.waitFor({ timeout: 20000 });
  expect(await page.locator('.toast.has-link').count() === 1, 'bara den senaste länken ligger kvar');
  await ready.locator('a').tap();
  await batchSay(page, '1 saknar uppgifter.');
  await page.waitForFunction(() => !document.querySelector('.toast.has-link'));
  const card = cardOf(page, 'Testpump B5'), val = name => card.locator(`[name="${name}"]`).inputValue();
  expect(await val('name') === 'Testpump B5' && await val('version') === 'Rev C' && await val('issued') === '2026-03-02', `uppgifterna är ifyllda: ${await val('name')}, ${await val('version')}, ${await val('issued')}`);
  await card.locator('[name="dept"]').fill('Avdelning 24');
  await batchSay(page, '1 klar att spara.');
  await batchSave(page);
  const m = Object.values(await manualsOf(page)).find(x => x.version === 'Rev C' && x.pageCount === 160);
  expect(m && m.textPages === 160, 'alla sidor sparades: ' + JSON.stringify(m && [m.pageCount, m.textPages]));
  /* Det som står på en enda sida mitt i manualen går att hitta. */
  await tap(page, '.bcard a.btn');
  await tap(page, '#view [data-tab="manual"]');
  await page.fill('[data-input="manualSearch"]', 'filtret i kylfläkten, hur ofta byts det');
  await page.waitForSelector('.fallback-hit');
  expect((await txt(page, '.fallback-hit')).startsWith('Sida 80') && (await txt(page, '.fallback-hit')).includes('Partikelfiltret i kylfläkten'), 'träffen: ' + await txt(page, '.fallback-hit'));
  await ctx.close();
});

/* Webbläsaren låter en timer i en flik som inte syns gå högst en gång i sekunden. Läsningen får därför inte vänta på en
   timer mellan sidorna. Annars tar en lång manual flera minuter för den som byter flik under tiden. */
await test('stor-manual-dold-flik', async () => {
  const slow = await demoCtx();
  await slow.addInitScript(() => { const set = window.setTimeout; window.setTimeout = (fn, ms, ...a) => set(fn, Math.max(1000, ms || 0), ...a); });
  const { ctx, page } = await open(browser, { ctx: slow, hash: '#manualer' });
  await asAdmin(page);
  await go(page, '#manualer');
  await page.click('#view .page-head [data-act="upload"]');
  await page.setInputFiles('#upFile', await pdfFile('Testpump B5.pdf', bigManual(60), { dense: true }));
  await page.waitForSelector('.up-root .filecard', { timeout: 9000 });
  expect((await txt(page, '.up-root .notice.ok')).includes('60 av 60 sidor'), 'alla sidor är lästa');
  /* Skärmen ritas inte heller om i en flik som inte syns. OCR går ändå vidare. */
  await page.click('[data-u="reset"]');
  await page.setInputFiles('#upFile', await pdfFile('skannad.pdf', [[], [], []]));
  await page.waitForSelector('.up-root [data-u="ocr"]');
  await page.evaluate(() => { const later = []; window.requestAnimationFrame = fn => later.push(fn); document.querySelector('.up-root [data-u="ocr"]').click(); });
  await page.waitForFunction(() => /3 av 3 sidor/.test((document.querySelector('.up-root .notice.ok') || {}).textContent), null, { timeout: 15000, polling: 200 });
  expect((await txt(page, '.up-root .notice.ok')).includes('varav 3 tolkade med OCR') && !(await page.locator('.up-root .notice.crit').count()), 'alla sidor är tolkade: ' + await txt(page, '.up-root .modal-b'));
  await ctx.close();
});

/* Guiden lämnar över filen som den är: valet av enhet, det som är ifyllt och sidorna som redan är tolkade följer med. */
await test('uppladdning-bakgrund', async () => {
  const wide = await demoCtx();
  await wide.addInitScript(holdPdf, 1);
  const { ctx, page } = await open(browser, { ctx: wide, hash: '#enhet-flow300', mock: { slow: 30 } });
  const all = await batchFiles(), mock = o => page.evaluate(x => Object.assign(window.__MOCK_OPTS, x), o);
  const later = async () => { await page.click('.up-root [data-u="later"]'); await page.waitForFunction(() => !document.querySelector('.modal')); };
  await asAdmin(page);
  /* En ny version: enheten är redan vald på kortet, även om filnamnet inte säger vilken det är. */
  await page.click('[data-tab="manual"]');
  await page.click('#devPanel [data-act="upload"]');
  await page.setInputFiles('#upFile', { ...all[0], name: 'dokument.pdf' });
  await page.waitForFunction(() => /^Läser sida 1 av 3$/.test((document.querySelector('#upProgText') || {}).textContent));
  await later();
  await linkToast(page, 'Filen läses klart i bakgrunden.').locator('a').click();
  expect(await txt(page, '.bcard [data-r="text"]') === 'Läser sida 1 av 3', 'förloppet fortsätter på kortet: ' + await txt(page, '.bcard [data-r="text"]'));
  await openGate(page);
  await batchCalm(page);
  const card = cardOf(page, 'dokument.pdf');
  expect(await card.locator('[data-change="batchTarget"]').inputValue() === 'flow300' && (await flatText(page, '.bcard')).includes('Ersätter Rev D'), 'enheten är vald: ' + await flatText(page, '.bcard'));
  await batchSay(page, '1 klar att spara.');
  /* Tas filen bort avbryts läsningen. */
  await page.evaluate(holdPdf, 1);
  await go(page, '#manualer');
  await page.click('.page-head [data-act="upload"]');
  await page.setInputFiles('#upFile', await pdfFile('Testpump B5.pdf', bigManual(30), { dense: true }));
  await page.waitForFunction(() => /^Läser sida 1 av 30$/.test((document.querySelector('#upProgText') || {}).textContent));
  await later();
  await go(page, '#uppladdning');
  await cardOf(page, 'Testpump B5').locator('[data-act="batchDrop"]').click();
  expect(await page.locator('.bcard').count() === 1, 'kortet är borta');
  await openGate(page);
  await batchCalm(page);
  await page.waitForTimeout(300);
  expect(await page.evaluate(() => window.__pdfPage) < 8 && await page.locator('.bcard').count() === 1, 'resten av filen läses inte: sida ' + await page.evaluate(() => window.__pdfPage));
  await batchSay(page, '1 klar att spara.');
  /* OCR: sidorna som är tolkade görs inte om, och uppgifterna som är ifyllda följer med. */
  await go(page, '#manualer');
  await page.click('.page-head [data-act="upload"]');
  await page.setInputFiles('#upFile', await pdfFile('skannad manual.pdf', [['Testpump S7', 'Bruksanvisning Rev B', 'Utgiven 2025-02-03', 'Läs den här bruksanvisningen innan pumpen används.'], [], [], [], [], [], []]));
  await page.waitForSelector('.up-root .filecard');
  await page.click('[data-u="next"]');
  await page.fill('#upName', 'Pumpen i förrådet');
  await page.click('[data-u="back"]');
  await mock({ slow: 250 });
  const calls = () => page.evaluate(() => window.__aiCalls.filter(c => c.images).length), before = await calls();
  await page.click('.up-root [data-u="ocr"]');
  await page.waitForFunction(() => /2 av 6 klara/.test((document.querySelector('#upProgText') || {}).textContent));
  expect((await flatText(page, '.up-root .modal-b')).includes('Använd appen under tiden Filen tolkas klart i bakgrunden. Stäng inte sidan.'), 'guiden säger att tolkningen fortsätter');
  await later();
  await linkToast(page, 'Filen tolkas klart i bakgrunden. Visa förloppet').locator('a').click();
  await page.waitForFunction(() => document.querySelectorAll('.bcard').length === 2);
  await batchCalm(page);
  const scan = cardOf(page, 'skannad manual'), n = await calls() - before;
  expect(await scan.locator('[name="name"]').inputValue() === 'Pumpen i förrådet' && await scan.locator('[name="version"]').inputValue() === 'Rev B', 'uppgifterna följer med');
  expect(n >= 3 && n <= 4, `bara sidorna som var kvar tolkades: ${n} anrop för tre par sidor`);
  expect(!(await scan.innerText()).includes('saknar sökbar text'), 'alla sidor är tolkade: ' + await scan.innerText());
  await scan.locator('[name="dept"]').fill('Förrådet');
  await batchSay(page, '2 klara att spara.');
  await batchSave(page);
  const saved = await manualsOf(page), s7 = Object.values(saved).find(m => m.fileName === 'skannad manual.pdf');
  expect(saved.flow300.version === 'Rev E' && s7 && s7.ocrPages === 6 && s7.textPages === 7, 'båda sparades: ' + JSON.stringify([saved.flow300.version, s7 && [s7.ocrPages, s7.textPages]]));
  await ctx.close();
});

/* ----- En manual för flera enheter ----- */
/* Manualen för en påhittad pump i olika versioner. */
const pumpPages = rev => [['Testpump X1', 'Bruksanvisning ' + rev, 'Testbolaget AB', 'Den här bruksanvisningen är skriven för test. Läs den innan pumpen används.'],
  ['4 Batteri', `Batteriet räcker i nio timmar enligt ${rev}.`, 'Ladda batteriet när lampan lyser gult och låt nätkabeln sitta i över natten.'],
  ['5 Larm', 'Z-1 SENSORFEL', 'Orsak: Sensorn är smutsig.', 'Åtgärd: Torka av sensorn med en fuktig duk.']];
/* Pumparna T-1 till T-n, sparade som i äldre versioner av appen: enheten har inget manualId, och manualen hittar sin enhet
   med deviceId. revs är versionen som var och en har. En pump med manual har en godkänd kurs och ett kompetensintyg. */
const pumps = (...revs) => {
  const out = {};
  revs.forEach((rev, i) => {
    const n = i + 1, id = 'p' + n, at = n * 1000, pages = pumpPages(rev).map((l, k) => ({ n: k + 1, text: l.join('\n') }));
    out['devices/' + id] = { name: 'Testpump X1', manufacturer: 'Testbolaget', model: 'X1', category: 'infusion', dept: 'Avdelning ' + n, inventoryNo: 'T-' + n, contacts: {} };
    if (!rev) return;
    out['manuals/m-' + id] = { deviceId: id, title: 'Testpump X1', fileName: 'x1.pdf', version: rev, issued: '2021-01-01', lang: 'sv', pageCount: 3, textPages: 3, ocrPages: 0, chars: pages.reduce((a, p) => a + p.text.length, 0), uploadedAt: at, bundled: false, alarms: {}, card: null, history: [] };
    out[`manuals/m-${id}/parts/${at}-0`] = { rev: at, i: 0, pages };
    out['courses/c-' + id] = { deviceId: id, manualId: 'm-' + id, version: rev, rev: at, status: 'approved', madeAt: 1, approvedAt: 1, depts: [], months: 0, modules: [], questions: [] };
    out['certs/z-' + id] = { name: 'Ada Ek', dept: 'IVA', deviceId: id, courseId: 'c-' + id, rev: at, version: rev, at: 1, validUntil: 9e13 };
  });
  return out;
};
/* Pumparna som är sparade och versionen som var och en har, och id för manualerna. */
const pumpsNow = async page => {
  const docs = await allDocs(page), of = coll => Object.entries(docs).filter(([k]) => new RegExp(`^${coll}/[^/]+$`).test(k)).map(([k, x]) => ({ id: k.split('/')[1], ...x })), man = of('manuals');
  return { ...Object.fromEntries(of('devices').filter(d => d.inventoryNo).map(d => [d.inventoryNo, d.manualId === 'none' ? '-' : (man.find(m => (d.manualId ? m.id === d.manualId : m.deviceId === d.id)) || { version: '-' }).version])), manuals: man.map(m => m.id).sort().join() };
};
const pumpsAre = async (page, want, msg) => { const got = await pumpsNow(page); expect(Object.entries(want).every(([k, v]) => got[k] === v) && Object.keys(got).length === Object.keys(want).length + ('manuals' in want ? 0 : 1), `${msg}: ${JSON.stringify(got)} i stället för ${JSON.stringify(want)}`); };
/* Guiden: välj en fil och gå till uppgifterna. */
const wizard = async (page, sel, file) => { await page.click(sel); await page.setInputFiles('#upFile', file); await page.waitForSelector('[data-u="next"]:not([disabled])', { timeout: 20000 }); await page.click('[data-u="next"]'); await page.waitForSelector('#upSave'); };
const wizardSave = async (page, version = '', issued = '2026-01-01') => { if (version) { await page.fill('#upVer', version); await page.fill('#upIss', issued); } await page.click('#upSave'); await page.waitForSelector('.up-root .notice.ok', { timeout: 8000 }); };
const devTab = async (page, id, name) => { await go(page, '#enhet-' + id); await page.click(`#devTabs [data-tab="${name}"]`); await page.waitForTimeout(100); };
/* Rutan med enheter: vilka som är valda, och raden som säger vad som händer. */
const picksOf = page => page.evaluate(() => {
  const list = on => [...document.querySelectorAll('.modal [data-change="pick"]')].filter(i => i.checked === on).map(i => (i.closest('label').textContent.match(/\bT-\d+/) || [''])[0]).filter(Boolean).sort().join();
  return { on: list(true), off: list(false), say: document.querySelector('.modal .picks-say').innerText };
});
const picksAre = async (page, want, msg) => { const got = await picksOf(page); expect(Object.entries(want).every(([k, v]) => got[k] === v), `${msg}: ${JSON.stringify(got)} i stället för ${JSON.stringify(want)}`); };
const pickIt = (page, id) => page.click(`.modal [data-change="pick"][value="${id}"]`);

/* Från början till slut: likadana enheter läggs till, en ny version för alla och en för några, en enhet kopplas bort och
   får tillbaka manualen, samma fil laddas upp igen och en enhet tas bort. */
await test('delad-manual-flode', async () => {
  const { ctx, page } = await open(browser, { hash: '#enhet-p1', mock: { seed: pumps('Rev A', 'Rev 0', '') } });
  await asAdmin(page);
  await pumpsAre(page, { 'T-1': 'Rev A', 'T-2': 'Rev 0', 'T-3': '-', manuals: 'm-p1,m-p2' }, 'från början');
  /* Två likadana enheter till, utan att filen laddas upp igen. Ett inventarienummer som finns stoppas. */
  await devTab(page, 'p1', 'manual');
  expect((await txt(page, '#devShared')).includes('Bara den här enheten har manualen.'), 'manualen är inte delad än');
  await page.click('[data-act="twinNew"]');
  await page.fill('#twInv', 't-2');
  await page.click('.modal form .btn-primary');
  expect((await txt(page, '.modal .field:has(#twInv)')).includes('Inventarienumret finns redan: Testpump X1, Avdelning 2, T-2.'), 'samma inventarienummer: ' + await txt(page, '.modal .field:has(#twInv)'));
  for (const n of [4, 5]) {
    await page.fill('#twInv', 'T-' + n);
    await page.click('.modal form .btn-primary');
    await page.waitForFunction(k => document.querySelectorAll('.picks-new li').length === k, n - 3);
  }
  const twins = await page.locator('.picks-new a').evaluateAll(l => l.map(a => a.getAttribute('href').replace('#enhet-', '')));
  await page.click('.modal .modal-f [data-act="closeOverlay"]');
  await pumpsAre(page, { 'T-1': 'Rev A', 'T-2': 'Rev 0', 'T-3': '-', 'T-4': 'Rev A', 'T-5': 'Rev A', manuals: 'm-p1,m-p2' }, 'två till med samma manual');
  expect((await page.locator('#devShared .row').allInnerTexts()).map(t => t.match(/\bT-\d+/)[0]).join() === 'T-4,T-5', 'enhetens sida visar vilka som har samma manual');

  /* En ny version. Alla likadana är valda, och det står vad som händer. */
  await wizard(page, '#devPanel [data-act="upload"]', await pdfFile('X1 B.pdf', pumpPages('Rev B')));
  await picksAre(page, { on: 'T-2,T-3,T-4,T-5', off: '', say: '2 apparatkörkort behöver göras om. 2 kompetensintyg slutar gälla.' }, 'alla är valda');
  expect(await txt(page, '#upSave') === 'Spara för 5 enheter', 'knappen säger hur många: ' + await txt(page, '#upSave'));
  await wizardSave(page, 'Rev B');
  const done = await txt(page, '.up-root .modal-b');
  expect(done.includes('Testpump X1 och 4 till') && done.includes('2 kompetensintyg'), 'beskedet: ' + done);
  await pumpsAre(page, { 'T-1': 'Rev B', 'T-2': 'Rev B', 'T-3': 'Rev B', 'T-4': 'Rev B', 'T-5': 'Rev B', manuals: 'm-p1' }, 'den nya versionen gäller alla fem');
  await page.keyboard.press('Escape');
  /* Personalen får svar ur den på varje enhet. */
  await asStaff(page);
  for (const id of ['p3', twins[1]]) {
    await go(page, '#enhet-' + id);
    await askChat(page, 'Hur länge räcker batteriet?');
    expect((await txt(page, '.msg-a')).includes('nio timmar enligt Rev B') && !(await page.locator('#devShared').count()), 'svaret kommer ur den nya manualen: ' + await txt(page, '.msg-a'));
  }
  await devTab(page, 'p3', 'manual');
  expect(await page.locator('#devShared .row').count() === 4 && !(await page.locator('#devShared button').count()), 'personalen ser vilka som har samma manual, men kan inte ändra');
  await asAdmin(page);

  /* En ny version bara för T-2 och T-3. De andra har kvar sin. */
  await devTab(page, 'p2', 'manual');
  await wizard(page, '#devPanel [data-act="upload"]', await pdfFile('X1 C.pdf', pumpPages('Rev C')));
  expect(await txt(page, '.modal [data-act="pickAll"]') === 'Avmarkera alla', 'alla är valda');
  await page.click('.modal [data-act="pickAll"]');
  await pickIt(page, 'p3');
  await picksAre(page, { on: 'T-3', off: 'T-1,T-4,T-5' }, 'bara T-3 är vald');
  expect(await txt(page, '#upSave') === 'Spara för 2 enheter' && await txt(page, '.modal [data-act="pickAll"]') === 'Välj alla', 'knapparna följer valen');
  await wizardSave(page, 'Rev C', '2026-02-01');
  await pumpsAre(page, { 'T-1': 'Rev B', 'T-2': 'Rev C', 'T-3': 'Rev C', 'T-4': 'Rev B', 'T-5': 'Rev B', manuals: 'm-p1,m-p2' }, 'en ny version för två');
  await page.keyboard.press('Escape');

  /* T-4 kopplas bort. De andra påverkas inte, och T-4 kan få en manual som finns. */
  await devTab(page, 'p1', 'manual');
  await page.click('[data-act="shareEdit"]');
  await picksAre(page, { on: 'T-1,T-4,T-5', off: 'T-2,T-3', say: '' }, 'enheterna som har manualen');
  await pickIt(page, twins[0]);
  await picksAre(page, { on: 'T-1,T-5', say: '1 enhet blir utan manual.' }, 'det står vad som händer');
  await page.click('.modal .btn-primary');
  await page.waitForFunction(() => !document.querySelector('.modal'));
  const parted = { 'T-1': 'Rev B', 'T-2': 'Rev C', 'T-3': 'Rev C', 'T-4': '-', 'T-5': 'Rev B', manuals: 'm-p1,m-p2' };
  await pumpsAre(page, parted, 'T-4 är bortkopplad');
  await go(page, '#enhet-' + twins[0]);
  expect((await txt(page, '#devPanel')).includes('Använd en manual som redan finns'), 'enheten är utan manual: ' + await txt(page, '#devPanel'));
  await page.click('[data-act="shareUse"]');
  const choices = await page.locator('#useM option').allInnerTexts();
  expect(choices.length > 3 && choices.slice(1, 3).every(t => t.startsWith('Testpump X1: Rev ')) && await page.inputValue('#useM') === 'm-p1', 'manualerna för samma modell står först: ' + choices);
  await page.click('.modal .btn-primary');
  await page.waitForFunction(() => !document.querySelector('.modal'));
  await pumpsAre(page, { ...parted, 'T-4': 'Rev B' }, 'T-4 har fått en manual som finns');

  /* Samma fil igen. Ingen kopia sparas, och intyget för Rev C gäller. */
  await page.evaluate(async () => { const db = await window.claude.use('db'), rev = (await db.doc('manuals/m-p2').get()).data().uploadedAt; await db.doc('certs/z-p2').update({ rev }); });
  await devTab(page, 'p2', 'manual');
  await wizard(page, '#devPanel [data-act="upload"]', await pdfFile('X1 C igen.pdf', pumpPages('Rev C')));
  expect((await txt(page, '#upNote')).includes('Manualen finns redan i appen') && await page.inputValue('#upVer') === 'Rev C' && await page.inputValue('#upIss') === '2026-02-01', 'uppgifterna är de som redan är sparade: ' + await txt(page, '#upNote'));
  await picksAre(page, { on: 'T-1,T-4,T-5', off: '', say: 'Apparatkörkortet behöver göras om.' }, 'de med en äldre manual är valda, och inget intyg slutar gälla');
  await wizardSave(page);
  await pumpsAre(page, { 'T-1': 'Rev C', 'T-2': 'Rev C', 'T-3': 'Rev C', 'T-4': 'Rev C', 'T-5': 'Rev C', manuals: 'm-p2' }, 'alla har Rev C, och den gamla är borttagen');
  await page.keyboard.press('Escape');

  /* T-2, som manualen laddades upp för, tas bort. De andra har den kvar. */
  await go(page, '#enhet-p2');
  await page.click('#devHead [data-act="editDevice"]');
  expect((await txt(page, '.modal')).includes('De ändras därför för alla 5 enheter som har den.'), 'versionen ändras för alla');
  await page.click('.modal [data-act="deleteDevice"]');
  await page.waitForSelector('.modal [data-x="yes"]');
  expect((await page.locator('.modal').last().innerText()).includes('Manualen är kvar, eftersom 4 enheter till har den.'), 'frågan säger att manualen är kvar');
  await page.click('.modal [data-x="yes"]');
  await page.waitForFunction(() => location.hash === '#enheter');
  await pumpsAre(page, { 'T-1': 'Rev C', 'T-3': 'Rev C', 'T-4': 'Rev C', 'T-5': 'Rev C', manuals: 'm-p2' }, 'T-2 är borttagen');
  await asStaff(page);
  await go(page, '#enhet-p1');
  await askChat(page, 'Hur länge räcker batteriet?');
  expect((await txt(page, '.msg-a')).includes('nio timmar enligt Rev C'), 'svaret kommer fortfarande ur manualen');
  /* Händelseloggen säger vilka enheter det gällde. */
  const say = (await auditOf(page, 'manual')).sort((a, b) => a.t - b.t).map(e => e.msg.filter(x => x.p && x.p.list).map(x => `${x.key.split('.')[2]} ${x.p.list.match(/\bT-\d+/g).sort()}`).join());
  expect(say.join(' | ') === 'alsoFor T-2,T-3,T-4,T-5 | alsoFor T-3 | unlinked T-4 | linked T-4 | linked T-1,T-4,T-5', 'fem rader om manualer: ' + say.join(' | '));
  await ctx.close();
});

/* Säger lagringen nej på vägen har varje enhet kvar det som den hade, och nästa försök går bra. */
await test('delad-manual-sparfel', async () => {
  const { ctx, page } = await open(browser, { hash: '#enhet-p1', mock: { seed: pumps('Rev A', 'Rev 0', '') } });
  const mock = o => page.evaluate(x => Object.assign(window.__MOCK_OPTS, x), o);
  /* Allt utom inställningarna och frågeloggen. En tom koppling är samma sak som ingen. */
  const state = async () => JSON.stringify(Object.entries(await allDocs(page)).filter(([k]) => /^(devices|manuals|courses|certs|audit)\//.test(k)).map(([k, x]) => [k, x.manualId === '' ? { ...x, manualId: undefined } : x]).sort((a, b) => (a[0] < b[0] ? -1 : 1)));
  await asAdmin(page);
  let was = await state();
  await devTab(page, 'p1', 'manual');
  await wizard(page, '#devPanel [data-act="upload"]', await pdfFile('X1 B.pdf', pumpPages('Rev B')));
  await page.fill('#upVer', 'Rev B');
  await page.fill('#upIss', '2026-01-01');
  await mock({ failWrite: '^devices/p3$' }); /* den sista enheten går inte att spara */
  await page.click('#upSave');
  await page.waitForSelector('.up-root .notice.crit');
  expect((await txt(page, '.up-root .notice.crit')).includes('Manualen kunde inte sparas. Försök igen.'), 'felet står i guiden: ' + await txt(page, '.up-root .notice.crit'));
  expect(await state() === was, 'inget är ändrat efter felet');
  await picksAre(page, { on: 'T-2,T-3' }, 'valen är kvar');
  await mock({ failWrite: '' });
  await page.click('#upSave');
  await page.waitForSelector('.up-root .notice.ok');
  await pumpsAre(page, { 'T-1': 'Rev B', 'T-2': 'Rev B', 'T-3': 'Rev B', manuals: 'm-p1' }, 'nästa försök går bra');
  await page.keyboard.press('Escape');
  /* Samma sak i dialogen Välj enheter. T-2 har ett intyg för manualen. */
  await page.evaluate(async () => { const db = await window.claude.use('db'), rev = (await db.doc('manuals/m-p1').get()).data().uploadedAt; await db.doc('certs/z-p2').update({ rev }); });
  was = await state();
  await page.click('[data-act="shareEdit"]');
  await pickIt(page, 'p2');
  await pickIt(page, 'p3');
  await picksAre(page, { on: 'T-1', off: 'T-2,T-3', say: '2 enheter blir utan manual. 1 kompetensintyg slutar gälla.' }, 'det står vad som händer med intyget');
  await mock({ failWrite: '^devices/p3$' });
  await page.click('.modal .btn-primary');
  await page.locator('.toast.crit').waitFor();
  expect(await page.locator('.modal').count() === 1 && await state() === was, 'dialogen är kvar och inget är ändrat: ' + await txt(page, '.toasts'));
  await mock({ failWrite: '' });
  await page.click('.modal .btn-primary');
  await page.waitForFunction(() => !document.querySelector('.modal'));
  await pumpsAre(page, { 'T-1': 'Rev B', 'T-2': '-', 'T-3': '-', manuals: 'm-p1' }, 'nästa försök går bra i dialogen');
  await ctx.close();
});

/* n likadana pumpar med samma manual, och en monitor utan. Exempeldatan är avstängd, så att bara de finns. */
const tied = (n, rev = 'Rev A') => {
  const seed = pumps(rev, ...Array(n - 1).fill(''));
  for (let i = 2; i <= n; i++) seed['devices/p' + i].manualId = 'm-p1';
  return { ...seed, 'devices/q1': { name: 'Monitor M2', manufacturer: 'Testbolaget', model: 'M2', category: 'monitor', dept: 'IVA', inventoryNo: 'Q-1', contacts: {} }, 'settings/app': { demoMode: false } };
};
/* Personalen frågar all utrustning: en manual som flera enheter har ger ett svar, och felanmälan frågar vilken enhet det är. */
await test('delad-manual-svar', async () => {
  const { ctx, page } = await open(browser, { hash: '#fraga', mock: { seed: tied(3) } });
  await askChat(page, 'Hur länge räcker batteriet?');
  await page.waitForSelector('.msg-a .solved');
  expect(await page.locator('.msg-a .excerpt').count() === 1 && (await txt(page, '.msg-a')).includes('Testpump X1 och 2 till'), 'ett utdrag för alla tre: ' + await txt(page, '.msg-a'));
  /* Nej ger en felanmälan. Ingen enhet är vald, och de som svaret gäller står först. */
  await page.click('.msg-a [data-act="solved"][data-v="-1"]');
  await page.click('.msg-a [data-act="solvedReport"]');
  const groups = () => page.evaluate(() => [...document.querySelectorAll('#rpDev optgroup')].map(g => `${g.label}: ${[...g.children].map(o => o.value)}`).join(' | '));
  expect(await page.inputValue('#rpDev') === '' && await groups() === 'Enheter som svaret gäller: p1,p2,p3 | Andra enheter: q1', 'enheten väljs i felanmälan: ' + await groups());
  await page.selectOption('#rpDev', 'p2');
  expect(await page.inputValue('#rpDept') === 'Avdelning 2' && await page.inputValue('#rpSerial') === 'T-2', 'enhetens uppgifter fylls i');
  await page.fill('#rpWhat', 'Batteriet laddar ur direkt.');
  await page.click('[data-form="report"] .btn-primary');
  await page.waitForFunction(() => !document.querySelector('[data-form="report"]'));
  const [rep] = Object.entries(await allDocs(page)).filter(([k]) => /^reports\//.test(k)).map(([, x]) => x);
  expect(rep.deviceId === 'p2' && rep.serial === 'T-2' && rep.dept === 'Avdelning 2', 'ärendet hör till T-2: ' + JSON.stringify(rep));
  await page.keyboard.press('Escape');
  /* Larmkoden ger en träff, både på Larm och i chatten. På enhetens egen sida är enheten redan vald. */
  await go(page, '#larm');
  await page.fill('#alCode', 'Z-1');
  await page.keyboard.press('Enter');
  await page.waitForSelector('#alOut .fallback-hit');
  expect(await page.locator('#alOut .fallback-hit').count() === 1 && (await txt(page, '#alOut .fallback-hit')).includes('Testpump X1 och 2 till'), 'en träff på larmkoden: ' + await txt(page, '#alOut'));
  const reportNear = async (at, from) => {
    await page.click(at + ' [data-act="solved"][data-v="-1"]');
    await page.click(at + ' [data-act="solvedReport"]');
    expect(await page.inputValue('#rpDev') === '' && await page.inputValue('#rpCode') === 'Z-1' && (await groups()).startsWith('Enheter som svaret gäller: p1,p2,p3 |'), `enheten väljs även från ${from}: ${await groups()}`);
    await page.keyboard.press('Escape');
  };
  await reportNear('#alOut', 'Larm');
  await go(page, '#fraga');
  await askChat(page, 'Z-1');
  await reportNear('.msg-a:last-child', 'chatten');
  await go(page, '#enhet-p3');
  await askChat(page, 'Hur länge räcker batteriet?');
  expect(!(await txt(page, '.msg-a')).includes('och 2 till'), 'svaret på enhetens sida gäller enheten');
  await page.click('.msg-a [data-act="solved"][data-v="-1"]');
  await page.click('.msg-a [data-act="solvedReport"]');
  expect(!(await page.locator('#rpDev').count()) && await page.getAttribute('[data-form="report"]', 'data-id') === 'p3' && (await txt(page, '[data-form="report"] .filecard')).includes('T-3'), 'enheten är vald från enhetens sida');
  await page.keyboard.press('Escape');
  /* T-3 får en egen manual. Den gamla är kvar hos de andra, men svaret på T-3:s sida kom ur en manual som är utbytt. */
  const replaced = async () => (await txt(page, '.msg-a')).includes('Manualen har bytts ut sedan svaret gavs');
  expect(!await replaced(), 'svaret gäller än');
  await page.evaluate(async () => {
    const db = await window.claude.use('db'), m = (await db.doc('manuals/m-p1').get()).data();
    await db.doc('manuals/m-p3').set({ ...m, deviceId: 'p3', version: 'Rev B', uploadedAt: 5000 });
    await db.doc('devices/p3').update({ manualId: 'm-p3' });
  });
  await go(page, '#hem');
  await go(page, '#enhet-p3');
  expect(await replaced(), 'det står att manualen är utbytt: ' + await txt(page, '.msg-a'));
  await ctx.close();

  /* En egen enhet med en exempelmanual, som har ett larmregister. Larmkortet och kontakten till MT väljer ingen enhet. */
  const two = await open(browser, { hash: '#larm', mock: { seed: { 'devices/p1': { name: 'Infusionspump Flow 300', manufacturer: 'Demovia Medical', model: 'Flow 300', category: 'infusion', dept: 'IVA', inventoryNo: 'T-1', contacts: {}, manualId: 'm-flow300' } } } });
  for (const [code, button] of [['E-24', '[data-act="alarmReport"]'], ['E-95', '.mtcard [data-act="report"]']]) {
    await two.page.fill('#alCode', code);
    await two.page.keyboard.press('Enter');
    await two.page.waitForFunction(c => [...document.querySelectorAll('#alOut .alarm-card .alarm-code')].some(x => x.textContent === c), code);
    expect(await two.page.locator('#alOut .alarm-card').count() === 1 && (await txt(two.page, '#alOut .alarm-card')).includes('Infusionspump Flow 300 och 1 till'), `ett larmkort för båda enheterna, ${code}: ${await txt(two.page, '#alOut')}`);
    await two.page.click('#alOut ' + button);
    const form = await two.page.evaluate(() => { const s = document.querySelector('#rpDev'), g = s && s.querySelector('optgroup'); return [s && s.value, g && g.label, g && [...g.children].map(o => o.value).join(), document.querySelector('#rpCode').value].join(' | '); });
    expect(form === ` | Enheter som svaret gäller | flow300,p1 | ${code}`, `ingen enhet är vald från ${code}: ${form}`);
    await two.page.keyboard.press('Escape');
  }
  await two.ctx.close();
});

/* Åtta likadana pumpar: sökningen, listorna och fotot skiljer dem åt, och manualen räknas en gång. */
await test('delad-manual-listor', async () => {
  const { ctx, page } = await open(browser, { mock: { seed: tied(8), photo: { tillverkare: 'Testbolaget', modell: 'X1', kod: '', larmtext: '', patientuppgifter: false } } });
  const search = async q => { await page.fill('#omni', q); await page.waitForSelector('.omni-sug'); return page.locator('.omni-sug > *').allInnerTexts(); };
  let hits = await search('testpump');
  expect(hits.length === 6 && hits.slice(0, 4).every((t, i) => t.includes(`Avdelning ${i + 1}, T-${i + 1}`)) && hits[4].includes('Visa alla 8 enheter'), 'fyra träffar och en rad till resten: ' + hits.join(' | '));
  await page.click('.omni-sug [data-act="omniAll"]');
  await page.waitForSelector('#devSearch');
  const listed = () => page.evaluate(() => [...document.querySelectorAll('#view a[href^="#enhet-"]')].map(a => a.getAttribute('href').slice(7)).join());
  expect(await listed() === 'p1,p2,p3,p4,p5,p6,p7,p8' && await page.inputValue('#devSearch') === 'testpump', 'alla åtta står i listan: ' + await listed());
  await page.fill('#devSearch', '');
  await go(page, '#hem');
  await page.fill('#omni', 'Testpump X1');
  await page.keyboard.press('Enter');
  await page.waitForSelector('#devSearch');
  expect(await listed() === 'p1,p2,p3,p4,p5,p6,p7,p8', 'Enter ger samma lista');
  await go(page, '#hem');
  hits = await search('T-5');
  expect(hits.length === 2 && hits[0].includes('Avdelning 5, T-5') && hits[1].startsWith('Fråga manualerna'), 'inventarienumret ger just den enheten: ' + hits.join(' | '));
  await page.fill('#omni', 't-6');
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => location.hash === '#enhet-p6');
  /* Ett foto av apparaten räcker inte för att veta vilken av dem det är. */
  await go(page, '#larm');
  const png = await photoPng(page);
  await page.click('#view [data-act="photo"]');
  await readPhoto(page, '#phCam', png);
  await page.waitForSelector('[data-ph-match] .photo-cand');
  expect((await txt(page, '[data-ph-match]')).includes('Flera apparater kan stämma') && await page.locator('#phPick option[value^="p"]').count() === 8, 'alla åtta går att välja: ' + await txt(page, '[data-ph-match]'));
  await page.selectOption('#phPick', 'p7');
  await page.waitForFunction(() => /T-7/.test(document.querySelector('[data-ph-match] .filecard')?.textContent || ''));
  await page.keyboard.press('Escape');
  /* Ansvarig har två saker att se över, inte nio: pumparnas manual, och monitorn som saknar manual. */
  await asAdmin(page);
  await go(page, '#hem');
  expect(await txt(page, '.todo a[href="#manualer"] b') === '2', 'manualen räknas en gång: ' + await txt(page, '.todo a[href="#manualer"]'));
  await go(page, '#oversikt');
  const old = (await txt(page, '#view')).match(/Testpump X1[^\n]*/g) || [];
  expect(old.some(t => t.includes('Testpump X1 och 7 till')), 'manualen står en gång på Översikt: ' + old.join(' | '));
  await ctx.close();
});

/* Flera filer på en gång: ett kort kan gälla flera enheter, och det som frågan visar är det som sparas. */
await test('delad-manual-kort', async () => {
  const { ctx, page } = await batchPage({ mock: { seed: pumps('Rev A', 'Rev 0', '') } });
  const x1 = async (name, rev) => pdfFile(name, pumpPages(rev)), card = name => cardOf(page, name), row = (name, id) => card(name).locator(`[data-change="pick"][value="${id}"]`);
  await page.setInputFiles('#bFile', [await x1('Testpump X1 B.pdf', 'Rev B')]);
  await batchCalm(page);
  expect(await card('X1 B').locator('[data-change="batchTarget"]').inputValue() === 'p1' && await row('X1 B', 'p2').isChecked() && await row('X1 B', 'p3').isChecked(), 'enheten hittas, och de likadana är valda');
  await card('X1 B').locator('[name="version"]').fill('Rev B');
  await card('X1 B').locator('[name="issued"]').fill('2026-01-01');
  /* En fil till för samma enheter stoppas, tills den ena har fått andra enheter. */
  await page.setInputFiles('#bFile', [await x1('Testpump X1 C.pdf', 'Rev C')]);
  await batchCalm(page);
  await card('X1 C').locator('[name="issued"]').fill('2026-02-01');
  await batchSay(page, '2 saknar uppgifter.');
  const twice = async name => (await card(name).innerText()).includes('Flera filer är kopplade till samma enhet');
  expect(await twice('X1 B') && await twice('X1 C'), 'samma enhet på två kort stoppas');
  await card('X1 C').locator('[data-change="batchTarget"]').selectOption('p3');
  await row('X1 B', 'p3').waitFor({ state: 'detached' });
  expect(await twice('X1 B') && await twice('X1 C'), 'T-2 är fortfarande vald på båda');
  await row('X1 C', 'p2').click();
  await batchSay(page, '2 klara att spara.');
  /* Frågan säger vilka enheter det gäller. Lägger någon till en likadan medan den är öppen följer den inte med. */
  const another = (id, no) => page.evaluate(async ([id, no]) => { const db = await window.claude.use('db'); await db.doc('devices/' + id).set({ name: 'Testpump X1', manufacturer: 'Testbolaget', model: 'X1', category: 'infusion', dept: 'IVA', inventoryNo: no, contacts: {} }); }, [id, no]);
  await page.click('[data-act="batchSave"]');
  const asks = await page.locator('.modal .blist li').allInnerTexts();
  expect(asks.length === 2 && asks[0].includes('T-1') && asks[0].includes('Får också manualen: Avdelning 2, T-2') && asks[1].includes('T-3') && !asks[1].includes('T-2'), 'frågan visar varje enhet: ' + asks.join(' | '));
  await another('p8', 'T-8');
  await page.waitForTimeout(100);
  await page.click('.modal [data-x="yes"]');
  await page.locator('.toast', { hasText: '2 manualer är sparade' }).waitFor({ timeout: 20000 });
  await pumpsAre(page, { 'T-1': 'Rev B', 'T-2': 'Rev B', 'T-3': 'Rev C', 'T-8': '-', manuals: 'm-p1,m-p3' }, 'det som frågan visade är sparat');
  /* Guiden: listan har ändrats sedan den ritades. Den visas igen innan något sparas. */
  await devTab(page, 'p1', 'manual');
  await wizard(page, '#devPanel [data-act="upload"]', await x1('X1 D.pdf', 'Rev D'));
  await picksAre(page, { on: 'T-2,T-3,T-8' }, 'alla likadana är valda');
  await page.fill('#upVer', 'Rev D');
  await page.fill('#upIss', '2026-03-01');
  await another('p9', 'T-9');
  await page.waitForTimeout(100);
  await page.click('#upSave');
  await page.locator('.toast', { hasText: 'Listan med likadana enheter har ändrats. Kontrollera den och spara igen.' }).waitFor();
  await picksAre(page, { on: 'T-2,T-3,T-8,T-9' }, 'den nya enheten syns i listan');
  await pumpsAre(page, { 'T-1': 'Rev B', 'T-2': 'Rev B', 'T-3': 'Rev C', 'T-8': '-', 'T-9': '-', manuals: 'm-p1,m-p3' }, 'inget är sparat än');
  await wizardSave(page);
  await pumpsAre(page, { 'T-1': 'Rev D', 'T-2': 'Rev D', 'T-3': 'Rev D', 'T-8': 'Rev D', 'T-9': 'Rev D', manuals: 'm-p1' }, 'nästa tryck sparar för alla');
  await ctx.close();
});

/* Fristående läge, som på GitHub Pages: kopplingarna ligger i webbläsarens databas och finns kvar när appen öppnas igen. */
await test('delad-manual-fristaende', async () => {
  const { ctx, page } = await open(browser, { ctx: await demoCtx(), noClaude: true, hash: '#manualer' });
  let ids = [];
  /* Versionen som varje enhet svarar ur när appen har öppnats på nytt, eller ett streck om enheten är utan manual. */
  const answers = async (want, msg) => {
    const got = [];
    for (const id of ids) {
      await go(page, '#enhet-' + id);
      await page.reload();
      await page.waitForSelector('#devPanel > *');
      if (await page.locator('.composer textarea').count()) { await askChat(page, 'Hur länge räcker batteriet?'); got.push(((await txt(page, '.msg-a')).match(/nio timmar enligt (Rev \w)/) || ['', '?'])[1]); } else got.push('-');
    }
    expect(got.join() === want, `${msg}: ${got} i stället för ${want}`);
    await asAdmin(page);
  };
  await asAdmin(page);
  await go(page, '#manualer');
  await wizard(page, '#view .page-head [data-act="upload"]', await pdfFile('X1 A.pdf', pumpPages('Rev A')));
  for (const [id, v] of [['upName', 'Testpump X1'], ['upMan', 'Testbolaget'], ['upMod', 'X1'], ['upDept', 'Avdelning 1'], ['upInv', 'T-1']]) await page.fill('#' + id, v);
  await wizardSave(page, 'Rev A', '2025-01-01');
  /* Två likadana till, direkt ur guidens sista steg. */
  await page.click('.up-root [data-u="twin"]');
  for (const n of [2, 3]) {
    await page.fill('#twInv', 'T-' + n);
    await page.click('.modal form .btn-primary');
    await page.waitForFunction(k => document.querySelectorAll('.picks-new li').length === k, n - 1);
  }
  await page.keyboard.press('Escape');
  await go(page, '#enheter');
  ids = await page.locator('#view a[href^="#enhet-testpump-x1-"]').evaluateAll(l => l.map(a => a.getAttribute('href').slice(7)));
  expect(ids.length === 3, 'tre enheter: ' + ids);
  await answers('Rev A,Rev A,Rev A', 'alla tre har manualen');
  /* En ny version för T-1 och T-2, och sedan kopplas T-2 bort. */
  await devTab(page, ids[0], 'manual');
  await wizard(page, '#devPanel [data-act="upload"]', await pdfFile('X1 B.pdf', pumpPages('Rev B')));
  await pickIt(page, ids[2]);
  await wizardSave(page, 'Rev B');
  await page.keyboard.press('Escape');
  await answers('Rev B,Rev B,Rev A', 'en ny version för två');
  await devTab(page, ids[0], 'manual');
  await page.click('[data-act="shareEdit"]');
  await pickIt(page, ids[1]);
  await page.click('.modal .btn-primary');
  await page.waitForFunction(() => !document.querySelector('.modal'));
  await answers('Rev B,-,Rev A', 'T-2 är bortkopplad');
  await ctx.close();
});

/* Fristående läge: manualernas text är nästan all data. Den läses ur databasen först när någon söker i den, så att appen
   startar lika fort hur många manualer det än finns. Går den inte att läsa säger appen det, och påstår aldrig att något
   inte står i manualen. */
await test('fristaende-manualtext', async () => {
  const own = await demoCtx();
  await own.addInitScript(() => {
    window.__text = { reads: 0, fail: '', full: false };
    const P = IDBObjectStore.prototype, get = P.get, put = P.put, text = k => /^manuals\/[^/]+\/parts\//.test(k);
    P.get = function (k) {
      if (!text(k)) return get.call(this, k);
      window.__text.reads++;
      if (window.__text.fail === 'fel') throw new DOMException('trasig', 'UnknownError');
      return get.call(this, window.__text.fail ? 'finns inte' : k);
    };
    P.put = function (v, k) { if (window.__text.full && text(k)) throw new DOMException('fullt', 'QuotaExceededError'); return put.call(this, v, k); };
  });
  const { ctx, page } = await open(browser, { ctx: own, noClaude: true, hash: '#manualer' });
  const set = o => page.evaluate(x => Object.assign(window.__text, x), o), reads = () => page.evaluate(() => window.__text.reads);
  await asAdmin(page);
  await go(page, '#manualer');
  await page.click('#view .page-head [data-act="upload"]');
  await page.setInputFiles('#upFile', await pdfFile('Testpump B5.pdf', bigManual(60), { dense: true }));
  await page.waitForSelector('.up-root .filecard', { timeout: 20000 });
  await page.click('[data-u="next"]');
  await page.fill('#upName', 'Testpump B5');
  await page.fill('#upDept', 'Avdelning 24');
  await page.click('.up-root form .btn-primary');
  await page.click('.up-root [data-u="open"][data-tab="kort"]');
  const hash = await page.evaluate(() => location.hash), id = hash.replace('#enhet-', '');
  expect(id.startsWith('testpump-b5-'), 'enheten: ' + hash);
  /* Appen öppnas igen. */
  await go(page, '#hem');
  await page.reload();
  await page.waitForSelector('#omni');
  for (const r of ['enheter', 'manualer', 'hem']) await go(page, '#' + r);
  expect(await reads() === 0, 'ingen manualtext läses förrän den behövs: ' + await reads());
  const last = '.chat-log .msg-a:last-child', ask = async q => { await page.fill('.composer textarea', q); await page.keyboard.press('Enter'); await page.waitForFunction(() => document.querySelector('.chat-log .msg-a:last-child') && !document.querySelector('.chat-log .typing')); return flatText(page, last); };
  const NO = 'Manualens text kunde inte läsas in. Försök igen eller ladda om sidan.', search = async () => { await page.fill('[data-input="manualSearch"]', ''); await page.fill('[data-input="manualSearch"]', 'Partikelfiltret i kylfläkten'); await page.waitForSelector(`#msOut-${id} > *`); return flatText(page, '#msOut-' + id); };
  for (const fail of ['fel', 'borta']) {
    await set({ fail });
    await go(page, hash);
    let t = await ask('Hur ofta byts partikelfiltret i kylfläkten?');
    expect(t.includes(NO) && !/matchar frågan|står inte/.test(t), `${fail}, fråga om enheten: ${t}`);
    await page.click('[data-tab="manual"]');
    t = await search();
    expect(t.includes(NO) && !t.includes('Inga träffar'), `${fail}, sökning i manualen: ${t}`);
    await page.click('[data-tab="fraga"]');
    /* Bland alla manualer svarar de andra, och den som saknas nämns. */
    await go(page, '#fraga');
    t = await ask('Hur ofta byts filtret?');
    expect(t.startsWith('Alla manualer är inte med Texten i manualen för Testpump B5 kunde inte läsas in.') && await page.locator(`${last} .fallback-hit`).count() > 0, `${fail}, fråga till alla: ${t}`);
    await go(page, '#larm');
    await page.fill('#alCode', 'E-21');
    await page.keyboard.press('Enter');
    await page.waitForFunction(() => document.querySelector('#alOut').textContent.trim() && !document.querySelector('#alOut .typing'));
    t = await flatText(page, '#alOut');
    expect(t.includes('Alla manualer är inte med') && t.includes('Testpump B5'), `${fail}, larmkod: ${t}`);
    await page.fill('#alCode', '');
    await go(page, '#hem');
  }
  /* Nästa försök läser på nytt. */
  await set({ fail: '' });
  await go(page, hash);
  let t = await ask('Hur ofta byts partikelfiltret i kylfläkten?');
  expect(t.includes('sida 30') && t.includes('Partikelfiltret i kylfläkten byts var sjätte månad'), 'nu går det att läsa: ' + t);
  await go(page, '#larm');
  await page.fill('#alCode', 'E-21');
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => /E-21/.test(document.querySelector('#alOut').textContent) && !document.querySelector('#alOut .typing'));
  t = await flatText(page, '#alOut');
  expect(!t.includes('Alla manualer är inte med') && t.includes('SAKNAS') && t.includes('Testpump B5'), 'larmkoden: ' + t);
  const n = await reads();
  await go(page, hash);
  await ask('Vad ska märkas med datum?');
  expect(await reads() === n, 'texten läses en gång');
  /* Är lagringen full säger appen det, och den gamla manualen går fortfarande att använda. */
  await set({ full: true });
  await page.click('[data-tab="manual"]');
  await page.click('#devPanel [data-act="upload"]');
  await page.setInputFiles('#upFile', join(TEST, 'testpump.pdf'));
  await page.waitForSelector('.up-root .filecard', { timeout: 20000 });
  await page.click('[data-u="next"]');
  await page.fill('#upVer', 'Rev X');
  await page.click('.up-root form .btn-primary');
  await page.waitForSelector('.up-root .notice.crit');
  expect((await flatText(page, '.up-root .notice.crit')) === 'Manualen kunde inte sparas. Lagringen är full.', 'beskedet: ' + await flatText(page, '.up-root .notice.crit'));
  await page.keyboard.press('Escape');
  await page.reload();
  await page.waitForSelector('#devPanel');
  await page.click('[data-tab="manual"]');
  expect((await txt(page, '#devPanel .kv')).includes('Rev C') && (await search()).includes('Sida 30'), 'den gamla manualen finns kvar');
  await ctx.close();
});

const ALL_ROUTES = ['hem', 'enheter', 'fraga', 'larm', 'natt', 'om', 'enhet-flow300', 'korkort', 'kurs-flow300', 'oversikt', 'rapport', 'arenden', 'granska', 'kompetens', 'kursadmin-flow300', 'manualer', 'uppladdning', 'logg', 'installningar'];
await test('namn-och-ordval', async () => {
  const { ctx, page } = await open(browser, { hash: '#hem' });
  await page.click('.rail [data-role="admin"]');
  for (const r of ALL_ROUTES) {
    await go(page, '#' + r);
    await page.waitForTimeout(250);
    const t = await page.locator('body').innerText();
    expect(!/Lotsa/.test(t), 'Lotsa syns i #' + r);
    expect(!/diagnos|behandling|beslutsstöd/i.test(t), 'förbjudet ord i #' + r + ': ' + (t.match(/.{0,40}(diagnos|behandling|beslutsstöd).{0,40}/i) || [''])[0]);
  }
  await go(page, '#om');
  expect((await page.locator('body').innerText()).includes('tekniskt användarstöd'), 'Om-sidan beskriver appen som tekniskt användarstöd');
  await ctx.close();
});

/* Ingen sida sticker ut utanför skärmen. #main och dokumentet mäts var för sig: båda går att rulla om något sticker ut,
   och då hamnar till exempel knappen för att skicka en fråga utanför, eller så rullar hela appen ur bild. */
await test('ryms-pa-skarmen', async () => {
  for (const [width, height] of [[1280, 800], [390, 800], [360, 740]]) {
    const { ctx, page } = await open(browser, { viewport: { width, height } });
    await page.evaluate(() => document.querySelector('#railFoot [data-role="admin"]').click()); /* listen till vänster är dold i mobilen */
    const bad = [];
    for (const r of ALL_ROUTES) {
      await go(page, '#' + r);
      await page.waitForTimeout(200);
      const s = await page.evaluate(() => { const d = document.documentElement, m = document.querySelector('#main'); return [d.scrollWidth - innerWidth, d.scrollHeight - innerHeight, m.scrollWidth - m.clientWidth]; });
      if (s.some(x => x > 0)) bad.push(`#${r} ${s.join('/')}`);
    }
    expect(!bad.length, `${width} px: sidor som sticker ut (px i sidled/px nedåt/px i sidled i #main): ${bad.join(', ')}`);
    await ctx.close();
  }
});

/* Genomgången av scenerna i mobil.mjs: varje scen visas, sparas som skärmbild och kontrolleras. fits är måtten för en
   telefon och accessible det som går att mäta av tillgängligheten (a11y.mjs). En kontroll svarar med en lista med fel eller
   med ett fel som text, och varje fel blir en egen rad i resultatet. */
const fits = page => page.evaluate(measure);
const walk = async (page, scenes, prefix = 'mobil', checks = [fits, accessible]) => {
  await page.addStyleTag({ content: '*{-webkit-tap-highlight-color:transparent}' }); /* annars syns det senaste trycket på bilden */
  for (const [name, steps] of scenes) {
    try { await steps(page); } catch (e) { throw new Error(`Scenen ${name} gick inte att visa. ${e.message}`); }
    await page.evaluate(() => document.querySelectorAll('.toast').forEach(t => t.remove()));
    await page.screenshot({ path: `${SHOTS}/${prefix}-${name}.png` });
    for (const check of checks) for (const x of [await check(page)].flat()) if (x) errors.push(`${name}: ${x}`);
  }
};
for (const [name, role, scenes] of [['mobil-personal', 'staff', STAFF], ['mobil-ansvarig', 'admin', ADMIN], ['mobil-fristaende', '', SOLO]]) {
  await test(name, async () => {
    const { ctx, page } = await open(browser, { noClaude: !role, ctx: await phone(browser) });
    if (role) await asRole(page, role);
    await walk(page, scenes);
    await ctx.close();
  });
}

/* Samma scener en gång till på engelska, i mörkt läge: varje sida, dialog och läge i appen. Engelska ord är ibland längre än
   de svenska, så måtten mäts igen, och varje ord på skärmen ska vara engelskt. TYPED är det som scenerna och den simulerade AI:n själva
   skriver. kurs-utan-text är inte med: den behöver den svenska exempelmanualens utgåva. */
const TYPED = ['zzzz', 'What dose should I give?', 'The display is black.', 'Testa Testsson', 'Testpump X1', 'testpump.pdf', 'Fingera Medical', 'Lux 7', '230 V ~ 50 Hz, 90 VA'];
for (const [name, role, scenes] of [['mobil-engelska-personal', 'staff', STAFF], ['mobil-engelska-ansvarig', 'admin', ADMIN], ['mobil-engelska-fristaende', '', SOLO]]) {
  await test(name, async () => {
    const files = (await batchFiles()).map(f => f.name), known = [...files, ...TYPED];
    const { ctx, page } = await open(browser, { noClaude: !role, ctx: await phone(browser, { locale: 'en-GB', colorScheme: 'dark' }) });
    if (role) await asRole(page, role);
    await walk(page, scenes.filter(([scene]) => scene !== 'kurs-utan-text'), 'mobil-en', [fits, p => notEnglish(p, known), accessible]);
    await ctx.close();
  });
}

/* Alla sidor en gång till i två vanliga bredder, den ena i mörkt läge. */
await test('mobil-bredder', async () => {
  for (const [width, height, colorScheme] of [[390, 844, 'light'], [430, 932, 'dark']]) {
    const { ctx, page } = await open(browser, { ctx: await phone(browser, { width, height, colorScheme }) });
    await asRole(page, 'admin');
    await walk(page, ALL_ROUTES.map(r => [r, async p => { await visit(p, '#' + r); await p.waitForTimeout(150); }]), 'mobil-' + width);
    await ctx.close();
  }
});

/* Samma scener i ett brett fönster på en dator, utan måtten för en telefon. Menyn Mer finns bara i mobilen. Ansvariga ser
   appen i mörkt läge, så att båda lägenas färger mäts även här. */
for (const [name, role, scenes, colorScheme] of [['dator-personal', 'staff', STAFF, 'light'], ['dator-ansvarig', 'admin', ADMIN, 'dark']]) {
  await test(name, async () => {
    const { ctx, page } = await open(browser, { ctx: await browser.newContext({ locale: 'sv-SE', viewport: { width: 1280, height: 900 }, hasTouch: true, reducedMotion: 'reduce', colorScheme }) });
    await asRole(page, role);
    await walk(page, scenes.filter(([scene]) => !/mer$/.test(scene)), 'dator', [accessible]);
    await ctx.close();
  });
}

/* Texten större (WCAG 1.4.10 och 1.4.12). En dator med appen förstorad till 400 % har plats för 320 x 256 px, och den som läser
   lättare med mer luft kan öka avståndet mellan rader, ord och bokstäver. Allt ska ändå få plats, utan att rullas i sidled.
   Tabeller med siffror får rullas i sin egen ruta. Exempeltexten i ett fält får kortas av, för fältet har också en etikett. */
const roomy = async page => (await fits(page)).filter(x => !/har inte plats för|chart-table|saknar knapp längst ner/.test(x));
const AIR = '*{line-height:1.5!important;letter-spacing:.12em!important;word-spacing:.16em!important}p{margin-bottom:2em!important}';
for (const [name, scale, role, scenes, device, style] of [['personal', 'forstorad', 'staff', STAFF, { width: 320, height: 256 }], ['ansvarig', 'forstorad', 'admin', ADMIN, { width: 320, height: 256 }],
  ['personal', 'textavstand', 'staff', STAFF, { locale: 'en-GB' }, AIR], ['ansvarig', 'textavstand', 'admin', ADMIN, { locale: 'en-GB' }, AIR]]) {
  await test(`mobil-${scale}-${name}`, async () => {
    const { ctx, page } = await open(browser, { ctx: await phone(browser, device) });
    await asRole(page, role);
    if (style) await page.addStyleTag({ content: style });
    await walk(page, scenes.filter(([scene]) => !device.locale || scene !== 'kurs-utan-text'), scale, [roomy]);
    await ctx.close();
  });
}

/* Med en hand och tangentbordet framme: det man letar efter syns utan att man rullar, och knapparna ligger vid tummen.
   430 px är ungefär det som blir kvar av höjden när tangentbordet är uppe. */
await test('mobil-en-hand', async () => {
  const boxes = (page, ...sels) => page.evaluate(l => l.map(q => { const b = document.querySelector(q).getBoundingClientRect(); return { x: b.left, y: b.top, right: b.right, bottom: b.bottom }; }), sels);
  const low = await open(browser, { ctx: await phone(browser, { height: 430, width: 390 }) });
  const seen = async (sel, what) => {
    const [b, m] = await boxes(low.page, sel, '#main'), end = Math.min(b.bottom, b.y + 120); /* det räcker att början av ett långt svar syns */
    expect(b.y >= m.y - 1 && end <= m.bottom + 1, `${what} syns utan att man rullar: ${Math.round(b.y)} till ${Math.round(end)} i en yta från ${Math.round(m.y)} till ${Math.round(m.bottom)}`);
  };
  const code = async (field, answer, what) => { await low.page.fill(field, 'E-23'); await low.page.keyboard.press('Enter'); await low.page.waitForSelector(answer); await low.page.waitForTimeout(100); await seen(answer, what); };
  await visit(low.page, '#hem');
  await low.page.fill('#omni', 'flow');
  await low.page.waitForSelector('.omni-sug button, .omni-sug a');
  await seen('#omni', 'sökfältet');
  await seen('.omni-sug button, .omni-sug a', 'det första förslaget');
  await low.page.screenshot({ path: SHOTS + '/mobil-lag-forslag.png' });
  await visit(low.page, '#larm');
  await code('#alCode', '#alOut .alarm-card', 'larmsvaret');
  await low.page.screenshot({ path: SHOTS + '/mobil-lag-larm.png' });
  await visit(low.page, '#enhet-flow300');
  await tap(low.page, '.composer textarea');
  await seen('.composer', 'frågerutan');
  await tap(low.page, '#devTabs [data-tab="larm"]');
  await code('#devPanel [name="code"]', '#devPanel .alarm-card', 'larmsvaret på enhetens sida');
  await visit(low.page, '#natt');
  await tap(low.page, '.nbtn[data-k="alarm"]');
  await code('#nCode', '.nview .alarm-card', 'larmsvaret i nattläget');
  await low.ctx.close();

  const { ctx, page } = await open(browser, { ctx: await phone(browser) }), H = 740;
  /* Källan: bläddra och stäng längst ner, även när sidan är lång. Fokus stannar på knappen man trycker på. */
  await visit(page, '#enhet-flow300');
  await tap(page, '#devPanel .shortcut');
  await tap(page, '#devPanel .excerpt');
  await page.waitForSelector('.drawer .paper');
  const at = await txt(page, '.drawer-n');
  await tap(page, '.drawer-f [data-pg="1"]');
  expect(at === '3 av 10' && await txt(page, '.drawer-n') === '4 av 10' && await page.evaluate(() => document.activeElement.dataset.pg === '1'), `nästa sida: från ${at} till ${await txt(page, '.drawer-n')}`);
  await tap(page, '.drawer-f .m-only');
  expect(!(await page.locator('.drawer').count()), 'Stäng längst ner stänger källan');
  /* Felanmälan: dialogen ligger längst ner i hela bredden, med knapparna vid tummen. */
  await tap(page, '#devHead [data-act="ticketNew"]');
  const [m, ...btns] = await boxes(page, '.modal', '.modal-f .btn:first-child', '.modal-f .btn-primary');
  expect(m.x === 0 && m.right === 360 && m.bottom === H && btns.every(b => b.y > H - 80 && b.bottom <= H), 'dialogen ligger längst ner: ' + JSON.stringify([m, ...btns]));
  await tap(page, '.modal-f .btn:first-child');
  /* Menyn Mer ryms utan att rullas, för båda rollerna, och stängs längst ner. Aviseringen täcker varken frågerutan eller menyraden. */
  for (const role of ['admin', 'staff']) {
    await tap(page, '#tabbar [data-act="more"]');
    await tap(page, `.sheet [data-role="${role}"]`);
    await page.waitForSelector('.toast');
    const [t, c] = await boxes(page, '.toast', '.composer');
    expect(t.bottom < c.y, `aviseringen (${Math.round(t.bottom)}) ligger ovanför frågerutan (${Math.round(c.y)})`);
    if (!(await page.locator('.sheet').count())) await tap(page, '#tabbar [data-act="more"]');
    const [sheet, close] = await boxes(page, '.sheet', '.sheet-x');
    expect(sheet.y >= 0 && close.bottom <= H && await page.evaluate(() => { const s = document.querySelector('.sheet'); return s.scrollHeight <= s.clientHeight; }), `menyn ryms (${role}): ${JSON.stringify([sheet, close])}`);
    await tap(page, '.sheet-x');
    expect(!(await page.locator('.sheet').count()) && await page.evaluate(() => document.activeElement.dataset.act === 'more'), 'menyn stängs och fokus går tillbaka till Mer');
  }
  await tap(page, '#devTabs [data-tab="larm"]');
  await page.evaluate(() => { document.querySelector('#main').scrollTop = 0; });
  const [look, bar] = await boxes(page, '#devPanel .alarm-form .btn-primary', '#tabbar');
  expect(look.bottom <= bar.y, `knappen Slå upp på enhetens sida (${Math.round(look.bottom)}) syns ovanför menyraden (${Math.round(bar.y)}) utan att man rullar`);
  await ctx.close();

  /* I 340 px lämnade Chromium ärendedialogens rundade hörn omålade. Regeln filter på .modal i styles.css hindrar det. */
  const small = await open(browser, { ctx: await phone(browser, { width: 340 }) });
  await asRole(small.page, 'admin');
  await visit(small.page, '#arenden');
  await tap(small.page, '.tk-row');
  await small.page.waitForSelector('.modal .tk-status');
  await small.page.waitForTimeout(300);
  const holes = await small.page.evaluate(async src => {
    const img = new Image(); img.src = src; await img.decode();
    const c = Object.assign(document.createElement('canvas'), { width: img.width, height: img.height }).getContext('2d');
    c.drawImage(img, 0, 0);
    return c.getImageData(0, 0, img.width, img.height).data.filter((v, i) => i % 4 === 3 && v < 255).length;
  }, 'data:image/png;base64,' + (await small.page.screenshot({ path: SHOTS + '/mobil-340-arende.png' })).toString('base64'));
  expect(!holes, `hela skärmen är målad, även dialogens hörn: ${holes} omålade bildpunkter`);
  await small.ctx.close();
});

/* ----- Tangentbord och skärmläsare -----
   Det som går att mäta på en stillastående sida ligger i a11y.mjs och körs i varje scen. Här prövas det som händer när någon
   trycker, tabbar och skriver. */
const press = async (page, sel, key = 'Enter') => { await page.locator(sel).first().focus(); await page.keyboard.press(key); await page.waitForTimeout(120); };
const holder = page => page.evaluate(() => { const a = document.activeElement; return `${a.tagName} ${(a.getAttribute('aria-label') || a.textContent).replace(/\s+/g, ' ').trim()}`.slice(0, 70); });

/* Den första tabben visar knappen som hoppar förbi menyn. På en ny sida får rubriken fokus, så att skärmläsaren säger
   vilken sida det är, och webbläsarens flik heter som sidan. */
await test('tangentbord-sidor', async () => {
  const { ctx, page } = await open(browser);
  await page.keyboard.press('Tab');
  const skip = await page.evaluate(() => { const a = document.activeElement, b = a.getBoundingClientRect(); return { act: a.dataset.act, seen: a.checkVisibility({ opacityProperty: true }) && b.top >= 0 && b.left >= 0, h: b.height }; });
  expect(skip.act === 'skip' && skip.seen && skip.h >= 44, 'den första tabben visar Hoppa till innehållet: ' + JSON.stringify(skip));
  await page.keyboard.press('Enter');
  expect(await holder(page) === 'H1 Vad behöver du hjälp med?', 'knappen går till rubriken: ' + await holder(page));
  await page.keyboard.press('Tab');
  expect(await page.evaluate(() => document.querySelector('#view').contains(document.activeElement)), 'nästa tabb går vidare i innehållet: ' + await holder(page));
  await press(page, '#nav [href="#larm"]');
  expect(await holder(page) === 'H1 Larmkod' && await page.title() === 'Larmkod – Cleamu', `Enter i menyn går till sidans rubrik: ${await holder(page)}, ${await page.title()}`);
  await asAdmin(page);
  const titles = [], bad = [];
  for (const r of ALL_ROUTES) {
    await go(page, '#' + r);
    const s = await page.evaluate(() => {
      const h = [...document.querySelectorAll('#view h1')].filter(x => x.getClientRects().length), name = h[0] && (h[0].dataset.title || h[0].textContent.trim());
      return { n: h.length, name, focus: document.activeElement === h[0], title: document.title, here: [...document.querySelectorAll('.rail [aria-current]')].map(x => x.getAttribute('aria-current') + ' ' + x.hash) };
    });
    titles.push(s.title);
    if (s.n !== 1 || !s.focus) bad.push(`#${r}: ${s.n} rubriker, fokus på ${await holder(page)}`);
    if (r === 'hem' ? !s.title.startsWith('Cleamu – ') : s.title !== s.name + ' – Cleamu') bad.push(`#${r}: titeln är ${s.title}`);
    if (s.here.length !== 1 || (s.here[0] !== 'page #' + r && !s.here[0].startsWith('true '))) bad.push(`#${r}: platsen i menyn är ${s.here.join(', ') || 'inte markerad'}`);
  }
  expect(!bad.length, bad.join('\n'));
  expect(new Set(titles).size === titles.length, 'alla sidor har olika titlar: ' + titles.join(' | '));
  await ctx.close();
});

/* Varje sorts dialog öppnas med Enter. Den har ett namn, sidan under går inte att nå, Tab stannar i dialogen och når allt som
   går att trycka på, och Esc stänger. Fokus går tillbaka till knappen som öppnade den. */
const DIALOGS = [
  ['larm', '#view [data-act="photo"]'],
  ['enhet-flow300', '#devHead [data-act="ticketNew"]'],
  ['enhet-flow300', '#devHead [data-act="editDevice"]'],
  ['enhet-flow300', '#devTabs [data-tab="kort"]', '#devPanel [data-act="cardSteps"]'],
  ['enhet-flow300', '#devTabs [data-tab="kort"]', '#devPanel [data-act="cardSrc"]'],
  ['arenden', '#tkList [data-act="ticketOpen"]'],
  ['granska', '#revTabs [data-tab="gaps"]', '#revBody [data-act="gapTip"]'],
  ['kompetens', '[data-act="kompAdd"]'],
  ['kompetens', '[data-act="kompRemove"]'],
  ['manualer', '#view .page-head [data-act="upload"]'],
  ['installningar', '[data-act="resetDemo"]']
];
await test('tangentbord-dialoger', async () => {
  const { ctx, page } = await open(browser), bad = [];
  await asAdmin(page);
  for (const [route, ...way] of DIALOGS) {
    const opener = way.at(-1), say = s => bad.push(`#${route} ${opener}: ${s}`);
    await go(page, '#' + route);
    for (const sel of way) await press(page, sel);
    await page.waitForSelector('#overlays [role="dialog"]');
    await page.waitForTimeout(150);
    const d = await page.evaluate(() => {
      const box = document.querySelector('#overlays [role="dialog"]'), name = box.getAttribute('aria-label') || (document.getElementById(box.getAttribute('aria-labelledby')) || { textContent: '' }).textContent;
      window.__stops = [...box.querySelectorAll('a[href],button,input,select,textarea,summary,[tabindex]')].filter(el => el.tabIndex >= 0 && !el.matches(':disabled') && el.checkVisibility({ visibilityProperty: true }));
      /* Bara den valda knappen i en grupp nås med Tab. Pilarna går mellan de andra. */
      const group = el => el.type === 'radio' && window.__stops.filter(x => x.type === 'radio' && x.name === el.name);
      window.__stops = window.__stops.filter(el => !group(el) || el === (group(el).find(x => x.checked) || group(el)[0]));
      return { name: name.trim(), modal: box.getAttribute('aria-modal'), inert: document.querySelector('#app').inert, inside: box.contains(document.activeElement), n: window.__stops.length + 4 * box.querySelectorAll('[type="date"]').length }; /* i ett datumfält stannar Tab på dag, månad och år */
    });
    if (!d.name || d.modal !== 'true' || !d.inert || !d.inside) say('namn, modal, spärrad sida och fokus: ' + JSON.stringify(d));
    for (const key of ['Tab', 'Shift+Tab']) {
      await page.evaluate(() => { window.__met = new Set(); });
      let out = 0;
      for (let i = 0; i < d.n + 1; i++) {
        await page.keyboard.press(key);
        if (!await page.evaluate(() => { window.__met.add(document.activeElement); return document.querySelector('#overlays [role="dialog"]').contains(document.activeElement); })) out++;
      }
      const missed = await page.evaluate(() => window.__stops.filter(x => !window.__met.has(x)).map(x => x.outerHTML.slice(0, 80)));
      if (out || missed.length) say(`${key} lämnar dialogen ${out} gånger och missar ${missed.join(', ') || 'inget'}`);
    }
    await page.keyboard.press('Escape');
    await page.waitForTimeout(60);
    const back = await page.evaluate(sel => ({ open: document.querySelector('#overlays').children.length, inert: document.querySelector('#app').inert, back: document.activeElement === document.querySelector(sel) }), opener);
    if (back.open || back.inert || !back.back) say(`Esc stänger och fokus går tillbaka: ${JSON.stringify(back)}, ${await holder(page)}`);
  }
  expect(!bad.length, bad.join('\n'));
  await ctx.close();
});

/* Pilarna, Home och End går mellan flikarna utan att välja. Enter väljer, fokus är kvar på fliken och innehållet heter som
   den valda fliken. */
await test('tangentbord-flikar', async () => {
  const { ctx, page } = await open(browser), bad = [];
  await asAdmin(page);
  for (const [route, list] of [['enhet-flow300', 'devTabs'], ['granska', 'revTabs'], ['kompetens', 'kompTabs'], ['arenden', 'tkTabs'], ['logg', 'logTabs']]) {
    await go(page, '#' + route);
    const look = () => page.evaluate(id => {
      const box = document.getElementById(id), tabs = [...box.querySelectorAll('[role="tab"]')], a = document.activeElement, name = document.getElementById(box.getAttribute('aria-labelledby')), panel = document.querySelector('#view [role="tabpanel"]');
      return { n: tabs.length, at: tabs.indexOf(a), on: tabs.map((t, i) => (t.getAttribute('aria-selected') === 'true' ? i : -1)).filter(i => i >= 0).join(), list: name && name.textContent.trim(), panel: panel && tabs.findIndex(t => t.id === panel.getAttribute('aria-labelledby') && t.getAttribute('aria-controls') === panel.id) };
    }, list);
    const step = async key => { await page.keyboard.press(key); await page.waitForTimeout(80); return look(); };
    await page.locator(`#${list} [role="tab"]`).first().focus();
    const s0 = await look(), last = s0.n - 1;
    const s1 = await step('ArrowRight'), s2 = await step('End'), s3 = await step('ArrowRight'), s4 = await step('ArrowLeft'), s5 = await step('Home'), s6 = await step('ArrowRight'), s7 = await step('Enter');
    if ([s1, s2, s3, s4, s5, s6].map(s => s.at).join() !== [1, last, 0, last, 0, 1].join()) bad.push(`#${list}: pilarna går till ${[s1, s2, s3, s4, s5, s6].map(s => s.at).join()}`);
    if (s0.on !== '0' || s6.on !== '0' || s7.on !== '1' || s7.at !== 1) bad.push(`#${list}: vald flik är ${s0.on}, ${s6.on} efter pilarna och ${s7.on} efter Enter, fokus på ${s7.at}`);
    if (!s0.list || s0.panel !== 0 || s7.panel !== 1) bad.push(`#${list}: heter ${s0.list}, och innehållet hör till flik ${s0.panel} och sedan ${s7.panel}`);
  }
  expect(!bad.length, bad.join('\n'));
  await ctx.close();
});

/* När sidan ritas om efter ett tryck är fokus kvar på samma sak. Försvinner den går fokus till raden som tog platsen, men
   aldrig till en knapp i den: den som trycker Enter två gånger ska inte godkänna eller ta bort nästa rad av misstag. */
await test('tangentbord-rader', async () => {
  const { ctx, page } = await open(browser, { hash: '#enheter' });
  const row = () => page.evaluate(() => { const a = document.activeElement; return { act: a.dataset.act || '', id: a.dataset.id || '', name: a.getAttribute('aria-label') || a.textContent.trim(), tag: a.tagName, group: a.getAttribute('role') === 'group' }; });
  /* Favoriterna ligger först i listan, så enheten flyttar sig. */
  const star = page.locator('#devList [data-act="fav"][aria-pressed="false"]').last(), id = await star.getAttribute('data-id');
  await star.focus();
  await page.keyboard.press('Enter');
  await page.waitForFunction(x => document.querySelector(`#devList [data-act="fav"][data-id="${x}"]`).getAttribute('aria-pressed') === 'true', id);
  let at = await row();
  expect(at.act === 'fav' && at.id === id, 'stjärnan på samma enhet har fokus: ' + JSON.stringify(at));

  await asAdmin(page);
  await go(page, '#granska');
  const tips = () => page.locator('#revBody [data-act="tipDecide"][data-v="approved"]').count();
  const n = await tips(), next = await page.locator('#revBody .row').nth(1).locator('strong').first().innerText();
  await press(page, '#revBody [data-act="tipDecide"][data-v="approved"]');
  await page.waitForFunction(k => document.querySelectorAll('#revBody [data-act="tipDecide"][data-v="approved"]').length === k, n - 1);
  at = await row();
  expect(!at.act && at.group && at.name === next, `nästa tips (${next}) har fokus, men inte dess knappar: ${JSON.stringify(at)}`);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(200);
  expect(await tips() === n - 1, 'ett tryck till på Enter godkänner inte nästa tips');
  await page.keyboard.press('Tab');
  expect(await page.evaluate(name => document.activeElement.closest('.row').textContent.includes(name), next), 'nästa tabb går till knapparna i samma rad: ' + await holder(page));

  await go(page, '#kompetens');
  const people = () => page.$$eval('[data-act="kompRemove"]', l => l.map(b => b.getAttribute('aria-label')));
  const before = await people();
  await press(page, '[data-act="kompRemove"]');
  await page.waitForSelector('.modal [data-x="yes"]');
  await page.keyboard.press('Enter');
  await page.waitForFunction(k => document.querySelectorAll('[data-act="kompRemove"]').length === k, before.length - 1);
  await page.waitForTimeout(100);
  at = await row();
  expect(at.act !== 'kompRemove' && at.tag !== 'BODY', 'fokus går till raden som tog platsen, inte till dess knapp: ' + JSON.stringify(at));
  await page.keyboard.press('Enter');
  await page.waitForTimeout(150);
  expect((await people()).length === before.length - 1 && !(await page.locator('.modal').count()), 'ett tryck till på Enter tar inte bort någon');
  await ctx.close();
});

/* Varje sorts knapp och länk på varje sida trycks med Enter, och varje sorts knapp i dialogen som öppnas. Efteråt har något
   fokus, och det syns. Annars får den som använder tangentbord börja om överst på sidan. */
for (const [name, role] of [['tangentbord-knappar-personal', 'staff'], ['tangentbord-knappar-ansvarig', 'admin']]) {
  await test(name, async () => {
    const { ctx, page } = await open(browser), bad = [];
    let n = 0;
    page.on('filechooser', () => {}); /* annars öppnas webbläsarens egen ruta */
    await (role === 'admin' ? asAdmin : asStaff)(page);
    await page.evaluate(() => {
      window.__kinds = area => {
        const root = area ? document.querySelector(area) : [...document.querySelectorAll('#overlays > *')].at(-1), out = new Map();
        for (const el of root ? root.querySelectorAll('button,a[href],summary') : []) {
          const href = el.getAttribute('href') || '', kind = el.dataset.act || Object.entries(el.dataset).map(x => x.join('=')).join() || href.replace(/-.*/, '') || el.textContent.trim();
          if (!out.has(kind) && !el.disabled && el.tabIndex >= 0 && el.checkVisibility({ visibilityProperty: true }) && !/^(?:tel|mailto|http)/.test(href)) out.set(kind, el);
        }
        return out;
      };
      /* Klart när inget har ändrats på 90 ms. */
      window.__calm = () => new Promise(done => {
        let t = 0;
        const end = () => { o.disconnect(); clearTimeout(t); clearTimeout(max); done(); }, wait = () => { clearTimeout(t); t = setTimeout(end, 90); }, o = new MutationObserver(wait), max = setTimeout(end, 900);
        o.observe(document.body, { childList: true, subtree: true, attributes: true, characterData: true }); wait();
      });
    });
    const calm = () => page.evaluate(() => window.__calm());
    const visitAgain = async route => {
      for (let i = 0; i < 6 && await page.evaluate(() => document.querySelector('#overlays').children.length || document.querySelector('.tour-pop')); i++) { await page.keyboard.press('Escape'); await calm(); }
      await page.evaluate(() => { document.querySelectorAll('.toast').forEach(t => t.remove()); location.hash = '#om'; });
      await page.waitForTimeout(30);
      await page.evaluate(h => { location.hash = h; }, '#' + route);
      await calm();
    };
    const hit = async (area, kind) => {
      const ok = await page.evaluate(([a, k]) => { const el = window.__kinds(a).get(k); if (el) el.focus(); return !!el; }, [area, kind]);
      if (ok) { await page.keyboard.press('Enter'); await calm(); }
      return ok;
    };
    const check = async what => {
      n++;
      const s = await page.evaluate(() => {
        const a = document.activeElement, b = a.getBoundingClientRect(), top = document.querySelector('.tour-pop') || [...document.querySelectorAll('#overlays > *')].at(-1);
        return a === document.body ? 'inget har fokus' : top && !top.contains(a) ? 'fokus ligger utanför dialogen' : b.bottom < 0 || b.top > innerHeight ? 'det som har fokus syns inte' : '';
      });
      if (s) bad.push(`${what}: ${s}`);
    };
    for (const route of ALL_ROUTES.filter(r => role === 'admin' || !/^(?:oversikt|rapport|arenden|granska|kompetens|kursadmin.*|manualer|uppladdning|logg|installningar)$/.test(r))) {
      await visitAgain(route);
      for (const kind of await page.evaluate(() => [...window.__kinds('#view').keys()])) {
        await visitAgain(route);
        if (!await hit('#view', kind)) continue;
        await check(`#${route}, ${kind}`);
        if (/^(?:tour|demo)$/.test(kind)) continue; /* har egna tester */
        for (const k of await page.evaluate(() => [...window.__kinds('').keys()])) {
          await visitAgain(route);
          if (await hit('#view', kind) && await hit('', k)) await check(`#${route}, ${kind} och sedan ${k}`);
        }
      }
    }
    expect(!bad.length, `${bad.length} av ${n} tryck:\n${bad.join('\n')}`);
    expect(n > (role === 'admin' ? 100 : 35), 'alla knappar provas: ' + n);
    await ctx.close();
  });
}

/* Det som ändras på sidan utan att fokus flyttas dit ska sägas, och bara en gång. hear jämför det som sägs efter ett steg med
   det som väntas: hela texten, eller ett mönster när den är lång. Efter ett tomt hear ska det vara tyst: då säger knappen
   eller dialogen själv vad som hände. */
const ears = async page => {
  const said = await listen(page), wrong = [];
  const hear = async (what, ...want) => {
    const got = await said(want.length);
    if (got.length !== want.length || want.some((w, i) => (w instanceof RegExp ? !w.test(got[i]) : w !== got[i]))) wrong.push(`${what}: ${JSON.stringify(got).slice(0, 300)}`);
  };
  return { said, hear, wrong, type: async (sel, text) => { await page.locator(sel).focus(); await page.keyboard.type(text, { delay: 40 }); } };
};
/* Fältet som har fokus: om det är märkt som fel, och texten som hör till det. */
const fieldErr = page => page.evaluate(() => { const a = document.activeElement; return [a.id, a.getAttribute('aria-invalid') || '', (a.getAttribute('aria-describedby') || '').split(' ').filter(Boolean).map(i => document.getElementById(i).textContent.trim()).join(' ')].join('|'); });

await test('skarmlasare-personal', async () => {
  const { ctx, page } = await open(browser, { mock: { slow: 500 } }), { said, hear, wrong, type } = await ears(page);
  await type('#omni', 'flow');
  await hear('förslag i sökrutan', '2 förslag under sökrutan');
  await page.fill('#omni', '19121212-1212'); await page.keyboard.press('Enter');
  await hear('personnummer när fältet redan har fokus', 'Texten ser ut att innehålla ett personnummer. Ta bort det.');

  await go(page, '#enheter'); await said();
  await type('#devSearch', 'sug'); await hear('sök enhet', '1 enhet visas');
  await page.fill('#devSearch', 'zzz'); await hear('sökning utan träff', 'Ingen utrustning matchar sökningen');
  await page.click('[data-act="clearFilters"]'); await hear('rensa', '6 enheter visas');
  await page.click('.chip:has-text("IVA")'); await hear('filter', '2 enheter visas');
  await page.click('#devList [data-act="fav"] >> nth=0'); await hear('favorit');

  await go(page, '#enhet-flow300'); await said();
  await page.click('.shortcut >> nth=0'); await hear('fråga till AI:n', 'Söker i manualen', /^Infusionspump Flow 300 .*Rev D Sida \d/);
  await page.click('[data-act="fb"][data-v="1"]'); await hear('tummen upp');
  await page.fill('.composer textarea', 'Patient 19121212-1212 har larm'); await page.keyboard.press('Enter');
  await hear('personnummer i chatten', 'Frågan skickades inte. Texten ser ut att innehålla ett personnummer. Ta bort alla patientuppgifter och ställ frågan igen.');
  await page.fill('.composer textarea', 'Vilken dos ska jag ge?'); await page.keyboard.press('Enter');
  await hear('fråga om en patient', /^Ingen klinisk bedömning\. Cleamu gör inga kliniska bedömningar\./);
  await page.fill('.composer textarea', 'E-23'); await page.keyboard.press('Enter'); await hear('larmkod i chatten', /^E-23 OCKLUSION NEDSTRÖMS/);
  await page.click('[data-tab="larm"]'); await said();
  await page.click('#devPanel .codechip'); await hear('larmkod på fliken', 'Slår upp E-07', /^E-07 LUFT I SLANG/);
  await page.click('[data-tab="manual"]'); await said();
  await type('[data-input="manualSearch"]', 'batteri'); await hear('sök i manualen', '3 sidor med träff');
  await page.click('[data-tab="kort"]'); await said();
  await page.click('[data-act="cardSteps"]'); await hear('steg för steg öppnas');
  expect((await fieldErr(page)).startsWith('||') && await page.evaluate(() => document.getElementById(document.querySelector('.steps').getAttribute('aria-describedby')).textContent.includes('Steg 1 av 7')), 'dialogens beskrivning är det första steget');
  await page.click('.steps [data-s="n"]'); await hear('nästa steg', /^Steg 2 av 7 Tryck på PÅ\/AV/);
  await page.keyboard.press('Escape'); await said();
  await page.click('[data-act="cardSrc"] >> nth=0'); await page.waitForSelector('.drawer .paper'); await said();
  await page.click('.drawer [data-pg="1"]'); await hear('nästa sida i manualen', 'Sida 5');
  await page.keyboard.press('Escape');

  await go(page, '#natt'); await said();
  await page.click('.nbtn[data-k="start"]'); await hear('nattläget, starta', /^Anslut nätkabeln/);
  await page.click('.nbtn[data-k="alarm"]'); await hear('nattläget, larm: fältet får fokus');
  await page.fill('#nCode', 'E-23'); await page.keyboard.press('Enter'); await hear('nattläget, larmkod', 'Slår upp E-23', /^E-23 OCKLUSION/);
  await page.fill('#nQ', 'Hur låser jag knapparna?'); await page.keyboard.press('Enter'); await hear('nattläget, fråga', 'Söker i manualen', /^Infusionspump Flow 300/);

  await go(page, '#larm'); await said();
  await page.fill('#alCode', 'E-23'); await page.keyboard.press('Enter'); await hear('larmkod', 'Slår upp E-23', /^E-23 OCKLUSION/);
  await page.click('[data-act="alarmReport"]'); await hear('felanmälan öppnas');
  await page.click('.tk-opt.u-acute'); await hear('akut fel', /^Akut fel: ring MT-jour, .*08-465 004 10/);
  /* Ett fel i ett fält läses upp av fältet självt. Det får fokus och är märkt tills texten ändras. */
  await page.fill('#rpWhat', 'Patient 19121212-1212'); await page.click('.modal .btn-primary'); await hear('fel i ett fält');
  expect(await fieldErr(page) === 'rpWhat|true|Texten ser ut att innehålla ett personnummer. Ta bort det och försök igen.', 'fältet är märkt: ' + await fieldErr(page));
  await page.keyboard.press('End'); await page.keyboard.type('x');
  expect(await fieldErr(page) === 'rpWhat||' && !await page.locator('.field-err').count(), 'märkningen försvinner när texten ändras: ' + await fieldErr(page));
  await page.fill('#rpWhat', 'Displayen är svart'); await page.click('.modal .btn-primary'); await page.waitForSelector('.modal .h2:has-text("Felanmälan sparad")');
  expect(await page.evaluate(() => document.querySelector('.modal').contains(document.activeElement)), 'fokus ligger i dialogen som säger att anmälan är sparad');
  expect(!wrong.length, wrong.join('\n'));
  await ctx.close();
});

await test('skarmlasare-ansvarig', async () => {
  const { ctx, page } = await open(browser), { said, hear, wrong, type } = await ears(page);
  await asAdmin(page);
  await go(page, '#granska'); await said();
  await page.click('#revBody [data-act="tipDecide"][data-v="approved"]'); await hear('tips godkänt', 'Tipset är godkänt och visas nu för personalen.');
  await page.click('#revTabs [data-tab="flags"]'); await said();
  await page.click('#revBody [data-act="flagResolve"]'); await page.fill('#noteTxt', 'Kontrollerat.'); await page.click('.modal .btn-primary'); await hear('flagga åtgärdad', 'Flaggan är åtgärdad.');
  await page.click('#revTabs [data-tab="gaps"]'); await said();
  await page.click('#revBody [data-act="gapDone"]'); await hear('kunskapslucka', 'Frågan är avfärdad.');

  await go(page, '#arenden'); await said();
  await type('#tkSearch', 'sug'); await hear('sök ärende', '1 ärende visas');
  await page.click('[data-act="ticketOpen"]'); await said();
  await page.click('[data-act="ticketSet"][data-v="doing"]'); await hear('ärendets status', 'Ärendet har status Pågår.');
  await page.keyboard.press('Escape');

  await go(page, '#kompetens'); await page.click('[data-act="kompAdd"]'); await said();
  await page.fill('#kaName', 'Testa Testsson'); await page.fill('#kaDept', 'IVA 19121212-1212'); await page.click('.modal .btn-primary'); await hear('personnummer i avdelningen');
  expect(/^kaDept\|true\|.*personnummer/.test(await fieldErr(page)), 'fältet som är fel är märkt: ' + await fieldErr(page));
  await page.fill('#kaDept', 'IVA'); await page.click('.modal .btn-primary'); await hear('person tillagd', 'Testa Testsson är tillagd.');

  await go(page, '#logg'); await said();
  await page.selectOption('#view [data-change="logDev"]', 'arc200'); await hear('loggen, en enhet', /^\d+ fråg(?:a|or)$/);
  await go(page, '#rapport'); await said();
  await page.click('[data-act="repDays"][data-n="30"]'); await hear('rapportens period', /^\d+ \S+ \d{4} – \d+ \S+ \d{4}$/);
  await go(page, '#installningar'); await said();
  await page.click('form[data-form="settings"] .btn-primary'); await hear('inställningar', 'Inställningarna är sparade.');

  /* Guiden läser upp vad som hände med filen, en mening för varje rad. Sidorna hålls tills den första meningen har hörts. På en
     snabb dator är filen annars läst innan den hinner sägas, och då sägs bara resultatet. */
  await page.evaluate(holdPdf, 1);
  await go(page, '#manualer'); await page.click('#view .page-head [data-act="upload"]'); await said();
  await page.setInputFiles('#upFile', join(TEST, 'testpump.pdf')); await hear('filen läses', 'Läser testpump.pdf');
  await page.evaluate(() => window.__openGate());
  await hear('filen är läst', '1 sida saknar sökbar text. Sidan ser ut att vara en skannad bild. OCR tolkar texten med AI. Det tar ungefär 10 sekunder per sida och använder ditt Claude-konto. Tolka 1 sida med OCR. 3 av 4 sidor har text som går att söka i.');
  await page.click('[data-u="next"]'); await hear('nästa steg');
  expect(await holder(page) === 'H2 Lägg till enhet. Steg 2 av 3', 'rubriken med steget har fokus: ' + await holder(page));
  for (const [id, v] of [['Name', 'Testpump X1'], ['Dept', 'IVA'], ['Ver', 'Rev A'], ['Iss', '2025-01-01']]) await page.fill('#up' + id, v);
  await page.click('.up-root form .btn-primary'); await hear('sparad', /^Manualen är sparad\. Testpump X1 kan nu besvara frågor ur Rev A\./);
  await page.keyboard.press('Escape');
  await go(page, '#uppladdning'); await page.setInputFiles('#bFile', await batchFiles());
  await page.waitForFunction(() => document.querySelector('.bcard') && !document.querySelector('.bcard .typing'), null, { timeout: 30000 });
  const last = (await said(1)).at(-1);
  expect(/^4 klara att spara, 1 saknar uppgifter, 1 kunde inte läsas\./.test(last), 'flera filer, det sista som sägs: ' + last);
  expect(!wrong.length, wrong.join('\n'));
  await ctx.close();
});

/* Manualens text är märkt med manualens språk när appen visas på ett annat. Scenerna i mobil.mjs handlar mest om den svenska
   manualen, så här är det den engelska: svaret, larmet, stegen, källan, kursen och felanmälan. accessible hittar raderna. */
await test('manualens-sprak', async () => {
  const { ctx, page } = await open(browser, { ctx: await browser.newContext({ locale: 'sv-SE', viewport: { width: 1280, height: 900 }, reducedMotion: 'reduce' }) }), bad = [];
  const look = async (what, sel) => {
    if (!await page.locator(sel).count()) bad.push(`${what}: ${sel} finns inte`);
    await page.evaluate(() => document.querySelectorAll('.toast').forEach(t => t.remove()));
    bad.push(...(await accessible(page)).map(x => `${what}: ${x}`));
  };
  await asAdmin(page); /* ser också utkastet till kurs */
  await go(page, '#enhet-arc200');
  await askChat(page, 'Hur rengör jag apparaten?'); await look('svaret', '.excerpt-text[lang="en"]');
  await look('avsnittet', '.ex-page [lang="en"]');
  await page.click('.msg-a .excerpt'); await page.waitForSelector('.drawer .paper'); await look('källan', '.drawer .paper[lang="en"]');
  await page.keyboard.press('Escape');
  await page.click('.msg-a [data-act="flag"]'); await page.click('.modal .btn-primary'); await page.waitForFunction(() => !document.querySelector('.modal'));
  await page.click('#devTabs [data-tab="kort"]'); await look('snabbkortet', '#devPanel li [lang="en"], #devPanel li[lang="en"], #devPanel ol[lang="en"]');
  await go(page, '#larm'); await page.fill('#alCode', 'Err 11'); await page.keyboard.press('Enter'); await page.waitForSelector('#alOut .alarm-card'); await look('larmet', '.alarm-label[lang="en"]');
  await page.click('#alOut [data-act="alarmReport"]'); await page.waitForSelector('#rpWhat'); await look('manualens åtgärder i felanmälan', '.check[lang="en"]');
  await page.locator('.check[lang="en"] input').first().check(); await page.fill('#rpMore', 'Bytt eluttag'); await page.click('.modal .btn-primary'); await page.waitForSelector('.modal .h2:has-text("Felanmälan sparad")');
  await page.keyboard.press('Escape');
  await go(page, '#arenden'); await page.click('#tkList [data-act="ticketOpen"]:has-text("Diatermi Arc 200")'); await page.waitForSelector('.tk-tried'); await look('ärendet', '.tk-tried li[lang="en"]');
  expect(await page.locator('.tk-tried li:not([lang])').count() >= 1 && await page.locator('.tk-tried li:not([lang]):has-text("Bytt eluttag")').count() === 1, 'personens egna rader är inte märkta');
  await page.keyboard.press('Escape');
  await go(page, '#granska'); await page.click('[data-act="revTab"][data-tab="flags"]'); await look('det flaggade svaret', '#revBody .kv dd > [lang="en"]');
  await go(page, '#kurs-arc200'); await page.click('[data-act="kStart"]'); await page.waitForSelector('.mtext'); await look('modulen', '.mtext[lang="en"]');
  while (await page.locator('[data-act="kNext"]').count()) await page.click('[data-act="kNext"]');
  await page.click('.opt >> nth=0'); await page.waitForSelector('.kfb'); await look('citatet i provet', '.mquote[lang="en"]');
  expect(!bad.length, bad.join('\n'));
  await ctx.close();

  /* Åt andra hållet: en svensk manual i den engelska appen. Språket hittas i texten när manualen läses in. */
  const b = await open(browser, { hash: '#manualer', locale: 'en-GB' }), p = b.page;
  await asAdmin(p); await go(p, '#manualer'); await p.click('.page-head [data-act="upload"]');
  await p.setInputFiles('#upFile', join(TEST, 'testpump.pdf')); await p.waitForSelector('.up-root .filecard');
  await p.click('[data-u="next"]'); await p.fill('#upName', 'Testpump X1'); await p.fill('#upVer', 'Rev A'); await p.fill('#upDept', 'Ward 24');
  expect(await p.inputValue('#upLang') === 'sv', 'språket: ' + await p.inputValue('#upLang'));
  await p.click('.up-root form .btn-primary'); await p.click('[data-u="open"][data-tab="kort"]'); await p.click('#devTabs [data-tab="fraga"]');
  await askChat(p, 'Hur rengör jag pumpen?');
  expect(await p.locator('.excerpt-text').count() >= 1 && !await p.locator('.excerpt-text:not([lang="sv"])').count(), 'utdragen är inte märkta med svenska');
  await b.ctx.close();
});

/* Linjen på översikten går att gå längs med piltangenterna. Varje dag läses upp och är samma siffra som i tabellen. Esc
   stänger rutan med värdet. Knappen Tabell byter vy, och valet ligger kvar när sidan ritas om. */
await test('tangentbord-diagram', async () => {
  const { ctx, page } = await open(browser), bad = [], days = [];
  await asAdmin(page);
  await go(page, '#oversikt');
  const look = () => page.evaluate(() => {
    const s = document.querySelector('.viz-line'), t = document.querySelector('#vizTip');
    return { now: Number(s.getAttribute('aria-valuenow')), max: Number(s.getAttribute('aria-valuemax')), text: s.getAttribute('aria-valuetext'), focus: document.activeElement === s, tip: t.hidden ? '' : [...t.childNodes].map(n => n.textContent).join(', ') };
  });
  const step = async key => { await page.keyboard.press(key); return look(); };
  await page.locator('.viz-line').focus();
  const today = await look();
  expect(today.max === 30 && today.now === 30 && /^\d+ frågor, I dag$/.test(today.text) && today.tip === today.text, 'fokus visar den senaste dagen: ' + JSON.stringify(today));
  for (let s = await step('Home'), i = 1; i <= 30; i++) {
    if (s.now !== i || !s.focus || s.tip !== s.text) bad.push(`dag ${i}: ${JSON.stringify(s)}`);
    days.push(s.text);
    s = await step('ArrowRight');
    if (i === 30 && s.now !== 30) bad.push('pilen går förbi den sista dagen');
  }
  expect(!bad.length, bad.join('\n'));
  expect((await step('ArrowLeft')).now === 29 && (await step('End')).now === 30, 'vänsterpilen går en dag bakåt och End till den senaste');
  const shut = await step('Escape');
  expect(!shut.tip && shut.focus, 'Esc stänger rutan, och fokus är kvar i diagrammet: ' + JSON.stringify(shut));
  expect((await step('ArrowLeft')).tip, 'nästa pil visar rutan igen');
  expect(!(await step('Tab')).tip, 'rutan försvinner när man går vidare');

  await press(page, '#ch-day-b');
  expect(await holder(page) === 'BUTTON Diagram' && await page.evaluate(() => document.querySelector('.viz-line').getClientRects().length === 0), 'knappen byter till tabellen och har kvar fokus: ' + await holder(page));
  const rows = await page.$$eval('.chart:has(#ch-day-b) tbody tr', l => l.map(r => [...r.cells].map(c => c.textContent)).reverse());
  const same = rows.length === 30 && rows.every(([d, n], i) => days[i].startsWith(n + ' fråg') && (i === 29 || days[i].includes(` ${Number(d.slice(8))} `)));
  expect(same, `tabellen har samma siffror som linjen: ${JSON.stringify(rows.slice(-3))} och ${JSON.stringify(days.slice(-3))}`);
  await page.click('[data-act="dashDays"][data-n="7"]');
  await page.waitForFunction(() => document.querySelectorAll('.chart:has(#ch-day-b) tbody tr').length === 7);
  expect(await page.evaluate(() => { const c = document.querySelector('.chart:has(#ch-day-b)'); return c.querySelector('.table').getClientRects().length > 0 && !c.querySelector('.chart-b').getClientRects().length; }), 'tabellen är kvar när perioden byts');
  await press(page, '#ch-day-b');
  expect(await page.evaluate(() => { const s = document.querySelector('.viz-line'); return s.getClientRects().length > 0 && s.getAttribute('aria-valuemax') === '7'; }), 'Diagram visar linjen igen, med sju dagar');

  /* I ett smalare fönster är loggens tabell bredare än rutan. Då går den att tabba till och rulla med pilarna. */
  await go(page, '#logg');
  const wrap = () => page.evaluate(() => { const b = document.querySelector('#view .table-wrap'), n = document.getElementById(b.getAttribute('aria-labelledby')); return { tab: b.tabIndex, role: b.getAttribute('role'), name: n && n.textContent, left: b.scrollLeft }; });
  const wide = await wrap();
  expect(wide.tab === -1 && !wide.role, 'tabellen är inget tabbstopp när den får plats: ' + JSON.stringify(wide));
  await page.setViewportSize({ width: 900, height: 700 });
  await page.waitForFunction(() => document.querySelector('#view .table-wrap').tabIndex === 0);
  await page.locator('#view .table-wrap').focus();
  await page.keyboard.press('ArrowRight');
  await page.waitForFunction(() => document.querySelector('#view .table-wrap').scrollLeft > 0);
  const small = await wrap();
  expect(small.role === 'region' && small.name, 'rutan är en namngiven region: ' + JSON.stringify(small));
  await ctx.close();
});

/* Med mus följer diagrammet pekaren dag för dag, på vilken höjd den än är. Var punkterna ligger beror på exempeldatans siffror
   och därmed på datumet, så hela bredden provas på flera höjder. */
await test('diagram-mus', async () => {
  const { ctx, page } = await open(browser), bad = [];
  await asAdmin(page);
  await go(page, '#oversikt');
  const svg = await page.locator('.viz-line').boundingBox(), hit = await page.locator('.viz-line .hit').boundingBox();
  const look = (x, y) => page.evaluate(([a, b]) => { const s = document.querySelector('.viz-line'), t = document.querySelector('#vizTip'); return { day: Number(s.getAttribute('aria-valuenow')), tip: t.hidden ? '' : t.textContent, top: t.getBoundingClientRect().bottom, under: !!document.elementFromPoint(a, b).closest('#vizTip') }; }, [x, y]);
  for (const part of [0.04, 0.3, 0.6, 0.96]) {
    const y = svg.y + svg.height * part;
    for (let i = 0; i < 30; i++) {
      const x = Math.min(Math.max(hit.x + hit.width * i / 29, hit.x + 1), hit.x + hit.width - 1);
      await page.mouse.move(x, y);
      const s = await look(x, y);
      if (s.day !== i + 1 || !s.tip || s.under) bad.push(`höjd ${part}, dag ${i + 1}: ${JSON.stringify(s)}`);
    }
  }
  expect(!bad.length, `${bad.length} lägen där diagrammet inte följer pekaren:\n${bad.slice(0, 4).join('\n')}`);
  /* Rutan går att nå rakt uppåt, och den ligger kvar så länge man pekar på den. */
  const x = hit.x + hit.width * 14 / 29, y = svg.y + svg.height * 0.6;
  await page.mouse.move(x, y);
  const first = await look(x, y);
  await page.mouse.move(x, first.top - 4, { steps: 12 });
  await page.waitForTimeout(400);
  const on = await look(x, first.top - 4);
  expect(on.under && on.tip === first.tip, `rutan ligger kvar när man pekar på den: ${JSON.stringify([first, on])}`);
  await page.mouse.move(5, 5);
  await page.waitForFunction(() => document.querySelector('#vizTip').hidden, null, { timeout: 3000 });
  /* Ett klick ger diagrammet fokus. Rutan flyttar sig inte då. */
  await page.mouse.click(x, svg.y + 8);
  const click = await look(x, svg.y + 8);
  expect(click.day === 15 && click.tip && !click.under, 'rutan efter ett klick: ' + JSON.stringify(click));
  await ctx.close();
});

/* Den som har valt mindre rörelse i sitt system får ingen alls. Samma steg utan valet visar att det finns rörelser att ta bort. */
await test('mindre-rorelse', async () => {
  const moved = {};
  for (const reducedMotion of ['reduce', 'no-preference']) {
    const { ctx, page } = await open(browser, { mock: { slow: 500 }, ctx: await browser.newContext({ locale: 'sv-SE', viewport: { width: 1280, height: 900 }, reducedMotion }) });
    await page.evaluate(() => { window.__moved = new Set(); for (const ev of ['animationstart', 'transitionrun']) document.addEventListener(ev, e => window.__moved.add(e.animationName || e.propertyName), true); });
    await asAdmin(page); /* avisering */
    await go(page, '#enhet-flow300');
    await page.click('.shortcut'); await page.waitForSelector('.typing'); await page.waitForSelector('.msg-a .excerpt'); /* prickarna */
    await page.click('.msg-a .excerpt'); await page.waitForSelector('.drawer .paper'); await page.waitForTimeout(100); await page.keyboard.press('Escape');
    await page.click('#devHead [data-act="editDevice"]'); await page.waitForTimeout(100); await page.keyboard.press('Escape');
    await go(page, '#installningar'); for (let i = 0; i < 2; i++) { await page.click('.switch'); await page.waitForTimeout(100); }
    await page.click('[data-act="tour"]:visible'); await page.waitForSelector('.tour-pop'); await page.click('.tour-pop [data-t="next"]'); await page.waitForTimeout(400);
    moved[reducedMotion] = await page.evaluate(() => [...window.__moved].sort());
    await ctx.close();
  }
  expect(!moved.reduce.length, 'det som rör sig: ' + moved.reduce.join(', '));
  expect(['dot', 'fade', 'pop', 'slide', 'top', 'transform'].every(k => moved['no-preference'].includes(k)), 'rörelserna finns annars: ' + moved['no-preference'].join(', '));
});

/* Hög kontrast i Windows byter ut appens färger mot några få. Det som är valt ska ändå skilja sig från det som inte är det, och
   en dialog ska ha en kant mot sidan bakom. */
await test('hog-kontrast', async () => {
  const { ctx, page } = await open(browser, { ctx: await browser.newContext({ locale: 'sv-SE', viewport: { width: 1280, height: 900 }, reducedMotion: 'reduce', forcedColors: 'active' }) }), bad = [], kinds = new Set();
  const look = async at => {
    await page.mouse.move(0, 0); /* knappen under pekaren och den som har fokus får en egen kant av webbläsaren */
    const found = await page.evaluate(() => {
      document.activeElement.blur();
      const ON = '[aria-pressed="true"],[aria-selected="true"],[aria-current],input:checked', out = [];
      const css = getComputedStyle, kind = el => el.className.replace('is-on', '').trim();
      const under = el => { let p = el; while (p.parentElement && /, 0\)$/.test(css(p).backgroundColor)) p = p.parentElement; return css(p).backgroundColor; };
      const paint = el => { const s = css(el), i = el.querySelector('.ic'); return [s.color, under(el), ...['Top', 'Bottom'].map(x => parseFloat(s[`border${x}Width`]) && s[`border${x}Color`]), i && css(i).fill].join(' '); };
      const drawn = el => el.checkVisibility({ visibilityProperty: true }) && !(el.matches('input') && css(el).appearance !== 'none'); /* vanliga kryssrutor ritas av webbläsaren */
      for (const el of [...document.querySelectorAll(ON)].filter(drawn)) {
        const twin = [...document.querySelectorAll(el.tagName)].find(x => !x.matches(ON) && drawn(x) && kind(x) === kind(el) && x.parentElement.className === el.parentElement.className);
        if (twin) out.push([el.parentElement.className.split(' ')[0] || el.parentElement.id, paint(el) !== paint(twin)]);
      }
      return out;
    });
    for (const [kind, ok] of found) { kinds.add(kind); if (!ok) bad.push(`${at}: det valda i .${kind} ser ut som det andra`); }
  };
  await asAdmin(page);
  for (const r of ['enheter', 'enhet-flow300', 'oversikt', 'arenden', 'granska', 'kompetens']) { await go(page, '#' + r); await look('#' + r); }
  await go(page, '#natt'); await page.click('.nbtn[data-k="start"]'); await page.waitForSelector('#nOut ol'); await look('nattläget');
  await go(page, '#enhet-flow300'); await askChat(page, 'Hur länge räcker batteriet?'); await page.click('.msg-a [data-act="fb"][data-v="1"]'); await look('tummen');
  for (const [btn, box] of [['.msg-a .excerpt', '.drawer'], ['#devHead [data-act="editDevice"]', '.modal']]) {
    await page.click(btn); await page.waitForSelector(box);
    if (await page.evaluate(q => parseFloat(getComputedStyle(document.querySelector(q)).borderTopWidth), box) < 1) bad.push(`${box} har ingen kant`);
    await page.keyboard.press('Escape');
  }
  await go(page, '#installningar');
  const knob = () => page.evaluate(() => { const i = document.querySelector('.switch input'); return [getComputedStyle(i).backgroundColor, getComputedStyle(i, '::after').backgroundColor].join(' '); }), on = await knob();
  await page.click('.switch'); await page.waitForTimeout(100);
  if (await knob() === on) bad.push('reglaget ser likadant ut av och på');
  expect(!bad.length, bad.join('\n'));
  expect([...kinds].sort().join() === 'a-actions,chips,nav,ngrid,seg,tabs,tile', 'sorterna som prövas: ' + [...kinds].sort().join());
  await ctx.close();
});

await test('om-ljust', async () => {
  const { ctx, page } = await open(browser, { hash: '#om' });
  await page.screenshot({ path: SHOTS + '/34-om.png' });
  await page.evaluate(() => { document.querySelector('#main').scrollTop = 700; });
  await page.screenshot({ path: SHOTS + '/35-om-2.png' });
  await page.evaluate(() => { document.querySelector('#main').scrollTop = 1500; });
  await page.screenshot({ path: SHOTS + '/36-om-3.png' });
  await ctx.close();
});

await browser.close();
finish();

function finish() {
  let bad = 0;
  for (const [st, name, ms, errs] of results) {
    console.log(`${st.padEnd(7)} ${name} (${ms} ms)`);
    if (st !== 'ok') { bad++; errs.forEach(e => console.log('   ' + e.split('\n').join('\n   '))); }
  }
  console.log(bad ? `\n${bad} test med problem` : '\nAlla tester gick igenom');
  process.exit(bad ? 1 : 0);
}

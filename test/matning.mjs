/* Mäter Cleamu med stora manualer i en telefon med långsam processor. Kör det före och efter en ändring och jämför:
     node matning.mjs                          mäter dist/index.html
     node matning.mjs ../../fore/index.html    mäter en annan byggd fil
   SIDOR=300,500 är manualernas storlek, CPU=4 hur många gånger långsammare telefonen är än datorn, VARV=3 hur många gånger
   allt mäts och SPARA=fil.json sparar värdena. Medianen visas. Värdena beror på datorn, så jämför bara det som är mätt på
   samma dator, och kör inget annat samtidigt.

   Tid:   från tryck tills det syns, i millisekunder.
   Stopp: den längsta stund då appen inte kunde svara på ett tryck. Över 200 ms märks tydligt. */
import { writeFileSync, existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { pdfFile, bigManual, UNIK } from './filer.mjs';

const TEST = dirname(fileURLToPath(import.meta.url)), nm = p => join(TEST, 'node_modules', p);
const FILE = pathToFileURL(resolve(process.argv[2] || join(TEST, '../dist/index.html'))).href;
const SIZES = (process.env.SIDOR || '300,500').split(',').map(Number), CPU = Number(process.env.CPU || 4), ROUNDS = Number(process.env.VARV || 3);
const LIB = [[/pdf\.worker\.min\.js/, nm('pdfjs-dist/build/pdf.worker.min.js')], [/pdf\.min\.js/, nm('pdfjs-dist/build/pdf.min.js')]];
const { chromium } = await import(process.env.PLAYWRIGHT || 'playwright').catch(() => import('/opt/npm-tools/node_modules/playwright/index.mjs'));
const CHROME = process.env.CHROME || (existsSync('/usr/bin/google-chrome') ? '/usr/bin/google-chrome' : '');
const browser = await chromium.launch(CHROME ? { executablePath: CHROME, args: ['--no-sandbox'] } : {});
/* Filerna läggs på disk, precis som när någon väljer en fil. Skickas de som data tar testverktyget av sidans tid. */
const DIR = mkdtempSync(join(tmpdir(), 'cleamu-matning-'));

/* Körs i sidan före appen. __m samlar långa stopp och svarstiden för varje tryck, från fingret till nästa bild. */
const probe = () => {
  localStorage.setItem('lotsa-prefs', JSON.stringify({ role: 'admin', tourSeen: true, introHidden: true }));
  const m = window.__m = { long: [], taps: [] };
  new PerformanceObserver(l => l.getEntries().forEach(e => m.long.push([e.startTime, e.duration]))).observe({ type: 'longtask', buffered: true });
  new PerformanceObserver(l => l.getEntries().forEach(e => { if (e.interactionId) m.taps.push([e.startTime, e.duration, e.name]); })).observe({ type: 'event', durationThreshold: 16, buffered: true });
  /* Väntar tills fn är sann och bilden är ritad. Svarar med tiden sedan start. */
  m.until = (fn, start, max = 180000) => new Promise((res, rej) => {
    const tick = () => (fn() ? requestAnimationFrame(() => setTimeout(() => res(performance.now() - start), 0)) : performance.now() - start > max ? rej(new Error('tog för lång tid: ' + fn)) : requestAnimationFrame(tick));
    tick();
  });
  m.stop = start => Math.max(0, ...m.long.filter(x => x[0] + x[1] > start).map(x => x[1]));
};
async function open(ctx, hash) {
  const page = await ctx.newPage();
  page.on('pageerror', e => { throw e; });
  await page.route(/^https?:\/\//, route => {
    const url = route.request().url(), lib = LIB.find(([re]) => re.test(url));
    return lib ? route.fulfill({ path: lib[1], contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' } }) : route.abort();
  });
  await page.addInitScript(probe);
  const cdp = await ctx.newCDPSession(page);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: CPU });
  await page.goto(FILE + hash);
  return { page, cdp };
}
/* Kör act i sidan och mäter tills done är sann. Stoppen hinner rapporteras under pausen efteråt. */
const timed = async (page, act, done, arg) => {
  const r = await page.evaluate(async ([a, d, x]) => {
    const start = performance.now(), run = f => (0, eval)('(' + f + ')');
    run(a)(x);
    const ms = await window.__m.until(() => run(d)(x), start);
    return { start, ms };
  }, [String(act), String(done), arg]);
  await page.waitForTimeout(250);
  return { ms: r.ms, stop: await page.evaluate(s => window.__m.stop(s), r.start) };
};
const rows = new Map();
const note = (name, r) => { if (!rows.has(name)) rows.set(name, []); rows.get(name).push(r); };
const median = a => a.slice().sort((x, y) => x - y)[Math.floor(a.length / 2)];

/* En hel telefon: tomt bibliotek utan exempeldata. */
const phone = () => browser.newContext({ locale: 'sv-SE', viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, reducedMotion: 'reduce' });
/* Lägger manualer direkt i webbläsarens lagring, i samma form som appen sparar dem. */
const seed = (page, list) => page.evaluate(async docs => {
  const db = await new Promise((res, rej) => { const r = indexedDB.open('lotsa', 1); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
  const tx = db.transaction('docs', 'readwrite'), st = tx.objectStore('docs');
  for (const [k, v] of docs) st.put(v, k);
  await new Promise((res, rej) => { tx.oncomplete = res; tx.onerror = () => rej(tx.error); });
  db.close();
}, list);
const docsFor = (id, name, pages, at) => {
  const texts = pages.map((l, i) => ({ n: i + 1, text: l.join('\n') })), parts = [];
  for (let i = 0; i < texts.length; i += 60) parts.push(texts.slice(i, i + 60));
  return [[`devices/${id}`, { name, manufacturer: 'Testbolaget', model: name, category: 'other', dept: 'IVA', inventoryNo: '', contacts: {}, createdAt: at }],
    [`manuals/m-${id}`, { deviceId: id, title: name, fileName: name + '.pdf', version: 'Rev C', issued: '2026-03-02', lang: 'sv', pageCount: texts.length, textPages: texts.length, ocrPages: 0, chars: 0, uploadedAt: at, bundled: false, alarms: {}, card: null, history: [] }],
    ...parts.map((p, i) => [`manuals/m-${id}/parts/${at}-${i}`, { rev: at, i, pages: p }])];
};

for (let round = 0; round < ROUNDS; round++) {
  for (const n of SIZES) {
    const pages = bigManual(n), pdf = join(DIR, `Testpump B5 ${n}.pdf`), next = join(DIR, `Testpump B5 ${n} Rev D.pdf`), size = ` (${n} sidor)`;
    if (!existsSync(pdf)) {
      writeFileSync(pdf, (await pdfFile('', pages, { dense: true })).buffer);
      writeFileSync(next, (await pdfFile('', [pages[0].map(l => l.replace('Rev C', 'Rev D')), ...pages.slice(1)], { dense: true })).buffer);
    }
    /* 1. Läsa in, utan att röra appen. Sedan spara. */
    let ctx = await phone(), { page } = await open(ctx, '#uppladdning');
    await page.waitForSelector('#bFile', { state: 'attached' });
    const ready = () => !!document.querySelector('.bcard .bform:not([hidden])') && !document.querySelector('.bcard .typing');
    const t0 = await page.evaluate(() => performance.now());
    await page.setInputFiles('#bFile', pdf);
    const read = await page.evaluate(([d, s]) => window.__m.until((0, eval)('(' + d + ')'), s), [String(ready), t0]);
    await page.waitForTimeout(250);
    note('Läsa in en PDF' + size, { ms: read, stop: await page.evaluate(s => window.__m.stop(s), t0) });
    await page.fill('.bcard [name="dept"]', 'IVA');
    await page.waitForTimeout(250);
    await page.evaluate(() => document.querySelector('[data-act="batchSave"]').click());
    await page.waitForSelector('[data-x="yes"]');
    note('Spara manualen' + size, await timed(page, () => document.querySelector('[data-x="yes"]').click(), () => document.querySelector('.bcard .b-ok') && /Sparad/.test(document.querySelector('.bcard .b-ok').textContent)));
    /* En ny version med samma larmkoder. De jämförs med koderna i manualen som ersätts. */
    await page.setInputFiles('#bFile', next);
    await page.waitForSelector('.bcard .typing');
    await page.waitForFunction(() => document.querySelector('.bcard .bform:not([hidden])') && !document.querySelector('.bcard .typing'));
    await page.waitForTimeout(250);
    note('Jämföra larmkoder med förra versionen' + size, await timed(page, () => { for (const re of [/Välj enhet/, /Testpump/]) { const s = document.querySelector('[data-change="batchTarget"]'); s.value = [...s.options].find(o => re.test(o.textContent)).value; s.dispatchEvent(new Event('change', { bubbles: true })); } }, () => /Larmkoderna är oförändrade/.test(document.querySelector('.bcard').textContent)));
    await ctx.close();

    /* 2. Läsa in medan någon använder appen: byter sida, söker och slår upp en larmkod. */
    ctx = await phone(); ({ page } = await open(ctx, '#uppladdning'));
    await page.waitForSelector('#bFile', { state: 'attached' });
    const t1 = await page.evaluate(() => performance.now());
    await page.setInputFiles('#bFile', pdf);
    await page.waitForSelector('.bcard .typing');
    let taps = 0;
    const busy = () => page.evaluate(() => { const c = document.querySelector('#toasts'); return !/Manualerna är lästa/.test(c ? c.textContent : ''); });
    for (const hash of ['enheter', 'larm', 'fraga', 'enheter', 'larm', 'fraga', 'enheter', 'larm']) {
      if (!(await busy())) break;
      await page.locator(`#tabbar [href="#${hash}"]`).tap(); taps++;
      await page.waitForTimeout(150);
      if (hash === 'larm') { await page.locator('#alCode').tap(); await page.keyboard.type('E-23', { delay: 60 }); await page.keyboard.press('Enter'); taps += 2; await page.waitForTimeout(200); }
      if (hash === 'enheter') { await page.locator('#devSearch').tap(); await page.keyboard.type('pump', { delay: 60 }); taps += 5; }
    }
    await page.waitForTimeout(250);
    const inp = await page.evaluate(s => window.__m.taps.filter(x => x[0] > s).map(x => x[1]), t1);
    note('Trycka i appen under inläsningen' + size, { ms: Math.max(0, ...inp), stop: await page.evaluate(s => window.__m.stop(s), t1), taps });
    await ctx.close();

    /* 3. Ett sparat bibliotek: starta appen och sök. */
    ctx = await phone(); ({ page } = await open(ctx, '#hem'));
    await page.waitForFunction(() => !document.querySelector('#view > .skel'));
    await seed(page, docsFor('b5', 'Testpump B5', pages, 1767225600000));
    await page.close();
    ({ page } = await open(ctx, '#enhet-b5'));
    const start = await page.evaluate(() => window.__m.until(() => !!document.querySelector('#devPanel .composer'), 0));
    await page.waitForTimeout(1500); /* det som görs i bakgrunden när enheten öppnas hinner bli klart */
    note('Starta appen på enhetens sida' + size, { ms: start, stop: await page.evaluate(() => window.__m.stop(0)) });
    const ask = q => { const t = document.querySelector('.composer textarea'); t.value = q; t.form.requestSubmit(); };
    const answered = () => { const a = [...document.querySelectorAll('.chat-log .msg-a')].pop(); return a && !a.querySelector('.typing') && !document.querySelector('.chat-log .typing') && a.querySelector('.fallback-hit'); };
    const waitFor = n => (0, eval)(`() => document.querySelectorAll('.chat-log .msg-a').length === ${n} && (${answered})()`);
    note('Första frågan' + size, await timed(page, ask, waitFor(1), 'Hur ofta byts partikelfiltret i kylfläkten?'));
    note('Nästa fråga' + size, await timed(page, ask, waitFor(2), 'Vad gör jag om batterimodulen inte svarar?'));
    note('Fråga på engelska' + size, await timed(page, ask, waitFor(3), 'How often is the particle filter in the cooling fan changed?'));
    await page.evaluate(() => document.querySelector('[data-tab="manual"]').click());
    note('Söka i manualen, per ändring' + size, await timed(page, q => { const i = document.querySelector('[data-input="manualSearch"]'); i.value = q; i.dispatchEvent(new Event('input', { bubbles: true })); }, () => /1 sida med träff/.test(document.querySelector('[id^="msOut"]').textContent), 'Partikelfiltret i kylfläkten'));
    note('Öppna sidan i manualen' + size, await timed(page, () => document.querySelector('[id^="msOut"] .fallback-hit').click(), () => !!document.querySelector('.drawer .paper')));
    if (!(await page.locator('.drawer .paper').textContent()).includes(UNIK.split(' ').slice(0, 3).join(' '))) throw new Error('Fel sida öppnades');
    await ctx.close();

    /* 4. Första frågan direkt när sidan har öppnats, innan något har hunnit förberedas. */
    ctx = await phone(); ({ page } = await open(ctx, '#hem'));
    await page.waitForFunction(() => !document.querySelector('#view > .skel'));
    await seed(page, docsFor('b5', 'Testpump B5', pages, 1767225600000));
    await page.close();
    ({ page } = await open(ctx, '#enhet-b5'));
    await page.waitForFunction(() => document.querySelector('#devPanel .composer'));
    note('Första frågan, direkt efter start' + size, await timed(page, ask, waitFor(1), 'Hur ofta byts partikelfiltret i kylfläkten?'));

    /* 5. Samma sak med AI. Appen väljer ut texten som ska skickas. Här finns inget nät, så den visar sökträffarna i
       stället för ett svar, och det är då tiden slutar. */
    await page.evaluate(() => localStorage.setItem('lotsa:apiKey', 'sk-ant-matning'));
    await page.close();
    ({ page } = await open(ctx, '#enhet-b5'));
    await page.waitForFunction(() => document.querySelector('#devPanel .composer'));
    note('Första frågan med AI, tills den skickas' + size, await timed(page, ask, () => /AI-biblioteket kunde inte laddas/.test(document.querySelector('.chat-log').textContent), 'Hur ofta byts partikelfiltret i kylfläkten?'));
    await ctx.close();
  }

  /* 6. Ett bibliotek med 40 stora manualer. */
  const ctx = await phone(), first = await open(ctx, '#hem'), all = ' (40 manualer, 12 000 sidor)';
  await first.page.waitForFunction(() => !document.querySelector('#view > .skel'));
  for (let i = 0; i < 40; i++) await seed(first.page, docsFor('b' + i, 'Testpump B' + i, bigManual(300, 'Testpump B' + i), 1767225600000 + i));
  await first.page.close();
  const { page, cdp } = await open(ctx, '#larm'), memory = async () => { await cdp.send('HeapProfiler.collectGarbage'); return (await cdp.send('Performance.getMetrics')).metrics.find(x => x.name === 'JSHeapUsedSize').value / 1048576; };
  const start = await page.evaluate(() => window.__m.until(() => document.querySelectorAll('#alScope option').length > 40, 0));
  await page.waitForTimeout(400);
  await cdp.send('Performance.enable');
  note('Starta appen' + all, { ms: start, stop: await page.evaluate(() => window.__m.stop(0)), mb: await memory() });
  note('Slå upp en larmkod i alla' + all, await timed(page, c => { const i = document.querySelector('#alCode'); i.value = c; i.form.requestSubmit(); }, () => { const o = document.querySelector('#alOut'); return o && !o.querySelector('.typing') && o.querySelector('.fallback-hit, .a-status'); }, 'E-23'));
  await page.evaluate(() => { location.hash = '#fraga'; });
  await page.waitForSelector('.composer textarea');
  const ask = q => { const t = document.querySelector('.composer textarea'); t.value = q; t.form.requestSubmit(); };
  const done = k => (0, eval)(`() => { const a = [...document.querySelectorAll('.chat-log .msg-a')]; return a.length === ${k} && !document.querySelector('.chat-log .typing') && a[a.length - 1].querySelector('.fallback-hit'); }`);
  const r = await timed(page, ask, done(1), 'Hur ofta byts partikelfiltret i kylfläkten?');
  note('Första frågan till alla' + all, { ...r, mb: await memory() });
  note('Nästa fråga till alla' + all, await timed(page, ask, done(2), 'Vad gör jag om batterimodulen inte svarar?'));
  note('Fråga på engelska till alla' + all, await timed(page, ask, done(3), 'How often is the particle filter in the cooling fan changed?'));
  await ctx.close();
}
await browser.close();
rmSync(DIR, { recursive: true });

const out = [...rows].map(([name, list]) => ({ name, ms: median(list.map(x => x.ms)), stop: median(list.map(x => x.stop)), mb: list[0].mb ? median(list.map(x => x.mb)) : 0 }));
const w = Math.max(...out.map(x => x.name.length));
console.log(`Telefon med ${CPU} gånger långsammare processor, median av ${ROUNDS}.\n`);
console.log('Mätning'.padEnd(w), '   Tid (ms)  Stopp (ms)');
for (const x of out) console.log(x.name.padEnd(w), String(Math.round(x.ms)).padStart(11), String(Math.round(x.stop)).padStart(11), x.mb ? `   ${x.mb.toFixed(0)} MB minne` : '');
if (process.env.SPARA) writeFileSync(process.env.SPARA, JSON.stringify(out, null, 1));

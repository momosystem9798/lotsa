/* ===== Cleamu: uppladdning, OCR, QR-koder och utskrifter ===== */
const LIBS = {
  pdf: ['https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js', 'https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.min.js'],
  pdfWorker: ['https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js', 'https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.worker.min.js'],
  jspdf: ['https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js', 'https://cdn.jsdelivr.net/npm/jspdf@2.5.1/dist/jspdf.umd.min.js'],
  qr: ['https://cdnjs.cloudflare.com/ajax/libs/qrcode-generator/1.4.4/qrcode.min.js', 'https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.js'],
  jsqr: ['https://cdn.jsdelivr.net/npm/jsqr@1.4.0/dist/jsQR.js', 'https://cdnjs.cloudflare.com/ajax/libs/jsQR/1.4.0/jsQR.min.js']
};
async function loadLib(name) {
  let i = 0;
  for (const src of LIBS[name]) {
    try { await loadScript(src); return i; } catch (e) { i++; }
  }
  throw new Error('Biblioteket ' + name + ' kunde inte laddas');
}

/* ----- PDF till text ----- */
async function loadPdfJs() {
  const i = await loadLib('pdf').catch(() => { throw fileErr('lib'); });
  const lib = window.pdfjsLib;
  if (!lib) throw fileErr('lib');
  lib.GlobalWorkerOptions.workerSrc = LIBS.pdfWorker[Math.min(i, 1)];
  return lib;
}
function textFromItems(items) {
  let out = '', lastY = null;
  for (const it of items) {
    if (typeof it.str !== 'string') continue;
    const y = it.transform ? it.transform[5] : null;
    if (lastY !== null && y !== null && Math.abs(y - lastY) > 2 && !out.endsWith('\n')) out += '\n';
    out += it.str;
    if (it.hasEOL) { out += '\n'; lastY = null; } else if (y !== null) lastY = y;
  }
  return out.replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').replace(/[ \t]{2,}/g, ' ').trim();
}
/* Väntar på p, men högst ms och inte längre än tills personen avbryter. En skadad fil kan få tolkningen att hänga sig.
   Tiden räknas en sekund i taget medan sidan är igång. En telefon som har legat låst en stund ger annars upp direkt när
   den väcks. */
function within(p, ms, signal) {
  return new Promise((res, rej) => {
    let left = ms;
    const end = fn => v => { clearInterval(timer); if (signal) signal.removeEventListener('abort', stop); fn(v); };
    const stop = () => end(rej)({ code: 'cancelled' }), timer = setInterval(() => { left -= 1000; if (left <= 0) end(rej)(fileErr('slow')); }, Math.min(1000, ms));
    p.then(end(res), end(rej)); /* alltid, även när det redan är avbrutet: annars blir ett senare fel i p ohanterat */
    if (signal && signal.aborted) stop(); else if (signal) signal.addEventListener('abort', stop);
  });
}
/* Öppnar PDF:en i en bakgrundstråd. Svarar den inte körs tolkningen i sidans egen tråd i stället. Har tråden klarat en
   annan fil är det den här filen som är felet. Då stoppas den, annars skulle den kunna låsa hela sidan.
   Innehållet flyttas till tråden i stället för att kopieras, så filen läses på nytt om den måste öppnas igen. */
let pdfMainThread = false, pdfWorkerOk = false;
async function openPdfDoc(lib, file, signal) {
  const open = async () => lib.getDocument({ data: new Uint8Array(await file.arrayBuffer()), isEvalSupported: false });
  if (!pdfMainThread && !window.pdfjsWorker) {
    const task = await open();
    try {
      const doc = await within(task.promise, pdfWorkerOk ? 60000 : 15000, signal);
      pdfWorkerOk = true;
      return doc;
    } catch (e) {
      if (e && /Password|InvalidPDF|MissingPDF/.test(e.name || '')) { pdfWorkerOk = true; throw e; }
      task.destroy().catch(() => { /* redan avslutad */ });
      if (pdfWorkerOk || (e && e.code === 'cancelled')) throw e;
      pdfMainThread = true;
      await loadScript(lib.GlobalWorkerOptions.workerSrc).catch(() => { throw fileErr('lib'); });
    }
  }
  return (await open()).promise;
}
/* Några sidor begärs i förväg, så att bakgrundstråden alltid har något att göra. Sidorna tas emot i ordning.
   En sida som inte går att läsa blir tom och räknas upp i bad, så att resten av manualen går att använda. */
const PAGES_AHEAD = 4;
async function extractPdf(file, onProgress, signal) {
  const doc = await openPdfDoc(await loadPdfJs(), file, signal), pages = [], bad = [], queue = [];
  const read = async n => { const page = await doc.getPage(n), t = await page.getTextContent(); page.cleanup(); return t.items; };
  try {
    for (let i = 1; i <= doc.numPages; i++) {
      for (let n = i + queue.length; n <= doc.numPages && queue.length < PAGES_AHEAD; n++) { const p = read(n); p.catch(() => { /* visas när sidan står på tur */ }); queue.push(p); }
      let text = '';
      try { text = textFromItems(await within(queue.shift(), 60000, signal)); }
      catch (e) {
        if (e && (e.code === 'cancelled' || e.code === 'slow')) throw e;
        console.warn('PDF-sida', i, e); bad.push(i);
      }
      pages.push({ n: i, text });
      onProgress(i, doc.numPages);
      await breathe();
    }
    if (bad.length && bad.length === pages.length) throw fileErr('damaged');
  } catch (e) { doc.destroy(); throw e; }
  return { doc, pages, bad };
}
/* En bild av sidan till OCR. Som utskrift (print), eftersom pdf.js annars väntar på att skärmen ritas om mellan stegen. I en
   flik som inte syns händer det aldrig, och då skulle tolkningen stanna när någon byter flik. */
async function renderPageBlob(doc, n) {
  const page = await doc.getPage(n), v1 = page.getViewport({ scale: 1 });
  const scale = Math.min(3, Math.sqrt(1500000 / (v1.width * v1.height)));
  const vp = page.getViewport({ scale }), c = document.createElement('canvas');
  c.width = Math.round(vp.width); c.height = Math.round(vp.height);
  const task = page.render({ canvasContext: c.getContext('2d'), viewport: vp, intent: 'print' });
  task.onContinue = go => { breathe().then(go); };
  await task.promise;
  const blob = await new Promise(r => c.toBlob(r, 'image/jpeg', 0.85));
  c.width = c.height = 0;
  return blob;
}
function splitText(text) {
  const chunks = text.includes('\f') ? text.split('\f') : [];
  if (!chunks.length) {
    let cur = '';
    for (const para of text.replace(/\r/g, '').split(/\n{2,}/)) {
      if (cur.length + para.length > 2800 && cur) { chunks.push(cur); cur = ''; }
      cur += (cur ? '\n\n' : '') + para;
    }
    if (cur) chunks.push(cur);
  }
  return chunks.map((t, i) => ({ n: i + 1, text: t.trim() })).filter(p => p.text);
}
/* Utgivningsdatumet står oftast som 2025-06-01 eller 2025-06, men också som 12 mars 2024 eller March 2024. Saknas dagen
   används den första. Dagen står på samma rad som månaden, annars blir "Version 1.4" och "March 2024" den 4 mars.
   Ett datum som ligger framåt i tiden är inte utgivningsdatumet. */
const MONTH_NAMES = /(?:(?<![\w.,/-])(\d{1,2})\.?[^\S\n]+)?\b(jan(?:uari|uary)?|feb(?:ruari|ruary)?|mars|march|mar|april|apr|maj|may|juni|june|jun|juli|july|jul|augusti|august|aug|september|sept|sep|oktober|october|okt|oct|november|nov|december|dec)\.?,?\s+(?:(\d{1,2}),?\s+)?(20\d{2})\b/gi;
function guessIssued(t) {
  const day = d => (d >= 1 && d <= 31 ? pad(d) : '01');
  const iso = [...t.matchAll(/\b(20\d{2})[-/.](0[1-9]|1[0-2])(?:[-/.](0[1-9]|[12]\d|3[01]))?\b/g)].map(m => `${m[1]}-${m[2]}-${m[3] || '01'}`);
  const named = [...t.matchAll(MONTH_NAMES)].map(m => `${m[4]}-${pad(1 + ['jan', 'feb', 'mar', 'apr', 'ma', 'jun', 'jul', 'aug', 'sep', 'o', 'nov', 'dec'].findIndex(k => m[2].toLowerCase().startsWith(k)))}-${day(Number(m[1] || m[3]))}`);
  return [...iso, ...named].find(d => d <= dayKey() && new Date(d + 'T12:00:00').getDate() === Number(d.slice(8))) || '';
}
/* Versionen skrivs på många sätt: Rev D, Revision 3.2, Version: 2.1, Utgåva 2. Efter ordet ska det stå en siffra eller en
   eller två stora bokstäver. Annars räknas ord som Review och "revision av" som en version. Versionen på apparatens
   programvara är inte manualens version. */
const VERSION_RE = /(?<![\p{L}\d])(rev(?:ision)?|ver(?:sion)?|utgåva|edition|issue)(\s*[.:]\s*|\s+)?([\p{L}\d][\p{L}\d.-]{0,9})/giu;
function findVersion(t) {
  for (const m of t.matchAll(VERSION_RE)) {
    const mark = m[3].replace(/[.-]+$/, ''), rev = /^rev$/i.test(m[1]);
    if (!/\d/.test(mark) && !(/^[A-Z]{1,2}$/.test(mark) && (m[2] || rev) && !/^(AV|OF|NO|NR|IN|IS|TO)$/.test(mark))) continue;
    if (!m[2] && !rev && !/^\d/.test(mark)) continue;
    if (/(?:software|firmware|mjukvaru?a?|program\p{L}*)[\s:-]*$/iu.test(t.slice(Math.max(0, m.index - 24), m.index))) continue;
    return m[1] + (m[2] ? m[2].replace(/\s*:\s*/, ' ').replace(/\s+/g, ' ') : '') + mark;
  }
  return '';
}
function guessVersion(pages) {
  const t = pages.slice(0, 3).map(p => p.text).join('\n') + '\n' + (pages.length ? pages[pages.length - 1].text : '');
  return { version: findVersion(t), issued: guessIssued(t) };
}
const isBlank = p => p.text.replace(/\s/g, '').length < 40;
const blankPages = pages => pages.filter(isBlank).map(p => p.n);

/* ----- En vald fil blir en manual -----
   Guiden nedan tar en fil, och sidan för flera manualer (16-batch.js) tar många. Båda använder samma steg: läsa filen,
   tolka skannade sidor, jämföra larmkoder, fylla i uppgifter och spara. */
const FILE_TYPES = '.pdf,.txt,application/pdf,text/plain';
const fileErr = code => Object.assign(new Error(code), { code });
/* Varje fel säger vad personen kan göra. */
const FILE_FAIL = textMap('upload.fail', ['type', 'pnr', 'empty', 'password', 'damaged', 'slow', 'gone', 'lib', 'read']);
function fileCode(e) {
  const name = (e && e.name) || '';
  if (e && FILE_FAIL[e.code]) return e.code;
  return /Password/.test(name) ? 'password' : /InvalidPDF|MissingPDF/.test(name) ? 'damaged' : /NotReadable|NotFound/.test(name) ? 'gone' : 'read';
}
const fileFail = e => (e && e.code === 'cancelled' ? '' : FILE_FAIL[fileCode(e)]);
/* En bruksanvisning ska inte innehålla patientuppgifter. Allt som ser ut som ett personnummer tas bort ur texten innan
   den kan skickas till AI:n eller sparas. Svarar med sidorna det gällde, så att personen får veta det. */
async function maskPages(pages) {
  const hit = [];
  for (const p of pages) { const r = maskPNR(p.text, T('upload.maskMark')); if (r.count) { p.text = r.text; hit.push(p.n); } await breathe(); }
  return hit;
}
/* Läser en PDF eller en textfil till sidor. doc är den öppna PDF:en, som OCR behöver. Den som anropar stänger den. */
async function readManualFile(file, onProgress, signal) {
  const plain = /\.txt$/i.test(file.name) || file.type === 'text/plain';
  if (!plain && !/\.pdf$/i.test(file.name) && !/pdf/.test(file.type) && /\.\w{2,5}$/.test(file.name)) throw fileErr('type');
  if (!file.size) throw fileErr('empty');
  const { doc, pages, bad } = plain ? { doc: null, pages: splitText(await file.text()), bad: [] } : await extractPdf(file, onProgress, signal);
  if (!pages.length) { if (doc) doc.destroy(); throw fileErr('empty'); }
  const masked = await maskPages(pages);
  if (signal && signal.aborted) { if (doc) doc.destroy(); throw { code: 'cancelled' }; }
  return { doc, pages, bad, masked, scanned: doc ? blankPages(pages) : [], lang: detectLang(pages.map(p => p.text).join(' ')), ...guessVersion(pages) };
}
/* Startar läsningen och svarar med ett jobb: ctl avbryter den och p är resultatet. say(andel, text) visar förloppet och
   kan bytas under tiden, och last är det senaste som visades. Därför kan guiden lämna över läsningen till sidan för flera
   manualer utan att börja om. Förloppet visas högst tio gånger i sekunden. Att rita det för varje sida tar mer kraft än
   att läsa sidan. */
function startRead(file, say, ctl = new AbortController()) {
  const job = { ctl, say, last: null };
  let at = 0;
  job.p = readManualFile(file, (i, n) => {
    if (i < n && Math.abs(Date.now() - at) < 100) return;
    at = Date.now();
    job.last = [i / n, T('upload.reading', { i: nf(i), n })];
    job.say(...job.last);
  }, ctl.signal);
  return job;
}
/* Vad som skiljer larmkoderna i den nya texten från dem i den nuvarande manualen. Svaret sparas i versionshistoriken
   och i händelseloggen, så det är en tx(…) och visas med txText. */
async function codeDiff(oldM, pages) {
  const before = await pagesOf(oldM);
  if (!before.length) return tx('log.ev.codesUnread');
  const was = extractCodes(before), now = extractCodes(pages);
  const a = new Set([...was, ...Object.keys(oldM.alarms || {}).filter(k => !(oldM.alarms[k] || {}).range)].map(canonCode)), b = new Set(now.map(canonCode));
  const shown = new Map(now.concat(was).map(c => [canonCode(c), c])), only = (x, y) => [...x].filter(c => !y.has(c)).map(c => shown.get(c) || c).join(', ');
  const added = only(b, a), gone = only(a, b);
  if (!a.size && !b.size) return tx('log.ev.codesNone');
  return !added && !gone ? tx('log.ev.codesSame') : tx('log.ev.codesDiff', { added: added || tx('log.ev.noCodes'), gone: gone || tx('log.ev.noCodes') });
}
/* Fyller i tomma fält med det som AI:n läste ur manualen. Det personen har skrivit ändras aldrig. */
function fillMeta(x, r, withDevice) {
  const str = v => (typeof v === 'string' ? v.trim() : '');
  if (withDevice) {
    x.name = x.name || str(r.namn); x.manufacturer = x.manufacturer || str(r.tillverkare); x.model = x.model || str(r.modell);
    if (CATS[r.kategori] && x.category === 'other') x.category = r.kategori;
  }
  x.version = x.version || str(r.version);
  if (!x.issued && /^\d{4}-\d{2}-\d{2}$/.test(str(r.utgiven))) x.issued = str(r.utgiven);
}

/* Manualens språk. Manualens text visas alltid på det språket och översätts aldrig. */
const langOptions = () => [['sv', T('upload.langs.sv')], ['en', T('upload.langs.en')], ['', T('upload.langs.other')]];

/* Besked om manualens text. Samma i guiden som på sidan för flera manualer. btn gör knappen för OCR av en text. */
const pagesList = ns => T('upload.pageList', { n: ns.length, list: ns.length > 12 ? T('upload.pagesMore', { list: ns.slice(0, 12).join(', ') }) : ns.join(', ') });
const maskedNote = ns => (ns.length ? html`<div class="notice crit">${icon('shield')}<div><strong>${T('upload.maskedTitle')}</strong>${T('upload.masked', { pages: pagesList(ns), mark: T('upload.maskMark') })}</div></div>` : '');
const badNote = ns => (ns.length ? html`<div class="notice warn">${icon('warn')}<div><strong>${T('upload.badTitle', { n: ns.length })}</strong>${T('upload.bad', { pages: pagesList(ns) })}</div></div>` : '');
const ocrInfo = () => (localAi() ? T('upload.ocrLocal') : aiReady() ? T(STANDALONE ? 'upload.ocrByKey' : 'upload.ocrByClaude') : T('upload.ocrNeedsAi', { why: aiWhy() }));
const scannedNote = (ns, btn) => (ns.length ? html`<div class="notice warn">${icon('info')}<div><strong>${T('upload.scannedTitle', { n: ns.length })}</strong>${T('upload.scanned', { n: ns.length })} ${ocrInfo()}
            ${aiReady() && !localAi() ? html`<br>${btn(T(ns.length > OCR_MAX ? 'upload.ocrSome' : 'upload.ocrAll', { n: Math.min(OCR_MAX, ns.length) }))}` : ''}</div></div>` : '');

/* ----- OCR: skannade sidor tolkas av AI:n, högst OCR_MAX åt gången ----- */
const OCR_MAX = 30;
/* Fel som gäller sidan och inte tjänsten. Då går tolkningen vidare till nästa sida. */
const OCR_PAGE_CODES = ['refused', 'invalid_json', 'empty_completion', 'image_rejected', 'prompt_too_large'];
/* Skriver in texten i pages. Sidorna som hinner tolkas är kvar även om något går fel. Svarar med ett fel att visa med
   txText, eller en tom text om allt gick bra eller om personen avbröt. */
async function ocrInto(pages, doc, nums, onStep, signal) {
  if (!aiReady()) return aiWhy;
  const lim = await S.caps.sample.limits().catch(() => null), per = lim && lim.images ? Math.max(1, Math.min(2, lim.images.maxCount || 1)) : 0;
  if (!per) return () => T('upload.noImages');
  const lost = [];
  let done = 0, why = '', kept = false;
  try {
    for (let i = 0; i < nums.length; i += per) {
      const some = nums.slice(i, i + per), shots = [];
      onStep(done / nums.length, T('upload.ocrStep', { n: some.length, pages: listText(some), done, total: nums.length }));
      for (const n of some) {
        try { shots.push([n, await within(renderPageBlob(doc, n), 60000, signal)]); }
        catch (e) { if (e && e.code === 'cancelled') throw e; console.warn('OCR, sida', n, e); lost.push(n); }
      }
      try {
        const out = shots.length ? await ocrPages(shots.map(x => x[1]), shots.map(x => x[0]), signal) : [];
        out.forEach(o => { const p = pages.find(x => x.n === o.n); if (p && o.text) { p.text = o.text; p.ocr = true; } });
      } catch (e) { if (!OCR_PAGE_CODES.includes(e && e.code)) throw e; console.warn('OCR:', e); lost.push(...shots.map(x => x[0])); }
      done += some.length;
    }
  } catch (e) { why = aiFail(e); kept = !!why && done > lost.length; console.warn('OCR:', e); }
  const say = [lost.length && (() => T('upload.ocrLost', { n: lost.length, list: lost.join(', ') })), why, kept && (() => T('upload.ocrKept'))].filter(Boolean);
  return say.length ? say : '';
}

/* ----- Spara ----- */
/* Sidorna som sparas: de som har någon text. */
const textOnly = pages => pages.filter(p => p.text.trim()).map(p => ({ n: p.n, text: p.text, ...(p.ocr ? { ocr: true } : {}) }));
/* Sparar manualen för enheten dev och för enheterna i also, som ska ha samma manual (19-share.js). Saknas dev skapas en ny
   enhet av uppgifterna i x. pages är alla sidor, även de utan text. Finns manualen redan i appen kopplas enheterna till
   den, och ingen kopia sparas.
   Texten skrivs först, sedan manualen och sist kopplingarna. En halv manual syns därför aldrig, och varje enhet har hela
   tiden antingen den gamla eller den nya. Går något fel tas det som hann sparas bort igen. Då finns ingen tom enhet kvar,
   och nästa försök skapar ingen dubblett.
   Svarar med antalet kompetensintyg som slutade gälla (lost) och kurser som behöver göras om (courses). */
async function saveManual({ dev, also = [], x, fileName, pages: all }) {
  const now = Date.now(), devs = [dev, ...also].filter(Boolean), deviceId = dev ? dev.id : slug(x.name) + '-' + uid().slice(0, 4);
  const addDevice = link => store.set(`devices/${deviceId}`, { name: x.name, manufacturer: x.manufacturer, model: x.model, category: x.category, dept: x.dept, inventoryNo: x.inventoryNo, contacts: {}, createdAt: now, ...(link ? { manualId: link } : {}) });
  const same = savedAs(await findSaved(all, dev), x), change = same ? devs.filter(d => manualFor(d) !== same) : devs;
  /* Kompetensintygen hör till den gamla uppladdningen och slutar gälla nu. Räknas innan något ändras. */
  const lost = certsLostBy(change), courses = coursesLostBy(change, same);
  if (same) {
    const names = namesOf([...(dev ? [] : [x]), ...change]);
    if ((same.lang || '') !== x.lang) await store.update(`manuals/${same.id}`, { lang: x.lang });
    if (!dev) await addDevice(linkId(same.id));
    try { await linkManual(same, change); }
    catch (e) { if (!dev) await store.del(`devices/${deviceId}`).catch(e2 => console.warn('Städning efter fel:', e2)); throw e; }
    if (names) audit('manual', deviceId, [tx('log.ev.linked', { version: x.version, list: names }), ...lostNote(courses, lost)]);
    return { deviceId, lost, courses, same: true };
  }
  const pages = textOnly(all), ocr = pages.filter(p => p.ocr).length, cur = manualFor(dev), olds = manualsOn(devs);
  const history = await historyOf(olds, all, now), { id, over, home, link, move, gone } = placeFor(devs, deviceId);
  const path = `manuals/${id}`, was = over ? mergedColl('manuals').get(id) : null, undo = [];
  try {
    undo.push(async () => { for (const [k, p] of await store.list(path + '/parts')) if (p.rev === now) await store.del(`${path}/parts/${k}`); });
    await writeParts(id, pages, now);
    if (!dev) { undo.push(() => store.del(`devices/${deviceId}`)); await addDevice(home === deviceId ? '' : link); }
    await store.set(path, { deviceId: home, title: fileName.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' '), fileName, version: x.version, issued: x.issued, lang: x.lang || '', pageCount: all.length, textPages: pages.length, ocrPages: ocr, chars: sum(pages.map(p => p.text.length)), uploadedAt: now, bundled: false, alarms: {}, card: null, history });
    undo.push(() => (was ? store.set(path, was) : store.del(path)));
    for (const d of move) {
      await store.update(`devices/${d.id}`, { manualId: link });
      undo.push(() => store.update(`devices/${d.id}`, { manualId: d.manualId || '' }));
    }
  } catch (e) {
    /* Baklänges, och bara fram till nästa fel. Då pekar ingen enhet på en manual utan text. */
    try { for (const back of undo.reverse()) await back(); } catch (e2) { console.warn('Städning efter fel:', e2); }
    throw e;
  }
  /* Allt är sparat. De gamla texterna används inte längre, så det gör inget om de inte går att ta bort nu. */
  try {
    await deleteParts(id, now);
    for (const m of gone) await removeManual(m);
  } catch (e) { console.warn('Gammal manualtext:', e); }
  forgetText(id);
  audit('manual', deviceId, [cur ? tx('log.ev.verNew', { version: x.version, old: cur.version || tx('ui.earlierVer') }) : tx(ocr ? 'log.ev.uploadedOcr' : 'log.ev.uploaded', { version: x.version, n: all.length, ocr }),
    also.length && tx('log.ev.alsoFor', { list: namesOf(also) }), cur && history[0].note, olds.length && tx('log.ev.reset'), ...lostNote(courses, lost)]);
  return { deviceId, lost, courses };
}
const saveFail = e => T(e && e.code === 'quota_exceeded' ? 'upload.full' : 'upload.notSaved');

/* ----- Guiden Lägg till enhet / Ny manualversion ----- */
ACT.upload = el => openUpload(el.dataset.id || '');
function openUpload(deviceId) {
  if (!isAdmin()) { toast(T('upload.onlyAdmin')); return; }
  const dev = deviceId ? deviceById(deviceId) : null, oldM = dev ? manualFor(dev) : null;
  const st = { step: 1, dev, oldM, file: null, pages: null, pdf: null, scanned: [], masked: [], bad: [], busy: '', prog: 0, progText: '', err: '', ctl: null, link: null, moved: false, note: '', saved: '', pick: new Map(), likes: '', savedId: '', closed: false,
    meta: { name: '', manufacturer: '', model: '', category: 'other', dept: '', inventoryNo: '', version: '', issued: '', lang: '' } };
  /* En läsning som har lämnats över till sidan för flera manualer går vidare när guiden stängs. */
  const m = modal(html`<div class="up-root"></div>`, { wide: true, onClose: () => { st.closed = true; if (st.moved && st.link) return; if (st.ctl) st.ctl.abort(); shut(); } });
  const shut = () => { if (st.pdf) st.pdf.destroy(); st.pdf = null; };
  const root = $('.up-root', m.body);
  const title = T(dev ? (oldM ? 'upload.newVersion' : 'device.uploadManual') : 'home.addDevice');
  const steps = () => html`<ol class="wsteps">${['common.manual', 'upload.stepInfo', 'upload.stepDone'].map((k, i) => html`<li ${i + 1 === st.step ? raw('class="is-on" aria-current="step"') : ''}>${T(k)}</li>`)}</ol>`;
  /* Steget står också i rubriken, för skärmläsare. Fokus hamnar på den när knappen Nästa försvinner. */
  const head = () => html`<div class="modal-h"><h2 class="h2">${title}<span class="sr">. ${T('ui.stepOf', { i: st.step, of: 3 })}</span></h2><button type="button" class="btn btn-icon btn-quiet" data-act="closeOverlay" aria-label="${T('common.close')}">${icon('x')}</button></div>`;
  const devCard = () => (dev ? html`<div class="filecard">${devIcon(dev)}<div class="grow"><strong>${dev.name}</strong><div class="small muted">${oldM ? T('upload.now', { version: verLine(oldM) }) : T('manuals.none')}</div></div></div>` : '');
  const draw = () => {
    if (st.step === 1) {
      const textN = st.pages ? st.pages.filter(p => !isBlank(p)).length : 0, chars = st.pages ? sum(st.pages.map(p => p.text.length)) : 0, ocrN = st.pages ? st.pages.filter(p => p.ocr).length : 0;
      setHTML(root, html`${head()}<div class="modal-b">${steps()}${devCard()}
        ${!st.pages && !st.busy ? html`<label class="drop" id="upDrop"><input type="file" id="upFile" accept="${FILE_TYPES}" class="sr" ${dev ? '' : 'multiple'}>${icon('upload', 'ic-xl')}<strong>${T('upload.pick')}</strong><span class="hint">${localAi() ? T('upload.dropLocal') : T('upload.drop')}</span></label>
          ${dev ? '' : html`<p class="small">${T('upload.several')} <a href="#uppladdning">${T('upload.severalLink')}</a></p>`}` : ''}
        ${st.busy ? html`<div class="stack"><div class="typing">${dots()}<span id="upProgText">${st.progText}</span><span class="sp"></span>${st.ctl ? html`<button class="btn btn-s" data-u="stop">${T('common.cancel')}</button>` : ''}</div><div class="progress" id="upProgBar" role="progressbar" aria-label="${T('batch.progress')}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${st.prog}"><i style="width:${st.prog}%"></i></div>
          <div class="rowflex"><button type="button" class="btn btn-s" data-u="later">${T('upload.later')}</button><span class="hint">${T(st.busy === 'ocr' ? 'upload.bgOcr' : 'upload.bgRead')} ${T('upload.keepOpen')}</span></div></div>` : ''}
        ${st.err ? html`<div class="notice crit">${icon('warn')}<div>${st.err}</div></div>` : ''}
        ${st.pages && !st.busy ? html`<div class="filecard">${icon('book', 'ic-l')}<div class="grow"><strong>${st.file.name}</strong><div class="small muted">${T('upload.fileInfo', { n: st.pages.length, chars: nf(chars), lang: langName(st.meta.lang) })}</div></div><button class="btn btn-s" data-u="reset">${T('upload.otherFile')}</button></div>
          ${maskedNote(st.masked)}${badNote(st.bad)}
          ${scannedNote(st.scanned, t => html`<button class="btn btn-s btn-primary" data-u="ocr">${t}</button>`)}
          ${textN ? html`<div class="notice ok">${icon('check')}<div>${T(ocrN ? 'upload.textOcr' : 'upload.text', { n: st.pages.length, some: nf(textN), ocr: nf(ocrN) })}</div></div>` : html`<div class="notice crit">${icon('warn')}<div>${T('upload.noText')}</div></div>`}
          ${manualById(st.saved) ? savedNote(manualById(st.saved), dev) : ''}` : ''}
        </div><div class="modal-f"><button type="button" class="btn" data-act="closeOverlay">${T('common.cancel')}</button><button class="btn btn-primary" data-u="next" ${st.pages && !st.busy && textN ? '' : 'disabled'}>${T('upload.next')}</button></div>`);
    } else if (st.step === 2) {
      const x = st.meta;
      setHTML(root, html`<form data-u="form">${head()}<div class="modal-b">${steps()}${devCard()}
        ${st.err ? html`<div class="notice crit">${icon('warn')}<div>${st.err}</div></div>` : ''}
        ${st.busy ? html`<div class="typing">${dots()}<span>${st.progText}</span></div>` : ''}
        ${aiReady() && !st.busy ? html`<div class="rowflex"><button type="button" class="btn btn-s" data-u="autofill">${icon('spark', 'ic-s')}${T('upload.fill')}</button><span class="hint">${T('upload.fillInfo')}</span></div>` : ''}
        <div class="formgrid">
          ${dev ? '' : html`<div class="field full"><label for="upName">${T('upload.devName')}</label><input class="input" id="upName" name="name" value="${x.name}" required maxlength="80" placeholder="${T('upload.devNamePh')}"></div>
          <div class="field"><label for="upMan">${T('common.maker')}</label><input class="input" id="upMan" name="manufacturer" value="${x.manufacturer}" maxlength="60"></div>
          <div class="field"><label for="upMod">${T('common.model')}</label><input class="input" id="upMod" name="model" value="${x.model}" maxlength="60"></div>
          <div class="field"><label for="upCat">${T('common.type')}</label><select class="select" id="upCat" name="category">${Object.entries(CATS).map(([k, v]) => html`<option value="${k}" ${x.category === k ? 'selected' : ''}>${v}</option>`)}</select></div>
          <div class="field"><label for="upDept">${T('common.dept')}</label><input class="input" id="upDept" name="dept" value="${x.dept}" list="upDepts" required maxlength="60"><datalist id="upDepts">${depts().map(v => html`<option value="${v}"></option>`)}</datalist></div>
          <div class="field full"><label for="upInv">${T('device.assetNo')}</label><input class="input" id="upInv" name="inventoryNo" value="${x.inventoryNo}" maxlength="40"></div>`}
          <div class="field"><label for="upVer">${T('edit.version')}</label><input class="input" id="upVer" name="version" value="${x.version}" required maxlength="40" placeholder="${T('upload.versionPh')}"></div>
          <div class="field"><label for="upIss">${T('upload.issued')}</label><input class="input" id="upIss" name="issued" type="date" value="${x.issued}" required max="${dayKey()}"></div>
          <div class="field"><label for="upLang">${T('upload.lang')}</label><select class="select" id="upLang" name="lang">${langOptions().map(([v, t]) => html`<option value="${v}" ${x.lang === v ? 'selected' : ''}>${t}</option>`)}</select><span class="hint">${T('upload.langInfo')}</span></div>
        </div>
        <div id="upNote" hidden></div><div class="stack" id="upAlso" data-picks></div>
        </div><div class="modal-f"><p class="picks-say" hidden></p><button type="button" class="btn" data-u="back">${T('common.back')}</button><button class="btn btn-primary" id="upSave" ${st.busy ? 'disabled' : ''}></button></div></form>`);
      drawAlso();
    } else {
      const d = deviceById(st.savedId), many = st.courses > 1;
      setHTML(root, html`${head()}<div class="modal-b">${steps()}
        <div class="notice ok">${icon('check')}<div><strong>${T('upload.savedTitle')}</strong>${T('upload.savedInfo', { device: andMore(d ? d.name : T('upload.theDevice'), st.n - 1), version: st.meta.version })}</div></div>
        ${st.courses || st.lost ? html`<div class="notice warn">${icon('award')}<div><strong>${many ? T('share.redo', { n: st.courses }) : T('upload.redoTitle')}</strong>${st.lost ? (st.n > 1 ? T('batch.certsLost', { n: st.lost }) : T('upload.certsLost', { n: st.lost, version: oldM.version || T('upload.lastVer') })) + ' ' : ''}${st.courses ? T('upload.redoCourse', { n: st.courses }) : T('upload.newCourse')}<br>${st.n > 1 ? html`<a class="btn btn-s" href="#kompetens" data-act="kompOpen" data-tab="kurser">${T('certs.toCourses')}</a>` : html`<a class="btn btn-s" href="#kursadmin-${st.savedId}">${T('upload.toCourse')}</a>`}</div></div>` : ''}
        <p>${T('upload.nextStep')}</p>
        <div class="rowflex"><button type="button" class="btn btn-s" data-u="twin">${icon('plus', 'ic-s')}${T('share.addLike')}</button><span class="hint">${T('share.addLikeHint')}</span></div></div>
        <div class="modal-f"><button class="btn" data-act="closeOverlay">${T('common.close')}</button><button class="btn" data-u="open" data-tab="info">${icon('qr')}${T('upload.qrLabel')}</button><button class="btn btn-primary" data-u="open" data-tab="kort">${icon('card')}${T('upload.toCard')}</button></div>`);
    }
  };
  /* Vilka enheter som får manualen, vad den ersätter och hur många den sparas för. Ändras medan man skriver och kryssar. */
  const plan = () => uploadPlan({ dev, x: st.meta, pick: st.pick, saved: st.saved });
  const drawSave = () => { const n = plan().also.length + 1; $('#upSave', root).textContent = n > 1 ? T('share.saveN', { n }) : T('upload.save'); };
  const drawAlso = () => {
    keep();
    const p = plan(), note = $('#upNote', root), likes = p.list.map(d => d.id).join();
    note.hidden = !p.same && !st.note;
    repaint(note, p.same ? savedNote(p.same, dev) : st.note ? html`<div class="notice">${icon('info')}<div><strong>${T('upload.compared', { version: oldM.version || T('upload.lastVer') })}</strong>${txText(st.note)} ${T('upload.reset')}</div></div>` : '');
    drawPicks($('#upAlso', root), { title: T('share.title'), hint: T('share.hint'), list: p.list, pick: st.pick, def: p.def, info: d => uploadInfo(d, st.meta), say: () => { const q = plan(); return effectsOf(q.change, [], q.same); }, line: $('.picks-say', root), after: drawSave });
    drawSave();
    if (likes !== st.likes && likes) announce(T('share.found', { n: p.list.length }), 700);
    st.likes = likes;
  };
  /* Finns manualen redan i appen fylls uppgifterna i som de är där, och en ny enhet får samma namn och modell som den som
     har manualen. */
  const findIt = async () => {
    st.saved = await findSaved(st.pages, dev);
    const m = manualById(st.saved), d = m && devicesOf(m)[0], x = st.meta;
    if (!m) return;
    Object.assign(x, { version: m.version || x.version, issued: m.issued || x.issued, lang: m.lang || x.lang });
    if (!dev) Object.assign(x, { name: x.name || d.name, manufacturer: x.manufacturer || d.manufacturer || '', model: x.model || d.model || '', category: x.category === 'other' ? d.category || 'other' : x.category });
  };
  const step = (k, text) => {
    st.prog = Math.round(k * 100); st.progText = text;
    const b = $('#upProgBar', root), t = $('#upProgText', root);
    if (b) { b.setAttribute('aria-valuenow', String(st.prog)); b.firstElementChild.style.width = st.prog + '%'; }
    if (t) t.textContent = text;
  };
  /* När något är klart: ritar om och läser upp rutorna som säger hur det gick. Varje rad läses som en mening. */
  const drawDone = () => { draw(); announce($$('.notice', root).flatMap(x => x.innerText.trim().split(/\s*\n\s*/)).map(s => (/[.:!?]$/.test(s) ? s : s + '.')).join(' ')); };
  const handleFile = async file => {
    if (findPNR(file.name).length) { toast(FILE_FAIL.pnr, 'crit'); return; }
    const link = startRead(file, step);
    Object.assign(st, { file, link, ctl: link.ctl, err: '', busy: 'read', prog: 0, progText: T('upload.readingFile', { file: file.name }) });
    draw(); announce(st.progText);
    try {
      const r = await link.p;
      if (st.moved) return;
      Object.assign(st, { pdf: r.doc, pages: r.pages, scanned: r.scanned, masked: r.masked, bad: r.bad });
      if (st.closed) { shut(); return; }
      st.link = null;
      st.meta.lang = r.lang;
      st.meta.version = st.meta.version || r.version; st.meta.issued = st.meta.issued || r.issued;
      if (oldM) st.note = await codeDiff(oldM, r.pages);
      await findIt();
    } catch (e) { if (st.moved) return; shut(); st.pages = null; st.err = fileFail(e); console.warn('Uppladdning:', e); }
    st.busy = ''; st.ctl = null; drawDone();
  };
  /* Flera filer på en gång hör hemma på sidan för flera manualer. Den som laddar upp en ny version väljer en fil. */
  const handleFiles = files => {
    if (files.length > 1 && !dev) { const list = [...files]; m.close(); batchOpen(list); }
    else if (files.length > 1) toast(T('upload.oneFile'), 'crit');
    else if (files[0]) handleFile(files[0]);
  };
  const runOcr = async () => {
    const nums = st.scanned.slice(0, OCR_MAX);
    Object.assign(st, { err: '', busy: 'ocr', prog: 0, progText: T('upload.preparing'), ctl: new AbortController() });
    draw(); announce(st.progText);
    st.err = txText(await ocrInto(st.pages, st.pdf, nums, step, st.ctl.signal));
    st.masked = [...new Set([...st.masked, ...await maskPages(st.pages)])];
    st.scanned = blankPages(st.pages);
    if (!st.meta.lang) st.meta.lang = detectLang(st.pages.map(p => p.text).join(' '));
    if (st.moved) { batchTake(st, nums.filter(n => st.scanned.includes(n))); return; }
    if (oldM) st.note = await codeDiff(oldM, st.pages);
    await findIt();
    st.busy = ''; st.ctl = null; drawDone();
  };
  /* Läsningen lämnas över som den är. OCR avbryts här och fortsätter där med sidorna som är kvar (runOcr). */
  const later = () => {
    const ocr = st.busy === 'ocr';
    st.moved = true;
    m.close();
    if (!ocr) batchTake(st);
    toast(html`${T(ocr ? 'upload.bgOcr' : 'upload.bgRead')} <a href="#uppladdning">${T('upload.showProgress')}</a>`);
  };
  const keep = () => { const f = $('form', root); if (f) Object.assign(st.meta, formData(f)); };
  const save = async () => {
    keep();
    const x = st.meta, bad = pnrField($('form', root));
    if (bad) { badField(bad, T('common.pnrText')); return; }
    if (dev && !deviceById(dev.id)) { toast(T('device.notFound'), 'crit'); return; }
    const { list, also } = plan();
    /* Har någon lagt till eller tagit bort en likadan enhet medan rutan var öppen? Då ska listan synas innan något sparas. */
    if (list.map(d => d.id).join() !== st.likes) { drawAlso(); toast(T('share.listNew'), 'crit'); return; }
    st.err = ''; st.busy = 'save'; st.progText = T('upload.saving'); draw();
    try {
      const r = await saveManual({ dev: dev && deviceById(dev.id), also, x, fileName: st.file.name, pages: st.pages });
      Object.assign(st, { savedId: r.deviceId, lost: r.lost, courses: r.courses, n: also.length + 1, step: 3 });
    } catch (e) { console.warn('Spara manual:', e); st.err = saveFail(e); }
    st.busy = ''; drawDone();
  };
  root.addEventListener('change', e => { if (e.target.id === 'upFile') handleFiles(e.target.files); });
  root.addEventListener('dragover', e => { const d = e.target.closest('#upDrop'); if (d) { e.preventDefault(); d.classList.add('is-over'); } });
  root.addEventListener('dragleave', e => { const d = e.target.closest('#upDrop'); if (d) d.classList.remove('is-over'); });
  root.addEventListener('drop', e => { const d = e.target.closest('#upDrop'); if (!d) return; e.preventDefault(); if (e.dataTransfer) handleFiles(e.dataTransfer.files); });
  root.addEventListener('submit', e => { e.preventDefault(); e.stopPropagation(); if (!st.busy) save(); });
  root.addEventListener('input', e => { if (e.target.name && $('#upAlso', root)) drawAlso(); });
  root.addEventListener('click', async e => {
    const b = e.target.closest('[data-u]');
    if (!b || b.tagName === 'FORM') return;
    const a = b.dataset.u;
    if (a === 'stop') { if (st.ctl) st.ctl.abort(); }
    else if (a === 'later') later();
    else if (a === 'reset') { shut(); Object.assign(st, { pages: null, file: null, scanned: [], err: '', note: '', saved: '' }); draw(); }
    else if (a === 'ocr') runOcr();
    else if (a === 'next') { st.step = 2; st.err = ''; draw(); }
    else if (a === 'back') { keep(); st.step = 1; st.err = ''; draw(); }
    else if (a === 'twin') { m.close(); ACT.twinNew({ dataset: { id: st.savedId } }); }
    else if (a === 'open') { m.close(); UI.devTab[st.savedId] = b.dataset.tab; if (ROUTE.name === 'enhet' && ROUTE.id === st.savedId) setDevTab(st.savedId, b.dataset.tab); else location.hash = '#enhet-' + st.savedId; }
    else if (a === 'autofill') {
      keep(); st.busy = 'ai'; st.progText = T('upload.aiReading'); st.err = ''; draw(); announce(st.progText);
      try {
        fillMeta(st.meta, await autofillMeta(st.pages), !dev);
      } catch (err) { const t = aiFail(err); if (t) st.err = t; }
      st.busy = ''; drawDone();
      if (focusFree() && $('[data-u="autofill"]', root)) $('[data-u="autofill"]', root).focus({ preventScroll: true });
    }
  });
  draw();
  focusFirst(m.body); /* rutan var tom när den öppnades */
}

/* ----- QR-koder ----- */
async function qrMatrix(text) {
  await loadLib('qr');
  const q = window.qrcode(0, 'M');
  q.addData(text); q.make();
  return { n: q.getModuleCount(), dark: (r, c) => q.isDark(r, c) };
}
async function drawQR(d) {
  const el = document.getElementById('qr-' + d.id), url = deviceUrl(d);
  if (!el) return;
  if (!url) { setHTML(el, html`<span class="small muted">${T('files.noUrl')}</span>`); return; }
  try {
    const q = await qrMatrix(url);
    let p = '';
    for (let r = 0; r < q.n; r++) for (let c = 0; c < q.n; c++) if (q.dark(r, c)) p += `M${c},${r}h1v1h-1z`;
    if (el.isConnected) setHTML(el, raw(`<svg viewBox="0 0 ${q.n} ${q.n}" shape-rendering="crispEdges" role="img" aria-label="${esc(T('files.qrFor', { device: d.name }))}"><path d="${p}" fill="#000"/></svg>`));
  } catch (e) { setHTML(el, html`<span class="small muted">${T('files.qrFail')}</span>`); }
}
ACT.scanQR = () => {
  let inp = $('#scanInput');
  if (!inp) {
    inp = document.createElement('input');
    inp.type = 'file'; inp.accept = 'image/*'; inp.id = 'scanInput'; inp.className = 'sr'; inp.tabIndex = -1;
    inp.setAttribute('capture', 'environment'); inp.setAttribute('aria-hidden', 'true');
    document.body.append(inp);
    inp.addEventListener('change', () => { const f = inp.files[0]; inp.value = ''; if (f) decodeQR(f); });
  }
  inp.click();
};
async function decodeQR(file) {
  toast(T('files.qrReading'));
  try {
    const bmp = await createImageBitmap(file);
    let text = '';
    if ('BarcodeDetector' in window) {
      try { const r = await new window.BarcodeDetector({ formats: ['qr_code'] }).detect(bmp); if (r.length) text = r[0].rawValue; } catch (e) { /* prova nästa metod */ }
    }
    if (!text) {
      await loadLib('jsqr');
      for (const side of [1400, 800]) {
        const k = Math.min(1, side / Math.max(bmp.width, bmp.height)), c = document.createElement('canvas');
        c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
        const ctx = c.getContext('2d');
        ctx.drawImage(bmp, 0, 0, c.width, c.height);
        const r = window.jsQR(ctx.getImageData(0, 0, c.width, c.height).data, c.width, c.height);
        if (r && r.data) { text = r.data; break; }
      }
    }
    if (!text) { toast(T('files.qrNone'), 'crit'); return; }
    const m = text.match(/#enhet-([a-z0-9-]+)/i);
    if (m && deviceById(m[1])) location.hash = '#enhet-' + m[1];
    else toast(m ? T('files.qrGone') : T('files.qrOther'), 'crit');
  } catch (e) { console.warn('QR:', e); toast(T('files.notRead'), 'crit'); }
}

/* ----- Filer till användaren ----- */
async function saveFile(filename, data, fallback) {
  const dl = S.caps.downloads;
  if (!dl) {
    if (fallback) fallback(); else toast(T('files.noDownload'), 'crit');
    return false;
  }
  try { await dl.save({ filename, data }); toast(T('files.saved')); return true; }
  catch (e) {
    const c = e && e.code;
    if (c === 'declined') return false;
    if (c === 'rate_limited') toast(T('files.waiting'));
    else if (c === 'rejected_extension' || c === 'extension_not_enabled') toast(T('files.wrongType'), 'crit');
    else {
      if (['unavailable', 'not_granted', 'capability_disabled', 'capability_removed'].includes(c)) S.caps.downloads = null;
      if (fallback) fallback(); else toast(T('files.failed'), 'crit');
    }
    return false;
  }
}
/* jsPDF:s standardtypsnitt klarar Latin-1. Övriga tecken byts mot närmaste motsvarighet. */
/* PDF-typsnittet klarar bara Latin-1. Tecken som bär betydelse skrivs om till motsvarande ASCII,
   och text med andra tecken stoppas (pdfLossy) i stället för att tecknen tyst försvinner. */
const pdfMap = s => String(s ?? '').replace(/[–—−‑]/g, '-').replace(/[“”„]/g, '"').replace(/[‘’]/g, "'").replace(/…/g, '...').replace(/[•●]/g, '-').replace(/[   ]/g, ' ').replace(/≤/g, '<=').replace(/≥/g, '>=').replace(/≠/g, '!=').replace(/≈/g, '~').replace(/→/g, '->').replace(/←/g, '<-').replace(/[\u200b-\u200d\ufeff]/g, '');
const pdfText = s => pdfMap(s).replace(/[^\x00-\xff]/g, '');
const pdfLossy = s => /[^\x00-\xff]/.test(pdfMap(s));
async function newPdf(format, orientation) {
  await loadLib('jspdf');
  return new window.jspdf.jsPDF({ unit: 'mm', format, orientation });
}
/* Skriver text ur appens data, till exempel namn. max är bredden i mm och lines det högsta antalet rader. Tecken som
   PDF-typsnittet saknar, som ş, ł och č, ritas som bild med webbläsarens typsnitt, så att namnet blir rätt stavat.
   mid centrerar flera rader kring raden y, för tabeller. Svarar med antalet rader. */
function pdfPut(doc, s, x, y, { size, bold = false, color = [13, 43, 51], max = 170, lines = 1, mid = false }) {
  const up1 = n => (mid ? (n - 1) * size * 0.3528 * 1.15 / 2 : 0);
  doc.setFont('helvetica', bold ? 'bold' : 'normal'); doc.setFontSize(size); doc.setTextColor(...color);
  if (!pdfLossy(s)) {
    const rows = doc.splitTextToSize(pdfText(s), max).slice(0, lines);
    doc.text(rows, x, y - up1(rows.length));
    return rows.length;
  }
  const PX = 12, em = size * 0.3528 * PX, lh = em * 1.15, up = em * 1.1; /* 12 bildpunkter per mm, cirka 300 dpi */
  const c = document.createElement('canvas'), font = `${bold ? 700 : 400} ${em}px Helvetica, Arial, sans-serif`;
  let g = c.getContext('2d');
  g.font = font;
  const rows = [];
  for (const w of String(s).trim().split(' ')) {
    const cur = rows[rows.length - 1];
    if (cur !== undefined && g.measureText(cur + ' ' + w).width <= max * PX) rows[rows.length - 1] = cur + ' ' + w;
    else rows.push(w);
  }
  rows.length = Math.min(rows.length, lines);
  c.width = Math.ceil(Math.min(max * PX, Math.max(...rows.map(r => g.measureText(r).width)))) + 2;
  c.height = Math.ceil(up + lh * (rows.length - 1) + em * 0.4);
  g = c.getContext('2d'); /* storleken nollställer ritytan */
  g.font = font; g.fillStyle = `rgb(${color.join()})`;
  rows.forEach((r, i) => g.fillText(r, 0, up + i * lh, max * PX));
  doc.addImage(c.toDataURL('image/png'), 'PNG', x, y - up1(rows.length) - up / PX, c.width / PX, c.height / PX, undefined, 'FAST');
  return rows.length;
}
function pdfQR(doc, q, x, y, size) {
  const k = size / (q.n + 4);
  doc.setFillColor(255, 255, 255); doc.rect(x, y, size, size, 'F');
  doc.setFillColor(0, 0, 0);
  for (let r = 0; r < q.n; r++) for (let c = 0; c < q.n; c++) if (q.dark(r, c)) doc.rect(x + (c + 2) * k, y + (r + 2) * k, k + 0.02, k + 0.02, 'F');
}
/* Logotypen: ett C med fyrljuset i öppningen, samma mått som i appen (en ruta på 32 enheter). */
function pdfLogo(doc, x, y, s) {
  const k = s / 32, cx = x + 14.5 * k, cy = y + 16 * k, r = 7 * k, pts = [];
  doc.setFillColor(18, 112, 122); doc.roundedRect(x, y, s, s, s * 0.28, s * 0.28, 'F');
  for (let i = 0; i <= 24; i++) { const a = (-45 - 270 * i / 24) * Math.PI / 180; pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]); }
  doc.setDrawColor(255, 255, 255); doc.setLineWidth(3.2 * k); doc.setLineCap('round'); doc.setLineJoin('round');
  doc.lines(pts.slice(1).map((p, i) => [p[0] - pts[i][0], p[1] - pts[i][1]]), pts[0][0], pts[0][1], [1, 1], 'S');
  doc.setFillColor(240, 173, 46); doc.circle(x + 22.6 * k, cy, 2.6 * k, 'F');
}
ACT.cardPdf = async el => {
  const d = deviceById(el.dataset.id), m = manualFor(d);
  if (!m || !m.card) return;
  if (!m.card.verbatim) { toast(T('print.remake'), 'crit'); return; }
  if (m.card.status !== 'approved') { toast(T('card.printWhen')); return; }
  if (cardStale(m.card, m)) { toast(T('print.stale'), 'crit'); return; }
  const card = m.card, c = contactsOf(d), url = deviceUrl(d), P = pdfText;
  const allText = [...card.uppstart.steg, ...card.rengoring.steg, ...card.larm.map(a => a.betyder), ...(card.viktigt || [])];
  if (allText.some(pdfLossy)) { toast(T('print.chars'), 'crit'); return; }
  hold(el);
  try {
    const q = url ? await qrMatrix(url) : null;
    const W = 148, H = 210, M = 10, CW = W - 2 * M, FOOT = 34, fy = H - FOOT, WHITE = [255, 255, 255];
    /* Raderna är manualens egna, ordagrant. in är indraget efter siffran eller strecket. */
    const steg = b => b.steg.map((s, i) => [`${i + 1}.`, s]), ocr = b => (b.ocr ? ` (${T('common.ocr')})` : '');
    const parts = [
      { title: T('card.start') + ocr(card.uppstart), rows: steg(card.uppstart), in: 7, gap: 1.2, after: 3 },
      { title: T('card.alarms'), rows: card.larm.map(a => ['', a.betyder + (a.sida ? `  (${T('ui.pageIn', { page: a.sida })}${a.ocr ? ', ' + T('common.ocr') : ''})` : '')]), in: 0, gap: 1.6, after: 2.4 },
      { title: T('ui.kinds.clean') + ocr(card.rengoring), rows: steg(card.rengoring), in: 7, gap: 1.2, after: 3 },
      { title: T('card.important'), rows: (card.viktigt || []).map(s => ['-', s]), in: 5, gap: 1.2, after: 0 }
    ].filter(p => p.rows.length);
    /* En sida om kortet får plats, med mindre text vid behov. Långa kort fortsätter på fler sidor (many) med läsbar text. */
    const build = async (fs, many) => {
      const doc = await newPdf('a5', 'portrait'), lh = fs * 0.44, end = fy - 2, TOP = 22;
      const tall = lines => (lines.length - 1) * lh, page = end - TOP - lh - 3.4; /* page: högsta stycket som får plats under en rubrik */
      let y = 33;
      const section = title => { doc.setTextColor(13, 43, 51); doc.setFont('helvetica', 'bold'); doc.setFontSize(fs + 1.6); doc.text(P(title), M, y); doc.setDrawColor(18, 112, 122); doc.setLineWidth(0.5); doc.line(M, y + 1.6, M + CW, y + 1.6); y += lh + 3.4; };
      const next = () => { doc.addPage(); y = TOP; };
      for (const p of parts) {
        doc.setFont('helvetica', 'normal'); doc.setFontSize(fs);
        const rows = p.rows.map(([mark, s]) => [mark, doc.splitTextToSize(P(s), CW - p.in)]);
        /* Rubriken står aldrig ensam längst ner på en sida. */
        if (many && y > 33 && y + lh + 3.4 + Math.min(tall(rows[0][1]), page) > end) next();
        section(p.title);
        rows.forEach(([mark, lines]) => {
          if (many && y + tall(lines) > end && tall(lines) <= page) { next(); section(T('print.more', { title: p.title })); }
          doc.setFontSize(fs); doc.setTextColor(13, 43, 51);
          if (mark) { doc.setFont('helvetica', mark === '-' ? 'normal' : 'bold'); doc.text(mark, M, y); }
          doc.setFont('helvetica', 'normal');
          /* Ett stycke som är längre än en hel sida delas mellan raderna. */
          while (many && y + tall(lines) > end) {
            const fit = Math.max(1, Math.floor((end - y) / lh) + 1);
            doc.text(lines.slice(0, fit), M + p.in, y); lines = lines.slice(fit);
            next(); section(T('print.more', { title: p.title })); doc.setFont('helvetica', 'normal'); doc.setFontSize(fs);
          }
          doc.text(lines, M + p.in, y); y += lines.length * lh + p.gap;
        });
        y += p.after;
      }
      return { doc, y };
    };
    let out = null;
    for (const fs of [10.5, 9.6, 8.8, 8, 7.2]) { out = await build(fs); if (out.y <= fy - 2) break; }
    if (out.y > fy - 2) out = await build(9.6, true);
    const doc = out.doc, pages = doc.getNumberOfPages();
    /* Huvud och fot på varje sida, så att varje utskrivet blad går att förstå för sig. */
    for (let i = 1; i <= pages; i++) {
      doc.setPage(i);
      doc.setFillColor(13, 43, 51); doc.rect(0, 0, W, i === 1 ? 24 : 14, 'F');
      const of = pages > 1 ? T('print.pageOf', { page: i, n: pages }) : '';
      if (i === 1) {
        pdfLogo(doc, M, 6.5, 11);
        pdfPut(doc, d.name, M + 15, 13, { size: 15, bold: true, color: WHITE, max: CW - 46 });
        pdfPut(doc, [makerLine(d), d.dept, d.inventoryNo].filter(Boolean).join('   '), M + 15, 18.5, { size: 8.5, color: WHITE, max: CW - 15 - (of ? 24 : 0) });
        doc.setTextColor(...WHITE); doc.setFont('helvetica', 'bold'); doc.setFontSize(9); doc.text(P(T('print.cardHead')), W - M, 13, { align: 'right' });
        if (of) { doc.setFontSize(8); doc.text(P(of), W - M, 18.5, { align: 'right' }); }
      } else {
        pdfPut(doc, d.name, M, 9, { size: 11, bold: true, color: WHITE, max: CW - 52 });
        doc.setTextColor(...WHITE); doc.setFont('helvetica', 'bold'); doc.setFontSize(8); doc.text(P(`${T('print.cardHead')}, ${of}`), W - M, 9, { align: 'right' });
      }
      doc.setDrawColor(180, 195, 196); doc.setLineWidth(0.2); doc.line(M, fy, W - M, fy);
      if (q) pdfQR(doc, q, W - M - 26, fy + 3, 26);
      if (c.mt.phone) pdfPut(doc, T('card.onFault', { name: c.mt.name || T('common.mtOnCall'), phone: c.mt.phone }), M, fy + 7, { size: 9, bold: true, max: CW - 32 });
      pdfPut(doc, T('print.foot', { title: m.title || T('card.theIfu'), version: verLine(m), date: fmtDate(card.approvedAt || Date.now()) }) + (q ? ' ' + T('print.scan') : ''), M, fy + 12.5, { size: 7.4, color: [62, 89, 98], max: CW - 32, lines: 5 });
      doc.setTextColor(62, 89, 98); doc.setFont('helvetica', 'normal'); doc.setFontSize(7); doc.text(P(T('print.printed', { date: dayKey() })), M, H - 6);
      if (i < pages) { doc.setFont('helvetica', 'bold'); doc.text(P(T('print.next', { page: i + 1 })), M + 45, H - 6); }
    }
    await saveFile(T('print.cardFile', { name: fileLabel(d) }) + '.pdf', doc.output('blob'));
  } catch (e) { console.warn('PDF:', e); toast(T('print.failed'), 'crit'); }
  hold(el, false);
};
ACT.labelPdf = async el => {
  const d = deviceById(el.dataset.id), url = d && deviceUrl(d), P = pdfText;
  if (!url) return;
  hold(el);
  try {
    const q = await qrMatrix(url), doc = await newPdf('a6', 'landscape'), W = 148, H = 105, c = contactsOf(d);
    doc.setDrawColor(180, 195, 196); doc.setLineWidth(0.3); doc.roundedRect(5, 5, W - 10, H - 10, 3, 3, 'S');
    pdfQR(doc, q, 11, 14, 62);
    const x = 80, cw = W - x - 11;
    pdfLogo(doc, x, 14, 9);
    doc.setTextColor(13, 43, 51); doc.setFont('helvetica', 'bold'); doc.setFontSize(13); doc.text(BRAND, x + 12, 20.5);
    doc.setFontSize(15);
    const name = doc.splitTextToSize(P(d.name), cw).slice(0, 2);
    doc.text(name, x, 34);
    let y = 34 + name.length * 6.4;
    doc.setFont('helvetica', 'normal'); doc.setFontSize(9.5); doc.setTextColor(62, 89, 98);
    [makerLine(d), d.dept, d.inventoryNo ? T('print.assetNo', { no: d.inventoryNo }) : ''].filter(Boolean).forEach(s => { doc.text(P(s), x, y); y += 4.8; });
    y += 3;
    doc.setTextColor(13, 43, 51); doc.setFontSize(10.5);
    const info = doc.splitTextToSize(P(T('print.labelInfo')), cw);
    doc.text(info, x, y); y += info.length * 4.8 + 3;
    if (c.mt.phone) { doc.setFontSize(9.5); doc.setTextColor(62, 89, 98); doc.text(doc.splitTextToSize(P(c.mt.name || T('common.mtOnCall')), cw)[0], x, y); doc.setTextColor(13, 43, 51); doc.setFont('helvetica', 'bold'); doc.setFontSize(13); doc.text(P(c.mt.phone), x, y + 6); }
    doc.setFont('helvetica', 'normal'); doc.setFontSize(6.2); doc.setTextColor(90, 116, 124);
    doc.text(doc.splitTextToSize(P(url), W - 22), 11, 84);
    await saveFile(T('print.labelFile', { name: fileLabel(d) }) + '.pdf', doc.output('blob'));
  } catch (e) { console.warn('PDF:', e); toast(T('print.labelFailed'), 'crit'); }
  hold(el, false);
};

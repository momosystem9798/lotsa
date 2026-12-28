/* Tillgänglighet: det i WCAG 2.1 A och AA som går att mäta i en bild av appen. Testerna mobil-* och dator-* i run.mjs kör
   accessible(page) efter varje scen i mobil.mjs. Svaret är en lista med fel. Är den tom håller scenen måttet.
   Det som kräver att någon trycker, tabbar eller lyssnar ligger i testerna tangentbord-*, skarmlasare-*, mindre-rorelse och
   hog-kontrast i run.mjs. listen(page) längst ner hör till dem. */
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import vm from 'node:vm';

const AXE = readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');

/* Raderna i exempelmanualerna och språket de är skrivna på. Texten översätts inte när appen visas på ett annat språk, så den
   ska vara märkt med sitt eget. Annars läser skärmläsaren den med fel uttal. Manualens titel är ett namn och räknas inte, och
   inte heller rader som är kortare än LONG tecken. */
const LONG = 16;
const LINES = (() => {
  const box = { window: {} };
  vm.createContext(box);
  for (const f of ['demo.js', 'demo-en.js']) vm.runInContext(readFileSync(new URL('../src/' + f, import.meta.url), 'utf8'), box);
  const all = [...box.window.LOTSA_DEMO.manuals, ...Object.values(box.window.LOTSA_DEMO_TEXTS.en.manuals)].filter(m => m.pages);
  return all.flatMap(m => m.pages.flatMap(p => (p.text || p).split('\n').map(s => s.trim()).filter(s => s.length >= LONG && !s.includes(m.version || m.title) && !s.includes('@')).map(s => [s, m.lang])));
})();

/* axe-core går igenom namn, roller, etiketter, språk och aria. Kontrasten kan axe inte avgöra när något ligger över texten,
   och i en lista ligger radens länk över hela raden. Därför mäts den i look(). */
export async function accessible(page) {
  if (await page.evaluate(() => !window.axe)) await page.evaluate(AXE);
  const found = await page.evaluate(async () => {
    const r = await axe.run(document, { resultTypes: ['violations', 'incomplete'], runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] });
    return [...r.violations, ...r.incomplete.filter(x => x.id !== 'color-contrast')].flatMap(x => x.nodes.map(n => `axe ${x.id}: ${n.target.join(' ')}, ${[...n.any, ...n.all, ...n.none].map(c => c.message)[0] || x.help}`));
  });
  await page.keyboard.press('F2'); /* fokusramen visas bara för den som har använt tangentbordet, och F2 gör inget i appen */
  return [...found, ...await page.evaluate(look, [LINES, LONG])];
}

/* Körs i webbläsaren och mäter det som ligger överst: en dialog, menyn, rundturens ruta eller hela sidan. */
function look([lines, long]) {
  const css = getComputedStyle, bad = [], was = document.activeElement, main = document.querySelector('#main'), at = main.scrollTop;
  const top = document.querySelector('.tour-pop') || [...document.querySelectorAll('#overlays > *')].at(-1) || document.body;
  const what = el => `${el.tagName.toLowerCase()}${[...el.classList].slice(0, 2).map(c => '.' + c).join('')} "${(el.getAttribute('aria-label') || el.innerText || el.value || el.name || '').replace(/\s+/g, ' ').trim().slice(0, 40)}"`;
  const seen = el => el.checkVisibility({ opacityProperty: true, visibilityProperty: true }) && [...el.getClientRects()].some(r => r.width > 1 && r.height > 1) && !el.closest('.sr');
  const off = el => !!el.closest(':disabled,[aria-disabled="true"]') || !!((el.closest('label') || {}).control || {}).disabled;

  /* Något har alltid fokus, och är en dialog öppen ligger det i den. */
  if (was === document.body) bad.push('ingenting har fokus');
  else if (!top.contains(was)) bad.push(`${what(was)} har fokus utanför dialogen`);

  /* Färger som röd, grön, blå (0–255) och täckning (0–1). */
  const rgb = s => { const n = (s.match(/[\d.]+(?:e-\d+)?/g) || [0, 0, 0, 0]).map(Number), k = s.startsWith('color(') ? 255 : 1; return [n[0] * k, n[1] * k, n[2] * k, n[3] ?? 1]; };
  const over = (a, b) => { const t = a[3] + b[3] * (1 - a[3]); return t ? [0, 1, 2].map(i => (a[i] * a[3] + b[i] * b[3] * (1 - a[3])) / t).concat(t) : [0, 0, 0, 0]; };
  const lum = c => { const [r, g, b] = c.map(v => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const ratio = (a, b) => { const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x); return (hi + 0.05) / (lo + 0.05); };
  /* Det som syns bakom innehållet i ett element: ytorna läggs på varandra utåt tills de täcker helt. */
  const behind = el => { let c = [0, 0, 0, 0]; for (let p = el; p && c[3] < 0.999; p = p.parentElement) c = over(c, rgb(css(p).backgroundColor)); return over(c, rgb(css(document.body).backgroundColor)); };
  const fade = el => { let o = 1; for (let p = el; p; p = p.parentElement) o *= Number(css(p).opacity); return o; };
  const need = (min, r, el, kind) => { if (r < min) bad.push(`${what(el)}: ${kind} har kontrast ${r.toFixed(2)} (minst ${min})`); };
  const inkOn = (el, color, bg) => { const c = rgb(color); c[3] *= fade(el); return ratio(over(c, bg), bg); };

  /* 1. Texten: 4,5:1, eller 3:1 om den är stor. Bilden som visar hur ett foto kan se ut räknas inte. */
  const walker = document.createTreeWalker(top, NodeFilter.SHOW_TEXT);
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    const el = n.parentElement;
    if (!n.data.trim() || el.closest('script,style,option,svg[aria-hidden]') || !seen(el) || off(el)) continue;
    const s = css(el), svg = el.closest('svg'), px = parseFloat(s.fontSize), big = px >= 24 || (px >= 18.66 && Number(s.fontWeight) >= 700);
    need(big ? 3 : 4.5, inkOn(el, svg ? s.fill : s.color, behind(svg || el)), el, `texten ”${n.data.trim().slice(0, 30)}”`);
  }
  /* 2. Språket på det som är citerat ur en manual. */
  for (let n = (walker.currentNode = top, walker.nextNode()); n; n = walker.nextNode()) {
    const el = n.parentElement.closest('[lang]');
    for (const s of n.parentElement.closest('script,style') ? [] : n.data.split('\n').map(x => x.trim()).filter(x => x.length >= long)) {
      const hit = lines.find(([x]) => x.includes(s) || s.includes(x));
      if (hit && !lines.some(([x, l]) => l === el.lang && (x.includes(s) || s.includes(x)))) bad.push(`manualens text ”${s.slice(0, 50)}” är märkt som ${el.lang}, men är skriven på ${hit[1]}`);
    }
  }
  /* 3. Fältens exempeltext, och kanten som visar var fältet är. */
  for (const el of top.querySelectorAll('input,select,textarea')) {
    if (!seen(el) || off(el)) continue;
    if (el.placeholder && !el.value) need(4.5, inkOn(el, css(el, '::placeholder').color, behind(el)), el, 'exempeltexten');
    if (/^(?:checkbox|radio|file)$/.test(el.type) && css(el).appearance !== 'none') continue; /* ritas av webbläsaren */
    let box = el;
    for (let i = 0; i < 3 && !parseFloat(css(box).borderTopWidth) && el.type !== 'checkbox'; i++) box = box.parentElement; /* sökrutan ritar kanten runt fältet */
    const around = behind(box.parentElement), edge = parseFloat(css(box).borderTopWidth) ? ratio(over(rgb(css(box).borderTopColor), around), around) : 1;
    need(3, Math.max(edge, ratio(behind(box), around)), el, 'kanten');
  }
  /* 4. Ikonerna. */
  for (const el of top.querySelectorAll('svg.ic')) if (seen(el) && !off(el)) need(3, inkOn(el, css(el).color, behind(el)), el.parentElement, 'ikonen');

  /* 5. Allt som går att trycka på går att tabba till. */
  for (const el of top.querySelectorAll('[data-act]')) if (seen(el) && !off(el) && el.tabIndex < 0 && !el.matches('.scrim,.drawer-scrim')) bad.push(`${what(el)} går inte att nå med tangentbordet`);
  /* 6. Fokus: ramen syns, sticker inte ut utanför rutan som rullar, och ingenting som ligger fast täcker det som har fokus. */
  was.blur(); /* det som redan har fokus rullas inte fram */
  const rect = el => { const r = el.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom]; };
  const thick = el => { const s = css(el); return s.outlineStyle === 'none' ? 0 : parseFloat(s.outlineWidth); };
  for (const el of top.querySelectorAll('a[href],button,input,select,textarea,summary,[tabindex]')) {
    if (el.tabIndex < 0 || el.matches(':disabled') || el.closest('[inert]') || !el.checkVisibility({ visibilityProperty: true })) continue;
    el.focus();
    if (document.activeElement !== el) { bad.push(`${what(el)} tar inte emot fokus`); continue; }
    let host = el.matches('.sr') ? el.labels[0] : el; /* filfältet är dolt, och ramen ritas runt knappen */
    for (let i = 0; i < 3 && host.parentElement && thick(host) < 2; i++) host = host.parentElement; /* sökrutans ram går runt hela rutan */
    if (thick(host) < 2) { bad.push(`${what(el)} har ingen fokusram`); continue; }
    const s = css(host), out = parseFloat(s.outlineOffset);
    need(3, ratio(over(rgb(s.outlineColor), behind(out < 0 ? host : host.parentElement)), behind(out < 0 ? host : host.parentElement)), el, 'fokusramen');
    const r = rect(host), view = [0, 0, innerWidth, innerHeight];
    let room = innerHeight;
    for (let p = host.parentElement; p; p = p.parentElement) {
      const q = css(p), b = rect(p);
      if (q.overflow !== 'visible') [b[0] + p.clientLeft, b[1] + p.clientTop, b[0] + p.clientLeft + p.clientWidth, b[1] + p.clientTop + p.clientHeight].forEach((v, i) => { view[i] = i < 2 ? Math.max(view[i], v) : Math.min(view[i], v); });
      if (/auto|scroll/.test(q.overflowY)) room = Math.min(room, p.clientHeight - (parseFloat(q.scrollPaddingTop) || 0) - (parseFloat(q.scrollPaddingBottom) || 0));
      if (q.position === 'fixed') break;
    }
    /* Minst 1 px av ramen är kvar på alla sidor. Det som är högre än ytan får gå utanför uppåt eller nedåt, och i en textruta
       rullas markören fram, inte hela rutan. */
    const tall = r[3] - r[1] > room || el.matches('textarea'), cut = Math.max(view[0] - r[0], r[2] - view[2], ...(tall ? [] : [view[1] - r[1], r[3] - view[3]])) + out + 1;
    if (cut > 1) bad.push(`${what(el)}: fokusramen klipps (${cut.toFixed(1)} px)`);
    const hit = document.elementFromPoint((Math.max(r[0], view[0]) + Math.min(r[2], view[2])) / 2, (Math.max(r[1], view[1]) + Math.min(r[3], view[3])) / 2);
    if (hit && !host.contains(hit) && !hit.contains(host)) bad.push(`${what(el)} täcks av ${what(hit)} när det har fokus`);
  }
  if (was !== document.body) was.focus({ preventScroll: true }); else document.activeElement.blur();
  main.scrollTop = at;
  return [...new Set(bad)];
}

/* Det en skärmläsare läser upp utan att fokus flyttas: text som kommer in i en yta med aria-live, role=status eller
   role=alert. Svarar med en funktion som ger det som har sagts sedan sist, en rad för varje gång. Den väntar tills n rader
   har kommit, och sedan en stund till, så att det märks om något sägs två gånger. */
export async function listen(page) {
  await page.evaluate(() => {
    const said = window.__said = [], LIVE = '[aria-live],[role="status"],[role="alert"]', box = n => (n.nodeType === 1 ? n : n.parentElement);
    /* Det som kommer in i samma yta på en gång läses som en text. */
    new MutationObserver(list => {
      const fresh = [...new Set(list.flatMap(m => (m.type === 'characterData' ? [m.target] : [...m.addedNodes])))].filter(n => n.isConnected && box(n)), out = new Map();
      for (const n of fresh.filter(x => !fresh.some(y => y !== x && y.contains(x)))) {
        for (const x of box(n).closest(LIVE) ? [n] : box(n).querySelectorAll('[role="alert"]')) {
          const area = box(x).closest(LIVE), text = (x.nodeType === 1 ? x.innerText || x.textContent : x.data).replace(/\s+/g, ' ').trim();
          if (text && area.getAttribute('aria-live') !== 'off' && !box(x).closest('[aria-hidden="true"],[inert],[hidden]')) out.set(area, [out.get(area), text].filter(Boolean).join(' '));
        }
      }
      said.push(...out.values());
    }).observe(document.body, { childList: true, subtree: true, characterData: true });
  });
  return async (n = 0) => {
    const got = [], more = async ms => { await page.waitForTimeout(ms); got.push(...await page.evaluate(() => window.__said.splice(0))); };
    for (let i = 0; i < 60 && got.length < n; i++) await more(100);
    await more(400);
    return got;
  };
}

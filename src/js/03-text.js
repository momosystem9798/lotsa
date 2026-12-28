/* ===== Cleamu: textsökning, larmkoder, citatkontroll och spärr för personnummer ===== */
const STOP = new Set(('och att det som en är på av för med den till inte har de om ett jag man kan ska vi så var hur vad när där eller men från ' +
  'vid under efter innan min mitt din sig sin detta denna dessa också bara mycket göra gör blir bli får finns enligt ' +
  'the and is of to in for with on at by an be are was it that this as or if not from can may must should will when how what do does you your').split(' '));
const SUFFIX = ['ningarna', 'ningar', 'ningen', 'ning', 'heten', 'erna', 'arna', 'orna', 'ande', 'ende', 'aren', 'ade', 'are', 'ar', 'er', 'or', 'en', 'et', 'na', 'ing', 'ed', 'es', 'ly', 'a', 'e', 's', 't', 'n'];
function stem(t) {
  if (t.length < 5 || /\d/.test(t)) return t;
  for (const s of SUFFIX) if (t.length - s.length >= 4 && t.endsWith(s)) return t.slice(0, -s.length);
  return t;
}
/* Texten delas i ord, och varje ord ger ett eller flera sökord: "E-23" ger "e23" och "23". */
const WORD_RE = /[a-zåäöéüæø0-9]+(?:-[a-zåäöéüæø0-9]+)*/g;
const tokensOf = text => String(text || '').toLowerCase().normalize('NFKC').match(WORD_RE) || [];
function wordTerms(w) {
  if (!w.includes('-')) return w.length > 1 && !STOP.has(w) ? [stem(w)] : [];
  return [w.replace(/-/g, ''), ...w.split('-').filter(p => p.length > 1 && !STOP.has(p)).map(stem)];
}
const terms = text => tokensOf(text).flatMap(wordTerms);

/* ----- Sökindex -----
   För varje sökord står det vilka texter det finns i och hur många gånger: post är [text, antal, text, antal, ...].
   Då räcker det att läsa raderna för orden i frågan, inte att gå igenom alla sidor. Samma ord återkommer hundratals
   gånger i en manual, så varje ord delas upp en gång (seen). Texterna är manualens sidor eller dess stycken. */
function* buildIndex(list, textOf) {
  const ns = [], lens = [], post = new Map(), seen = new Map();
  for (const x of list) {
    const i = ns.length;
    let len = 0;
    for (const w of tokensOf(textOf(x))) {
      let ps = seen.get(w);
      if (!ps) {
        ps = wordTerms(w).map(t => { if (!post.has(t)) post.set(t, []); return post.get(t); });
        seen.set(w, ps);
      }
      for (const p of ps) { if (p[p.length - 2] === i) p[p.length - 1]++; else p.push(i, 1); }
      len += ps.length;
    }
    ns.push(x.n); lens.push(len || 1);
    yield;
  }
  return { ns, lens, post, avg: sum(lens) / (ns.length || 1) };
}
const indexCache = new Map();
async function textIndex(key, list, textOf) {
  return indexCache.get(key) || shared('index:' + key, async () => {
    const idx = await inSteps(buildIndex(list, textOf));
    indexCache.set(key, idx);
    return idx;
  });
}
const pageIndex = (m, pages) => textIndex(`${m.id}:${m.uploadedAt || 0}:${pages.length}`, pages, p => p.text);
/* BM25 över sidor. Sidan är enheten eftersom källhänvisningen ska peka på en sida. Sökorden är ord (terms) eller
   grupper av ord (foreignTerms). */
function rankPages(idx, qTerms) {
  const N = idx.ns.length, k1 = 1.4, b = 0.75, score = new Float64Array(N);
  for (const t of new Set(qTerms)) {
    const p = typeof t === 'string' ? idx.post.get(t) : groupPost(idx, t);
    if (!p) continue;
    const df = p.length / 2, idf = Math.log(1 + (N - df + 0.5) / (df + 0.5));
    for (let j = 0; j < p.length; j += 2) {
      const i = p[j], f = p[j + 1];
      score[i] += idf * (f * (k1 + 1)) / (f + k1 * (1 - b + b * idx.lens[i] / idx.avg));
    }
  }
  return idx.ns.map((n, i) => ({ n, score: score[i] })).filter(x => x.score > 0).sort((a, b2) => b2.score - a.score);
}
/* ----- Frågor på ett annat språk än manualen -----
   "How do I clean the pump?" ska hitta "Rengöring" i en svensk manual, också utan AI. Varje ord i frågan slås upp i
   ordlistan (17-words.js) och söks tillsammans med sina översättningar. Ordet söks alltid också som det är skrivet:
   koder, modellnamn och många facktermer är desamma på båda språken. */
let wordData = null;
function wordTable() {
  if (wordData) return wordData;
  const rows = WORDS.trim().split(/\n+/).map(row => Object.fromEntries(row.split('=').map((ws, i) => [WORD_LANGS[i], terms(ws)])));
  /* known: orden som visar vilket språk en fråga är skriven på, sökorden och småorden. */
  const known = Object.fromEntries(WORD_LANGS.map(l => [l, new Set([...rows.flatMap(r => r[l]), ...WORD_SMALL[l].split(' ')])]));
  return (wordData = { rows, known });
}
/* Hör sökordet t ihop med ordet w på det språket? Böjningar börjar likadant: "clean" hittar "cleaning". På språk som
   skriver ihop ord räcker det att ordet börjar eller slutar med w, så att "batteri" hittar "batterilarm" och "reservbatteri". */
const wordLike = (lang, w, t) => t === w || (WORD_JOINED.includes(lang) ? w.length > 3 && (t.startsWith(w) || t.endsWith(w)) : w.length > 4 && t.startsWith(w));
/* Ett sökord ur frågan blir en eller två grupper med ord på manualens språk. Två om ordet är hopskrivet: "batterilarm"
   blir både battery och alarm. Finns ordet inte i listan söks bara ordet självt. */
function foreignWords(t, lang) {
  const same = [], start = { n: 0, words: [] }, end = { n: 0, words: [] };
  for (const row of wordTable().rows) for (const l of WORD_LANGS) {
    if (l === lang) continue;
    for (const w of row[l]) {
      if (w === t) same.push(...row[lang]);
      else if (wordLike(l, w, t)) {
        const side = t.startsWith(w) ? start : end; /* det längsta ordet som passar i var ände */
        if (w.length > side.n) { side.n = w.length; side.words = [...row[lang]]; } else if (w.length === side.n) side.words.push(...row[lang]);
      }
    }
  }
  return same.length ? [[t, ...same]] : [[t, ...start.words], end.words].filter(g => g.length);
}
const foreignTerms = (q, lang) => [...new Set(terms(q))].flatMap(t => foreignWords(t, lang)).map(ws => ({ lang, words: [...new Set(ws)] }));
/* Raderna i indexet för en grupp. Gruppen räknas som ett enda ord, så att ett ord med många översättningar inte väger
   tyngre än de andra orden i frågan. */
function groupPost(idx, { lang, words }) {
  const n = new Map();
  for (const [t, p] of idx.post) {
    if (!words.some(w => wordLike(lang, w, t))) continue;
    for (let j = 0; j < p.length; j += 2) n.set(p[j], (n.get(p[j]) || 0) + p[j + 1]);
  }
  return [...n].flat();
}
/* Språket som en fråga är skriven på. Frågor är korta, så småorden och orden i ordlistan avgör. Går det inte att säga
   gäller språket som appen visas på. */
function queryLang(q) {
  const n = WORD_LANGS.map(l => tokensOf(q).filter(w => [w, ...wordTerms(w)].some(t => wordTable().known[l].has(t))).length), top = Math.max(...n);
  return n.filter(x => x === top).length === 1 ? WORD_LANGS[n.indexOf(top)] : I18N.code;
}
/* Är frågan skriven på ett annat språk än manualen? En fråga som bara är en kod har inget språk. */
const isForeign = (q, lang) => WORD_LANGS.includes(lang) && terms(q).some(t => !/\d/.test(t)) && queryLang(q) !== lang;
const searchTerms = (q, lang) => (isForeign(q, lang) ? foreignTerms(q, lang) : terms(q));
/* Ordet som markeras i en träff: det första ordet i frågan som står i texten. Orden är början av ord på samma språk
   (wordRange) eller grupper av ord på manualens språk (groupRange). */
function wordRange(text, words) {
  const low = text.toLowerCase();
  for (const w of words) {
    const i = low.indexOf(w);
    if (i < 0) continue;
    let e = i;
    while (e < text.length && /[\p{L}\p{N}-]/u.test(text[e])) e++;
    return { start: i, end: e };
  }
  return null;
}
function groupRange(text, groups) {
  const all = [...text.toLowerCase().matchAll(WORD_RE)];
  for (const { lang, words } of groups) {
    const m = all.find(x => wordTerms(x[0]).some(t => words.some(w => wordLike(lang, w, t))));
    if (m) return { start: m.index, end: m.index + m[0].length };
  }
  return null;
}
function detectLang(text) {
  const t = ' ' + String(text || '').slice(0, 20000).toLowerCase() + ' ';
  const count = ws => ws.reduce((s, w) => s + (t.split(' ' + w + ' ').length - 1), 0);
  const sv = count(['och', 'att', 'är', 'för', 'med', 'som', 'inte', 'ska', 'eller', 'vid']);
  const en = count(['the', 'and', 'is', 'of', 'to', 'for', 'with', 'not', 'or', 'be']);
  if (sv + en < 6) return '';
  return sv >= en ? 'sv' : 'en';
}
const langName = code => T({ sv: 'text.swedish', en: 'text.english' }[code] || 'text.unknownLang');

/* ----- Citatkontroll: finns AI:ns citat ordagrant i manualtexten? ----- */
function normMap(text, alnumOnly, keepCase) {
  let s = '', map = [], space = true;
  for (let i = 0; i < text.length; i++) {
    let c = keepCase ? text[i] : text[i].toLowerCase();
    if (c === '­') continue;
    if (/\s/.test(c)) { if (!alnumOnly && !space) { s += ' '; map.push(i); space = true; } continue; }
    if ('“”„«»'.includes(c)) c = '"';
    else if ('’‘´`'.includes(c)) c = "'";
    else if ((keepCase ? '–—‑' : '–—−‑').includes(c)) c = '-'; /* i strikt läge är minustecknet − eget */
    if (alnumOnly && !/[a-z0-9åäöéüæø]/.test(c)) continue;
    s += c; map.push(i); space = false;
  }
  return { s, map };
}
function findQuote(pageText, quote) {
  if (!pageText || !quote) return null;
  const pieces = String(quote).split(/\s*(?:\.\.\.|…|\[\.\.\.\])\s*/).filter(x => x.replace(/\W/g, '').length >= 6);
  if (!pieces.length) return null;
  const longest = pieces.sort((a, b) => b.length - a.length)[0];
  for (const strict of [false, true]) {
    const P = normMap(pageText, strict);
    const Q = normMap(longest, strict).s.trim().replace(/^["'.,:;\s]+|["'.,:;\s]+$/g, '');
    if (Q.length < 6) continue;
    const i = P.s.indexOf(Q);
    if (i >= 0) return { start: P.map[i], end: P.map[i + Q.length - 1] + 1 };
  }
  return null;
}
/* Strikt kontroll för den lokala AI:n: citatet måste stå som ett sammanhängande spann i texten
   och börja och sluta på ordgräns. Bara blanksteg, citattecken och bindestreck (inte minustecknet)
   jämnas ut. Skiftläge, siffror, decimaltecken, enheter (mA är inte MA),
   skiljetecken och negationer måste stämma tecken för tecken, så "15 m" godtas inte för
   "1,5 m" och "får användas" inte för "får inte användas". Med from/to godtas bara en träff
   inom det fönstret, men ordgränserna kontrolleras ändå mot hela texten. */
function strictSpan(text, quote, from = 0, to = Infinity) {
  if (!text || !quote) return null;
  let Q = normMap(String(quote), false, true).s.trim().replace(/^["'\s]+|["'\s]+$/g, '');
  if (Q.split(' ').length < 3 || Q.replace(/[^\p{L}\p{N}]/gu, '').length < 12) return null;
  const P = normMap(text, false, true), s = P.s;
  for (const q of [Q]) {
    for (let i = s.indexOf(q); i >= 0; i = s.indexOf(q, i + 1)) {
      const b = s[i - 1], a = s[i + q.length], a2 = s[i + q.length + 1];
      const before = b === undefined || /[\s"'(\[«]/.test(b);
      const after = a === undefined || /[\s"')\]»;:!?]/.test(a) || (/[.,]/.test(a) && !/[0-9]/.test(a2 || ''));
      /* Ett citat får inte klippa ett tal: "The maximum flow is 1" ur "1 200 mL/h" eller "10" ur
         "10 - 20 V". Slutar citatet på en siffra måste talet avsluta satsen, och börjar det på en
         siffra får inget tal eller tecken stå direkt före. */
      const rest = s.slice(i + q.length, i + q.length + 2);
      const cutEnd = /\d$/.test(q) && !(rest === '' || /^[.,;:!?)\]»"'](?!\d)/.test(rest));
      const cutStart = /^\d/.test(q) && /[\d.,+\-−–]/.test(s[i - 2] || '');
      const st = P.map[i], en = P.map[i + q.length - 1] + 1;
      if (before && after && !cutEnd && !cutStart && st >= from && en <= to) return { start: st, end: en };
    }
  }
  return null;
}
/* Returnerar sidan där citatet faktiskt står. Rättar sidnumret om AI:n angav fel sida. */
function verifyQuote(pages, page, quote) {
  const hit = pages.find(p => p.n === page);
  if (hit) { const r = findQuote(hit.text, quote); if (r) return { ok: true, page, range: r }; }
  for (const p of pages) {
    if (p.n === page) continue;
    const r = findQuote(p.text, quote);
    if (r) return { ok: true, page: p.n, range: r, moved: true };
  }
  return { ok: false, page };
}
function markRange(text, range) {
  if (!range) return html`${text}`;
  return html`${text.slice(0, range.start)}<mark>${text.slice(range.start, range.end)}</mark>${text.slice(range.end)}`;
}
/* Utdraget börjar och slutar mellan två ord. Ett avklippt tal, som "00 mL/h" ur "1 200 mL/h", vore ett annat värde. */
function snippetAround(text, range, span = 170) {
  const inWord = i => i > 0 && i < text.length && (/^\S\S/.test(text.slice(i - 1, i + 1)) || /\d\s\d/.test(text.slice(Math.max(0, i - 2), i + 2)));
  const { start, end } = range || { start: 0, end: 0 }, clean = s => s.replace(/\s+/g, ' ');
  let a = Math.max(0, start - span / 2), b = Math.min(text.length, range ? end + span / 2 : span * 2);
  while (a < start && inWord(a)) a++;
  while (b > end && inWord(b)) b--;
  return html`${a > 0 ? '…' : ''}${clean(text.slice(a, start)).trimStart()}${range ? html`<mark>${clean(text.slice(start, end))}</mark>` : ''}${clean(text.slice(end, b)).trimEnd()}${b < text.length ? '…' : ''}`;
}

/* ----- Larmkoder ----- */
const canonCode = s => String(s || '').toUpperCase().replace(/[^A-Z0-9ÅÄÖ]/g, '').replace(/\d+/g, n => n.replace(/^0+(?=\d)/, ''));
const looksLikeCode = s => {
  const text = String(s || '').trim();
  return /^[A-ZÅÄÖ]{1,5}[\s\-.:]{0,2}\d{1,4}[A-ZÅÄÖ]?$/i.test(text) && !/^(?:PEEP|SIDA)[\s\-.:]*\d/i.test(text);
};
function codeRegex(code, flags = 'i') {
  const parts = canonCode(code).match(/[A-ZÅÄÖ]+|\d+/g) || [];
  if (!parts.length) return /$^/;
  const pattern = parts.map(p => /^\d/.test(p) ? '0*' + p : p).join('[\\s\\-‑–.:]{0,2}');
  return new RegExp('(^|[^\\p{L}\\p{N}])(' + pattern + ')(?![\\p{L}\\p{N}])', flags.includes('u') ? flags : flags + 'u');
}
function matchAlarm(alarms, code) {
  const c = canonCode(code);
  if (!c) return null;
  /* Exakt kod (bara skiljetecken och skiftläge ignoreras) går först. Inledande nollor (E7 = E-07)
     godtas bara när det ger en enda träff, så att E7 och E-07 med olika betydelse aldrig blandas ihop. */
  const raw = t => String(t || '').toUpperCase().replace(/[^A-Z0-9ÅÄÖ]/g, '');
  const singles = Object.entries(alarms || {}).filter(([, e]) => !e.range);
  const exact = singles.find(([key]) => raw(key) === raw(code));
  if (exact) return { key: exact[0], entry: exact[1] };
  const loose = singles.filter(([key]) => canonCode(key) === c);
  if (loose.length === 1) return { key: loose[0][0], entry: loose[0][1] };
  if (loose.length > 1) return null;
  const m = c.match(/^([A-ZÅÄÖ]*)(\d+)$/);
  if (m) for (const [key, entry] of Object.entries(alarms || {})) {
    if (entry.range && canonCode(entry.range[0]) === m[1] && Number(m[2]) >= entry.range[1] && Number(m[2]) <= entry.range[2]) return { key, entry };
  }
  return null;
}
const CODE_LINE = /^(?:[A-Z]{1,4}[-‑–\s]?\d{1,4}[A-Z]?|Err\s?\d{1,3}|(?:Alarm|ALARM|Larm|Error|ERROR|Fel|Fault|FAULT|Code|CODE|Kod)\s?\d{1,4})(?=[\s:–‑-]|$)/;
/* En kort kod (E-23, Err 11, E-90 till E-99) som mönster för radens början, med teckengräns. */
function alarmCodeRe(code) {
  const ls = String(code || '').trim();
  if (!/^[\p{L}\p{N}][\p{L}\p{N}\s\-–‑]{0,15}$/u.test(ls)) return null;
  return new RegExp('^' + ls.split(/[\s\-–‑]+/).map(x => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('[\\s\\-–‑]*') + '(?![\\p{L}\\p{N}])(?![\\-–‑.]\\p{N})', 'iu');
}
/* Hela stycket i manualen som hör till en larmkod: från kodraden till nästa kodrad eller tom rad följd av rubrik. */
function alarmBlock(pageText, lineStart) {
  const lines = pageText.split('\n');
  let pos = 0, start = -1, end = pageText.length;
  const want = normMap(lineStart, true).s;
  if (!want) return null;
  /* En kort kod (E-23) jämförs mot radens början med teckengräns, så att E-23 inte träffar E-23A. */
  const codeRe = alarmCodeRe(lineStart);
  for (let i = 0; i < lines.length; i++) {
    const ln = lines[i];
    if (start < 0) {
      const s = normMap(ln, true).s;
      if (codeRe ? codeRe.test(ln.trim()) : (s.startsWith(want) && !(/\d$/.test(want) && /\d/.test(s[want.length] || '')))) start = pos;
    } else if (CODE_LINE.test(ln.trim()) || /^\d+(\.\d+)*\s+\S/.test(ln.trim())) { end = pos; break; }
    pos += ln.length + 1;
  }
  if (start < 0) return null;
  return { start, end: pageText.slice(0, end).trimEnd().length };
}
function extractCodes(pages) {
  const set = new Set();
  for (const p of pages) for (const ln of p.text.split('\n')) {
    const m = ln.trim().match(CODE_LINE);
    if (m) set.add(m[0].replace(/\s+/g, ' ').trim());
  }
  return [...set];
}
/* Prioriteten står på svenska i larmregistret, även för en manual på engelska. */
const PRIO = { 'hög': ['p-hog', 'text.prioHigh', 'text.high'], 'medelhög': ['p-medel', 'text.prioMedium', 'text.medium'], 'medel': ['p-medel', 'text.prioMedium', 'text.medium'], 'låg': ['p-lag', 'text.prioLow', 'text.low'] };
function prioOf(p) {
  const x = PRIO[String(p || '').toLowerCase()];
  return x ? { cls: x[0], label: T(x[1]), short: T(x[2]) } : null;
}

/* ----- Spärr för personnummer ----- */
function findPNR(text) {
  const hits = [];
  const normalized = String(text || '').normalize('NFKC').replace(/[\p{Pd}−]/gu, '-');
  const re = /(?<!\d)((?:\d{4}-\d{2}-\d{2}|\d{6}(?:\d{2})?))(\s*[-+./]\s*|\s+)?(\d{4})(?!\d)/g;
  for (const [, date, separator, last] of normalized.matchAll(re)) {
    const six = date.replace(/-/g, '').slice(-6);
    if (!/^\d{2}(0[1-9]|1[0-2])(0[1-9]|[12]\d|3[01]|6[1-9]|[78]\d|9[01])$/.test(six)) continue;
    const ten = (six + last).split('').map(Number);
    const luhn = ten.reduce((s, d, i) => { let v = d * (i % 2 === 0 ? 2 : 1); if (v > 9) v -= 9; return s + v; }, 0) % 10 === 0;
    if (luhn || separator || date.includes('-')) hits.push(date + (separator || '') + last);
  }
  return hits;
}

/* Det första fältet i ett formulär som ser ut att innehålla ett personnummer. */
const pnrField = f => [...f.elements].find(x => x.name && findPNR(x.value).length);

/* Ersätter allt som ser ut som personnummer med [borttaget]. Används på uppladdad manualtext innan
   den skickas till AI:n eller sparas. Positionerna räknas i den normaliserade texten, som nästan
   alltid är lika lång som originalet. Annars används den normaliserade texten. */
function maskPNR(text, mark = '[borttaget]') {
  let out = String(text || ''), count = 0;
  /* Varje varv tar bort en träff (siffrorna ersätts), så loopen tar alltid slut. */
  for (;;) {
    const h = findPNR(out)[0];
    if (!h) break;
    const norm = out.normalize('NFKC').replace(/[\p{Pd}−]/gu, '-');
    if (norm.length !== out.length) out = norm;
    const at = norm.indexOf(h);
    if (at < 0) break;
    out = out.slice(0, at) + mark + out.slice(at + h.length);
    count++;
  }
  return { text: out, count };
}

const plainAnswer = text => String(text || '').replace(/\s*\[\d{1,2}\]/g, '').replace(/\*\*/g, '');

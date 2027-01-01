/* Språken: det som testerna sprak-*, demo-engelska och mobil-engelska i run.mjs har gemensamt.
   - langTexts() och codeUse() läser språkfilerna och hur koden i src/js använder dem.
   - wordsOf(kod) är alla ord som får synas på ett språk: språkfilens och exempeldatans.
   - shownText() körs i webbläsaren och samlar allt som syns eller läses upp. strange() plockar ut orden som inte hör
     till språket. Då hittas också text som ligger kvar i koden eller i stilmallen, på vilket språk den än är skriven. */
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { parse } from 'acorn';

const SRC = join(dirname(dirname(fileURLToPath(import.meta.url))), 'src');
const read = file => readFileSync(join(SRC, file), 'utf8');
/* Svenskan är grunden och läses in först, precis som i bygget. */
export const LANG_CODES = readdirSync(join(SRC, 'lang')).map(f => f.replace('.js', '')).sort((a, b) => (b === 'sv') - (a === 'sv') || a.localeCompare(b));

/* ----- Appens kod utan webbläsare: språk, exempeldata och lagring ----- */
export function appBox(files = ['01-util', '02-store', '03-text', '04-ai', '05-ui', '11-courses', '17-words'], extra = {}) {
  const box = { V: {}, UI: {}, STANDALONE: null, console, setTimeout, clearTimeout, requestAnimationFrame: () => 0, addEventListener() {}, navigator: {},
    document: { addEventListener() {}, querySelector: () => null, documentElement: { classList: { toggle() {}, add() {}, remove() {} } } },
    location: { hash: '', protocol: 'file:', href: 'file:///index.html' }, localStorage: { getItem: () => null, setItem() {} }, ...extra };
  box.window = box;
  vm.createContext(box);
  for (const f of ['demo', ...LANG_CODES.slice(1).map(c => 'demo-' + c), ...LANG_CODES.map(c => 'lang/' + c), ...files.map(f => 'js/' + f)]) vm.runInContext(read(f + '.js'), box);
  return code => vm.runInContext(code, box);
}

/* ----- Språkfilerna ----- */
/* { sv: Map(nyckel → text), en: … }. En text som böjs efter talet n är ett objekt med formerna. */
export function langTexts() {
  const run = appBox(['01-util']), texts = run('TEXTS');
  return Object.fromEntries(LANG_CODES.map(c => [c, new Map(Object.entries(texts[c]))]));
}
export const formsOf = t => (typeof t === 'string' ? [t] : Object.values(t));
export const namesIn = t => new Set(formsOf(t).flatMap(s => [...String(s).matchAll(/\{(\w+)\}/g)].map(m => m[1])));

/* Texter som ligger sparade som nyckel och värden, i händelseloggen och i manualernas versionshistorik (tx i
   src/js/01-util.js), och namnen på värdena. De får aldrig tas bort eller byta namn, och texten får aldrig behöva
   fler värden än de som står här: då går rader som redan är sparade inte att läsa. */
export const SAVED = {
  'log.ev.flagged': 'reason', 'log.ev.flagDone': '', 'log.ev.cardMade': 'version', 'log.ev.cardOk': '',
  'log.ev.tipAdded': '', 'log.ev.tipOk': '', 'log.ev.tipNo': '', 'log.ev.tipAnswer': '',
  'log.ev.ver': 'version', 'log.ev.verDate': 'date version', 'log.ev.deviceGone': 'name',
  'log.ev.uploaded': 'n version', 'log.ev.uploadedOcr': 'n ocr version', 'log.ev.verNew': 'old version', 'log.ev.reset': '',
  'log.ev.redoCourse': '', 'log.ev.certsLost': 'n', 'log.ev.codesUnread': '', 'log.ev.codesNone': '', 'log.ev.codesSame': '',
  'log.ev.codesDiff': 'added gone', 'log.ev.noCodes': '', 'log.ev.redoCourses': 'n',
  'log.ev.linked': 'list version', 'log.ev.unlinked': 'list version', 'log.ev.alsoFor': 'list', 'log.ev.andMore': 'list n', 'log.ev.twin': 'device version',
  'log.ev.certMade': 'version', 'log.ev.staffAdded': 'dept', 'log.ev.staffGone': 'dept', 'log.ev.courseReq': 'depts months',
  'log.ev.noDepts': '', 'log.ev.bySettings': '', 'log.ev.courseEdit': '', 'log.ev.coursePub': 'modules questions version',
  'log.ev.courseMade': 'modules questions version', 'log.ev.nModules': 'n', 'rep.nQuestions': 'n', 'time.fullMonths': 'n',
  'log.ev.assume': 'cost min', 'log.ev.report': 'ref urgency', 'device.reportCode': 'code', 'device.reportOut': '',
  'log.ev.status': 'ref status', 'log.ev.comment': 'ref', 'log.ev.modeMail': '', 'log.ev.modeApp': '',
  'card.theManual': '', 'card.noVersion': '', 'ui.earlierVer': '', 'ui.patientQ': '',
  'ui.shortcuts.start': '', 'ui.shortcuts.startQ': '', 'ui.shortcuts.cleanQ': '', 'ui.kinds.clean': '',
  'ai.noClinical': '', 'ai.noExcerpt': '', 'ui.noManual': '',
  'ui.reasons.wrong': '', 'ui.reasons.unclear': '', 'ui.reasons.device': '', 'ui.reasons.other': '',
  'tk.urgency.later': '', 'tk.urgency.today': '', 'tk.urgency.acute': '',
  'store.ticket.new': '', 'store.ticket.doing': '', 'store.ticket.done': ''
};

/* ----- Koden -----
   exact: nycklar som står hela i koden. prefix: början av nycklar som sätts ihop, till exempel 'nav.pages.' + k.
   calls: anrop av T och tx med hela nyckeln och värdena uppräknade. shadow: variabler som heter T. early: texter som
   slås upp när filen läses in och därför inte följer med när språket byts. saved: nycklar som sparas med tx. De som
   sätts ihop slutar på punkt. */
export function codeUse(sections) {
  const use = { exact: new Map(), prefix: new Map(), calls: [], shadow: [], early: [], saved: new Map() };
  const like = new RegExp(`^(?:${sections.join('|')})\\.[\\w.]*$`);
  const add = (map, key, at) => { if (!map.has(key)) map.set(key, at); };
  for (const [, key] of read('index.html').matchAll(/data-(?:text|label)="([^"]+)"/g)) add(use.exact, key, 'index.html');
  for (const file of readdirSync(join(SRC, 'js')).filter(f => f.endsWith('.js'))) {
    const ast = parse(read('js/' + file), { ecmaVersion: 'latest', sourceType: 'script', locations: true, allowAwaitOutsideFunction: true, allowReturnOutsideFunction: true });
    const at = n => `${file}:${n.loc.start.line}`;
    const strings = n => (!n ? [] : n.type === 'Literal' && typeof n.value === 'string' ? [n.value] : n.type === 'ConditionalExpression' ? [...strings(n.consequent), ...strings(n.alternate)] : n.type === 'LogicalExpression' ? [...strings(n.left), ...strings(n.right)] : []);
    const names = p => (!p ? [] : p.type === 'Identifier' ? [p] : p.type === 'ObjectPattern' ? p.properties.flatMap(x => names(x.value || x.argument)) : p.type === 'ArrayPattern' ? p.elements.flatMap(names) : names(p.left || p.argument));
    const visit = (n, parent, inside) => {
      if (!n || typeof n.type !== 'string') return;
      const fn = /Function/.test(n.type);
      const bound = fn ? [...n.params.flatMap(names), ...names(n.id)] : n.type === 'VariableDeclarator' ? names(n.id) : n.type === 'CatchClause' ? names(n.param) : [];
      for (const b of bound) if (b.name === 'T' && !(file === '01-util.js' && n.type === 'FunctionDeclaration' && n.id === b)) use.shadow.push(at(b));
      if (n.type === 'CallExpression' && n.callee.type === 'Identifier') {
        const [a, b] = n.arguments;
        if (n.callee.name === 'T' || n.callee.name === 'tx') {
          if (!inside && n.callee.name === 'T') use.early.push(at(n));
          if (n.callee.name === 'tx') for (const k of a.type === 'BinaryExpression' ? strings(a.left) : strings(a)) add(use.saved, k, at(n));
          const keys = strings(a), given = !b ? [] : b.type === 'ObjectExpression' && b.properties.every(p => p.type === 'Property' && !p.computed) ? b.properties.map(p => p.key.name ?? p.key.value) : null;
          if (keys.length && given) use.calls.push({ keys, given, at: at(n) });
        }
        if (n.callee.name === 'textMap' && a.type === 'Literal') {
          if (b && b.type === 'ArrayExpression') b.elements.forEach(x => add(use.exact, `${a.value}.${x.value}`, at(n))); else add(use.prefix, a.value + '.', at(n));
          return;
        }
      }
      const s = n.type === 'Literal' && typeof n.value === 'string' ? n.value : n.type === 'TemplateLiteral' && n.quasis.length > 1 ? n.quasis[0].value.cooked : '';
      if (like.test(s)) add(n.type === 'TemplateLiteral' || (parent.type === 'BinaryExpression' && parent.left === n) ? use.prefix : use.exact, s, at(n));
      for (const v of Object.values(n)) for (const c of Array.isArray(v) ? v : [v]) if (c && typeof c === 'object') visit(c, n, inside || fn);
    };
    visit(ast, null, false);
  }
  return use;
}

/* Svensk text som står i koden med avsikt: frågorna till AI:n, och ord som appen letar efter i frågor och manualer. */
const SWEDISH_OK = {
  '03-text.js': 'STOP detectLang PRIO',
  '04-ai.js': 'expandQuery UNIT_SYN UNITS EXCERPT_RULES localPrompt warmLocal selectLines CARD_Q autofillMeta ocrPages PHOTO_PROMPT',
  '11-courses.js': 'COURSE_THEMES coursePrompt',
  '16-batch.js': 'MANUAL_WORDS',
  '17-words.js': 'WORD_SMALL WORDS'
};
/* Svensk text i koden som borde ligga i språkfilerna, och namn i SWEDISH_OK som inte längre behövs. Ett ensamt ord med
   små bokstäver och utan mellanslag är en kod eller en adress (besvarad, #enhet-) och räknas inte, inte heller fel som bara utvecklare ser. */
export function swedishInCode() {
  const sv = wordsOf('sv'), en = wordsOf('en'), out = [], left = new Set(Object.entries(SWEDISH_OK).flatMap(([f, l]) => l.split(' ').map(n => f + ' ' + n)));
  /* Varje text för sig: det som står mellan taggarna, och det som står i en etikett. Andra attribut är inte text. */
  const parts = s => {
    const labels = [], keep = (m, v) => { labels.push(v); return ' '; };
    const rest = s.replace(/^([^"<>]*)"(?=[\s>/])/, keep).replace(/\s(?:aria-label|aria-description|aria-valuetext|title|placeholder|alt)="([^"]*)"?/g, keep).replace(/\s[\w:-]+="[^"]*"?/g, ' ');
    return [...labels.map(v => v + ' '), ...rest.split(/<\/?[\w-]+|\/?>/)];
  };
  const swedish = s => /[åäö]/i.test(s) || (/\p{L}\s+\p{L}|^\s*\p{Lu}|^\s+\p{L}|\p{L}\s+$/u.test(s) && s !== 'POST' && tokens(s).some(w => sv.has(w) && !en.has(w)));
  const own = n => (n.id && n.id.name) || (n.expression && n.expression.left && [n.expression.left.object?.name, n.expression.left.property?.name].filter(Boolean).join('.')) || '';
  for (const file of readdirSync(join(SRC, 'js')).filter(f => f.endsWith('.js'))) {
    const ast = parse(read('js/' + file), { ecmaVersion: 'latest', sourceType: 'script', locations: true, allowAwaitOutsideFunction: true, allowReturnOutsideFunction: true });
    const visit = (n, name) => {
      if (!n || typeof n.type !== 'string') return;
      const by = n.type === 'CallExpression' || n.type === 'NewExpression' ? n.callee : null;
      if (by && (by.object?.name === 'console' || /^(?:err|RegExp|\w*Error)$/.test(by.name))) return;
      const s = n.type === 'Literal' && typeof n.value === 'string' ? n.value : n.type === 'TemplateElement' ? n.value.cooked : '';
      if (s && parts(s).some(swedish)) {
        const ok = (SWEDISH_OK[file] || '').split(' ').includes(name);
        if (ok) left.delete(file + ' ' + name); else out.push(`${file}:${n.loc.start.line}: svensk text i koden: ${s.replace(/\s+/g, ' ').trim().slice(0, 80)}`);
      }
      for (const v of Object.values(n)) for (const c of Array.isArray(v) ? v : [v]) if (c && typeof c === 'object') visit(c, name);
    };
    for (const top of ast.body) for (const d of top.declarations || [top]) visit(d, own(d));
  }
  return [...out, ...[...left].map(n => `${n} har ingen svensk text längre. Ta bort namnet ur SWEDISH_OK i test/sprak.mjs`)];
}

/* ----- Orden på skärmen ----- */
/* Koder, serienummer, adresser och ensamma bokstäver är inte ord. Annars skulle inventarienumret MT-10482 göra att MT
   godtogs på engelska. */
const tokens = s => String(s).replace(/https?:\/\/\S+|\S+@\S+|#[\w-]+|\p{Lu}{1,4}-?\d[\w-]*/gu, ' ').toLowerCase().match(/[\p{L}\p{M}]{2,}/gu) || [];
export function wordsOf(code, more = '') {
  const run = appBox(), out = new Set(tokens(more));
  run(`setLang('${code}'); useDemo('${code}')`);
  const collect = v => { if (typeof v === 'string') tokens(v).forEach(w => out.add(w)); else if (v && typeof v === 'object') Object.values(v).forEach(collect); };
  collect(run('BRAND')); collect(run(`LANGS['${code}']`)); collect(run('DEMO'));
  return out;
}
/* Körs i webbläsaren. Text med ett annat lang än sidans räknas inte: den är med avsikt på ett annat språk. */
export function shownText() {
  const own = document.documentElement.lang, out = [];
  const add = (el, what, s) => { if (s && /\p{L}/u.test(s) && el.closest('[lang]').lang === own) out.push([what, s.replace(/\s+/g, ' ').trim()]); };
  const it = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (it.nextNode()) if (!it.currentNode.parentElement.closest('script,style')) add(it.currentNode.parentElement, 'text', it.currentNode.data);
  for (const el of document.body.querySelectorAll('*:not(script,style,symbol,symbol *)')) {
    for (const a of ['aria-label', 'aria-description', 'aria-valuetext', 'title', 'placeholder', 'alt', 'data-tip']) add(el, a, el.getAttribute(a));
    if (el.matches('input:not([type=password],[type=checkbox],[type=radio]),textarea')) add(el, 'value', el.value);
    for (const p of ['::before', '::after']) for (const [, s] of getComputedStyle(el, p).content.matchAll(/"((?:[^"\\]|\\.)*)"/g)) add(el, p, s);
  }
  out.push(['title', document.title], ['description', document.querySelector('meta[name="description"]').content]);
  return out;
}
/* Texterna som har ett ord utanför ordlistan, med orden först. known är det som testet själv har skrivit eller laddat upp,
   till exempel ett filnamn: just den texten räknas bort, inte vart och ett av orden i den. */
export const strange = (texts, words, known = []) => [...new Set(texts.flatMap(([what, s]) => { const odd = [...new Set(tokens(known.reduce((t, k) => t.split(k).join(' '), s)).filter(w => !words.has(w)))]; return odd.length ? [`${odd.join(', ')} (${what}: ${s.slice(0, 90)})`] : []; }))];

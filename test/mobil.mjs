/* Genomgången: alla sidor, flikar, dialoger och lägen i appen, och måtten som ska hålla i mobilbredd.
   Testerna mobil-* och dator-* i run.mjs visar scenerna i ordning, sparar en skärmbild av var och en
   (test/shots/mobil-<namn>.png) och kontrollerar dem med measure() och med accessible() i a11y.mjs.
   Tillkommer en sida, en dialog eller ett läge: lägg till en rad här. */
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { batchFiles, holdPdf } from './filer.mjs';

const PDF = join(dirname(fileURLToPath(import.meta.url)), 'testpump.pdf');

/* En telefon med pekskärm. 360 px är den smalaste bredden som är vanlig. Utan rörelser är allt på plats direkt. */
export const phone = (browser, { width = 360, height = 740, colorScheme = 'light', locale = 'sv-SE' } = {}) =>
  browser.newContext({ locale, viewport: { width, height }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, reducedMotion: 'reduce', colorScheme });

const rest = (p, ms = 80) => p.waitForTimeout(ms);
const see = (p, sel) => p.waitForSelector(sel, { timeout: 8000 });
export const tap = async (p, sel, n = 0) => { await p.locator(sel).nth(n).tap({ timeout: 5000 }); await rest(p); };
const mock = (p, opts) => p.evaluate(o => Object.assign(window.__MOCK_OPTS, o), opts);
/* Öppnar en sida. Dialoger som är kvar från förra scenen stängs först. */
export const visit = async (p, hash) => {
  for (let i = 0; i < 4 && await p.locator('#overlays > *').count(); i++) await p.keyboard.press('Escape');
  await p.evaluate(h => { location.hash = h; }, hash);
  await rest(p);
};
/* Listen med Personal och Ansvarig är dold i mobilen. Där ligger valet i menyn Mer, som har en egen scen. */
export const asRole = async (p, role) => { await p.evaluate(r => document.querySelector(`#railFoot [data-role="${r}"]`).click(), role); await rest(p); };
/* Det som skrivs i ett fält följer språket som visas, precis som när någon använder appen. */
const say = (p, sv, en) => p.evaluate(([a, b]) => (document.documentElement.lang === 'sv' ? a : b), [sv, en]);
const tab = async (p, hash, name) => { await visit(p, hash); await tap(p, `#view [data-tab="${name}"]`); };
/* Byter person under Mina intyg. Personen hör till IVA. */
const signIn = async (p, name) => {
  await visit(p, '#korkort');
  if (await p.locator('[data-act="meForget"]').count()) await tap(p, '[data-act="meForget"]');
  await p.fill('#meName', name);
  await p.fill('#meDept', await say(p, 'IVA', 'ICU'));
  await tap(p, '[data-form="me"] .btn-primary');
  await see(p, '#kkMe .rows');
};
/* Påminnelserna på startsidan, mitt på skärmen så att de syns på bilden. */
const homeDue = async (p, sel) => { await visit(p, '#hem'); await see(p, '#hemDue ' + sel); await p.evaluate(() => document.querySelector('#hemDue').scrollIntoView({ block: 'center' })); };
const ask = async (p, sv, en = sv) => {
  await visit(p, '#fraga');
  await p.fill('.composer textarea', await say(p, sv, en));
  await p.keyboard.press('Enter');
  await p.waitForFunction(() => document.querySelector('.chat-log .msg-a:last-child') && !document.querySelector('.chat-log .typing'), null, { timeout: 9000 });
  await rest(p, 150);
};
/* Sidan för flera manualer, när ingen fil läses eller tolkas. */
const batchCalm = async p => { await p.waitForFunction(() => document.querySelector('.bcard') && !document.querySelector('.bcard .typing'), null, { timeout: 30000 }); await rest(p, 150); };
/* Manualen ser ut att vara uppladdad, men texten finns inte i databasen. På andra språk än svenska har exempelmanualen
   språket sist i sitt id. */
const loseText = (p, id) => p.evaluate(async mid => {
  const db = await window.claude.use('db'), lang = document.documentElement.lang, texts = window.LOTSA_DEMO_TEXTS[lang];
  const { pages, ...m } = { ...window.LOTSA_DEMO.manuals.find(x => x.id === mid), ...(texts && texts.manuals[mid]) };
  await db.doc('manuals/' + mid + (lang === 'sv' ? '' : '-' + lang)).set({ ...m, bundled: false, textPages: pages.length });
}, id);
/* En enhet vars manual är inskannad och tolkad med OCR. Texten följer språket som visas. */
const scanned = async p => p.evaluate(async ([name, title, version, ...text]) => {
  const db = await window.claude.use('db');
  await db.doc('devices/skannad').set({ name, category: 'pump', dept: '' });
  await db.doc('manuals/m-skannad').set({ deviceId: 'skannad', title, version, lang: document.documentElement.lang, uploadedAt: 5, issued: '2019-01-01', pageCount: text.length, ocrPages: text.length, pages: text.map((t, i) => ({ n: i + 1, text: t, ocr: true })) });
}, await say(p, ['Pumpen i förrådet', 'Pumpen i förrådet, bruksanvisning', 'Utgåva 1', '1 Säkerhet\n\nVARNING! Använd inte pumpen nära brandfarliga gaser.', '2 Skötsel\n\nTorka av höljet med en fuktig duk efter varje rengöring. Använd aldrig aceton.'],
  ['Pump in the store room', 'Pump in the store room, instructions for use', 'Issue 1', '1 Safety\n\nWARNING! Do not use the pump near flammable gases.', '2 Care\n\nWipe the casing with a damp cloth after each use. Never use acetone.']));
/* Lägger till n enheter i rutan Lägg till en likadan enhet, utöver de from som redan är tillagda. */
const addTwins = async (p, n, from = 0) => {
  for (let i = 0; i < n; i++) {
    await p.fill('#twInv', 'MT-1048' + (3 + from + i));
    await tap(p, '.modal form .btn-primary');
    await p.waitForFunction(k => document.querySelectorAll('.picks-new li').length === k, i + 1, { timeout: 5000 });
  }
};
const midScreen = (p, sel) => p.evaluate(q => document.querySelector(q).scrollIntoView({ block: 'center' }), sel);
const lookUp = async (p, code) => {
  await visit(p, '#larm');
  await p.fill('#alCode', code);
  await p.keyboard.press('Enter');
  await p.waitForFunction(c => document.querySelector('#alOut').textContent.includes(c) && !document.querySelector('#alOut .typing'), code, { timeout: 8000 });
  await rest(p, 150);
};
const photo = async (p, id = '') => {
  await visit(p, '#larm');
  await tap(p, '#view [data-act="photo"]');
  if (id) await tap(p, `[data-act="photoDemo"][data-id="${id}"]`);
};
/* Svarar på frågan som visas i kursen om Flow 300, rätt eller fel. På de andra språken ligger bara frågans texter, i
   samma ordning. Rätt svar står i den svenska exempeldatan. */
const answer = async (p, right) => {
  await p.evaluate(ok => {
    const text = document.querySelector('.kq').textContent.trim(), base = window.LOTSA_DEMO.courses.find(c => c.id === 'c-flow300').questions;
    const set = [base, ...Object.values(window.LOTSA_DEMO_TEXTS).map(t => t.courses['c-flow300'].questions)].find(l => l.some(x => x.q === text)), i = set.findIndex(x => x.q === text);
    const want = set[i].options[ok ? base[i].correct : (base[i].correct + 1) % 4];
    [...document.querySelectorAll('.opt')].find(b => b.querySelector('.opt-t').textContent.trim() === want).click();
  }, right);
  await see(p, '.kfb');
};
const finishCourse = async (p, right) => {
  while (await p.locator('[data-act="kNext"]').count()) await tap(p, '[data-act="kNext"]');
  for (let i = 0; i < 12 && !(await p.locator('.kscore').count()); i++) {
    if (!(await p.locator('.kfb').count())) await answer(p, right);
    await tap(p, '[data-act="kNextQ"]');
  }
  await see(p, '.kscore');
};

/* En scen är ett namn och stegen dit. De som inte börjar med visit() fortsätter där den förra slutade. */
export const STAFF = [
  ['hem', p => visit(p, '#hem')],
  ['hem-forslag-kod', async p => { await p.fill('#omni', 'E-23'); await see(p, '.omni-sug'); }],
  ['hem-forslag-namn', async p => { await p.fill('#omni', 'flow'); await see(p, '.omni-sug'); await rest(p); }],
  ['mer', async p => { await visit(p, '#enheter'); await tap(p, '#tabbar [data-act="more"]'); }],
  ['enheter', p => visit(p, '#enheter')],
  ['enheter-ingen-traff', async p => { await p.fill('#devSearch', 'zzzz'); await rest(p, 200); }],
  ['enhet-fraga', async p => { await p.fill('#devSearch', ''); await visit(p, '#enhet-flow300'); }],
  ['enhet-svar', async p => { await tap(p, '#devPanel .shortcut'); await see(p, '#devPanel .msg-a .excerpt'); await rest(p, 200); }],
  ['enhet-loste-inte', p => tap(p, '#devPanel .solved [data-v="-1"]')],
  ['enhet-loste', async p => { await tap(p, '#devPanel .solved .linkbtn'); await tap(p, '#devPanel .solved [data-v="1"]'); }],
  ['flagga', p => tap(p, '#devPanel [data-act="flag"]')],
  ['kalla', async p => { await visit(p, '#enhet-flow300'); await tap(p, '#devPanel .excerpt'); await see(p, '.drawer .paper'); }],
  ['enhet-snabbkort', p => tab(p, '#enhet-flow300', 'kort')],
  ['steg-for-steg', p => tap(p, '[data-act="cardSteps"]')],
  ['enhet-larmkoder', p => tab(p, '#enhet-flow300', 'larm')],
  ['enhet-larmkod', async p => { await tap(p, '#devPanel .codechip'); await see(p, '#devPanel .alarm-card'); }],
  ['enhet-tips', p => tab(p, '#enhet-flow300', 'tips')],
  ['enhet-manual', async p => { await tab(p, '#enhet-flow300', 'manual'); await p.fill('[data-input="manualSearch"]', await say(p, 'batteri', 'battery')); await rest(p, 400); }],
  ['enhet-qr', p => tab(p, '#enhet-flow300', 'info')],
  ['enhet-felanmald', p => visit(p, '#enhet-vistam5')],
  ['enhet-gammal-manual', p => visit(p, '#enhet-vac20')],
  ['enhet-utan-manual', p => visit(p, '#enhet-cardio12')],
  ['enhet-saknas', p => visit(p, '#enhet-finns-inte')],
  ['fraga', p => visit(p, '#fraga')],
  ['fraga-svar', p => ask(p, 'Hur länge räcker batteriet?', 'How long does the battery last?')],
  ['fraga-larmkod', p => ask(p, 'E-23')],
  ['fraga-saknas', p => ask(p, 'Var sitter säkring X på pumpen?', 'Where is fuse X on the pump?')],
  ['fraga-avvisad', p => ask(p, 'Vilken dos ska jag ge?', 'What dose should I give?')],
  ['fraga-personnummer', p => ask(p, 'Patient 19121212-1212 batteri', 'Patient 19121212-1212 battery')],
  ['fraga-fel', async p => { await mock(p, { aiError: 'internal' }); await ask(p, 'Hur byter jag filter?', 'How do I change the filter?'); await mock(p, { aiError: '' }); }],
  ['larm', p => visit(p, '#larm')],
  ['larm-svar', p => lookUp(p, 'E-23')],
  ['larm-tekniker', p => lookUp(p, 'E-92')],
  ['larm-okand', p => lookUp(p, 'Q-999')],
  ['foto', p => photo(p)],
  ['foto-bild', p => photo(p, 'larm')],
  ['foto-avlast', async p => { await tap(p, '[data-act="photoRead"]'); await see(p, '[data-ph-match] .filecard'); }],
  ['foto-okand', async p => { await photo(p, 'okand'); await tap(p, '[data-act="photoRead"]'); await see(p, '#phPick'); }],
  ['foto-personnummer', async p => { await photo(p, 'pnr'); await tap(p, '[data-act="photoRead"]'); await see(p, '.modal .notice.crit'); }],
  ['felanmalan', async p => { await lookUp(p, 'E-23'); await tap(p, '#alOut [data-act="alarmReport"]'); }],
  ['felanmalan-akut', async p => { await tap(p, '.tk-opt.u-acute'); await see(p, '.modal .notice.crit'); }],
  ['felanmalan-sparad', async p => { await p.fill('#rpWhat', await say(p, 'Displayen är svart.', 'The display is black.')); await tap(p, '[data-form="report"] .btn-primary'); await see(p, '[data-x="copy"]'); }],
  ['kopiera', async p => { await p.evaluate(() => { navigator.clipboard.writeText = () => Promise.reject(new Error('nekad')); }); await tap(p, '[data-x="copy"]'); await see(p, '.modal textarea[readonly][autofocus]'); }],
  ['natt-utan-manual', async p => { await visit(p, '#enhet-cardio12'); await visit(p, '#natt'); }],
  ['natt-valj', p => tap(p, '[data-act="nChange"]')],
  ['natt', async p => { await tap(p, '.npick [data-id="flow300"]'); await see(p, '.ngrid'); }],
  ['natt-start', async p => { await tap(p, '.nbtn[data-k="start"]'); await see(p, '#nOut ol'); }],
  ['natt-larm', p => tap(p, '.nbtn[data-k="alarm"]')],
  ['natt-larm-svar', async p => { await p.fill('#nCode', 'E-23'); await p.keyboard.press('Enter'); await see(p, '.nview .alarm-card'); await rest(p); }],
  ['natt-rengoring', async p => { await tap(p, '.nbtn[data-k="clean"]'); await see(p, '#nOut ol'); }],
  ['natt-fraga', async p => { await p.fill('#nQ', await say(p, 'Hur låser jag knapparna?', 'How do I lock the keys?')); await p.keyboard.press('Enter'); await see(p, '#nOut .a-actions'); await rest(p); }],
  ['korkort', p => visit(p, '#korkort')],
  ['kurs', p => visit(p, '#kurs-flow300')],
  ['kurs-modul', p => tap(p, '[data-act="kStart"]')],
  ['kurs-fraga', async p => { while (await p.locator('[data-act="kNext"]').count()) await tap(p, '[data-act="kNext"]'); await see(p, '.opt'); }],
  ['kurs-fel-svar', p => answer(p, false)],
  ['kurs-underkand', async p => { await finishCourse(p, false); await p.evaluate(() => document.querySelectorAll('.kwrong').forEach(d => { d.open = true; })); }],
  ['kurs-godkand', async p => { await tap(p, '[data-act="kRetry"]'); await finishCourse(p, true); }],
  ['kurs-intyg', async p => { await p.fill('#kcName', 'Testa Testsson'); await p.fill('#kcDept', await say(p, 'IVA', 'ICU')); await tap(p, '[data-form="kCert"] .btn-primary'); await see(p, '[data-act="certPdf"]'); }],
  ['korkort-mina', p => visit(p, '#korkort')],
  ['korkort-att-gora', p => signIn(p, 'Johan Ek')],
  ['hem-att-gora', p => homeDue(p, '.row a')],
  ['kurs-granskas', p => visit(p, '#kurs-arc200')],
  ['skannad-svar', async p => { await scanned(p); await visit(p, '#enhet-skannad'); await p.fill('.composer textarea', await say(p, 'Hur rengör jag pumpen?', 'How do I clean the pump?')); await p.keyboard.press('Enter'); await see(p, '.ex-ocr'); await rest(p, 200); }],
  ['skannad-kalla', async p => { await tap(p, '.msg-a .excerpt'); await see(p, '.drawer .paper'); }],
  ['om', p => visit(p, '#om')],
  ['rundtur', async p => { await tap(p, '[data-act="tour"]:visible'); await see(p, '.tour-pop'); await tap(p, '.tour-pop [data-t="next"]'); await p.waitForFunction(() => document.querySelector('.tour-pop .tour-prog').textContent.startsWith('2 ')); await rest(p, 200); }]
];

export const ADMIN = [
  ['ansvarig-hem', p => visit(p, '#hem')],
  ['ansvarig-mer', async p => { await visit(p, '#enheter'); await tap(p, '#tabbar [data-act="more"]'); }],
  ['ansvarig-enheter', p => visit(p, '#enheter')],
  ['ansvarig-enhet', p => visit(p, '#enhet-flow300')],
  ['ansvarig-tips', p => tab(p, '#enhet-flow300', 'tips')],
  ['ansvarig-manual', p => tab(p, '#enhet-flow300', 'manual')],
  ['ansvarig-qr', p => tab(p, '#enhet-flow300', 'info')],
  ['ansvarig-snabbkort', p => tab(p, '#enhet-vac20', 'kort')],
  ['kort-utkast', p => tab(p, '#enhet-arc200', 'kort')],
  ['ansvarig-utan-manual', p => visit(p, '#enhet-cardio12')],
  ['redigera-enhet', async p => { await visit(p, '#enhet-flow300'); await tap(p, '#devHead [data-act="editDevice"]'); }],
  /* Flera enheter med samma manual. De är kvar i resten av scenerna, så att de långa namnen mäts i alla listor. */
  ['likadan-enhet', async p => { await tab(p, '#enhet-flow300', 'manual'); await tap(p, '[data-act="twinNew"]'); }],
  ['likadan-enhet-fel', async p => { await p.fill('#twInv', 'MT-10482'); await tap(p, '.modal form .btn-primary'); await see(p, '.modal [aria-invalid="true"]'); }],
  ['likadan-enhet-klar', p => addTwins(p, 2)],
  ['delad-manual', async p => { await tab(p, '#enhet-flow300', 'manual'); await midScreen(p, '#devShared'); }],
  ['valj-enheter', async p => { await tap(p, '[data-act="shareEdit"]'); await tap(p, '[data-picks] .check'); }],
  ['valj-enheter-andra', async p => { await tap(p, '[data-picks] summary'); await midScreen(p, '[data-picks] details'); }],
  ['delad-manual-manga', async p => { await tab(p, '#enhet-flow300', 'manual'); await tap(p, '[data-act="twinNew"]'); await addTwins(p, 5, 2); await tab(p, '#enhet-flow300', 'manual'); await tap(p, '#devShared summary'); await midScreen(p, '#devShared'); }],
  ['ta-bort-likadan', async p => { await tap(p, '#devShared .rows a'); await tap(p, '#devHead [data-act="editDevice"]'); await tap(p, '[data-act="deleteDevice"]'); await see(p, '[data-x="yes"]'); }],
  ['delad-manual-personal', async p => { await asRole(p, 'staff'); await tab(p, '#enhet-flow300', 'manual'); await midScreen(p, '#devShared'); }],
  ['ny-version-likadana', async p => { await asRole(p, 'admin'); await tab(p, '#enhet-flow300', 'manual'); await tap(p, '#devPanel [data-act="upload"]'); await p.setInputFiles('#upFile', PDF); await p.waitForSelector('[data-u="next"]:not([disabled])', { timeout: 20000 }); await tap(p, '[data-u="next"]'); await midScreen(p, '#upAlso'); }],
  ['ny-version-valda', async p => { await tap(p, '#upAlso summary'); await tap(p, '#upAlso .check'); await midScreen(p, '#upAlso .check'); }],
  ['manual-som-finns', async p => { await visit(p, '#enhet-cardio12'); await tap(p, '[data-act="shareUse"]'); }],
  ['hem-likadana', async p => { await visit(p, '#hem'); await p.fill('#omni', 'flow'); await see(p, '[data-act="omniAll"]'); }],
  ['fraga-delad', p => ask(p, 'Hur länge räcker batteriet?', 'How long does the battery last?')],
  ['felanmalan-delad', async p => { await tap(p, '.msg-a:last-child .solved [data-v="-1"]'); await tap(p, '.msg-a:last-child [data-act="report"], .msg-a:last-child [data-act="solvedReport"]'); await see(p, '[data-form="report"]'); }],
  ['larm-delad', p => lookUp(p, 'E-23')],
  ['foto-likadana', async p => { await photo(p, 'larm'); await tap(p, '[data-act="photoRead"]'); await see(p, '#phPick'); }],
  ['oversikt', async p => { await visit(p, '#oversikt'); await see(p, '[data-chart="line"] svg'); await rest(p, 150); }],
  ['oversikt-tabeller', async p => { for (let i = await p.locator('[data-act="vizTable"]').count(); i--;) await tap(p, '[data-act="vizTable"]', i); }],
  ['rapport', async p => { await visit(p, '#rapport'); await see(p, '[data-rchart] svg'); await rest(p); }],
  ['rapport-tabell', async p => { await tap(p, '[data-act="repDays"][data-n="0"]'); await see(p, '#repFrom'); await tap(p, '[data-act="vizTable"]'); }],
  ['arenden', p => visit(p, '#arenden')],
  ['arende', async p => { await tap(p, '.tk-row'); await see(p, '.modal .tk-status'); }],
  ['arenden-ingen-traff', async p => { await visit(p, '#arenden'); await p.fill('#tkSearch', 'zzzz'); await rest(p, 150); }],
  ['granska-tips', p => tab(p, '#granska', 'tips')],
  ['granska-flaggor', p => tab(p, '#granska', 'flags')],
  ['granska-luckor', p => tab(p, '#granska', 'gaps')],
  ['granska-svara', p => tap(p, '[data-act="gapTip"]')],
  ['kompetens', p => visit(p, '#kompetens')],
  ['kompetens-lagg-till', p => tap(p, '[data-act="kompAdd"]')],
  ['kompetens-ta-bort', async p => { await visit(p, '#kompetens'); await tap(p, '[data-act="kompRemove"]'); }],
  ['kompetens-fornya', p => tab(p, '#kompetens', 'fornya')],
  ['kompetens-kurser', p => tab(p, '#kompetens', 'kurser')],
  ['kurs-publicerad', async p => { await visit(p, '#kursadmin-flow300'); await see(p, '.kactions'); }],
  ['kurs-utkast', async p => { await visit(p, '#kursadmin-arc200'); await see(p, '.kactions'); }],
  ['kurs-skapas', async p => { await mock(p, { slow: 4000 }); await tap(p, '.kactions [data-act="courseMake"]'); await tap(p, '[data-x="yes"]'); await see(p, '#kaGen .progress'); }],
  ['manualer', async p => { await tap(p, '[data-act="genStop"]'); await mock(p, { slow: 0 }); await visit(p, '#manualer'); }],
  ['ladda-upp', p => tap(p, '#view .page-head [data-act="upload"]')],
  ['ladda-upp-laser', async p => { await p.evaluate(holdPdf, 1); await p.setInputFiles('#upFile', PDF); await p.waitForFunction(() => / 4$/.test((document.querySelector('#upProgText') || {}).textContent)); }],
  ['ladda-upp-last', async p => { await p.evaluate(() => window.__openGate()); await p.waitForSelector('.up-root .filecard', { timeout: 20000 }); await rest(p, 200); }],
  ['ladda-upp-uppgifter', p => tap(p, '[data-u="next"]')],
  ['ladda-upp-klar', async p => { for (const [id, v] of [['Name', 'Testpump X1'], ['Dept', await say(p, 'Avdelning 24', 'Ward 24')], ['Ver', 'Rev A'], ['Iss', '2025-06-01']]) await p.fill('#up' + id, v); await tap(p, '.up-root form .btn-primary'); await see(p, '.up-root [data-u="open"]'); }],
  ['ladda-upp-samma', async p => { await visit(p, '#manualer'); await tap(p, '#view .page-head [data-act="upload"]'); await p.setInputFiles('#upFile', PDF); await p.waitForSelector('[data-u="next"]:not([disabled])', { timeout: 20000 }); }],
  ['ladda-upp-samma-uppgifter', p => tap(p, '[data-u="next"]')],
  ['manualer-laser', async p => { await visit(p, '#manualer'); await p.evaluate(holdPdf, 1); await tap(p, '#view .page-head [data-act="upload"]'); await p.setInputFiles('#upFile', PDF); await tap(p, '[data-u="later"]'); await see(p, '#manBatch .notice'); }],
  ['flera-laser', async p => { await tap(p, '#manBatch a'); await see(p, '.bcard [role="progressbar"]'); }],
  ['flera', async p => { await tap(p, '[data-act="batchDrop"]'); await p.evaluate(() => window.__openGate()); await visit(p, '#manualer'); await tap(p, '[data-act="batchNew"]'); await see(p, '#bDrop'); }],
  ['flera-kort', async p => { await p.setInputFiles('#bFile', await batchFiles()); await batchCalm(p); }],
  ['flera-ocr', async p => { await mock(p, { slow: 4000 }); await tap(p, '.bcard [data-act="batchOcr"]', 1); await see(p, '.bcard [role="progressbar"]'); }],
  ['flera-osparat', p => visit(p, '#manualer')],
  ['flera-avdelning', async p => { await tap(p, '#manBatch a'); await mock(p, { slow: 0 }); await batchCalm(p); await p.locator('.bcard [name="dept"]').first().fill(await say(p, 'Avdelning 24', 'Ward 24')); await tap(p, '[data-act="batchNext"]'); }],
  ['flera-uppgifter', async p => { await tap(p, '.bcard summary'); await tap(p, '.bcard:has([name="name"]) summary'); }],
  ['flera-fraga', p => tap(p, '[data-act="batchSave"]')],
  ['flera-sparfel', async p => { await mock(p, { failWrite: '^manuals/m-flow300(-\\w+)?$' }); await tap(p, '[data-x="yes"]'); await p.waitForFunction(() => !document.querySelector('.modal') && document.querySelectorAll('.bcard a.btn').length > 2, null, { timeout: 9000 }); await mock(p, { failWrite: '' }); await rest(p, 150); }],
  ['flera-klar', async p => { while (await p.locator('.bcard .b-warn').count()) await tap(p, '.bcard:has(.b-warn) [data-act="batchDrop"]').then(async () => { if (await p.locator('.modal [data-x="yes"]').count()) await tap(p, '.modal [data-x="yes"]'); }); await tap(p, '[data-act="batchSave"]'); await tap(p, '[data-x="yes"]'); await see(p, '#bTools .notice.ok'); await rest(p, 150); }],
  ['kompetens-fornya-vantar', async p => { await tab(p, '#kompetens', 'fornya'); await see(p, '#kompBody .notice.warn'); }],
  ['fraga-oklar', async p => { await loseText(p, 'm-aer5'); await ask(p, 'Hur länge räcker batteriet?', 'How long does the battery last?'); await see(p, '.msg-a .notice.warn'); }],
  ['kurs-utan-text', async p => { await loseText(p, 'm-vac20'); await visit(p, '#kursadmin-vac20'); await see(p, '[data-act="kaReload"]'); }],
  ['logg', p => visit(p, '#logg')],
  ['logg-handelser', p => tab(p, '#logg', 'a')],
  ['installningar', p => visit(p, '#installningar')],
  ['aterstall', p => tap(p, '[data-act="resetDemo"]')]
];

/* Utanför Claude och utan API-nyckel: banderoll, dialog för nyckeln och besked om att AI saknas. */
export const SOLO = [
  ['fristaende-hem', p => visit(p, '#hem')],
  ['fristaende-nyckel', p => tap(p, '#banner [data-act="apiKey"]')],
  ['fristaende-fraga', p => ask(p, 'Hur länge räcker batteriet?', 'How long does the battery last?')],
  ['fristaende-foto', p => photo(p)],
  /* Utan exempeldata och utan egna enheter: så ser appen ut när någon börjar på riktigt. */
  ['tomt-hem', async p => { await asRole(p, 'admin'); await visit(p, '#installningar'); await tap(p, '.switch:has([data-change="demoMode"])'); await visit(p, '#hem'); }],
  ['tomt-manualer', p => visit(p, '#manualer')],
  ['tomt-fornya', p => tab(p, '#kompetens', 'fornya')],
  ['tomt-oversikt', async p => { await visit(p, '#oversikt'); await see(p, '[data-chart="line"] svg'); await rest(p, 150); }]
];

/* Körs i webbläsaren och mäter det som ligger överst: en dialog, menyn, rundturens ruta eller hela sidan.
   Svaret är en lista med fel. Är den tom håller scenen måttet. */
export function measure() {
  const TAP = 44, W = document.documentElement.clientWidth, H = innerHeight, css = getComputedStyle, bad = [];
  const layer = document.querySelector('.tour-pop') || [...document.querySelectorAll('#overlays > *')].at(-1), top = layer || document.querySelector('.app');
  const main = document.querySelector('#main'), root = document.documentElement;
  const what = el => `${el.tagName.toLowerCase()}${[...el.classList].slice(0, 2).map(c => '.' + c).join('')} "${(el.getAttribute('aria-label') || el.innerText || el.value || el.placeholder || '').replace(/\s+/g, ' ').trim().slice(0, 40)}"`;
  /* Tabellernas rubrikrad finns kvar för skärmläsare, i en ruta på 1 px. */
  const forReaders = el => { for (let p = el; p && p !== document.body; p = p.parentElement) if (p.offsetWidth <= 1 && css(p).overflow !== 'visible') return true; return false; };
  const shown = el => el.checkVisibility({ opacityProperty: true, visibilityProperty: true }) && [...el.getClientRects()].some(r => r.width > 1 && r.height > 1) && !forReaders(el);
  const all = [...top.querySelectorAll('*')].filter(shown);
  const wide = el => el.scrollWidth - el.clientWidth;

  /* 1. Tryckytor: minst 44 x 44 px, och inget annat får ligga över. En länk mitt i en mening följer textens radhöjd. */
  const inSentence = el => css(el).display === 'inline' && [...el.parentElement.childNodes].some(n => n.nodeType === 3 && /\p{L}{2}/u.test(n.data)) && !/flex|grid/.test(css(el.parentElement).display);
  const owns = (el, hit) => !!hit && (el.contains(hit) || (!!el.control && el.control === hit) || (hit.closest('label') || {}).control === el);
  const targets = new Set(all.filter(el => el.matches('a[href],button,summary,select,textarea,input,[data-act]') && !el.disabled && !el.matches('.scrim,.drawer-scrim')).map(el => (el.matches('[type=checkbox],[type=radio],[type=file]') && el.labels[0]) || el));
  for (const el of top.querySelectorAll('input[type=file],input[type=checkbox],input[type=radio]')) if (!el.disabled && el.labels[0] && shown(el.labels[0])) targets.add(el.labels[0]); /* fältet kan vara osynligt */
  for (const el of targets) {
    el.scrollIntoView({ block: 'center', inline: 'center' });
    const r = [...el.getClientRects()].find(q => q.width > 1 && q.height > 1), x = Math.min(W - 1, Math.max(1, r.left + r.width / 2)), y = r.top + r.height / 2;
    const at = (dx, dy) => document.elementFromPoint(x + dx, y + dy), hit = at(0, 0);
    if (!owns(el, hit)) { bad.push(`${what(el)} täcks av ${hit ? what(hit) : 'skärmens kant'}`); continue; }
    const reach = (dx, dy) => { let n = 1; for (const s of [-1, 1]) for (let i = 1; n < TAP && owns(el, at(dx * i * s, dy * i * s)); i++) n++; return n; };
    const w = reach(1, 0), h = reach(0, 1);
    if ((w < TAP || h < TAP) && !inSentence(el)) bad.push(`${what(el)} är för liten att trycka på: ${w < TAP ? w : '44 eller mer'} x ${h < TAP ? h : '44 eller mer'} px`);
  }
  main.scrollTop = 0;

  /* 2. Bredden: inget utanför skärmen, inget att dra i sidled och ingen avklippt text. Långa värden i ett fält går att bläddra i. */
  if (root.scrollWidth > W || innerWidth > W || wide(main) > 0) bad.push(`sidan är ${Math.max(root.scrollWidth, innerWidth, main.scrollWidth)} px bred på en skärm med ${W}`);
  if (root.scrollHeight > H) bad.push(`sidan går att rulla ${root.scrollHeight - H} px utanför skärmen`);
  const reported = new Set(), inside = el => { for (let p = el.parentElement; p; p = p.parentElement) if (reported.has(p)) return true; return false; };
  for (const el of all) {
    const r = el.getBoundingClientRect(), flow = css(el).overflowX;
    if ((r.right > W + 1 || r.left < -1) && !inside(el)) { reported.add(el); bad.push(`${what(el)} sticker ut utanför skärmen (${Math.round(r.left)} till ${Math.round(r.right)} av ${W} px)`); } /* bara den yttersta rutan */
    if (wide(el) > 1 && /auto|scroll/.test(flow)) { reported.add(el); bad.push(`${what(el)} måste dras i sidled för att synas (${wide(el)} px)`); }
    if (wide(el) > 1 && /hidden|clip/.test(flow) && !el.matches('input')) bad.push(`${what(el)} har avklippt text (${wide(el)} px)`);
  }

  /* 3. Texten: håller sig i sin ruta och krockar inte med annan text. Texter i olika rullbara lager jämförs inte. */
  const lines = [], walker = document.createTreeWalker(top, NodeFilter.SHOW_TEXT);
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    const el = n.parentElement;
    if (!n.data.trim() || el.closest('option,textarea,.sr') || !shown(el)) continue;
    let box = el, plane = el;
    while (/^(inline|contents)$/.test(css(box).display) && box.parentElement) box = box.parentElement;
    while (plane !== document.body && !/auto|scroll/.test(css(plane).overflowY) && !/fixed|sticky/.test(css(plane).position)) plane = plane.parentElement;
    const range = document.createRange(), b = box.getBoundingClientRect();
    range.selectNodeContents(n);
    for (const r of range.getClientRects()) {
      const over = Math.max(r.right - b.right, b.left - r.left);
      if (over > 5 && !el.closest('svg')) bad.push(`${what(el)} har text ${Math.round(over)} px utanför sin ruta`); /* ett blanksteg får hänga utanför */
      const hit = lines.find(o => o.plane === plane && o.box !== box && Math.min(o.r.right, r.right) - Math.max(o.r.left, r.left) > 3 && Math.min(o.r.bottom, r.bottom) - Math.max(o.r.top, r.top) > 5);
      if (hit) bad.push(`"${n.data.trim().slice(0, 40)}" krockar med "${hit.text}"`);
      lines.push({ r, box, plane, text: n.data.trim().slice(0, 40) });
    }
  }

  /* 4. Fälten: exempeltexten och det valda alternativet får plats, och texten är minst 16 px (annars zoomar iPhone in).
     Ett långt enhetsnamn får kapas i en lista om det som inte syns står i texten under fältet. */
  const pen = document.createElement('canvas').getContext('2d');
  for (const el of all.filter(x => x.matches('input:not([type=checkbox]):not([type=radio]),select,textarea'))) {
    const s = css(el), text = el.matches('select') ? el.selectedOptions[0].text : el.value || el.rows > 1 ? '' : el.placeholder, font = el.matches('select') ? s : css(el, '::placeholder');
    pen.font = `${font.fontWeight} ${font.fontSize} ${font.fontFamily}`;
    const edge = ['borderLeftWidth', 'borderRightWidth', 'paddingLeft', 'paddingRight'].reduce((n, k) => n + parseFloat(s[k]), 0);
    const need = pen.measureText(text).width, room = el.offsetWidth - edge - (el.matches('select') ? 20 : 0); /* listpilen */
    const under = document.getElementById((el.getAttribute('aria-describedby') || '').split(' ')[0]);
    let seen = text.length;
    while (seen && pen.measureText(text.slice(0, seen)).width > room + 1) seen--;
    if (need > room + 1 && !(el.matches('select') && under && under.textContent.includes(text.slice(seen)))) bad.push(`${what(el)} har inte plats för "${text}" (${Math.round(need)} av ${Math.round(room)} px)`);
    if (parseFloat(s.fontSize) < 16) bad.push(`${what(el)} har ${s.fontSize} text`);
  }

  /* 5. En hand: varje dialog har en knapp längst ner, vid tummen. */
  if (layer && !layer.matches('.tour-pop') && !all.some(el => el.matches('button,.btn') && !el.disabled && (r => r.top > H - 120 && r.bottom <= H)(el.getBoundingClientRect()))) bad.push('dialogen saknar knapp längst ner');
  return [...new Set(bad)];
}

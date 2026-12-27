/* ===== Cleamu: skal, navigering och start ===== */
const ROUTE = { name: 'hem', id: '' };
const ROUTES = ['hem', 'enheter', 'fraga', 'larm', 'natt', 'korkort', 'oversikt', 'rapport', 'arenden', 'granska', 'kompetens', 'manualer', 'uppladdning', 'logg', 'installningar', 'om'];
const ADMIN_ROUTES = ['oversikt', 'rapport', 'arenden', 'granska', 'kompetens', 'kursadmin', 'manualer', 'uppladdning', 'logg', 'installningar'];
/* Sidorna i menyn med sin ikon. Namnen ligger i språkfilerna, under nav.pages. */
const NAV_STAFF = [['hem', 'home'], ['enheter', 'grid'], ['fraga', 'chat'], ['larm', 'bell'], ['natt', 'moon'], ['korkort', 'award']];
const NAV_ADMIN = [['oversikt', 'chart'], ['rapport', 'trend'], ['arenden', 'clipboard'], ['granska', 'inbox'], ['kompetens', 'award'], ['manualer', 'book'], ['logg', 'list'], ['installningar', 'gear']];
/* Undersidor som markerar en annan sida i menyn: enhet-x hör till Utrustning, kursen till Apparatkörkort och uppladdning till Manualer. */
const NAV_PARENT = { enhet: 'enheter', kurs: 'korkort', kursadmin: 'kompetens', uppladdning: 'manualer' };
let curView = null, entered = '';

function parseHash() {
  let h = location.hash.replace(/^#/, '');
  try { h = decodeURIComponent(h); } catch (e) { /* behåll som den är */ }
  h = h.trim().toLowerCase();
  if (h.startsWith('enhet-')) return { name: 'enhet', id: h.slice(6) };
  if (h.startsWith('kursadmin-')) return { name: 'kursadmin', id: h.slice(10) };
  if (h.startsWith('kurs-')) return { name: 'kurs', id: h.slice(5) };
  return { name: ROUTES.includes(h) ? h : 'hem', id: '' };
}
const todoCount = () => tips().filter(t => t.status === 'pending').length + flags().filter(f => f.status === 'open').length;
/* Menyn räknar nya ärenden, alltså felanmälningar som MT inte har börjat med. */
const newTickets = () => reports().filter(r => ticketStatus(r) === 'new').length;
const adminCounts = () => ({ granska: todoCount(), arenden: newTickets(), kompetens: courseTodo() });
const navLinks = (list, cur, counts = {}) => list.map(([k, ic]) => html`<a href="#${k}" class="${cur === k ? 'is-on' : ''}" data-tour="nav-${k}">${icon(ic)}${T('nav.pages.' + k)}${counts[k] ? html`<span class="count num">${counts[k]}</span>` : ''}</a>`);
const roleSeg = admin => html`<div class="seg" role="group" aria-label="${T('nav.role')}"><button class="${!admin ? 'is-on' : ''}" data-act="role" data-role="staff">${T('nav.staff')}</button><button class="${admin ? 'is-on' : ''}" data-act="role" data-role="admin">${T('nav.admin')}</button></div>`;
/* Språken står alltid på sitt eget språk, så att den som har hamnat fel hittar tillbaka. I sidomenyn är det en växel,
   i menyn Mer en rad per språk som går att byta till, och i mobilens överkant en knapp till nästa språk i listan. */
const langSeg = () => html`<div class="seg" role="group" aria-label="${T('nav.language')}">${LANG_CODES.map(c => html`<button class="${I18N.code === c ? 'is-on' : ''}" data-act="lang" data-lang="${c}" lang="${c}">${LANGS[c].name}</button>`)}</div>`;
const langRows = () => LANG_CODES.filter(c => c !== I18N.code).map(c => html`<button data-act="lang" data-lang="${c}" lang="${c}" aria-label="${LANGS[c].switchTo}">${icon('globe')}${LANGS[c].name}</button>`);
const langBtn = () => { const c = LANG_CODES[(LANG_CODES.indexOf(I18N.code) + 1) % LANG_CODES.length]; return html`<button class="btn btn-s btn-quiet" data-act="lang" data-lang="${c}" lang="${c}" aria-label="${LANGS[c].switchTo}">${c.toUpperCase()}</button>`; };
const demoLink = () => (S.settings.demoMode ? html`<button data-act="demo">${icon('play')}${T('nav.demo')}</button>` : '');
function drawShell() {
  const cur = NAV_PARENT[ROUTE.name] || ROUTE.name, admin = isAdmin(), counts = S.ready && admin ? adminCounts() : {};
  setHTML($('#nav'), html`${navLinks(NAV_STAFF, cur)}${admin ? html`<div class="nav-group">${T('nav.admin')}</div>${navLinks(NAV_ADMIN, cur, counts)}` : ''}`);
  setHTML($('#railFoot'), html`<div class="role"><span class="role-label">${T('nav.viewAs')}</span>${roleSeg(admin)}<span class="role-label">${T('nav.language')}</span>${langSeg()}</div>
    <nav class="nav" aria-label="${T('common.more')}">${demoLink()}<button data-act="tour">${icon('steps')}${T('nav.tour')}</button><a href="#om" class="${cur === 'om' ? 'is-on' : ''}">${icon('info')}${T('nav.pages.om')}</a></nav>`);
  setHTML($('#topbarRight'), html`${langBtn()}<button class="btn btn-s" data-act="tour" aria-label="${T('nav.startTour')}">${icon('steps', 'ic-s')}${T('nav.tour')}</button>`);
  const tabs = NAV_STAFF.slice(0, 4);
  setHTML($('#tabbar'), html`${tabs.map(([k, ic]) => html`<a href="#${k}" class="${cur === k ? 'is-on' : ''}">${icon(ic)}${T({ fraga: 'nav.ask', larm: 'nav.alarm' }[k] || 'nav.pages.' + k)}</a>`)}<button data-act="more" class="${tabs.some(t => t[0] === cur) ? '' : 'is-on'}">${icon('menu')}${T('common.more')}</button>`);
  let b = '';
  if (S.ready) {
    if (S.sandbox) b = T('nav.inDemo');
    else if (S.slow) b = T('nav.slow');
    else if (!S.live) b = T('nav.noStore');
    else if (S.readOnly) b = T('nav.readOnly');
  }
  const keyBtn = S.ready && !b && needsKey() && !S.prefs.keyBannerHidden;
  if (keyBtn) b = aiWhy() + ' ' + T('nav.worksAnyway');
  setHTML($('#banner'), b ? html`<div class="banner" role="status">${icon('info')}<span>${b}</span>${keyBtn ? html`<button class="btn btn-s" data-act="apiKey">${T('nav.addKey')}</button><button class="btn btn-s btn-quiet" data-act="hideKeyBanner">${T('nav.notNow')}</button>` : ''}</div>` : '');
}

/* ----- Fristående läge: API-nyckel för AI-svar ----- */
ACT.apiKey = () => {
  if (!STANDALONE) return;
  const has = STANDALONE.hasKey();
  modal(html`<form data-form="apiKey">
    <div class="modal-h"><h2 class="h2">${T('nav.keyTitle')}</h2><button type="button" class="btn btn-icon btn-quiet" data-act="closeOverlay" aria-label="${T('common.close')}">${icon('x')}</button></div>
    <div class="modal-b">
      <p>${T('nav.keyInfo')}</p>
      <p class="hint mt8">${T('nav.keyWhere')}</p>
      <div class="field mt14"><label for="akKey">${T('nav.key')}</label><input class="input" id="akKey" name="key" type="password" autocomplete="off" spellcheck="false" placeholder="${has ? STANDALONE.keyHint() : 'sk-ant-...'}"></div>
    </div>
    <div class="modal-f">${has ? html`<button type="button" class="btn btn-danger" data-act="apiKeyClear">${T('nav.keyRemove')}</button>` : ''}<button type="button" class="btn" data-act="closeOverlay">${T('common.cancel')}</button><button class="btn btn-primary">${T('common.save')}</button></div>
  </form>`);
};
async function applyKey() {
  S.caps.sample = STANDALONE.activeSample();
  S.aiOff = false; S.aiNote = '';
  await checkImages(); /* kameraknappen beror på om AI:n kan ta emot bilder */
  closeAllOverlays(); render();
}
FORM.apiKey = f => {
  const key = String(formData(f).key || '').trim();
  if (!key) { toast(T('nav.keyEmpty'), 'crit'); return; }
  if (!/^sk-ant-/.test(key)) { toast(T('nav.keyWrong'), 'crit'); return; }
  if (!STANDALONE.setKey(key)) { toast(T('nav.keyNotSaved'), 'crit'); return; }
  applyKey(); toast(T('nav.keySaved'));
};
ACT.apiKeyClear = () => { STANDALONE.setKey(''); applyKey(); toast(T('nav.keyGone')); };
ACT.hideKeyBanner = () => { S.prefs.keyBannerHidden = true; savePrefs(); render(); };
function render() {
  drawShell();
  const el = $('#view');
  if (!S.ready) setHTML(el, html`<div class="skel" style="height:54px;max-width:420px"></div><div class="skel mt20" style="height:66px"></div><div class="skel mt14" style="height:180px"></div>`);
  const drawn = S.ready && curView.render(el, ROUTE); /* ett löfte när sidan först läser in något */
  document.dispatchEvent(new CustomEvent('lotsa:route')); /* internt namn, se 09-about-tour.js */
  return drawn;
}
function route() {
  const r = parseHash(), prev = ROUTE.name;
  if (curView && curView.leave && entered === prev && prev !== r.name) { curView.leave(); entered = ''; }
  Object.assign(ROUTE, r);
  closeAllOverlays();
  vizTip.hide();
  curView = V[r.name];
  if (curView.enter && entered !== r.name) { curView.enter(); entered = r.name; }
  render();
  const main = $('#main');
  if (main) main.scrollTop = 0;
}
window.addEventListener('hashchange', () => { const demo = takeDemoLink(); route(); tourNav(); if (demo) startDemo(demo.lang); });

ACT.role = el => {
  const role = el.dataset.role === 'admin' ? 'admin' : 'staff';
  if (S.prefs.role === role) return;
  S.prefs.role = role; savePrefs();
  closeAllOverlays();
  toast(role === 'admin' ? T('nav.nowAdmin') : T('nav.nowStaff'));
  if (role === 'staff' && ADMIN_ROUTES.includes(ROUTE.name)) location.hash = '#hem'; else render();
};
/* Det som är skrivet i sidans formulär men inte sparat. Svarar med en funktion som skriver in det igen när sidan har
   ritats om. Sökfält och fält med eget data-change har sitt värde i sidans läge och ritas rätt ändå. Ett formulär för en
   viss sak har data-id: visar sidan sedan något annat, till exempel exempelkursen på det andra språket, skrivs inget in. */
function typedFields(root) {
  const fields = () => [...root.querySelectorAll('input, textarea, select')].filter(x => !x.matches('[type="file"], [type="search"], [data-change]'));
  const tick = x => /^(?:radio|checkbox)$/.test(x.type);
  const key = x => { const f = (x.closest('form') || root).dataset; return [f.form, f.id, x.id, x.name, tick(x) ? x.value : ''].join('|'); };
  const changed = x => (tick(x) ? x.checked !== x.defaultChecked : x.options ? [...x.options].some(o => o.selected !== o.defaultSelected) : x.value !== x.defaultValue);
  const kept = new Map(fields().filter(changed).map(x => [key(x), tick(x) ? x.checked : x.value]));
  return () => fields().filter(x => kept.has(key(x))).forEach(x => {
    const v = kept.get(key(x));
    if (tick(x)) x.checked = v;
    else if (!x.options || [...x.options].some(o => o.value === v)) x.value = v;
    x.dispatchEvent(new Event('input', { bubbles: true })); /* till exempel höjden på ett fält som växer */
  });
}
ACT.lang = async el => {
  const code = el.dataset.lang;
  if (code === I18N.code) return;
  /* Knappen ritas om. Fokus går till samma knapp igen, eller till menyknappen om valet gjordes i menyn Mer. */
  const back = el.closest('#overlays') ? '#tabbar [data-act="more"]' : el.closest('.topbar') ? '.topbar [data-act="lang"]' : focusSel(el);
  S.prefs.lang = code; savePrefs();
  closeAllOverlays();
  useLang(code);
  dropOldChats();
  Object.assign(UI, { dept: '', kompDept: '', tk: { ...UI.tk, dept: '' } }); /* exempelavdelningarna heter något annat nu */
  const putBack = typedFields($('#view'));
  const drawn = render();
  toast(T('nav.nowIn'));
  const b = $(back);
  if (b) b.focus({ preventScroll: true });
  await drawn;
  putBack();
};
/* Byter språk på allt som visas: texterna, exempeldatan och det som står fast i index.html. Den som anropar ritar om. */
function useLang(code) {
  if (!LANG_CODES.includes(code)) code = 'sv';
  setLang(code);
  useDemo(code);
  applySettings();
  document.documentElement.lang = code;
  document.title = T('nav.title');
  $$('[data-text]').forEach(n => { n.textContent = T(n.dataset.text); });
  $$('[data-label]').forEach(n => { n.setAttribute('aria-label', T(n.dataset.label)); });
  const about = $('meta[name="description"]');
  if (about) about.content = T('nav.description'); /* artefakten kan ha en egen sidram */
}
/* Personens eget val gäller först, sedan språket i en länk (#demo-en) och sist webbläsarens språk. Finns webbläsarens
   språk inte i appen visas svenska. */
let linkLang = '';
function myLang() {
  const own = [S.prefs.lang, linkLang, String(navigator.language || '').toLowerCase().split('-')[0]];
  return own.find(c => LANG_CODES.includes(c)) || 'sv';
}
ACT.more = () => {
  const admin = isAdmin(), counts = admin ? adminCounts() : {}, cur = NAV_PARENT[ROUTE.name] || ROUTE.name;
  const w = document.createElement('div');
  setHTML(w, html`<div class="drawer-scrim" data-act="closeOverlay"></div><div class="sheet" role="dialog" aria-label="${T('common.more')}">
    <nav class="nav">${navLinks(NAV_STAFF.slice(4), cur)}${admin ? html`<div class="nav-group">${T('nav.admin')}</div>${navLinks(NAV_ADMIN, cur, counts)}` : ''}
      <div class="nav-group">${BRAND}</div>${demoLink()}<button data-act="tour">${icon('steps')}${T('nav.tour')}</button><a href="#om">${icon('info')}${T('nav.pages.om')}</a>${langRows()}</nav>
    <div class="role" style="margin-top:12px"><span class="role-label">${T('nav.viewAs')}</span>${roleSeg(admin)}</div>
    <button class="btn btn-block sheet-x" data-act="closeOverlay">${T('common.close')}</button></div>`);
  openOverlay(w);
};

watchers.add(() => {
  if (!S.ready) return;
  drawShell();
  if (curView && curView.update) curView.update();
});

/* Själva starten ligger i 99-start.js, så att vyerna i filerna efter den här finns när appen startar. */

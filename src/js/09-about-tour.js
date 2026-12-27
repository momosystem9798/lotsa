/* ===== Cleamu: Om tjänsten, guiden och rundturen ===== */
V.om = {
  get title() { return T('nav.pages.om'); },
  render(el) {
    const ds = DEMO.stats, tot = ds ? sum(ds.questions.map(q => q.n)) : 0, ans = ds ? sum(ds.questions.filter(q => q.a).map(q => q.n)) : 0;
    const night = ds ? sum(ds.hours.filter((_, h) => h >= 22 || h < 6)) / sum(ds.hours) : 0;
    const check = (t, s) => html`<li>${icon('check')}<strong>${t}</strong><span>${s}</span></li>`;
    const feat = (ic, t, s) => html`<div class="feat">${icon(ic)}<strong>${t}</strong><span>${s}</span></div>`;
    setHTML(el, html`
      <section class="about-hero">
        <div>
          <h1 class="h1">${T('about.heroTitle')}</h1>
          <p class="lead">${T('about.lead')}</p>
          <div class="rowflex"><button class="btn btn-primary btn-lg" data-act="demo">${icon('play')}${T('about.startDemo')}</button><button class="btn btn-lg" data-act="tour">${T('nav.tour')}</button><a class="btn btn-lg" href="#hem">${T('about.openApp')}</a></div>
        </div>
        <div class="about-demo" aria-hidden="true">
          <div class="msg-q">${T('about.exQ')}</div>
          <div class="msg-a"><div class="a-body"><p><strong>${T('about.exCause')}</strong> ${T('about.exStopped')}</p><ol><li>${T('about.exStep1')}</li><li>${T('about.exStep2')}</li><li>${T('about.exStep3')} <span class="cite">1</span></li></ol></div>
            <div class="src" style="cursor:default"><span class="src-n">1</span><span class="src-where">${T('about.exWhere')}</span><span class="src-check ok">${icon('check')}${T('about.exChecked')}</span><span class="src-quote">${T('about.exQuote', { alarm: html`<mark>${T('about.exAlarm')}</mark>` })}</span></div></div>
        </div>
      </section>

      <section class="sect"><div class="sect-head"><h2 class="h2">${T('about.problem')}</h2></div>
        <div class="trio">
          <div><h3 class="h3">${T('about.p1Title')}</h3><p>${T('about.p1Text')}</p></div>
          <div><h3 class="h3">${T('about.p2Title')}</h3><p>${T('about.p2Text')}</p></div>
          <div><h3 class="h3">${T('about.p3Title')}</h3><p>${T('about.p3Text')}</p></div>
        </div></section>

      <section class="sect"><div class="sect-head"><h2 class="h2">${T('about.how')}</h2></div>
        <ol class="flow">
          <li><strong>${T('about.h1Title')}</strong><span>${T('about.h1Text')}</span></li>
          <li><strong>${T('about.h2Title')}</strong><span>${T('about.h2Text')}</span></li>
          <li><strong>${T('about.h3Title')}</strong><span>${T('about.h3Text')}</span></li>
          <li><strong>${T('about.h4Title')}</strong><span>${T('about.h4Text')}</span></li>
        </ol></section>

      <section class="sect"><div class="sect-head"><h2 class="h2">${T('about.benefit')}</h2><span class="badge b-demo">${T('common.sampleData')}</span></div>
        <div class="proof">
          <div><b>${T('about.hours', { n: Math.round(ans * DEFAULT_SETTINGS.minutesPerAnswer / 60) })}</b><span>${T('about.b1Text', { min: DEFAULT_SETTINGS.minutesPerAnswer })}</span></div>
          <div><b>${T('common.pct', { n: tot ? Math.round(ans / tot * 100) : 0 })}</b><span>${T('about.b2Text')}</span></div>
          <div><b>${T('common.pct', { n: Math.round(night * 100) })}</b><span>${T('about.b3Text')}</span></div>
        </div>
        <p class="assume">${T('about.b4Text')}</p></section>

      <section class="sect"><div class="sect-head"><h2 class="h2">${T('about.safety')}</h2></div>
        <ul class="checks">
          ${check(T('about.s1Title'), T('about.s1Text'))}
          ${check(T('about.s2Title'), T('about.s2Text'))}
          ${check(T('about.s3Title'), T('about.s3Text'))}
          ${check(T('about.s4Title'), T('about.s4Text'))}
          ${check(T('about.s5Title'), T('about.s5Text'))}
          ${check(T('about.s6Title'), T('about.s6Text'))}
          ${check(T('about.s7Title'), T('about.s7Text'))}
          ${check(T('about.s8Title'), T('about.s8Text'))}
        </ul></section>

      <section class="sect"><div class="sect-head"><h2 class="h2">${T('about.features')}</h2></div>
        <div class="featlist">
          ${feat('chat', T('about.f1Title'), T('about.f1Text'))}
          ${feat('bell', T('about.f2Title'), T('about.f2Text'))}
          ${feat('camera', T('about.f3Title'), T('about.f3Text'))}
          ${feat('book', T('about.f4Title'), T('about.f4Text'))}
          ${feat('steps', T('about.f5Title'), T('about.f5Text'))}
          ${feat('moon', T('common.nightMode'), T('about.f6Text'))}
          ${feat('card', T('common.quickCard'), T('about.f7Text'))}
          ${feat('note', T('about.f8Title'), T('about.f8Text'))}
          ${feat('award', T('common.licence'), T('about.f9Text'))}
          ${feat('clipboard', T('about.f10Title'), T('about.f10Text'))}
          ${feat('chart', T('nav.pages.oversikt'), T('about.f11Text'))}
          ${feat('trend', T('nav.pages.rapport'), T('about.f12Text'))}
          ${feat('search', T('about.f13Title'), T('about.f13Text'))}
        </div></section>

      <section class="sect"><div class="notice">${icon('info')}<div><strong>${T('about.noteTitle')}</strong>${T('about.noteText')}</div></div></section>`);
  }
};

/* ----- Rundturen: så fungerar appens olika delar ----- */
function tourExample() {
  const d = deviceById('flow300'), m = manualFor(d);
  if (!d || !m || !m.card || !m.pages) return;
  const c = chatOf('flow300');
  const res = excerptFromQuote(d, m, m.card.uppstart.sida, m.card.uppstart.citat);
  if (res && !c.msgs.some(x => x.example)) {
    const q = txText(SHORTCUTS.start.q);
    c.msgs.push({ id: uid(), role: 'q', text: q });
    c.msgs.push({ id: uid(), role: 'a', key: 'flow300', deviceId: 'flow300', q, kind: 'start', state: 'done', fb: 0, example: true, shortcut: true, res, logP: Promise.resolve(null) });
  }
  renderLog('flow300');
}
const tourSteps = () => [
  { route: '#hem', sel: '[data-tour="omni"]', title: T('tour.omni.title'), text: T('tour.omni.text') },
  { route: '#enheter', sel: '#devList', title: T('tour.devices.title'), text: T('tour.devices.text') },
  { route: '#enhet-flow300', pre: () => { UI.devTab.flow300 = 'fraga'; }, before: tourExample, sel: '#devPanel .msg-a .excerpt', title: T('tour.ask.title'), text: T('tour.ask.text') },
  { route: '#enhet-flow300', pre: () => { UI.devTab.flow300 = 'fraga'; }, before: tourExample, sel: '#devPanel .msg-a .ex-ref', title: T('tour.source.title'), text: T('tour.source.text') },
  { route: '#larm', before: async () => { const i = $('#alCode'); if (i) i.value = 'E-23'; UI.alarmDev = ''; await runAlarm('E-23', null, $('#alOut')); }, sel: '#alOut', title: T('tour.alarm.title'), text: T('tour.alarm.text') },
  { route: '#enhet-flow300', pre: () => { UI.devTab.flow300 = 'kort'; }, sel: '[data-tour="qcard"]', title: T('tour.card.title'), text: T('tour.card.text') },
  { route: '#natt', pre: () => { NIGHT.deviceId = 'flow300'; NIGHT.picking = false; NIGHT.mode = ''; }, sel: '[data-tour="ngrid"]', title: T('common.nightMode'), text: T('tour.night.text') },
  { route: '#granska', role: 'admin', pre: () => { UI.revTab = 'tips'; }, sel: '#revBody', title: T('tour.review.title'), text: T('tour.review.text') },
  { route: '#oversikt', role: 'admin', sel: '[data-tour="kpis"]', title: T('tour.value.title'), text: T('tour.value.text') },
  { route: '#manualer', role: 'admin', sel: '[data-tour="manuals"]', title: T('tour.versions.title'), text: T('tour.versions.text') },
  { route: '#om', sel: null, title: T('tour.end.title'), text: T('tour.end.text') }
];
ACT.tour = () => {
  if (TOUR.on) return;
  if (!S.settings.demoMode) { toast(T('tour.needsSample')); return; }
  const role = S.prefs.role;
  tourStart({ steps: tourSteps(), label: T('nav.tour'), onEnd: () => {
    S.prefs.tourSeen = true; S.prefs.introHidden = true;
    if (S.prefs.role !== role) { S.prefs.role = role; if (!isAdmin() && ADMIN_ROUTES.includes(ROUTE.name)) location.hash = '#hem'; }
    savePrefs();
    drawShell();
  } });
};

/* ----- Guiden -----
   Går igenom appen steg för steg med en ruta som förklarar det som lyfts fram. Rundturen och demon (15-demo.js)
   använder samma guide. Ett steg har:
     route          sidan som steget visar
     sel            det som lyfts fram. null ger en ruta mitt på skärmen
     title, text    det som står i rutan
     role           'admin' för de ansvarigas sidor, annars visas appen som personal
     pre, before    körs innan sidan ritas och när den är ritad. Får gone(), som är sant om steget har avbrutits
     keep           sant om dialogen från förra steget ska ligga kvar */
const TOUR = { on: false, i: -1, run: 0, busy: false, steps: [], label: '', badge: '', again: false, onEnd: null, block: null, hole: null, pop: null, el: null, from: null };
const waitRoute = () => new Promise(r => {
  const t = setTimeout(r, 700);
  /* Händelsen heter lotsa:route sedan appen hette Lotsa. Den är intern och används av testerna. */
  document.addEventListener('lotsa:route', () => { clearTimeout(t); r(); }, { once: true });
});
/* badge är märkningen i rutan, again lägger till Kör igen i sista steget och onEnd körs när guiden är slut. */
function tourStart({ steps, label, badge = '', again = false, onEnd = null }) {
  if (TOUR.on) return;
  const a = document.activeElement, from = a && a !== document.body ? focusTrace(a) : null;
  closeAllOverlays();
  const box = cls => { const n = document.createElement('div'); n.className = cls; return n; };
  const pop = box('tour-pop');
  for (const [k, v] of Object.entries({ role: 'dialog', 'aria-modal': 'true', 'aria-label': label, 'aria-describedby': 'tourText' })) pop.setAttribute(k, v);
  setHTML(pop, html`<div class="tour-text" id="tourText" aria-live="polite"></div><div class="tour-foot"></div>`);
  pop.style.opacity = '0'; /* syns när det första steget är på plats. Med visibility skulle Nästa inte kunna få fokus direkt. */
  pop.addEventListener('click', e => {
    const b = e.target.closest('[data-t]'), t = b && b.dataset.t;
    if (t === 'next') tourGo(TOUR.i + 1); else if (t === 'prev') tourGo(TOUR.i - 1); else if (t === 'again') tourGo(0); else if (t === 'end') tourEnd();
  });
  Object.assign(TOUR, { on: true, i: -1, busy: false, steps, label, badge, again, onEnd, pop, block: box('tour-block'), hole: box('tour-hole'), el: null, from });
  document.documentElement.classList.add('tour-on');
  document.body.append(TOUR.block, TOUR.hole, TOUR.pop);
  tourGo(0);
}
function tourEnd() {
  if (!TOUR.on) return;
  const { onEnd, from } = TOUR;
  [TOUR.block, TOUR.hole, TOUR.pop].forEach(n => n.remove());
  document.documentElement.classList.remove('tour-on');
  Object.assign(TOUR, { on: false, i: -1, run: TOUR.run + 1, busy: false, steps: [], onEnd: null, block: null, hole: null, pop: null, el: null, from: null });
  closeAllOverlays();
  if (onEnd) onEnd();
  /* Tillbaka till knappen som startade guiden, eller till sidans rubrik när guiden slutar på en annan sida. */
  if (!focusFree()) return;
  const back = from && sameAgain(from);
  if (back && shown(back)) back.focus({ preventScroll: true }); else focusHead();
}
async function tourGo(i) {
  if (!TOUR.on || TOUR.busy || i < 0) return;
  if (i >= TOUR.steps.length) { tourEnd(); return; }
  /* Avslutas guiden mitt i ett steg, och kanske startas igen, ska det gamla steget inte fortsätta. */
  const run = ++TOUR.run, gone = () => TOUR.run !== run, s = TOUR.steps[i], keep = !!s.keep && s.keep();
  Object.assign(TOUR, { busy: true, i });
  S.prefs.role = s.role || 'staff';
  if (!keep) closeAllOverlays();
  try {
    if (s.pre) await s.pre(gone);
    if (gone()) return;
    if (location.hash !== s.route) { location.hash = s.route; await waitRoute(); } else if (!keep) render();
    await nextFrame();
    if (gone()) return;
    if (s.before) await s.before(gone);
  } catch (e) { console.warn(TOUR.label + ':', e); }
  if (gone()) return;
  let el = null;
  for (let k = 0; s.sel && k < 20 && !(el = $(s.sel)); k++) { await sleep(70); if (gone()) return; }
  tourDraw();
  /* Ryms inte det som lyfts fram mitt på skärmen med rutan bredvid läggs det överst, så att rutan får plats under. */
  if (el && !el.closest('#overlays')) {
    const free = (window.innerHeight - el.getBoundingClientRect().height) / 2;
    el.scrollIntoView({ block: free < TOUR.pop.offsetHeight + 40 ? 'start' : 'center', inline: 'nearest' });
  }
  await nextFrame();
  if (gone()) return;
  Object.assign(TOUR, { busy: false, el });
  tourPlace();
  TOUR.pop.style.opacity = '';
  const next = $('[data-t="next"]', TOUR.pop);
  if (next) next.focus({ preventScroll: true });
}
/* Webbläsaren får bryta en rad efter bindestrecket i E-23. Här hålls koden ihop. */
const keepCodes = text => String(text).split(/([A-Z]{1,3}-\d+)/).map((x, i) => (i % 2 ? html`<span class="nowrap">${x}</span>` : x));
function tourDraw() {
  const { i, steps, badge, again, pop } = TOUR, s = steps[i], last = i === steps.length - 1;
  setHTML($('.tour-text', pop), html`${badge ? html`<span class="badge b-demo">${badge}</span>` : ''}<h2 class="h3">${s.title}</h2><p>${keepCodes(s.text)}</p>`);
  setHTML($('.tour-foot', pop), html`<span class="tour-prog">${T('tour.progress', { i: i + 1, of: steps.length })}</span><span class="sp"></span>
    ${last && again ? '' : html`<button class="btn btn-s btn-quiet" data-t="end">${T('tour.stop')}</button>`}
    ${i > 0 ? html`<button class="btn btn-s" data-t="prev">${T('common.back')}</button>` : ''}
    ${last && again ? html`<button class="btn btn-s" data-t="again">${T('tour.again')}</button>` : ''}
    <button class="btn btn-s btn-primary" data-t="next">${last ? T('common.done') : T('common.next')}</button>`);
  /* Dialoger som guiden öppnar lämnar plats åt rutan, se .tour-on i styles.css. */
  document.documentElement.style.setProperty('--tour-h', pop.offsetHeight + 'px');
}
/* Lägger rutan bredvid det som lyfts fram: under eller över det på en sida, helst till höger eller vänster om en dialog. */
function tourPlace() {
  if (!TOUR.on || TOUR.busy) return;
  const s = TOUR.steps[TOUR.i], { hole, pop } = TOUR, vw = window.innerWidth, vh = window.innerHeight, pw = pop.offsetWidth, ph = pop.offsetHeight, gap = 12;
  /* Sidan ritas om när data ändras. Då är det den nya rutan som ska lyftas fram. */
  if (s.sel && !(TOUR.el && TOUR.el.isConnected)) TOUR.el = $(s.sel);
  const el = TOUR.el;
  let r = { x: vw / 2, y: vh / 2, w: 0, h: 0 }, x = (vw - pw) / 2, y = (vh - ph) / 2;
  if (el) {
    /* Bara det som syns lyfts fram. I mobilen täcker listerna överst och nederst en del av skärmen. */
    const dlg = el.closest('#overlays'), area = dlg ? { top: 0, bottom: vh } : $('#main').getBoundingClientRect();
    const b = el.getBoundingClientRect(), p = 6, top = clamp(b.top - p, area.top + 8, area.bottom - 60), bottom = clamp(b.bottom + p, top + 40, area.bottom - 8);
    r = { x: clamp(b.left - p, 4, vw - 40), y: top, w: Math.min(b.width + 2 * p, vw - 8), h: bottom - top };
    const midX = clamp(r.x + r.w / 2 - pw / 2, gap, vw - pw - gap), midY = clamp(r.y + r.h / 2 - ph / 2, gap, vh - ph - gap);
    const spots = {
      under: [vh - r.y - r.h - ph, midX, r.y + r.h + gap], over: [r.y - ph, midX, r.y - ph - gap],
      right: [vw - r.x - r.w - pw, r.x + r.w + gap, midY], left: [r.x - pw, r.x - pw - gap, midY]
    };
    const order = dlg ? ['right', 'left', 'under', 'over'] : ['under', 'over', 'right', 'left'];
    const spot = order.map(k => spots[k]).find(([room]) => room >= 20);
    /* Finns ingen plats bredvid läggs rutan i nedre högra hörnet, där den täcker minst av texten. */
    [x, y] = spot ? spot.slice(1) : [Math.max(gap, vw - pw - gap), Math.max(gap, vh - ph - 16)];
  }
  Object.assign(hole.style, { left: r.x + 'px', top: r.y + 'px', width: r.w + 'px', height: r.h + 'px' });
  Object.assign(pop.style, { left: x + 'px', top: y + 'px' });
}
/* Webbläsarens Bakåt och Framåt, i mobilen ofta en svepning, byter steg. Annars skulle sidan bytas under rutan.
   Körs när sidan har ändrats (10-app.js). Guidens egna sidbyten går till stegets sida och gör inget här. */
function tourNav() {
  const { on, i, steps } = TOUR, at = k => !!steps[k] && steps[k].route === location.hash;
  if (!on || at(i)) return;
  TOUR.busy = false; /* ett steg som håller på att byggas avbryts */
  if (!i) tourEnd(); else tourGo(!at(i - 1) && at(i + 1) ? i + 1 : i - 1);
}
window.addEventListener('resize', debounce(tourPlace, 120));
document.addEventListener('scroll', debounce(tourPlace, 60), true);
watchers.add(() => { if (TOUR.on) requestAnimationFrame(tourPlace); });
/* Page Up och Page Down är knapparna på en fjärrkontroll för presentationer. */
document.addEventListener('keydown', e => {
  if (!TOUR.on) return;
  const go = { ArrowRight: 1, PageDown: 1, ArrowLeft: -1, PageUp: -1 }[e.key];
  if (e.key === 'Escape') { e.preventDefault(); tourEnd(); }
  else if (go) { e.preventDefault(); tourGo(TOUR.i + go); }
  else if (e.key === 'Tab') {
    /* Rutan ligger överst, även över en öppen dialog, så fokus stannar i den. */
    const stops = overlayTabStops(TOUR.pop), at = stops.indexOf(document.activeElement);
    e.preventDefault();
    if (stops.length) stops[at < 0 ? (e.shiftKey ? stops.length - 1 : 0) : (at + (e.shiftKey ? -1 : 1) + stops.length) % stops.length].focus();
  }
});

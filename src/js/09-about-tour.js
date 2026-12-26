/* ===== Cleamu: Om tjänsten, guiden och rundturen ===== */
V.om = {
  title: 'Om ' + BRAND,
  render(el) {
    const ds = DEMO.stats, tot = ds ? sum(ds.questions.map(q => q.n)) : 0, ans = ds ? sum(ds.questions.filter(q => q.a).map(q => q.n)) : 0;
    const night = ds ? sum(ds.hours.filter((_, h) => h >= 22 || h < 6)) / sum(ds.hours) : 0;
    const check = (t, s) => html`<li>${icon('check')}<strong>${t}</strong><span>${s}</span></li>`;
    const feat = (ic, t, s) => html`<div class="feat">${icon(ic)}<strong>${t}</strong><span>${s}</span></div>`;
    setHTML(el, html`
      <section class="about-hero">
        <div>
          <h1 class="h1">Rätt handgrepp, direkt ur manualen</h1>
          <p class="lead">Klockan tre på natten finns ingen att ringa. ${BRAND} är ett tekniskt användarstöd för medicinteknisk utrustning. Det visar hur utrustningen startas, vad larmet betyder och hur den rengörs, och alltid sidan i tillverkarens bruksanvisning som svaret bygger på.</p>
          <div class="rowflex"><button class="btn btn-primary btn-lg" data-act="demo">${icon('play')}Starta demon, 3 minuter</button><button class="btn btn-lg" data-act="tour">Rundtur</button><a class="btn btn-lg" href="#hem">Öppna appen</a></div>
        </div>
        <div class="about-demo" aria-hidden="true">
          <div class="msg-q">Pumpen visar E-23. Vad gör jag?</div>
          <div class="msg-a"><div class="a-body"><p><strong>Stopp i slangen mellan pumpen och patienten.</strong> Infusionen har stoppats.</p><ol><li>Tryck på TYSTA LARM.</li><li>Följ slangen och kontrollera klämmor, kranar och veck.</li><li>Åtgärda hindret och tryck på START. <span class="cite">1</span></li></ol></div>
            <div class="src" style="cursor:default"><span class="src-n">1</span><span class="src-where">Sida 7, 5.1 Larmkoder</span><span class="src-check ok">${icon('check')}Citat kontrollerat</span><span class="src-quote">”<mark>E-23 OCKLUSION NEDSTRÖMS</mark> (hög prioritet)”</span></div></div>
        </div>
      </section>

      <section class="sect"><div class="sect-head"><h2 class="h2">Problemet</h2></div>
        <div class="trio">
          <div><h3 class="h3">Lappar på maskinerna</h3><p>Handskrivna lathundar tejpas upp, blir gamla och stämmer till slut inte med gällande bruksanvisning.</p></div>
          <div><h3 class="h3">Funktioner som inte används</h3><p>Utrustningen kan mer än personalen hinner lära sig. Manualen ligger i en pärm eller långt ner på intranätet.</p></div>
          <div><h3 class="h3">Ingen att fråga på natten</h3><p>Medicinteknik och tillverkarens support har stängt. Larmet går ändå, och patienten väntar.</p></div>
        </div></section>

      <section class="sect"><div class="sect-head"><h2 class="h2">Så fungerar det</h2></div>
        <ol class="flow">
          <li><strong>Ladda upp manualen</strong><span>Tillverkarens PDF kopplas till enhet, avdelning och version. Skannade sidor tolkas med OCR.</span></li>
          <li><strong>Fråga eller skriv larmkoden</strong><span>I mobilen, på surfplattan eller via QR-koden på enheten. Nattläget har stora knappar.</span></li>
          <li><strong>Svar på svenska med källa</strong><span>Numrerade steg, sida och avsnitt. Citatet kontrolleras ordagrant mot manualtexten.</span></li>
          <li><strong>Ansvariga ser behoven</strong><span>Vanligaste frågorna, kunskapsluckor och gamla manualer samlas i en översikt.</span></li>
        </ol></section>

      <section class="sect"><div class="sect-head"><h2 class="h2">Nyttan</h2><span class="badge b-demo">Exempeldata</span></div>
        <div class="proof">
          <div><b>${nf(Math.round(ans * DEFAULT_SETTINGS.minutesPerAnswer / 60))} timmar</b><span>uppskattad sparad tid per månad på fem enheter, när varje svar sparar ${DEFAULT_SETTINGS.minutesPerAnswer} minuters letande</span></div>
          <div><b>${tot ? Math.round(ans / tot * 100) : 0} %</b><span>av frågorna besvarade direkt ur manualen, utan samtal till MT eller kollega</span></div>
          <div><b>${Math.round(night * 100)} %</b><span>av frågorna ställs mellan 22 och 06, när ingen annan svarar</span></div>
        </div>
        <p class="assume">Siffrorna kommer från appens påhittade exempeldata och visar hur nyttan redovisas för en verksamhet. De är inte uppmätta resultat.</p></section>

      <section class="sect"><div class="sect-head"><h2 class="h2">Säkerhet och regelefterlevnad</h2></div>
        <ul class="checks">
          ${check('Inga patientuppgifter', 'Skriv aldrig patientuppgifter i ' + BRAND + '. Appen kontrollerar fritextfält och stoppar text som ser ut att innehålla personnummer innan den sparas eller skickas till AI.')}
          ${check('Bara manualen som källa', 'Svaret är tillverkarens egen text ur bruksanvisningen, ordagrant. AI:n väljer bara ut avsnittet och skriver aldrig något själv. Hittas inget avsnitt visas inget svar, bara sökträffar och kontakt till MT.')}
          ${check('Källhänvisning', 'Varje utdrag anger manual, version och sida och öppnar sidan i manualen. AI:n kan bara peka på rader som finns i manualen.')}
          ${check('Inga kliniska bedömningar', 'Frågor om dosering och patientinställningar får ett fast besked som hänvisar till ordination och lokala rutiner.')}
          ${check('Hänvisning till medicinteknik', 'Vid fel som kan påverka patientsäkerheten visas ”Kontakta medicinteknik” med numret till MT-jouren.')}
          ${check('Versionshantering', 'Varje svar visar manualens version. Gamla manualer flaggas, och larmregister och snabbkort nollställs när en ny version laddas upp.')}
          ${check('Mänsklig granskning', 'Lokala tips visas först när en ansvarig har godkänt dem. AI-skapade snabbkort är utkast tills de har granskats, och kan först då skrivas ut.')}
          ${check('Spårbarhet', 'Händelseloggen visar vad som ändrats och när. Frågeloggen är anonym och sparar aldrig vem som frågade.')}
        </ul></section>

      <section class="sect"><div class="sect-head"><h2 class="h2">Funktioner</h2></div>
        <div class="featlist">
          ${feat('chat', 'Fråga manualen', 'Per enhet eller över alla. Svaret är avsnittet ur manualen, ordagrant.')}
          ${feat('bell', 'Larmkodsläge', 'Betydelse, orsak och åtgärd direkt ur larmregistret.')}
          ${feat('camera', 'Fotografera displayen', 'Läser av tillverkare, modell och larmkod och öppnar rätt apparat. Bilden sparas aldrig.')}
          ${feat('book', 'Källvisare', 'Manualsidan visas med utdraget överstruket.')}
          ${feat('steps', 'Steg för steg', 'Granskade snabbkort och larmkort, ett handgrepp i taget med stor text.')}
          ${feat('moon', 'Nattläge', 'Stora knappar, dämpat ljus och tre genvägar.')}
          ${feat('card', 'Snabbkort', 'Ersätter de tejpade lapparna och skrivs ut med QR-kod.')}
          ${feat('note', 'Lokala tips', 'Från personalen, tydligt märkta och godkända av ansvarig.')}
          ${feat('award', 'Apparatkörkort', 'Korta kurser ur manualen med prov och kompetensintyg som PDF. Granskas av ansvarig.')}
          ${feat('clipboard', 'Felanmälan till MT', 'Förifylld med enhet, larmkod och det som redan har provats. MT följer ärendet i en ärendekö med status och kommentarer.')}
          ${feat('chart', 'Översikt', 'Frågor, sparad tid, utbildningsbehov och manualer att se över.')}
          ${feat('trend', 'Värderapport', 'Lösta problem utan MT och uppskattad besparing per period, som PDF på en sida.')}
          ${feat('search', 'Reservläge utan AI', 'Snabbkort, larmregister och sökning fungerar ändå.')}
        </div></section>

      <section class="sect"><div class="notice">${icon('info')}<div><strong>Det här är en demo</strong>Enheter, tillverkare, manualer och statistik är påhittade. ${BRAND} är en prototyp. Tjänsten är inte CE-märkt och inte validerad för kliniskt bruk. Inför skarp drift behövs regulatorisk bedömning, informationssäkerhetsgranskning och inloggning via vårdgivarens system.</div></div></section>`);
  }
};

/* ----- Rundturen: så fungerar appens olika delar ----- */
function tourExample() {
  const d = deviceById('flow300'), m = manualFor(d);
  if (!d || !m || !m.card || !m.pages) return;
  const c = chatOf('flow300');
  const res = excerptFromQuote(d, m, m.card.uppstart.sida, m.card.uppstart.citat);
  if (res && !c.msgs.some(x => x.example)) {
    c.msgs.push({ id: uid(), role: 'q', text: SHORTCUTS.start.q });
    c.msgs.push({ id: uid(), role: 'a', key: 'flow300', deviceId: 'flow300', q: SHORTCUTS.start.q, kind: 'start', state: 'done', fb: 0, example: true, shortcut: true, res, logP: Promise.resolve(null) });
  }
  renderLog('flow300');
}
const TOUR_STEPS = [
  { route: '#hem', sel: '[data-tour="omni"]', title: 'Ett fält för allt', text: 'Sök en enhet, skriv en larmkod eller ställ en fråga. Svaren kommer bara ur tillverkarnas bruksanvisningar.' },
  { route: '#enheter', sel: '#devList', title: 'Utrustningsbiblioteket', text: 'Alla enheter med sina manualer. Sök på namn eller filtrera per avdelning. Märkningen visar om en manual behöver ses över eller om en enhet har en öppen felanmälan.' },
  { route: '#enhet-flow300', pre: () => { UI.devTab.flow300 = 'fraga'; }, before: tourExample, sel: '#devPanel .msg-a .excerpt', title: 'Fråga manualen', text: 'Svaret är avsnittet ur tillverkarens bruksanvisning, ordagrant, med de rader som besvarar frågan markerade. ' + BRAND + ' skriver aldrig egen text. Står det inte i manualen visas inget svar.' },
  { route: '#enhet-flow300', pre: () => { UI.devTab.flow300 = 'fraga'; }, before: tourExample, sel: '#devPanel .msg-a .ex-ref', title: 'Källan går att kontrollera', text: 'Varje utdrag anger enhet, manual, version, sida och avsnitt. Ett tryck på utdraget öppnar manualsidan med stycket överstruket.' },
  { route: '#larm', before: async () => { const i = $('#alCode'); if (i) i.value = 'E-23'; UI.alarmDev = ''; await runAlarm('E-23', null, $('#alOut')); }, sel: '#alOut', title: 'Larmkodsläge', text: 'Skriv koden från displayen och få manualens eget larmstycke direkt, med orsak och åtgärd som tillverkaren skrivit dem. Kräver felet tekniker visas numret till MT-jouren.' },
  { route: '#enhet-flow300', pre: () => { UI.devTab.flow300 = 'kort'; }, sel: '[data-tour="qcard"]', title: 'Snabbkort i stället för lappar', text: 'Uppstart, vanliga larm och rengöring med manualens egna rader. AI:n väljer bara ut raderna. Kortet granskas av en ansvarig och skrivs ut med QR-kod till enheten.' },
  { route: '#natt', pre: () => { NIGHT.deviceId = 'flow300'; NIGHT.picking = false; NIGHT.mode = ''; }, sel: '[data-tour="ngrid"]', title: 'Nattläge', text: 'Stora knappar, dämpat ljus och tre genvägar. Uppstart och rengöring visas direkt från snabbkortet, utan väntan.' },
  { route: '#granska', role: 'admin', pre: () => { UI.revTab = 'tips'; }, sel: '#revBody', title: 'Ansvariga godkänner', text: 'Tips från personalen visas först när MT eller vårdenhetschef har godkänt dem. Här hamnar också flaggade svar och frågor som manualen inte kunde besvara. Felanmälningar till MT har en egen ärendekö.' },
  { route: '#oversikt', role: 'admin', sel: '[data-tour="kpis"]', title: 'Nyttan i siffror', text: 'Vad personalen frågar om, vilka enheter som kräver mest stöd, uppskattad sparad tid och när på dygnet behovet finns. Underlag för utbildning och inköp.' },
  { route: '#manualer', role: 'admin', sel: '[data-tour="manuals"]', title: 'Versionskontroll', text: 'Varje svar visar vilken manualversion det bygger på. Gamla manualer flaggas, och larmkoderna jämförs när en ny version laddas upp.' },
  { route: '#om', sel: null, title: 'Det var rundturen', text: 'Prova själv: ställ en egen fråga, ladda upp en PDF som ansvarig eller skriv ut en QR-etikett. Den här sidan sammanfattar problemet, lösningen och säkerheten.' }
];
ACT.tour = () => {
  if (TOUR.on) return;
  if (!S.settings.demoMode) { toast('Rundturen använder exempeldatan. Slå på den under Inställningar.'); return; }
  const role = S.prefs.role;
  tourStart({ steps: TOUR_STEPS, label: 'Rundtur', onEnd: () => {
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
const TOUR = { on: false, i: -1, run: 0, busy: false, steps: [], label: '', badge: '', again: false, onEnd: null, block: null, hole: null, pop: null, el: null };
const waitRoute = () => new Promise(r => {
  const t = setTimeout(r, 700);
  /* Händelsen heter lotsa:route sedan appen hette Lotsa. Den är intern och används av testerna. */
  document.addEventListener('lotsa:route', () => { clearTimeout(t); r(); }, { once: true });
});
/* badge är märkningen i rutan, again lägger till Kör igen i sista steget och onEnd körs när guiden är slut. */
function tourStart({ steps, label, badge = '', again = false, onEnd = null }) {
  if (TOUR.on) return;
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
  Object.assign(TOUR, { on: true, i: -1, busy: false, steps, label, badge, again, onEnd, pop, block: box('tour-block'), hole: box('tour-hole'), el: null });
  document.documentElement.classList.add('tour-on');
  document.body.append(TOUR.block, TOUR.hole, TOUR.pop);
  tourGo(0);
}
function tourEnd() {
  if (!TOUR.on) return;
  const { onEnd } = TOUR;
  [TOUR.block, TOUR.hole, TOUR.pop].forEach(n => n.remove());
  document.documentElement.classList.remove('tour-on');
  Object.assign(TOUR, { on: false, i: -1, run: TOUR.run + 1, busy: false, steps: [], onEnd: null, block: null, hole: null, pop: null, el: null });
  closeAllOverlays();
  if (onEnd) onEnd();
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
function tourDraw() {
  const { i, steps, badge, again, pop } = TOUR, s = steps[i], last = i === steps.length - 1;
  setHTML($('.tour-text', pop), html`${badge ? html`<span class="badge b-demo">${badge}</span>` : ''}<h3 class="h3">${s.title}</h3><p>${s.text}</p>`);
  setHTML($('.tour-foot', pop), html`<span class="tour-prog">${i + 1} av ${steps.length}</span><span class="sp"></span>
    ${last && again ? '' : html`<button class="btn btn-s btn-quiet" data-t="end">Avsluta</button>`}
    ${i > 0 ? html`<button class="btn btn-s" data-t="prev">Tillbaka</button>` : ''}
    ${last && again ? html`<button class="btn btn-s" data-t="again">Kör igen</button>` : ''}
    <button class="btn btn-s btn-primary" data-t="next">${last ? 'Klar' : 'Nästa'}</button>`);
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

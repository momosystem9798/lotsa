/* ===== Cleamu: felanmälan till MT och ärendekön ===== */

/* ----- Ärendet -----
   Ett ärende sparas i samlingen reports. Namnet är kvar från tidigare versioner, så att äldre
   felanmälningar syns i kön. Fälten:
     deviceId, serial (serie- eller inventarienummer, fritext), dept (avdelning), code (larm- eller felkod),
     what (kort beskrivning), tried (det som redan har provats), outOfService (tagen ur drift),
     urgency (later, today eller acute), status (new, doing eller done, se 02-store.js),
     source (nej, saknas, larm eller knapp), comments ({ id: { t, text } } och statusbyten { t, status }),
     createdAt och updatedAt.
   Ärenden ska inte innehålla patientuppgifter. Formuläret säger det, och alla fält passerar samma
   personnummerspärr som chatten. Spärren känner igen personnummer men inte namn.
   Ärendet sparas alltid i appen. Utskick utöver appen sköts av kanalerna i TICKET_CHANNELS. */
const URGENCY = { later: 'Kan vänta', today: 'Behövs idag', acute: 'Akut' };
const URGENCY_RANK = { acute: 0, today: 1, later: 2 };
const TICKET_SOURCE = { nej: 'Nej på "Löste det problemet?"', saknas: 'Det står inte i manualen', larm: 'Larmkod', knapp: 'Knappen Anmäl till MT' };
const urgencyOf = r => (URGENCY[r.urgency] ? r.urgency : 'today');
/* Kort ärendenummer att ange i e-post och samtal. Räknas fram ur id, så exempelärendena får samma nummer varje gång. */
const ticketRef = r => 'FA-' + String(parseInt(hashKey(String(r.id)).slice(1), 36) % 1e6).padStart(6, '0');
/* Ett nytt ärende får ett id vars nummer inte redan används i kön. */
function newTicketId() {
  const used = new Set(reports().map(ticketRef));
  let id = uid();
  for (let i = 0; i < 50 && used.has(ticketRef({ id })); i++) id = uid();
  return id;
}
const ticketDept = r => r.dept || (deviceById(r.deviceId) || {}).dept || '';
/* Exempelärendenas kommentarer ligger i demo.js. Nya kommentarer sparas i databasen och läggs till. */
function ticketComments(r) {
  const base = r.demo ? ((DEMO.reports || []).find(x => x.id === r.id) || {}).comments : null;
  return { ...(base || {}), ...(r.comments || {}) };
}
const ticketDone = r => r.updatedAt || r.decidedAt || r.createdAt || 0;

/* ----- Förifyllt ärende: det personen redan har gjort i appen ----- */
const lookedUp = code => `Slagit upp larmkod ${code} i ${BRAND}.`;
function triedLine(a) {
  if (a.role !== 'a' || a.example) return '';
  const q = `"${trunc(a.q, 90)}"`, no = a.solved === -1 ? ' Löste inte problemet.' : '';
  if (a.state === 'alarm') return lookedUp(a.code || String(a.q || '').toUpperCase()) + no;
  if (a.state === 'fallback') return `Sökt i manualen: ${q}.${no}`;
  if (a.state !== 'done' || !a.res) return '';
  if (a.res.status === 'besvarad') {
    const p = [...new Set((a.res.utdrag || []).map(u => u.page))];
    return `Läst i manualen${p.length ? (p.length === 1 ? ', sida ' : ', sidorna ') + p.join(', ') : ''}: ${q}.${no}`;
  }
  if (a.res.status === 'saknas') return `Frågat ${BRAND}: ${q}. Det står inte i manualen.`;
  return ''; /* avvisade patientfrågor och spärrade frågor tas aldrig med */
}
/* Chattens svar fram till och med upto, en rad per svar. */
function chatTried(key, upto = null) {
  const c = CHATS.get(key), out = [];
  if (!c) return out;
  for (const a of c.msgs) {
    const line = triedLine(a);
    if (line && !out.includes(line)) out.push(line);
    if (a === upto) break;
  }
  return out;
}
function alarmWhat(code, label, { source = '', mt = false } = {}) {
  if (source === 'saknas') return `Larm ${code}. Koden finns inte i manualen.`;
  const head = `Larm ${code}${label ? ', ' + label : ''}.`;
  if (source === 'nej') return head + ' Manualens åtgärder löste inte problemet.';
  return mt ? head + ' Enligt larmregistret ska utrustningen kontrolleras av tekniker.' : head;
}
/* Beskrivningen fylls i med personens egen fråga, eller med larmkoden. Den går att ändra. */
function msgWhat(m, source) {
  if (m.state !== 'alarm') return trunc(m.q, 300);
  const r0 = m.alarm.results[0], code = m.code || String(m.q || '').toUpperCase();
  return alarmWhat(code, r0 ? (r0.block && r0.block.head) || r0.entry.label || '' : '', { source: r0 ? source : 'saknas', mt: !!(r0 && r0.entry.mt) });
}
function ticketFromMsg(m, source) {
  const alarm = m.state === 'alarm', r0 = alarm ? m.alarm.results[0] : null, k = !alarm && m.res && m.res.kallor && m.res.kallor[0];
  return { deviceId: m.deviceId || (r0 ? r0.device.id : '') || (k ? k.deviceId : ''), code: alarm ? m.code || String(m.q || '').toUpperCase() : '',
    steps: r0 && r0.block ? r0.block.steps : [], did: chatTried(m.key, m), what: msgWhat(m, source), source };
}

/* ----- Formuläret -----
   Utan känd enhet (till exempel en fråga över alla enheter) väljer personen enhet i formuläret.
   did är det personen redan har gjort i appen och är förkryssat. steps är manualens åtgärder, som personen
   själv kryssar i. */
function acuteTpl(dev, on) {
  const c = contactsOf(dev), name = c.mt.name || 'MT-jour', tel = c.mt.phone ? html`<a class="code tk-tel" href="${telHref(c.mt.phone)}">${c.mt.phone}</a>` : '';
  if (!on) return html`<p class="hint">Vid akuta fel: ring ${name}${tel ? html` på ${tel}` : ' enligt avdelningens rutin'}.</p>`;
  return html`<div class="notice crit">${icon('phone')}<div><strong>Akut fel: ring ${name} nu${tel ? html`, ${tel}` : ''}</strong>Felanmälan i appen ersätter inte samtalet. Spara den ändå, så att MT har uppgifterna.</div></div>`;
}
function openReport({ deviceId = '', code = '', what = '', did = [], steps = [], source = 'knapp' } = {}) {
  const dev = deviceById(deviceId), devs = devices();
  if (!dev && !devs.length) return;
  const me = S.prefs.me || {}, dept = me.dept || (dev && dev.dept) || '', serial = dev ? dev.inventoryNo || '' : '';
  const rest = (steps || []).filter(s => !did.includes(s));
  modal(html`<form data-form="report" data-id="${dev ? dev.id : ''}" data-source="${TICKET_SOURCE[source] ? source : 'knapp'}" data-autoserial="${serial}" data-autodept="${dept}">
    <div class="modal-h"><h2 class="h2">Felanmälan till MT</h2><button type="button" class="btn btn-icon btn-quiet" data-act="closeOverlay" aria-label="Stäng">${icon('x')}</button></div>
    <div class="modal-b">
      ${dev ? html`<div class="filecard">${devIcon(dev)}<div class="grow"><strong>${dev.name}</strong><div class="small muted">${[makerLine(dev), dev.dept].filter(Boolean).join(', ')}</div></div></div>`
        : html`<div class="field"><label for="rpDev">Enhet</label><select class="select" id="rpDev" name="dev" required data-change="rpDev"><option value="">Välj enhet</option>${devs.map(d => html`<option value="${d.id}">${d.name}</option>`)}</select></div>`}
      <div class="formgrid">
        <div class="field"><label for="rpSerial">Serie- eller inventarienummer</label><input class="input" id="rpSerial" name="serial" value="${serial}" maxlength="60" autocomplete="off"><span class="hint">Står på enhetens märkning. Ändra om det gäller en annan enhet av samma modell.</span></div>
        <div class="field"><label for="rpDept">Avdelning</label><input class="input" id="rpDept" name="dept" value="${dept}" list="rpDepts" required maxlength="60" autocomplete="off"><datalist id="rpDepts">${depts().map(x => html`<option value="${x}"></option>`)}</datalist></div>
        <div class="field"><label for="rpCode">Larm- eller felkod</label><input class="input code" id="rpCode" name="code" value="${code}" maxlength="30" autocomplete="off" autocapitalize="characters"></div>
        <div class="field"><span class="label">Tagen ur drift</span><label class="switch"><input type="checkbox" name="oos" id="rpOos"><span>Enheten är märkt och undanställd</span></label></div>
        <div class="field full"><label for="rpWhat">Kort beskrivning</label><textarea class="textarea" id="rpWhat" name="what" required maxlength="800" placeholder="Vad hände? Skriv inga patientuppgifter.">${what}</textarea></div>
        ${did.length || rest.length ? html`<div class="field full"><span class="label">Vad har du redan provat?</span>
          ${did.map(t => html`<label class="check"><input type="checkbox" name="tried" value="${t}" checked><span>${t}</span></label>`)}
          ${rest.length ? html`<span class="hint">Åtgärder ur manualen. Kryssa i det du har gjort.</span>${rest.map(t => html`<label class="check"><input type="checkbox" name="tried" value="${t}"><span>${t}</span></label>`)}` : ''}</div>` : ''}
        <div class="field full"><label for="rpMore">Annat du har provat</label><input class="input" id="rpMore" name="more" maxlength="300"></div>
        <fieldset class="field full tk-urg" data-change="rpUrg"><legend class="label">Hur brådskande är det?</legend>
          <div class="tk-urg-opts">${Object.entries(URGENCY).map(([k, l]) => html`<label class="tk-opt u-${k}"><input type="radio" name="urgency" value="${k}" ${k === 'today' ? 'checked' : ''}><span>${l}</span></label>`)}</div>
          <div class="tk-acute">${acuteTpl(dev, false)}</div></fieldset>
      </div>
      ${phiNote('Skriv aldrig namn, personnummer eller andra patientuppgifter.')}
    </div>
    <div class="modal-f"><button type="button" class="btn" data-act="closeOverlay">Avbryt</button><button class="btn btn-primary">Spara felanmälan</button></div>
  </form>`, { wide: true });
}
const formDev = f => deviceById(f.dataset.id || (f.elements.dev ? f.elements.dev.value : ''));
CHANGE.rpUrg = el => {
  const f = el.closest('form'), on = !!$('input[name="urgency"][value="acute"]:checked', f), box = $('.tk-acute', f);
  if (!box) return;
  setHTML(box, acuteTpl(formDev(f), on));
  /* Rutan om att ringa ska synas direkt, inte gömmas under dialogens knappar. */
  if (on) box.scrollIntoView({ block: 'nearest' });
};
/* Byter personen enhet fylls nummer och avdelning i på nytt, om de inte har ändrats för hand. */
CHANGE.rpDev = el => {
  const f = el.closest('form'), d = deviceById(el.value), me = S.prefs.me || {};
  for (const [name, v] of [['serial', d ? d.inventoryNo || '' : ''], ['dept', me.dept || (d ? d.dept || '' : '')]]) {
    const i = f.elements[name], key = 'auto' + name;
    if (!i.value.trim() || i.value === f.dataset[key]) { i.value = v; f.dataset[key] = v; }
  }
  CHANGE.rpUrg($('.tk-urg', f));
};
FORM.report = once(async f => {
  const fd = new FormData(f), dev = deviceById(f.dataset.id || String(fd.get('dev') || ''));
  const what = String(fd.get('what') || '').trim(), more = String(fd.get('more') || '').trim();
  if (!what || !dev) return;
  if ([...fd.values()].some(v => findPNR(String(v)).length)) { toast('Texten ser ut att innehålla ett personnummer. Ta bort det och försök igen.', 'crit'); return; }
  const tried = fd.getAll('tried').map(String);
  if (more) tried.push(more);
  const urgency = URGENCY[fd.get('urgency')] ? String(fd.get('urgency')) : 'today', now = Date.now();
  const t = { deviceId: dev.id, serial: String(fd.get('serial') || '').trim(), dept: knownDept(String(fd.get('dept') || ''), [...allDepts(), ...reports().map(ticketDept)]) || dev.dept || '',
    code: String(fd.get('code') || '').trim().toUpperCase(), what, tried, outOfService: !!fd.get('oos'), urgency,
    source: TICKET_SOURCE[f.dataset.source] ? f.dataset.source : 'knapp', status: 'new', createdAt: now, updatedAt: now };
  try { t.id = await addDoc('reports', t, newTicketId()); } catch (e) { toast('Felanmälan kunde inte sparas. Försök igen.', 'crit'); return; }
  audit('report', dev.id, `Felanmälan ${ticketRef(t)} skapad, ${URGENCY[urgency].toLowerCase()}${t.code ? ', felkod ' + t.code : ''}.${t.outOfService ? ' Enheten tagen ur drift.' : ''}`, '');
  ACT.closeOverlay();
  ticketSent(t, dev);
});

/* ----- Var formuläret öppnas -----
   Nej på "Löste det problemet?" (12-report.js), "Det står inte i manualen" och larmkort (mtCard och
   alarmCard i 05-ui.js) och knappen Anmäl till MT på enhetens sida. */
ACT.report = el => {
  const c = REPORT_CTX.get(el.dataset.ctx);
  if (!c) return;
  const m = c.mid ? findMsg(c.mid) : null;
  openReport({ deviceId: c.deviceId, code: c.code, steps: c.steps, source: c.source,
    did: m ? chatTried(m.key, m) : c.code ? [lookedUp(c.code)] : [],
    what: c.code ? alarmWhat(c.code, c.label, { source: c.source, mt: c.mt }) : m ? msgWhat(m, c.source) : '' });
};
/* Knappen på enhetens sida: den senaste frågan eller larmkoden i chatten fylls i, om den inte redan är löst. En fråga
   som fick svar ur manualen fylls bara i när personen har svarat Nej, annars är den inget fel att anmäla. */
ACT.ticketNew = el => {
  const id = el.dataset.id, c = CHATS.get(id), m = c && [...c.msgs].reverse().find(a => triedLine(a));
  const open = m && m.solved !== 1 && (m.state !== 'done' || m.solved === -1 || m.res.status === 'saknas');
  openReport(open ? { ...ticketFromMsg(m, m.solved === -1 ? 'nej' : 'knapp'), deviceId: id, source: 'knapp' } : { deviceId: id, did: chatTried(id), source: 'knapp' });
};

/* ----- Utskick utöver appen -----
   Varje kanal har id, name, on(inställningar), som avgör om kanalen används, och send(ärende, enhet), som
   körs när ärendet har sparats. send returnerar det bekräftelsen ska visa: { to, href } för en länk eller
   { missing } med en förklaring. En koppling till ett externt ärendesystem läggs till som en ny kanal här:
   send skickar ticketPayload(ärende, enhet) till systemets API, och inställningen ticketMode får ett nytt
   värde. Ärendet finns alltid kvar i appen, även om ett utskick misslyckas. */
const MAIL_RE = /^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/;
function mailFor(dept) {
  const s = S.settings, hit = (s.ticketMail || []).find(x => x && x.to && normKey(x.dept) === normKey(dept));
  return String(hit ? hit.to : s.ticketMailDefault || '').trim();
}
const mailSubject = (r, dev) => `Felanmälan ${ticketRef(r)}: ${dev.name}${r.code ? ' ' + r.code : ''}, ${ticketDept(r) || 'avdelning saknas'}, ${URGENCY[urgencyOf(r)].toLowerCase()}`;
/* mailto med ämnesrad och text. Radbrytningar som CRLF enligt RFC 6068. */
const mailtoHref = (r, dev, to, end = '') => 'mailto:' + to.split(',').map(x => encodeURIComponent(x.trim()).replace(/%40/g, '@')).join(',') +
  '?subject=' + encodeURIComponent(mailSubject(r, dev)) + '&body=' + encodeURIComponent((ticketSummary(r, dev) + end).replace(/\n/g, '\r\n'));
/* Windows öppnar inte länkar till e-postprogrammet som är längre än 2 048 tecken, och säger inget om det. Då kortas
   mejlet: först det som redan har provats, från början (personens egna ord står sist), sedan beskrivningen.
   Mejlet hänvisar till appen bara när MT kan se ärendet där (savedWhere). */
const MAIL_MAX = 2000;
function mailLink(r, dev, to) {
  let href = mailtoHref(r, dev, to), what = r.what;
  if (href.length <= MAIL_MAX) return { href, cut: false };
  const tried = [...(r.tried || [])], end = `\nTexten är förkortad.${savedWhere() === 'shared' ? ` Hela ärendet finns i ${BRAND}.` : ''}`;
  const make = () => { href = mailtoHref({ ...r, what, tried }, dev, to, end); return href.length > MAIL_MAX; };
  while (make() && tried.length) tried.shift();
  while (make() && what.length > 40) what = trunc(r.what, what.length - 20);
  return { href, cut: true };
}
const TICKET_CHANNELS = [
  { id: 'mail', name: 'E-post', on: s => s.ticketMode === 'mail',
    send(r, dev) {
      const to = mailFor(ticketDept(r));
      return to ? { to, ...mailLink(r, dev, to) } : { missing: `Ingen e-postadress till MT är inlagd för ${ticketDept(r) || 'avdelningen'}.` };
    } }
];
/* Ärendet som strukturerad data, för en framtida kanal till ett externt ärendesystem. */
function ticketPayload(r, dev) {
  return { ref: ticketRef(r), status: ticketStatus(r), urgency: urgencyOf(r), dept: ticketDept(r), serial: r.serial || '',
    device: { id: dev.id, name: dev.name, manufacturer: dev.manufacturer || '', model: dev.model || '', inventoryNo: dev.inventoryNo || '' },
    code: r.code || '', what: r.what, tried: r.tried || [], outOfService: !!r.outOfService, createdAt: new Date(r.createdAt).toISOString() };
}
function ticketSummary(r, dev) {
  const head = [`Felanmälan till MT, ärende ${ticketRef(r)}`, `Brådska: ${URGENCY[urgencyOf(r)]}`, `Status: ${TICKET_STATUS[ticketStatus(r)]}`,
    `Enhet: ${dev.name}${makerLine(dev) ? ' (' + makerLine(dev) + ')' : ''}`,
    `Serie- eller inventarienummer: ${(r.serial === undefined ? dev.inventoryNo : r.serial) || 'ej angivet'}`,
    `Avdelning: ${ticketDept(r) || 'ej angiven'}`, `Anmäld: ${dayKey(new Date(r.createdAt))} ${fmtTime(r.createdAt)}`,
    r.code ? `Larm- eller felkod: ${r.code}` : '', `Tagen ur drift: ${r.outOfService ? 'Ja' : 'Nej'}`].filter(Boolean);
  const tried = r.tried && r.tried.length ? ['', 'Redan provat:', ...r.tried.map(t => '- ' + t)] : [];
  return [...head, '', 'Beskrivning:', r.what, ...tried, '', `Skapad i ${BRAND}. Ärenden ska inte innehålla patientuppgifter.`].join('\n');
}
/* Bekräftelsen säger var ärendet finns. Når det inte MT:s ärendekö får det inte se ut så. */
function ticketSent(t, dev) {
  const text = ticketSummary(t, dev), c = contactsOf(dev), acute = t.urgency === 'acute', name = c.mt.name || 'MT-jour';
  const tel = c.mt.phone ? html`<a class="code tk-tel" href="${telHref(c.mt.phone)}">${c.mt.phone}</a>` : '';
  const sent = TICKET_CHANNELS.filter(ch => ch.on(S.settings)).map(ch => ({ id: ch.id, ...ch.send(t, dev) }));
  const mail = sent.find(x => x.id === 'mail'), where = savedWhere(), lost = where === 'memory', other = `${mail && mail.href ? 'Skicka den som e-post' : 'Kopiera sammanfattningen och skicka den'} till MT, eller ring.`;
  const m = modal(html`
    <div class="modal-h"><h2 class="h2">${lost ? 'Felanmälan är inte sparad' : 'Felanmälan sparad'}</h2><button class="btn btn-icon btn-quiet" data-act="closeOverlay" aria-label="Stäng">${icon('x')}</button></div>
    <div class="modal-b">
      ${acute ? html`<div class="notice crit">${icon('phone')}<div><strong>Akut: ring ${name} nu${tel ? html`, ${tel}` : ''}</strong>Ärendet i appen ersätter inte samtalet.</div></div>` : ''}
      ${where === 'shared' ? html`<p>Ärende <strong class="num">${ticketRef(t)}</strong> finns nu i MT:s ärendekö och på enhetens sida.</p>`
        : lost ? html`<div class="notice warn" role="alert">${icon('warn')}<div><strong>MT ser inte ärende ${ticketRef(t)}.</strong>Den här visningen kan inte spara, så ärendet försvinner när sidan stängs. ${other}</div></div>`
        : html`<div class="notice warn">${icon('info')}<div><strong>Ärende ${ticketRef(t)} finns bara i den här webbläsaren.</strong>MT ser det inte från en annan dator. ${other}</div></div>`}
      ${mail ? (mail.href ? html`<div class="tk-mail"><a class="btn btn-primary" href="${mail.href}" target="_blank" rel="noopener" id="tkMailLink">${icon('mail')}Skicka som e-post till MT</a><span class="hint">Till ${mail.to}. E-postprogrammet öppnas med ämnesrad och text ifyllda. Skicka mejlet därifrån.${mail.cut ? ' Texten är förkortad för att få plats. Ska allt med: kopiera sammanfattningen och klistra in den i mejlet.' : ''}</span></div>`
        : html`<div class="notice warn">${icon('info')}<div>${mail.missing}${where === 'shared' ? ' Ärendet finns ändå i appen.' : ''}</div></div>`) : ''}
      <textarea class="textarea" rows="9" readonly aria-label="Sammanfattning av felanmälan">${text}</textarea>
      ${!acute && c.mt.phone ? html`<div class="notice">${icon('phone')}<div><strong>Är felet akut?</strong>Ring ${name}: ${tel}</div></div>` : ''}
    </div>
    <div class="modal-f"><button class="btn" data-act="closeOverlay">Stäng</button><button class="btn ${mail && mail.href ? '' : 'btn-primary'}" data-x="copy">${icon('copy')}Kopiera sammanfattning</button></div>`);
  m.body.addEventListener('click', e => { if (e.target.closest('[data-x="copy"]')) copyText(text, 'Sammanfattningen är kopierad'); });
}

/* ----- Ärendekön för MT ----- */
UI.tk = { st: 'open', urg: '', dept: '', dev: '', q: '' };
const TK_TABS = [['open', 'Öppna'], ['new', 'Ny'], ['doing', 'Pågår'], ['done', 'Klar'], ['all', 'Alla']];
const tkMatch = (r, st) => st === 'all' || (st === 'open' ? ticketOpen(r) : ticketStatus(r) === st);
const tkUrgBadge = r => { const u = urgencyOf(r); return html`<span class="badge ${u === 'acute' ? 'b-crit' : u === 'today' ? 'b-warn' : ''}">${u === 'acute' ? icon('warn') : ''}${URGENCY[u]}</span>`; };
const tkStatusBadge = r => { const s = ticketStatus(r); return html`<span class="badge ${s === 'new' ? 'b-brand' : s === 'done' ? 'b-ok' : 'b-doing'}">${s === 'done' ? icon('check') : s === 'doing' ? icon('clock') : ''}${TICKET_STATUS[s]}</span>`; };
const tkCounts = list => { const n = { new: 0, doing: 0, done: 0 }; list.forEach(r => { n[ticketStatus(r)]++; }); return n; };
const tkSub = n => (n.new || n.doing ? [n.new ? `${n.new} ${n.new === 1 ? 'ny' : 'nya'}` : '', n.doing ? `${n.doing} pågår` : '', n.done ? `${n.done} ${n.done === 1 ? 'klar' : 'klara'}` : ''].filter(Boolean).join(', ') : n.done ? 'Alla klara' : 'Inga ärenden');
function ticketText(r) {
  const d = deviceById(r.deviceId) || {};
  return [ticketRef(r), d.name, d.manufacturer, d.model, r.code, r.what, r.serial, ticketDept(r), ...(r.tried || []), ...Object.values(ticketComments(r)).map(c => c.text || '')].join(' ').toLowerCase();
}
/* Öppna ärenden först, akuta överst och nyast först inom samma brådska. Klara ärenden efter senaste ändring. */
function tkSort(a, b) {
  const oa = ticketOpen(a), ob = ticketOpen(b);
  if (oa !== ob) return oa ? -1 : 1;
  if (oa) return (URGENCY_RANK[urgencyOf(a)] - URGENCY_RANK[urgencyOf(b)]) || ((b.createdAt || 0) - (a.createdAt || 0));
  return ticketDone(b) - ticketDone(a);
}
const tkFiltered = () => { const f = UI.tk, low = f.q.toLowerCase(); return reports().filter(r => (!f.urg || urgencyOf(r) === f.urg) && (!f.dept || ticketDept(r) === f.dept) && (!f.dev || r.deviceId === f.dev) && (!low || ticketText(r).includes(low))); };
function tkRow(r) {
  const d = deviceById(r.deviceId), n = Object.values(ticketComments(r)).filter(c => c.text).length + (r.resolution ? 1 : 0);
  return html`<button type="button" class="row tk-row u-${urgencyOf(r)} ${ticketOpen(r) ? '' : 'is-done'}" data-act="ticketOpen" data-id="${r.id}">
    <span class="row-main"><strong>${d ? d.name : 'Okänd enhet'}${r.code ? html` <span class="code">${r.code}</span>` : ''}</strong>
      <span class="tk-what">${trunc(r.what, 150)}</span>
      <span class="row-sub">${[ticketDept(r), ticketRef(r), 'anmäld ' + fmtWhen(r.createdAt), n ? `${n} ${n === 1 ? 'kommentar' : 'kommentarer'}` : ''].filter(Boolean).join(', ')}</span></span>
    <span class="row-meta">${r.outOfService ? html`<span class="badge">Ur drift</span>` : ''}${tkUrgBadge(r)}${tkStatusBadge(r)}</span></button>`;
}
/* I fristående läge har varje webbläsare sin egen kö. Det ska synas där MT läser den. */
const ownQueue = () => (savedWhere() === 'browser' ? 'Appen körs fristående, så kön finns bara i den här webbläsaren. Ärenden från andra datorer syns inte här.' : '');
const modeLine = () => html`Ärenden skickas ${S.settings.ticketMode === 'mail' ? 'i appen och via e-post' : 'bara i appen'}. <a href="#installningar" data-act="tkSettings">Ändra</a> ${ownQueue()}`;
V.arenden = {
  title: 'Ärenden',
  render(el) {
    if (adminGate(el)) return;
    const all = reports(), ds = [...new Set([...depts(), ...all.map(ticketDept)].filter(Boolean))].sort((a, b) => a.localeCompare(b, 'sv'));
    const devs = devices().filter(d => all.some(r => r.deviceId === d.id));
    if (!ds.includes(UI.tk.dept)) UI.tk.dept = '';
    if (!devs.some(d => d.id === UI.tk.dev)) UI.tk.dev = '';
    const opt = (k, v, label) => html`<option value="${v}" ${UI.tk[k] === v ? 'selected' : ''}>${label}</option>`;
    setHTML(el, html`<div class="page-head"><h1 class="h1">Ärenden</h1>${S.settings.demoMode ? html`<span class="badge b-demo">Exempeldata</span>` : ''}</div>
      <p class="page-sub">Felanmälningar från personalen till MT. Akuta ärenden står först. <span id="tkMode">${modeLine()}</span></p>
      <div class="tabs" role="tablist" id="tkTabs" aria-label="Status"></div>
      <div class="tk-bar">
        <div class="searchbox">${icon('search')}<input class="input" id="tkSearch" type="search" placeholder="Sök i ärenden" value="${UI.tk.q}" data-input="tkSearch" aria-label="Sök bland ärenden"></div>
        <select class="select" id="tkUrg" data-change="tkFilter" data-k="urg" aria-label="Brådska">${opt('urg', '', 'Alla brådskegrader')}${Object.keys(URGENCY_RANK).map(k => opt('urg', k, URGENCY[k]))}</select>
        <select class="select" id="tkDept" data-change="tkFilter" data-k="dept" aria-label="Avdelning">${opt('dept', '', 'Alla avdelningar')}${ds.map(x => opt('dept', x, x))}</select>
        <select class="select" id="tkDev" data-change="tkFilter" data-k="dev" aria-label="Enhet">${opt('dev', '', 'Alla enheter')}${devs.map(d => opt('dev', d.id, d.name))}</select>
      </div>
      <div id="tkList"></div>`);
    this.update();
  },
  update() {
    const list = $('#tkList');
    if (!list) return;
    const base = tkFiltered(), f = UI.tk;
    setHTML($('#tkTabs'), TK_TABS.map(([k, l]) => { const n = base.filter(r => tkMatch(r, k)).length; return html`<button role="tab" aria-selected="${String(f.st === k)}" class="${f.st === k ? 'is-on' : ''}" data-act="tkTab" data-tab="${k}">${l}<span class="count num ${k === 'new' && n ? 'hot' : ''}">${n}</span></button>`; }));
    setHTML($('#tkMode'), modeLine());
    const shown = base.filter(r => tkMatch(r, f.st)).sort(tkSort), filtered = f.q || f.urg || f.dept || f.dev || f.st !== 'open';
    setHTML(list, shown.length ? html`<div class="rows tk-rows">${shown.map(tkRow)}</div>`
      : html`<div class="empty"><p>${!reports().length ? 'Inga felanmälningar än.' : f.st === 'open' && !f.q && !f.urg && !f.dept && !f.dev ? 'Inga öppna ärenden.' : 'Inga ärenden matchar filtret.'}</p>${reports().length && filtered ? html`<button class="btn" data-act="tkClear">Visa alla ärenden</button>` : ''}</div>`);
    redrawTicket();
  }
};
ACT.tkTab = el => { UI.tk.st = el.dataset.tab; V.arenden.update(); };
CHANGE.tkFilter = el => { UI.tk[el.dataset.k] = el.value; V.arenden.update(); };
INPUT.tkSearch = el => { UI.tk.q = el.value.trim(); V.arenden.update(); };
ACT.tkClear = () => { UI.tk = { st: 'all', urg: '', dept: '', dev: '', q: '' }; V.arenden.render($('#view')); };
/* Länken Ändra öppnar Inställningar vid panelen för utskick. */
let tkFocus = false;
ACT.tkSettings = () => { tkFocus = true; if (ROUTE.name === 'installningar') focusTkSettings(); };
function focusTkSettings() {
  tkFocus = false;
  requestAnimationFrame(() => { const p = $('#tkSettings'); if (!p) return; p.scrollIntoView({ block: 'start' }); const i = $('input:checked', p); if (i) i.focus({ preventScroll: true }); });
}
document.addEventListener('lotsa:route', () => { if (tkFocus && ROUTE.name === 'installningar') focusTkSettings(); });

/* ----- Ett ärende: status, kommentarer och sammanfattning ----- */
const TK = { o: null, id: '', sig: '' };
function ticketLog(r) {
  const notes = Object.values(ticketComments(r)), out = [...notes];
  /* Äldre anmälningar avslutades med en åtgärd i fältet resolution. */
  if (r.resolution) out.push({ t: r.decidedAt || ticketDone(r), text: r.resolution });
  if (r.status === 'closed' && !notes.some(c => c.status)) out.push({ t: r.decidedAt || ticketDone(r), status: 'done' });
  return [{ t: r.createdAt, text: 'Felanmälan skapad.', sys: true }, ...out.sort((a, b) => (a.t || 0) - (b.t || 0))];
}
function ticketTpl(r) {
  const d = deviceById(r.deviceId), st = ticketStatus(r), to = S.settings.ticketMode === 'mail' && d ? mailFor(ticketDept(r)) : '';
  const serial = r.serial === undefined ? (d && d.inventoryNo) || '' : r.serial;
  return html`
  <div class="modal-h"><div class="grow"><h2 class="h2">${d ? d.name : 'Okänd enhet'}${r.code ? html` <span class="code">${r.code}</span>` : ''}</h2><p class="small muted">Ärende ${ticketRef(r)}, anmält ${fmtWhen(r.createdAt)}</p></div><button type="button" class="btn btn-icon btn-quiet" data-act="closeOverlay" aria-label="Stäng">${icon('x')}</button></div>
  <div class="modal-b">
    <div class="tk-top"><div class="seg tk-status" role="group" aria-label="Status">${Object.entries(TICKET_STATUS).map(([k, l]) => html`<button type="button" class="${st === k ? 'is-on' : ''}" aria-pressed="${String(st === k)}" data-act="ticketSet" data-id="${r.id}" data-v="${k}">${l}</button>`)}</div>
      ${tkUrgBadge(r)}${r.outOfService ? html`<span class="badge b-crit">Tagen ur drift</span>` : ''}</div>
    <dl class="kv tk-kv">
      <dt>Avdelning</dt><dd>${ticketDept(r) || '–'}</dd>
      <dt>Serie- eller inventarienummer</dt><dd>${serial || '–'}</dd>
      ${d && makerLine(d) ? html`<dt>Tillverkare och modell</dt><dd>${makerLine(d)}</dd>` : ''}
      <dt>Brådska</dt><dd>${URGENCY[urgencyOf(r)]}</dd>
      <dt>Underlag</dt><dd>${TICKET_SOURCE[r.source] || 'Felanmälan'}</dd>
      <dt>Beskrivning</dt><dd class="tk-desc">${r.what}</dd>
      ${r.tried && r.tried.length ? html`<dt>Redan provat</dt><dd><ul class="tk-tried">${r.tried.map(t => html`<li>${t}</li>`)}</ul></dd>` : ''}
    </dl>
    <section class="tk-notes" aria-labelledby="tkNotesH"><h3 class="h3" id="tkNotesH">Kommentarer och händelser</h3>
      <ol class="tk-log">${ticketLog(r).map(e => html`<li class="${e.status || e.sys ? 'sys' : ''}"><span class="tk-when">${fmtWhen(e.t)}</span><span>${e.status ? `Status ändrad till ${TICKET_STATUS[e.status]}.` : e.text}</span></li>`)}</ol>
      <form class="tk-add" data-form="ticketComment" data-id="${r.id}"><label class="label" for="tkNote">Ny kommentar</label>
        <textarea class="textarea" id="tkNote" name="text" rows="2" maxlength="600" required placeholder="Till exempel: hämtas för service i eftermiddag. Skriv inga patientuppgifter."></textarea>
        <div><button class="btn btn-s">Lägg till kommentar</button></div></form>
    </section>
  </div>
  <div class="modal-f">
    ${d ? html`<a class="btn" href="#enhet-${d.id}">Visa enheten</a>` : ''}
    ${to ? html`<a class="btn" href="${mailLink(r, d, to).href}" target="_blank" rel="noopener" id="tkMailOut">${icon('mail')}E-post</a>` : ''}
    <button type="button" class="btn" data-act="ticketCopy" data-id="${r.id}">${icon('copy')}Kopiera sammanfattning</button>
  </div>`;
}
ACT.ticketOpen = el => {
  const r = reports().find(x => x.id === el.dataset.id);
  if (!r) return;
  Object.assign(TK, { id: r.id, sig: JSON.stringify(r) });
  /* Har ärendet lämnat listan, till exempel när det blev klart, går fokus till fliken i stället för att försvinna. */
  const back = () => { const tab = document.activeElement === document.body && $('#tkTabs .is-on'); if (tab) tab.focus(); };
  TK.o = modal(ticketTpl(r), { wide: true, onClose: () => { TK.o = null; TK.id = ''; queueMicrotask(back); } });
};
/* Ritar om det öppna ärendet när det har ändrats, här eller av någon annan. Påbörjad kommentar och fokus behålls. */
function redrawTicket() {
  if (!TK.o || !TK.o.body.isConnected) return;
  const r = reports().find(x => x.id === TK.id), sig = r ? JSON.stringify(r) : '';
  if (!r || sig === TK.sig) return;
  TK.sig = sig;
  const body = TK.o.body, a = document.activeElement;
  const sel = a && body.contains(a) ? (a.id ? '#' + a.id : a.dataset.act ? `[data-act="${a.dataset.act}"]${a.dataset.v ? `[data-v="${a.dataset.v}"]` : ''}` : '') : '';
  const note = $('#tkNote', body), keep = note ? note.value : '';
  setHTML(body, ticketTpl(r));
  if (keep) $('#tkNote', body).value = keep;
  const f = sel && $(sel, body);
  if (f) f.focus();
}
/* Efter en ändring i dialogen. Ärendet kan redan ha ritats om medan det sparades, så fokus sätts uttryckligen. */
function ticketFocus(sel) {
  redrawTicket();
  const el = TK.o && $(sel, TK.o.body);
  if (el) el.focus();
}
let tkSaving = ''; /* statusbytet som sparas just nu, så att ett dubbelklick inte ger två händelser */
ACT.ticketSet = async el => {
  const r = reports().find(x => x.id === el.dataset.id), v = el.dataset.v, key = el.dataset.id + ':' + v;
  if (!r || !TICKET_STATUS[v] || ticketStatus(r) === v || tkSaving === key) return;
  const now = Date.now();
  tkSaving = key;
  try { await saveDoc('reports', r.id, { status: v, updatedAt: now, comments: { [uid()]: { t: now, status: v, by: S.uid || '' } } }); }
  catch (e) { toast('Statusen kunde inte sparas. Försök igen.', 'crit'); return; }
  finally { if (tkSaving === key) tkSaving = ''; }
  audit('report', r.deviceId, `Ärende ${ticketRef(r)}: status ${TICKET_STATUS[v]}.`);
  toast(`Ärendet har status ${TICKET_STATUS[v]}.`);
  ticketFocus(`[data-act="ticketSet"][data-v="${v}"]`);
};
FORM.ticketComment = async f => {
  const r = reports().find(x => x.id === f.dataset.id), text = String(f.elements.text.value || '').trim();
  if (!r || !text) return;
  if (findPNR(text).length) { toast('Texten ser ut att innehålla ett personnummer. Ta bort det.', 'crit'); return; }
  const now = Date.now(), note = () => TK.o && $('#tkNote', TK.o.body);
  /* Fältet töms före sparandet, så att texten inte följer med när ärendet ritas om. */
  f.elements.text.value = '';
  try { await saveDoc('reports', r.id, { updatedAt: now, comments: { [uid()]: { t: now, text, by: S.uid || '' } } }); }
  catch (e) { const n = note(); if (n && !n.value) n.value = text; toast('Kommentaren kunde inte sparas. Försök igen.', 'crit'); return; }
  audit('report', r.deviceId, `Kommentar på ärende ${ticketRef(r)}.`);
  toast('Kommentaren är sparad.');
  ticketFocus('#tkNote');
};
ACT.ticketCopy = el => { const r = reports().find(x => x.id === el.dataset.id), d = r && deviceById(r.deviceId); if (d) copyText(ticketSummary(r, d), 'Sammanfattningen är kopierad'); };

/* ----- Inställningar: hur ärenden skickas ----- */
function ticketSettingsTpl() {
  const s = S.settings, mode = s.ticketMode === 'mail' ? 'mail' : 'app', list = s.ticketMail || [];
  const ds = [...new Set([...depts(), ...list.map(x => x.dept)].filter(Boolean))].sort((a, b) => a.localeCompare(b, 'sv'));
  const addr = d => (list.find(x => x.dept === d) || {}).to || '';
  return html`<form class="panel mt20" id="tkSettings" data-form="ticketSettings" style="max-width:820px">
    <div class="panel-h"><h2 class="h3">Felanmälningar till MT</h2></div>
    <fieldset class="tk-mode"><legend class="label">Hur ärenden skickas</legend>
      <label class="check"><input type="radio" name="ticketMode" value="app" ${mode === 'app' ? 'checked' : ''}><span><strong>Bara i appen</strong><span class="hint">Ärendet hamnar i ärendekön under Ärenden. ${ownQueue()}</span></span></label>
      <label class="check"><input type="radio" name="ticketMode" value="mail" ${mode === 'mail' ? 'checked' : ''}><span><strong>I appen och via e-post</strong><span class="hint">När ärendet är sparat får personen ett färdigt mejl med ämnesrad och text till avdelningens adress. Det skickas från personens eget e-postprogram.</span></span></label>
    </fieldset>
    <div class="formgrid mt14">
      <div class="field full"><label for="tkMailDef">E-post till MT, alla avdelningar</label><input class="input" id="tkMailDef" name="ticketMailDefault" value="${s.ticketMailDefault || ''}" inputmode="email" autocomplete="off" maxlength="200" placeholder="mt@sjukhuset.example"><span class="hint">Gäller avdelningar utan egen adress. Skilj flera adresser med komma.</span></div>
      ${ds.map((d, i) => html`<div class="field"><label for="tkMail${i}">${d}</label><input class="input" id="tkMail${i}" data-dept="${d}" value="${addr(d)}" inputmode="email" autocomplete="off" maxlength="200" placeholder="Samma som ovan"></div>`)}
    </div>
    <p class="hint mt14">Ingen koppling till ett externt ärendesystem ännu. Sammanfattningen kan kopieras från varje ärende.</p>
    <div class="rowflex mt14"><button class="btn btn-primary">Spara utskick</button></div>
  </form>`;
}
FORM.ticketSettings = async f => {
  const mode = f.elements.ticketMode.value === 'mail' ? 'mail' : 'app', def = f.elements.ticketMailDefault.value.trim();
  const list = $$('input[data-dept]', f).map(i => ({ dept: i.dataset.dept, to: i.value.trim() })).filter(x => x.to);
  const all = [def, ...list.map(x => x.to)].filter(Boolean);
  if (all.some(v => findPNR(v).length)) { toast('Texten ser ut att innehålla ett personnummer. Ta bort det.', 'crit'); return; }
  const bad = all.flatMap(v => v.split(',')).map(x => x.trim()).find(x => !MAIL_RE.test(x));
  if (bad !== undefined) { toast(`${bad ? '"' + bad + '"' : 'En adress'} ser inte ut som en e-postadress.`, 'crit'); return; }
  if (mode === 'mail' && !all.length) { toast('Lägg in minst en e-postadress till MT först.', 'crit'); return; }
  try { await saveSettings({ ticketMode: mode, ticketMailDefault: def, ticketMail: list }); }
  catch (e) { toast('Inställningen kunde inte sparas.', 'crit'); return; }
  audit('settings', '', `Felanmälningar skickas ${mode === 'mail' ? 'i appen och via e-post' : 'bara i appen'}.`);
  toast('Utskicket är sparat.');
};

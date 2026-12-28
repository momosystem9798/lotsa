/* ===== Cleamu: felanmälan till MT och ärendekön ===== */

/* ----- Ärendet -----
   Ett ärende sparas i samlingen reports. Namnet är kvar från tidigare versioner, så att äldre
   felanmälningar syns i kön. Fälten:
     deviceId, serial (serie- eller inventarienummer, fritext), dept (avdelning), code (larm- eller felkod),
     what (kort beskrivning), tried (det som redan har provats), outOfService (tagen ur drift),
     lang (språket i beskrivningen) och triedLang (språket på varje rad i tried: manualens åtgärder står på manualens),
     urgency (later, today eller acute), status (new, doing eller done, se 02-store.js),
     source (nej, saknas, larm eller knapp), comments ({ id: { t, text } } och statusbyten { t, status }),
     createdAt och updatedAt.
   Ärenden ska inte innehålla patientuppgifter. Formuläret säger det, och alla fält passerar samma
   personnummerspärr som chatten. Spärren känner igen personnummer men inte namn.
   Ärendet sparas alltid i appen. Utskick utöver appen sköts av kanalerna i TICKET_CHANNELS. */
const URGENCY = textMap('tk.urgency', ['later', 'today', 'acute']);
const URGENCY_RANK = { acute: 0, today: 1, later: 2 };
const TICKET_SOURCE = textMap('tk.source', ['nej', 'saknas', 'larm', 'knapp']);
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
const lookedUp = code => T('tk.lookedUp', { code });
function triedLine(a) {
  if (a.role !== 'a' || a.example) return '';
  const q = `"${trunc(a.q, 90)}"`, no = a.solved === -1 ? ' ' + T('tk.notSolved') : '';
  if (a.state === 'alarm') return lookedUp(a.code || String(a.q || '').toUpperCase()) + no;
  if (a.state === 'fallback') return T('tk.searched', { q }) + no;
  if (a.state !== 'done' || !a.res) return '';
  if (a.res.status === 'besvarad') {
    const p = [...new Set((a.res.utdrag || []).map(u => u.page))];
    return (p.length ? T('tk.readPages', { n: p.length, pages: p.join(', '), q }) : T('tk.readIn', { q })) + no;
  }
  if (a.res.status === 'saknas') return T('tk.asked', { q });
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
  const head = T('tk.alarm', { alarm: source !== 'saknas' && label ? `${code}, ${label}` : code });
  const end = source === 'saknas' ? 'tk.codeMissing' : source === 'nej' ? 'tk.stepsFailed' : mt ? 'tk.needsTech' : '';
  return end ? head + ' ' + T(end) : head;
}
/* Beskrivningen fylls i med personens egen fråga, eller med larmkoden. Den går att ändra. */
function msgWhat(m, source) {
  if (m.state !== 'alarm') return trunc(m.q, 300);
  const r0 = m.alarm.results[0], code = m.code || String(m.q || '').toUpperCase();
  return alarmWhat(code, r0 ? (r0.block && r0.block.head) || r0.entry.label || '' : '', { source: r0 ? source : 'saknas', mt: !!(r0 && r0.entry.mt) });
}
function ticketFromMsg(m, source) {
  const alarm = m.state === 'alarm', r0 = alarm ? m.alarm.results[0] : null, cited = (!alarm && m.res && m.res.kallor) || [], hit = r0 || cited[0];
  return { deviceId: m.deviceId || (!hit || hit.more ? '' : r0 ? r0.device.id : hit.deviceId), code: alarm ? m.code || String(m.q || '').toUpperCase() : '',
    steps: r0 && r0.block ? r0.block.steps : [], from: alarm ? alarmManuals(m.alarm) : cited.map(k => manualById(k.manualId)).filter(Boolean), did: chatTried(m.key, m), what: msgWhat(m, source), source };
}

/* ----- Formuläret -----
   Utan känd enhet (till exempel en fråga över alla enheter) väljer personen enhet i formuläret. from är manualerna som
   svaret kom ur, och enheterna som har dem står först i listan.
   did är det personen redan har gjort i appen och är förkryssat. steps är åtgärderna ur den första manualen, som personen
   själv kryssar i. */
function acuteTpl(dev, on) {
  const c = contactsOf(dev), name = c.mt.name || T('common.mtOnCall'), tel = c.mt.phone ? html`<a class="code tk-tel" href="${telHref(c.mt.phone)}">${c.mt.phone}</a>` : '';
  if (!on) return html`<p class="hint">${tel ? T('tk.ifUrgentCall', { name, tel }) : T('tk.ifUrgent', { name })}</p>`;
  return html`<div class="notice crit">${icon('phone')}<div><strong>${T('tk.urgentFault', { name })}${tel ? html`, ${tel}` : ''}</strong>${T('tk.notInstead')}</div></div>`;
}
function openReport({ deviceId = '', code = '', what = '', did = [], steps = [], source = 'knapp', from = [] } = {}) {
  const dev = deviceById(deviceId), devs = devices(), near = devs.filter(d => from.some(m => devicesOf(m).includes(d)));
  if (!dev && !devs.length) return;
  const me = S.prefs.me || {}, dept = me.dept || (dev && dev.dept) || '', serial = dev ? dev.inventoryNo || '' : '';
  const rest = (steps || []).filter(s => !did.includes(s)), opts = list => list.map(d => html`<option value="${d.id}">${labelOf(d)}</option>`);
  modal(html`<form data-form="report" data-id="${dev ? dev.id : ''}" data-source="${TICKET_SOURCE[source] ? source : 'knapp'}" data-autoserial="${serial}" data-autodept="${dept}">
    <div class="modal-h"><h2 class="h2">${T('tk.formTitle')}</h2><button type="button" class="btn btn-icon btn-quiet" data-act="closeOverlay" aria-label="${T('common.close')}">${icon('x')}</button></div>
    <div class="modal-b">
      ${dev ? html`<div class="filecard">${devIcon(dev)}<div class="grow"><strong>${dev.name}</strong><div class="small muted">${[makerLine(dev), whereOf(dev)].filter(Boolean).join(', ')}</div></div></div>`
        : html`<div class="field"><label for="rpDev">${T('common.device')}</label><select class="select" id="rpDev" name="dev" required data-change="rpDev"><option value="">${T('tk.pickDevice')}</option>${near.length && near.length < devs.length ? html`<optgroup label="${T('tk.near')}">${opts(near)}</optgroup><optgroup label="${T('tk.others')}">${opts(devs.filter(d => !near.includes(d)))}</optgroup>` : opts(devs)}</select></div>`}
      <div class="formgrid">
        <div class="field"><label for="rpSerial">${T('tk.serial')}</label><input class="input" id="rpSerial" name="serial" value="${serial}" maxlength="60" autocomplete="off"><span class="hint">${T('tk.serialHint')}</span></div>
        <div class="field"><label for="rpDept">${T('common.dept')}</label><input class="input" id="rpDept" name="dept" value="${dept}" list="rpDepts" required maxlength="60" autocomplete="off"><datalist id="rpDepts">${depts().map(x => html`<option value="${x}"></option>`)}</datalist></div>
        <div class="field"><label for="rpCode">${T('alarm.field')}</label><input class="input code" id="rpCode" name="code" value="${code}" maxlength="30" autocomplete="off" autocapitalize="characters"></div>
        <div class="field" role="group" aria-labelledby="rpOosL"><span class="label" id="rpOosL">${T('tk.outOfUse')}</span><label class="switch"><input type="checkbox" name="oos" id="rpOos"><span>${T('tk.setAside')}</span></label></div>
        <div class="field full"><label for="rpWhat">${T('tk.short')}</label><textarea class="textarea" id="rpWhat" name="what" required maxlength="800" placeholder="${T('tk.shortPh')}">${what}</textarea></div>
        ${did.length || rest.length ? html`<div class="field full" role="group" aria-labelledby="rpTriedL"><span class="label" id="rpTriedL">${T('tk.whatTried')}</span>
          ${did.map(t => html`<label class="check"><input type="checkbox" name="tried" value="${t}" checked><span>${t}</span></label>`)}
          ${rest.length ? html`<span class="hint">${T('tk.stepsHint')}</span>${rest.map(t => html`<label class="check" ${inLang(manualFor(dev) || from[0])}><input type="checkbox" name="tried" value="${t}"><span>${t}</span></label>`)}` : ''}</div>` : ''}
        <div class="field full"><label for="rpMore">${T('tk.otherTried')}</label><input class="input" id="rpMore" name="more" maxlength="300"></div>
        <fieldset class="field full tk-urg" data-change="rpUrg"><legend class="label">${T('tk.howUrgent')}</legend>
          <div class="tk-urg-opts">${Object.entries(URGENCY).map(([k, l]) => html`<label class="tk-opt u-${k}"><input type="radio" name="urgency" value="${k}" ${k === 'today' ? 'checked' : ''}><span>${l}</span></label>`)}</div>
          <div class="tk-acute" aria-live="polite">${acuteTpl(dev, false)}</div></fieldset>
      </div>
      ${phiNote(T('tk.phi'))}
    </div>
    <div class="modal-f"><button type="button" class="btn" data-act="closeOverlay">${T('common.cancel')}</button><button class="btn btn-primary">${T('tk.saveReport')}</button></div>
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
  const pnr = pnrField(f);
  if (!what || !dev) return;
  if (pnr) { badField(pnr, T('tk.pnr')); return; }
  const lines = $$('[name="tried"]:checked', f), tried = lines.map(x => x.value), triedLang = lines.map(x => x.closest('[lang]').lang);
  if (more) { tried.push(more); triedLang.push(I18N.code); }
  const urgency = URGENCY[fd.get('urgency')] ? String(fd.get('urgency')) : 'today', now = Date.now();
  const t = { deviceId: dev.id, serial: String(fd.get('serial') || '').trim(), dept: knownDept(String(fd.get('dept') || ''), [...allDepts(), ...reports().map(ticketDept)]) || dev.dept || '',
    code: String(fd.get('code') || '').trim().toUpperCase(), what, tried, lang: I18N.code, triedLang, outOfService: !!fd.get('oos'), urgency,
    source: TICKET_SOURCE[f.dataset.source] ? f.dataset.source : 'knapp', status: 'new', createdAt: now, updatedAt: now };
  try { t.id = await addDoc('reports', t, newTicketId()); } catch (e) { toast(T('tk.notSaved'), 'crit'); return; }
  audit('report', dev.id, [tx('log.ev.report', { ref: ticketRef(t), urgency: tx('tk.urgency.' + urgency) }), t.code && tx('device.reportCode', { code: t.code }), t.outOfService && tx('device.reportOut')], '');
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
    from: c.from, did: m ? chatTried(m.key, m) : c.code ? [lookedUp(c.code)] : [],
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
   Varje kanal har id, on(inställningar), som avgör om kanalen används, och send(ärende, enhet), som
   körs när ärendet har sparats. send returnerar det bekräftelsen ska visa: { to, href } för en länk eller
   { missing } med en förklaring. En koppling till ett externt ärendesystem läggs till som en ny kanal här:
   send skickar ticketPayload(ärende, enhet) till systemets API, och inställningen ticketMode får ett nytt
   värde. Ärendet finns alltid kvar i appen, även om ett utskick misslyckas. */
const MAIL_RE = /^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/;
function mailFor(dept) {
  const s = S.settings, hit = (s.ticketMail || []).find(x => x && x.to && normKey(x.dept) === normKey(dept));
  return String(hit ? hit.to : s.ticketMailDefault || '').trim();
}
const mailSubject = (r, dev) => T('tk.mailSubject', { ref: ticketRef(r), device: dev.name + (r.code ? ' ' + r.code : ''), dept: ticketDept(r) || T('tk.noDept'), urgency: URGENCY[urgencyOf(r)].toLowerCase() });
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
  const tried = [...(r.tried || [])], end = `\n${T('tk.cut')}${savedWhere() === 'shared' ? ' ' + T('tk.cutWhere') : ''}`;
  const make = () => { href = mailtoHref({ ...r, what, tried }, dev, to, end); return href.length > MAIL_MAX; };
  while (make() && tried.length) tried.shift();
  while (make() && what.length > 40) what = trunc(r.what, what.length - 20);
  return { href, cut: true };
}
const TICKET_CHANNELS = [
  { id: 'mail', on: s => s.ticketMode === 'mail',
    send(r, dev) {
      const to = mailFor(ticketDept(r));
      return to ? { to, ...mailLink(r, dev, to) } : { missing: T('tk.noMail', { dept: ticketDept(r) || T('tk.theDept') }) };
    } }
];
/* Ärendet som strukturerad data, för en framtida kanal till ett externt ärendesystem. */
function ticketPayload(r, dev) {
  return { ref: ticketRef(r), status: ticketStatus(r), urgency: urgencyOf(r), dept: ticketDept(r), serial: r.serial || '',
    device: { id: dev.id, name: dev.name, manufacturer: dev.manufacturer || '', model: dev.model || '', inventoryNo: dev.inventoryNo || '' },
    code: r.code || '', what: r.what, tried: r.tried || [], outOfService: !!r.outOfService, createdAt: new Date(r.createdAt).toISOString() };
}
/* Serienumret i anmälan. En äldre anmälan saknar fältet, och då gäller enhetens inventarienummer. */
const ticketSerial = (r, d) => (r.serial === undefined ? d && d.inventoryNo : r.serial) || '';
function ticketSummary(r, dev) {
  const line = (label, value) => `${label}: ${value}`;
  const head = [T('tk.sumTitle', { ref: ticketRef(r) }), line(T('tk.prio'), URGENCY[urgencyOf(r)]), line(T('tk.status'), TICKET_STATUS[ticketStatus(r)]),
    line(T('common.device'), dev.name + (makerLine(dev) ? ' (' + makerLine(dev) + ')' : '')),
    line(T('tk.serial'), ticketSerial(r, dev) || T('tk.notGiven')),
    line(T('common.dept'), ticketDept(r) || T('tk.deptNotGiven')), line(T('tk.reported'), `${dayKey(new Date(r.createdAt))} ${fmtTime(r.createdAt)}`),
    r.code ? line(T('alarm.field'), r.code) : '', line(T('tk.outOfUse'), r.outOfService ? T('common.yes') : T('common.no'))].filter(Boolean);
  const tried = r.tried && r.tried.length ? ['', T('tk.tried') + ':', ...r.tried.map(t => '- ' + t)] : [];
  return [...head, '', T('tk.description') + ':', r.what, ...tried, '', T('tk.sumEnd')].join('\n');
}
/* Bekräftelsen säger var ärendet finns. Når det inte MT:s ärendekö får det inte se ut så. */
function ticketSent(t, dev) {
  const text = ticketSummary(t, dev), c = contactsOf(dev), acute = t.urgency === 'acute', name = c.mt.name || T('common.mtOnCall');
  const tel = c.mt.phone ? html`<a class="code tk-tel" href="${telHref(c.mt.phone)}">${c.mt.phone}</a>` : '';
  const sent = TICKET_CHANNELS.filter(ch => ch.on(S.settings)).map(ch => ({ id: ch.id, ...ch.send(t, dev) }));
  const mail = sent.find(x => x.id === 'mail'), where = savedWhere(), lost = where === 'memory', other = T(mail && mail.href ? 'tk.sendMail' : 'tk.sendCopy');
  const m = modal(html`
    <div class="modal-h"><h2 class="h2">${lost ? T('tk.lostTitle') : T('tk.savedTitle')}</h2><button class="btn btn-icon btn-quiet" data-act="closeOverlay" aria-label="${T('common.close')}">${icon('x')}</button></div>
    <div class="modal-b">
      ${acute ? html`<div class="notice crit">${icon('phone')}<div><strong>${T('tk.urgentNow', { name })}${tel ? html`, ${tel}` : ''}</strong>${T('tk.notInsteadShort')}</div></div>` : ''}
      ${where === 'shared' ? html`<p>${T('tk.inQueue', { ref: html`<strong class="num">${ticketRef(t)}</strong>` })}</p>`
        : lost ? html`<div class="notice warn" role="alert">${icon('warn')}<div><strong>${T('tk.cannotSee', { ref: ticketRef(t) })}</strong>${T('tk.lost')} ${other}</div></div>`
        : html`<div class="notice warn">${icon('info')}<div><strong>${T('tk.onlyHere', { ref: ticketRef(t) })}</strong>${T('tk.ownOnly')} ${other}</div></div>`}
      ${mail ? (mail.href ? html`<div class="tk-mail"><a class="btn btn-primary" href="${mail.href}" target="_blank" rel="noopener" id="tkMailLink">${icon('mail')}${T('tk.mailBtn')}</a><span class="hint">${T('tk.mailTo', { to: mail.to })}${mail.cut ? ' ' + T('tk.mailCut') : ''}</span></div>`
        : html`<div class="notice warn">${icon('info')}<div>${mail.missing}${where === 'shared' ? ' ' + T('tk.stillInApp') : ''}</div></div>`) : ''}
      <textarea class="textarea" rows="9" readonly aria-label="${T('tk.summaryLabel')}">${text}</textarea>
      ${!acute && c.mt.phone ? html`<div class="notice">${icon('phone')}<div><strong>${T('tk.isUrgent')}</strong>${T('tk.call', { name, tel })}</div></div>` : ''}
    </div>
    <div class="modal-f"><button class="btn" data-act="closeOverlay">${T('common.close')}</button><button class="btn ${mail && mail.href ? '' : 'btn-primary'}" data-x="copy">${icon('copy')}${T('tk.copySummary')}</button></div>`);
  m.body.addEventListener('click', e => { if (e.target.closest('[data-x="copy"]')) copyText(text, T('tk.copiedSummary')); });
}

/* ----- Ärendekön för MT ----- */
UI.tk = { st: 'open', urg: '', dept: '', dev: '', q: '' };
const TK_TABS = [['open', 'tk.open'], ['new', 'store.ticket.new'], ['doing', 'store.ticket.doing'], ['done', 'store.ticket.done'], ['all', 'tk.all']];
const tkMatch = (r, st) => st === 'all' || (st === 'open' ? ticketOpen(r) : ticketStatus(r) === st);
const tkUrgBadge = r => { const u = urgencyOf(r); return html`<span class="badge ${u === 'acute' ? 'b-crit' : u === 'today' ? 'b-warn' : ''}">${u === 'acute' ? icon('warn') : ''}${URGENCY[u]}</span>`; };
const tkStatusBadge = r => { const s = ticketStatus(r); return html`<span class="badge ${s === 'new' ? 'b-brand' : s === 'done' ? 'b-ok' : 'b-doing'}">${s === 'done' ? icon('check') : s === 'doing' ? icon('clock') : ''}${TICKET_STATUS[s]}</span>`; };
const tkCounts = list => { const n = { new: 0, doing: 0, done: 0 }; list.forEach(r => { n[ticketStatus(r)]++; }); return n; };
const tkSub = n => (n.new || n.doing ? [n.new ? T('tk.nNew', { n: n.new }) : '', n.doing ? T('tk.nDoing', { n: n.doing }) : '', n.done ? T('tk.nDone', { n: n.done }) : ''].filter(Boolean).join(', ') : n.done ? T('tk.allDone') : T('tk.nothing'));
function ticketText(r) {
  const d = deviceById(r.deviceId) || {};
  return [ticketRef(r), d.name, d.manufacturer, d.model, r.code, r.what, ticketSerial(r, d), ticketDept(r), ...(r.tried || []), ...Object.values(ticketComments(r)).map(c => c.text || '')].join(' ').toLowerCase();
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
    <span class="row-main"><strong>${d ? d.name : T('common.unknownDevice')}${r.code ? html` <span class="code">${r.code}</span>` : ''}</strong>
      <span class="tk-what">${trunc(r.what, 150)}</span>
      <span class="row-sub">${[ticketDept(r), d && isTwin(d) && ticketSerial(r, d), ticketRef(r), T('tk.reportedOn', { when: fmtWhen(r.createdAt) }), n ? T('tk.nComments', { n }) : ''].filter(Boolean).join(', ')}</span></span>
    <span class="row-meta">${r.outOfService ? html`<span class="badge">${T('tk.outBadge')}</span>` : ''}${tkUrgBadge(r)}${tkStatusBadge(r)}</span></button>`;
}
/* I fristående läge har varje webbläsare sin egen kö. Det ska synas där MT läser den. */
const ownQueue = () => onlyHere('store.onlyHereQueue');
const modeLine = () => html`${S.settings.ticketMode === 'mail' ? T('tk.modeMail') : T('tk.modeApp')} <a href="#installningar" data-act="tkSettings">${T('tk.change')}</a> ${ownQueue()}`;
V.arenden = {
  render(el) {
    if (adminGate(el)) return;
    const all = reports(), ds = [...new Set([...depts(), ...all.map(ticketDept)].filter(Boolean))].sort(byText);
    const devs = devices().filter(d => all.some(r => r.deviceId === d.id));
    if (!ds.includes(UI.tk.dept)) UI.tk.dept = '';
    if (!devs.some(d => d.id === UI.tk.dev)) UI.tk.dev = '';
    const opt = (k, v, label) => html`<option value="${v}" ${UI.tk[k] === v ? 'selected' : ''}>${label}</option>`;
    setHTML(el, html`<div class="page-head"><h1 class="h1">${T('nav.pages.arenden')}</h1>${S.settings.demoMode ? html`<span class="badge b-demo">${T('common.sampleData')}</span>` : ''}</div>
      <p class="page-sub">${T('tk.sub')} <span id="tkMode">${modeLine()}</span></p>
      <div class="tabs" role="tablist" id="tkTabs"></div>
      <div class="tk-bar">
        <div class="searchbox">${icon('search')}<input class="input" id="tkSearch" type="search" placeholder="${T('tk.searchPh')}" value="${UI.tk.q}" data-input="tkSearch" aria-label="${T('tk.searchLabel')}"></div>
        <select class="select" id="tkUrg" data-change="tkFilter" data-k="urg" aria-label="${T('tk.prio')}">${opt('urg', '', T('tk.allPrios'))}${Object.keys(URGENCY_RANK).map(k => opt('urg', k, URGENCY[k]))}</select>
        <select class="select" id="tkDept" data-change="tkFilter" data-k="dept" aria-label="${T('common.dept')}">${opt('dept', '', T('common.allDepts'))}${ds.map(x => opt('dept', x, x))}</select>
        <select class="select" id="tkDev" data-change="tkFilter" data-k="dev" aria-label="${T('common.device')}">${opt('dev', '', T('common.allDevices'))}${devs.map(d => opt('dev', d.id, labelOf(d)))}</select>
      </div>
      <div id="tkList"></div>`);
    this.update();
  },
  update() {
    const list = $('#tkList');
    if (!list) return;
    const base = tkFiltered(), f = UI.tk;
    repaint($('#tkTabs'), TK_TABS.map(([k, l]) => { const n = base.filter(r => tkMatch(r, k)).length; return html`<button role="tab" aria-selected="${String(f.st === k)}" class="${f.st === k ? 'is-on' : ''}" data-act="tkTab" data-tab="${k}">${T(l)}<span class="count num ${k === 'new' && n ? 'hot' : ''}">${n}</span></button>`; }));
    linkTabs($('#tkTabs'), list);
    repaint($('#tkMode'), modeLine());
    const shown = base.filter(r => tkMatch(r, f.st)).sort(tkSort), filtered = f.q || f.urg || f.dept || f.dev || f.st !== 'open';
    repaint(list, shown.length ? html`<div class="rows tk-rows">${shown.map(tkRow)}</div>`
      : html`<div class="empty"><p>${!reports().length ? T('tk.noReports') : f.st === 'open' && !f.q && !f.urg && !f.dept && !f.dev ? T('tk.noOpen') : T('tk.noMatch')}</p>${reports().length && filtered ? html`<button class="btn" data-act="tkClear">${T('tk.showAll')}</button>` : ''}</div>`);
    redrawTicket();
  }
};
ACT.tkTab = el => { UI.tk.st = el.dataset.tab; V.arenden.update(); };
const announceTickets = wait => announce(T('tk.nShown', { n: $$('#tkList .tk-row').length }), wait);
CHANGE.tkFilter = el => { UI.tk[el.dataset.k] = el.value; V.arenden.update(); announceTickets(); };
INPUT.tkSearch = el => { UI.tk.q = el.value.trim(); V.arenden.update(); announceTickets(700); };
ACT.tkClear = () => { UI.tk = { st: 'all', urg: '', dept: '', dev: '', q: '' }; V.arenden.render($('#view')); announceTickets(); };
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
  return [{ t: r.createdAt, text: T('tk.created'), sys: true }, ...out.sort((a, b) => (a.t || 0) - (b.t || 0))];
}
function ticketTpl(r) {
  const d = deviceById(r.deviceId), st = ticketStatus(r), to = S.settings.ticketMode === 'mail' && d ? mailFor(ticketDept(r)) : '';
  return html`
  <div class="modal-h"><div class="grow"><h2 class="h2">${d ? d.name : T('common.unknownDevice')}${r.code ? html` <span class="code">${r.code}</span>` : ''}</h2><p class="small muted">${T('tk.head', { ref: ticketRef(r), when: fmtWhen(r.createdAt) })}</p></div><button type="button" class="btn btn-icon btn-quiet" data-act="closeOverlay" aria-label="${T('common.close')}">${icon('x')}</button></div>
  <div class="modal-b">
    <div class="tk-top"><div class="seg tk-status" role="group" aria-label="${T('tk.status')}">${Object.entries(TICKET_STATUS).map(([k, l]) => html`<button type="button" class="${st === k ? 'is-on' : ''}" aria-pressed="${String(st === k)}" data-act="ticketSet" data-id="${r.id}" data-v="${k}">${l}</button>`)}</div>
      ${tkUrgBadge(r)}${r.outOfService ? html`<span class="badge b-crit">${T('tk.outOfUse')}</span>` : ''}</div>
    <dl class="kv tk-kv">
      <dt>${T('common.dept')}</dt><dd>${ticketDept(r) || '–'}</dd>
      <dt>${T('tk.serial')}</dt><dd>${ticketSerial(r, d) || '–'}</dd>
      ${d && makerLine(d) ? html`<dt>${T('tk.makerModel')}</dt><dd>${makerLine(d)}</dd>` : ''}
      <dt>${T('tk.prio')}</dt><dd>${URGENCY[urgencyOf(r)]}</dd>
      <dt>${T('tk.basis')}</dt><dd>${TICKET_SOURCE[r.source] || T('tk.report')}</dd>
      <dt>${T('tk.description')}</dt><dd class="tk-desc" ${inLang(r)}>${r.what}</dd>
      ${r.tried && r.tried.length ? html`<dt>${T('tk.tried')}</dt><dd><ul class="tk-tried">${r.tried.map((t, i) => html`<li ${inLang({ lang: (r.triedLang || [])[i] })}>${t}</li>`)}</ul></dd>` : ''}
    </dl>
    <section class="tk-notes" aria-labelledby="tkNotesH"><h3 class="h3" id="tkNotesH">${T('tk.log')}</h3>
      <ol class="tk-log">${ticketLog(r).map(e => html`<li class="${e.status || e.sys ? 'sys' : ''}"><span class="tk-when">${fmtWhen(e.t)}</span><span>${e.status ? T('tk.statusNow', { status: TICKET_STATUS[e.status] }) : e.text}</span></li>`)}</ol>
      <form class="tk-add" data-form="ticketComment" data-id="${r.id}"><label class="label" for="tkNote">${T('tk.newComment')}</label>
        <textarea class="textarea" id="tkNote" name="text" rows="2" maxlength="600" required placeholder="${T('tk.commentPh')}"></textarea>
        <div><button class="btn btn-s">${T('tk.addComment')}</button></div></form>
    </section>
  </div>
  <div class="modal-f">
    ${d ? html`<a class="btn" href="#enhet-${d.id}">${T('tk.showDevice')}</a>` : ''}
    ${to ? html`<a class="btn" href="${mailLink(r, d, to).href}" target="_blank" rel="noopener" id="tkMailOut">${icon('mail')}${T('tk.mail')}</a>` : ''}
    <button type="button" class="btn" data-act="ticketCopy" data-id="${r.id}">${icon('copy')}${T('tk.copySummary')}</button>
    <button type="button" class="btn m-only" data-act="closeOverlay">${T('common.close')}</button>
  </div>`;
}
ACT.ticketOpen = el => {
  const r = reports().find(x => x.id === el.dataset.id);
  if (!r) return;
  Object.assign(TK, { id: r.id, sig: JSON.stringify(r) });
  /* Har ärendet lämnat listan, till exempel när det blev klart, går fokus till fliken i stället för att försvinna. */
  const back = () => { const tab = focusFree() && $('#tkTabs .is-on'); if (tab) tab.focus(); };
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
  catch (e) { toast(T('tk.statusNotSaved'), 'crit'); return; }
  finally { if (tkSaving === key) tkSaving = ''; }
  audit('report', r.deviceId, tx('log.ev.status', { ref: ticketRef(r), status: tx('store.ticket.' + v) }));
  toast(T('tk.statusSaved', { status: TICKET_STATUS[v] }));
  ticketFocus(`[data-act="ticketSet"][data-v="${v}"]`);
};
FORM.ticketComment = async f => {
  const r = reports().find(x => x.id === f.dataset.id), text = String(f.elements.text.value || '').trim();
  if (!r || !text) return;
  if (findPNR(text).length) { badField(f.elements.text, T('common.pnrText')); return; }
  const now = Date.now(), note = () => TK.o && $('#tkNote', TK.o.body);
  /* Fältet töms före sparandet, så att texten inte följer med när ärendet ritas om. */
  f.elements.text.value = '';
  try { await saveDoc('reports', r.id, { updatedAt: now, comments: { [uid()]: { t: now, text, by: S.uid || '' } } }); }
  catch (e) { const n = note(); if (n && !n.value) n.value = text; toast(T('tk.commentNotSaved'), 'crit'); return; }
  audit('report', r.deviceId, tx('log.ev.comment', { ref: ticketRef(r) }));
  toast(T('tk.commentSaved'));
  ticketFocus('#tkNote');
};
ACT.ticketCopy = el => { const r = reports().find(x => x.id === el.dataset.id), d = r && deviceById(r.deviceId); if (d) copyText(ticketSummary(r, d), T('tk.copiedSummary')); };

/* ----- Inställningar: hur ärenden skickas ----- */
function ticketSettingsTpl() {
  const s = S.settings, mode = s.ticketMode === 'mail' ? 'mail' : 'app', list = s.ticketMail || [];
  const ds = [...new Set([...depts(), ...list.map(x => x.dept)].filter(Boolean))].sort(byText);
  const addr = d => (list.find(x => x.dept === d) || {}).to || '';
  return html`<form class="panel mt20" id="tkSettings" data-form="ticketSettings" style="max-width:820px">
    <div class="panel-h"><h2 class="h3">${T('tk.setTitle')}</h2></div>
    <fieldset class="tk-mode"><legend class="label">${T('tk.setHow')}</legend>
      <label class="check"><input type="radio" name="ticketMode" value="app" ${mode === 'app' ? 'checked' : ''}><span><strong>${T('tk.setApp')}</strong><span class="hint">${T('tk.appInfo')} ${ownQueue()}</span></span></label>
      <label class="check"><input type="radio" name="ticketMode" value="mail" ${mode === 'mail' ? 'checked' : ''}><span><strong>${T('tk.setMail')}</strong><span class="hint">${T('tk.setMailInfo')}</span></span></label>
    </fieldset>
    <div class="formgrid mt14">
      <div class="field full"><label for="tkMailDef">${T('tk.setDefault')}</label><input class="input" id="tkMailDef" name="ticketMailDefault" value="${s.ticketMailDefault || ''}" inputmode="email" autocomplete="off" maxlength="200" placeholder="${T('tk.mailPh')}"><span class="hint">${T('tk.setDefaultInfo')}</span></div>
      ${ds.map((d, i) => html`<div class="field"><label for="tkMail${i}">${d}</label><input class="input" id="tkMail${i}" data-dept="${d}" value="${addr(d)}" inputmode="email" autocomplete="off" maxlength="200" placeholder="${T('tk.sameAsAbove')}"></div>`)}
    </div>
    <p class="hint mt14">${T('tk.noExternal')}</p>
    <div class="rowflex mt14"><button class="btn btn-primary">${T('tk.saveSettings')}</button></div>
  </form>`;
}
FORM.ticketSettings = async f => {
  const mode = f.elements.ticketMode.value === 'mail' ? 'mail' : 'app', def = f.elements.ticketMailDefault.value.trim();
  const list = $$('input[data-dept]', f).map(i => ({ dept: i.dataset.dept, to: i.value.trim() })).filter(x => x.to);
  const inputs = [f.elements.ticketMailDefault, ...$$('input[data-dept]', f)], pnr = inputs.find(i => findPNR(i.value).length);
  if (pnr) { badField(pnr, T('common.pnrText')); return; }
  for (const i of inputs.filter(x => x.value.trim())) {
    const bad = i.value.split(',').map(x => x.trim()).find(x => !MAIL_RE.test(x));
    if (bad !== undefined) { badField(i, bad ? T('tk.badMail', { address: bad }) : T('tk.emptyMail')); return; }
  }
  if (mode === 'mail' && !def && !list.length) { badField(f.elements.ticketMailDefault, T('tk.mailNeeded')); return; }
  try { await saveSettings({ ticketMode: mode, ticketMailDefault: def, ticketMail: list }); }
  catch (e) { toast(T('tk.setNotSaved'), 'crit'); return; }
  audit('settings', '', tx(mode === 'mail' ? 'log.ev.modeMail' : 'log.ev.modeApp'));
  toast(T('tk.setSaved'));
};

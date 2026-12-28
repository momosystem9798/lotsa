/* ===== Cleamu: gemensamma delar i gränssnittet ===== */
const CATS = textMap('ui.cats', ['infusion', 'monitor', 'suction', 'diathermy', 'ventilator', 'ecg', 'defib', 'other']);
const KINDS = textMap('ui.kinds', ['start', 'alarm', 'clean', 'other']);
const devIcon = (d, cls = '') => html`<span class="devic ${cls}">${icon('cat-' + (CATS[d.category] ? d.category : 'other'), cls === 'lg' ? 'ic-l' : '')}</span>`;
const demoBadge = x => (x && x.demo ? html`<span class="badge b-demo">${T('common.sample')}</span>` : '');
const statusBadge = m => { const s = manualStatus(m); return html`<span class="badge ${s.cls}">${icon(s.ic)}${s.label}</span>`; };
const telHref = p => 'tel:' + String(p || '').replace(/[^\d+]/g, '');
/* Telefonnumret i MT-kortet och på enhetens sida. I mobilen är det en knapp med en lur. */
const telLink = p => html`<a class="tel" href="${telHref(p)}">${icon('phone', 'ic-s m-only')}${p}</a>`;
const makerLine = d => [d.manufacturer, d.model].filter(Boolean).join(' ');
const dots = () => raw('<span class="dots"><i></i><i></i><i></i></span>');
/* Vid sökning i alla manualer: gick någon inte att läsa in kan svaret stå just där, och det ska personen få veta. */
const unreadTpl = (names = []) => (names.length ? html`<div class="notice warn">${icon('warn')}<div><strong>${T('ui.notAll')}</strong>${T('ui.unread', { n: names.length, names: listText(names.length > 5 ? [...names.slice(0, 4), T('ui.nMore', { n: names.length - 4 })] : names) })}</div></div>` : '');
/* Manualens text läses upp på manualens språk, även när appen visas på ett annat. Samma sak gäller annat som sparas med
   sitt språk i fältet lang: ett ärende och ett flaggat svar. */
const inLang = m => (m && m.lang && m.lang !== I18N.code ? raw(`lang="${esc(m.lang)}"`) : '');
/* Sidan och avsnittet i manualen: "sida 8, 6 Rengöring". */
const placeOf = (m, x, page = 'ui.pageIn') => html`${T(page, { page: x.page })}${x.section ? html`, <span ${inLang(m)}>${x.section}</span>` : ''}`;
const phiNote = (txt = T('ui.phi')) => html`<p class="phi">${icon('shield')}<span>${txt}</span></p>`;

/* ----- Källvisare: manualsidan som papper med citatet överstruket ----- */
async function openSource({ manualId, page, range = null, section = '', rev = null }) {
  const m = manualById(manualId);
  if (!m) { toast(T('ui.gone')); return; }
  /* Svaret byggde på en tidigare uppladdning av manualen: samma teckenposition kan vara en annan text nu. */
  const moved = rev != null && rev !== '' && !sameRev(rev, m);
  if (moved) range = null;
  const pages = await pagesOf(m);
  if (!pages.length) { toast(noText(), 'crit'); return; }
  const st = { n: pages.some(p => p.n === page) ? page : pages[0].n };
  const stt = manualStatus(m);
  const d = drawer(html`
    <div class="drawer-h"><div><h2 class="h3">${m.title || T('ui.ifu')}</h2><p class="small muted">${verLine(m)}</p></div>
      <button class="btn btn-icon btn-quiet" data-act="closeOverlay" aria-label="${T('common.close')}">${icon('x')}</button></div>
    <div class="drawer-b"></div><div class="drawer-f"></div>`);
  const body = $('.drawer-b', d.body), foot = $('.drawer-f', d.body);
  const draw = () => {
    const i = Math.max(0, pages.findIndex(x => x.n === st.n)), p = pages[i], here = p.n === page && range;
    setHTML(body, html`
      ${moved ? html`<div class="notice crit">${icon('warn')}<div><strong>${T('ui.replaced')}</strong>${T('ui.replacedInfo')}</div></div>` : ''}
      ${stt.key === 'stale' ? html`<div class="notice warn">${icon('clock')}<div>${T('ui.old', { n: S.settings.staleMonths })}</div></div>` : ''}
      <div class="paper-head"><strong id="srcPage">${T('common.pageN', { page: p.n })}</strong>${p.n === page && section ? html`<span class="muted" ${inLang(m)}>${section}</span>` : ''}${here ? html`<span class="src-check ok">${icon('check')}${T('ui.quoteHere')}</span>` : ''}${p.ocr ? html`<span class="badge">${T('ui.readByOcr')}</span>` : ''}</div>
      <div class="paper" tabindex="0" role="region" aria-labelledby="srcPage" ${inLang(m)}>${here ? markRange(p.text, range) : p.text}</div>`);
    /* Bläddringen ligger fast längst ner, så att den syns även när sidan är lång. I mobilen är knapparna bara pilar. */
    setHTML(foot, html`<button class="btn btn-s" data-pg="-1" aria-label="${T('ui.prevPage')}" ${i <= 0 ? 'disabled' : ''}>${icon('left', 'ic-s')}<span class="lbl">${T('ui.prev')}</span></button>
      <span class="drawer-n small muted num">${T('tour.progress', { i: i + 1, of: pages.length })}</span>
      <button class="btn btn-s" data-pg="1" aria-label="${T('ui.nextPage')}" ${i >= pages.length - 1 ? 'disabled' : ''}><span class="lbl">${T('common.next')}</span>${icon('right', 'ic-s')}</button>
      <button class="btn m-only" data-act="closeOverlay">${T('common.close')}</button>`);
    const mk = $('mark', body);
    if (mk && mk.scrollIntoView) mk.scrollIntoView({ block: 'center' }); else d.body.scrollTop = body.scrollTop = 0; /* i en låg ruta rullar hela rutan */
  };
  foot.addEventListener('click', e => {
    const b = e.target.closest('[data-pg]');
    if (!b) return;
    const i = pages.findIndex(x => x.n === st.n) + Number(b.dataset.pg);
    if (!pages[i]) return;
    st.n = pages[i].n; draw();
    /* Fokus stannar på samma knapp, eller på den andra när det inte finns fler sidor åt det hållet. */
    ($(`[data-pg="${b.dataset.pg}"]:not(:disabled)`, foot) || $('[data-pg]:not(:disabled)', foot)).focus();
    announce(T('common.pageN', { page: st.n }));
  });
  draw();
}
ACT.openPage = el => openSource({ manualId: el.dataset.m, rev: el.dataset.r, page: Number(el.dataset.p), range: el.dataset.s !== '' && el.dataset.s !== undefined ? { start: Number(el.dataset.s), end: Number(el.dataset.e) } : null });
ACT.openManual = el => openSource({ manualId: el.dataset.m, page: 1 });

/* ----- Steg för steg: ett handgrepp i taget med stor text -----
   Knapparna ligger kvar när steget byts, så att fokus stannar på Tillbaka när man bläddrar bakåt. Bara steget byts ut, och
   skärmläsaren läser upp det nya. m är manualen som stegen kommer ur. */
function openSteps({ title, sub = '', steps, m = null }) {
  if (!steps || !steps.length) return;
  const st = { i: 0 };
  const el = document.createElement('div');
  el.className = 'steps';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-modal', 'true');
  el.setAttribute('aria-describedby', 'stepNow');
  setHTML(el, html`
    <div class="steps-h"><div><h2 class="steps-title">${title}</h2>${sub ? html`<div class="small muted">${sub}</div>` : ''}</div><button class="btn btn-icon" data-s="x" aria-label="${T('common.close')}">${icon('x')}</button></div>
    <div class="steps-b" id="stepNow" aria-live="polite"></div>
    <div class="steps-f"><button class="btn" data-s="p">${T('common.back')}</button><button class="btn btn-primary" data-s="n" autofocus></button></div>`);
  const now = $('.steps-b', el), back = $('[data-s="p"]', el), next = $('[data-s="n"]', el);
  const draw = () => {
    setHTML(now, html`<div class="steps-dots">${steps.map((_, i) => raw(`<i class="${i <= st.i ? 'done' : ''}"></i>`))}</div>
      <div class="steps-n">${T('ui.stepOf', { i: st.i + 1, of: steps.length })}</div><p class="steps-t" ${inLang(m)}>${steps[st.i]}</p>`);
    now.scrollTop = 0; el.scrollTop = now.offsetTop; /* i en låg ruta rullar hela rutan */
    next.textContent = st.i === steps.length - 1 ? T('common.done') : T('ui.stepDone');
    if (!st.i && document.activeElement === back) next.focus();
    back.disabled = !st.i;
  };
  draw();
  const o = openOverlay(el);
  el.addEventListener('click', e => {
    const b = e.target.closest('[data-s]');
    if (!b) return;
    if (b.dataset.s === 'x') o.close();
    else if (b.dataset.s === 'p') { st.i = Math.max(0, st.i - 1); draw(); }
    else if (st.i === steps.length - 1) o.close();
    else { st.i++; draw(); }
  });
}

/* ----- Hänvisning till medicinteknik -----
   Knappen Anmäl till MT öppnar ett förifyllt ärende (14-tickets.js). mid är chattsvaret som kortet hör till,
   source varifrån anmälan kommer: saknas (det står inte i manualen) eller larm. more är hur många enheter till som har
   samma manual. Då vet ingen vilken av dem det gäller: personen väljer enhet i formuläret, och kortet visar kontakten bara
   om den är densamma för alla. */
const REPORT_CTX = new Map();
const sameContact = devs => (devs.every(d => canon(contactsOf(d)) === canon(contactsOf(devs[0]))) ? devs[0] : null);
function mtCard(dev, { why = '', soft = false, code = '', steps = [], mid = '', source = 'knapp', label = '', mt = false, more = 0 } = {}) {
  const m = manualFor(dev), ctx = uid();
  REPORT_CTX.set(ctx, { deviceId: dev && !more ? dev.id : '', code, steps, mid, source, label, mt, from: m ? [m] : [] });
  if (more) dev = sameContact(devicesOf(m));
  const c = contactsOf(dev);
  return html`<div class="mtcard ${soft ? 'soft' : ''}">
    <div class="mtcard-h">${icon('wrench')}${T('ui.contactMt')}</div>
    ${why ? html`<p>${why}</p>` : ''}
    <div class="mtcard-rows">
      ${c.mt.phone ? html`<div class="mtcard-row"><span>${c.mt.name || T('common.mtOnCall')}</span>${telLink(c.mt.phone)}${c.mt.hours ? html`<span class="small muted">${c.mt.hours}</span>` : ''}</div>` : html`<p class="small">${T(dev ? 'ui.noMtDev' : 'ui.noMt')}</p>`}
      ${c.support.phone ? html`<div class="mtcard-row"><span>${c.support.name || T('ui.support')}</span>${telLink(c.support.phone)}${c.support.hours ? html`<span class="small muted">${c.support.hours}</span>` : ''}</div>` : ''}
    </div>
    <div><button class="btn btn-s" data-act="report" data-ctx="${ctx}">${icon('clipboard', 'ic-s')}${T('ui.report')}</button></div>
  </div>`;
}

/* ----- Larmkort ----- */
const ALARM_CTX = new Map();
function alarmCard(r, { shown = '', mid = '' } = {}) {
  const e = r.entry, pr = prioOf(e.prio), dev = r.device, m = r.manual, st = manualStatus(m);
  const code = e.range && shown ? shown : r.key;
  const ctx = uid();
  ALARM_CTX.set(ctx, r);
  const b = r.block, steps = b ? b.steps : [], head = (b ? b.head : !e.ai && e.label) || '';
  return html`<article class="alarm-card ${pr ? pr.cls : ''}">
    <div class="alarm-top"><span class="alarm-code">${code}</span>
      <div class="grow"><h2 class="alarm-label" ${head ? inLang(m) : ''}>${head || T('common.alarm')}</h2>
        <div class="rowflex small">${pr ? html`<span class="prio ${pr.cls}"><i></i>${pr.label}</span>` : ''}<span class="muted">${andMore(dev.name, r.more)}</span></div></div></div>
    ${b ? html`<div class="alarm-text"><div class="ex-ref"><span class="ex-page">${T('ui.fromPage', { page: b.page })}</span>${b.ocr ? html` <span class="ocr-tag">${T('common.ocr')}</span>` : ''}</div><div class="excerpt-text" ${inLang(m)}>${b.text}</div></div>`
      : html`<div class="notice warn">${icon('warn')}<div>${r.lost ? noText() : html`${T('ui.noBlock', { page: e.sida || '?' })}`}</div></div>`}
    ${e.mt ? mtCard(dev, { why: T('ui.needsTech'), code, steps, mid, source: 'larm', label: b ? b.head || e.label || '' : e.label || '', mt: true, more: r.more }) : ''}
    ${e.ai && !e.verified ? html`<div class="notice warn">${icon('warn')}<div>${T('ui.notVerified')}</div></div>` : ''}
    <div class="alarm-foot">
      <button class="btn btn-s" data-act="alarmSrc" data-ctx="${ctx}">${icon('book', 'ic-s')}${T('ui.readPage', { page: e.sida || '?' })}</button>
      <span class="small muted">${T('ui.alarmFoot')} ${[m.version, st.key === 'stale' && T('ui.shouldCheck'), e.ai && T('ui.aiUnreviewed')].filter(Boolean).join(', ')}</span>
      <span class="sp"></span>
      ${steps.length > 1 ? html`<button class="btn btn-s btn-primary" data-act="alarmSteps" data-ctx="${ctx}">${icon('steps', 'ic-s')}${T('ui.steps')}</button>` : ''}
      ${!e.mt ? html`<button class="btn btn-s" data-act="alarmReport" data-ctx="${ctx}" data-code="${code}" data-mid="${mid}">${icon('clipboard', 'ic-s')}${T('ui.report')}</button>` : ''}
    </div>
  </article>`;
}
ACT.alarmSrc = async el => {
  const r = ALARM_CTX.get(el.dataset.ctx);
  if (!r) return;
  const pages = await pagesOf(r.manual), e = r.entry;
  let page = e.sida, range = null;
  const tryPage = p => (p ? alarmBlock(p.text, e.rad || r.key) || (e.citat ? findQuote(p.text, e.citat) : null) : null);
  if (r.block) { page = r.block.page; range = { start: r.block.start, end: r.block.end }; }
  else range = tryPage(pages.find(p => p.n === page));
  if (!range) for (const p of pages) { const rg = tryPage(p); if (rg) { page = p.n; range = rg; break; } }
  openSource({ manualId: r.manual.id, page, range });
};
ACT.alarmSteps = el => { const r = ALARM_CTX.get(el.dataset.ctx); if (r) openSteps({ title: `${r.key} ${r.block ? r.block.head : ''}`.trim(), sub: T('ui.stepsSub', { device: andMore(r.device.name, r.more), page: r.block ? r.block.page : r.entry.sida }) + (r.block && r.block.ocr ? ` (${T('ui.ocrPage')})` : ''), steps: r.block ? r.block.steps : [], m: r.manual }); };
ACT.alarmReport = el => {
  const r = ALARM_CTX.get(el.dataset.ctx), m = el.dataset.mid ? findMsg(el.dataset.mid) : null;
  if (!r) return;
  const code = el.dataset.code || r.key;
  openReport({ deviceId: r.more ? '' : r.device.id, code, steps: r.block ? r.block.steps : [], source: 'larm', from: [r.manual],
    did: m ? chatTried(m.key, m) : [lookedUp(code)], what: alarmWhat(code, r.block ? r.block.head || r.entry.label || '' : r.entry.label || '', { source: 'larm' }) });
};
function alarmResultTpl(res, { deviceId = null, code = '', mid = '', lost = [] } = {}) {
  const dev = deviceId ? deviceById(deviceId) : null;
  const hits = res.textHits || [];
  const textInner = hits.length ? html`<div class="notice">${icon('book')}<div><strong>${T(hits.some(h => h.pages.slice(0, 2).some(p => p.ocr)) ? 'ui.fromManualOcr' : 'ui.fromManual')}</strong>${res.results.length ? T('ui.codeInTextFor', { devices: listText(hits.map(h => h.device.name)) }) : T('ui.codeInText')}</div></div>
      ${hits.map(h => h.pages.slice(0, 2).map(p => {
        const m = p.text.match(codeRegex(code)), i = m ? m.index + m[1].length : 0;
        const rg = m ? (alarmBlock(p.text, p.text.slice(i, i + m[2].length)) || { start: i, end: i + m[2].length }) : null;
        return html`<button class="fallback-hit" data-act="openPage" data-m="${h.manual.id}" data-p="${p.n}" data-s="${rg ? rg.start : ''}" data-e="${rg ? rg.end : ''}"><strong>${T('ui.devPage', { device: andMore(h.device.name, h.more), page: p.n })}${p.ocr ? html` <span class="ocr-tag">${T('common.ocr')}</span>` : ''}</strong><span ${inLang(h.manual)}>${snippetAround(p.text, rg, 420)}</span></button>`; }))}` : '';
  /* Utan registerträff ramar anroparen in texten. Med registerträffar får texten en egen ruta. */
  const textPart = textInner && res.results.length ? html`<article class="msg-a">${textInner}</article>` : textInner;
  if (res.results.length) return html`${unreadTpl(lost)}${res.results.map(r => alarmCard(r, { shown: code, mid }))}${textPart}`;
  if (hits.length) return html`${unreadTpl(lost)}${textPart}`;
  return html`${unreadTpl(lost)}<div class="a-status saknas">${icon('search-x')}${T('ui.notInManual')}</div>
    <p>${T(dev ? 'ui.codeNotInDev' : lost.length ? 'ui.codeNotInRead' : 'ui.codeNotInAny', { code: html`<span class="code">${code}</span>`, device: dev && dev.name })}</p>
    ${mtCard(dev, { soft: true, why: T('ui.ifRight'), code, mid, source: 'saknas' })}`;
}
async function runAlarm(code, deviceId, out) {
  code = String(code || '').trim();
  if (!code || !out) return;
  if (findPNR(code).length) { toast(T('ui.onlyCode'), 'crit'); return; }
  const shown = code.toUpperCase(), quiet = TOUR.on; /* uppslag i rundturen och demon loggas inte */
  /* Varje uppslag får ett löpnummer. Ett äldre uppslag som blir klart sent ritar inte över ett nyare. */
  const seq = String((Number(out.dataset.seq) || 0) + 1);
  out.dataset.seq = seq;
  const current = () => out.dataset.seq === seq && out.isConnected;
  setHTML(out, html`<div class="typing">${dots()}<span>${T('ui.lookingUp', { code: shown })}</span></div>`);
  let res;
  try { res = await lookupAlarm(code, deviceId || null); }
  catch (e) { if (current()) setHTML(out, html`<div class="notice warn">${icon('warn')}<div>${aiFail(e) || T('ui.lookupStopped')}</div></div>`); return; }
  if (!current()) return;
  const lost = deviceId ? [] : unreadNames();
  const ref = quiet ? null : logQuestion({ d: deviceId || (res.results[0] ? res.results[0].device.id : ''), q: shown, c: shown, k: 'alarm', st: res.results.length ? 'ok' : (res.textHits ? 'reserv' : 'saknas'), m: 'larm', mt: res.results.some(r => r.entry.mt) ? 1 : 0 });
  /* "Löste det problemet?" efter uppslaget. Felanmälan får enheten bara när uppslaget gäller en enda enhet. */
  const r0 = res.results[0];
  const ctx = solvedCtx({ ref, deviceId: deviceId || (res.results.length === 1 && !r0.more ? r0.device.id : ''), from: res.results.map(r => r.manual), code: shown, tried: r0 && r0.block ? r0.block.steps : [],
    label: r0 ? (r0.block && r0.block.head) || r0.entry.label || '' : '', found: !!r0 });
  const body = html`${alarmResultTpl(res, { deviceId, code: shown, lost })}${solvedTpl({ ctx })}`;
  setHTML(out, res.results.length ? body : html`<article class="msg-a">${body}</article>`);
  if (!quiet) revealResult(out);
  if (deviceId && !quiet) touchRecent(deviceId);
}
/* Visar det som just har kommit fram: svaret efter ett uppslag och förslagen under sökrutan. I mobilen, särskilt med
   tangentbordet uppe, hamnar det annars nedanför skärmen. from är det som ska ligga överst. Ligger innehållet redan i
   övre halvan, eller syns det i sin helhet, står sidan stilla. */
function revealResult(out, from = out) {
  const main = $('#main'), vv = window.visualViewport;
  if (!main || !main.contains(out)) return;
  const m = main.getBoundingClientRect(), r = out.getBoundingClientRect();
  const bottom = vv ? Math.min(m.bottom, vv.offsetTop + vv.height) : m.bottom; /* Safari låter tangentbordet täcka sidan */
  if (r.top < m.top || (r.top > (m.top + bottom) / 2 && r.bottom > bottom)) main.scrollTop += from.getBoundingClientRect().top - m.top - 14;
}
/* Fokus går till svaret. Då stängs tangentbordet i en telefon, och nästa tryck på Tab går till svarets knappar. */
FORM.alarm = f => {
  const code = f.elements.code.value, scope = f.dataset.scope || (f.elements.scope ? f.elements.scope.value : ''), out = document.getElementById(f.dataset.out);
  if (findPNR(code).length) { badField(f.elements.code, T('ui.onlyCode')); return; }
  runAlarm(code, scope || null, out);
  if (!code.trim() || !out) return;
  out.tabIndex = -1;
  out.focus({ preventScroll: true });
};
ACT.codechip = el => {
  const f = el.closest('[data-alarmbox]').querySelector('form');
  f.elements.code.value = el.dataset.code;
  if (el.dataset.dev && f.elements.scope) f.elements.scope.value = el.dataset.dev;
  FORM.alarm(f);
};

/* Felanmälan till MT: formuläret, ärendekön och utskicken finns i 14-tickets.js. */

/* ----- Chatt ----- */
const CHATS = new Map();
const chatOf = key => { if (!CHATS.has(key)) CHATS.set(key, { msgs: [], busy: false, ctl: null }); return CHATS.get(key); };
const findMsg = mid => { for (const c of CHATS.values()) { const m = c.msgs.find(x => x.id === mid); if (m) return m; } return null; };
/* När språket byts byts också exempelmanualerna. Ett svar ur en exempelmanual på det förra språket går inte längre att
   öppna i källvisaren, så de chattarna börjar om. Chattar om egna manualer ligger kvar. */
function dropOldChats() {
  const ids = new Set(manuals().map(m => m.id));
  const usedBy = m => [...((m.res && m.res.used) || []).map(u => u.manualId), ...(m.alarm ? [...m.alarm.results, ...(m.alarm.textHits || [])].map(r => r.manual.id) : []), ...(m.hits || []).map(h => h.m.id)];
  for (const [key, c] of CHATS) if (c.msgs.some(m => usedBy(m).some(id => !ids.has(id)))) { if (c.ctl) c.ctl.abort(); CHATS.delete(key); }
}
/* Genvägarnas texter sparas i frågeloggen. Med tx visas de på läsarens språk, och samma genväg räknas som samma fråga
   vilket språk den än ställdes på. */
const SHORTCUTS = {
  start: { label: tx('ui.shortcuts.start'), q: tx('ui.shortcuts.startQ'), ic: 'power' },
  alarm: { label: () => T('ui.shortcuts.alarm'), ic: 'bell' },
  clean: { label: tx('ui.kinds.clean'), q: tx('ui.shortcuts.cleanQ'), ic: 'spray' }
};
/* Vad frågan gäller, för statistiken. Orden på båda språken prövas alltid: frågan kan vara skriven på ett annat språk än
   det som appen visas på. */
function guessKind(t) {
  t = t.toLowerCase();
  if (/rengör|rengj|desinf|torka|tvätt|sprit|klor|steril|disk|\bclean|disinfect|\bwip(?:e|ing)|\bwash|\bsoak|alcohol|bleach|\bchlor/.test(t)) return 'clean';
  if (/larm|felkod|fel |kod|\berr|varning|\blyser|blinkar|piper|fungerar inte|\bcode|\bfault|warning|\bflash|\bblink|\bbeep|not working|n['’]t work/.test(t)) return 'alarm';
  if (/start|slå på|sätt.? igång|förbered|kom igång|koppla in|montera|funktionskontroll|kontroll före|(?:turn|switch|power)(?: \S+){0,3} on\b|\bset(?: \S+){0,3} up\b|\bsetup|\bprepar|\bconnect|\bmount|\bassembl|function check|\bpre-?use/.test(t)) return 'start';
  return 'other';
}
/* Skärmläsaren läser upp svaret när det är klart (updateMsg). Annars är loggen tyst, för den ritas om även av annat:
   sökträffarna på vägen till svaret och en tumme upp. */
const logTpl = key => html`<div class="chat-log" id="log-${key}" aria-live="off"></div>`;
function chatTpl(key, { placeholder = '' } = {}) {
  const dev = key === 'alla' ? null : deviceById(key);
  return html`<div class="chat" data-chat="${key}">
    ${logTpl(key)}
    <div class="composer-wrap">
      <form class="composer" data-form="ask" data-key="${key}" data-tour="composer">
        <textarea id="q-${key}" name="q" rows="1" maxlength="1200" placeholder="${placeholder || (dev ? T('ui.askDevice') : T('nav.pages.fraga'))}" data-input="grow" enterkeyhint="send" aria-label="${T('ui.yourQ')}"></textarea>
        ${photoBtn('chat')}
        ${micBtn('q-' + key, 'btn-quiet')}
        <button class="btn btn-primary btn-icon" aria-label="${T('ui.sendQ')}">${icon('send')}</button>
      </form>
      ${phiNote(T('ui.noPatient'))}
    </div>
  </div>`;
}
function chatEmptyTpl(key) {
  const dev = key === 'alla' ? null : deviceById(key);
  if (dev) {
    return html`<div class="chat-empty">
      <p class="lead">${T('ui.askLead', { device: dev.name })}</p>
      <div class="shortcuts" data-tour="shortcuts">${Object.entries(SHORTCUTS).map(([k, s]) => html`<button class="shortcut" data-act="shortcut" data-key="${key}" data-k="${k}">${icon(s.ic)}${txText(s.label)}</button>`)}</div>
      ${!aiReady() ? html`<div class="notice">${icon('info')}<div>${aiWhyBtn()} ${T('ui.insteadDev')}</div></div>` : ''}
    </div>`;
  }
  const ex = S.settings.demoMode ? [T('ui.examples.clean'), T('ui.examples.vacuum'), T('ui.examples.check')] : [];
  return html`<div class="chat-empty">
    <p class="lead">${T('ui.askAll', { n: manuals().length })}</p>
    ${ex.length ? html`<div class="stack">${ex.map(q => html`<button class="shortcut" data-act="exampleQ" data-q="${q}">${icon('chat')}${q}</button>`)}</div>` : ''}
    ${!aiReady() ? html`<div class="notice">${icon('info')}<div>${aiWhyBtn()} ${T('ui.insteadAll')}</div></div>` : ''}
  </div>`;
}
function usedLine(r) {
  if (!r.used || !r.used.length) return '';
  const used = r.used.map(u => ({ u, m: manualById(u.manualId) })), cited = used.filter(x => r.kallor.some(k => k.manualId === x.u.manualId));
  const show = cited.length ? cited : used.length === 1 ? used : [];
  /* Versionen som svaret byggde på, inte den som gäller nu (de skiljer sig om manualen bytts ut). Är manualen borttagen
     finns titeln och versionen kvar i svaret. */
  const ver = ({ u, m }) => (!m ? u.version || T('ui.earlierVer') : u.rev != null && !sameRev(u.rev, m) ? T('ui.replacedVer', { version: u.version || T('ui.earlierVer') }) : verLine(m));
  return html`<span>${show.length ? T('ui.basedOn', { docs: listText(show.map(x => `${(x.m || x.u).title || T('ui.ifuIn')}, ${ver(x)}`)) }) : T('ui.searchedIn', { n: used.length })}</span>
    ${show.some(x => manualStatus(x.m).key === 'stale') ? html`<span class="badge b-warn">${icon('clock')}${T('ui.olderThan', { n: S.settings.staleMonths })}</span>` : ''}`;
}
/* Lokalt läge: manualens egna stycken visas ordagrant, med det kontrollerade citatet markerat.
   Ett klick öppnar sidan i manualen. */
const revOf = (r, manualId) => { const u = (r.used || []).find(x => x.manualId === manualId); return u && u.rev != null ? u.rev : ''; };
/* Har någon manual som svaret byggde på bytts ut sedan dess? Frågan kan ha ställts till en viss enhet (deviceId). Då räknas
   manualen som den enheten har nu: den gamla kan vara kvar hos en annan. */
const staleRev = (r, deviceId) => (r.used || []).some(u => {
  const m = (!deviceId && manualById(u.manualId)) || manualFor(deviceById(deviceId || u.deviceId));
  return u.rev != null && !!m && !sameRev(u.rev, m);
});
function excerptTpl(r) {
  if (!r.utdrag || !r.utdrag.length) return r.svar ? html`<p>${r.svar}</p>` : '';
  return html`<div class="excerpts">${r.utdrag.map(u => {
    const k = r.kallor.find(x => x.utdrag === u.id);
    /* Valda rader markeras gula, varningar i stycket röda. I textordning och utan överlapp. */
    const all = [...(u.marks || []).map(x => ({ ...x, cls: x.warn ? 'warn' : '' })), ...(u.warnMarks || []).filter(w => !(u.marks || []).some(x => x.start === w.start)).map(x => ({ ...x, cls: 'warn' }))];
    const marks = all.sort((a, b) => a.start - b.start).filter((x, i, l) => !i || x.start >= l[i - 1].end);
    const parts = []; let at = 0;
    marks.forEach(x => { parts.push(u.text.slice(at, x.start), html`<mark class="${x.cls}">${u.text.slice(x.start, x.end)}</mark>`); at = x.end; });
    parts.push(u.text.slice(at));
    const man = manualById(u.manualId), used = (r.used || []).find(x => x.manualId === u.manualId);
    const lang = inLang(man), doc = [man && man.title ? man.title : T('ui.ifu'), used && used.version ? used.version : ''].filter(Boolean).join(', ');
    return html`<button class="excerpt" data-act="openPage" data-m="${u.manualId}" data-r="${revOf(r, u.manualId)}" data-p="${u.page}" data-s="${k ? k.range.start : ''}" data-e="${k ? k.range.end : ''}">
      <span class="ex-ref"><span class="ex-dev">${andMore(u.device, u.more)}</span><span class="ex-doc">${doc}</span><span class="ex-page">${T('common.pageN', { page: u.page })}${u.section ? html` · <span ${lang}>${u.section}</span>` : ''}</span></span>
      ${u.ocr ? html`<span class="ex-ocr">${icon('info', 'ic-s')}${T('ui.ocrPageLong')}</span>` : ''}
      <span class="excerpt-text" ${lang}>${parts}</span></button>`;
  })}${r.varningar && r.varningar.length ? html`<div class="notice crit">${icon('warn')}<div><strong>${T('ui.sameWarnings')}</strong>${r.varningar.map(v => html`<button class="linkbtn warnline" data-act="openPage" data-m="${v.manualId}" data-r="${revOf(r, v.manualId)}" data-p="${v.page}" data-s="${v.start}" data-e="${v.end}"><span ${inLang(manualById(v.manualId))}>${v.text}</span> <span class="muted small">(${T('ui.pageIn', { page: v.page })})</span>${v.ocr ? html` <span class="ocr-tag">${T('common.ocr')}</span>` : ''}</button>`)}</div></div>` : ''}
  <p class="hint">${T(r.utdrag.some(u => u.ocr) ? 'ui.textOcr' : 'ui.textPlain')} ${T('ui.pickedAuto')}</p></div>`;
}
/* Svaret är alltid manualens egen text (utdrag) eller en fast rad från Cleamu. AI:n skriver ingenting. */
function answerTpl(m) {
  const r = m.res;
  const dev = (m.deviceId && deviceById(m.deviceId)) || (r.kallor[0] && deviceById(r.kallor[0].deviceId)) || null;
  /* Tipsen hör till en enhet. Har flera enheter samma manual visas den första som har tips. */
  const nTips = d => tips().filter(t => t.deviceId === d.id && t.status === 'approved').length;
  const tipDev = [dev, ...(dev && !m.deviceId ? devicesOf(manualFor(dev)) : [])].find(d => d && nTips(d));
  const none = r.status === 'saknas';
  return html`
    ${none ? html`<div class="a-status saknas">${icon('search-x')}${r.noManual ? T('ui.noManual') : r.partial ? T('ui.noneInPart') : T('ui.noneFound')}</div>` : ''}
    ${r.status === 'avvisad' ? html`<div class="a-status avvisad">${icon('shield')}${T('ui.noClinical')}</div><p>${LOCAL_TEXT.avvisad}</p>` : ''}
    ${r.status === 'besvarad' ? excerptTpl(r) : ''}
    ${staleRev(r, m.deviceId) ? html`<div class="notice crit">${icon('warn')}<div><strong>${T('ui.replacedSince')}</strong>${T('ui.replacedSinceInfo')}</div></div>` : ''}
    ${none && m.hits && m.hits.length ? html`<details class="hits-more"><summary>${T('ui.searchSelf', { n: m.hits.length })}</summary><div class="hits-live">${m.hits.map(hitTpl)}</div></details>` : ''}
    ${none && !r.noManual ? mtCard(dev, { soft: true, why: T('ui.readOrCall'), mid: m.id, source: 'saknas' }) : ''}
    ${r.status === 'besvarad' && m.hits && m.hits.length ? html`<details class="hits-more"><summary>${T('ui.moreHits', { n: m.hits.length })}</summary><div class="hits-live">${m.hits.map(hitTpl)}</div></details>` : ''}
    <div class="a-meta">${usedLine(r)}${tipDev ? html`<button class="linkbtn" data-act="devTab" data-id="${tipDev.id}" data-tab="tips">${T('ui.tipsForDev', { n: nTips(tipDev) })}</button>` : ''}</div>
    <div class="a-actions">
      <button class="btn btn-s btn-icon ${m.fb === 1 ? 'is-on' : ''}" data-act="fb" data-mid="${m.id}" data-v="1" aria-label="${T('ui.rightSec')}" aria-pressed="${String(m.fb === 1)}">${icon('thumb-up', 'ic-s')}</button>
      <button class="btn btn-s btn-icon ${m.fb === -1 ? 'is-on' : ''}" data-act="fb" data-mid="${m.id}" data-v="-1" aria-label="${T('ui.wrongSec')}" aria-pressed="${String(m.fb === -1)}">${icon('thumb-down', 'ic-s')}</button>
      <button class="btn btn-s ${m.flagged ? 'is-on' : ''}" data-act="flag" data-mid="${m.id}" ${m.flagged ? 'disabled' : ''}>${icon('flag', 'ic-s')}${m.flagged ? T('ui.flagged') : T('ui.flagBtn')}</button>
      <span class="sp"></span>
      ${r.status === 'besvarad' ? html`<button class="btn btn-s btn-icon" data-act="copyMsg" data-mid="${m.id}" aria-label="${T('ui.copyEx')}">${icon('copy', 'ic-s')}</button>` : ''}
    </div>`;
}
const hitTpl = h => html`<button class="fallback-hit" data-act="openPage" data-m="${h.m.id}" data-r="${manRev(h.m)}" data-p="${h.n}" data-s="${h.range ? h.range.start : ''}" data-e="${h.range ? h.range.end : ''}"><strong>${T('ui.devPage', { device: andMore(h.d.name, h.more), page: h.n })}${h.ocr ? html` <span class="ocr-tag">${T('common.ocr')}</span>` : ''}</strong><span ${inLang(h.m)}>${snippetAround(h.text, h.range, 240)}</span></button>`;
function msgTpl(m) {
  if (m.role === 'q') return html`<div class="msg-q" role="group" aria-label="${T('ui.yourQ')}">${m.text}</div>`;
  let inner;
  const stop = html`<span class="sp"></span><button class="btn btn-s btn-quiet" data-act="stopAsk" data-key="${m.key}">${T('common.cancel')}</button>`;
  if (m.state === 'wait') inner = html`<div class="typing">${dots()}<span>${m.note || T('ui.searching')}</span>${stop}</div>${m.hits && m.hits.length ? html`<div class="hits-live"><div class="sources-h">${T('ui.hitsTitle')}</div>${m.hits.map(hitTpl)}</div>` : ''}`;
  else if (m.state === 'blocked') inner = html`<div class="notice crit">${icon('shield')}<div><strong>${T('ui.notSent')}</strong>${T('ui.notSentPnr')}</div></div>`;
  else if (m.state === 'alarm') inner = alarmResultTpl(m.alarm, { deviceId: m.deviceId, code: m.code || m.q.toUpperCase(), mid: m.id, lost: m.lost });
  else if (m.state === 'fallback') inner = html`${unreadTpl(m.lost)}<div class="notice warn">${icon('info')}<div><strong>${T('ui.noAi')}</strong>${m.why || ''} ${m.hits.length ? T('ui.bestPages') : ''}</div></div>
      ${m.hits.length ? m.hits.map(hitTpl) : html`<p>${T('ui.noPages')}</p>`}
      ${aiReady() ? html`<div><button class="btn btn-s" data-act="retryAsk" data-mid="${m.id}">${T('common.retry')}</button></div>` : ''}`;
  else if (m.state === 'error') inner = html`<p class="muted">${m.err || T('ui.wrong')}</p>${m.cancelled ? '' : html`<div><button class="btn btn-s" data-act="retryAsk" data-mid="${m.id}">${T('common.retry')}</button></div>`}`;
  else inner = html`${unreadTpl(m.lost)}${answerTpl(m)}`;
  return html`<article class="msg-a ${m.state === 'alarm' && m.alarm.results.length ? 'bare' : ''}" id="m-${m.id}" aria-label="${T('ui.answer')}">${inner}${solvedOk(m) ? solvedTpl({ mid: m.id, v: m.solved || 0 }) : ''}</article>`;
}
function renderLog(key) {
  const c = chatOf(key), el = document.getElementById('log-' + key);
  if (!el) return;
  el.setAttribute('aria-live', 'off');
  setHTML(el, c.msgs.length ? c.msgs.map(msgTpl) : chatEmptyTpl(key));
}
/* read: svaret är klart och läses upp. */
function updateMsg(m, read = false) {
  const node = document.getElementById('m-' + m.id);
  if (!node) return;
  node.parentElement.setAttribute('aria-live', read ? 'polite' : 'off');
  swapHTML(node, msgTpl(m));
}
function scrollToEnd() { const s = $('#main'); if (s) s.scrollTop = s.scrollHeight; }
/* När svaret är klart: visa frågan överst om svaret är långt, annars hela svaret. */
function revealAnswer(m) {
  const node = document.getElementById('m-' + m.id), main = $('#main');
  if (!node || !main || !main.contains(node)) return;
  const first = node.previousElementSibling && node.previousElementSibling.classList.contains('msg-q') ? node.previousElementSibling : node;
  const top = first.getBoundingClientRect().top - main.getBoundingClientRect().top + main.scrollTop - 14;
  main.scrollTop = Math.min(top, main.scrollHeight - main.clientHeight);
}
/* Frågan som den står i frågeloggen. */
const loggedQ = m => (m.shortcut ? SHORTCUTS[m.kind].q : m.q);
async function askFallback(m, why) {
  m.why = why;
  m.hits = await searchPassages(m.q, m.deviceId, 3);
  m.state = 'fallback';
  m.logP = logQuestion({ d: m.deviceId || '', q: loggedQ(m), k: m.kind, st: 'reserv', m: 'chatt' });
}
/* Korta frågor kan innehålla en larmkod som stöds av registret eller manualen. */
function embeddedCodes(text) {
  if (text.trim().split(/\s+/).length > 9) return [];
  return text.match(/(?<![\p{L}\p{N}])[A-ZÅÄÖ]{1,5}[\s\-.:]{0,2}\d{1,4}[A-ZÅÄÖ]?(?![\p{L}\p{N}])/giu) || [];
}
async function ask(key, text, { kind = '', tier = '', shortcut = false } = {}) {
  const c = chatOf(key);
  text = String(text || '').trim();
  if (!text || c.busy) return false;
  if (findPNR(text).length) {
    c.msgs.push({ id: uid(), role: 'a', key, state: 'blocked' });
    renderLog(key); scrollToEnd();
    announce(`${T('ui.notSent')}. ${T('ui.notSentPnr')}`);
    return false;
  }
  const deviceId = key === 'alla' ? null : key;
  if (deviceId) touchRecent(deviceId);
  /* Trycktes en genväg eller Försök igen i loggen försvinner den knappen. Då går fokus till svaret. */
  const log = document.getElementById('log-' + key), toAnswer = !!log && log.contains(document.activeElement);
  /* Fråga om en viss patient: fast besked direkt, utan larmuppslag, sökträffar eller AI. */
  if (isClinicalQuestion(text)) {
    const res = { status: 'avvisad', svar: LOCAL_TEXT.avvisad, kallor: [], utdrag: [], used: [], ms: 0, tier: 'regel' };
    const ma = { id: uid(), role: 'a', key, deviceId, q: text, kind: 'annat', state: 'done', fb: 0, res };
    c.msgs.push({ id: uid(), role: 'q', text }, ma);
    ma.logP = logQuestion({ d: deviceId || '', q: tx('ui.patientQ'), k: 'annat', st: 'avvisad', m: 'chatt' });
    renderLog(key); scrollToEnd();
    announce(`${T('ui.noClinical')}. ${LOCAL_TEXT.avvisad}`);
    return true;
  }
  /* En avvisad fråga (patientfråga) skickas aldrig vidare som tidigare fråga. */
  const prevA = [...c.msgs].reverse().find(x => x.role === 'a' && x.state === 'done' && x.res && x.res.status !== 'avvisad');
  const m = { id: uid(), role: 'a', key, deviceId, q: text, kind: kind || guessKind(text), state: 'wait', fb: 0, shortcut };
  c.msgs.push({ id: uid(), role: 'q', text }, m);
  c.busy = true;
  /* Avbryt fungerar från första stund: kontrollen finns innan vänteläget visas och prövas efter
     varje steg som väntar. */
  const ctl = c.ctl = new AbortController();
  const live = () => { if (ctl.signal.aborted) throw Object.assign(new Error('cancelled'), { code: 'cancelled' }); };
  renderLog(key); scrollToEnd();
  if (toAnswer) park(document.getElementById('m-' + m.id));
  announce(T('ui.searching'));
  try {
    let code = '', evidence;
    const candidates = isCodeQuery(text) ? [text] : (tier ? [] : embeddedCodes(text).filter(isCodeQuery));
    for (const candidate of candidates) {
      evidence = await alarmEvidence(candidate, deviceId);
      live();
      if (!evidence.notFound) { code = candidate; break; }
    }
    if (code) {
      m.note = T('ui.lookingUpCode'); m.kind = 'alarm'; m.code = code.toUpperCase();
      const res = await lookupAlarm(code, deviceId, { signal: ctl.signal, evidence });
      live();
      m.alarm = res; m.state = 'alarm';
      m.logP = logQuestion({ d: deviceId || (res.results[0] ? res.results[0].device.id : ''), q: m.code, c: m.code, k: 'alarm', st: res.results.length ? 'ok' : (res.textHits ? 'reserv' : 'saknas'), m: 'larm', mt: res.results.some(r => r.entry.mt) ? 1 : 0 });
    } else if (!aiReady()) {
      await askFallback(m, aiWhy());
      live();
    } else {
      /* Sökträffarna visas direkt, så att man kan börja läsa medan AI:n arbetar. */
      try { m.hits = await searchPassages(text, deviceId, 3); } catch (e) { m.hits = []; }
      live();
      if (m.state === 'wait' && document.getElementById('m-' + m.id)) updateMsg(m);
      const res = await askManuals({
        question: text, deviceId, tier: tier || S.settings.aiTier, signal: ctl.signal,
        history: prevA ? [{ q: prevA.q, a: prevA.res.svar }] : []
      });
      live();
      m.res = res; m.state = 'done';
      const dId = deviceId || (res.kallor[0] ? res.kallor[0].deviceId : '');
      /* Texten i en patientfråga sparas aldrig, vare sig mönstret (ovan) eller modellen har avvisat den. */
      m.logP = logQuestion({ d: dId, q: res.status === 'avvisad' ? tx('ui.patientQ') : loggedQ(m), k: m.kind, st: res.status === 'besvarad' ? 'urval' : res.status, m: 'chatt', mt: res.mt ? 1 : 0, ver: res.used.length === 1 ? res.used[0].version : '', ms: res.ms, src: res.kallor.filter(k => k.ok).length });
    }
  } catch (e) {
    if ((e && e.code === 'cancelled') || ctl.signal.aborted) { m.state = 'error'; m.err = T('ui.stopped'); m.cancelled = true; }
    else {
      const why = aiFail(e);
      try { await askFallback(m, why); } catch (e2) { m.state = 'error'; m.err = why || T('ui.wrong'); }
      /* Avbröts frågan medan reservsökningen pågick visas inget reservsvar. */
      if (ctl.signal.aborted) { m.state = 'error'; m.err = T('ui.stopped'); m.cancelled = true; }
    }
  }
  c.busy = false; if (c.ctl === ctl) c.ctl = null;
  if (!deviceId) m.lost = unreadNames();
  /* Rensad konversation: det gamla svaret ritas inte upp i den nya. */
  if (CHATS.get(key) !== c) return true;
  /* Svaret läses upp. Kom det direkt ska "Söker i manualen" inte sägas efteråt. */
  if (document.getElementById('m-' + m.id)) { announce(''); updateMsg(m, true); } else renderLog(key);
  revealAnswer(m);
  return true;
}
FORM.ask = async f => {
  const key = f.dataset.key, ta = f.elements.q, text = ta.value;
  if (!text.trim() || chatOf(key).busy) return;
  const ok = await Promise.race([ask(key, text), sleep(0).then(() => 'pending')]);
  if (ok !== false) { ta.value = ''; ta.style.height = ''; }
};
INPUT.grow = el => { el.style.height = 'auto'; el.style.height = Math.min(160, el.scrollHeight) + 'px'; };
document.addEventListener('keydown', e => {
  if (e.key !== 'Enter' || e.shiftKey || e.isComposing) return;
  const ta = e.target.closest && e.target.closest('.composer textarea');
  if (!ta) return;
  e.preventDefault();
  if (ta.form.requestSubmit) ta.form.requestSubmit(); else ta.form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
});
ACT.shortcut = el => {
  const key = el.dataset.key, k = el.dataset.k;
  if (k === 'alarm') {
    setDevTab(key, 'larm');
    const f = document.getElementById('al-' + key);
    if (f) f.focus();
    return;
  }
  ask(key, txText(SHORTCUTS[k].q), { kind: k, shortcut: true });
};
ACT.exampleQ = el => ask('alla', el.dataset.q);
ACT.stopAsk = el => { const c = chatOf(el.dataset.key); if (c.ctl) c.ctl.abort(); };
ACT.retryAsk = el => {
  const m = findMsg(el.dataset.mid);
  if (!m) return;
  const c = chatOf(m.key), i = c.msgs.indexOf(m);
  if (i > 0) c.msgs.splice(i - 1, 2);
  ask(m.key, m.q, { kind: m.kind, shortcut: m.shortcut });
};
/* Kopian bär samma märkning och varningar som skärmen, så att den inte ser mer säker ut än svaret. */
ACT.copyMsg = el => {
  const m = findMsg(el.dataset.mid);
  if (!m || !m.res) return;
  const r = m.res, out = [];
  if (staleRev(r, m.deviceId)) out.push(T('ui.copyReplaced'), '');
  if (r.status === 'besvarad') {
    for (const u of r.utdrag || []) {
      const used = (r.used || []).find(x => x.manualId === u.manualId), man = manualById(u.manualId);
      out.push(`${[andMore(u.device, u.more), (used && used.title) || (man && man.title) || T('ui.ifuIn'), used && used.version, T('ui.pageIn', { page: u.page }), u.section].filter(Boolean).join(', ')}${u.ocr ? ` (${T('ui.ocrScan')})` : ''}:`, u.text, '');
    }
    if (r.varningar && r.varningar.length) out.push(T('ui.sameWarnings') + ':', ...r.varningar.map(v => `- ${v.text} (${T('ui.devPage', { device: andMore(v.device, v.more), page: v.page })}${v.ocr ? ', ' + T('common.ocr') : ''})`), '');
    out.push([...(r.utdrag || []), ...(r.varningar || [])].some(u => u.ocr) ? T('ui.copyOcr') : T('ui.copyPlain'));
  } else out.push(r.status === 'avvisad' ? LOCAL_TEXT.avvisad : r.noManual ? T('ui.noManual') + '.' : r.partial ? T('ui.noneInPart') + '.' : LOCAL_TEXT.saknas);
  copyText(out.join('\n').trim(), T('ui.copiedEx'));
};
ACT.fb = async el => {
  const m = findMsg(el.dataset.mid);
  if (!m) return;
  const v = Number(el.dataset.v);
  m.fb = m.fb === v ? 0 : v;
  updateMsg(m);
  logPatch(await m.logP, { fb: m.fb });
};
/* Skälet sparas som ett ord ur listan, så att det kan visas på alla språk. Äldre flaggningar har hela texten. */
const FLAG_REASONS = ['wrong', 'unclear', 'device', 'other'];
const flagReason = r => (FLAG_REASONS.includes(r) ? T('ui.reasons.' + r) : r || '');
ACT.flag = el => {
  const m = findMsg(el.dataset.mid);
  if (!m || !m.res) return;
  modal(html`<form data-form="flag" data-mid="${m.id}">
    <div class="modal-h"><h2 class="h2">${T('ui.flagTitle')}</h2><button type="button" class="btn btn-icon btn-quiet" data-act="closeOverlay" aria-label="${T('common.close')}">${icon('x')}</button></div>
    <div class="modal-b">
      <p class="hint">${T('ui.flagInfo')}</p>
      <div class="field"><label for="flReason">${T('ui.flagWhat')}</label><select class="select" id="flReason" name="reason">${FLAG_REASONS.map(k => html`<option value="${k}">${T('ui.reasons.' + k)}</option>`)}</select></div>
      <div class="field"><label for="flNote">${T('ui.comment')}</label><textarea class="textarea" id="flNote" name="note" maxlength="500" placeholder="${T('ui.flagPh')}"></textarea></div>
    </div>
    <div class="modal-f"><button type="button" class="btn" data-act="closeOverlay">${T('common.cancel')}</button><button class="btn btn-primary">${T('ui.flagSend')}</button></div>
  </form>`);
};
FORM.flag = once(async f => {
  const m = findMsg(f.dataset.mid), fd = formData(f);
  if (!m) return;
  if (findPNR(fd.note).length) { badField(f.elements.note, T('ui.commentPnr')); return; }
  const r = m.res, k = r.kallor[0];
  const deviceId = m.deviceId || (k && k.deviceId) || (r.used[0] && r.used[0].deviceId) || '';
  try {
    /* Sidorna sparas som uppgifter och Cleamus egna rader med tx: de visas på läsarens språk (flagAnswer i 07-admin.js). */
    const refs = (r.utdrag || []).map(u => ({ device: u.device, page: u.page, section: u.section || '' })), langs = [...new Set((r.utdrag || []).map(u => (manualById(u.manualId) || {}).lang || ''))];
    const a = refs.length ? trunc(r.svar || '', 1500) : tx(r.status === 'avvisad' ? 'ai.noClinical' : r.noManual ? 'ui.noManual' : 'ai.noExcerpt');
    await addDoc('flags', { deviceId, q: r.status === 'avvisad' ? tx('ui.patientQ') : loggedQ(m), refs, a, lang: langs.length === 1 ? langs[0] : '', reason: fd.reason, note: fd.note, status: 'open', version: r.used.length === 1 ? r.used[0].version : (k ? (manualById(k.manualId) || {}).version || '' : ''), sida: k ? k.page : 0, verified: r.kallor.filter(x => x.ok).length, createdAt: Date.now() });
  } catch (e) { toast(T('ui.flagNotSaved'), 'crit'); return; }
  m.flagged = true; m.fb = -1;
  logPatch(await m.logP, { fb: -1, flag: 1 });
  audit('flag', deviceId, tx('log.ev.flagged', { reason: tx('ui.reasons.' + fd.reason) }), '');
  ACT.closeOverlay();
  updateMsg(m);
  toast(T('ui.flagThanks'));
});
ACT.fav = el => { toggleFav(el.dataset.id); emit(); };

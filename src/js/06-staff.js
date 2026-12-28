/* ===== Cleamu: vyer för personalen ===== */
const V = {};
const UI = { dept: '', q: '', devTab: {}, alarmDev: '' };

function deviceTile(d) {
  const m = manualFor(d), st = manualStatus(m), rep = openReportFor(d.id), fav = favorites().includes(d.id);
  return html`<div class="tile">
    ${devIcon(d)}
    <div><a class="tile-name" href="#enhet-${d.id}"><span class="stretch"></span>${d.name}</a><span class="tile-sub">${makerLine(d) || T('device.noMaker')}</span></div>
    <button class="star above ${fav ? 'is-on' : ''}" data-act="fav" data-id="${d.id}" aria-label="${T('device.fav', { device: labelOf(d) })}" aria-pressed="${String(fav)}">${icon('star')}</button>
    <div class="tile-meta"><span class="badge">${d.dept || T('device.noDept')}</span>${isTwin(d) && d.inventoryNo ? html`<span class="badge">${d.inventoryNo}</span>` : ''}
      ${st.key !== 'ok' ? html`<span class="badge ${st.cls}">${icon(st.ic)}${st.label}</span>` : ''}
      ${rep ? html`<span class="badge b-crit">${icon('warn')}${T('device.openReport')}</span>` : ''}${demoBadge(d)}</div>
  </div>`;
}
const deviceRow = d => html`<div class="row">${devIcon(d)}<div class="row-main"><a class="tile-name" href="#enhet-${d.id}"><span class="stretch"></span>${d.name}</a><span class="row-sub">${[makerLine(d), whereOf(d)].filter(Boolean).join(', ')}</span></div>${icon('right')}</div>`;

/* ----- Hem ----- */
V.hem = {
  render(el) {
    setHTML(el, html`
      <div id="hemIntro"></div>
      <h1 class="h1">${T('home.title')}</h1>
      <div class="omni" data-tour="omni">
        <form class="omni-box" data-form="omni">${icon('search', 'ic-l')}
          <input id="omni" name="q" type="search" autocomplete="off" placeholder="${T('home.placeholder')}" data-input="omni" aria-label="${T('home.searchLabel')}">
          ${micBtn('omni', 'btn-quiet')}<button class="btn btn-primary">${T('home.search')}</button></form>
        <div id="omniSug"></div>
      </div>
      <div class="quick" data-tour="quick">
        <a href="#larm">${icon('bell', 'ic-l')}<span>${T('common.alarmCode')}<small>${T('home.alarmSub')}</small></span></a>
        <button data-act="scanQR">${icon('qr', 'ic-l')}<span>${T('home.scan', { code: html`<span class="nowrap">${T('device.qr')}</span>` })}<small>${T('home.scanSub')}</small></span></button>
        <a href="#natt">${icon('moon', 'ic-l')}<span>${T('common.nightMode')}<small>${T('home.nightSub')}</small></span></a>
        <a href="#fraga">${icon('chat', 'ic-l')}<span>${T('nav.pages.fraga')}<small>${T('home.askSub')}</small></span></a>
      </div>
      <div id="hemBody"></div>
      <div class="sect">${phiNote(T('home.phi'))}</div>`);
    this.update();
  },
  update() {
    const intro = $('#hemIntro'), body = $('#hemBody');
    if (!body) return;
    repaint(intro, S.prefs.introHidden ? '' : html`<section class="intro" data-tour="intro">
      <div><h2 class="h2">${T('home.introTitle')}</h2><p>${T('home.introText')}</p></div>
      <div class="rowflex">${S.settings.demoMode ? html`<button class="btn btn-primary" data-act="demo">${icon('play')}${T('about.startDemo')}</button>` : ''}<button class="btn ${S.settings.demoMode ? 'btn-quiet' : 'btn-primary'}" data-act="tour">${T('nav.tour')}</button><a class="btn btn-quiet" href="#om">${T('home.about')}</a></div>
      <button class="btn btn-quiet btn-icon intro-x" data-act="hideIntro" aria-label="${T('home.hideIntro')}">${icon('x')}</button>
    </section>`);
    const devs = devices(), fav = favorites().map(deviceById).filter(Boolean), rec = recents().map(deviceById).filter(Boolean).filter(d => !fav.includes(d)).slice(0, 4);
    const pend = tips().filter(t => t.status === 'pending').length, fl = flags().filter(f => f.status === 'open').length, rp = newTickets(), renew = isAdmin() ? renewN(renewals()) : 0, toReview = isAdmin() ? courseTodo() : 0;
    const old = manualsToCheck().length;
    repaint(body, html`
      ${isAdmin() ? html`<section class="sect"><div class="sect-head"><h2 class="h2">${T('home.todo')}</h2></div><div class="todo">
        <a href="#granska"><b class="num">${pend}</b><span>${T('home.todoTips', { n: pend })}</span></a>
        <a href="#granska"><b class="num">${fl}</b><span>${T('home.todoFlags', { n: fl })}</span></a>
        <a href="#arenden"><b class="num">${rp}</b><span>${T('home.todoReports', { n: rp })}</span></a>
        <a href="#manualer"><b class="num">${old}</b><span>${T('home.todoManuals', { n: old })}</span></a>
        <a href="#kompetens" data-act="kompOpen" data-tab="fornya"><b class="num">${renew}</b><span>${T('home.todoRenew', { n: renew })}</span></a>
        <a href="#kompetens" data-act="kompOpen" data-tab="kurser"><b class="num">${toReview}</b><span>${T('home.todoCourses', { n: toReview })}</span></a></div></section>` : ''}
      ${myDueTpl()}
      ${!devs.length ? html`<section class="sect"><div class="empty"><h2 class="h3">${T('home.noDevices')}</h2><p>${T('home.addFirst')}</p>${isAdmin() ? html`<button class="btn btn-primary" data-act="upload">${icon('upload')}${T('home.addDevice')}</button>` : html`<button class="btn" data-act="role" data-role="admin">${T('home.switchToAdd')}</button>`}</div></section>` : ''}
      ${fav.length ? html`<section class="sect"><div class="sect-head"><h2 class="h2">${T('home.favourites')}</h2></div><div class="tiles">${fav.map(deviceTile)}</div></section>` : ''}
      ${rec.length ? html`<section class="sect"><div class="sect-head"><h2 class="h2">${T('home.recent')}</h2><a href="#enheter">${T('home.showAll')}</a></div><div class="rows">${rec.map(deviceRow)}</div></section>` : ''}
      ${devs.length && !fav.length && !rec.length ? html`<section class="sect"><div class="sect-head"><h2 class="h2">${T('common.equipment')}</h2><a href="#enheter">${T('home.showAllShort')}</a></div><div class="rows">${devs.slice(0, 5).map(deviceRow)}</div></section>` : ''}`);
  }
};
ACT.hideIntro = () => { S.prefs.introHidden = true; savePrefs(); V.hem.update(); };
INPUT.omni = async el => {
  const q = el.value.trim(), out = $('#omniSug');
  if (!out) return;
  setHTML(out, ''); announce('');
  if (!q || findPNR(q).length) return;
  const low = q.toLowerCase(), found = devices().filter(d => [d.name, d.manufacturer, d.model, d.dept, d.inventoryNo].join(' ').toLowerCase().includes(low)), hits = found.slice(0, 4);
  const now = () => out.isConnected && el.value.trim() === q;
  let evidence = null;
  if (!hits.length && isCodeQuery(q)) {
    /* Uppslaget läser alla manualer. Det görs när man har skrivit klart, inte för varje tecken. */
    await sleep(150);
    evidence = now() ? await alarmEvidence(q).catch(() => null) : null;
  }
  if (!now()) return;
  const codeHits = evidence ? evidence.results : [];
  setHTML(out, html`<div class="omni-sug">
    ${codeHits.map(x => html`<button data-act="omniCode" data-code="${q}" data-id="${x.more ? '' : x.device.id}">${icon('bell')}<span><strong class="code">${x.key}</strong> <span ${inLang(x.manual)}>${x.block ? x.block.head : (x.entry.ai ? '' : x.entry.label || '')}</span></span><span class="sub">${andMore(x.device.name, x.more)}</span></button>`)}
    ${evidence?.textHits ? html`<button data-act="omniCode" data-code="${q}">${icon('bell')}<span>${T('home.lookUp', { code: html`<strong class="code">${q.toUpperCase()}</strong>` })}</span><span class="sub">${T('common.allDevices')}</span></button>` : ''}
    ${hits.map(d => html`<a href="#enhet-${d.id}">${icon('cat-' + (CATS[d.category] ? d.category : 'other'))}<span>${d.name}${isTwin(d) ? html`<small>${whereOf(d)}</small>` : ''}</span>${isTwin(d) ? '' : html`<span class="sub">${d.dept || ''}</span>`}</a>`)}
    ${found.length > hits.length ? html`<button data-act="omniAll">${icon('grid')}<span>${T('home.showHits', { n: found.length })}</span></button>` : ''}
    ${!codeHits.length && !evidence?.textHits && q.length > 2 ? html`<button data-act="omniAsk">${icon('chat')}<span>${T('home.askAll', { q: trunc(q, 60) })}</span><span class="sub">${T('common.allDevices')}</span></button>` : ''}
  </div>`);
  revealResult(out, el.form);
  const n = out.firstElementChild.childElementCount;
  if (n) announce(T('home.nSug', { n }), 700);
};
ACT.omniCode = el => { UI.pendingAlarm = { code: el.dataset.code, dev: el.dataset.id || '' }; location.hash = '#larm'; };
/* Träffarna i listan med all utrustning, där de går att begränsa till en avdelning. */
const showDevices = q => { UI.q = q; UI.dept = ''; location.hash = '#enheter'; };
ACT.omniAll = () => showDevices($('#omni').value.trim());
ACT.omniAsk = () => {
  const q = $('#omni').value.trim();
  if (!q || findPNR(q).length) return;
  UI.pendingAsk = q; location.hash = '#fraga';
};
FORM.omni = async f => {
  const input = f.elements.q, q = input.value.trim();
  if (!q) return;
  if (findPNR(q).length) { badField(input, T('common.pnrText')); return; }
  const low = q.toLowerCase(), hits = devices().filter(d => [d.name, d.model].join(' ').toLowerCase().includes(low));
  if (hits.length === 1) { location.hash = '#enhet-' + hits[0].id; return; }
  /* Är alla träffar av samma modell söker man en av flera likadana enheter. */
  if (hits.length && hits.every(d => likeModel(modelKey(hits[0]), modelKey(d)))) { showDevices(q); return; }
  /* Inventarienumret står på apparaten och är det som skiljer likadana enheter åt. */
  const own = hits.length ? [] : devices().filter(d => String(d.inventoryNo || '').toLowerCase() === low);
  if (own.length === 1) { location.hash = '#enhet-' + own[0].id; return; }
  if (!hits.length && isCodeQuery(q)) {
    const evidence = await alarmEvidence(q).catch(() => null); /* går texten inte att läsa in säger nästa sida det */
    if (!input.isConnected || input.value.trim() !== q) return;
    if (evidence && !evidence.notFound) { UI.pendingAlarm = { code: q, dev: '' }; location.hash = '#larm'; return; }
  }
  UI.pendingAsk = q; location.hash = '#fraga';
};

/* ----- Utrustningsbibliotek ----- */
V.enheter = {
  render(el) {
    setHTML(el, html`
      <div class="page-head"><h1 class="h1">${T('common.equipment')}</h1>${isAdmin() ? html`<button class="btn btn-primary" data-act="upload">${icon('plus')}${T('home.addDevice')}</button>` : ''}</div>
      <div class="rowflex" data-tour="filters"><div class="searchbox">${icon('search')}<input class="input" id="devSearch" type="search" placeholder="${T('devices.searchPh')}" value="${UI.q}" data-input="devSearch" aria-label="${T('devices.searchLabel')}"></div></div>
      <div class="chips" id="deptChips" style="margin:12px 0 18px"></div>
      <div id="devList"></div>`);
    this.update();
  },
  update() {
    const list = $('#devList');
    if (!list) return;
    const ds = depts();
    if (UI.dept && !ds.includes(UI.dept)) UI.dept = '';
    const chip = (x, name, n) => html`<button class="chip ${UI.dept === x ? 'is-on' : ''}" data-act="dept" data-dept="${x}" aria-pressed="${String(UI.dept === x)}">${name} <span class="n num">${n}</span></button>`;
    repaint($('#deptChips'), html`${chip('', T('common.allDepts'), devices().length)}${ds.map(x => chip(x, x, devices().filter(d => d.dept === x).length))}`);
    const low = UI.q.toLowerCase();
    const shown = devices().filter(d => (!UI.dept || d.dept === UI.dept) && (!low || [d.name, d.manufacturer, d.model, d.dept, d.inventoryNo, CATS[d.category]].join(' ').toLowerCase().includes(low)));
    repaint(list, shown.length ? html`<div class="tiles">${shown.map(deviceTile)}</div>` : html`<div class="empty"><h2 class="h3">${devices().length ? T('devices.noMatch') : T('home.noDevices')}</h2><p>${devices().length ? T('devices.noMatchInfo') : T('home.addFirst')}</p>${devices().length ? html`<button class="btn" data-act="clearFilters">${T('home.showAll')}</button>` : ''}</div>`);
  }
};
const announceDevices = wait => { const n = $$('#devList .tile').length; announce(n ? T('devices.nShown', { n }) : T('devices.noMatch'), wait); };
INPUT.devSearch = el => { UI.q = el.value.trim(); V.enheter.update(); announceDevices(700); };
ACT.dept = el => { UI.dept = el.dataset.dept; V.enheter.update(); announceDevices(); };
ACT.clearFilters = () => { UI.q = ''; UI.dept = ''; const i = $('#devSearch'); if (i) i.value = ''; V.enheter.update(); if (i) i.focus(); announceDevices(); };

/* ----- Enhetssida ----- */
const DEV_TABS = [['fraga', 'nav.ask', 'chat'], ['kort', 'common.quickCard', 'card'], ['larm', 'device.tabAlarms', 'bell'], ['tips', 'device.tabTips', 'note'], ['manual', 'common.manual', 'book'], ['info', 'device.tabInfo', 'qr']];
function setDevTab(id, tab) {
  UI.devTab[id] = tab;
  if (ROUTE.name === 'enhet' && ROUTE.id === id) { drawDevTabs(deviceById(id)); drawDevPanel(deviceById(id)); }
}
ACT.devTab = el => {
  const id = el.dataset.id || ROUTE.id;
  UI.devTab[id] = el.dataset.tab;
  if (ROUTE.name === 'enhet' && ROUTE.id === id) setDevTab(id, el.dataset.tab); else location.hash = '#enhet-' + id;
};
const noManualTpl = d => html`<div class="empty"><h2 class="h3">${T('device.noManualTitle')}</h2><p>${T('device.noManualInfo', { device: d.name })}</p>${isAdmin() ? html`<div class="rowflex"><button class="btn btn-primary" data-act="upload" data-id="${d.id}">${icon('upload')}${T('device.uploadManual')}</button>${manuals().length ? html`<button class="btn" data-act="shareUse" data-id="${d.id}">${icon('book')}${T('share.use')}</button>` : ''}</div>` : html`<p class="hint">${T('device.askAdmin')}</p>`}</div>`;
function drawDevHead(d) {
  const m = manualFor(d), st = manualStatus(m), reps = openReportsFor(d.id), rep = reps[0], fav = favorites().includes(d.id), c = contactsOf(d);
  repaint($('#devHead'), html`
    <div class="dev-head" data-tour="devhead">${devIcon(d, 'lg')}
      <div><h1 class="h1">${d.name}</h1><p class="dev-sub">${makerLine(d)}</p></div>
      <div class="dev-actions">
        <button class="star ${fav ? 'is-on' : ''}" data-act="fav" data-id="${d.id}" aria-label="${T('device.fav', { device: d.name })}" aria-pressed="${String(fav)}">${icon('star', 'ic-l')}</button>
        ${c.mt.phone ? html`<a class="btn btn-s" href="${telHref(c.mt.phone)}">${icon('phone', 'ic-s')}${T('common.mtOnCall')} ${c.mt.phone}</a>` : ''}
        ${courseBtn(d)}
        <button class="btn btn-s" data-act="ticketNew" data-id="${d.id}">${icon('clipboard', 'ic-s')}${T('ui.report')}</button>
        ${isAdmin() ? html`<button class="btn btn-s" data-act="editDevice" data-id="${d.id}">${icon('edit', 'ic-s')}${T('device.edit')}</button>` : ''}
      </div>
      <div class="dev-facts"><span class="badge">${icon('pin')}${d.dept || T('device.noDept')}</span>${d.inventoryNo ? html`<span class="badge">${d.inventoryNo}</span>` : ''}
        <span class="badge ${st.cls}" data-tour="version">${icon(st.ic)}${m ? T('device.manualVer', { version: verLine(m) }) : T('store.noManual')}</span>${demoBadge(d)}</div>
    </div>
    ${rep ? html`<div class="notice crit mt14">${icon('warn')}<div><strong>${reps.length > 1 ? T('device.reportsSince', { when: fmtWhen(rep.createdAt), n: reps.length - 1 }) : T('device.reportSince', { when: fmtWhen(rep.createdAt) })}</strong>${T('device.reportStatus', { status: TICKET_STATUS[ticketStatus(rep)], urgency: URGENCY[urgencyOf(rep)].toLowerCase() })} ${rep.code ? T('device.reportCode', { code: rep.code }) + ' ' : ''}${rep.what}${rep.outOfService ? ' ' + T('device.reportOut') : ''}</div></div>` : ''}
    ${st.key === 'stale' ? html`<div class="notice warn mt14">${icon('clock')}<div>${T('device.stale', { date: fmtDate(m.issued), n: S.settings.staleMonths })}</div></div>` : ''}`);
}
function drawDevTabs(d) {
  const tab = UI.devTab[d.id] || 'fraga';
  const nTips = tips().filter(t => t.deviceId === d.id && t.status === 'approved').length;
  repaint($('#devTabs'), DEV_TABS.map(([k, key, ic]) => html`<button role="tab" aria-selected="${String(tab === k)}" class="${tab === k ? 'is-on' : ''}" data-act="devTab" data-id="${d.id}" data-tab="${k}" data-tour="tab-${k}">${icon(ic, 'ic-s')}${T(key)}${k === 'tips' && nTips ? html`<span class="count num">${nTips}</span>` : ''}</button>`));
  linkTabs($('#devTabs'), $('#devPanel'));
}
/* force: rita även om inget har ändrats, till exempel när en knapp i panelen visar att något pågår. */
function drawDevPanel(d, force = true) {
  const tab = UI.devTab[d.id] || 'fraga', m = manualFor(d), el = $('#devPanel');
  if (!el) return;
  el.dataset.tab = tab;
  if (force) painted.delete(el);
  if (tab === 'fraga') {
    if (!m) { setHTML(el, noManualTpl(d)); return; }
    setHTML(el, chatTpl(d.id));
    renderLog(d.id);
  } else if (tab === 'kort') repaint(el, cardPanel(d, m));
  else if (tab === 'larm') repaint(el, alarmPanel(d, m));
  else if (tab === 'tips') repaint(el, tipsPanel(d));
  else if (tab === 'manual') repaint(el, manualPanel(d, m));
  else if (repaint(el, infoPanel(d))) drawQR(d);
}
V.enhet = {
  render(el, route) {
    const d = deviceById(route.id);
    if (!d) {
      setHTML(el, html`<a class="back" href="#enheter">${icon('left', 'ic-s')}${T('common.equipment')}</a><div class="empty"><h1 class="h3">${T('device.notFound')}</h1><p>${T('device.notFoundInfo')}${S.settings.demoMode ? '' : ' ' + T('device.sampleOff')}</p><a class="btn btn-primary" href="#enheter">${T('home.showAll')}</a></div>`);
      return;
    }
    touchRecent(d.id);
    warmLocal(d.id); /* lokal AI: läs in manualen i förväg så att första frågan går fortare */
    warmSearch(d);
    setHTML(el, html`<a class="back" href="#enheter">${icon('left', 'ic-s')}${T('common.equipment')}</a><div id="devHead"></div><div class="tabs tabs-grid" role="tablist" id="devTabs"></div><div id="devPanel"></div>`);
    drawDevHead(d); drawDevTabs(d); drawDevPanel(d);
  },
  update() {
    const d = deviceById(ROUTE.id);
    if (!d || !$('#devHead')) { V.enhet.render($('#view'), ROUTE); return; }
    drawDevHead(d); drawDevTabs(d);
    const tab = UI.devTab[d.id] || 'fraga', panel = $('#devPanel');
    const typing = panel && panel.contains(document.activeElement) && /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName);
    if (tab !== 'fraga' && tab !== 'larm' && !typing) drawDevPanel(d, false);
  }
};

/* Snabbkort */
const cardSrc = (m, b, k) => (b && b.sida ? html`<button class="linkbtn qsrc" data-act="cardSrc" data-m="${m.id}" data-k="${k}">${T('card.page', { page: b.sida })}</button>` : '');
function cardTpl(d, m, card) {
  const c = contactsOf(d);
  const lang = inLang(m);
  return html`<div class="qcard" data-tour="qcard">
    <div class="qcard-head"><strong>${d.name}</strong><span class="badge ${card.status === 'approved' ? '' : 'draft'}">${card.status === 'approved' ? T('card.byAdmin') : T('card.draft')}</span></div>
    ${card.ocr ? html`<div class="ex-ocr" style="padding:8px 18px 0">${icon('info', 'ic-s')}${T('card.ocrNote')}</div>` : ''}
    <div class="qcard-body">
      <section class="qsec"><h2>${icon('power')}${T('card.start')}${card.uppstart.ocr ? html` <span class="ocr-tag">${T('common.ocr')}</span>` : ''}</h2>${card.uppstart.steg.length ? html`<ol ${lang}>${card.uppstart.steg.map(s => html`<li>${s}</li>`)}</ol>` : html`<p class="muted small">${T('card.noStart')}</p>`}${cardSrc(m, card.uppstart, 'uppstart')}</section>
      <section class="qsec"><h2>${icon('bell')}${T('card.alarms')}</h2>${card.larm.length ? html`<ul class="qlarm">${card.larm.map(a => html`<li><p ${lang}>${a.betyder}</p>${a.sida ? html`<span class="qsrc-p">${T('card.page', { page: a.sida })}${a.ocr ? ', ' + T('common.ocr') : ''}</span>` : ''}</li>`)}</ul>` : html`<p class="muted small">${T('card.noAlarms')}</p>`}</section>
      <section class="qsec"><h2>${icon('spray')}${T('ui.kinds.clean')}${card.rengoring.ocr ? html` <span class="ocr-tag">${T('common.ocr')}</span>` : ''}</h2>${card.rengoring.steg.length ? html`<ol ${lang}>${card.rengoring.steg.map(s => html`<li>${s}</li>`)}</ol>` : html`<p class="muted small">${T('card.noClean')}</p>`}${cardSrc(m, card.rengoring, 'rengoring')}</section>
      <section class="qsec"><h2>${icon('warn')}${T('card.important')}</h2>${(card.viktigt || []).length ? html`<ul ${lang}>${card.viktigt.map(s => html`<li>${s}</li>`)}</ul>` : html`<p class="muted small">${T('card.noWarnings')}</p>`}${c.mt.phone ? html`<p class="small mt8">${T('card.onFault', { name: c.mt.name || T('common.mtOnCall'), phone: html`<strong class="code">${c.mt.phone}</strong>` })}</p>` : ''}</section>
    </div>
    <div class="qcard-foot">${T('card.foot', { title: m.title || T('card.theIfu'), version: verLine(m) })}</div>
  </div>`;
}
function cardPanel(d, m) {
  if (!m) return noManualTpl(d);
  const card = m.card;
  if (!card) {
    return html`<div class="empty"><h2 class="h3">${T('card.none')}</h2><p>${T('card.noneInfo')}</p>
      ${aiReady() ? html`<button class="btn btn-primary" data-act="cardMake" data-id="${d.id}">${icon('spark')}${T('card.make')}</button>` : html`<p class="hint">${aiWhyBtn()}</p>`}</div>`;
  }
  const old = cardStale(card, m);
  /* Ett kort från en tidigare version av appen (då Lotsa) kan ha egna formuleringar. Det visas inte för
     personalen och måste skapas om, så att kortet bara består av manualens rader. */
  if (!card.verbatim) {
    return html`<div class="empty"><h2 class="h3">${T('card.oldTitle')}</h2><p>${T('card.oldMade')} ${isAdmin() ? T('card.oldAdmin') : T('card.oldStaff')}</p>
      ${!isAdmin() ? '' : aiReady() ? html`<button class="btn btn-primary" data-act="cardMake" data-id="${d.id}">${icon('spark')}${T('card.remake')}</button>` : html`<p class="hint">${aiWhyBtn()}</p>`}</div>`;
  }
  /* Utkast har ingen granskat. Personalen ser dem inte. */
  if (card.status !== 'approved' && !isAdmin()) {
    return html`<div class="empty"><h2 class="h3">${T('card.inReview')}</h2><p>${T('card.inReviewInfo')}</p></div>`;
  }
  return html`
    ${old ? html`<div class="notice warn" style="margin-bottom:14px">${icon('clock')}<div><strong>${T('card.staleTitle')}</strong>${T('card.staleInfo', { from: card.version || T('card.noVersion'), now: m.version || T('card.noVersion') })}${aiReady() ? '' : html` ${aiWhyBtn()}`}</div></div>` : ''}
    ${card.status !== 'approved' ? html`<div class="notice" style="margin-bottom:14px">${icon('info')}<div><strong>${T('card.draftTitle')}</strong>${T('card.draftInfo')}${isAdmin() ? html`<br><button class="btn btn-s btn-primary" data-act="cardApprove" data-id="${d.id}">${icon('check', 'ic-s')}${T('card.approve')}</button>` : ''}</div></div>` : ''}
    ${cardTpl(d, m, card)}
    <div class="rowflex mt14">
      <button class="btn btn-primary" data-act="cardPdf" data-id="${d.id}" ${card.status === 'approved' && !old ? '' : 'disabled'}>${icon('download')}${T('card.download')}</button>
      ${card.uppstart.steg.length && card.status === 'approved' && !old ? html`<button class="btn" data-act="cardSteps" data-id="${d.id}" data-k="uppstart">${icon('steps')}${T('card.startSteps')}</button>` : ''}
      ${aiReady() ? html`<button class="btn" data-act="cardMake" data-id="${d.id}">${icon('spark')}${T('card.remake')}</button>` : ''}
    </div>
    <p class="hint mt8">${card.status !== 'approved' ? T('card.printWhen') + ' ' : card.approvedAt ? T('card.reviewedOn', { date: fmtDate(card.approvedAt) }) + ' ' : ''}${T('card.madeOn', { date: fmtDate(card.madeAt), version: card.version || T('card.theManual') })}</p>`;
}
ACT.cardSrc = async el => {
  const m = manualById(el.dataset.m);
  if (!m || !m.card) return;
  const b = m.card[el.dataset.k], pages = await pagesOf(m);
  const v = b.citat ? strictQuote(pages, b.sida, b.citat) : { ok: false, page: b.sida };
  /* Rubriken är skriven av AI:n och visas inte i källvisaren. Bara sidan och det kontrollerade citatet. */
  openSource({ manualId: m.id, page: v.page || b.sida, range: v.range || null });
};
ACT.cardSteps = el => {
  const d = deviceById(el.dataset.id), m = manualFor(d);
  /* Bara granskade snabbkort får visas steg för steg. */
  if (!m || !m.card || !m.card.verbatim || m.card.status !== 'approved' || cardStale(m.card, m)) return;
  const b = m.card[el.dataset.k];
  openSteps({ title: T(el.dataset.k === 'uppstart' ? 'card.stepsStart' : 'card.stepsClean', { device: d.name }), sub: T(b.ocr ? 'card.fromOcr' : 'card.from', { page: b.sida }), steps: b.steg, m });
};
let cardsBusy = 0; /* snabbkort som skapas just nu. Demon startar inte förrän de är sparade. */
ACT.cardMake = async el => {
  const d = deviceById(el.dataset.id), m = manualFor(d);
  if (!m || !aiReady()) return;
  hold(el); cardsBusy++;
  setHTML(el, html`${dots()} ${T('card.reading')}`);
  announce(T('card.reading'));
  try {
    const card = await generateCard(d, m);
    /* Byttes manualen ut medan kortet skapades sparas inget: utkastet hör till den gamla versionen. */
    const now = await freshManual(m); /* färsk läsning, inte bara den lokala kopian */
    if (!now || manRev(now) !== manRev(m)) toast(T('card.replaced'), 'crit');
    else if (!card.uppstart.steg.length && !card.larm.length && !card.rengoring.steg.length) { toast(T('card.empty'), 'crit'); }
    else {
      await saveDoc('manuals', m.id, { card });
      audit('card', d.id, tx('log.ev.cardMade', { version: m.version || tx('card.theManual') }));
      toast(T('card.made'));
    }
  } catch (e) { toast(aiFail(e) || T('card.failed'), 'crit'); }
  cardsBusy--;
  if (ROUTE.name === 'enhet' && ROUTE.id === d.id) drawDevPanel(deviceById(d.id));
};
ACT.cardApprove = async el => {
  const d = deviceById(el.dataset.id), m = manualFor(d);
  if (!m || !m.card) return;
  /* Ett kort från en tidigare uppladdning av manualen får inte godkännas på den nya. */
  let now;
  try { now = await freshManual(m); } catch (e) { toast(T('card.notChecked'), 'crit'); return; }
  if (!now || !now.card || !now.card.verbatim || cardStale(now.card, now) || now.card.madeAt !== m.card.madeAt) { toast(T('card.changed'), 'crit'); return; }
  await saveDoc('manuals', m.id, { card: { ...m.card, status: 'approved', approvedAt: Date.now(), approvedBy: S.uid || '' } });
  audit('card', d.id, tx('log.ev.cardOk'));
  toast(T('card.approved'));
};

/* Larmkoder på enhetssidan */
function alarmPanel(d, m) {
  if (!m) return noManualTpl(d);
  const entries = Object.entries(alarmsOf(m));
  return html`<div data-alarmbox>
    <form class="alarm-form" data-form="alarm" data-scope="${d.id}" data-out="alOut-${d.id}">
      <div class="field"><label for="al-${d.id}">${T('alarm.field')}</label><input class="input alarm-input" id="al-${d.id}" name="code" placeholder="${T('alarm.eg', { code: entries.length ? entries[0][0] : 'E-23' })}" autocomplete="off" autocapitalize="characters" spellcheck="false" enterkeyhint="search" required></div>
      <p class="hint">${T('alarm.fieldHint')}</p>
      <button class="btn btn-primary btn-lg">${T('alarm.lookUp')}</button>
    </form>
    ${entries.length ? html`<div class="codechips"><span class="small muted">${T('alarm.codes')}</span>${entries.map(([k]) => html`<button class="codechip" data-act="codechip" data-code="${k.split('–')[0]}">${k}</button>`)}</div>` : ''}
    <div id="alOut-${d.id}" class="stack" style="margin-top:20px" aria-live="polite"></div>
  </div>
  ${entries.length ? html`<section class="sect"><div class="sect-head"><h2 class="h2">${T('alarm.register')}</h2></div>
    <div class="table-wrap"><table class="table regtable"><thead><tr><th>${T('alarm.code')}</th><th>${T('alarm.text')}</th><th>${T('alarm.prio')}</th><th class="r">${T('common.page')}</th></tr></thead><tbody>
    ${entries.map(([k, e]) => { const pr = prioOf(e.prio); return html`<tr><td>${k}</td><td>${e.ai ? html`<span class="muted">${T('alarm.notReviewed', { page: e.sida || '?' })}</span>` : e.label ? html`<span ${inLang(m)}>${e.label}</span>` : html`<span class="muted">${T('alarm.seePage', { page: e.sida || '?' })}</span>`}${e.mt ? html` <span class="badge b-crit">${T('alarm.contactMt')}</span>` : ''}${e.ai ? html` <span class="badge">${T('alarm.byAi')}</span>` : ''}</td><td>${pr ? html`<span class="prio ${pr.cls}"><i></i>${pr.short}</span>` : ''}</td><td class="r num" data-l="${T('common.pageLow')}">${e.sida || ''}</td></tr>`; })}
    </tbody></table></div><p class="hint mt8">${T('alarm.registerInfo')}</p></section>` : ''}`;
}

/* Lokala tips */
const tipTpl = t => html`<div class="tipnote"><span class="tip-label">${T('tips.label')}</span><p>${t.text}</p><span class="tip-meta">${T('tips.approvedOn', { date: fmtDate(t.decidedAt || t.createdAt) })}</span></div>`;
function tipsPanel(d) {
  const list = tips().filter(t => t.deviceId === d.id), ok = list.filter(t => t.status === 'approved');
  const pend = list.filter(t => t.status === 'pending' && (isAdmin() || (S.uid && t.by === S.uid) || t.mine));
  const hidden = list.filter(t => t.status === 'pending').length - pend.length;
  return html`
    <p class="page-sub" style="margin-top:0">${T('tips.info')}</p>
    ${ok.length ? html`<div class="tipgrid" data-tour="tips">${ok.map(tipTpl)}</div>` : html`<div class="empty"><p>${T('tips.none')}</p></div>`}
    ${pend.length ? html`<section class="sect"><div class="sect-head"><h2 class="h2">${T('tips.pending')}</h2></div><div class="rows">${pend.map(t => html`<div class="row wrap-s"><div class="row-main"><span>${t.text}</span><span class="row-sub">${T('tips.sentIn', { when: fmtWhen(t.createdAt) })}</span></div>
      ${isAdmin() ? html`<div class="row-meta"><button class="btn btn-s btn-primary" data-act="tipDecide" data-id="${t.id}" data-v="approved">${T('tips.approve')}${srFor(t.text)}</button><button class="btn btn-s" data-act="tipDecide" data-id="${t.id}" data-v="rejected">${T('tips.reject')}${srFor(t.text)}</button></div>` : html`<span class="badge">${T('tips.waiting')}</span>`}</div>`)}</div></section>` : ''}
    ${hidden > 0 ? html`<p class="hint mt14">${T('tips.hidden', { n: hidden })}</p>` : ''}
    <section class="sect"><div class="sect-head"><h2 class="h2">${T('tips.add')}</h2></div>
      <form class="stack" data-form="tip" data-id="${d.id}"><div class="field"><textarea class="textarea" name="text" id="tip-${d.id}" required maxlength="400" placeholder="${T('tips.placeholder')}" aria-label="${T('tips.yours')}"></textarea></div>
        <div class="rowflex">${micBtn('tip-' + d.id)}<button class="btn btn-primary">${isAdmin() ? T('tips.addBtn') : T('tips.send')}</button></div></form></section>`;
}
FORM.tip = once(async f => {
  const text = f.elements.text.value.trim();
  if (!text) return;
  if (findPNR(text).length) { badField(f.elements.text, T('tips.pnr')); return; }
  const admin = isAdmin();
  try {
    await addDoc('tips', { deviceId: f.dataset.id, text, status: admin ? 'approved' : 'pending', by: S.uid || '', mine: !S.uid, createdAt: Date.now(), ...(admin ? { decidedAt: Date.now() } : {}) });
  } catch (e) { toast(T('tips.notSaved'), 'crit'); return; }
  f.reset();
  if (admin) audit('tip', f.dataset.id, tx('log.ev.tipAdded'));
  toast(admin ? T('tips.added') : T('tips.thanks'));
  if (ROUTE.name === 'enhet') drawDevPanel(deviceById(ROUTE.id));
});
ACT.tipDecide = async el => {
  const t = tips().find(x => x.id === el.dataset.id);
  if (!t) return;
  await saveDoc('tips', t.id, { status: el.dataset.v, decidedAt: Date.now(), decidedBy: S.uid || '' });
  audit('tip', t.deviceId, tx(el.dataset.v === 'approved' ? 'log.ev.tipOk' : 'log.ev.tipNo'));
  toast(el.dataset.v === 'approved' ? T('tips.approvedNow') : T('tips.rejectedNow'));
};

/* Manual: version, historik och sökning */
function manualPanel(d, m) {
  if (!m) return noManualTpl(d);
  const st = manualStatus(m), hist = m.history || [];
  return html`
    <div class="two">
      <div class="panel"><div class="panel-h"><h2 class="h3">${T('man.current')}</h2>${statusBadge(m)}</div>
        <dl class="kv"><dt>${T('man.document')}</dt><dd>${m.title || m.fileName || T('ui.ifu')}</dd><dt>${T('man.version')}</dt><dd>${m.version || T('common.missing')}</dd><dt>${T('man.issued')}</dt><dd>${m.issued ? html`${fmtDate(m.issued)} <span class="muted">(${T('man.ago', { age: ageLabel(st.months) })})</span>` : T('common.missing')}</dd><dt>${T('nav.language')}</dt><dd>${langName(m.lang)}</dd><dt>${T('man.pages')}</dt><dd class="num">${m.pageCount || (m.pages ? m.pages.length : '')}</dd><dt>${T('man.uploaded')}</dt><dd>${fmtDate(m.uploadedAt)}</dd></dl>
        <div class="rowflex mt14"><button class="btn btn-s" data-act="openManual" data-m="${m.id}">${icon('book', 'ic-s')}${T('man.read')}</button>${isAdmin() ? html`<button class="btn btn-s" data-act="upload" data-id="${d.id}">${icon('upload', 'ic-s')}${T('man.uploadNew')}</button>` : ''}</div></div>
      <div class="panel"><div class="panel-h"><h2 class="h3">${T('man.history')}</h2></div>
        ${hist.length ? html`<div class="stack">${hist.map(h => html`<div>${h.issued ? T('store.verIssued', { version: html`<strong>${h.version || T('man.earlier')}</strong>`, date: fmtDate(h.issued) }) : html`<strong>${h.version || T('man.earlier')}</strong>`}<div class="small muted">${T('man.replacedOn', { date: fmtDate(h.replacedAt) })}${h.note ? '. ' + txText(h.note) : ''}</div></div>`)}</div>` : html`<p class="muted">${T('man.noHistory')}</p>`}
        <p class="hint mt14">${T('man.historyInfo')}</p></div>
    </div>
    ${sharedTpl(d, m)}
    <section class="sect"><div class="sect-head"><h2 class="h2">${T('man.search')}</h2></div>
      <div class="searchbox">${icon('search')}<input class="input" type="search" id="ms-${d.id}" placeholder="${T('man.searchPh')}" data-input="manualSearch" data-id="${d.id}" aria-label="${T('man.search')}"></div>
      <div id="msOut-${d.id}" class="stack mt14"></div></section>`;
}
INPUT.manualSearch = debounce(async el => {
  const d = deviceById(el.dataset.id), m = manualFor(d), out = $('#msOut-' + el.dataset.id), q = el.value.trim();
  if (!out || !m) return;
  if (q.length < 2) { setHTML(out, ''); announce(''); return; }
  const pages = await pagesOf(m), low = q.toLowerCase(), now = () => out.isConnected && el.value.trim() === q;
  if (!now()) return; /* mer är skrivet, och den sökningen är på väg */
  if (!pages.length) { setHTML(out, html`<div class="notice warn">${icon('warn')}<div>${noText()}</div></div>`); return; }
  let hits = pages.map(p => { const i = p.text.toLowerCase().indexOf(low); return i >= 0 ? { p, range: { start: i, end: i + q.length } } : null; }).filter(Boolean);
  if (!hits.length) {
    const words = searchTerms(q, m.lang), foreign = isForeign(q, m.lang), idx = await pageIndex(m, pages);
    if (!now()) return;
    hits = rankPages(idx, words).slice(0, 6).map(r => {
      const p = pages.find(x => x.n === r.n);
      return { p, range: (foreign ? groupRange : wordRange)(p.text, words) };
    });
  }
  setHTML(out, hits.length ? html`<p class="small muted">${T('man.hitPages', { n: hits.length })}</p>${hits.slice(0, 10).map(h => html`<button class="fallback-hit" data-act="openPage" data-m="${m.id}" data-p="${h.p.n}" data-s="${h.range ? h.range.start : ''}" data-e="${h.range ? h.range.end : ''}"><strong>${T('common.pageN', { page: h.p.n })}${h.p.ocr ? html` <span class="ocr-tag">${T('common.ocr')}</span>` : ''}</strong><span ${inLang(m)}>${snippetAround(h.p.text, h.range, 220)}</span></button>`)}` : html`<p class="muted">${T('man.noHits', { q })}</p>`);
  announce(hits.length ? T('man.hitPages', { n: hits.length }) : T('man.noHits', { q }), 600);
}, 160);

/* QR och kontakt */
function deviceUrl(d) {
  const base = String(S.settings.baseUrl || ARTIFACT_URL || '').split('#')[0].trim();
  return base ? base + '#enhet-' + d.id : '';
}
function infoPanel(d) {
  const c = contactsOf(d), url = deviceUrl(d);
  const contact = (x, fallback) => html`<div class="contact"><span class="small muted">${x.name || fallback}</span>${x.phone ? telLink(x.phone) : html`<span class="muted">${T('device.noPhone')}</span>`}${x.hours ? html`<span class="small">${x.hours}</span>` : ''}${x.email ? html`<a class="small" href="mailto:${x.email}">${x.email}</a>` : ''}</div>`;
  return html`<div class="two">
    <div class="panel" data-tour="qr"><div class="panel-h"><h2 class="h3">${T('device.qrTitle')}</h2></div>
      <div class="qrbox"><div class="qr" id="qr-${d.id}"></div>
        <div class="stack"><p>${T('device.qrInfo')}</p>
          ${url ? html`<p class="urlline">${url}</p>` : html`<div class="notice warn">${icon('info')}<div>${T('device.noUrl')}</div></div>`}
          <div class="rowflex"><button class="btn btn-primary" data-act="labelPdf" data-id="${d.id}" ${url ? '' : 'disabled'}>${icon('download')}${T('device.label')}</button>${url ? html`<button class="btn" data-act="copyUrl" data-id="${d.id}">${icon('copy')}${T('device.copyLink')}</button>` : ''}</div></div></div>
      <p class="hint mt14">${T('device.linkInfo')}</p></div>
    <div class="stack">
      ${contact(c.mt, T('common.mtOnCall'))}${contact(c.support, T('ui.support'))}
      <div class="panel"><dl class="kv"><dt>${T('common.maker')}</dt><dd>${d.manufacturer || T('common.missing')}</dd><dt>${T('common.model')}</dt><dd>${d.model || T('common.missing')}</dd><dt>${T('common.type')}</dt><dd>${CATS[d.category] || T('ui.cats.other')}</dd><dt>${T('common.dept')}</dt><dd>${d.dept || T('common.missing')}</dd><dt>${T('device.assetNo')}</dt><dd>${d.inventoryNo || T('common.missing')}</dd></dl></div>
    </div></div>`;
}
ACT.copyUrl = el => { const d = deviceById(el.dataset.id); if (d) copyText(deviceUrl(d), T('device.linkCopied')); };

/* ----- Fråga över alla manualer ----- */
V.fraga = {
  render(el) {
    setHTML(el, html`<div class="page-head"><h1 class="h1">${T('nav.pages.fraga')}</h1>${manuals().length ? html`<button class="btn btn-s" data-act="clearChat">${icon('plus', 'ic-s')}${T('ask.newChat')}</button>` : ''}</div>${manuals().length ? chatTpl('alla') : html`<div class="empty"><h2 class="h3">${T('ask.noManuals')}</h2><p>${T('ask.noManualsInfo')}</p></div>`}`);
    renderLog('alla');
    if (UI.pendingAsk) { const q = UI.pendingAsk; UI.pendingAsk = ''; ask('alla', q); }
  }
};
ACT.clearChat = () => { const c = CHATS.get('alla'); if (c && c.ctl) c.ctl.abort(); CHATS.delete('alla'); V.fraga.render($('#view')); announce(T('ask.cleared')); };

/* ----- Larmkodsläge ----- */
V.larm = {
  render(el) {
    const withManual = devices().filter(d => manualFor(d));
    if (UI.alarmDev && !withManual.some(d => d.id === UI.alarmDev)) UI.alarmDev = '';
    setHTML(el, html`
      <div class="page-head"><h1 class="h1">${T('common.alarmCode')}</h1></div>
      <p class="page-sub">${photoOn() ? T('alarm.introPhoto') : T('alarm.intro')}</p>
      <div data-alarmbox data-tour="alarm">
        <form class="alarm-form ${photoOn() ? 'has-photo' : ''}" data-form="alarm" data-out="alOut">
          <div class="field"><label for="alCode">${T('alarm.field')}</label><input class="input alarm-input" id="alCode" name="code" placeholder="${T('alarm.eg', { code: 'E-23' })}" autocomplete="off" autocapitalize="characters" spellcheck="false" enterkeyhint="search" required></div>
          <div class="field"><label for="alScope">${T('common.device')}</label><select class="select" id="alScope" name="scope" data-change="alarmScope" style="min-height:64px"><option value="">${T('common.allDevices')}</option>${withManual.map(d => html`<option value="${d.id}" ${UI.alarmDev === d.id ? 'selected' : ''}>${labelOf(d)}</option>`)}</select></div>
          <button class="btn btn-primary btn-lg" style="min-height:64px">${T('alarm.lookUp')}</button>
          ${photoOn() ? html`<button type="button" class="btn btn-lg alarm-photo" style="min-height:64px" data-act="photo" data-from="larm" aria-label="${T('alarm.photo')}" title="${T('alarm.photo')}">${icon('camera')}<span class="lbl">${T('alarm.photoBtn')}</span></button>` : ''}
        </form>
        <div class="codechips" id="alChips"></div>
        <div id="alOut" class="stack" style="margin-top:20px" aria-live="polite"></div>
      </div>
      <div class="sect">${phiNote(T('alarm.phi'))}</div>`);
    drawAlarmChips();
    if (UI.pendingAlarm) {
      const p = UI.pendingAlarm; UI.pendingAlarm = null;
      $('#alCode').value = p.code;
      if (p.dev) { $('#alScope').value = p.dev; UI.alarmDev = p.dev; drawAlarmChips(); }
      runAlarm(p.code, p.dev || null, $('#alOut'));
    }
  }
};
function drawAlarmChips() {
  const el = $('#alChips');
  if (!el) return;
  const d = UI.alarmDev && deviceById(UI.alarmDev);
  let chips = [];
  if (d) chips = Object.keys(alarmsOf(manualFor(d))).map(k => ({ k, dev: d.id }));
  else if (S.settings.demoMode) chips = [{ k: 'E-23', dev: '' }, { k: 'T-112', dev: '' }, { k: 'F5', dev: '' }, { k: 'Err 11', dev: '' }, { k: 'V-215', dev: '' }].filter(c => devices().some(x => matchAlarm(alarmsOf(manualFor(x)), c.k)));
  setHTML(el, chips.length ? html`<span class="small muted">${d ? T('alarm.codes') : T('alarm.tryOne')}</span>${chips.map(c => html`<button class="codechip" data-act="codechip" data-code="${c.k.split('–')[0]}" data-dev="${c.dev}">${c.k}</button>`)}` : '');
}
CHANGE.alarmScope = el => { UI.alarmDev = el.value; drawAlarmChips(); };

/* ----- Nattläge ----- */
const NIGHT = { deviceId: '', mode: '', picking: false };
V.natt = {
  enter() { document.documentElement.classList.add('night'); if (!NIGHT.deviceId) { const r = recents().map(deviceById).filter(Boolean)[0]; NIGHT.deviceId = r ? r.id : ''; NIGHT.picking = !r; } },
  leave() { document.documentElement.classList.remove('night'); },
  render(el) { drawNight(el); },
  update() { if (!$('#nOut') && !NIGHT.picking) drawNight($('#view')); }
};
function nightDevices() {
  const order = [...recents(), ...favorites()];
  return devices().slice().sort((a, b) => { const ia = order.indexOf(a.id), ib = order.indexOf(b.id); return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib); });
}
function drawNight(el) {
  const d = NIGHT.deviceId && deviceById(NIGHT.deviceId);
  const head = html`<div class="nhead"><h1 class="h1">${icon('moon', 'ic-l')}${T('common.nightMode')}</h1><a class="btn" href="#hem">${T('night.exit')}</a></div>`;
  if (!d || NIGHT.picking) {
    setHTML(el, html`<div class="nview">${head}<h2 class="h2">${T('night.which')}</h2>
      <div class="npick">${nightDevices().map(x => html`<button data-act="nPick" data-id="${x.id}">${devIcon(x)}<div>${x.name}<span>${whereOf(x)}</span></div></button>`)}</div>
      ${!devices().length ? html`<div class="empty"><p>${T('night.noDevices')}</p></div>` : ''}</div>`);
    return;
  }
  const m = manualFor(d), c = contactsOf(d);
  setHTML(el, html`<div class="nview">${head}
    <button class="ndev" data-act="nChange" data-tour="ndev">${devIcon(d)}<div><strong>${d.name}</strong><span>${whereOf(d)}</span></div><span class="chg">${T('night.change')}</span></button>
    ${m ? html`<div class="ngrid" data-tour="ngrid">${[['start', 'power', 'night.start'], ['alarm', 'bell', 'ui.shortcuts.alarm'], ['clean', 'spray', 'ui.kinds.clean']].map(([k, ic, key]) => html`
      <button class="nbtn ${NIGHT.mode === k ? 'is-on' : ''}" data-act="nGo" data-k="${k}" aria-pressed="${String(NIGHT.mode === k)}">${icon(ic, 'ic-xl')}${T(key)}</button>`)}</div>` : html`<div class="notice warn">${icon('warn')}<div>${T('night.noManual', { device: d.name })}</div></div>`}
    <div class="nout" id="nOut" aria-live="polite"></div>
    ${m ? html`<form class="composer" data-form="nAsk"><textarea id="nQ" name="q" rows="1" maxlength="1200" placeholder="${T('night.otherPh')}" data-input="grow" enterkeyhint="send" aria-label="${T('night.other')}"></textarea>${micBtn('nQ', 'btn-quiet')}<button class="btn btn-primary btn-icon" aria-label="${T('ui.sendQ')}">${icon('send')}</button></form>` : ''}
    ${c.mt.phone ? html`<a class="ncall" href="${telHref(c.mt.phone)}">${icon('phone', 'ic-l')}<div><span>${c.mt.name || T('common.mtOnCall')}${c.mt.hours ? ', ' + c.mt.hours.toLowerCase() : ''}</span><strong>${c.mt.phone}</strong></div></a>` : ''}
    ${phiNote(S.caps.dictation ? T('night.phiSpeak') : T('night.phi'))}
  </div>`);
  drawNightOut();
}
function drawNightOut() {
  const out = $('#nOut'), d = deviceById(NIGHT.deviceId);
  if (!out || !d) return;
  const m = manualFor(d), k = NIGHT.mode;
  out.setAttribute('aria-live', k === 'alarm' ? 'off' : 'polite'); /* fältet för larmkoden får fokus och läses då */
  if (!k || !m) { setHTML(out, ''); return; }
  if (k === 'alarm') {
    const keys = Object.keys(alarmsOf(m));
    setHTML(out, html`<div data-alarmbox><form class="alarm-form" style="grid-template-columns:minmax(0,1fr) auto" data-form="alarm" data-scope="${d.id}" data-out="nAl">
        <div class="field"><label for="nCode">${T('night.field')}</label><input class="input alarm-input" id="nCode" name="code" placeholder="${T('alarm.eg', { code: keys[0] || 'E-23' })}" autocomplete="off" autocapitalize="characters" spellcheck="false" enterkeyhint="search" required></div>
        <button class="btn btn-primary btn-lg" style="min-height:84px">${T('alarm.lookUp')}</button></form>
      ${keys.length ? html`<div class="codechips">${keys.map(x => html`<button class="codechip" data-act="codechip" data-code="${x.split('–')[0]}">${x}</button>`)}</div>` : ''}
      <div id="nAl" class="stack" style="margin-top:16px" aria-live="polite"></div></div>`);
    return;
  }
  if (k === 'ask') { setHTML(out, logTpl(d.id)); renderLog(d.id); return; }
  /* Nattläget använder bara granskade snabbkort som gäller nuvarande manual. Annars frågas manualen. */
  const cardOk = m.card && m.card.verbatim && m.card.status === 'approved' && !cardStale(m.card, m);
  const b = cardOk && (k === 'start' ? m.card.uppstart : m.card.rengoring);
  if (b && b.steg && b.steg.length) {
    setHTML(out, html`<article class="msg-a"><div class="a-body"><ol ${inLang(m)}>${b.steg.map(s => html`<li>${s}</li>`)}</ol></div>
      ${(m.card.viktigt || []).length ? html`<div class="notice crit">${icon('warn')}<div><strong>${T('night.warnings')}</strong>${m.card.viktigt.map(s => html`<span class="warnline" ${inLang(m)}>${s}</span>`)}</div></div>` : ''}
      <div class="a-meta"><span>${T(b.ocr ? 'card.fromOcr' : 'card.from', { page: b.sida })} (${m.version || T('store.noVersion')}). ${m.card.approvedAt ? T('card.reviewedOn', { date: fmtDate(m.card.approvedAt) }) : T('card.reviewed')}</span></div>
      <div class="a-actions"><button class="btn btn-primary" data-act="cardSteps" data-id="${d.id}" data-k="${k === 'start' ? 'uppstart' : 'rengoring'}">${icon('steps')}${T('ui.steps')}</button><button class="btn" data-act="cardSrc" data-m="${m.id}" data-k="${k === 'start' ? 'uppstart' : 'rengoring'}">${icon('book')}${T('night.showInManual')}</button>${aiReady() ? html`<button class="btn" data-act="nAI" data-k="${k}">${T('night.details')}</button>` : ''}</div></article>`);
    return;
  }
  NIGHT.mode = 'ask';
  setHTML(out, logTpl(d.id));
  ask(d.id, txText(SHORTCUTS[k].q), { kind: k, shortcut: true });
}
/* Efter valet hamnar fokus på den valda apparaten, och vid byte på frågan vilken det gäller. */
ACT.nPick = el => { NIGHT.deviceId = el.dataset.id; NIGHT.picking = false; NIGHT.mode = ''; touchRecent(el.dataset.id); drawNight($('#view')); $('.ndev').focus({ preventScroll: true }); };
ACT.nChange = () => { NIGHT.picking = true; drawNight($('#view')); park($('#view h2')); };
/* k är knappen som är intryckt, eller '' när en egen fråga har ställts. */
const markNight = k => $$('.nbtn').forEach(b => { b.classList.toggle('is-on', b.dataset.k === k); b.setAttribute('aria-pressed', String(b.dataset.k === k)); });
ACT.nGo = el => {
  NIGHT.mode = el.dataset.k;
  const d = deviceById(NIGHT.deviceId), m = manualFor(d);
  markNight(el.dataset.k);
  drawNightOut();
  /* Snabbkortet loggas bara när det visas. Annars frågar nattläget manualen, och den frågan loggas av chatten. */
  const card = NIGHT.mode !== 'alarm' && m && m.card && $('#nOut > article.msg-a');
  if (card) {
    const ref = logQuestion({ d: d.id, q: SHORTCUTS[el.dataset.k].label, k: el.dataset.k, st: 'ok', m: 'natt' });
    card.insertAdjacentHTML('beforeend', part(solvedTpl({ ctx: solvedCtx({ ref, deviceId: d.id, did: [T('night.tried', { card: txText(SHORTCUTS[el.dataset.k].label) })] }) })));
  }
  const f = $('#nCode');
  if (f) f.focus();
  const out = $('#nOut');
  if (out && out.scrollIntoView) out.scrollIntoView({ block: 'nearest' });
};
ACT.nAI = el => { const d = deviceById(NIGHT.deviceId); NIGHT.mode = 'ask'; setHTML($('#nOut'), logTpl(d.id)); ask(d.id, txText(SHORTCUTS[el.dataset.k].q), { kind: el.dataset.k, shortcut: true }); };
FORM.nAsk = f => {
  const d = deviceById(NIGHT.deviceId), text = f.elements.q.value.trim();
  if (!d || !text || chatOf(d.id).busy) return;
  NIGHT.mode = 'ask';
  markNight('');
  setHTML($('#nOut'), logTpl(d.id));
  if (!findPNR(text).length) { f.elements.q.value = ''; f.elements.q.style.height = ''; }
  ask(d.id, text);
};

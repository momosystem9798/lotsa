/* ===== Cleamu: påminnelser om kompetensintyg =====
   Visar när ett intyg snart går ut (inom 30 dagar), har gått ut eller har slutat gälla efter en ny manual.
   - Personalen ser antalet på startsidan och i menyn, och vilka det gäller överst i Mina intyg. Där räknas också kurser som
     krävs för avdelningen men som inte är gjorda.
   - Ansvarig ser allas på startsidan, i Översikt och under Kompetens, fliken Att förnya.
   Inget sparas och inget skickas. Allt räknas ur intygen när sidan ritas, så en påminnelse försvinner så fort kursen är
   gjord på nytt. Räkna den aldrig med memo (02-store.js), för svaret ändras med dagens datum och inte bara med datan.
   Vad som gäller avgörs på ett ställe, certStatus i 11-courses.js. st är en status därifrån med intyget i st.z. */

/* Märkets text. I matrisen räcker det att intyget går ut inom 30 dagar, men den som ska förnya vill veta när. */
function certLabel(st) {
  if (st.key !== 'soon') return st.label;
  const n = daysBetween(Date.now(), st.z.validUntil);
  return n < 1 ? T('remind.today') : n === 1 ? T('remind.tomorrow') : T('remind.inDays', { n });
}
/* Ordningen: det som inte gäller längre, det som saknas och det som går ut, med närmaste datum först. */
const DUE_RANK = { expired: 0, invalid: 0, missing: 1, soon: 2, ok: 3 };
const byDue = (a, b) => DUE_RANK[a.key] - DUE_RANK[b.key] || (a.key === 'soon' ? a.z.validUntil - b.z.validUntil : 0);

/* ----- Personal ----- */
const myDue = () => myStatuses().filter(x => x.st.key !== 'ok');
const staffCounts = () => ({ korkort: myDue().length });
/* Startsidan visar bara antalet, varken namn eller utrustning, för på avdelningens dator ser kollegorna den. Raden går till
   Apparatkörkort, där personens egen lista finns. */
function myDueTpl() {
  const n = myDue().length;
  if (!n) return '';
  return html`<section class="sect" id="hemDue"><div class="sect-head"><h2 class="h2">${T('common.licence')}</h2></div>
    <div class="rows"><div class="row"><div class="row-main"><a class="tile-name" href="#korkort"><span class="stretch"></span>${T('remind.nDue', { n })}</a><span class="row-sub">${T('remind.seeWhich')}</span></div>${icon('right')}</div></div></section>`;
}

/* ----- Ansvariga ----- */
/* Intygen som behöver förnyas, samlade per enhet. Det är samma intyg som i matrisen: det senaste per person, för enheter
   som har en kurs. lost är antalet som inte gäller längre, och live om kursen går att göra. Går den inte det väntar
   personalen på ansvarig, så de enheterna ligger först. */
function renewals(dept = '') {
  const by = new Map(), now = Date.now();
  for (const z of certIndex().values()) {
    if (dept && normKey(z.dept) !== normKey(dept)) continue;
    if (!by.has(z.deviceId)) { const d = deviceById(z.deviceId), c = courseFor(d.id); by.set(z.deviceId, { d, c, m: manualFor(d), live: courseLive(c), list: [], lost: 0 }); }
    const g = by.get(z.deviceId), st = { ...certStatus(z, g.m, now), z };
    if (!g.c || st.key === 'ok') continue;
    g.list.push(st);
    if (st.key !== 'soon') g.lost++;
  }
  const out = [...by.values()].filter(g => g.list.length);
  out.forEach(g => g.list.sort((a, b) => byDue(a, b) || byText(a.z.name, b.z.name)));
  return out.sort((a, b) => a.live - b.live || b.lost - a.lost || b.list.length - a.list.length || byText(labelOf(a.d), labelOf(b.d)));
}
const renewN = list => sum(list.map(g => g.list.length));
/* Länkarna från startsidan och Översikt öppnar rätt flik, för alla avdelningar. */
ACT.kompOpen = el => { Object.assign(UI, { kompTab: el.dataset.tab, kompDept: '' }); };

/* Fliken Att förnya under Kompetens. */
function renewTpl() {
  const every = renewals(), list = UI.kompDept ? renewals(UI.kompDept) : every;
  return html`<div class="ktools">${deptChips(dept => renewN(dept ? renewals(dept) : every))}</div>
    ${list.length ? html`<div class="stack">${list.map(renewGroup)}</div>`
      : html`<div class="empty"><h2 class="h3">${UI.kompDept ? T('remind.noneIn', { dept: UI.kompDept }) : T('remind.none')}</h2><p>${T('remind.noneInfo')}</p></div>`}
    <p class="hint mt8">${T('remind.info')}</p>`;
}
/* Enheten med sin kurs och de som ska göra om den. */
function renewGroup(g) {
  const live = g.live, cs = courseState(g.c, g.m);
  return html`<div class="panel"><div class="panel-h">${devIcon(g.d)}<h2 class="h3">${labelOf(g.d)}<small>${renewSum(g)}</small></h2>
      <span class="badge ${cs.cls}">${icon(cs.ic)}${cs.label}</span><a class="btn btn-s ${live ? '' : 'btn-primary'}" href="#kursadmin-${g.d.id}">${live ? T('remind.showCourse') : T('remind.reviewCourse')}${srFor(labelOf(g.d))}</a></div>
    ${live ? '' : html`<div class="notice warn">${icon('warn')}<p>${T('remind.blocked')}</p></div>`}
    <div class="rows">${g.list.map(renewRow)}</div></div>`;
}
const renewSum = g => [g.lost && T('remind.nLost', { n: g.lost }), g.list.length > g.lost && T('remind.nSoon', { n: g.list.length - g.lost })].filter(Boolean).join(', ');
function renewRow(st) {
  const z = st.z, why = st.key === 'soon' ? T('course.validTo', { date: fmtDate(z.validUntil) }) : st.key === 'expired' ? T('remind.expiredOn', { date: fmtDate(z.validUntil) }) : T('course.passedOn', { date: fmtDate(z.at), version: z.version || T('card.theManual') });
  return html`<div class="row wrap-s"><div class="row-main"><strong>${z.name}</strong><span class="row-sub">${z.dept}. ${why}</span></div>
    <div class="row-meta"><span class="badge ${st.cls}">${icon(st.ic)}${certLabel(st)}</span></div></div>`;
}
/* Rutan i Översikt: en rad per enhet, med antalet som inte gäller längre och antalet som snart går ut. */
function renewPanel() {
  const list = renewals();
  return html`<div class="panel w5" id="dashRenew"><div class="panel-h"><h2 class="h3">${T('remind.title')}</h2><a href="#kompetens" data-act="kompOpen" data-tab="fornya">${T('home.showAllShort')}${srFor(T('remind.title'))}</a></div>
    ${list.length ? html`<div class="stack">${list.slice(0, 5).map(g => html`<div class="rowflex"><span class="grow"><strong>${labelOf(g.d)}</strong><div class="small muted">${renewSum(g)}</div></span><span class="badge num ${g.lost ? 'b-crit' : 'b-warn'}">${icon(g.lost ? 'warn' : 'clock')}${g.list.length}</span></div>`)}</div>` : html`<p class="muted">${T('remind.noneNow')}</p>`}</div>`;
}

/* ===== Cleamu: vyer för ansvariga (MT och vårdenhetschef) ===== */
const DASH = { days: 30, st: null };
const adminGate = el => {
  if (isAdmin()) return false;
  setHTML(el, html`<div class="empty"><h1 class="h3">${T('nav.gateTitle')}</h1><p>${T('nav.gateText')}</p><button class="btn btn-primary" data-act="role" data-role="admin">${T('nav.gateBtn')}</button></div>`);
  return true;
};
function apportion(weights, total) {
  const s = sum(weights) || 1, exact = weights.map(w => w / s * total), base = exact.map(Math.floor);
  const order = exact.map((v, i) => [v - base[i], i]).sort((a, b) => b[0] - a[0]);
  for (let k = 0, rest = total - sum(base); k < rest; k++) base[order[k % order.length][1]]++;
  return base;
}
function demoDaily() {
  const ds = DEMO.stats, now = new Date(), w = [];
  for (let i = 0; i < 30; i++) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (29 - i));
    let v = ds.weekday[d.getDay()] * ds.jitter[i] * (0.8 + 0.4 * i / 29);
    if (i === 29) v *= clamp((now.getHours() + now.getMinutes() / 60) / 24, 0.15, 1);
    w.push(v);
  }
  return apportion(w, sum(ds.questions.map(q => q.n)));
}
/* Sammanställer statistik: exempeldata (om den är på) plus alla frågor som faktiskt ställts i appen. */
async function gatherStats(days) {
  const now = new Date(), start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (days - 1)).getTime();
  const rows = (await loadLogs()).filter(r => r.t >= start);
  const ids = new Set(devices().map(d => d.id));
  const st = { days, dates: [], perDay: new Array(days).fill(0), byDev: new Map(), byKind: { start: 0, alarm: 0, clean: 0, other: 0 }, byHour: new Array(24).fill(0), qs: new Map(), heat: new Map(), total: 0, missing: 0, refused: 0, reserve: 0, up: 0, down: 0, mt: 0, alarmQ: 0, demo: false, real: rows.length };
  for (let i = 0; i < days; i++) st.dates.push(new Date(start + i * 864e5 + 432e5));
  const bump = (d, k, n, stt, q) => {
    if (!KINDS[k]) k = 'other';
    st.total += n; st.byKind[k] += n;
    if (k === 'alarm') st.alarmQ += n;
    if (stt === 'saknas') st.missing += n; else if (stt === 'avvisad') st.refused += n; else if (stt === 'reserv') st.reserve += n;
    if (d && ids.has(d)) { st.byDev.set(d, (st.byDev.get(d) || 0) + n); const hk = d + '|' + k; st.heat.set(hk, (st.heat.get(hk) || 0) + n); }
    if (q) { const key = (d || '') + '|' + q.toLowerCase(); const cur = st.qs.get(key) || { key: hashKey(key), q, d, k, n: 0, miss: 0 }; cur.n += n; if (stt === 'saknas') cur.miss += n; st.qs.set(key, cur); }
  };
  if (S.settings.demoMode && DEMO.stats) {
    const ds = DEMO.stats, daily = demoDaily().slice(30 - Math.min(30, days)), TOT = sum(daily), all30 = sum(ds.questions.map(q => q.n));
    const off = days - daily.length;
    daily.forEach((v, i) => { st.perDay[off + i] += v; });
    const counts = apportion(ds.questions.map(q => q.n), TOT);
    ds.questions.forEach((q, i) => { if (counts[i]) bump(q.d, q.k, counts[i], q.a ? 'ok' : 'saknas', q.q); });
    apportion(ds.hours, TOT).forEach((v, h) => { st.byHour[h] += v; });
    const f = TOT / all30;
    st.up += Math.round(ds.fbUp * f); st.down += Math.round(ds.fbDown * f); st.mt += Math.round(ds.mtEscalated * f);
    st.demo = true;
  }
  for (const r of rows) {
    const d = new Date(r.t), idx = Math.round((new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime() - start) / 864e5);
    if (idx >= 0 && idx < days) st.perDay[idx]++;
    st.byHour[d.getHours()]++;
    bump(r.d, r.k || 'other', 1, r.st, r.q);
    if (r.fb === 1) st.up++; else if (r.fb === -1) st.down++;
    if (r.mt) st.mt++;
  }
  st.answered = st.total - st.missing - st.refused - st.reserve;
  return st;
}
function niceMax(v) {
  if (v <= 4) return 4;
  const p = Math.pow(10, Math.floor(Math.log10(v)));
  for (const m of [1, 2, 4, 5, 10]) if (v <= m * p) return m * p;
  return 10 * p;
}
const dayLabel = (d, i, n) => (i === n - 1 ? T('time.todayOnly') : `${d.getDate()} ${monthName(d)}`);

/* ----- Diagram. Ritas i containerns verkliga bredd så att texten alltid är läsbar. -----
   Alla siffror i ett diagram finns också som text eller i tabellen som knappen Tabell visar. Rutan vid pekaren är bara en
   genväg. Linjen går att gå längs med piltangenterna, och skärmläsaren läser upp varje dag. */
const dayTip = (values, dates, i) => [T('rep.nQuestions', { n: values[i] }), i === values.length - 1 ? T('time.todayCap') : `${I18N.texts['time.weekdays'][dates[i].getDay()]} ${dates[i].getDate()} ${monthName(dates[i])}`];
function lineSvg(W, values, dates) {
  const H = 196, L = 34, R = 16, TOP = 14, B = 26, n = values.length, max = niceMax(Math.max(1, ...values));
  const x = i => L + (W - L - R) * (n === 1 ? 0.5 : i / (n - 1)), y = v => TOP + (H - TOP - B) * (1 - v / max);
  const pts = values.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`);
  const every = Math.max(1, Math.ceil(n / Math.max(2, Math.floor((W - L - R) / 74))));
  let g = '';
  for (const t of [0, max / 2, max]) g += `<line class="${t === 0 ? 'axis' : 'grid'}" x1="${L}" x2="${W - R}" y1="${y(t)}" y2="${y(t)}"/><text x="${L - 8}" y="${y(t) + 4}" text-anchor="end">${nf(t)}</text>`;
  for (let i = n - 1; i >= 0; i -= every) g += `<text x="${x(i).toFixed(1)}" y="${H - 6}" text-anchor="${i === n - 1 ? 'end' : 'middle'}">${esc(dayLabel(dates[i], i, n))}</text>`;
  const last = n - 1;
  return raw(`<svg class="viz viz-line" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="slider" tabindex="0" aria-label="${esc(T('dash.lineLabel', { max: nf(Math.max(...values)), last: nf(values[last]) }))}" aria-valuemin="1" aria-valuemax="${n}" aria-valuenow="${n}" aria-valuetext="${esc(dayTip(values, dates, last).join(', '))}">${g}
    <path d="M${pts.join('L')}L${x(last).toFixed(1)},${y(0)}L${x(0).toFixed(1)},${y(0)}Z" fill="var(--viz-1)" opacity=".1"/>
    <path d="M${pts.join('L')}" fill="none" stroke="var(--viz-1)" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>
    <line class="axis cross" y1="${TOP}" y2="${y(0)}" x1="0" x2="0" visibility="hidden"/>
    <circle class="crossdot" r="5" fill="var(--viz-1)" stroke="var(--surface)" stroke-width="2" cx="${x(last).toFixed(1)}" cy="${y(values[last]).toFixed(1)}"/>
    <text class="val endval" x="${(x(last) - 10).toFixed(1)}" y="${Math.max(TOP + 10, y(values[last]) - 10).toFixed(1)}" text-anchor="end">${nf(values[last])}</text>
    <rect class="hit" x="${L}" y="${TOP}" width="${W - L - R}" height="${H - TOP - B}"/></svg>`);
}
function hoursSvg(W, byHour) {
  const H = 176, L = 30, R = 6, TOP = 12, B = 24, max = niceMax(Math.max(1, ...byHour)), band = (W - L - R) / 24, bw = Math.min(18, Math.max(4, band - 3));
  const y = v => TOP + (H - TOP - B) * (1 - v / max), night = h => h >= 22 || h < 6;
  let g = '';
  for (const t of [0, max / 2, max]) g += `<line class="${t === 0 ? 'axis' : 'grid'}" x1="${L}" x2="${W - R}" y1="${y(t)}" y2="${y(t)}"/><text x="${L - 6}" y="${y(t) + 4}" text-anchor="end">${nf(t)}</text>`;
  byHour.forEach((v, h) => {
    const cx = L + band * (h + 0.5), x0 = cx - bw / 2, top = y(v), r = Math.min(4, bw / 2, (y(0) - top));
    const d = v > 0 ? `M${x0},${y(0)}V${top + r}Q${x0},${top} ${x0 + r},${top}H${x0 + bw - r}Q${x0 + bw},${top} ${x0 + bw},${top + r}V${y(0)}Z` : '';
    g += `<rect class="hit" x="${(cx - band / 2).toFixed(1)}" y="${TOP}" width="${band.toFixed(1)}" height="${H - TOP - B}" data-tip="${esc(`${T('rep.nQuestions', { n: v })}|${T('dash.clock', { from: pad(h), to: pad((h + 1) % 24) })}`)}"/>` + (d ? `<path class="mark" d="${d}" fill="var(${night(h) ? '--viz-1' : '--viz-mute'})"/>` : '');
    if (h % 6 === 0 || h === 23) g += `<text x="${cx.toFixed(1)}" y="${H - 6}" text-anchor="middle">${pad(h)}</text>`;
  });
  return raw(`<svg class="viz" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(T('dash.hoursLabel'))}">${g}</svg>`);
}
function sparkSvg(values) {
  const W = 120, H = 28, max = Math.max(1, ...values), n = values.length;
  const pts = values.map((v, i) => `${(2 + (W - 4) * i / (n - 1 || 1)).toFixed(1)},${(H - 3 - (H - 6) * v / max).toFixed(1)}`);
  return raw(`<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" aria-hidden="true"><path d="M${pts.join('L')}" fill="none" stroke="var(--viz-1)" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/></svg>`);
}
/* Rutan med ett värde vid pekaren. Esc stänger den, och den ligger kvar medan man pekar på den. key är värdet som visas,
   shut värdet som personen har stängt och done körs när rutan försvinner. Rutan läggs ovanför y, eller under low om det
   inte finns plats, så att den aldrig täcker det som pekas ut. */
const vizTip = {
  el: null, t: 0, key: '', shut: '', done: null,
  show(x, y, value, label = '', done = null, low = y) {
    const t = this.el || (this.el = $('#vizTip')), key = value + '|' + label;
    this.stay();
    Object.assign(this, { key, done });
    if (key === this.shut) return;
    this.shut = '';
    t.textContent = '';
    const b = document.createElement('b');
    b.textContent = value;
    t.append(b, document.createTextNode(label));
    t.hidden = false;
    const w = t.offsetWidth, h = t.offsetHeight;
    t.style.left = clamp(x - w / 2, 8, window.innerWidth - w - 8) + 'px';
    t.style.top = (y - h - 14 < 8 ? low + 18 : y - h - 14) + 'px';
  },
  stay() { clearTimeout(this.t); this.t = 0; },
  /* Väntar lite, så att pekaren hinner fram till rutan. */
  later() { if (this.key && !this.t) this.t = setTimeout(() => this.hide(), 250); },
  hide() {
    const { done } = this;
    this.stay();
    Object.assign(this, { key: '', shut: '', done: null });
    if (this.el) this.el.hidden = true;
    if (done) done();
  }
};
/* Pekaren visar värdet där den är. I en telefon räcker ett tryck, och rutan ligger kvar till nästa tryck. */
for (const ev of ['pointermove', 'pointerdown']) document.addEventListener(ev, e => {
  const at = q => e.target.closest && e.target.closest(q), el = at('[data-tip]');
  if (el) { const [v, l] = el.dataset.tip.split('|'); vizTip.show(e.clientX, e.clientY, v, l); }
  else if (at('#vizTip')) vizTip.stay();
  else if (!at('.viz-line')) vizTip.later();
});
document.addEventListener('keydown', e => { if (e.key === 'Escape' && vizTip.key) { vizTip.shut = vizTip.key; vizTip.el.hidden = true; } });
document.addEventListener('scroll', () => { if (vizTip.key) vizTip.hide(); }, { capture: true, passive: true });
function wireLine(svg, values, dates) {
  const n = values.length, cross = $('.cross', svg), dot = $('.crossdot', svg), hit = $('.hit', svg), endv = $('.endval', svg);
  const L = Number(hit.getAttribute('x')), w = Number(hit.getAttribute('width')), TOP = Number(hit.getAttribute('y')), h = Number(hit.getAttribute('height'));
  const max = niceMax(Math.max(1, ...values));
  let cur = n - 1;
  /* hand är pekarens höjd. Den kan vara högre upp än linjen, och då läggs rutan ovanför pekaren. Annars täcker rutan den, och
     diagrammet följer inte längre med när pekaren flyttas. */
  const at = (i, hand) => {
    cur = clamp(i, 0, n - 1);
    const px = L + w * (n === 1 ? 0.5 : cur / (n - 1)), py = TOP + h * (1 - values[cur] / max);
    cross.setAttribute('x1', px); cross.setAttribute('x2', px); cross.setAttribute('visibility', 'visible');
    dot.setAttribute('cx', px); dot.setAttribute('cy', py);
    endv.setAttribute('visibility', 'hidden');
    const r = svg.getBoundingClientRect(), k = r.width / svg.viewBox.baseVal.width, tip = dayTip(values, dates, cur);
    svg.setAttribute('aria-valuenow', cur + 1); svg.setAttribute('aria-valuetext', tip.join(', '));
    const y = r.top + py * k, over = hand ?? y;
    vizTip.show(r.left + px * k, Math.min(y, over), ...tip, reset, Math.max(y, over));
  };
  const shown = () => vizTip.done === reset && !vizTip.el.hidden;
  const reset = () => { cross.setAttribute('visibility', 'hidden'); endv.setAttribute('visibility', 'visible'); const px = L + w, py = TOP + h * (1 - values[n - 1] / max); dot.setAttribute('cx', n === 1 ? L + w / 2 : px); dot.setAttribute('cy', py); };
  for (const ev of ['pointermove', 'pointerdown']) svg.addEventListener(ev, e => {
    const r = svg.getBoundingClientRect(), k = svg.viewBox.baseVal.width / r.width, i = clamp(Math.round(((e.clientX - r.left) * k - L) / w * (n - 1)), 0, n - 1);
    if (i === cur && shown()) vizTip.stay(); else at(i, e.clientY); /* samma dag: rutan ligger still, så att pekaren når den */
  });
  svg.addEventListener('pointerleave', e => { if (e.pointerType !== 'touch') vizTip.later(); });
  svg.addEventListener('focus', () => { if (!shown()) at(cur); });
  svg.addEventListener('blur', () => vizTip.hide());
  svg.addEventListener('keydown', e => {
    const to = { ArrowLeft: cur - 1, ArrowDown: cur - 1, ArrowRight: cur + 1, ArrowUp: cur + 1, Home: 0, End: n - 1 }[e.key];
    if (to !== undefined) { e.preventDefault(); at(to); }
  });
}
function drawCharts() {
  const st = DASH.st;
  if (!st) return;
  $$('[data-chart]').forEach(el => {
    const W = Math.max(260, Math.floor(el.clientWidth));
    if (!W || el.dataset.w === String(W)) return;
    el.dataset.w = String(W);
    if (el.dataset.chart === 'line') { setHTML(el, lineSvg(W, st.perDay, st.dates)); wireLine($('svg', el), st.perDay, st.dates); }
    else if (el.dataset.chart === 'hours') setHTML(el, hoursSvg(W, st.byHour));
  });
}
window.addEventListener('resize', debounce(() => { if (ROUTE.name === 'oversikt') drawCharts(); }, 150));
/* Diagram som visas som tabell. Valet ligger kvar när sidan ritas om, så att den som läser tabellen inte tappar den. */
const AS_TABLE = new Set();
ACT.vizTable = el => {
  const fig = el.closest('.chart'), b = $('.chart-b', fig), t = $('.chart-table', fig), on = t.hidden;
  AS_TABLE[on ? 'add' : 'delete'](el.dataset.id);
  t.hidden = !on; b.hidden = on;
  el.textContent = T(on ? 'ui.chart' : 'ui.table');
  if (!on) { $$('[data-chart],[data-rchart]', fig).forEach(c => { c.dataset.w = ''; }); drawCharts(); drawRepChart(); }
};
/* id är ett kort namn på diagrammet. Knappen Tabell heter också som diagrammet, så att den går att skilja från de andra. */
function chartCard({ id, title, sub = '', body, table = '', cls = '' }) {
  const on = !!table && AS_TABLE.has(id);
  return html`<figure class="chart ${cls}" aria-labelledby="ch-${id}">
    <div class="chart-h"><div><h2 class="chart-t" id="ch-${id}">${title}</h2>${sub ? html`<div class="chart-s">${sub}</div>` : ''}</div>${table ? html`<button class="btn btn-s btn-quiet" id="ch-${id}-b" aria-labelledby="ch-${id}-b ch-${id}" data-act="vizTable" data-id="${id}">${T(on ? 'ui.chart' : 'ui.table')}</button>` : ''}</div>
    <div class="chart-b" ${on ? 'hidden' : ''}>${body}</div>${table ? html`<div class="chart-table table-wrap" ${on ? '' : 'hidden'}>${table}</div>` : ''}</figure>`;
}
/* Manualens version och ålder i en rad: "Rev D, utgiven 1 jan 2024, 2 år gammal". */
const verAge = (m, s) => (s.months === null ? verLine(m) : T('manuals.verAge', { version: verLine(m), age: ageLabel(s.months) }));
/* Manualerna att se över: de som är gamla eller saknar datum, och enheterna som är utan. En manual som flera enheter har
   står en gång, för den byts också ut en gång. n är antalet enheter. */
function manualsToCheck() {
  const seen = new Set(), out = [];
  for (const d of devices()) {
    const m = manualFor(d), s = manualStatus(m);
    if (s.key === 'ok' || (m && seen.has(m))) continue;
    seen.add(m);
    out.push({ d, m, s, n: m ? devicesOf(m).length : 1 });
  }
  return out;
}
function dashTpl(st) {
  const name = deviceName;
  const pct = st.total ? Math.round(st.answered / st.total * 100) : 0;
  const hours = st.answered * S.settings.minutesPerAnswer / 60;
  const openFlags = flags().filter(f => f.status === 'open');
  const old = manualsToCheck();
  const a7 = sum(st.perDay.slice(-8, -1)), b7 = st.days >= 15 ? sum(st.perDay.slice(-15, -8)) : 0, trend = b7 ? Math.round((a7 - b7) / b7 * 100) : null;
  const nightN = st.byHour.reduce((s, v, h) => s + (h >= 22 || h < 6 ? v : 0), 0), nightPct = st.total ? Math.round(nightN / st.total * 100) : 0;
  const byDev = [...st.byDev].sort((a, b) => b[1] - a[1]), maxDev = byDev.length ? byDev[0][1] : 1;
  const topQ = [...st.qs.values()].sort((a, b) => b.n - a.n).slice(0, 7), maxQ = topQ.length ? topQ[0].n : 1;
  const gaps = [...st.qs.values()].filter(q => q.miss > 0 && !S.settings.gapsDone[q.key]).sort((a, b) => b.miss - a.miss);
  const kinds = Object.keys(KINDS), kindTot = sum(kinds.map(k => st.byKind[k])) || 1, kindPct = k => T('common.pct', { n: Math.round(st.byKind[k] / kindTot * 100) });
  const heatMax = Math.max(1, ...st.heat.values());
  const step = v => (v <= 0 ? 0 : clamp(Math.ceil(v / heatMax * 5), 1, 5));
  return html`
    <div class="kpis" data-tour="kpis">
      <div class="kpi"><span class="kpi-label">${T('dash.qDays', { n: st.days })}</span><span class="kpi-value">${nf(st.total)}</span>${trend !== null ? html`<span class="kpi-sub ${trend > 0 ? 'up' : ''}">${T('dash.trend', { diff: (trend > 0 ? '+' : '') + trend })}</span>` : html`<span class="kpi-sub">${T('dash.asked', { n: st.real })}</span>`}${sparkSvg(st.perDay)}</div>
      <div class="kpi"><span class="kpi-label">${T('dash.direct')}</span><span class="kpi-value">${pct}<small>%</small></span><span class="kpi-sub">${T('dash.noAnswer', { n: st.missing })}</span></div>
      <div class="kpi"><span class="kpi-label">${T('dash.timeSaved')}</span><span class="kpi-value">${hours >= 10 ? nf(Math.round(hours)) : nf(Math.round(hours * 10) / 10)}<small>${T('dash.hours')}</small></span><span class="kpi-sub">${T('dash.perAnswer', { n: st.answered, min: S.settings.minutesPerAnswer })}</span></div>
      <a class="kpi ${openFlags.length ? 'attn' : ''}" href="#granska"><span class="kpi-label">${T('dash.toReview')}</span><span class="kpi-value">${openFlags.length}</span><span class="kpi-sub">${T('rep.thumbs', { up: nf(st.up), down: nf(st.down) })}</span></a>
      <a class="kpi ${old.length ? 'attn' : ''}" href="#manualer"><span class="kpi-label">${T('dash.toCheck')}</span><span class="kpi-value">${old.length}</span><span class="kpi-sub">${T('dash.ofDevices', { some: sum(old.map(x => x.n)), n: devices().length })}</span></a>
    </div>
    <div class="dash">
      ${chartCard({ id: 'day', cls: 'w7', title: T('dash.perDay'), sub: T('dash.lastDays', { n: st.days }), body: raw('<div data-chart="line"></div>'),
        table: html`<table class="table"><thead><tr><th>${T('rep.col.day')}</th><th class="r">${T('common.questions')}</th></tr></thead><tbody>${st.dates.map((d, i) => html`<tr><td>${dayKey(d)}</td><td class="r num">${st.perDay[i]}</td></tr>`).reverse()}</tbody></table>` })}
      ${chartCard({ id: 'dev', cls: 'w5', title: T('rep.topDevices'), sub: T('dash.perDevice'), body: byDev.length ? html`<div class="meters">${byDev.map(([id, n]) => html`<div class="meter"><span class="meter-name">${name(id)}</span><span class="meter-val">${nf(n)}</span><div class="meter-bar" style="width:${Math.max(1, n / maxDev * 100)}%"></div></div>`)}</div>` : html`<p class="muted">${T('dash.none')}</p>` })}
      ${chartCard({ id: 'q', cls: 'w7', title: T('dash.topQ'), sub: T('dash.topQSub'), body: topQ.length ? html`<div class="meters">${topQ.map(q => html`<div class="meter"><span class="meter-name">${q.q}<small>${q.miss ? T('dash.notInManual', { device: name(q.d) }) : name(q.d)}</small></span><span class="meter-val">${nf(q.n)}</span><div class="meter-bar" style="width:${Math.max(1, q.n / maxQ * 100)}%"></div></div>`)}</div>` : html`<p class="muted">${T('dash.none')}</p>` })}
      <div class="dash-col w5">
      ${chartCard({ id: 'kind', title: T('dash.about'), sub: T('dash.aboutSub'),
        body: html`<div class="segbar" aria-hidden="true">${kinds.map((k, i) => (st.byKind[k] ? html`<div style="flex:${st.byKind[k]} 1 0;background:var(--viz-${i + 1})" data-tip="${kindPct(k)}|${T('dash.kindTip', { kind: KINDS[k], n: st.byKind[k] })}"></div>` : ''))}</div>
          <div class="legend mt14">${kinds.map((k, i) => html`<span><i style="background:var(--viz-${i + 1})"></i>${KINDS[k]} <b>${kindPct(k)}</b></span>`)}</div>
          <p class="chart-s mt14">${T('dash.alarmN', { n: st.alarmQ })} ${T('dash.alarmSolved', { n: Math.max(0, st.alarmQ - st.mt) })}</p>`,
        table: html`<table class="table"><thead><tr><th>${T('common.type')}</th><th class="r">${T('common.questions')}</th><th class="r">${T('dash.part')}</th></tr></thead><tbody>${kinds.map(k => html`<tr><td>${KINDS[k]}</td><td class="r num">${st.byKind[k]}</td><td class="r num">${kindPct(k)}</td></tr>`)}</tbody></table>` })}
      ${chartCard({ id: 'hour', title: T('dash.when'), sub: T('dash.nightShare', { n: nightPct }),
        body: html`<div data-chart="hours"></div><div class="legend"><span><i style="background:var(--viz-1)"></i>${T('dash.night')}</span><span><i style="background:var(--viz-mute)"></i>${T('dash.daytime')}</span></div>`,
        table: html`<table class="table"><thead><tr><th>${T('dash.hour')}</th><th class="r">${T('common.questions')}</th></tr></thead><tbody>${st.byHour.map((v, h) => html`<tr><td>${pad(h)}–${pad((h + 1) % 24)}</td><td class="r num">${v}</td></tr>`)}</tbody></table>` })}
      </div>
      ${chartCard({ id: 'heat', cls: 'w7', title: T('dash.needs'), sub: T('dash.needsSub'),
        body: byDev.length ? html`<div class="heat-wrap"><table class="heat"><thead><tr><td></td>${kinds.map(k => html`<th scope="col">${KINDS[k]}</th>`)}</tr></thead><tbody>${byDev.map(([id]) => html`<tr><th scope="row">${name(id)}</th>${kinds.map(k => { const v = st.heat.get(id + '|' + k) || 0; return html`<td class="s${step(v)}">${v || raw('<span class="sr">0</span>')}</td>`; })}</tr>`)}</tbody></table></div>
          <div class="scale mt8" aria-hidden="true"><span>${T('dash.fewer')}</span>${[1, 2, 3, 4, 5].map(i => raw(`<i style="background:var(--seq-${i})"></i>`))}<span>${T('dash.moreQ')}</span></div>` : html`<p class="muted">${T('dash.none')}</p>` })}
      <div class="panel w5"><div class="panel-h"><h2 class="h3">${T('dash.toCheck')}</h2><a href="#manualer">${T('dash.showManuals')}</a></div>
        ${old.length ? html`<div class="stack">${old.slice(0, 5).map(x => html`<div class="rowflex"><span class="grow"><strong>${x.n > 1 ? andMore(x.d.name, x.n - 1) : labelOf(x.d)}</strong><div class="small muted">${x.m ? verAge(x.m, x.s) : T('manuals.none')}</div></span><span class="badge ${x.s.cls}">${icon(x.s.ic)}${x.s.label}</span></div>`)}</div>` : html`<p class="muted">${T('dash.allCurrent')}</p>`}</div>
      <div class="panel w7"><div class="panel-h"><h2 class="h3">${T('dash.gaps')}</h2><a href="#granska" data-act="revTab" data-tab="gaps">${T('dash.manage')}</a></div>
        ${gaps.length ? html`<div class="stack">${gaps.slice(0, 4).map(q => html`<div class="rowflex"><span class="badge b-warn num">${T('dash.times', { n: q.miss })}</span><span class="grow">${q.q} <span class="muted small">${name(q.d)}</span></span></div>`)}</div>` : html`<p class="muted">${T('dash.noGaps')}</p>`}</div>
      ${renewPanel()}
      <div class="panel w12"><div class="panel-h"><h2 class="h3">${T('review.flags')}</h2><a href="#granska" data-act="revTab" data-tab="flags">${T('nav.pages.granska')}</a></div>
        ${openFlags.length ? html`<div class="stack">${openFlags.slice(0, 3).map(f => html`<div><strong>${trunc(txText(f.q), 80)}</strong><div class="small muted">${name(f.deviceId)}, ${flagReason(f.reason).toLowerCase()}, ${fmtWhen(f.createdAt)}</div></div>`)}</div>` : html`<p class="muted">${T('dash.noFlags')}</p>`}</div>
    </div>
    <p class="assume">${st.demo ? T('dash.demoMix') + ' ' : ''}${T('dash.assume', { min: S.settings.minutesPerAnswer, report: html`<a href="#rapport">${T('dash.theReport')}</a>` })}</p>`;
}
V.oversikt = {
  async render(el) {
    if (adminGate(el)) return;
    setHTML(el, html`<div class="page-head"><h1 class="h1">${T('nav.pages.oversikt')}</h1>${S.settings.demoMode ? html`<span class="badge b-demo">${T('common.sampleData')}</span>` : ''}
      <div class="seg" role="group" aria-label="${T('rep.period')}">${[7, 30].map(n => html`<button class="${DASH.days === n ? 'is-on' : ''}" aria-pressed="${DASH.days === n}" data-act="dashDays" data-n="${n}">${T('rep.nDays', { n })}</button>`)}</div></div>
      <div id="dashBody"><div class="skel" style="height:120px"></div><div class="skel mt14" style="height:260px"></div></div>`);
    await this.load();
  },
  async load() {
    const st = await gatherStats(DASH.days);
    const body = $('#dashBody');
    if (!body || ROUTE.name !== 'oversikt') return;
    DASH.st = st;
    repaint(body, dashTpl(st));
    drawCharts();
  },
  update() { if ($('#dashBody') && isAdmin()) this.load(); }
};
ACT.dashDays = el => { DASH.days = Number(el.dataset.n); V.oversikt.render($('#view')); };

/* ----- Granska: tips, flaggade svar och kunskapsluckor. Felanmälningarna har en egen kö, se 14-tickets.js. ----- */
UI.revTab = 'tips';
UI.gaps = null;
function askNote({ title, label, placeholder = '', ok = T('common.save'), required = false }) {
  return new Promise(resolve => {
    let done = false;
    const m = modal(html`<form><div class="modal-h"><h2 class="h2">${title}</h2></div>
      <div class="modal-b"><div class="field"><label for="noteTxt">${label}</label><textarea class="textarea" id="noteTxt" maxlength="500" placeholder="${placeholder}" ${required ? 'required' : ''} autofocus></textarea></div></div>
      <div class="modal-f"><button type="button" class="btn" data-x="no">${T('common.cancel')}</button><button class="btn btn-primary">${ok}</button></div></form>`, { onClose: () => { if (!done) resolve(null); } });
    const f = $('form', m.body);
    f.addEventListener('submit', e => {
      e.preventDefault(); e.stopPropagation();
      const v = $('#noteTxt', f).value.trim();
      if (findPNR(v).length) { badField($('#noteTxt', f), T('common.pnrText')); return; }
      done = true; m.close(); resolve(v);
    });
    f.addEventListener('click', e => { if (e.target.closest('[data-x="no"]')) { done = true; m.close(); resolve(null); } });
  });
}
/* Svaret som personalen såg, med manualens text på manualens språk. Äldre flaggningar har sidorna inbakade i texten och
   saknar refs och lang. */
const flagAnswer = f => html`${(f.refs || []).length ? html`${T('ui.excerpt')}: ${f.refs.map((u, i) => html`${i ? '; ' : ''}${T('ui.devPage', { device: u.device, page: u.page })}${u.section ? html`, <span ${inLang(f)}>${u.section}</span>` : ''}`)} ` : ''}<span ${inLang(f)}>${trunc(plainAnswer(txText(f.a)), 420)}</span>`;
V.granska = {
  render(el) {
    if (adminGate(el)) return;
    setHTML(el, html`<div class="page-head"><h1 class="h1">${T('nav.pages.granska')}</h1></div>
      <p class="page-sub">${T('review.sub')}</p>
      <div class="tabs" role="tablist" id="revTabs" data-tour="review"></div><div id="revBody"></div>`);
    this.update();
    gatherStats(30).then(st => { UI.gaps = [...st.qs.values()].filter(q => q.miss > 0); if (ROUTE.name === 'granska') this.update(); });
  },
  update() {
    const body = $('#revBody');
    if (!body) return;
    const name = deviceName;
    const pend = tips().filter(t => t.status === 'pending'), fl = flags();
    const openF = fl.filter(f => f.status === 'open');
    const gaps = (UI.gaps || []).filter(q => !S.settings.gapsDone[q.key]).sort((a, b) => b.miss - a.miss);
    const tabs = [['tips', T('device.tabTips'), pend.length], ['flags', T('review.flags'), openF.length], ['gaps', T('review.gaps'), gaps.length]];
    repaint($('#revTabs'), tabs.map(([k, label, n]) => html`<button role="tab" aria-selected="${String(UI.revTab === k)}" class="${UI.revTab === k ? 'is-on' : ''}" data-act="revTab" data-tab="${k}">${label}<span class="count num ${n && k !== 'gaps' ? 'hot' : ''}">${n}</span></button>`));
    linkTabs($('#revTabs'), body);
    let out;
    if (UI.revTab === 'tips') {
      const decided = tips().filter(t => t.status !== 'pending' && t.decidedAt).sort((a, b) => b.decidedAt - a.decidedAt).slice(0, 5);
      out = html`${pend.length ? html`<div class="rows">${pend.map(t => html`<div class="row wrap-s stack-s"><div class="row-main"><strong>${name(t.deviceId)}</strong><span>${t.text}</span><span class="row-sub">${T('tips.sentIn', { when: fmtWhen(t.createdAt) })}</span></div>
          <div class="row-meta"><button class="btn btn-s btn-primary" data-act="tipDecide" data-id="${t.id}" data-v="approved">${icon('check', 'ic-s')}${T('tips.approve')}${srFor(t.text)}</button><button class="btn btn-s" data-act="tipDecide" data-id="${t.id}" data-v="rejected">${T('tips.reject')}${srFor(t.text)}</button></div></div>`)}</div>` : html`<div class="empty"><p>${T('review.noTips')}</p></div>`}
        ${decided.length ? html`<section class="sect"><div class="sect-head"><h2 class="h2">${T('review.decided')}</h2></div><div class="rows">${decided.map(t => html`<div class="row"><div class="row-main"><span>${t.text}</span><span class="row-sub">${name(t.deviceId)}, ${fmtDate(t.decidedAt)}</span></div><span class="badge ${t.status === 'approved' ? 'b-ok' : ''}">${t.status === 'approved' ? T('review.approved') : T('review.rejected')}</span></div>`)}</div></section>` : ''}`;
    } else if (UI.revTab === 'flags') {
      const flagTpl = f => html`<div class="panel stack"><div class="rowflex"><strong class="grow">${name(f.deviceId)}</strong><span class="badge ${f.status === 'open' ? 'b-warn' : 'b-ok'}">${f.status === 'open' ? flagReason(f.reason) : T('review.resolved')}</span></div>
        <dl class="kv"><dt>${T('common.question')}</dt><dd>${txText(f.q)}</dd><dt>${T('review.answer')}</dt><dd>${flagAnswer(f)}</dd>${f.note ? html`<dt>${T('ui.comment')}</dt><dd>${f.note}</dd>` : ''}<dt>${T('review.basisLabel')}</dt><dd>${T(f.sida ? 'review.basisPage' : 'review.basis', { version: f.version || T('review.verUnknown'), page: f.sida, when: fmtWhen(f.createdAt) })}</dd>${f.resolution ? html`<dt>${T('review.action')}</dt><dd>${f.resolution}</dd>` : ''}</dl>
        ${f.status === 'open' ? html`<div class="rowflex"><button class="btn btn-s btn-primary" data-act="flagResolve" data-id="${f.id}">${icon('check', 'ic-s')}${T('review.resolve')}${srFor(txText(f.q))}</button>${f.sida && manualFor(deviceById(f.deviceId)) ? html`<button class="btn btn-s" data-act="openPage" data-m="${manualFor(deviceById(f.deviceId)).id}" data-p="${f.sida}" data-s="">${icon('book', 'ic-s')}${T('review.showPage')}</button>` : ''}<button class="btn btn-s" data-act="gapTip" data-dev="${f.deviceId}" data-q="${f.q}">${T('review.answerTip')}</button></div>` : ''}</div>`;
      out = html`${openF.length ? html`<div class="stack">${openF.map(flagTpl)}</div>` : html`<div class="empty"><p>${T('review.noFlags')}</p></div>`}
        ${fl.some(f => f.status !== 'open') ? html`<section class="sect"><div class="sect-head"><h2 class="h2">${T('review.resolvedList')}</h2></div><div class="stack">${fl.filter(f => f.status !== 'open').slice(0, 4).map(flagTpl)}</div></section>` : ''}`;
    } else {
      out = UI.gaps === null ? html`<div class="skel"></div>` : gaps.length ? html`<div class="rows">${gaps.map(q => html`<div class="row wrap-s stack-s"><div class="row-main"><strong>${q.q}</strong><span class="row-sub">${T('review.askedTimes', { device: name(q.d), n: q.miss })}</span></div>
        <div class="row-meta"><button class="btn btn-s btn-primary" data-act="gapTip" data-dev="${q.d}" data-q="${q.q}" data-key="${q.key}">${T('review.answerTip')}${srFor(q.q)}</button><button class="btn btn-s" data-act="gapDone" data-key="${q.key}">${T('review.dismiss')}${srFor(q.q)}</button></div></div>`)}</div>
        <p class="hint mt14">${T('review.gapsInfo')}</p>` : html`<div class="empty"><p>${T('review.noGaps')}</p></div>`;
    }
    repaint(body, out);
  }
};
ACT.revTab = el => { UI.revTab = el.dataset.tab; if (ROUTE.name === 'granska') V.granska.update(); };
ACT.flagResolve = async el => {
  const note = await askNote({ title: T('review.resolve'), label: T('review.whatDone'), placeholder: T('review.whatDonePh') });
  if (note === null) return;
  const f = flags().find(x => x.id === el.dataset.id);
  if (!f) return;
  await saveDoc('flags', f.id, { status: 'resolved', resolution: note, decidedAt: Date.now(), decidedBy: S.uid || '' });
  audit('flag', f.deviceId, [tx('log.ev.flagDone'), note]);
  toast(T('review.flagDone'));
};
ACT.gapDone = async el => { await saveSettings({ gapsDone: { [el.dataset.key]: Date.now() } }); toast(T('review.gapDone')); if (ROUTE.name === 'granska') V.granska.update(); };
ACT.gapTip = async el => {
  const d = deviceById(el.dataset.dev);
  if (!d) { toast(T('review.noDevice')); return; }
  const text = await askNote({ title: T('review.tipTitle'), label: T('review.qLabel', { q: el.dataset.q }), placeholder: T('review.tipPh'), ok: T('review.publish'), required: true });
  if (!text) return;
  await addDoc('tips', { deviceId: d.id, text, status: 'approved', by: S.uid || '', createdAt: Date.now(), decidedAt: Date.now(), fromQuestion: el.dataset.q });
  if (el.dataset.key) await saveSettings({ gapsDone: { [el.dataset.key]: Date.now() } });
  audit('tip', d.id, tx('log.ev.tipAnswer'));
  toast(T('review.published'));
  if (ROUTE.name === 'granska') V.granska.update();
};

/* ----- Manualer och versioner ----- */
V.manualer = {
  render(el) {
    if (adminGate(el)) return;
    setHTML(el, html`<div class="page-head"><h1 class="h1">${T('manuals.title')}</h1><div class="pair"><button class="btn" data-act="batchNew">${icon('upload')}${T('manuals.uploadSeveral')}</button><button class="btn btn-primary" data-act="upload" data-tour="upload">${icon('plus')}${T('home.addDevice')}</button></div></div>
      <p class="page-sub">${T('manuals.sub', { n: S.settings.staleMonths })} <a href="#installningar">${T('manuals.changeLimit')}</a></p>
      <div id="manBatch"></div><div id="manList"></div>`);
    this.update();
  },
  update() {
    const el = $('#manList');
    if (!el) return;
    batchNotice(); /* uppladdningen av flera manualer (16-batch.js) fortsätter när man byter sida */
    const shared = m => { const n = devicesOf(m).length - 1; return n > 0 ? ' ' + T('share.sameAs', { n }) : ''; };
    const rows = devices().map(d => ({ d, m: manualFor(d), s: manualStatus(manualFor(d)) })).sort((a, b) => ({ none: 0, unknown: 1, stale: 2, ok: 3 }[a.s.key] - { none: 0, unknown: 1, stale: 2, ok: 3 }[b.s.key]));
    repaint(el, rows.length ? html`<div class="rows" data-tour="manuals">${rows.map(({ d, m, s }) => html`<div class="row wrap-s">${devIcon(d)}
      <div class="row-main"><a class="tile-name" href="#enhet-${d.id}">${labelOf(d)}</a><span class="row-sub">${m ? `${verAge(m, s)}. ${T(m.ocrPages ? 'manuals.pagesOcr' : 'manuals.pagesIn', { n: m.pageCount || (m.pages ? m.pages.length : 0), lang: langName(m.lang), ocr: m.ocrPages })}${shared(m)}` : T('manuals.none') + '.'}</span></div>
      <div class="row-meta"><span class="badge ${s.cls}">${icon(s.ic)}${s.label}</span>${demoBadge(d)}<button class="btn btn-s" data-act="upload" data-id="${d.id}">${icon('upload', 'ic-s')}${m ? T('manuals.newVersion') : T('manuals.upload')}${srFor(labelOf(d))}</button><button class="btn btn-s btn-icon" data-act="editDevice" data-id="${d.id}" aria-label="${T('edit.title', { name: labelOf(d) })}">${icon('edit', 'ic-s')}</button></div></div>`)}</div>` : html`<div class="empty"><h2 class="h3">${T('home.noDevices')}</h2><p>${T('home.addFirst')} ${T('manuals.several')}</p></div>`);
  }
};

/* ----- Logg ----- */
UI.logTab = 'q'; UI.logDev = ''; UI.logSt = '';
/* Utfallet av en fråga: märkets färg och text. */
const ST_CLS = { ok: 'b-ok', urval: 'b-ok', ostyrkt: 'b-warn', delvis: 'b-warn', saknas: 'b-warn', avvisad: 'b-crit', reserv: '' };
const ST_LABEL = textMap('log.st', ['ok', 'urval', 'ostyrkt', 'delvis', 'saknas', 'avvisad', 'reserv']);
const AUDIT_LABEL = textMap('log.type', ['manual', 'tip', 'card', 'flag', 'report', 'settings', 'device', 'course', 'cert', 'staff']);
const outcome = r => (ST_LABEL[r.st] ? r.st : 'ok');
async function logRows() {
  const rows = (await loadLogs()).map(r => ({ ...r }));
  if (S.settings.demoMode && DEMO.stats) DEMO.stats.recent.forEach(r => rows.push({ t: relToMs(r), d: r.d, q: r.q, k: r.k, st: r.st, fb: r.fb, mt: r.mt, demo: true }));
  return rows.sort((a, b) => b.t - a.t);
}
V.logg = {
  async render(el) {
    if (adminGate(el)) return;
    setHTML(el, html`<div class="page-head"><h1 class="h1">${T('nav.pages.logg')}</h1><button class="btn btn-s" data-act="logCsv">${icon('download', 'ic-s')}${T('certs.csv')}</button></div>
      <p class="page-sub">${T('log.sub')}</p>
      <div class="tabs" role="tablist" id="logTabs">${[['q', T('log.tabQ')], ['a', T('log.tabEv')]].map(([k, label]) => html`<button role="tab" aria-selected="${UI.logTab === k}" class="${UI.logTab === k ? 'is-on' : ''}" data-act="logTab" data-tab="${k}">${label}</button>`)}</div>
      <div id="logBody"><div class="skel"></div></div>`);
    linkTabs($('#logTabs'), $('#logBody'));
    await this.load();
  },
  async load() {
    const name = id => labelOf(deviceById(id)) || (id ? T('log.goneDevice') : T('common.allDevices'));
    if (UI.logTab === 'a') {
      const rows = await loadAudit(), body = $('#logBody');
      if (!body) return;
      setHTML(body, rows.length ? html`<div class="table-wrap"><table class="table tcards"><thead><tr><th>${T('log.time')}</th><th>${T('common.type')}</th><th>${T('common.device')}</th><th>${T('log.event')}</th></tr></thead><tbody>${rows.slice(0, 200).map(r => html`<tr><td class="nowrap">${fmtWhen(r.t)}</td><td>${AUDIT_LABEL[r.type] || r.type}</td><td>${r.d ? name(r.d) : ''}</td><td class="wide">${eventText(r)}${r.demo ? html` <span class="badge b-demo">${T('common.sample')}</span>` : ''}</td></tr>`)}</tbody></table></div>
        <p class="hint mt8">${T('log.evInfo')}</p>` : html`<div class="empty"><p>${T('log.noEvents')}</p></div>`);
      return;
    }
    const all = await logRows(), body = $('#logBody');
    if (!body) return;
    UI.logCache = all;
    const rows = all.filter(r => (!UI.logDev || r.d === UI.logDev) && (!UI.logSt || r.st === UI.logSt));
    /* Filtren ritas en gång. Byts de ut medan man går igenom en lista med tangentbordet börjar skärmläsaren om. */
    if (!$('#logHits')) setHTML(body, html`<div class="rowflex" style="margin-bottom:12px">
        <select class="select" style="width:auto" data-change="logDev" aria-label="${T('log.byDevice')}"><option value="">${T('common.allDevices')}</option>${devices().map(d => html`<option value="${d.id}" ${UI.logDev === d.id ? 'selected' : ''}>${labelOf(d)}</option>`)}</select>
        <select class="select" style="width:auto" data-change="logSt" aria-label="${T('log.byOutcome')}"><option value="">${T('log.allOutcomes')}</option>${Object.keys(ST_CLS).map(k => html`<option value="${k}" ${UI.logSt === k ? 'selected' : ''}>${ST_LABEL[k]}</option>`)}</select>
        <span class="muted small num" id="logN" role="status"></span></div><div id="logHits"></div>`);
    $('#logN').textContent = T('rep.nQuestions', { n: rows.length });
    setHTML($('#logHits'), html`${rows.length ? html`<div class="table-wrap"><table class="table tcards"><thead><tr><th>${T('log.time')}</th><th>${T('common.device')}</th><th>${T('common.question')}</th><th>${T('common.type')}</th><th>${T('log.outcome')}</th><th>${T('log.rating')}</th></tr></thead><tbody>
        ${rows.slice(0, 300).map(r => html`<tr><td class="nowrap">${fmtWhen(r.t)}</td><td>${name(r.d)}</td><td class="q wide">${r.q}${r.demo ? html` <span class="badge b-demo">${T('common.sample')}</span>` : ''}</td><td>${KINDS[r.k] || KINDS.other}</td><td><span class="badge ${ST_CLS[outcome(r)]}">${ST_LABEL[outcome(r)]}</span>${r.mt ? html` <span class="badge b-crit">${T('log.mt')}</span>` : ''}</td><td>${r.flag ? html`<span class="badge b-warn">${T('ui.flagged')}</span>` : r.fb === 1 || r.fb === -1 ? html`${icon(r.fb === 1 ? 'thumb-up' : 'thumb-down', 'ic-s')}<span class="sr">${T(r.fb === 1 ? 'log.up' : 'log.down')}</span>` : ''}</td></tr>`)}
      </tbody></table></div>` : html`<div class="empty"><p>${T('log.noMatch')}</p></div>`}`);
  },
  update() { /* loggen laddas om vid tabbyte och filter, inte vid varje ändring */ }
};
ACT.logTab = el => { UI.logTab = el.dataset.tab; V.logg.render($('#view')); };
CHANGE.logDev = el => { UI.logDev = el.value; V.logg.load(); };
CHANGE.logSt = el => { UI.logSt = el.value; V.logg.load(); };
function csvCell(value) {
  const text = String(value ?? '');
  const prefix = /^(?:[\t\r\n]|[\s\p{Cf}]*[=+\-@＝＋－＠])/u.test(text) ? "'" : '';
  return '"' + prefix + text.replace(/"/g, '""') + '"';
}
ACT.logCsv = async () => {
  const rows = await logRows();
  const head = [T('log.time'), T('common.device'), T('common.question'), T('common.type'), T('log.outcome'), T('log.toMt'), T('log.rating'), T('common.sampleData')], yes = v => (v ? T('common.yes') : '');
  const csv = '﻿' + [head.join(';')].concat(rows.map(r => [dayKey(new Date(r.t)) + ' ' + fmtTime(r.t), labelOf(deviceById(r.d)), r.q, KINDS[r.k] || KINDS.other, ST_LABEL[outcome(r)], yes(r.mt), r.fb === 1 ? T('log.up') : r.fb === -1 ? T('log.down') : '', yes(r.demo)].map(csvCell).join(';'))).join('\r\n');
  saveFile(T('log.file'), csv, () => copyText(csv, T('log.copied')));
};

/* ----- Inställningar ----- */
V.installningar = {
  render(el) {
    if (adminGate(el)) return;
    const s = S.settings;
    setHTML(el, html`<div class="page-head"><h1 class="h1">${T('nav.pages.installningar')}</h1></div>
      <form class="stack" data-form="settings" style="gap:16px;max-width:820px">
        <div class="panel"><div class="panel-h"><h2 class="h3">${T('settings.org')}</h2></div><div class="formgrid">
          <div class="field full"><label for="sOrg">${T('settings.orgName')}</label><input class="input" id="sOrg" name="orgName" value="${s.orgName}" maxlength="80"></div>
          <div class="field"><label for="sMtN">${T('settings.mtName')}</label><input class="input" id="sMtN" name="mtName" value="${s.mtName}" maxlength="60"></div>
          <div class="field"><label for="sMtP">${T('settings.mtPhone')}</label><input class="input" id="sMtP" name="mtPhone" value="${s.mtPhone}" inputmode="tel" maxlength="30"><span class="hint">${T('settings.mtPhoneInfo')}</span></div>
          <div class="field full"><label for="sMtH">${T('settings.mtHours')}</label><input class="input" id="sMtH" name="mtHours" value="${s.mtHours}" maxlength="60" placeholder="${T('settings.mtHoursPh')}"></div></div></div>
        <div class="panel"><div class="panel-h"><h2 class="h3">${T('settings.answers')}</h2></div><div class="formgrid">
          <div class="field"><label for="sStale">${T('settings.stale')}</label><select class="select" id="sStale" name="staleMonths">${[12, 24, 36, 48, 60].map(n => html`<option value="${n}" ${s.staleMonths === n ? 'selected' : ''}>${T('time.fullMonths', { n })}</option>`)}</select></div>
          <div class="field"><label for="sTier">${T('settings.tier')}</label><select class="select" id="sTier" name="aiTier"><option value="quick" ${s.aiTier === 'quick' ? 'selected' : ''}>${T('settings.tierQuick')}</option><option value="default" ${s.aiTier === 'default' ? 'selected' : ''}>${T('settings.tierSlow')}</option></select><span class="hint">${T('settings.tierInfo')}</span></div>
          <div class="field"><label for="sMin">${T('settings.minutes')}</label><select class="select" id="sMin" name="minutesPerAnswer">${[3, 4, 5, 6, 8, 10, 15].map(n => html`<option value="${n}" ${s.minutesPerAnswer === n ? 'selected' : ''}>${T('settings.nMinutes', { n })}</option>`)}</select><span class="hint">${T('settings.minutesInfo')}</span></div>
          <div class="field"><label for="sCert">${T('settings.certMonths')}</label><select class="select" id="sCert" name="certMonths">${[6, 12, 18, 24, 36].map(n => html`<option value="${n}" ${Number(s.certMonths) === n ? 'selected' : ''}>${T('time.fullMonths', { n })}</option>`)}</select><span class="hint">${T('settings.certInfo')}</span></div>
          <div class="field"><label for="sUrl">${T('settings.url')}</label><input class="input" id="sUrl" name="baseUrl" value="${s.baseUrl || ARTIFACT_URL}" placeholder="https://..." inputmode="url"><span class="hint">${T('settings.urlInfo')}</span></div></div></div>
        <div class="rowflex"><button class="btn btn-primary">${T('settings.save')}</button></div>
      </form>
      ${ticketSettingsTpl()}
      <div class="panel mt20" style="max-width:820px"><div class="panel-h"><h2 class="h3">${T('common.sampleData')}</h2><span class="badge b-demo">${T('settings.fictional')}</span></div>
        <label class="switch"><input type="checkbox" data-change="demoMode" ${s.demoMode ? 'checked' : ''}><span>${T('settings.demoOn')}</span></label>
        <p class="hint mt8">${T('settings.demoInfo')}</p>
        <div class="rowflex mt14"><button class="btn" data-act="resetDemo">${T('settings.resetDemo')}</button><button class="btn btn-danger" data-act="wipeOwn">${T('settings.wipe')}</button></div></div>
      <div class="panel mt20" style="max-width:820px"><div class="panel-h"><h2 class="h3">${T('settings.about')}</h2></div>
        <dl class="kv"><dt>${T('settings.storage')}</dt><dd>${STANDALONE && S.live ? T('settings.storeHere') : S.live ? (S.readOnly ? T('settings.storeReadOnly') : T('settings.storeKept')) : T('settings.storeNone')}</dd>
          <dt>${T('settings.ai')}</dt><dd>${STANDALONE && STANDALONE.isLocal() ? (STANDALONE.localInfo().base ? T('settings.localOn', { model: STANDALONE.localInfo().model || T('settings.unknownModel') }) : T('settings.localOff')) : STANDALONE ? html`${STANDALONE.hasKey() ? T('settings.viaKey', { key: STANDALONE.keyHint() }) : T('settings.noKey')} <button type="button" class="btn btn-s" data-act="apiKey">${STANDALONE.hasKey() ? T('settings.changeKey') : T('nav.addKey')}</button>` : (aiReady() ? T('settings.aiClaude') : T('settings.aiNone'))}</dd>
          <dt>${T('settings.voice')}</dt><dd>${S.caps.dictation ? T('settings.available') : T('settings.voiceNone')}</dd>
          <dt>${T('settings.downloads')}</dt><dd>${S.caps.downloads ? T('settings.available') : T('settings.downloadsNone')}</dd>
          <dt>${T('settings.roles')}</dt><dd>${T('settings.rolesInfo')}</dd></dl></div>`);
  },
  update() {}
};
FORM.settings = async f => {
  const fd = formData(f);
  if (pnrField(f)) { badField(pnrField(f), T('common.pnrText')); return; }
  if (fd.baseUrl && !/^https:\/\//i.test(fd.baseUrl)) { badField(f.elements.baseUrl, T('settings.badUrl')); return; }
  try {
    await saveSettings({ orgName: fd.orgName, mtName: fd.mtName, mtPhone: fd.mtPhone, mtHours: fd.mtHours, staleMonths: Number(fd.staleMonths), aiTier: fd.aiTier, minutesPerAnswer: Number(fd.minutesPerAnswer), certMonths: Number(fd.certMonths) || 12, baseUrl: fd.baseUrl === ARTIFACT_URL ? '' : fd.baseUrl });
    toast(T('settings.saved'));
  } catch (e) { toast(T('settings.notSaved'), 'crit'); }
};
CHANGE.demoMode = async el => { await saveSettings({ demoMode: el.checked }); toast(el.checked ? T('settings.demoShown') : T('settings.demoHidden')); emit(); };
ACT.resetDemo = async () => {
  if (!await confirmBox({ title: T('settings.resetTitle'), text: T('settings.resetText'), ok: T('settings.resetOk') })) return;
  await resetDemo(); CHATS.clear();
  toast(T('settings.resetDone'));
};
ACT.wipeOwn = async () => {
  if (!await confirmBox({ title: T('settings.wipeTitle'), text: T('settings.wipeText'), ok: T('settings.wipeOk'), danger: true })) return;
  await wipeOwn(); CHATS.clear();
  toast(T('settings.wipeDone'));
};

/* ----- Redigera enhet ----- */
ACT.editDevice = el => {
  const d = deviceById(el.dataset.id);
  if (!d) return;
  const m = manualFor(d), users = devicesOf(m).length, c = d.contacts || {}, mt = c.mt || {}, sp = c.support || {};
  modal(html`<form data-form="device" data-id="${d.id}">
    <div class="modal-h"><h2 class="h2">${T('edit.title', { name: labelOf(d) })}</h2><button type="button" class="btn btn-icon btn-quiet" data-act="closeOverlay" aria-label="${T('common.close')}">${icon('x')}</button></div>
    <div class="modal-b"><div class="formgrid">
      <div class="field full"><label for="edName">${T('common.name')}</label><input class="input" id="edName" name="name" value="${d.name}" required maxlength="80"></div>
      <div class="field"><label for="edMan">${T('common.maker')}</label><input class="input" id="edMan" name="manufacturer" value="${d.manufacturer || ''}" maxlength="60"></div>
      <div class="field"><label for="edMod">${T('common.model')}</label><input class="input" id="edMod" name="model" value="${d.model || ''}" maxlength="60"></div>
      <div class="field"><label for="edCat">${T('common.type')}</label><select class="select" id="edCat" name="category">${Object.entries(CATS).map(([k, v]) => html`<option value="${k}" ${d.category === k ? 'selected' : ''}>${v}</option>`)}</select></div>
      <div class="field"><label for="edDept">${T('common.dept')}</label><input class="input" id="edDept" name="dept" value="${d.dept || ''}" list="deptList" required maxlength="60"><datalist id="deptList">${depts().map(x => html`<option value="${x}"></option>`)}</datalist></div>
      <div class="field full"><label for="edInv">${T('device.assetNo')}</label><input class="input" id="edInv" name="inventoryNo" value="${d.inventoryNo || ''}" maxlength="40"></div>
      ${m ? html`<div class="field"><label for="edVer">${T('edit.version')}</label><input class="input" id="edVer" name="version" value="${m.version || ''}" maxlength="40"></div>
      <div class="field"><label for="edIss">${T('edit.issued')}</label><input class="input" id="edIss" name="issued" type="date" value="${m.issued || ''}"></div>${users > 1 ? html`<p class="hint full">${T('share.forAll', { n: users })}</p>` : ''}` : ''}
      <div class="field"><label for="edMtN">${T('edit.mtName')}</label><input class="input" id="edMtN" name="mtName" value="${mt.name || ''}" maxlength="60"></div>
      <div class="field"><label for="edMtP">${T('edit.mtPhone')}</label><input class="input" id="edMtP" name="mtPhone" value="${mt.phone || ''}" inputmode="tel" maxlength="30"></div>
      <div class="field"><label for="edSpN">${T('edit.spName')}</label><input class="input" id="edSpN" name="spName" value="${sp.name || ''}" maxlength="60"></div>
      <div class="field"><label for="edSpP">${T('edit.spPhone')}</label><input class="input" id="edSpP" name="spPhone" value="${sp.phone || ''}" inputmode="tel" maxlength="30"></div>
      <div class="field"><label for="edSpE">${T('edit.spMail')}</label><input class="input" id="edSpE" name="spEmail" value="${sp.email || ''}" inputmode="email" maxlength="80"></div>
      <div class="field"><label for="edSpH">${T('edit.spHours')}</label><input class="input" id="edSpH" name="spHours" value="${sp.hours || ''}" maxlength="60"></div>
    </div>${d.demo ? html`<p class="hint">${T('edit.demoInfo')}</p>` : ''}</div>
    <div class="modal-f">${d.demo ? '' : html`<button type="button" class="btn btn-danger" data-act="deleteDevice" data-id="${d.id}" style="margin-right:auto">${T('edit.removeDevice')}</button>`}<button type="button" class="btn" data-act="closeOverlay">${T('common.cancel')}</button><button class="btn btn-primary">${T('common.save')}</button></div>
  </form>`, { wide: true });
};
FORM.device = async f => {
  const fd = formData(f), d = deviceById(f.dataset.id);
  if (!d) return;
  if (pnrField(f)) { badField(pnrField(f), T('common.pnrText')); return; }
  try {
    await saveDoc('devices', d.id, { name: fd.name, manufacturer: fd.manufacturer, model: fd.model, category: fd.category, dept: fd.dept, inventoryNo: fd.inventoryNo,
      contacts: { mt: { name: fd.mtName, phone: fd.mtPhone, hours: ((d.contacts || {}).mt || {}).hours || '' }, support: { name: fd.spName, phone: fd.spPhone, email: fd.spEmail, hours: fd.spHours } } });
    const m = manualFor(d);
    if (m && (fd.version !== undefined) && (fd.version !== (m.version || '') || fd.issued !== (m.issued || ''))) {
      await saveDoc('manuals', m.id, { version: fd.version, issued: fd.issued });
      audit('manual', d.id, tx(fd.issued ? 'log.ev.verDate' : 'log.ev.ver', { version: fd.version || tx('card.noVersion'), date: fd.issued }));
    }
  } catch (e) { toast(T('edit.notSaved'), 'crit'); return; }
  ACT.closeOverlay();
  toast(T('edit.saved'));
};
ACT.deleteDevice = async el => {
  const d = deviceById(el.dataset.id);
  if (!d) return;
  const others = devicesOf(manualFor(d)).length - 1, name = labelOf(d);
  if (!await confirmBox({ title: T('edit.removeTitle', { name }), text: others > 0 ? T('share.removeText', { n: others }) : T('edit.removeText'), ok: T('common.remove'), danger: true })) return;
  closeAllOverlays();
  await removeDevice(d.id);
  audit('device', d.id, tx('log.ev.deviceGone', { name }));
  toast(T('edit.removed'));
  if (ROUTE.name === 'enhet') location.hash = '#enheter';
};

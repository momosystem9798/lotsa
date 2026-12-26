/* ===== Cleamu: "Löste det problemet?" och värderapporten ===== */

/* ----- Löste det problemet? -----
   Frågas efter varje svar i chatten, i larmläget och i nattläget. Svaret sparas anonymt i frågeloggen,
   i fältet solved: 1 för ja, -1 för nej och 0 om personen ångrar sig. Ingen uppgift om vem som svarade
   sparas. Chattens svar bär sitt eget läge (m.solved). Larmuppslag och snabbkort får ett sammanhang här. */
const SOLVED = new Map();
function solvedCtx(o) { const ctx = uid(); SOLVED.set(ctx, { v: 0, ref: null, deviceId: '', code: '', tried: [], ...o }); return ctx; }
/* Frågan ställs inte efter en avvisad patientfråga, en spärrad fråga eller ett fel. */
const solvedOk = m => m.role === 'a' && ((m.state === 'done' && m.res && m.res.status !== 'avvisad') || m.state === 'alarm' || m.state === 'fallback');
function solvedTpl({ mid = '', ctx = '', v = 0 }) {
  const key = mid || ctx;
  const btn = (val, body, cls = 'btn btn-s') => html`<button type="button" class="${cls}" data-act="solved" data-mid="${mid}" data-ctx="${ctx}" data-v="${val}">${body}</button>`;
  if (v === 1) return html`<div class="solved is-yes" data-sk="${key}" tabindex="-1">${icon('check', 'ic-s')}<span class="grow">Tack. Bra att det löste sig.</span>${btn(0, 'Ångra', 'linkbtn')}</div>`;
  if (v === -1) return html`<div class="solved is-no" data-sk="${key}" tabindex="-1"><span class="grow"><strong>Tack för svaret.</strong> Behöver MT titta på utrustningen? Gör en felanmälan, så följer enheten, koden och det du har provat med.</span>
    <button type="button" class="btn btn-s btn-primary" data-act="solvedReport" data-mid="${mid}" data-ctx="${ctx}">${icon('clipboard', 'ic-s')}Anmäl till MT</button>${btn(0, 'Ångra', 'linkbtn')}</div>`;
  return html`<div class="solved" data-sk="${key}" role="group" aria-labelledby="sq-${key}"><span class="solved-q" id="sq-${key}">Löste det problemet?</span>${btn(1, html`${icon('check', 'ic-s')}Ja`)}${btn(-1, html`${icon('x', 'ic-s')}Nej`)}</div>`;
}
ACT.solved = async el => {
  const v = Number(el.dataset.v), mid = el.dataset.mid, ctx = el.dataset.ctx;
  let ref;
  if (mid) {
    const m = findMsg(mid);
    if (!m) return;
    m.solved = v; ref = m.logP;
    updateMsg(m);
  } else {
    const s = SOLVED.get(ctx), row = el.closest('.solved');
    if (!s) return;
    s.v = v; ref = s.ref;
    if (row) row.outerHTML = part(solvedTpl({ ctx, v }));
  }
  /* Fokus stannar i raden: på felanmälan efter nej, på raden efter ja och på Ja efter ångra. */
  const row = $(`.solved[data-sk="${mid || ctx}"]`);
  if (row) (v === -1 ? $('[data-act="solvedReport"]', row) : v === 1 ? row : $('button', row) || row).focus();
  logPatch(await ref, { solved: v });
};
/* Nej öppnar ett förifyllt ärende till MT (14-tickets.js). Larmläget och nattläget har inget chattsvar, så där
   kommer uppgifterna från sammanhanget: koden, manualens åtgärder och det personen gjorde i appen. */
ACT.solvedReport = el => {
  const m = el.dataset.mid ? findMsg(el.dataset.mid) : null, s = SOLVED.get(el.dataset.ctx);
  if (m) { openReport(ticketFromMsg(m, 'nej')); return; }
  if (!s) { openReport({ source: 'nej' }); return; }
  openReport({ deviceId: s.deviceId, code: s.code, steps: s.tried, source: 'nej',
    did: s.code ? [lookedUp(s.code) + ' Löste inte problemet.'] : s.did || [],
    what: s.code ? alarmWhat(s.code, s.label, { source: s.found ? 'nej' : 'saknas' }) : '' });
};

/* ----- Exempeldatans frågelogg för värderapporten -----
   Ett år bakåt, skapad ur DEMO.stats med ett fast frö så att raderna blir likadana under hela dagen.
   De senaste 30 dagarna innehåller exakt Översiktens frågor och tummar. Se history i demo.js. */
function seeded(a) {
  return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const pickW = (rnd, w) => { let r = rnd() * sum(w); for (let i = 0; i < w.length; i++) { r -= w[i]; if (r < 0) return i; } return w.length - 1; };
const codeKey = c => String(c || '').toUpperCase().replace(/[\s\-.:]+/g, '');
const codeIn = (text, c) => new RegExp(`(^|[^A-Z0-9])${codeKey(c).replace(/^([A-Z]+)(?=\d)/, '$1[\\s\\-.:]?')}($|[^A-Z0-9])`, 'i').test(text);
let HIST = null;
function demoHistory() {
  const ds = DEMO.stats, h = ds && ds.history;
  if (!h) return [];
  const day = dayKey();
  if (HIST && HIST.day === day) return HIST.rows;
  const rnd = seeded(20261221), now = Date.now(), t0 = new Date();
  const at = b => new Date(t0.getFullYear(), t0.getMonth(), t0.getDate() - b);
  const qs = ds.questions, qw = qs.map(q => q.n), last = demoDaily(), unit = sum(last) / last.length, D = Math.max(31, h.days | 0);
  /* Frågor per dag (b dagar bakåt). Före de senaste 30 dagarna minskar volymen linjärt bakåt i tiden. */
  const perDay = [];
  for (let b = 0; b < D; b++) perDay.push(b < 30 ? last[29 - b] : Math.round(unit * ds.weekday[at(b).getDay()] * ds.jitter[b % 30] * (0.8 - (0.8 - h.oldest) * (b - 30) / (D - 31))));
  /* De senaste 30 dagarna: varje mall exakt så många gånger som i Översikten, i slumpad ordning. */
  const bag = [];
  qs.forEach((q, i) => { for (let k = 0; k < q.n; k++) bag.push(i); });
  for (let i = bag.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [bag[i], bag[j]] = [bag[j], bag[i]]; }
  const rows = [];
  /* Ja och nej dras ur en jämnt fördelad följd (gyllene snittet) i stället för ren slump. Då stämmer andelarna
     även i korta perioder, och den långsamma förbättringen under året syns i diagrammet. */
  let bi = 0, lds = rnd();
  const even = () => (lds = (lds + 0.6180339887498949) % 1);
  for (let b = D - 1; b >= 0; b--) {
    const d0 = at(b), p = 1 - b / (D - 1);
    for (let k = 0; k < perDay[b]; k++) {
      const q = qs[b < 30 && bi < bag.length ? bag[bi++] : pickW(rnd, qw)];
      /* Varje rad drar lika många slumptal oavsett dag, så att raderna inte ändras när klockan går. */
      const hr0 = pickW(rnd, ds.hours), mi = rnd(), night = rnd();
      const t = b === 0 ? d0.getTime() + mi * Math.max(1, now - d0.getTime()) : new Date(d0.getFullYear(), d0.getMonth(), d0.getDate(), hr0, Math.floor(mi * 60)).getTime();
      const ok = !!q.a, codes = (h.codes && h.codes[q.d]) || [], hit = codes.find(([x]) => codeIn(q.q, x));
      const c = hit ? hit[0] : q.k === 'alarm' && codes.length && rnd() < h.codeShare ? codes[pickW(rnd, codes.map(x => x[1]))][0] : '';
      const yes = ok ? h.yes[0] + (h.yes[1] - h.yes[0]) * p : h.yesMissing, no = ok ? h.no : h.noMissing, r = even();
      const solved = r < yes ? 1 : r < yes + no ? -1 : 0, f = rnd();
      const fb = solved === 1 ? (f < 0.5 ? 1 : 0) : solved === -1 ? (f < 0.18 ? -1 : 0) : (f < 0.3 ? 1 : f < 0.33 ? -1 : 0);
      const hr = new Date(t).getHours();
      rows.push({ id: 'h' + rows.length, t, d: q.d, q: q.q, k: q.k, st: ok ? 'ok' : 'saknas', m: c ? 'larm' : (hr >= 22 || hr < 6) && night < 0.3 ? 'natt' : 'chatt', c, fb, solved, demo: true });
    }
  }
  /* Tummarna de senaste 30 dagarna stämmer exakt med Översikten: upp helst på lösta, ned helst på olösta. */
  const recent = rows.filter(r => r.t >= at(29).getTime());
  recent.forEach(r => { r.fb = 0; });
  const mix = recent.map(r => [rnd(), r]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
  const give = (n, v, prefer) => { for (const pass of [prefer, () => true]) for (const r of mix) { if (n <= 0) return; if (!r.fb && pass(r)) { r.fb = v; n--; } } };
  give(ds.fbUp, 1, r => r.solved === 1);
  give(ds.fbDown, -1, r => r.solved === -1 || r.st === 'saknas');
  HIST = { day, rows };
  return rows;
}
async function reportRows() {
  const real = await loadLogs();
  return S.settings.demoMode ? demoHistory().concat(real) : real;
}

/* ----- Period och staplar ----- */
const REP = { days: 90, from: '', to: '', st: null, prev: null };
const REP_PRESETS = [[30, '30 dagar'], [90, '90 dagar'], [180, '180 dagar'], [365, '365 dagar'], [0, 'Egen period']];
const MONTHS_LONG = ['januari', 'februari', 'mars', 'april', 'maj', 'juni', 'juli', 'augusti', 'september', 'oktober', 'november', 'december'];
const WEEKDAYS = ['sön', 'mån', 'tis', 'ons', 'tors', 'fre', 'lör'];
const dayStart = t => { const d = new Date(t); return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime(); };
const addDays = (t, k) => { const d = new Date(t); return new Date(d.getFullYear(), d.getMonth(), d.getDate() + k).getTime(); };
const dm = t => { const d = new Date(t); return `${d.getDate()} ${MONTHS[d.getMonth()]}`; };
/* Perioden slutar nu (förval) eller vid midnatt efter den valda slutdagen. */
function repPeriod() {
  const now = Date.now();
  if (REP.days) { const from = addDays(dayStart(now), -(REP.days - 1)); return { from, to: now, days: REP.days }; }
  const from = dayStart(new Date(REP.from + 'T12:00:00').getTime()), end = addDays(dayStart(new Date(REP.to + 'T12:00:00').getTime()), 1);
  return { from, to: Math.min(end, now), days: Math.round((end - from) / 864e5) };
}
/* Upp till 31 dagar: en stapel per dag. Upp till 200 dagar: sjudagarsperioder bakåt från slutet, så att
   den senaste stapeln är en hel vecka. Längre: en stapel per kalendermånad. Ofullständiga staplar märks. */
function repBuckets(from, to) {
  const end = addDays(dayStart(to - 1), 1), days = Math.round((end - from) / 864e5), out = [];
  if (days <= 31) {
    for (let a = from; a < end; a = addDays(a, 1)) { const d = new Date(a); out.push({ a, b: addDays(a, 1), short: dm(a), long: `${WEEKDAYS[d.getDay()]} ${dm(a)}`, part: false }); }
    return { unit: 'dag', list: out };
  }
  if (days <= 200) {
    for (let b = end; b > from; b = addDays(b, -7)) { const a = Math.max(from, addDays(b, -7)); out.unshift({ a, b, short: dm(a), long: `${dm(a)}–${dm(addDays(b, -1))}`, part: a !== addDays(b, -7) }); }
    return { unit: 'vecka', list: out };
  }
  for (let a = from; a < end;) {
    const d = new Date(a), next = new Date(d.getFullYear(), d.getMonth() + 1, 1).getTime(), b = Math.min(next, end);
    out.push({ a, b, short: !out.length || !d.getMonth() ? `${MONTHS[d.getMonth()]} ${d.getFullYear()}` : MONTHS[d.getMonth()], long: `${MONTHS_LONG[d.getMonth()]} ${d.getFullYear()}`, part: d.getDate() !== 1 || b !== next });
    a = b;
  }
  return { unit: 'månad', list: out };
}

/* ----- Beräkning ----- */
const rowCode = r => String(r.c || (r.m === 'larm' && r.k === 'alarm' ? r.q : '') || '').trim();
const pc = (a, b) => (b ? Math.round(a / b * 100) : null);
/* Besvarade ur manualen: allt utom "Det står inte i manualen", reservsökning och avvisade patientfrågor,
   samma regel som Översikten. Lösta utan MT: andelen ja av alla svar på "Löste det problemet?". */
function reportStats(rows, from, to, withBuckets = true) {
  const ids = new Set(devices().map(d => d.id)), B = withBuckets ? repBuckets(from, to) : { unit: '', list: [] };
  const bk = B.list.map(b => ({ ...b, n: 0, yes: 0, no: 0 }));
  const st = { from, to, unit: B.unit, bk, n: 0, answered: 0, missing: 0, refused: 0, reserve: 0, yes: 0, no: 0, up: 0, down: 0, demo: 0, byDev: new Map(), byCode: new Map() };
  for (const r of rows) {
    if (!(r.t >= from && r.t < to)) continue;
    st.n++;
    if (r.demo) st.demo++;
    if (r.st === 'saknas') st.missing++; else if (r.st === 'avvisad') st.refused++; else if (r.st === 'reserv') st.reserve++; else st.answered++;
    const s = r.solved === 1 ? 1 : r.solved === -1 ? -1 : 0;
    if (s === 1) st.yes++; else if (s === -1) st.no++;
    if (r.fb === 1) st.up++; else if (r.fb === -1) st.down++;
    if (r.d && ids.has(r.d)) { const x = st.byDev.get(r.d) || { n: 0, yes: 0, no: 0 }; x.n++; if (s === 1) x.yes++; else if (s === -1) x.no++; st.byDev.set(r.d, x); }
    const c = rowCode(r);
    if (c) { const key = (r.d || '') + '|' + codeKey(c), x = st.byCode.get(key) || { c: c.toUpperCase(), d: r.d || '', n: 0 }; x.n++; st.byCode.set(key, x); }
    for (const b of bk) if (r.t >= b.a && r.t < b.b) { b.n++; if (s === 1) b.yes++; else if (s === -1) b.no++; break; }
  }
  st.resp = st.yes + st.no;
  st.tickets = reports().filter(x => x.createdAt >= from && x.createdAt < to);
  st.minutes = Number(S.settings.mtMinutes) || 0; st.cost = Number(S.settings.hourCost) || 0;
  st.hours = st.yes * st.minutes / 60; st.saving = Math.round(st.hours * st.cost);
  return st;
}
const kr = v => nf(Math.round(v)) + ' kr';
const hoursText = h => (h >= 10 ? nf(Math.round(h)) : nf(Math.round(h * 10) / 10)) + (Math.round(h * 10) / 10 === 1 ? ' timme' : ' timmar');

/* ----- Diagram: frågor per dag, vecka eller månad, staplade efter svaret på "Löste det problemet?" ----- */
/* Axelns topp: ett jämnt tal strax över högsta stapeln, så att halva toppen också blir ett jämnt tal. */
function niceTop(v) {
  if (v <= 4) return 4;
  const p = Math.pow(10, Math.floor(Math.log10(v)));
  for (const m of [1, 1.2, 1.6, 2, 3, 4, 5, 6, 8, 10]) if (v <= m * p) return m * p;
  return 10 * p;
}
const TREND_PARTS = [['yes', 'Löst utan MT (ja)', '--viz-1', 'Ja'], ['no', 'Inte löst (nej)', '--viz-2', 'Nej'], ['none', 'Inget svar', '--viz-mute', 'Inget svar']];
const partVals = b => ({ yes: b.yes, no: b.no, none: b.n - b.yes - b.no });
function trendSvg(W, bk, unit) {
  const H = 236, L = 38, T = 22, B = 28, n = bk.length, lab = W >= 520, R = lab ? 78 : 10;
  const max = niceTop(Math.max(1, ...bk.map(b => b.n))), PH = H - T - B, y = v => T + PH * (1 - v / max);
  const band = (W - L - R) / Math.max(1, n), bw = Math.max(3, Math.min(24, band * 0.68));
  const every = Math.max(1, Math.ceil(n / Math.max(2, Math.floor((W - L - R) / 66))));
  let g = '';
  for (const t of [0, max / 2, max]) g += `<line class="${t === 0 ? 'axis' : 'grid'}" x1="${L}" x2="${W - R}" y1="${y(t)}" y2="${y(t)}"/><text x="${L - 8}" y="${y(t) + 4}" text-anchor="end">${nf(t)}</text>`;
  bk.forEach((b, i) => {
    const cx = L + band * (i + 0.5), x0 = cx - bw / 2, v = partVals(b), on = TREND_PARTS.filter(p => v[p[0]] > 0);
    let base = y(0), marks = '';
    on.forEach((p, k) => {
      const h = PH * v[p[0]] / max, top = base - h, gap = k ? 2 : 0, yb = base - gap;
      if (yb - top >= 0.5) {
        const r = k === on.length - 1 ? Math.min(4, bw / 2, yb - top) : 0;
        marks += r ? `<path d="M${x0.toFixed(1)},${yb.toFixed(1)}V${(top + r).toFixed(1)}Q${x0.toFixed(1)},${top.toFixed(1)} ${(x0 + r).toFixed(1)},${top.toFixed(1)}H${(x0 + bw - r).toFixed(1)}Q${(x0 + bw).toFixed(1)},${top.toFixed(1)} ${(x0 + bw).toFixed(1)},${(top + r).toFixed(1)}V${yb.toFixed(1)}Z" fill="var(${p[2]})"/>`
          : `<rect x="${x0.toFixed(1)}" y="${top.toFixed(1)}" width="${bw.toFixed(1)}" height="${(yb - top).toFixed(1)}" fill="var(${p[2]})"/>`;
      }
      base = top;
    });
    const tip = `${b.n} frågor|${b.long}${b.part ? ' (ofullständig)' : ''}: ${v.yes} ja, ${v.no} nej, ${v.none} utan svar`;
    g += `<rect class="hit" x="${(cx - band / 2).toFixed(1)}" y="${T}" width="${band.toFixed(1)}" height="${PH}" tabindex="0" role="img" aria-label="${esc(tip.replace('|', ', '))}" data-tip="${esc(tip)}"/><g class="mark${b.part ? ' part' : ''}">${marks}</g>`;
    if ((n - 1 - i) % every === 0) g += `<text x="${cx.toFixed(1)}" y="${H - 7}" text-anchor="${i === n - 1 && lab ? 'middle' : i === n - 1 ? 'end' : 'middle'}">${esc(b.short)}</text>`;
  });
  /* Direkta etiketter vid den sista stapeln, när delen är hög nog och inte krockar med grannen. */
  if (lab && n) {
    const b = bk[n - 1], v = partVals(b), x = L + band * (n - 0.5) + bw / 2 + 8;
    let base = y(0), lastY = Infinity;
    for (const p of TREND_PARTS) {
      const h = PH * v[p[0]] / max, mid = base - h / 2;
      if (v[p[0]] > 0 && h >= 13 && lastY - mid >= 13) { g += `<text x="${x.toFixed(1)}" y="${(mid + 4).toFixed(1)}">${p[3]}</text>`; lastY = mid; }
      base -= h;
    }
    g += `<text class="val" x="${(L + band * (n - 0.5)).toFixed(1)}" y="${(y(b.n) - 7).toFixed(1)}" text-anchor="middle">${nf(b.n)}</text>`;
  }
  const tot = sum(bk.map(b => b.n)), yes = sum(bk.map(b => b.yes)), no = sum(bk.map(b => b.no));
  return raw(`<svg class="viz" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="group" aria-label="Frågor per ${unit}, ${n} staplar. Totalt ${tot} frågor, ${yes} lösta utan MT och ${no} inte lösta.">${g}</svg>`);
}
function drawRepChart() {
  const st = REP.st;
  if (!st) return;
  $$('[data-rchart]').forEach(el => {
    if (!el.clientWidth) return;
    const W = Math.max(260, Math.floor(el.clientWidth));
    if (el.dataset.w === String(W)) return;
    el.dataset.w = String(W);
    setHTML(el, trendSvg(W, st.bk, st.unit));
  });
}
window.addEventListener('resize', debounce(() => { if (ROUTE.name === 'rapport') drawRepChart(); }, 150));

/* ----- Vyn ----- */
function repTpl(st, prev) {
  const name = id => (deviceById(id) || {}).name || 'Okänd enhet';
  const pAns = pc(st.answered, st.n), pSol = pc(st.yes, st.resp), pPos = pc(st.up, st.up + st.down);
  const devs = [...st.byDev].sort((a, b) => b[1].n - a[1].n).slice(0, 6), maxDev = devs.length ? devs[0][1].n : 1;
  const codes = [...st.byCode.values()].sort((a, b) => b.n - a.n).slice(0, 6), maxCode = codes.length ? codes[0].n : 1;
  /* Jämförelse med lika lång period närmast före, när den har tillräckligt med frågor. */
  const dN = prev.n >= 10 ? Math.round((st.n - prev.n) / prev.n * 100) : null;
  const dSol = prev.resp >= 10 && st.resp ? pSol - pc(prev.yes, prev.resp) : null;
  const sign = v => (v > 0 ? '+' : v < 0 ? '−' : '±') + Math.abs(v);
  const partial = st.bk.some(b => b.part);
  const val = v => (v === null ? '–' : v);
  return html`
    <section class="rep-hero">
      <div class="rep-save" data-k="saving">
        <span class="kpi-label">Uppskattad besparing</span>
        <span class="rep-big num">${kr(st.saving)}</span>
        <span class="rep-formula">${nf(st.yes)} ${st.yes === 1 ? 'ärende' : 'ärenden'} lösta utan MT × ${nf(st.minutes)} min × ${nf(st.cost)} kr/h</span>
        <span class="kpi-sub">${st.yes ? `Motsvarar ${hoursText(st.hours)} MT-tid under perioden${st.per.days > 45 ? `, i snitt ${kr(Math.round(st.saving / st.per.days * 30 / 100) * 100)} per 30 dagar` : ''}.` : 'Ingen har svarat ja på "Löste det problemet?" under perioden.'}</span>
      </div>
      <form class="rep-assume" data-form="repAssume">
        <h2 class="h3">Antaganden</h2>
        <div class="rep-fields">
          <div class="field"><label for="raMin">Minuter per MT-ärende</label><input class="input" type="number" inputmode="numeric" id="raMin" name="mtMinutes" min="1" max="480" step="1" value="${st.minutes}" required></div>
          <div class="field"><label for="raCost">Timkostnad för MT, kr</label><input class="input" type="number" inputmode="numeric" id="raCost" name="hourCost" min="1" max="10000" step="1" value="${st.cost}" required></div>
          <button class="btn">Spara</button>
        </div>
        <p class="hint">Den tid MT antas lägga på ett ärende som personalen i stället löste själv med manualen: samtal, väg till avdelningen och felsökning.</p>
      </form>
    </section>
    <div class="kpis rep-kpis">
      <div class="kpi" data-k="n"><span class="kpi-label">Frågor</span><span class="kpi-value">${nf(st.n)}</span><span class="kpi-sub">${dN !== null ? `${sign(dN)} % mot föregående ${st.per.days} dagar` : `${nf(Math.round(st.n / Math.max(1, st.per.days) * 10) / 10)} per dag i snitt`}</span></div>
      <div class="kpi" data-k="answered"><span class="kpi-label">Besvarade ur manualen</span><span class="kpi-value">${val(pAns)}<small>%</small></span><span class="kpi-sub">${nf(st.answered)} av ${nf(st.n)} frågor</span></div>
      <div class="kpi" data-k="solved"><span class="kpi-label">Lösta utan MT</span><span class="kpi-value">${val(pSol)}<small>%</small></span><span class="kpi-sub ${dSol > 0 ? 'up' : ''}">${nf(st.yes)} ja av ${nf(st.resp)} svar${dSol !== null ? `, ${sign(dSol)} procentenheter mot perioden före` : ''}</span></div>
      <div class="kpi" data-k="pos"><span class="kpi-label">Positiva omdömen</span><span class="kpi-value">${val(pPos)}<small>%</small></span><span class="kpi-sub">${nf(st.up)} tummar upp, ${nf(st.down)} ned</span></div>
      <a class="kpi" data-k="tickets" href="#arenden"><span class="kpi-label">Felanmälningar till MT</span><span class="kpi-value">${st.tickets.length}</span><span class="kpi-sub">${tkSub(tkCounts(st.tickets))}</span></a>
    </div>
    <div class="dash">
      ${chartCard({ cls: 'w12', title: `Frågor och utfall per ${st.unit}`, sub: `Stapelns höjd är antalet frågor. Delarna visar svaret på "Löste det problemet?".${partial ? ' Blekare stapel är en ofullständig period.' : ''}`,
        body: html`<div data-rchart="trend"></div><div class="legend">${TREND_PARTS.map(p => html`<span><i style="background:var(${p[2]})"></i>${p[1]}</span>`)}</div>`,
        table: html`<table class="table rep-table"><thead><tr><th>${st.unit === 'dag' ? 'Dag' : st.unit === 'vecka' ? 'Vecka' : 'Månad'}</th><th class="r">Frågor</th><th class="r">Ja</th><th class="r">Nej</th><th class="r">Inget svar</th><th class="r">Lösta utan MT</th></tr></thead>
          <tbody>${st.bk.map(b => html`<tr><td>${b.long}${b.part ? ' (ofullständig)' : ''}</td><td class="r num">${b.n}</td><td class="r num">${b.yes}</td><td class="r num">${b.no}</td><td class="r num">${b.n - b.yes - b.no}</td><td class="r num">${b.yes + b.no ? pc(b.yes, b.yes + b.no) + ' %' : '–'}</td></tr>`).reverse()}</tbody></table>` })}
      ${chartCard({ title: 'Mest efterfrågade enheter', sub: 'Antal frågor per enhet under perioden',
        body: devs.length ? html`<div class="meters" data-k="devs">${devs.map(([id, x]) => html`<div class="meter" tabindex="0" data-tip="${x.n} frågor|${name(id)}${x.yes + x.no ? `, ${pc(x.yes, x.yes + x.no)} % lösta utan MT` : ''}"><span class="meter-name">${name(id)}</span><span class="meter-val">${nf(x.n)}</span><div class="meter-bar" style="width:${Math.max(1, x.n / maxDev * 100)}%"></div></div>`)}</div>` : html`<p class="muted">Inga frågor under perioden.</p>` })}
      ${chartCard({ title: 'Vanligaste larmkoderna', sub: 'Uppslag per larmkod och enhet',
        body: codes.length ? html`<div class="meters" data-k="codes">${codes.map(x => html`<div class="meter" tabindex="0" data-tip="${x.n} uppslag|${x.c}, ${name(x.d)}"><span class="meter-name"><span class="code">${x.c}</span><small>${name(x.d)}</small></span><span class="meter-val">${nf(x.n)}</span><div class="meter-bar" style="width:${Math.max(1, x.n / maxCode * 100)}%"></div></div>`)}</div>` : html`<p class="muted">Inga larmuppslag under perioden.</p>` })}
    </div>
    <p class="assume">${st.demo ? 'Siffrorna är exempeldata, ett år bakåt, blandade med frågorna som ställs i den här appen. ' : ''}Så räknas siffrorna: Frågor är alla frågor och larmuppslag i chatten, larmläget och nattläget. Besvarade ur manualen är svar med manualens egen text, inte "Det står inte i manualen", reservsökning eller avvisade patientfrågor. Lösta utan MT är andelen ja av alla svar på "Löste det problemet?". Felanmälningar är ärenden till MT som skapades under perioden, med den status de har nu. Besparingen är en uppskattning: antal ja gånger minuter per MT-ärende gånger timkostnad. Den förutsätter att varje löst problem annars hade blivit ett ärende för MT.</p>`;
}
V.rapport = {
  title: 'Värderapport',
  async render(el) {
    if (adminGate(el)) return;
    if (!REP.from) { const now = Date.now(); REP.to = dayKey(new Date(now)); REP.from = dayKey(new Date(addDays(dayStart(now), -89))); }
    setHTML(el, html`<div class="page-head"><h1 class="h1">Värderapport</h1>${S.settings.demoMode ? html`<span class="badge b-demo">Exempeldata</span>` : ''}<button class="btn" data-act="repPdf">${icon('download')}Ladda ner PDF</button></div>
      <p class="page-sub">Vad ${BRAND} har gett under perioden: frågor som besvarades ur manualen, problem som personalen löste utan MT och vad det motsvarar i tid och pengar. Siffrorna kommer från den anonyma frågeloggen. ${onlyHere('siffrorna gäller bara det som har gjorts', 'Frågor och ärenden')}</p>
      <div class="rep-period">
        <div class="seg" role="group" aria-label="Period">${REP_PRESETS.map(([n, l]) => html`<button class="${REP.days === n ? 'is-on' : ''}" aria-pressed="${String(REP.days === n)}" data-act="repDays" data-n="${n}">${l}</button>`)}</div>
        ${REP.days === 0 ? html`<form class="rep-range" data-form="repRange">
          <div class="field"><label for="repFrom">Från</label><input class="input" type="date" id="repFrom" name="from" value="${REP.from}" max="${dayKey()}" required></div>
          <div class="field"><label for="repTo">Till och med</label><input class="input" type="date" id="repTo" name="to" value="${REP.to}" max="${dayKey()}" required></div>
          <button class="btn">Visa</button></form>` : ''}
        <span class="rep-span muted small" id="repSpan"></span>
      </div>
      <div id="repBody"><div class="skel" style="height:150px"></div><div class="skel mt14" style="height:120px"></div><div class="skel mt14" style="height:280px"></div></div>`);
    await this.load();
  },
  async load() {
    const per = repPeriod(), rows = await reportRows();
    const body = $('#repBody');
    if (!body || ROUTE.name !== 'rapport') return;
    const st = reportStats(rows, per.from, per.to), prev = reportStats(rows, per.from - (per.to - per.from), per.from, false);
    st.per = per; REP.st = st; REP.prev = prev;
    setHTML($('#repSpan'), `${fmtDate(per.from)} – ${fmtDate(per.to - 1)}`);
    setHTML(body, repTpl(st, prev));
    drawRepChart();
  },
  /* Ritas inte om medan någon skriver i ett av vyns formulär. */
  update() { const a = document.activeElement; if ($('#repBody') && isAdmin() && !(a && a.closest && a.closest('#view form'))) this.load(); }
};
ACT.repDays = el => { REP.days = Number(el.dataset.n); V.rapport.render($('#view')); };
FORM.repRange = f => {
  const a = f.elements.from.value, b = f.elements.to.value;
  if (!a || !b) return;
  if (a > b) { toast('Startdagen måste vara före slutdagen.', 'crit'); return; }
  if (b > dayKey()) { toast('Perioden kan inte sluta i framtiden.', 'crit'); return; }
  if (new Date(b) - new Date(a) > 3 * 366 * 864e5) { toast('Välj en period på högst tre år.', 'crit'); return; }
  REP.from = a; REP.to = b;
  document.activeElement && document.activeElement.blur && document.activeElement.blur();
  V.rapport.load();
};
FORM.repAssume = async f => {
  const a = Math.round(Number(f.elements.mtMinutes.value)), b = Math.round(Number(f.elements.hourCost.value));
  if (!(a >= 1 && a <= 480) || !(b >= 1 && b <= 10000)) { toast('Ange 1 till 480 minuter och en timkostnad på 1 till 10 000 kr.', 'crit'); return; }
  try { await saveSettings({ mtMinutes: a, hourCost: b }); } catch (e) { toast('Antagandena kunde inte sparas.', 'crit'); return; }
  audit('settings', '', `Värderapportens antaganden: ${a} minuter per MT-ärende och ${b} kr per timme.`);
  document.activeElement && document.activeElement.blur && document.activeElement.blur();
  toast('Antagandena är sparade.');
  V.rapport.load();
};

/* ----- PDF på en sida ----- */
ACT.repPdf = async () => { if (REP.st) await reportPdf(REP.st, REP.prev); };
/* Diagonala linjer i en rektangel. Skiljer "nej" från "ja" även i gråskala. */
function pdfHatch(doc, x, y, w, h, step = 1.2) {
  doc.setDrawColor(255, 255, 255); doc.setLineWidth(0.3);
  for (let t = -h; t < w; t += step) {
    const s0 = Math.max(0, -t / h), s1 = Math.min(1, (w - t) / h);
    if (s1 > s0) doc.line(x + t + s0 * h, y + h - s0 * h, x + t + s1 * h, y + h - s1 * h);
  }
}
async function reportPdf(st, prev) {
  const T = pdfText, org = S.settings.orgName || '', name = id => (deviceById(id) || {}).name || 'Okänd enhet';
  const doc = await newPdf('a4', 'portrait'), W = 210, H = 297, M = 16, CW = W - 2 * M;
  const INK = [13, 43, 51], INK2 = [62, 89, 98], LINE = [196, 208, 210];
  const COL = { yes: [0, 143, 161], no: [232, 112, 58], none: [197, 208, 210] };
  const font = (size, bold = false, c = INK) => { doc.setFont('helvetica', bold ? 'bold' : 'normal'); doc.setFontSize(size); doc.setTextColor(...c); };
  /* Sidhuvud */
  doc.setFillColor(...INK); doc.rect(0, 0, W, 26, 'F');
  pdfLogo(doc, M, 6, 14);
  font(15, true, [255, 255, 255]); doc.text(BRAND, M + 19, 13.5);
  font(9, false, [255, 255, 255]); if (org) doc.text(T(org), M + 19, 19);
  font(10, true, [255, 255, 255]); doc.text(T('VÄRDERAPPORT'), W - M, 13.5, { align: 'right' });
  font(8.5, false, [255, 255, 255]); doc.text(T(`Utskriven ${fmtDate(Date.now())}`), W - M, 19, { align: 'right' });
  let y = 38;
  font(19, true); doc.text(T('Värderapport'), M, y);
  font(10.5, false, INK2); doc.text(T(`${fmtDate(st.from)} – ${fmtDate(st.to - 1)}, ${[st.per.days + ' dagar', st.demo && 'Innehåller exempeldata', STANDALONE && 'Bara data från en dator'].filter(Boolean).join('. ')}.`), M, y + 6.5);
  y += 12;
  /* Besparingen och hur den räknas */
  doc.setFillColor(226, 242, 244); doc.roundedRect(M, y, CW, 30, 2, 2, 'F');
  font(9, false, INK2); doc.text('Uppskattad besparing', M + 6, y + 8);
  font(24, true); doc.text(T(kr(st.saving)), M + 6, y + 19);
  font(8.5, false, INK2); doc.text(T(st.yes ? `Motsvarar ${hoursText(st.hours)} MT-tid.` : 'Inga svar ja under perioden.'), M + 6, y + 25.5);
  const fx = M + 96;
  font(9.5, false, INK2);
  [[`${nf(st.yes)} ${st.yes === 1 ? 'ärende' : 'ärenden'} lösta utan MT`, ''], [`× ${nf(st.minutes)} minuter per MT-ärende`, 'antagande'], [`× ${nf(st.cost)} kr per timme`, 'antagande']].forEach(([s, tag], i) => {
    font(9.5, false, INK); doc.text(T(s), fx, y + 8 + i * 5.6);
    if (tag) { font(7.5, false, INK2); doc.text(tag, W - M - 6, y + 8 + i * 5.6, { align: 'right' }); }
  });
  font(9.5, true); doc.text(T(`= ${kr(st.saving)}`), fx, y + 25.5);
  y += 36;
  /* Nyckeltal */
  const pAns = pc(st.answered, st.n), pSol = pc(st.yes, st.resp), pPos = pc(st.up, st.up + st.down);
  const dN = prev.n >= 10 ? Math.round((st.n - prev.n) / prev.n * 100) : null;
  const tiles = [
    ['Frågor', nf(st.n), dN !== null ? `${dN > 0 ? '+' : ''}${dN} % mot perioden före` : `${nf(Math.round(st.n / Math.max(1, st.per.days) * 10) / 10)} per dag`],
    ['Besvarade ur manualen', pAns === null ? '-' : pAns + ' %', `${nf(st.answered)} av ${nf(st.n)}`],
    ['Lösta utan MT', pSol === null ? '-' : pSol + ' %', `${nf(st.yes)} ja av ${nf(st.resp)} svar`],
    ['Positiva omdömen', pPos === null ? '-' : pPos + ' %', `${nf(st.up)} upp, ${nf(st.down)} ned`],
    ['Felanmälningar till MT', String(st.tickets.length), tkSub(tkCounts(st.tickets))]
  ];
  const tw = (CW - 4 * 3) / 5;
  tiles.forEach(([l, v, s], i) => {
    const x = M + i * (tw + 3);
    doc.setDrawColor(...LINE); doc.setLineWidth(0.3); doc.roundedRect(x, y, tw, 27, 1.5, 1.5, 'S');
    font(7.5, false, INK2); doc.text(doc.splitTextToSize(T(l), tw - 6).slice(0, 2), x + 3, y + 5.2);
    font(15, true); doc.text(T(v), x + 3, y + 16);
    font(7, false, INK2); doc.text(doc.splitTextToSize(T(s), tw - 6).slice(0, 2), x + 3, y + 21);
  });
  y += 35;
  /* Diagram: staplade staplar med axel, etiketter och teckenförklaring */
  font(11, true); doc.text(T(`Frågor och utfall per ${st.unit}`), M, y);
  font(8, false, INK2); doc.text(T('Stapelns höjd är antalet frågor. Delarna visar svaret på "Löste det problemet?".' + (st.bk.some(b => b.part) ? ' Blek stapel: ofullständig period.' : '')), M, y + 4.6);
  const gx = M + 10, gw = CW - 10 - 16, gy = y + 10, gh = 52, n = st.bk.length || 1;
  const max = niceTop(Math.max(1, ...st.bk.map(b => b.n))), Y = v => gy + gh * (1 - v / max);
  doc.setLineWidth(0.2);
  for (const t of [0, max / 2, max]) {
    doc.setDrawColor(...(t ? [227, 234, 234] : [180, 195, 196])); doc.line(gx, Y(t), gx + gw, Y(t));
    font(7, false, INK2); doc.text(nf(t), gx - 2, Y(t) + 1.2, { align: 'right' });
  }
  const band = gw / n, bw = Math.min(6, band * 0.7), every = Math.max(1, Math.ceil(n / 13));
  const fade = (c, part) => (part ? c.map(v => Math.round(v + (255 - v) * 0.55)) : c);
  st.bk.forEach((b, i) => {
    const x = gx + band * (i + 0.5) - bw / 2, v = partVals(b);
    let base = Y(0), k = 0;
    for (const [key] of TREND_PARTS) {
      if (v[key] <= 0) continue;
      const h = gh * v[key] / max, top = base - h, yb = base - (k ? 0.35 : 0);
      if (yb - top > 0.15) { doc.setFillColor(...fade(COL[key], b.part)); doc.rect(x, top, bw, yb - top, 'F'); if (key === 'no') pdfHatch(doc, x, top, bw, yb - top); }
      base = top; k++;
    }
    if ((n - 1 - i) % every === 0) { font(6.5, false, INK2); doc.text(T(b.short), gx + band * (i + 0.5), gy + gh + 4, { align: 'center' }); }
  });
  if (st.bk.length) {
    const b = st.bk[n - 1], v = partVals(b), lx = gx + band * (n - 0.5) + bw / 2 + 1.5;
    let base = Y(0), lastY = Infinity;
    font(7, false, INK2);
    for (const [key, , , short] of TREND_PARTS) {
      const h = gh * v[key] / max, mid = base - h / 2;
      if (v[key] > 0 && h >= 3.2 && lastY - mid >= 3.2) { doc.text(T(short), lx, mid + 1.1); lastY = mid; }
      base -= h;
    }
  }
  let lx = M;
  const ly = gy + gh + 9;
  for (const [key, label] of TREND_PARTS) {
    doc.setFillColor(...COL[key]); doc.rect(lx, ly - 2.6, 3.2, 3.2, 'F'); if (key === 'no') pdfHatch(doc, lx, ly - 2.6, 3.2, 3.2, 1);
    font(8, false, INK); doc.text(T(label), lx + 4.6, ly); lx += 4.6 + doc.getTextWidth(T(label)) + 7;
  }
  y = ly + 9;
  /* Två tabeller: enheter och larmkoder */
  const colW = (CW - 8) / 2;
  const table = (x, title, head, rows) => {
    font(10, true); doc.text(T(title), x, y);
    font(7.5, true, INK2); head.forEach(([h, dx, al]) => doc.text(T(h), x + dx, y + 6, al ? { align: al } : undefined));
    doc.setDrawColor(...LINE); doc.setLineWidth(0.2); doc.line(x, y + 7.5, x + colW, y + 7.5);
    rows.forEach((r, i) => { font(8.5, false); r.forEach((c, j) => doc.text(doc.splitTextToSize(T(c), j ? 30 : colW - 34)[0], x + head[j][1], y + 12 + i * 5, head[j][2] ? { align: head[j][2] } : undefined)); });
    if (!rows.length) { font(8.5, false, INK2); doc.text('Inga under perioden.', x, y + 12); }
  };
  const devs = [...st.byDev].sort((a, b) => b[1].n - a[1].n).slice(0, 6), codes = [...st.byCode.values()].sort((a, b) => b.n - a.n).slice(0, 6);
  table(M, 'Mest efterfrågade enheter', [['Enhet', 0], ['Frågor', colW - 22, 'right'], ['Lösta', colW, 'right']], devs.map(([id, x]) => [name(id), nf(x.n), x.yes + x.no ? pc(x.yes, x.yes + x.no) + ' %' : '-']));
  table(M + colW + 8, 'Vanligaste larmkoderna', [['Kod och enhet', 0], ['Uppslag', colW, 'right']], codes.map(x => [`${x.c}  ${name(x.d)}`, nf(x.n)]));
  y += 12 + 6 * 5 + 6;
  /* Så räknas siffrorna */
  font(9, true); doc.text('Så räknas siffrorna', M, y); y += 4.5;
  font(7.5, false, INK2);
  for (const p of [
    'Frågor: alla frågor och larmuppslag i chatten, larmläget och nattläget. Besvarade ur manualen: svar med manualens egen text, inte "Det står inte i manualen", reservsökning eller avvisade patientfrågor.',
    'Lösta utan MT: andelen ja av alla svar på frågan "Löste det problemet?", som ställs efter varje svar. Felanmälningar: ärenden till MT som skapades under perioden, med den status de har när rapporten tas fram.',
    `Uppskattad besparing: antal ja gånger ${nf(st.minutes)} minuter per MT-ärende gånger ${nf(st.cost)} kr per timme. Antagandena anges av ansvarig. Besparingen är en uppskattning, inte en uppmätt kostnad, och förutsätter att varje löst problem annars hade blivit ett ärende för MT.`,
    STANDALONE && 'Appen kördes fristående. Då delas ingen data, så siffrorna gäller bara det som har gjorts i en webbläsare, inte hela verksamheten.'
  ].filter(Boolean)) { const ls = doc.splitTextToSize(T(p), CW); doc.text(ls, M, y); y += ls.length * 3.3 + 1.6; }
  font(7, false, INK2);
  doc.text(T(`${BRAND} är ett tekniskt användarstöd. Rapporten bygger på den anonyma frågeloggen och innehåller inga patientuppgifter.`), M, H - 10);
  await saveFile(`Värderapport ${dayKey(new Date(st.from))} till ${dayKey(new Date(st.to - 1))}.pdf`, doc.output('blob'));
}

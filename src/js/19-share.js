/* ===== Cleamu: en manual för flera enheter =====
   Fem likadana pumpar har samma bruksanvisning, och den laddas bara upp en gång. Enheterna pekar på manualen med manualId
   (se manualMap i 02-store.js).
   - Larmregistret och snabbkortet hör till manualen och är därför gemensamma.
   - Kursen, kompetensintygen, tipsen och felanmälningarna gäller varje enhet för sig.
   En enhet har alltid en hel manual eller ingen. Därför skrivs manualen före kopplingen, och en manual tas bort först när
   ingen enhet har den längre. */

/* ----- Vilka enheter är likadana? -----
   Två enheter är av samma modell när tillverkaren och modellen stämmer. Tillverkaren får vara skriven på två sätt, som
   Demovia och Demovia Medical, eller saknas på den ena. Saknas modellen på en av dem jämförs den andras modell med namnet.
   Kan det vara en annan modell föreslås enheten inte: en manual på fel enhet är värre än en som någon får kryssa i själv. */
const modelKey = x => [x.manufacturer, x.model, x.name].map(plainWords);
const modelKeys = () => memo('modelKeys', () => new Map(devices().map(d => [d.id, modelKey(d)])));
function likeModel([makerA, modelA, nameA], [makerB, modelB, nameB]) {
  const some = k => k.trim() !== '';
  if (some(makerA) && some(makerB) && !makerA.includes(makerB) && !makerB.includes(makerA)) return false;
  if (some(modelA) && some(modelB)) return modelA === modelB;
  return (some(nameA) && nameA === nameB) || (some(modelA) && modelA === nameB) || (some(modelB) && modelB === nameA);
}
/* Enheterna som föreslås när en manual laddas upp för enheten dev, eller för en ny enhet med uppgifterna x: de som är av
   samma modell, och de som redan har samma manual som dev eller någon av dem. */
const likeDevices = (dev, x = dev) => (x === dev ? memo('like:' + dev.id, () => findLike(dev, dev)) : findLike(dev, x));
function findLike(dev, x) {
  const key = modelKey(x), like = devices().filter(d => likeModel(key, modelKeys().get(d.id)));
  const ids = new Set([...like, ...[dev, ...like].flatMap(d => devicesOf(manualFor(d)))].map(d => d.id));
  return devices().filter(d => ids.has(d.id) && !(dev && d.id === dev.id));
}

/* Enheterna i en rad, för händelseloggen. Namnen har kommatecken och skiljs därför åt med semikolon. */
function namesOf(devs, max = 40) {
  const list = devs.slice(0, max).map(fullName).join('; ');
  return devs.length > max ? tx('log.ev.andMore', { list, n: devs.length - max }) : list;
}

/* ----- Koppla till och från ----- */
/* Manualerna som enheterna har i dag, var och en en gång. */
const manualsOn = devs => [...new Set(devs.map(manualFor).filter(Boolean))];
/* Har bara de här enheterna manualen? Då behövs den inte när de får en annan. */
const onlyOf = (m, devs) => devicesOf(m).every(d => devs.some(x => x.id === d.id));
/* Ett ledigt id för enhetens manual. Enhetens förra manual kan vara kvar hos andra enheter, och den får inte skrivas över.
   Exempelmanualernas platser är inte lediga: det som ligger där försvinner när exempeldatan återställs. */
function freeManualId(deviceId) {
  const id = 'm-' + deviceId;
  return DEMO_IDS.manuals.has(id) || all('manuals').some(m => m.id === id) ? `${id}-${uid().slice(0, 4)}` : id;
}
/* Det id som enheten pekar på. En exempelmanual har ett id per språk, och då är det det svenska. */
function linkId(id) {
  const set = Object.values(DEMO_SETS).find(s => s.manuals.some(m => m.id === id));
  return set ? DEMO_SETS.sv.manuals[set.manuals.findIndex(m => m.id === id)].id : id;
}
/* Var en ny manual för enheterna devs sparas. deviceId är enheten som den laddas upp för.
   - over är en manual som bara de här enheterna har. Den nya skrivs då över den, och alla dess enheter byter manual på en
     gång. Ett exempels plats används bara för exempelenheten själv, eftersom den nollställs med exempeldatan.
   - home är enheten som hittar manualen utan manualId. De andra, i move, behöver peka om.
   - gone är de andra manualerna som ingen enhet har efteråt. */
function placeFor(devs, deviceId) {
  const alone = manualsOn(devs).filter(m => onlyOf(m, devs)), samples = devs.some(d => d.id === deviceId) && devs.every(d => d.demo);
  const over = alone.find(m => !DEMO_IDS.manuals.has(m.id) || (samples && m.deviceId === deviceId));
  const id = over ? over.id : freeManualId(deviceId), link = linkId(id), home = over && devs.some(d => d.id === over.deviceId) ? over.deviceId : deviceId;
  const move = devs.filter(d => (d.manualId ? d.manualId !== link : d.id !== home || (manualFor(d) && manualFor(d) !== over)));
  return { id, over, home, link, move, gone: alone.filter(m => m !== over && !m.demo) };
}
/* Raderna i händelseloggen om kurser som behöver göras om och intyg som slutade gälla. */
const lostNote = (courses, lost) => [courses && (courses > 1 ? tx('log.ev.redoCourses', { n: courses }) : tx('log.ev.redoCourse')), lost && tx('log.ev.certsLost', { n: lost })];
/* Steget i allOrNone (02-store.js) som pekar om enheten d till manualen med id:t link. */
function relink(d, link) {
  const path = `devices/${d.id}`, put = manualId => store.update(path, { manualId });
  return [() => put(link), async () => { if (((await freshDoc(path)) || {}).manualId === link) await put(d.manualId || ''); }];
}
/* Kopplar enheterna i add till manualen m, som redan är sparad, och de i gone bort från den. Går något fel får alla
   tillbaka det som de hade. Egna manualer som ingen enhet har efteråt tas bort. last är steg som ska göras sist. */
async function linkManual(m, add, gone = [], last = []) {
  const drop = manualsOn(add).filter(o => !o.demo && o.id !== m.id && onlyOf(o, add));
  await allOrNone([...add.map(d => relink(d, linkId(m.id))), ...gone.map(d => relink(d, NO_MANUAL)), ...last]);
  /* Kopplingarna är sparade. En manual som ingen enhet har syns inte, så det gör inget om den inte går att ta bort nu. */
  try { for (const o of drop) await removeManual(o); } catch (e) { console.warn('Gammal manual:', e); }
}

/* ----- Samma fil igen ----- */
/* Finns manualen redan i appen, med exakt samma text? Då kopplas enheterna till den i stället för att en kopia sparas. En
   kopia skulle göra kompetensintygen ogiltiga fast inget är nytt. pages är alla sidor i filen. Svarar med manualens id.
   Har dev samma text räknas dess egen manual före en likadan som någon annan enhet har. */
async function findSaved(pages, dev) {
  const text = textOnly(pages), chars = sum(text.map(p => p.text.length));
  for (const m of [manualFor(dev), ...manuals()]) {
    if (!m || m.demo || m.pageCount !== pages.length || m.textPages !== text.length || m.chars !== chars) continue;
    const was = await pagesOf(m);
    if (was.length === text.length && was.every((p, i) => p.n === text[i].n && p.text === text[i].text)) return m.id;
  }
  return '';
}
/* Har någon skrivit en annan version eller ett annat datum är det ändå en ny manual. */
const savedAs = (id, x) => { const m = id ? manualById(id) : null; return m && (m.version || '') === x.version.trim() && (m.issued || '') === x.issued ? m : null; };

/* Versionshistoriken i en ny manual: de som ersätts nu, och sedan deras egen historik. Hade enheterna olika manualer
   nämns varje version en gång. */
async function historyOf(olds, pages, now) {
  const out = [], has = h => out.some(o => o.version === (h.version || '') && o.issued === (h.issued || ''));
  const line = (h, replacedAt, note) => ({ version: h.version || '', issued: h.issued || '', replacedAt, note });
  for (const [i, m] of olds.entries()) {
    if (!i || !has(m)) out.push(line(m, now, await codeDiff(m, pages)));
    out.push(...(m.history || []).filter(h => !i || !has(h)).map(h => line(h, h.replacedAt || 0, h.note || '')));
  }
  return out.sort((a, b) => b.replacedAt - a.replacedAt).slice(0, 12);
}

/* ----- Rutan där ansvarig väljer enheter -----
   Samma ruta i guiden, på korten för flera manualer och i dialogen på enhetens sida.
   - list är förslagen och rest de andra enheterna, som ligger i en hopfälld lista.
   - pick är det som någon har kryssat i eller ur: enhetens id och true eller false. För de andra gäller def, så att en
     enhet som kommer till medan man skriver kan vara vald från början.
   - info är raden under namnet. say säger vad som händer med valen som de är nu, och det visas i line: i en dialog ovanför
     knapparna, så att det syns hur lång listan än är. after anropas efter varje tryck.
   - whole är att alla förslag syns från början. Så är det i dialogen som bara har listan, och då säger rubriken vad den är.
   Raderna ritas bara om när de ändras. Kryssen och texterna ställs för sig, så att inget byts ut under fingret. */
const PICKS = new WeakMap(), PICK_FEW = 6; /* är förslagen fler är också de hopfällda, men antalet syns */
const pickOn = (p, d) => (p.pick.has(d.id) ? p.pick.get(d.id) : p.def(d));
function drawPicks(box, { title, hint, list, rest = [], pick, def, info, say, line, after, whole }) {
  const row = d => html`<label class="check"><input type="checkbox" data-change="pick" value="${d.id}"><span><span>${nameTpl(d)}</span><small>${info(d)}</small></span></label>`;
  const rows = html`${list.length > 2 ? html`<button type="button" class="btn btn-s" data-act="pickAll"></button>` : ''}${list.map(row)}`;
  const open = $$('details', box).map(x => x.open);
  const drawn = repaint(box, html`${list.length + rest.length ? html`<fieldset class="picks"><legend class="${whole ? 'sr' : 'label'}">${title}</legend>${hint ? html`<p class="hint">${hint}</p>` : ''}
    ${list.length > PICK_FEW && !whole ? html`<details class="bmore"><summary data-r="n"></summary>${rows}</details>` : rows}
    ${rest.length ? html`<details class="bmore"><summary>${T('share.others', { n: rest.length })}</summary>
      ${rest.length > 12 ? html`<input class="input" type="search" data-input="pickFind" placeholder="${T('devices.searchPh')}" aria-label="${T('devices.searchLabel')}">` : ''}<div>${rest.map(row)}</div></details>` : ''}</fieldset>` : ''}${line ? '' : html`<p class="picks-say" data-r="say" hidden></p>`}`);
  if (drawn) $$('details', box).forEach((x, i) => { x.open = !!open[i]; });
  PICKS.set(box, { list, rest, pick, def, say, line, after });
  syncPicks(box);
}
function syncPicks(box) {
  const p = PICKS.get(box), by = new Map([...p.list, ...p.rest].map(d => [d.id, d])), n = p.list.filter(d => pickOn(p, d)).length;
  for (const i of $$('[data-change="pick"]', box)) i.checked = pickOn(p, by.get(i.value));
  const put = (el, text) => { if (el && el.textContent !== text) el.textContent = text; }, line = p.line || $('[data-r="say"]', box), text = p.say();
  put($('[data-r="n"]', box), T('share.nOn', { n, total: p.list.length }));
  put($('[data-act="pickAll"]', box), T(n === p.list.length ? 'share.clear' : 'share.all'));
  put(line, text); line.hidden = !text;
}
/* Det nya läget sägs också högt: hur många som är valda, om alla byttes på en gång, och vad som händer. */
function picked(el, count) {
  const box = el.closest('[data-picks]'), p = PICKS.get(box);
  syncPicks(box);
  if (p.after) p.after();
  announce([count && count + '.', p.say()].filter(Boolean).join(' '));
}
CHANGE.pick = el => { PICKS.get(el.closest('[data-picks]')).pick.set(el.value, el.checked); picked(el); };
ACT.pickAll = el => {
  const p = PICKS.get(el.closest('[data-picks]')), on = !p.list.every(d => pickOn(p, d));
  p.list.forEach(d => p.pick.set(d.id, on));
  picked(el, T('share.nOn', { n: on ? p.list.length : 0, total: p.list.length }));
};
INPUT.pickFind = el => {
  const q = el.value.trim().toLowerCase(), rows = $$('.check', el.parentElement);
  rows.forEach(r => { r.hidden = !r.textContent.toLowerCase().includes(q); });
  const n = rows.filter(r => !r.hidden).length;
  announce(n ? T('devices.nShown', { n }) : T('devices.noMatch'), 700);
};
/* Det som händer när enheterna i devs får en annan manual och de i gone blir utan. m är manualen, om den redan är sparad. */
function effectsOf(devs, gone = [], m = null) {
  const courses = coursesLostBy(devs, m), lost = certsLostBy([...devs, ...gone]);
  return [gone.length && T('share.without', { n: gone.length }), courses && T('share.redo', { n: courses }), lost && T('batch.certsEnd', { n: lost })].filter(Boolean).join(' ');
}

/* ----- Vid uppladdning ----- */
/* Vilka enheter får manualen? dev är enheten som den laddas upp för, null för en ny och undefined om ingen är vald än.
   x är uppgifterna som är ifyllda, pick det som är kryssat, saved manualens id om filen redan finns i appen och skip
   enheter som inte ska föreslås. Finns only är bara de enheterna valda från början.
   En enhet av samma modell är vald från början, om den inte har en manual som är lika ny eller nyare. En enhet som har samma
   manual som dev i dag är alltid vald: en ny version gäller alla som hade den gamla.
   I svaret är list förslagen, also de valda, same manualen om den redan finns och change enheterna som byter manual. */
function uploadPlan({ dev, x, pick, saved = '', skip = [], only = null }) {
  const same = savedAs(saved, x), mine = manualFor(dev);
  const list = dev === undefined ? [] : likeDevices(dev, dev || x).filter(d => !(same && manualFor(d) === same) && !skip.includes(d.id));
  const def = d => { const m = manualFor(d); return only ? only.includes(d.id) : !m || m === mine || !m.issued || !x.issued || m.issued < x.issued; };
  const also = list.filter(d => pickOn({ pick, def }, d)), devs = [dev, ...also].filter(Boolean);
  return { list, def, also, same, change: devs.filter(d => !same || manualFor(d) !== same) };
}
const uploadInfo = (d, x) => { const m = manualFor(d); return m ? T(m.issued && x.issued && m.issued > x.issued ? 'share.newer' : 'share.has', { version: verLine(m) }) : T('share.none'); };
/* Beskedet när filen redan finns i appen som manualen m. dev är enheten som den laddas upp för. */
const savedNote = (m, dev) => html`<div class="notice">${icon('info')}<div><strong>${T('share.savedTitle')}</strong>${dev && manualFor(dev) === m ? T('share.savedOwn') : T('share.savedFor', { list: txText(namesOf(devicesOf(m), 4)) })}</div></div>`;

/* ----- Enhetens sida ----- */
/* Under Manual: vilka andra enheter som har samma manual. Är den ensam om den ser bara ansvariga rutan. */
function sharedTpl(d, m) {
  const others = devicesOf(m).filter(x => x.id !== d.id), admin = isAdmin();
  if (!others.length && !admin) return '';
  return html`<section class="sect" id="devShared"><div class="sect-head"><h2 class="h2">${T('share.users')}</h2></div>
    ${others.length ? html`<p class="muted">${T('share.usersInfo')}</p><div class="rows mt14">${others.slice(0, 5).map(deviceRow)}</div>
      ${others.length > 5 ? html`<details class="bmore mt8"><summary>${T('share.showMore', { n: others.length - 5 })}</summary><div class="rows">${others.slice(5).map(deviceRow)}</div></details>` : ''}` : html`<p class="muted">${T('share.onlyOne')}</p>`}
    ${admin ? html`<div class="rowflex mt14"><button class="btn btn-s" data-act="shareEdit" data-id="${d.id}">${icon('edit', 'ic-s')}${T('share.choose')}</button><button class="btn btn-s" data-act="twinNew" data-id="${d.id}">${icon('plus', 'ic-s')}${T('share.addLike')}</button></div>` : ''}</section>`;
}
const dialogHead = title => html`<div class="modal-h"><h2 class="h2">${title}</h2><button type="button" class="btn btn-icon btn-quiet" data-act="closeOverlay" aria-label="${T('common.close')}">${icon('x')}</button></div>`;
/* Kopplar enheter till och från en manual som redan finns. Valen räknas mot läget när man sparar, för en annan ansvarig kan
   ha ändrat något medan dialogen var öppen. */
ACT.shareEdit = el => {
  const dev = deviceById(el.dataset.id), m = manualFor(dev);
  if (!m || !isAdmin()) return;
  const has = devicesOf(m), list = [...new Set([dev, ...has, ...likeDevices(dev)])], rest = devices().filter(d => !list.includes(d));
  const p = { pick: new Map(), def: d => has.includes(d) };
  const now = () => {
    const all = [...list, ...rest].filter(d => deviceById(d.id)), on = all.filter(d => pickOn(p, d));
    return { on, add: on.filter(d => (manualFor(d) || {}).id !== m.id), gone: all.filter(d => !on.includes(d) && (manualFor(d) || {}).id === m.id) };
  };
  const box = modal(html`<form>${dialogHead(T('share.chooseTitle'))}
    <div class="modal-b"><p>${T('share.chooseInfo', { version: verLine(m) })}</p><div class="stack" data-picks></div></div>
    <div class="modal-f"><p class="picks-say" hidden></p><button type="button" class="btn" data-act="closeOverlay">${T('common.cancel')}</button><button class="btn btn-primary">${T('common.save')}</button></div></form>`, { wide: true });
  drawPicks($('[data-picks]', box.body), { title: T('share.chooseTitle'), list, rest, ...p, whole: true, line: $('.picks-say', box.body),
    info: d => { const o = manualFor(d); return !o ? T('share.none') : o.id === m.id ? T('share.hasThis') : T('share.has', { version: verLine(o) }); },
    say: () => { const x = now(); return x.on.length ? effectsOf(x.add, x.gone, m) : T('share.atLeast'); } });
  $('form', box.body).addEventListener('submit', async e => {
    e.preventDefault(); e.stopPropagation();
    const x = now(), cur = manualById(m.id);
    if (!x.on.length) { toast(T('share.atLeast'), 'crit'); return; }
    if (!cur) { toast(T('share.manualGone'), 'crit'); return; }
    if (!x.add.length && !x.gone.length) { box.close(); return; }
    const version = cur.version || tx('card.noVersion'), courses = coursesLostBy(x.add, cur), lost = certsLostBy([...x.add, ...x.gone]);
    try { await linkManual(cur, x.add, x.gone); } catch (err) { console.warn('Koppla manual:', err); toast(T('edit.notSaved'), 'crit'); return; }
    audit('manual', dev.id, [x.add.length && tx('log.ev.linked', { version, list: namesOf(x.add) }), x.gone.length && tx('log.ev.unlinked', { version, list: namesOf(x.gone) }), ...lostNote(courses, lost)]);
    box.close();
    toast(T('share.changed'));
  });
};
/* Lägger till en enhet som är likadan som en som finns, med samma manual. Rutan är öppen tills man stänger den, så att
   fem pumpar går att lägga till efter varandra. */
ACT.twinNew = el => {
  const dev = deviceById(el.dataset.id), m = manualFor(dev);
  if (!m || !isAdmin()) return;
  const added = [];
  const box = modal(html`<form>${dialogHead(T('share.addLike'))}
    <div class="modal-b"><p>${T('share.addLikeInfo', { device: dev.name, version: verLine(m) })}${m.demo ? ' ' + T('share.sampleInfo') : ''}</p>
      <div class="formgrid"><div class="field full"><label for="twName">${T('upload.devName')}</label><input class="input" id="twName" name="name" value="${dev.name}" required maxlength="80"></div>
        <div class="field"><label for="twDept">${T('common.dept')}</label><input class="input" id="twDept" name="dept" value="${dev.dept || ''}" list="twDepts" required maxlength="60"><datalist id="twDepts">${depts().map(v => html`<option value="${v}"></option>`)}</datalist></div>
        <div class="field"><label for="twInv">${T('device.assetNo')}</label><input class="input" id="twInv" name="inventoryNo" maxlength="40" autocomplete="off"></div></div>
      <div data-r="added"></div></div>
    <div class="modal-f"><button type="button" class="btn" data-act="closeOverlay">${T('common.close')}</button><button class="btn btn-primary">${T('certs.add')}</button></div></form>`);
  const form = $('form', box.body), inv = $('#twInv', form);
  let busy = false;
  form.addEventListener('submit', async e => {
    e.preventDefault(); e.stopPropagation();
    if (busy) return;
    const x = formData(form), same = (a, b) => String(a || '').trim().toLowerCase() === b.toLowerCase(), bad = pnrField(form), cur = manualFor(deviceById(dev.id));
    if (bad) { badField(bad, T('common.pnrText')); return; }
    const twin = x.inventoryNo ? devices().find(d => same(d.inventoryNo, x.inventoryNo)) : devices().find(d => same(d.name, x.name) && same(d.dept, x.dept));
    if (twin) { badField(inv, x.inventoryNo ? T('share.dupNo', { device: fullName(twin) }) : T('share.dupName')); return; }
    if (!cur) { toast(T('share.manualGone'), 'crit'); return; }
    busy = true;
    const id = slug(x.name) + '-' + uid().slice(0, 4), d = { ...x, manufacturer: dev.manufacturer || '', model: dev.model || '', category: dev.category || 'other', contacts: clone(dev.contacts || {}), createdAt: Date.now(), manualId: linkId(cur.id) };
    try { await store.set(`devices/${id}`, d); }
    catch (err) { console.warn('Ny enhet:', err); toast(T('edit.notSaved'), 'crit'); return; }
    finally { busy = false; }
    audit('device', id, tx('log.ev.twin', { device: fullName(d), version: cur.version || tx('card.noVersion') }));
    added.push({ id, name: fullName(d) });
    setHTML($('[data-r="added"]', form), html`<div class="notice ok">${icon('check')}<div><strong>${T('share.nAdded', { n: added.length })}</strong><ul class="picks-new">${added.map(a => html`<li><a href="#enhet-${a.id}">${a.name}</a></li>`)}</ul></div></div>`);
    inv.value = ''; inv.focus();
    announce(T('share.added', { device: fullName(d) }));
  });
};
/* En enhet utan manual kan få en som redan finns. Manualer för samma modell står först. */
ACT.shareUse = el => {
  const dev = deviceById(el.dataset.id), like = dev ? manualsOn(likeDevices(dev)) : [], list = [...new Set([...like, ...manuals()])];
  if (!dev || !isAdmin() || !list.length) return;
  const box = modal(html`<form>${dialogHead(T('share.use'))}
    <div class="modal-b"><p>${T('share.useInfo', { device: fullName(dev) })}</p>
      <div class="field"><label for="useM">${T('common.manual')}</label><select class="select" id="useM" name="m" required><option value="">${T('share.pickManual')}</option>${list.map(m => html`<option value="${m.id}" ${m === like[0] ? 'selected' : ''}>${devicesOf(m)[0].name}: ${verLine(m)}</option>`)}</select></div></div>
    <div class="modal-f"><button type="button" class="btn" data-act="closeOverlay">${T('common.cancel')}</button><button class="btn btn-primary">${T('common.save')}</button></div></form>`);
  $('form', box.body).addEventListener('submit', async e => {
    e.preventDefault(); e.stopPropagation();
    const m = manualById($('#useM', box.body).value), d = deviceById(dev.id);
    if (!m || !d) { toast(T('share.manualGone'), 'crit'); return; }
    const old = manualFor(d), courses = coursesLostBy([d], m), lost = old === m ? 0 : certsLostBy([d]);
    try { await linkManual(m, [d]); } catch (err) { console.warn('Koppla manual:', err); toast(T('edit.notSaved'), 'crit'); return; }
    audit('manual', d.id, [tx('log.ev.linked', { version: m.version || tx('card.noVersion'), list: fullName(d) }), ...lostNote(courses, lost)]);
    box.close();
    toast(T('share.used', { version: verLine(m) }));
  });
};

(() => {
'use strict';
const APP_VERSION = '1.7';
const S = FA.store('familie');  /* Speicher-Adapter: aktuell lokal im Browser, später Supabase */
const TH = {
  get palette() { return (S.state.prefs.app || {}).palette || 'a'; },
  setPalette(p) { S.state.prefs.app = Object.assign({}, S.state.prefs.app, { palette: p }); S.save(); applyTheme(); },
};
function applyTheme() { document.documentElement.dataset.theme = 'light'; document.documentElement.dataset.palette = TH.palette; }
applyTheme();
const s = () => S.state;
const esc = FA.esc;
const ui = { view: (location.hash.slice(1) || 'home'), moving: null, libType: 'main', libSort: 'long', libQ: '', sheet: null, lastT: null };

const I = {
  home: '<path d="M3.5 11 12 4l8.5 7v8.5a1 1 0 0 1-1 1H15v-6H9v6H4.5a1 1 0 0 1-1-1z"/>',
  plan: '<rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
  lib: '<path d="M3 11h18a9 9 0 0 1-18 0Z"/><path d="M8 7.5c0-1.5 1-2 1-3.5M12 7.5c0-1.5 1-2 1-3.5M16 7.5c0-1.5 1-2 1-3.5"/>',
  list: '<path d="M5 8h14l-1.2 11.2a1 1 0 0 1-1 .8H7.2a1 1 0 0 1-1-.8z"/><path d="M9 8V6.5a3 3 0 0 1 6 0V8"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  move: '<path d="M7 4v16M7 4 4 7M7 4l3 3M17 20V4M17 20l-3-3M17 20l3-3"/>',
  x: '<path d="M6 6l12 12M18 6 6 18"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  print: '<path d="M7 9V4h10v5M7 17H5a2 2 0 0 1-2-2v-4a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2h-2"/><rect x="7" y="14" width="10" height="7" rx="1"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"/>',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/>',
  spark: '<path d="M12 3.5l1.7 5 5 1.7-5 1.7-1.7 5-1.7-5-5-1.7 5-1.7z"/><path d="M19 15.5l.7 1.8 1.8.7-1.8.7-.7 1.8-.7-1.8-1.8-.7 1.8-.7z"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4 4"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M19 12a7 7 0 0 0-.1-1.2l2-1.6-2-3.4-2.4 1a7 7 0 0 0-2-1.2L14 3h-4l-.5 2.6a7 7 0 0 0-2 1.2l-2.4-1-2 3.4 2 1.6A7 7 0 0 0 5 12a7 7 0 0 0 .1 1.2l-2 1.6 2 3.4 2.4-1a7 7 0 0 0 2 1.2L10 21h4l.5-2.6a7 7 0 0 0 2-1.2l2.4 1 2-3.4-2-1.6c.1-.4.1-.8.1-1.2z"/>',
};
const ic = n => `<svg class="i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${I[n]}</svg>`;
const art = (d, cls) => FA.dishArt(d, cls);
const partArt = (p, cls = '') => `<span class="art ${cls}" style="--tint:${p.tint}">${p.emoji}</span>`;
const entryArt = (e, cls) => { const p = FA.entryParts(s(), e); return p.dish ? art(p.dish, cls) : (p.sideDishes && p.sideDishes[0] ? art(p.sideDishes[0], cls) : partArt(p, cls)); };

/* ---------- Undo-Helfer ---------- */
const snap = () => FA.clone(s());
const restore = o => { const st = s(); Object.keys(st).forEach(k => delete st[k]); Object.assign(st, o); S.save(); render(); };
const commit = () => { S.save(); render(); };

/* ---------- Navigation ---------- */
const NAV = [['home', 'Woche', 'home'], ['plan', 'Planen', 'plan'], ['lib', 'Gerichte', 'lib'], ['list', 'Einkauf', 'list']];
function openCount() { return FA.shopping(s()).filter(i => !i.checked && !i.have).length; }
function renderNav() {
  const n = openCount();
  document.getElementById('nav').innerHTML = NAV.map(([v, l, i]) => `<button class="${ui.view === v ? 'on' : ''}" data-a="go" data-v="${v}">${ic(i)}${l}${v === 'list' && n ? `<span class="cnt">${n}</span>` : ''}</button>`).join('');
  document.getElementById('tabbar').innerHTML = NAV.map(([v, l, i]) => `<button class="tab ${ui.view === v ? 'on' : ''}" data-a="go" data-v="${v}">${ic(i)}${l}${v === 'list' && n ? `<span class="badge">${n}</span>` : ''}</button>`).join('');
}

/* ---------- Heute ---------- */
function sidesText(st, e) {
  const p = FA.entryParts(st, e);
  if (e.kind !== 'dish') return p.sub;
  const names = (p.dish ? e.sides : e.sides.slice(1)).map(x => st.dishes[x] && st.dishes[x].name).filter(Boolean);
  const ppl = e.people && e.people !== FA.household(st) ? [`👥 ${e.people}`] : [];
  return [...ppl, ...names, ...FA.optLabels(st, e).map(o => '+ ' + o)].join(', ') || (p.dish ? '' : 'nur Beilagen');
}
function weekRow(d, t, i) {
  const st = s(), e = FA.entryOn(st, d), isT = d === t;
  const dl = `<span class="wl"><span class="wd">${FA.wd(d)}</span><span class="dn">${FA.parse(d).getDate()}</span></span>`;
  const delay = `style="animation-delay:${i * 30}ms"`;
  if (!e) return `<button class="wrow open ${isT ? 'today' : ''}" ${delay} data-a="compose" data-date="${d}">${dl}<span class="art plus">${ic('plus')}</span><span class="wt"><b>Noch offen</b></span>${isT ? '<span class="today-pill">Heute</span>' : ''}</button>`;
  const p = FA.entryParts(st, e), sub = sidesText(st, e);
  let right = '';
  if (isT) right = e.status === 'eaten' ? `<button class="eat-btn done" data-a="uneaten" data-id="${e.id}" title="Zurücknehmen">${ic('check')} Gegessen</button>` : `<span class="today-pill">Heute</span>`;
  else if (e.status === 'eaten') right = `<span class="done-mark" title="Gegessen">${ic('check')}</span>`;
  return `<div class="wrow ${isT ? 'today' : ''} ${e.status === 'eaten' ? 'eaten' : ''}" ${delay} data-a="compose" data-date="${d}">${dl}${entryArt(e)}<span class="wt"><b>${esc(p.title)}</b>${sub ? `<small>${esc(sub)}</small>` : ''}</span>${right}</div>`;
}
function vHome() {
  const st = s(), t = FA.today(), past = FA.pastOpen(st);
  const days = Array.from({ length: 7 }, (_, i) => FA.addDays(t, i));
  const te = FA.entryOn(st, t);
  const items = FA.shopping(st), open = items.filter(i => !i.checked && !i.have), done = items.filter(i => i.checked && !i.have).length;
  const tot = open.length + done, cats = FA.groupByCat(open);
  const free = days.filter(d => !FA.entryOn(st, d)).length;
  const flex = FA.flexEntries(st);
  const long = FA.mains(st).filter(d => !FA.plannedDays(st, d.id).length).map(d => ({ d, n: FA.daysSince(st, d.id) })).sort((a, b) => (b.n ?? 999) - (a.n ?? 999)).slice(0, 3);
  return `
  <div class="home-head"><div><p class="eyebrow">${FA.wdLong(t)}, ${FA.dLong(t)}</p><h1>Diese Woche</h1></div>
    <div class="head-acts"><button class="ibtn mob" data-a="settings" aria-label="Einstellungen">${ic('gear')}</button>
</div></div>
  ${past.map(pe => { const p = FA.entryParts(st, pe); return `<div class="banner">${entryArt(pe)}<p><b>${FA.dayName(pe.date)}</b> war <b>${esc(p.title)}</b> geplant. Gegessen?</p>
    <div class="acts"><button class="btn sm primary" data-a="eaten" data-id="${pe.id}">Ja</button><button class="btn sm" data-a="carry" data-id="${pe.id}" data-to="next">Verschieben</button><button class="btn sm ghost" data-a="carry" data-id="${pe.id}" data-to="flex">Ohne Tag ablegen</button></div></div>`; }).join('')}
  <div class="home-grid">
    <section>
      <div class="week">${days.map((d, i) => weekRow(d, t, i)).join('')}</div>
      ${te && te.status === 'planned' ? `<div style="display:flex;gap:8px;margin-top:10px"><button class="btn primary" data-a="eaten" data-id="${te.id}">${ic('check')} Heute gegessen</button><button class="btn ghost" data-a="go" data-v="plan">Woche bearbeiten</button></div>`
        : `<p class="hint">${free ? `${free} ${free === 1 ? 'Tag ist' : 'Tage sind'} noch offen – einfach antippen.` : 'Alles geplant. Antippen zum Ändern.'}</p>`}
    </section>
    <aside class="home-side">
      <section class="card side-card">
        <p class="box-title">Einkaufsliste</p>
        <div class="shop-num"><b>${open.length}</b><span class="muted">offen${done ? ` · ${done} erledigt` : ''}</span></div>
        <div class="bar"><i style="width:${tot ? Math.round(done / tot * 100) : 0}%"></i></div>
        <div class="cat-peek">${cats.slice(0, 4).map(g => `<span class="tag">${g.cat.name} · ${g.items.length}</span>`).join('')}</div>
        <div class="row-btns"><button class="btn primary sm" data-a="go" data-v="list">Liste öffnen</button><button class="btn sm" data-a="print">${ic('print')} Drucken</button>${scanBtn('btn sm lime')}</div>
      </section>
      ${flex.length ? `<section class="card side-card"><p class="box-title">Ohne Tag <button class="link" data-a="go" data-v="plan">Einteilen</button></p><div class="mini-list">${flex.map(e => { const p = FA.entryParts(st, e); return `<button class="mini-item" data-a="editEntry" data-id="${e.id}">${entryArt(e)}<div><b>${esc(p.title)}</b><small>${esc(sidesText(st, e) || 'wird mit eingekauft')}</small></div></button>`; }).join('')}</div></section>` : ''}
      <section class="card side-card"><p class="box-title">Lange nicht gegessen</p><div class="mini-list">${long.map(({ d, n }) => `<button class="mini-item" data-a="planDish" data-id="${d.id}">${art(d)}<div><b>${esc(d.name)}</b><small>${FA.fmtSince(n)}</small></div><span class="go">Einplanen</span></button>`).join('')}</div></section>
    </aside>
  </div>`;
}

/* ---------- Planen ---------- */
function nextWeekday(dow) { let d = FA.today(); for (let i = 0; i < 8; i++, d = FA.addDays(d, 1)) if (FA.parse(d).getDay() === dow && i > 0) return d; return d; }
function vPlan() {
  const st = s(), t = FA.today(), days = FA.rangeDays(st);
  const free = days.filter(d => d >= t && !FA.entryOn(st, d)).length;
  const starts = [['Heute', t], ['Morgen', FA.addDays(t, 1)], ['Samstag', nextWeekday(6)], ['Montag', nextWeekday(1)]];
  const sugg = FA.suggestions(st, 3);
  const flex = FA.flexEntries(st);
  const movingE = ui.moving && st.plan.find(e => e.id === ui.moving);
  return `
  <div class="page-head"><div><p class="eyebrow">Essensplan</p><h1 class="display">Planen</h1></div></div>
  <div class="range">
    <span class="lbl">Ab</span>${starts.map(([l, d]) => `<button class="chip ${st.range.start === d ? 'on' : ''}" data-a="rangeStart" data-d="${d}">${l}</button>`).join('')}
    <input type="date" id="r-date" value="${st.range.start}" aria-label="Startdatum">
    <span class="lbl">für</span><span class="stepper"><button data-a="rangeLen" data-n="-1" aria-label="weniger">−</button><span>${st.range.days} Tage</span><button data-a="rangeLen" data-n="1" aria-label="mehr">+</button></span>
    <span class="summary">${FA.wd(days[0])} ${FA.dm(days[0])} – ${FA.wd(days[days.length - 1])} ${FA.dm(days[days.length - 1])} · ${free ? `<b style="color:var(--accent)">${free} offen</b>` : 'alles geplant ✓'}</span>
  </div>
  <div class="plan-wrap ${ui.moving ? 'moving' : ''}">
    <div>
      ${movingE ? `<div class="move-bar">${ic('move')}<span>„${esc(FA.entryParts(st, movingE).title)}“ – tippe auf einen Tag. Belegte Tage werden getauscht.</span><button class="btn sm" data-a="moveCancel">Abbrechen</button></div>` : ''}
      <div class="daylist">${days.map((d, i) => dayRow(d, i, sugg)).join('')}</div>
    </div>
    <aside class="plan-aside">
      <section class="card aside-box">
        <p class="eyebrow">Ohne Tag</p>
        <p class="muted" style="font-size:14px;margin:6px 0 0">Gerichte für diese Woche, die noch keinen festen Tag haben. Die Zutaten kommen trotzdem auf die Einkaufsliste.</p>
        <div class="flex-list">${flex.map(e => { const p = FA.entryParts(st, e); return `<div class="flex-item" data-a="${ui.moving ? 'moveTo' : 'editEntry'}" data-id="${e.id}" data-date="">${entryArt(e)}<div class="txt"><b>${esc(p.title)}</b><small>${esc([p.sub, ...FA.optLabels(st, e)].filter(Boolean).join(' · ') || 'ohne Extras')}</small></div>
          ${ui.moving ? '' : `<button class="ibtn" data-a="move" data-id="${e.id}" title="Auf einen Tag legen">${ic('move')}</button>`}</div>`; }).join('')}</div>
        ${ui.moving && movingE && movingE.date ? `<button class="drop-flex" data-a="moveTo" data-date="">Hierher: ohne Tag</button>` : `<button class="drop-flex" data-a="compose" data-date="">+ Gericht ohne Tag</button>`}
      </section>
      <section class="card aside-box">
        <p class="eyebrow">Tipp</p>
        <p class="muted" style="font-size:14px;margin:6px 0 0">Tag antippen, Gericht wählen – die Standardbeilage ist schon ausgewählt. Mit ⇅ verschiebst oder tauschst du Tage.</p>
      </section>
    </aside>
  </div>`;
}
function dayRow(d, i, sugg) {
  const st = s(), t = FA.today(), e = FA.entryOn(st, d);
  const lab = `<div class="day-l"><span class="wd">${FA.wd(d)}</span><span class="dt">${FA.parse(d).getDate()}</span>${FA.rel(d) ? `<span class="rl">${FA.rel(d)}</span>` : ''}</div>`;
  const cls = `day ${d === t ? 'is-today' : ''} ${e && e.id === ui.moving ? 'is-src' : ''}`;
  const style = `style="animation-delay:${i * 35}ms"`;
  if (ui.moving) return `<div class="${cls}" ${style} data-a="moveTo" data-date="${d}">${lab}${e ? mealCard(e, true) : `<div class="slot-empty"><span class="pick"><span class="plus">${ic('plus')}</span>Hierher</span></div>`}</div>`;
  if (e) return `<div class="${cls}" ${style}>${lab}${mealCard(e)}</div>`;
  return `<div class="${cls}" ${style}>${lab}<div class="slot-empty">
    <button class="pick" data-a="compose" data-date="${d}"><span class="plus">${ic('plus')}</span>Gericht wählen</button>
    <div class="row">
      <button class="chip" data-a="special" data-date="${d}" data-k="leftovers"><span class="emo">🍲</span>Reste</button>
      <button class="chip" data-a="special" data-date="${d}" data-k="out"><span class="emo">🛵</span>Auswärts</button></div>
  </div></div>`;
}
function mealCard(e, passive) {
  const st = s(), p = FA.entryParts(st, e), opts = FA.optLabels(st, e);
  return `<div class="meal ${e.status === 'eaten' ? 'eaten' : ''}" style="--tint:${p.tint}" ${passive ? '' : `data-a="editEntry" data-id="${e.id}"`}>${entryArt(e)}
    <div class="txt"><b>${esc(p.title)}</b>${p.sub ? `<div class="sub">${esc(p.sub)}</div>` : ''}${opts.length || (e.people && e.people !== FA.household(st)) ? `<div class="opts">${e.people && e.people !== FA.household(st) ? `👥 ${e.people} Personen ` : ''}${opts.length ? '+ ' + esc(opts.join(', ')) : ''}</div>` : ''}</div>
    ${passive ? '' : `<div class="acts">
      ${e.date && e.date > FA.today() && e.status !== 'eaten' ? '' : e.status === 'eaten' ? `<button class="ibtn" data-a="uneaten" data-id="${e.id}" title="Doch nicht gegessen" style="color:var(--olive)">${ic('check')}</button>` : `<button class="ibtn" data-a="eaten" data-id="${e.id}" title="Als gegessen markieren">${ic('check')}</button>`}
      <button class="ibtn" data-a="move" data-id="${e.id}" title="Verschieben / tauschen">${ic('move')}</button>
      <button class="ibtn" data-a="del" data-id="${e.id}" title="Entfernen">${ic('x')}</button></div>`}
  </div>`;
}

/* ---------- Gerichte ---------- */
function libItems() {
  const st = s(), q = ui.libQ.trim().toLowerCase();
  let list = Object.values(st.dishes).filter(d => d.type === ui.libType && (!q || d.name.toLowerCase().includes(q)));
  const ds = d => FA.daysSince(st, d.id);
  if (ui.libSort === 'long') list.sort((a, b) => (ds(b) ?? 999) - (ds(a) ?? 999));
  if (ui.libSort === 'often') list.sort((a, b) => FA.timesEaten(st, b.id) - FA.timesEaten(st, a.id));
  if (ui.libSort === 'fav') list = list.filter(d => d.fav);
  if (ui.libSort === 'az') list.sort((a, b) => a.name.localeCompare(b.name, 'de'));
  return list;
}
function libGrid() {
  const st = s();
  return libItems().map((d, i) => `<div class="dish" style="animation-delay:${i * 25}ms" data-a="editDish" data-id="${d.id}">
    <button class="heart ${d.fav ? 'on' : ''}" data-a="fav" data-id="${d.id}" aria-label="Favorit">♥</button>
    ${art(d)}<b>${esc(d.name)}</b>
    ${(() => { const p = FA.plannedDays(st, d.id); return p.length ? `<span class="planned-tag">📅 ${p.every(x => x === 'ohne Tag') ? 'diese Woche' : esc(p.filter(x => x !== 'ohne Tag').join(', '))}</span>` : ''; })()}
    <small>${d.type === 'main' ? (d.sides.length ? 'dazu ' + esc(d.sides.map(x => st.dishes[x] && st.dishes[x].name).filter(Boolean).slice(0, 2).join(', ')) + (d.sides.length > 2 ? ' …' : '') : 'ohne feste Beilage') : `${d.base.length + d.optional.length} Zutaten`}<br>
    zuletzt ${FA.fmtSince(FA.daysSince(st, d.id))} · ${FA.timesEaten(st, d.id)}× in 90 Tagen</small>
    <button class="plan-it" data-a="planDish" data-id="${d.id}">Einplanen</button></div>`).join('')
    + `<button class="dish add" data-a="newDish" data-type="${ui.libType}">${ic('plus')} ${ui.libType === 'main' ? 'Neues Gericht' : 'Neue Beilage'}</button>`;
}
function vLib() {
  const st = s(), ms = FA.mains(st);
  const long = ms.map(d => ({ d, n: FA.daysSince(st, d.id) })).sort((a, b) => (b.n ?? 999) - (a.n ?? 999))[0];
  const often = ms.map(d => ({ d, n: FA.timesEaten(st, d.id) })).sort((a, b) => b.n - a.n)[0];
  const favs = ms.filter(d => d.fav);
  const hist = [...st.history].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 8);
  return `
  <div class="page-head"><div><p class="eyebrow">Bibliothek</p><h1 class="display">Gerichte</h1></div>
    <button class="btn primary" data-a="newChoice">${ic('plus')} ${ui.libType === 'main' ? 'Gericht' : 'Beilage'}</button></div>
  <div class="insights">
    <div class="insight"><small>Lange nicht</small><b>${esc(long.d.name)}</b><span>${FA.fmtSince(long.n)}</span></div>
    <div class="insight"><small>Am häufigsten</small><b>${esc(often.d.name)}</b><span>${often.n}× in 90 Tagen</span></div>
    <div class="insight"><small>Favoriten</small><b>${favs.length} Gerichte</b><span>${esc(favs.slice(0, 3).map(d => d.name).join(', '))}</span></div>
  </div>
  <div class="toolbar">
    <div class="seg"><button class="${ui.libType === 'main' ? 'on' : ''}" data-a="libType" data-t="main">Hauptgerichte</button><button class="${ui.libType === 'side' ? 'on' : ''}" data-a="libType" data-t="side">Beilagen</button></div>
    <label class="search">${ic('search')}<input id="lib-q" type="search" placeholder="Suchen …" value="${esc(ui.libQ)}"></label>
    <div class="chips">${[['long', 'Lange nicht'], ['often', 'Häufig'], ['fav', '♥ Favoriten'], ['az', 'A–Z']].map(([k, l]) => `<button class="chip ${ui.libSort === k ? 'on' : ''}" data-a="libSort" data-k="${k}">${l}</button>`).join('')}</div>
  </div>
  <div class="dgrid" id="lib-grid">${libGrid()}</div>
  <div class="section-title"><h2>Zuletzt gegessen</h2><span class="muted" style="font-size:13px">Beilagen werden mitgezählt, das Hauptgericht bleibt das Hauptgericht.</span></div>
  <div class="card" style="padding:6px 16px"><div class="hist">${hist.map(h => {
    const m = h.main && st.dishes[h.main]; const sd = h.sides.map(x => st.dishes[x]).filter(Boolean);
    const title = h.kind === 'leftovers' ? 'Resteessen' : h.kind === 'out' ? 'Auswärts / bestellt' : m ? m.name : (sd[0] ? sd[0].name : '—');
    const sub = m ? (sd.length ? 'dazu ' + FA.joinAnd(sd.map(x => x.name)) : '') : sd.length > 1 ? 'dazu ' + FA.joinAnd(sd.slice(1).map(x => x.name)) : '';
    const a = m ? art(m) : sd[0] ? art(sd[0]) : `<span class="art" style="--tint:#E3DCCF">${h.kind === 'out' ? '🛵' : '🍲'}</span>`;
    return `<div class="hist-row">${a}<span class="d">${FA.wd(h.date)} ${FA.dm(h.date)}</span><div><b>${esc(title)}</b> <span class="s">${esc(sub)}</span></div></div>`;
  }).join('')}</div></div>`;
}

/* ---------- Einkauf ---------- */
const camIcon = '<svg class="i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8h3l1.5-2.5h7L17 8h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/><circle cx="12" cy="13" r="3.5"/></svg>';
const scanBtn = (cls = 'btn') => `<label class="${cls}" style="cursor:pointer">${camIcon} Zettel scannen<input type="file" id="scan-file" accept="image/*" capture="environment" hidden></label>`;
function itemRow(i, P) {
  const src = i.manual ? 'selbst hinzugefügt' : i.sources.join(' · ');
  return `<div class="item ${i.checked ? 'done' : ''}">
    <button class="cbox" data-a="chk" data-k="${esc(i.key)}" aria-label="Abhaken">${ic('check')}</button>
    <div class="txt" data-a="chk" data-k="${esc(i.key)}"><span class="nm">${esc(i.name)}</span>${P.qty && i.qty ? `<span class="qt">${esc(i.qty)}</span>` : ''}
      ${P.src ? `<span class="src">${esc(src)}</span>` : ''}</div>
    ${i.manual ? `<button class="have-btn" data-a="mdel" data-id="${i.id}">Entfernen</button>` : `<button class="have-btn" data-a="have" data-ing="${i.ing}">Haben wir</button>`}
  </div>`;
}
const listGroups = (st, items, P) => FA.listGroups(st, items, P);
function vList() {
  const st = s(), P = FA.listPrefs(st), all = FA.shopping(st);
  const need = all.filter(i => !i.have), have = all.filter(i => i.have);
  const done = need.filter(i => i.checked).length;
  let days = FA.rangeDays(st).filter(d => d >= FA.today()); if (P.days) days = days.slice(0, P.days);
  const shown = P.checked === 'hide' ? need.filter(i => !i.checked) : need;
  const sortDone = its => P.checked === 'end' ? [...its.filter(i => !i.checked), ...its.filter(i => i.checked)] : its;
  return `
  <div class="page-head"><div><p class="eyebrow">${days.length ? `Für ${FA.wd(days[0])} ${FA.dm(days[0])} – ${FA.wd(days[days.length - 1])} ${FA.dm(days[days.length - 1])}` : 'Kein Zeitraum'}${P.days ? ` · nächste ${P.days} Tage` : ''}</p><h1 class="display">Einkauf</h1></div>
    <div class="row-btns list-acts">${scanBtn('btn lime')}<button class="btn ghost" data-a="listPrefs" aria-label="Anpassen"><svg class="i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/></svg><span class="hide-sm">Anpassen</span></button><button class="btn ghost" data-a="share" aria-label="Teilen"><svg class="i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12M7.5 7.5 12 3l4.5 4.5"/><path d="M5 12v7a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-7"/></svg><span class="hide-sm">Teilen</span></button><button class="btn ghost" data-a="print" aria-label="Drucken">${ic('print')}<span class="hide-sm">Drucken</span></button></div></div>
  <section class="card list-head">
    <div class="top"><span class="big-num">${need.length - done}</span><span class="muted">offen · ${done} im Wagen</span><div class="bar" style="flex:1;min-width:120px"><i style="width:${need.length ? Math.round(done / need.length * 100) : 0}%"></i></div>${done ? `<button class="btn sm ghost" data-a="clearDone">Erledigte leeren</button>` : ''}</div>
    <div class="addrow"><div class="inp"><input id="l-add" placeholder="z. B. 2 Gurken" autocomplete="off" enterkeyhint="done"><span class="cat-hint" id="l-cat" hidden></span></div><button class="btn primary" data-a="addItem" aria-label="Hinzufügen">${ic('plus')}</button></div>
    ${(() => { const f = FA.frequentItems(st); return f.length ? `<div class="freq"><span class="muted">Häufig:</span>${f.map(n => `<button class="chip" data-a="addFreq" data-n="${esc(n)}">+ ${esc(n)}</button>`).join('')}</div>` : ''; })()}
  </section>
  <div class="cols">${listGroups(st, shown, P).map(g => `<section class="group"><h3><span class="e">${g.emoji}</span>${esc(g.title)}<span class="n">${g.items.filter(i => !i.checked).length}</span></h3>${sortDone(g.items).map(i => itemRow(i, P)).join('')}</section>`).join('') || '<p class="muted">Nichts zu kaufen. Plane ein paar Abende oder schreib etwas dazu.</p>'}</div>
  ${P.checked === 'hide' && done ? `<p class="hint">${done} abgehakte Artikel ausgeblendet.</p>` : ''}
  ${have.length ? `<section class="have-sec"><p class="eyebrow" style="margin-bottom:6px">Haben wir schon · wird nicht gedruckt</p>${have.map(i => `<div class="item"><div class="txt"><span class="nm">${esc(i.name)}</span>${P.qty && i.qty ? `<span class="qt">${esc(i.qty)}</span>` : ''}</div><button class="have-btn" data-a="have" data-ing="${i.ing}">Doch kaufen</button></div>`).join('')}</section>` : ''}`;
}

/* ---------- Render ---------- */
const VIEWS = { home: vHome, plan: vPlan, lib: vLib, list: vList };
function render(anim) {
  if (!VIEWS[ui.view]) ui.view = 'home';
  const m = document.getElementById('main');
  m.innerHTML = VIEWS[ui.view]();
  if (anim) { m.classList.remove('enter'); void m.offsetWidth; m.classList.add('enter'); window.scrollTo({ top: 0 }); }
  renderNav();
  if (ui.sheet && ui.sheet.t === 'compose') renderSheet();
}

/* ---------- Sheets ---------- */
function openCompose(date, opt = {}) {
  const st = s();
  const e = opt.entryId ? st.plan.find(x => x.id === opt.entryId) : (date ? FA.entryOn(st, date) : null);
  ui.sheet = { t: 'compose', date: e ? e.date : date, entryId: e ? e.id : null, kind: e ? e.kind : 'dish',
    main: e ? (e.kind === 'dish' ? (e.main || '__none') : null) : null, sides: e ? [...e.sides] : [], opts: e ? [...e.opts] : [], note: e ? e.note : '', people: e ? e.people || null : null, filter: 'sugg', q: '' };
  if (opt.preset) pickMain(opt.preset);
  renderSheet(true);
}
function pickMain(id) {
  const c = ui.sheet, d = s().dishes[id];
  c.kind = 'dish';
  if (c.main === id) return;
  c.main = id;
  c.sides = d && d.defaultSide ? [d.defaultSide] : [];
  c.opts = [];
}
function composeGrid() {
  const st = s(), c = ui.sheet, q = c.q.trim().toLowerCase();
  let list;
  if (q) list = FA.mains(st).filter(d => d.name.toLowerCase().includes(q));
  else if (c.filter === 'fav') list = FA.mains(st).filter(d => d.fav);
  else if (c.filter === 'all') list = FA.mains(st).sort((a, b) => a.name.localeCompare(b.name, 'de'));
  else { list = FA.suggestions(st, 8); if (c.main && c.main !== '__none' && !list.some(d => d.id === c.main)) list.unshift(st.dishes[c.main]); }
  return list.map(d => `<button class="tile ${c.main === d.id ? 'on' : ''}" data-a="cPick" data-id="${d.id}">${art(d)}${esc(d.name)}<small>${FA.fmtSince(FA.daysSince(st, d.id))}</small></button>`).join('')
    || `<p class="muted" style="grid-column:1/-1">Nichts gefunden. <button class="link" data-a="newDish" data-type="main">„${esc(c.q)}“ als neues Gericht anlegen</button></p>`;
}
const SHEETS = {
  newChoice() {
    const t = ui.libType, side = t === 'side';
    const opt = (inner, sub) => `<span class="nc-t"><b>${inner}</b><small>${sub}</small></span>`;
    return {
      head: `<div style="flex:1"><p class="eyebrow">Neu</p><h3>${side ? 'Beilage' : 'Gericht'} anlegen</h3></div><button class="ibtn" data-a="close" aria-label="Schließen">${ic('x')}</button>`,
      body: `<div class="nc-list">
        <button class="nc" data-a="newDish" data-type="${t}">${ic('edit')}${opt('Selbst eintragen', 'Name und Zutaten eingeben')}</button>
        <label class="nc">${camIcon}${opt('Rezept fotografieren', 'Foto oder Screenshot – die KI liest die Zutaten')}<input type="file" id="recipe-file" accept="image/*" hidden></label>
        <button class="nc" data-a="newDish" data-type="${t}" data-ai="1">${ic('spark')}${opt('Beschreiben', side ? 'z. B. „Bratkartoffeln“' : 'z. B. „Chili con Carne für 4“')}</button></div>`,
    };
  },
  compose() {
    const st = s(), c = ui.sheet;
    const m = c.main && c.main !== '__none' ? st.dishes[c.main] : null;
    const isDish = c.kind === 'dish' && c.main;
    const allSides = FA.sides(st);
    const rec = m ? m.sides : [];
    const sideList = [...allSides.filter(x => rec.includes(x.id)), ...allSides.filter(x => !rec.includes(x.id))];
    const optSrc = [m, ...c.sides.map(id => st.dishes[id])].filter(Boolean).filter(d => d.optional.length);
    const tmp = { kind: c.kind, main: m ? m.id : null, sides: c.sides, opts: c.opts, note: c.note };
    const p = (c.kind !== 'dish' || m || c.sides.length) ? FA.entryParts(st, tmp) : null;
    const title = c.date ? `${FA.dayName(c.date)}${FA.rel(c.date) ? '' : ''}` : 'Ohne Tag';
    return {
      head: `<div style="flex:1"><p class="eyebrow">${c.date ? FA.wdLong(c.date) + ', ' + FA.dLong(c.date) : 'ohne festen Tag'}</p><h3>${c.entryId ? 'Abendessen ändern' : 'Was gibt\'s ' + (c.date ? (FA.rel(c.date) ? FA.rel(c.date).toLowerCase() : 'am ' + FA.wdLong(c.date)) : 'demnächst') + '?'}</h3></div><button class="ibtn" data-a="close" aria-label="Schließen">${ic('x')}</button>`,
      body: `
        <div class="specials">
          <button class="tile ${c.kind === 'leftovers' ? 'on' : ''}" data-a="cKind" data-k="leftovers"><span class="e">🍲</span>Reste</button>
          <button class="tile ${c.kind === 'out' ? 'on' : ''}" data-a="cKind" data-k="out"><span class="e">🛵</span>Auswärts</button>
          <button class="tile ${c.main === '__none' && c.kind === 'dish' ? 'on' : ''}" data-a="cPick" data-id="__none"><span class="e">🥗</span>Nur Beilagen</button>
        </div>
        ${c.kind === 'out' ? `<div class="c-h">Was genau? <small>optional</small></div><input class="note-in" id="c-note" placeholder="z. B. Pizza bestellen" value="${esc(c.note)}">
          <div class="chips">${['Pizza bestellen', 'Döner', 'Restaurant', 'Bei Oma'].map(n => `<button class="chip" data-a="cNote" data-n="${n}">${n}</button>`).join('')}</div>` : ''}
        ${c.kind === 'leftovers' ? `<p class="muted" style="margin:14px 2px 0">Resteessen landet nicht auf der Einkaufsliste.</p>` : ''}
        <div class="c-h">Hauptgericht</div>
        <label class="search" style="max-width:none">${ic('search')}<input id="c-q" type="search" placeholder="Gericht suchen …" value="${esc(c.q)}" autocomplete="off"></label>
        <div class="c-filters">${[['sugg', 'Vorschläge'], ['fav', '♥ Favoriten'], ['all', 'Alle']].map(([k, l]) => `<button class="chip ${c.filter === k ? 'on' : ''}" data-a="cFilter" data-f="${k}">${l}</button>`).join('')}</div>
        <div class="c-grid" id="c-grid">${composeGrid()}</div>
        ${c.kind === 'dish' && c.main ? `
        <div class="c-h" id="c-sides">Beilagen <small>${m ? (rec.length ? 'umrandet = passt dazu' : 'keine hinterlegt') : 'mindestens eine wählen'}</small></div>
        <div class="chips">
          ${m ? `<button class="chip ${!c.sides.length ? 'on' : ''}" data-a="cNoSide">Ohne Beilage</button>` : ''}
          ${sideList.map(x => `<button class="chip ${c.sides.includes(x.id) ? 'on' : ''} ${rec.includes(x.id) ? 'rec' : ''}" data-a="cSide" data-id="${x.id}"><span class="emo">${x.emoji}</span>${esc(x.name)}${m && m.defaultSide === x.id ? ' <small>★</small>' : ''}</button>`).join('')}
          <button class="chip" data-a="cNewSide" style="color:var(--accent)">${ic('plus')} Neue Beilage</button>
        </div>
        ${optSrc.length ? `<div class="c-h">Extras <small>nur Ausgewähltes kommt auf die Liste</small></div>
          ${optSrc.map(d => `<div style="margin-bottom:10px">${optSrc.length > 1 ? `<div class="muted" style="font-size:13px;margin:0 0 6px">${d.emoji} ${esc(d.name)}</div>` : ''}<div class="chips">${d.optional.map(l => { const k = d.id + ':' + l.ing; return `<button class="chip ${c.opts.includes(k) ? 'on' : ''}" data-a="cOpt" data-k="${k}">${esc(st.ings[l.ing].name)}</button>`; }).join('')}</div></div>`).join('')}` : ''}` : ''}
        ${c.kind === 'dish' && c.main ? `<div class="c-h">Personen <small>Mengen werden automatisch angepasst</small></div>
          <div style="display:flex;align-items:center;gap:10px"><span class="stepper"><button data-a="cPeople" data-n="-1" aria-label="weniger">−</button><span>${c.people || FA.household(st)} Pers.</span><button data-a="cPeople" data-n="1" aria-label="mehr">+</button></span>${c.people && c.people !== FA.household(st) ? `<button class="link" data-a="cPeople" data-n="0">zurück auf ${FA.household(st)}</button>` : ''}</div>` : ''}
      `,
      foot: `<div class="sum">${p ? `<b>${esc(p.title)}</b>${esc(p.sub)}${c.people && c.people !== FA.household(st) ? ` · ${c.people} Pers.` : ''}` : 'Noch nichts ausgewählt'}</div>
        ${c.entryId ? `<button class="btn ghost" data-a="del" data-id="${c.entryId}">Entfernen</button>` : ''}
        <button class="btn primary" data-a="cSave" ${p ? '' : 'disabled style="opacity:.5"'}>${ic('check')} Übernehmen</button>`,
    };
  },
  newside() {
    return {
      head: `<button class="ibtn" data-a="cBack" aria-label="Zurück">←</button><div style="flex:1"><p class="eyebrow">Neue Beilage</p><h3>Beilage anlegen</h3></div>`,
      body: `<div id="df"></div>`,
      mount(body) {
        FA.mountDishForm(body.querySelector('#df'), s(), null, { type: 'side', lockType: true, name: ui.sheet.newName || '',
          onCancel: () => { ui.sheet = ui.sheet.back; renderSheet(); },
          onSave: d => { const back = ui.sheet.back; back.sides.push(d.id); ui.sheet = back; S.save(); FA.toast(`„${d.name}“ angelegt und ausgewählt`); renderSheet(); render(); } });
      },
    };
  },
  dish() {
    const c = ui.sheet, d = c.id ? s().dishes[c.id] : (c.draft || null);
    return {
      head: `<div style="flex:1"><p class="eyebrow">${c.draft ? 'Aus Foto erkannt' : d ? (d.type === 'main' ? 'Hauptgericht' : 'Beilage') : 'Neu'}</p><h3>${d ? esc(d.name) : (c.type === 'side' ? 'Neue Beilage' : 'Neues Gericht')}</h3></div><button class="ibtn" data-a="close" aria-label="Schließen">${ic('x')}</button>`,
      body: `${c.draft ? `<div class="df-ai-msg ${c.simulated ? 'miss' : 'ok'}" style="margin:0 0 14px">${c.simulated ? '<b>Simulation:</b> Das Foto wird noch nicht wirklich ausgewertet – hier ein Beispielrezept.' : 'Rezept erkannt.'} Bitte prüfen und ergänzen. Gespeichert wird erst mit „Speichern“.</div>` : ''}${d && !c.draft ? `<div style="display:flex;align-items:center;gap:10px;margin:0 0 14px"><p class="muted" style="margin:0;font-size:14px;flex:1">Zuletzt gegessen ${FA.fmtSince(FA.daysSince(s(), d.id))} · ${FA.timesEaten(s(), d.id)}× in 90 Tagen</p>${d.type === 'main' ? `<button class="btn sm primary" data-a="planDish" data-id="${d.id}">Einplanen</button>` : ''}</div>` : ''}<div id="df"></div>`,
      mount(body) {
        FA.mountDishForm(body.querySelector('#df'), s(), d, { type: c.type, focus: c.ai ? 'ai' : 'name', hideAi: !!c.id,
          onCancel: closeSheet,
          onDelete: c.draft ? undefined : id => { const sn = snap(); FA.deleteDish(s(), id); closeSheet(); commit(); FA.toast('Gericht gelöscht', () => restore(sn)); },
          onSave: x => { closeSheet(); commit(); FA.toast(`„${x.name}“ gespeichert`); } });
      },
    };
  },
  listprefs() {
    const P = FA.listPrefs(s());
    const seg = (k, opts) => `<div class="seg">${opts.map(([v, l]) => `<button class="${String(P[k]) === String(v) ? 'on' : ''}" data-a="lp" data-k="${k}" data-v="${v}">${l}</button>`).join('')}</div>`;
    const tog = k => seg(k, [['true', 'An'], ['false', 'Aus']]);
    const row = (t, sub, ctl) => `<div class="settings-row"><div><b>${t}</b>${sub ? `<div class="muted">${sub}</div>` : ''}</div>${ctl}</div>`;
    return {
      head: `<div style="flex:1"><p class="eyebrow">Einkaufsliste</p><h3>Anpassen</h3></div><button class="ibtn" data-a="close" aria-label="Schließen">${ic('x')}</button>`,
      body: row('Gruppieren', 'Wie die Liste sortiert ist', seg('group', [['cat', 'Regal'], ['dish', 'Gericht'], ['az', 'A–Z']]))
        + row('Einkaufen für', 'Praktisch, wenn ihr zweimal pro Woche einkauft', seg('days', [[0, 'Ganzer Plan'], [3, '3 Tage'], [5, '5 Tage']]))
        + row('Abgehakte', '', seg('checked', [['stay', 'Bleiben'], ['end', 'Ans Ende'], ['hide', 'Ausblenden']]))
        + row('Mengen anzeigen', '', tog('qty'))
        + row('„Wofür“ anzeigen', 'Welches Gericht den Artikel braucht', tog('src'))
        + row('Ideen ohne festen Tag mitkaufen', '', tog('flex'))
        + `<div class="c-h" style="margin-top:22px">Druck</div>`
        + row('Spalten', '', seg('pcols', [[1, '1'], [2, '2']]))
        + row('Leerzeilen zum Ergänzen', 'Platz für Handgeschriebenes', seg('pblank', [[4, '4'], [8, '8'], [12, '12']]))
        + row('Schriftgröße', 'Automatisch: alles passt auf eine Seite', seg('psize', [['auto', 'Auto'], ['normal', 'Normal'], ['compact', 'Kompakt']]))
        + row('Essensplan oben drucken', '', tog('pplan'))
        + `<div style="margin-top:18px"><button class="btn primary" data-a="print">${ic('print')} Jetzt drucken</button></div>`,
    };
  },
  scan() {
    const c = ui.sheet;
    const head = `<div style="flex:1"><p class="eyebrow">Einkaufszettel</p><h3>${c.state === 'review' ? 'Zettel erkannt' : 'Zettel wird gelesen …'}</h3></div><button class="ibtn" data-a="close" aria-label="Schließen">${ic('x')}</button>`;
    if (c.state === 'loading') return { head, body: `<p class="muted">Einen Moment – die Handschrift wird erkannt.</p><div class="bar"><i style="width:60%;animation:enter 1s infinite alternate"></i></div>` };
    if (c.state === 'error') return { head, body: `<p>${esc(c.error)}</p><p class="muted">Tipp: Zettel flach hinlegen, gutes Licht, ganzes Blatt im Bild.</p>`, foot: `<span class="sum"></span>${scanBtn('btn primary')}` };
    const n = c.rows.filter(r => r.on).length + c.ticks.filter(t => t.on).length;
    return { head,
      body: `${c.simulated ? `<div class="df-ai-msg miss" style="margin:0 0 12px"><b>Simulation:</b> Das Foto wird noch nicht wirklich ausgewertet. Die Einträge unten sind Beispiele – mit echter KI stünde hier, was auf dem Zettel ergänzt wurde.</div>` : ''}
        <div style="display:flex;gap:12px;align-items:center;margin-bottom:6px"><img src="${c.image}" alt="Foto des Zettels" style="width:64px;height:84px;object-fit:cover;border-radius:10px;border:1px solid var(--line)"><p class="muted" style="margin:0;font-size:14px">Prüf kurz die Einträge. Gespeichert wird erst mit „Übernehmen“. Namen kannst du antippen und ändern.</p></div>
        <div class="c-h">Neu auf die Liste</div>
        ${c.rows.map((r, i) => `<div class="item" style="background:var(--surface-2);margin-bottom:5px;${r.status === 'dupe' ? 'opacity:.6' : ''}">
          <button class="cbox" style="${r.on ? 'background:var(--lime-line);border-color:var(--lime-line);color:#fff' : ''}" data-a="scanToggle" data-i="${i}" aria-label="Auswählen">${ic('check')}</button>
          <div class="txt"><input class="scan-name" data-i="${i}" value="${esc(r.name)}" style="width:100%;border:0;background:transparent;font:inherit;font-weight:700;font-size:16px;color:inherit;outline:none;padding:0">
          <span class="src">${r.status === 'dupe' ? 'steht schon auf der Liste – wird übersprungen' : r.status === 'unsure' ? 'unsicher erkannt – bitte prüfen' : FA.CATS.find(x => x.id === FA.categorize(r.name, s())).name}</span></div></div>`).join('') || '<p class="muted">Keine neuen Einträge gefunden.</p>'}
        ${c.ticks.length ? `<div class="c-h">Auf dem Papier abgehakt</div>${c.ticks.map((t, i) => `<div class="item" style="background:var(--surface-2);margin-bottom:5px"><button class="cbox" style="${t.on ? 'background:var(--lime-line);border-color:var(--lime-line);color:#fff' : ''}" data-a="scanTick" data-i="${i}">${ic('check')}</button><div class="txt"><span class="nm">${esc(t.name)}</span><span class="src">als erledigt markieren</span></div></div>`).join('')}` : ''}`,
      foot: `<button class="btn ghost" data-a="close">Verwerfen</button><span class="sum"></span><button class="btn primary" data-a="scanApply" ${n ? '' : 'disabled style="opacity:.5"'}>${n} übernehmen</button>` };
  },
  settings() {
    return {
      head: `<div style="flex:1"><p class="eyebrow">Einstellungen</p><h3>Darstellung &amp; Daten</h3></div><button class="ibtn" data-a="close">${ic('x')}</button>`,
      body: `<div class="settings-row"><div><b>Haushalt</b><div class="muted">Für so viele Personen sind eure Gerichte gedacht</div></div><span class="stepper"><button data-a="household" data-n="-1" aria-label="weniger">−</button><span>${FA.household(s())} Pers.</span><button data-a="household" data-n="1" aria-label="mehr">+</button></span></div>
        <div class="settings-row"><div><b>Farbwelt</b><div class="muted">Limette · Zitrus · Lavendel</div></div>
          <div class="swatches">${[['a', '#D4FF3A'], ['b', '#FFE45C'], ['c', '#C9C2FF']].map(([k, c]) => `<button class="swatch ${TH.palette === k ? 'on' : ''}" style="background:${c}" data-a="palette" data-p="${k}" aria-label="Farbwelt ${k}"></button>`).join('')}</div></div>
        <div class="settings-row"><div><b>Datensicherung</b><div class="muted">Alle Gerichte, Pläne und die Liste als Datei sichern</div></div><button class="btn sm" data-a="exportData">Exportieren</button></div>
        <div class="settings-row"><div><b>Sicherung laden</b><div class="muted">Ersetzt die aktuellen Daten durch eine Sicherungsdatei</div></div><label class="btn sm ghost" style="cursor:pointer">Importieren<input type="file" id="imp-file" accept="application/json,.json" hidden></label></div>
        <div class="settings-row"><div><b>Neu starten</b><div class="muted">Plan, Verlauf und Liste leeren – Gerichte bleiben</div></div><button class="btn sm ghost" data-a="startFresh">Leeren</button></div>
        <div class="settings-row"><div><b>Beispieldaten</b><div class="muted">Alles verwerfen und Beispieldaten neu laden</div></div><button class="btn sm ghost" data-a="reset">Zurücksetzen</button></div>
        <p class="sim-note" style="margin-top:6px">Version ${APP_VERSION}${navigator.standalone ? ' · installiert' : ''}</p>${window.SYNC ? SYNC.settingsHtml() : '<p class="sim-note">Daten liegen nur lokal in diesem Browser. KI-Funktionen sind simuliert und als „Simulation“ gekennzeichnet.</p>'}`,
    };
  },
};
function renderSheet(open) {
  const root = document.getElementById('sheet');
  if (!ui.sheet) return;
  if (open || !root.querySelector('.sheet')) {
    root.innerHTML = `<div class="backdrop" data-a="close"></div><div class="sheet" role="dialog" aria-modal="true"><div class="grab"></div><div class="sheet-head"></div><div class="sheet-body"></div><div class="sheet-foot"></div></div>`;
    root.getBoundingClientRect();
    requestAnimationFrame(() => root.classList.add('open'));
    document.body.classList.add('locked');
  }
  const r = SHEETS[ui.sheet.t]();
  const body = root.querySelector('.sheet-body');
  const top = ui.lastT === ui.sheet.t ? body.scrollTop : 0;
  const active = document.activeElement && document.activeElement.id;
  root.querySelector('.sheet-head').innerHTML = r.head;
  body.innerHTML = r.body;
  const foot = root.querySelector('.sheet-foot');
  foot.innerHTML = r.foot || ''; foot.hidden = !r.foot;
  if (r.mount) r.mount(body);
  body.scrollTop = top;
  if (active === 'c-q' || active === 'c-note') { const el = document.getElementById(active); if (el) { el.focus(); el.setSelectionRange(el.value.length, el.value.length); } }
  ui.lastT = ui.sheet.t;
}
function closeSheet() {
  ui.sheet = null; ui.lastT = null;
  const root = document.getElementById('sheet');
  root.classList.remove('open');
  document.body.classList.remove('locked');
  setTimeout(() => { if (!ui.sheet) root.innerHTML = ''; }, 380);
}

/* ---------- Aktionen ---------- */
const A = {
  go: d => { ui.view = d.v; ui.moving = null; history.replaceState(null, '', '#' + d.v); render(true); },
  compose: d => openCompose(d.date || null),
  editEntry: d => openCompose(null, { entryId: d.id }),
  quick: d => { const sn = snap(), x = s().dishes[d.id]; FA.setDay(s(), d.date, { kind: 'dish', main: x.id, sides: x.defaultSide ? [x.defaultSide] : [], opts: [], note: '' }); commit(); FA.toast(`${FA.dayName(d.date)}: ${x.name}${x.defaultSide ? ' mit ' + s().dishes[x.defaultSide].name : ''}`, () => restore(sn)); },
  special: d => { const sn = snap(); FA.setDay(s(), d.date, { kind: d.k, main: null, sides: [], opts: [], note: d.k === 'out' ? '' : '' }); commit(); FA.toast(`${FA.dayName(d.date)}: ${d.k === 'out' ? 'Auswärts' : 'Resteessen'}`, () => restore(sn)); },
  eaten: d => { const sn = snap(); FA.markEaten(s(), d.id); commit(); FA.toast('Als gegessen gespeichert – fließt in die Historie ein', () => restore(sn)); },
  uneaten: d => { FA.unmarkEaten(s(), d.id); commit(); },
  carry: d => { const sn = snap(); const to = d.to === 'next' ? FA.nextFreeDay(s(), FA.today()) : null; FA.moveEntry(s(), d.id, to); commit(); FA.toast(to ? `Verschoben auf ${FA.dayName(to)}` : 'In die Ideenablage gelegt', () => restore(sn)); },
  move: d => { ui.moving = d.id; if (ui.view !== 'plan') { ui.view = 'plan'; render(true); } else render(); },
  moveTo: d => { if (!ui.moving) return; const sn = snap(); FA.moveEntry(s(), ui.moving, d.date || null); ui.moving = null; commit(); FA.toast(d.date ? `Auf ${FA.dayName(d.date)} gelegt` : 'Ohne festen Tag abgelegt', () => restore(sn)); },
  moveCancel: () => { ui.moving = null; render(); },
  del: d => { const sn = snap(); FA.removeEntry(s(), d.id); if (ui.sheet) closeSheet(); commit(); FA.toast('Entfernt', () => restore(sn)); },
  rangeStart: d => { s().range.start = d.d; commit(); },
  rangeLen: d => { s().range.days = Math.max(2, Math.min(14, s().range.days + +d.n)); commit(); },
  planDish: d => { const st = s(); const day = FA.freeDays(st)[0] || FA.nextFreeDay(st, FA.today()); openCompose(day, { preset: d.id }); },
  libType: d => { ui.libType = d.t; render(); },
  libSort: d => { ui.libSort = d.k; render(); },
  fav: d => { const x = s().dishes[d.id]; x.fav = !x.fav; commit(); },
  editDish: d => { ui.sheet = { t: 'dish', id: d.id }; renderSheet(true); },
  newChoice: () => { ui.sheet = { t: 'newChoice' }; renderSheet(true); },
  newDish: d => { ui.sheet = { t: 'dish', id: null, type: d.type || 'main', ai: !!d.ai }; renderSheet(true); },
  chk: d => { FA.toggleCheck(s(), d.k); commit(); },
  have: d => { FA.toggleHave(s(), d.ing); commit(); },
  mdel: d => { const sn = snap(); FA.removeManual(s(), d.id); commit(); FA.toast('Entfernt', () => restore(sn)); },
  addItem: () => addItem(),
  clearDone: () => { const sn = snap(); FA.clearChecked(s()); commit(); FA.toast('Abgehakte zurückgesetzt', () => restore(sn)); },
  print: () => { const r = FA.print(s()); S.save(); if (r && !r.fits) FA.toast('Sehr lange Liste – passt auch verkleinert nicht ganz auf eine Seite.'); },
  listPrefs: () => { ui.sheet = { t: 'listprefs' }; renderSheet(true); },
  lp: d => { const st = s(); const v = d.v === 'true' ? true : d.v === 'false' ? false : /^\d+$/.test(d.v) ? +d.v : d.v; st.list.prefs = Object.assign({}, st.list.prefs, { [d.k]: v }); S.save(); render(); renderSheet(); },
  scanToggle: d => { const r = ui.sheet.rows[+d.i]; r.on = !r.on; renderSheet(); },
  scanTick: d => { const t = ui.sheet.ticks[+d.i]; t.on = !t.on; renderSheet(); },
  scanApply: () => {
    const st = s(), c = ui.sheet, sn = snap();
    const added = c.rows.filter(r => r.on && r.name.trim()).map(r => FA.addManual(st, r.name.trim())).filter(Boolean).map(r => r.m.name);
    c.ticks.filter(t => t.on).forEach(t => { st.list.checked[t.key] = true; });
    closeSheet(); commit();
    FA.toast(`${added.length} ergänzt${c.ticks.some(t => t.on) ? ', Abgehaktes übernommen' : ''}`, () => restore(sn));
  },
  close: () => closeSheet(),
  settings: () => { ui.sheet = { t: 'settings' }; renderSheet(true); },
  exportData: () => {
    const blob = new Blob([JSON.stringify(s(), null, 2)], { type: 'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `was-essen-wir-sicherung-${FA.today()}.json`;
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    FA.toast('Sicherung heruntergeladen');
  },
  startFresh: () => {
    if (!confirm('Plan, Verlauf und Einkaufsliste leeren? Deine Gerichte und Beilagen bleiben erhalten.')) return;
    const sn = snap(), st = s(); st.plan = []; st.history = []; st.list = { checked: {}, have: {}, manual: [] }; st.range = { start: FA.today(), days: 7 };
    closeSheet(); commit(); FA.toast('Geleert', () => restore(sn));
  },
  palette: d => { TH.setPalette(d.p); renderSheet(); },
  reset: () => { if (confirm('Alle Änderungen verwerfen und Beispieldaten neu laden?')) { S.reset(); closeSheet(); render(true); } },
  // Composer
  cPick: d => { if (d.id === '__none') { const c = ui.sheet; c.kind = 'dish'; c.main = '__none'; c.opts = []; } else pickMain(d.id); renderSheet(); scrollToSides(); },
  cKind: d => { const c = ui.sheet; c.kind = c.kind === d.k ? 'dish' : d.k; if (c.kind !== 'dish') { c.main = null; c.sides = []; c.opts = []; } renderSheet(); },
  cNote: d => { ui.sheet.note = d.n; renderSheet(); },
  cFilter: d => { ui.sheet.filter = d.f; ui.sheet.q = ''; renderSheet(); },
  cSide: d => { const c = ui.sheet; c.sides = c.sides.includes(d.id) ? c.sides.filter(x => x !== d.id) : [...c.sides, d.id]; c.opts = c.opts.filter(o => { const k = o.split(':')[0]; return k === c.main || c.sides.includes(k); }); renderSheet(); },
  cNoSide: () => { const c = ui.sheet; c.sides = []; c.opts = c.opts.filter(o => o.split(':')[0] === c.main); renderSheet(); },
  cOpt: d => { const c = ui.sheet; c.opts = c.opts.includes(d.k) ? c.opts.filter(x => x !== d.k) : [...c.opts, d.k]; renderSheet(); },
  cNewSide: () => { ui.sheet = { t: 'newside', back: ui.sheet }; renderSheet(); },
  cBack: () => { ui.sheet = ui.sheet.back; renderSheet(); },
  cPeople: d => { const c = ui.sheet, hh = FA.household(s()); c.people = +d.n === 0 ? null : Math.max(1, Math.min(20, (c.people || hh) + +d.n)); if (c.people === hh) c.people = null; renderSheet(); },
  addFreq: d => { const sn = snap(); FA.addManual(s(), d.n); commit(); FA.toast(`+ ${d.n}`, () => restore(sn)); },
  share: async () => {
    const text = FA.shareText(s());
    try {
      if (navigator.share) { await navigator.share({ title: 'Einkaufsliste', text }); return; }
      await navigator.clipboard.writeText(text); FA.toast('Liste kopiert – jetzt in WhatsApp o. Ä. einfügen');
    } catch (e) { if (e && e.name !== 'AbortError') FA.toast('Teilen nicht möglich'); }
  },
  household: d => { const st = s(); st.prefs.people = Math.max(1, Math.min(12, FA.household(st) + +d.n)); S.save(); render(); renderSheet(); },
  cSave: () => {
    const st = s(), c = ui.sheet;
    const n = document.getElementById('c-note'); if (n) c.note = n.value.trim();
    let data;
    if (c.kind === 'dish') {
      if (!c.main || (c.main === '__none' && !c.sides.length)) { FA.toast('Bitte wähle ein Gericht oder eine Beilage'); return; }
      data = { kind: 'dish', main: c.main === '__none' ? null : c.main, sides: c.sides, opts: c.opts, note: '', people: c.people && c.people !== FA.household(st) ? c.people : null };
    } else data = { kind: c.kind, main: null, sides: [], opts: [], note: c.note, people: null };
    const sn = snap();
    if (c.entryId) Object.assign(st.plan.find(e => e.id === c.entryId), data);
    else if (c.date) FA.setDay(st, c.date, data);
    else st.plan.push(Object.assign({ id: FA.uid(), date: null, status: 'planned' }, data));
    const p = FA.entryParts(st, data);
    closeSheet(); commit();
    FA.toast(`${c.date ? FA.dayName(c.date) : 'Ohne Tag'}: ${p.title}`, () => restore(sn));
  },
};
function scrollToSides() {
  if (innerWidth > 899) return;
  const el = document.getElementById('c-sides'), body = document.querySelector('.sheet-body');
  if (el && body) body.scrollTo({ top: el.offsetTop - 90, behavior: 'smooth' });
}
async function runScan(file) {
  ui.sheet = { t: 'scan', state: 'loading' }; renderSheet(true);
  try {
    const st = s(), r = await FA.scanList(st, file);
    const list = FA.shopping(st), names = list.map(i => i.name.toLowerCase());
    const isDupe = n => { const x = n.trim().toLowerCase(); return names.some(m => m === x || m.includes(x) || x.includes(m)); };
    if (!ui.sheet || ui.sheet.t !== 'scan') return;
    Object.assign(ui.sheet, { state: 'review', simulated: r.simulated, image: r.image,
      rows: (r.items || []).map(it => { const dupe = isDupe(it.name); return { name: it.name, status: dupe ? 'dupe' : it.sure === false ? 'unsure' : 'new', on: !dupe && it.sure !== false }; }),
      ticks: (r.checked || []).map(n => list.find(i => i.name.toLowerCase() === String(n).toLowerCase() && !i.checked)).filter(Boolean).map(i => ({ name: i.name, key: i.key, on: true })) });
  } catch (e) { if (ui.sheet) Object.assign(ui.sheet, { state: 'error', error: e.message }); }
  renderSheet();
}
async function runRecipe(file) {
  FA.toast('Rezept wird gelesen …');
  try {
    const r = await FA.recipeFromImage(s(), file);
    ui.sheet = { t: 'dish', id: null, type: r.type || 'main', draft: FA.draftFromRecipe(s(), r), simulated: r.simulated }; renderSheet(true);
  } catch (e) { FA.toast(e.message); }
}
function addItem() {
  const el = document.getElementById('l-add'); if (!el) return;
  const v = el.value.trim(); if (!v) { el.focus(); return; }
  const sn = snap(), r = FA.addManual(s(), v); if (!r) return;
  el.value = ''; commit();
  const cat = FA.CATS.find(c => c.id === r.m.cat);
  FA.toast(r.merged ? `„${r.into}“ stand schon drauf – ${r.m.qty ? 'Menge ergänzt' : 'nicht doppelt aufgeschrieben'}` : `„${r.m.name}“ ${r.m.qty ? r.m.qty + ' ' : ''}→ ${cat.emoji} ${cat.name}`, () => restore(sn));
  const n = document.getElementById('l-add'); n && n.focus();
}

document.addEventListener('click', ev => {
  const el = ev.target.closest('[data-a]');
  if (!el || el.disabled) return;
  if (el.closest('.df') && !el.closest('#df')) return;
  const f = A[el.dataset.a];
  if (f) { ev.preventDefault(); ev.stopPropagation(); f(el.dataset, el); }
});
document.addEventListener('input', ev => {
  const t = ev.target;
  if (t.id === 'lib-q') { ui.libQ = t.value; document.getElementById('lib-grid').innerHTML = libGrid(); }
  if (t.id === 'c-q') { ui.sheet.q = t.value; document.getElementById('c-grid').innerHTML = composeGrid(); }
  if (t.id === 'c-note') ui.sheet.note = t.value;
  if (t.id === 'l-add') { const h = document.getElementById('l-cat'); h.hidden = !t.value.trim(); if (t.value.trim()) { const c = FA.CATS.find(x => x.id === FA.guessCat(s(), t.value)); h.textContent = c.emoji + ' ' + c.name; } }
});
document.addEventListener('change', ev => {
  if (ev.target.id === 'r-date' && ev.target.value) { s().range.start = ev.target.value; commit(); }
  if (ev.target.id === 'scan-file' && ev.target.files[0]) runScan(ev.target.files[0]);
  if (ev.target.id === 'recipe-file' && ev.target.files[0]) runRecipe(ev.target.files[0]);
  if (ev.target.classList && ev.target.classList.contains('scan-name')) { const r = ui.sheet.rows[+ev.target.dataset.i]; r.name = ev.target.value; }
  if (ev.target.id === 'imp-file' && ev.target.files[0]) {
    const r = new FileReader();
    r.onload = () => {
      try {
        const d = JSON.parse(r.result);
        if (!d || !d.dishes || !d.ings || !Array.isArray(d.plan)) throw new Error('Format');
        if (!confirm('Aktuelle Daten durch die Sicherung ersetzen?')) return;
        const sn = snap(); d.v = FA.VERSION; restore(d); closeSheet(); FA.toast('Sicherung geladen', () => restore(sn));
      } catch (e) { FA.toast('Diese Datei ist keine gültige Sicherung.'); }
    };
    r.readAsText(ev.target.files[0]);
  }
});
document.addEventListener('keydown', ev => {
  if (ev.key === 'Enter' && ev.target.id === 'l-add') { ev.preventDefault(); addItem(); }
  if (ev.key === 'Escape') { if (ui.sheet) closeSheet(); else if (ui.moving) A.moveCancel(); }
});
window.addEventListener('hashchange', () => { const v = location.hash.slice(1); if (VIEWS[v] && v !== ui.view) { ui.view = v; render(true); } });
window.APP = { S, render: () => { render(); if (ui.sheet && ui.sheet.t === 'settings') renderSheet(); }, closeSheet: () => ui.sheet && closeSheet() };
render(true);
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => {});
})();

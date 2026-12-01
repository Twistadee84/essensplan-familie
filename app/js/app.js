(() => {
'use strict';
const APP_VERSION = '1.9';
const S = FA.store('familie');  /* Speicher-Adapter: aktuell lokal im Browser, später Supabase */
const TH = {
  get palette() { return (S.state.prefs.app || {}).palette || 'a'; },
  setPalette(p) { S.state.prefs.app = Object.assign({}, S.state.prefs.app, { palette: p }); S.save(); applyTheme(); },
};
/* Hell/Dunkel gilt nur für dieses Gerät (localStorage), nicht für den ganzen Haushalt */
const MODE_KEY = 'was-essen-wir:mode';
const getMode = () => { try { return localStorage.getItem(MODE_KEY) || 'light'; } catch (e) { return 'light'; } };
const darkMQ = matchMedia('(prefers-color-scheme: dark)');
function applyTheme() {
  const m = getMode(), dark = m === 'dark' || (m === 'auto' && darkMQ.matches), root = document.documentElement;
  root.dataset.theme = dark ? 'dark' : 'light'; root.dataset.palette = TH.palette;
  const tc = document.querySelector('meta[name=theme-color]'); if (tc) tc.content = dark ? '#111410' : '#FAFBF8';
}
darkMQ.addEventListener && darkMQ.addEventListener('change', applyTheme);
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
  trash: '<path d="M4.5 7h15M10 11v6M14 11v6M6.5 7l1 12a1.5 1.5 0 0 0 1.5 1.4h6a1.5 1.5 0 0 0 1.5-1.4l1-12M9.5 7V4.5h5V7"/>',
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
const NAV = [['home', 'Woche', 'plan'], ['lib', 'Gerichte', 'lib'], ['list', 'Einkauf', 'list']];
function openCount() { return FA.shopping(s()).filter(i => !i.checked && !i.have).length; }
function renderNav() {
  const n = openCount();
  document.getElementById('nav').innerHTML = NAV.map(([v, l, i]) => `<button class="${ui.view === v ? 'on' : ''}" data-a="go" data-v="${v}">${ic(i)}${l}${v === 'list' && n ? `<span class="cnt">${n}</span>` : ''}</button>`).join('');
  document.getElementById('tabbar').innerHTML = NAV.map(([v, l, i]) => `<button class="tab ${ui.view === v ? 'on' : ''}" data-a="go" data-v="${v}">${ic(i)}${l}${v === 'list' && n ? `<span class="badge">${n}</span>` : ''}</button>`).join('');
}

/* ---------- Woche (Übersicht + Planen in einem Reiter) ---------- */
function sidesText(st, e) {
  const p = FA.entryParts(st, e);
  if (e.kind !== 'dish') return p.sub;
  const names = (p.dish ? e.sides : e.sides.slice(1)).map(x => st.dishes[x] && st.dishes[x].name).filter(Boolean);
  const ppl = e.people && e.people !== FA.household(st) ? [`👥 ${e.people}`] : [];
  return [...ppl, ...names].join(', ') || (p.dish ? '' : 'nur Beilagen');
}
const trashBtn = e => `<button class="row-del" data-a="delQuick" data-id="${e.id}" aria-label="Entfernen">${ic('trash')}</button>`;
/* Was „Woche leeren“ entfernen würde: alles noch Geplante ab heute im Zeitraum + „Ohne festen Tag“ */
const clearable = st => { const t = FA.today(), days = new Set(FA.rangeDays(st)); return st.plan.filter(e => e.status !== 'eaten' && (!e.date || (e.date >= t && days.has(e.date)))); };
const rangeText = days => days.length ? `${FA.wd(days[0])} ${FA.dm(days[0])} – ${FA.wd(days[days.length - 1])} ${FA.dm(days[days.length - 1])}` : '';
function weekRow(d, t) {
  const st = s(), e = FA.entryOn(st, d), isT = d === t;
  const dl = `<span class="wl"><span class="wd">${FA.wd(d)}</span><span class="dn">${FA.parse(d).getDate()}</span></span>`;
  if (!e) return `<button class="wrow open ${isT ? 'today' : ''}" data-a="pick" data-date="${d}">${dl}<span class="art plus">${ic('plus')}</span><span class="wt"><b>Noch offen</b></span>${isT ? '<span class="today-pill">Heute</span>' : ''}</button>`;
  const p = FA.entryParts(st, e), sub = sidesText(st, e);
  const right = isT ? '<span class="today-pill">Heute</span>' : e.status === 'eaten' ? `<span class="done-mark" title="Gegessen">${ic('check')}</span>` : d > t ? trashBtn(e) : '';
  return `<div class="wrow ${isT ? 'today' : ''} ${e.status === 'eaten' ? 'eaten' : ''}" role="button" tabindex="0" data-a="day" data-id="${e.id}">${dl}${entryArt(e)}<span class="wt"><b>${esc(p.title)}</b>${sub ? `<small>${esc(sub)}</small>` : ''}</span>${right}</div>`;
}
function vHome() {
  const st = s(), t = FA.today(), days = FA.rangeDays(st);
  const free = days.filter(d => d >= t && !FA.entryOn(st, d)).length;
  const flex = FA.flexEntries(st);
  const items = FA.shopping(st), open = items.filter(i => !i.checked && !i.have), done = items.filter(i => i.checked && !i.have).length;
  const tot = open.length + done, cats = FA.groupByCat(open);
  return `
  <div class="home-head"><div><p class="eyebrow">${FA.wdLong(t)}, ${FA.dLong(t)}</p><h1>Woche</h1></div>
    <div class="head-acts"><button class="ibtn mob" data-a="settings" aria-label="Einstellungen">${ic('gear')}</button></div></div>
  <div class="home-grid">
    <section>
      <button class="range-line" data-a="range">${ic('plan')}<span>${rangeText(days)}</span><span class="open-n">${free ? `${free} offen` : 'alles geplant'} ›</span></button>
      <div class="week">${days.map(d => weekRow(d, t)).join('')}</div>
      <p class="sec-h">Ohne festen Tag</p>
      <div class="week">${flex.map(e => { const p = FA.entryParts(st, e); return `<div class="wrow" role="button" tabindex="0" data-a="day" data-id="${e.id}"><span class="wl"><span class="wd">–</span></span>${entryArt(e)}<span class="wt"><b>${esc(p.title)}</b><small>${esc(sidesText(st, e) || 'wird mit eingekauft')}</small></span>${trashBtn(e)}</div>`; }).join('')}
        <button class="wrow open" data-a="pick" data-date=""><span class="wl"></span><span class="art plus">${ic('plus')}</span><span class="wt"><b>Gericht ohne Tag</b></span></button></div>
      ${clearable(st).length ? `<button class="clear-week" data-a="clearWeek">${ic('trash')} Woche leeren</button>` : ''}
    </section>
    <aside class="home-side">
      <section class="card side-card">
        <p class="box-title">Einkaufsliste</p>
        <div class="shop-num"><b>${open.length}</b><span class="muted">offen${done ? ` · ${done} erledigt` : ''}</span></div>
        <div class="bar"><i style="width:${tot ? Math.round(done / tot * 100) : 0}%"></i></div>
        <div class="cat-peek">${cats.slice(0, 4).map(g => `<span class="tag">${g.cat.name} · ${g.items.length}</span>`).join('')}</div>
        <div class="row-btns"><button class="btn primary sm" data-a="go" data-v="list">Liste öffnen</button><button class="btn sm" data-a="zettel">Zettel …</button></div>
      </section>
    </aside>
  </div>`;
}
function nextWeekday(dow) { let d = FA.today(); for (let i = 0; i < 8; i++, d = FA.addDays(d, 1)) if (FA.parse(d).getDay() === dow && i > 0) return d; return d; }
/* Gericht wählen: einfache Liste, sortiert nach „lange nicht gegessen“ */
function pickList() {
  const st = s(), c = ui.sheet, q = c.q.trim().toLowerCase(), ds = d => FA.daysSince(st, d.id);
  const cur = c.entryId ? (st.plan.find(x => x.id === c.entryId) || {}).main : null;
  let list = FA.mains(st).filter(d => !q || d.name.toLowerCase().includes(q));
  if (!q && c.filter === 'fav') list = list.filter(d => d.fav);
  list.sort(!q && c.filter === 'long' ? (a, b) => (ds(b) ?? 9999) - (ds(a) ?? 9999) : (a, b) => a.name.localeCompare(b.name, 'de'));
  return list.map(d => {
    const planned = d.id !== cur && FA.plannedDays(st, d.id).length, side = d.defaultSide && st.dishes[d.defaultSide];
    return `<button class="prow ${d.id === cur ? 'cur' : ''}" data-a="pChoose" data-id="${d.id}">${art(d)}<span class="pt"><b>${esc(d.name)}</b><small>${planned ? 'schon diese Woche geplant' : side ? 'mit ' + esc(side.name) : 'ohne feste Beilage'}</small></span><span class="when">${FA.fmtSince(ds(d))}</span></button>`;
  }).join('') || `<p class="muted" style="text-align:center;margin:20px 0">${q ? `Nichts gefunden. <button class="link" data-a="newDish" data-type="main">„${esc(c.q)}“ als neues Gericht anlegen</button>` : 'Noch keine Favoriten – in „Gerichte“ mit ♥ markieren.'}</p>`;
}
function placeEntry(c, data, sn) {
  const st = s(), e = c.entryId && st.plan.find(y => y.id === c.entryId);
  if (e) { Object.assign(e, data); if (e.status === 'eaten') FA.markEaten(st, e.id); }
  else if (c.date) FA.setDay(st, c.date, data);
  else st.plan.push(Object.assign({ id: FA.uid(), date: null, status: 'planned' }, data));
  const date = e ? e.date : c.date, p = FA.entryParts(st, data);
  closeSheet(); commit();
  FA.toast(`${date ? FA.dayName(date) : 'Ohne Tag'}: ${p.title}`, () => restore(sn));
}
function openSheet(o) { const was = !!ui.sheet; ui.sheet = o; renderSheet(!was); }

/* Was planmäßig gestern oder früher dran war, gilt automatisch als gegessen.
   Falls nicht: Tag antippen → „Doch nicht gegessen“. */
function autoEat() {
  const past = FA.pastOpen(s()); if (!past.length) return false;
  past.forEach(e => FA.markEaten(s(), e.id)); S.save(); return true;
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
  return libItems().map(d => {
    const pl = FA.plannedDays(st, d.id), side = d.type === 'main' && d.sides.map(x => st.dishes[x] && st.dishes[x].name).filter(Boolean);
    const sub = pl.length ? 'geplant: ' + (pl.every(x => x === 'ohne Tag') ? 'diese Woche' : pl.filter(x => x !== 'ohne Tag').join(', '))
      : d.type === 'main' ? (side.length ? 'mit ' + side.slice(0, 2).join(', ') + (side.length > 2 ? ' …' : '') : 'ohne feste Beilage') : `${d.base.length + d.optional.length} Zutaten`;
    return `<button class="prow" data-a="editDish" data-id="${d.id}">${art(d)}<span class="pt"><b>${esc(d.name)}${d.fav ? ' <span class="fav">♥</span>' : ''}</b><small>${esc(sub)}</small></span><span class="when">${FA.fmtSince(FA.daysSince(st, d.id))}</span></button>`;
  }).join('') + `<button class="prow add" data-a="newChoice">${ic('plus')}<span class="pt"><b>${ui.libType === 'main' ? 'Neues Gericht' : 'Neue Beilage'}</b></span></button>`;
}
function vLib() {
  const st = s(), n = Object.values(st.dishes).filter(d => d.type === ui.libType).length;
  const hist = [...st.history].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 6);
  return `
  <div class="home-head"><div><p class="eyebrow">${n} ${ui.libType === 'main' ? 'Hauptgerichte' : 'Beilagen'}</p><h1>Gerichte</h1></div>
    <div class="head-acts"><button class="btn primary sm desk-only" data-a="newChoice">${ic('plus')} ${ui.libType === 'main' ? 'Gericht' : 'Beilage'}</button></div></div>
  <label class="search lib-search">${ic('search')}<input id="lib-q" type="search" placeholder="Suchen …" value="${esc(ui.libQ)}" autocomplete="off"></label>
  <div class="lib-bar"><div class="seg">${[['main', 'Gerichte'], ['side', 'Beilagen']].map(([k, l]) => `<button class="${ui.libType === k ? 'on' : ''}" data-a="libType" data-t="${k}">${l}</button>`).join('')}</div>
    <label class="sort-sel"><span class="muted">Sortieren</span><select id="lib-sort" aria-label="Sortieren">${[['long', 'Lange nicht'], ['often', 'Häufig'], ['fav', '♥ Favoriten'], ['az', 'A–Z']].map(([k, l]) => `<option value="${k}" ${ui.libSort === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label></div>
  <div class="plist lib-list" id="lib-grid">${libGrid()}</div>
  ${hist.length ? `<p class="sec-h">Zuletzt gegessen</p><div class="card" style="padding:4px 14px"><div class="hist">${hist.map(h => {
    const m = h.main && st.dishes[h.main]; const sd = h.sides.map(x => st.dishes[x]).filter(Boolean);
    const title = h.kind === 'leftovers' ? 'Resteessen' : h.kind === 'out' ? 'Auswärts / bestellt' : m ? m.name : (sd[0] ? sd[0].name : '—');
    const a = m ? art(m) : sd[0] ? art(sd[0]) : `<span class="art" style="--tint:#E3DCCF">${h.kind === 'out' ? '🛵' : '🍲'}</span>`;
    return `<div class="hist-row">${a}<span class="d">${FA.wd(h.date)} ${FA.dm(h.date)}</span><div><b>${esc(title)}</b></div></div>`;
  }).join('')}</div></div>` : ''}`;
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
    ${i.manual ? `<button class="have-btn" data-a="itemEdit" data-id="${i.id}">Ändern</button>` : `<button class="have-btn" data-a="have" data-ing="${i.ing}">Haben wir</button>`}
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
    <div class="row-btns"><button class="btn lime" data-a="zettel">${ic('print')} Zettel</button></div></div></div>
  <section class="card list-head">
    <div class="top"><span class="big-num">${need.length - done}</span><span class="muted">offen · ${done} im Wagen</span><div class="bar" style="flex:1;min-width:120px"><i style="width:${need.length ? Math.round(done / need.length * 100) : 0}%"></i></div>${done ? `<button class="btn sm ghost" data-a="clearDone">Erledigte leeren</button>` : ''}</div>
    <div class="addrow"><div class="inp"><input id="l-add" placeholder="z. B. 2 Gurken" autocomplete="off" enterkeyhint="done"><button type="button" class="cat-hint" id="l-cat" data-a="catNew" hidden></button></div><button class="btn primary" data-a="addItem" aria-label="Hinzufügen">${ic('plus')}</button></div>
    ${(() => { const f = FA.frequentItems(st); return f.length ? `<div class="freq"><span class="muted">Häufig:</span>${f.map(n => `<button class="chip" data-a="addFreq" data-n="${esc(n)}">+ ${esc(n)}</button>`).join('')}</div>` : ''; })()}
  </section>
  <div class="cols">${listGroups(st, shown, P).map(g => `<section class="group"><h3><span class="e">${g.emoji}</span>${esc(g.title)}<span class="n">${g.items.filter(i => !i.checked).length}</span></h3>${sortDone(g.items).map(i => itemRow(i, P)).join('')}</section>`).join('') || '<p class="muted">Nichts zu kaufen. Plane ein paar Abende oder schreib etwas dazu.</p>'}</div>
  ${P.checked === 'hide' && done ? `<p class="hint">${done} abgehakte Artikel ausgeblendet.</p>` : ''}
  ${have.length ? `<section class="have-sec"><p class="eyebrow" style="margin-bottom:6px">Haben wir schon · wird nicht gedruckt</p>${have.map(i => `<div class="item"><div class="txt"><span class="nm">${esc(i.name)}</span>${P.qty && i.qty ? `<span class="qt">${esc(i.qty)}</span>` : ''}</div><button class="have-btn" data-a="have" data-ing="${i.ing}">Doch kaufen</button></div>`).join('')}</section>` : ''}`;
}

/* ---------- Render ---------- */
const VIEWS = { home: vHome, lib: vLib, list: vList };
function render(anim) {
  if (!VIEWS[ui.view]) ui.view = 'home';
  autoEat();
  const m = document.getElementById('main');
  m.innerHTML = VIEWS[ui.view]();
  if (anim) { m.classList.remove('enter'); void m.offsetWidth; m.classList.add('enter'); window.scrollTo({ top: 0 }); }
  renderNav();
  renderFab();
  if (ui.sheet && ['compose', 'pick', 'range', 'day', 'move'].includes(ui.sheet.t)) renderSheet();
}
/* Runder Plus-Knopf unten rechts (nur Handy) */
function renderFab() {
  let f = document.getElementById('fab');
  if (!f) { f = document.createElement('button'); f.id = 'fab'; f.className = 'fab'; f.dataset.a = 'fab'; f.innerHTML = ic('plus'); document.body.appendChild(f); }
  f.setAttribute('aria-label', ui.view === 'list' ? 'Artikel hinzufügen' : ui.view === 'lib' ? 'Neues Gericht' : 'Abend planen');
}

/* ---------- Sheets ---------- */
function openCompose(date, opt = {}) {
  const st = s();
  const e = opt.entryId ? st.plan.find(x => x.id === opt.entryId) : (date ? FA.entryOn(st, date) : null);
  ui.sheet = { t: 'compose', date: e ? e.date : date, entryId: e ? e.id : null, kind: e ? e.kind : 'dish',
    main: e ? (e.kind === 'dish' ? (e.main || '__none') : null) : null, showAll: false, sides: e ? [...e.sides] : [], opts: e ? [...e.opts] : [], note: e ? e.note : '', people: e ? e.people || null : null, filter: 'sugg', q: '' };
  const was = !!ui.sheet && ui.sheet.t !== 'compose';
  if (opt.preset) pickMain(opt.preset);
  renderSheet(!was);
}
function pickMain(id) {
  const c = ui.sheet, d = s().dishes[id];
  c.kind = 'dish'; c.showAll = false;
  if (c.main === id) return;
  c.main = id;
  c.sides = d && d.defaultSide ? [d.defaultSide] : [];
  c.opts = [];
}
function composeGrid() {
  const st = s(), c = ui.sheet, q = c.q.trim().toLowerCase(), ds = d => FA.daysSince(st, d.id);
  let list = FA.mains(st).filter(d => !q || d.name.toLowerCase().includes(q));
  const collapsed = c.main && c.main !== '__none' && !c.showAll && !q;
  if (collapsed) list = list.filter(d => d.id === c.main);
  else if (!q && c.filter === 'fav') list = list.filter(d => d.fav);
  list.sort(!q && c.filter === 'sugg' ? (a, b) => (ds(b) ?? 9999) - (ds(a) ?? 9999) : (a, b) => a.name.localeCompare(b.name, 'de'));
  return list.map(d => `<button class="prow ${c.main === d.id ? 'cur' : ''}" data-a="cPick" data-id="${d.id}">${art(d)}<span class="pt"><b>${esc(d.name)}</b></span><span class="when">${FA.fmtSince(ds(d))}</span></button>`).join('')
    + (collapsed ? `<button class="link" data-a="cShowAll" style="margin:8px 4px 0">Anderes Hauptgericht wählen</button>` : '')
    || `<p class="muted">Nichts gefunden. <button class="link" data-a="newDish" data-type="main">„${esc(c.q)}“ als neues Gericht anlegen</button></p>`;
}
const shareIc = '<svg class="i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12M7.5 7.5 12 3l4.5 4.5"/><path d="M5 12v7a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-7"/></svg>';
const prefsIc = '<svg class="i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/></svg>';
const sheetHead = (eyebrow, title) => `<div style="flex:1"><p class="eyebrow">${eyebrow}</p><h3>${title}</h3></div><button class="ibtn" data-a="close" aria-label="Schließen">${ic('x')}</button>`;
const dateLabel = d => d ? `${FA.wdLong(d)}, ${FA.dLong(d)}` : 'Ohne festen Tag';
const SHEETS = {
  pick() {
    const st = s(), c = ui.sheet, e = c.entryId && st.plan.find(x => x.id === c.entryId);
    return {
      head: sheetHead(dateLabel(e ? e.date : c.date), e ? 'Anderes Gericht' : 'Was gibt’s?'),
      body: `<label class="search" style="max-width:none">${ic('search')}<input id="p-q" type="search" placeholder="Gericht suchen …" value="${esc(c.q)}" autocomplete="off"></label>
        <div class="seg seg-full">${[['long', 'Lange nicht'], ['fav', '♥ Favoriten'], ['az', 'A–Z']].map(([k, l]) => `<button class="${c.filter === k ? 'on' : ''}" data-a="pFilter" data-f="${k}">${l}</button>`).join('')}</div>
        <div class="pick-specials"><button data-a="pSpecial" data-k="leftovers"><span class="e">🍲</span>Reste</button><button data-a="pSpecial" data-k="out"><span class="e">🛵</span>Auswärts</button><button data-a="pSpecial" data-k="sides"><span class="e">🥗</span>Nur Beilagen</button></div>
        <div class="plist" id="p-list">${pickList()}</div>`,
    };
  },
  day() {
    const st = s(), e = st.plan.find(x => x.id === ui.sheet.id);
    if (!e) return { head: sheetHead('', ''), body: '' };
    const p = FA.entryParts(st, e), sub = sidesText(st, e);
    const act = (a, em, title, small, more = '') => `<button class="act" data-a="${a}" data-id="${e.id}" ${more}><span class="e">${em}</span><span>${title}${small ? `<small>${small}</small>` : ''}</span><span class="chev">›</span></button>`;
    return {
      head: sheetHead(dateLabel(e.date), 'Abendessen'),
      body: `<div class="dish-top">${entryArt(e)}<div><b>${esc(p.title)}</b><small>${esc([sub, e.kind === 'dish' ? `${e.people || FA.household(st)} Personen` : ''].filter(Boolean).join(' · '))}${e.status === 'eaten' ? ' · gegessen' : e.status === 'skipped' ? ' · nicht gegessen' : ''}</small></div></div>
        <div class="acts-list">
          ${act('pick', '🍽', 'Anderes Gericht')}
          ${e.kind === 'dish' ? act('editEntry', '✏️', 'Beilagen, Extras, Personen') : e.kind === 'out' ? act('editEntry', '✏️', 'Notiz ändern', 'z. B. „Pizza bestellen“') : ''}
          ${act('moveSheet', '↕️', e.date ? 'Anderer Tag' : 'Auf einen Tag legen', e.date ? 'verschieben oder tauschen' : '')}
          ${e.date ? `<button class="act" data-a="moveTo" data-id="${e.id}" data-date=""><span class="e">📥</span><span>Ohne festen Tag<small>wird trotzdem eingekauft</small></span></button>` : ''}
          ${e.status === 'eaten' ? `<button class="act" data-a="notEaten" data-id="${e.id}"><span class="e">↩️</span><span>Doch nicht gegessen</span></button>` : ''}
          <button class="act danger" data-a="del" data-id="${e.id}"><span class="e">🗑</span><span>Entfernen</span></button>
        </div>`,
    };
  },
  move() {
    const st = s(), e = st.plan.find(x => x.id === ui.sheet.id);
    if (!e) return { head: sheetHead('', ''), body: '' };
    const t = FA.today(), days = FA.rangeDays(st).filter(d => d >= t && d !== e.date);
    return {
      head: sheetHead(esc(FA.entryParts(st, e).title), 'Auf welchen Tag?'),
      body: `<div class="acts-list">${days.map(d => { const o = FA.entryOn(st, d); return `<button class="act" data-a="moveTo" data-id="${e.id}" data-date="${d}">${o ? entryArt(o) : `<span class="art plus">${ic('plus')}</span>`}<span>${FA.wdLong(d)}, ${FA.dm(d)}<small>${o ? 'tauschen mit ' + esc(FA.entryParts(st, o).title) : 'noch frei'}</small></span></button>`; }).join('')}
        ${e.date ? `<button class="act" data-a="moveTo" data-id="${e.id}" data-date=""><span class="e">📥</span><span>Ohne festen Tag</span></button>` : ''}</div>`,
    };
  },
  range() {
    const st = s(), t = FA.today(), days = FA.rangeDays(st);
    const starts = [['Heute', t], ['Morgen', FA.addDays(t, 1)], ['Samstag', nextWeekday(6)], ['Montag', nextWeekday(1)]];
    return {
      head: sheetHead('Für Plan und Einkaufsliste', 'Zeitraum'),
      body: `<div class="c-h">Ab</div>
        <div class="range-starts">${starts.map(([l, d]) => `<button class="tile ${st.range.start === d ? 'on' : ''}" data-a="rangeStart" data-d="${d}">${l}<small>${FA.wd(d)} ${FA.dm(d)}</small></button>`).join('')}</div>
        <label class="date-row">Anderes Datum<input type="date" id="r-date" value="${st.range.start}"></label>
        <div class="c-h">Wie viele Tage?</div>
        <div class="big-step"><button data-a="rangeLen" data-n="-1" aria-label="weniger">−</button><span>${st.range.days} Tage</span><button data-a="rangeLen" data-n="1" aria-label="mehr">+</button></div>
        <p class="muted" style="margin:14px 2px 0">${rangeText(days)}</p>`,
      foot: `<span class="sum"></span><button class="btn primary" data-a="close">Fertig</button>`,
    };
  },
  cat() {
    const st = s(), c = ui.sheet, m = c.id && st.list.manual.find(x => x.id === c.id);
    const name = m ? m.name : c.name, cur = m ? m.cat : (ui.newCat || FA.guessCat(st, c.name));
    return {
      head: sheetHead(m ? 'Artikel' : 'Wird einsortiert unter …', esc(name)),
      body: `<div class="c-h" style="margin-top:4px">Kategorie <small>wird für „${esc(name)}“ gemerkt</small></div>
        <div class="cat-grid">${FA.CATS.map(k => `<button class="cat-tile ${k.id === cur ? 'on' : ''}" data-a="catSet" data-c="${k.id}"><span class="e">${k.emoji}</span>${esc(k.name)}</button>`).join('')}</div>
        ${m ? `<div class="acts-list" style="margin-top:16px"><button class="act danger" data-a="mdel" data-id="${m.id}"><span class="e">🗑</span><span>Von der Liste entfernen</span></button></div>` : ''}`,
    };
  },
  zettel() {
    return {
      head: sheetHead('Einkaufsliste', 'Zettel'),
      body: `<div class="acts-list">
        <button class="act" data-a="print">${ic('print')}<span>Drucken<small>A4-Zettel, passt auf eine Seite</small></span></button>
        <button class="act" data-a="share">${shareIc}<span>Teilen<small>z. B. per WhatsApp</small></span></button>
        <label class="act">${camIcon}<span>Ergänzten Zettel abfotografieren<small>Handschriftliches kommt auf die Liste</small></span><input type="file" id="scan-file" accept="image/*" capture="environment" hidden></label>
        <button class="act" data-a="listPrefs">${prefsIc}<span>Liste anpassen<small>Sortierung, Mengen, Druck</small></span><span class="chev">›</span></button></div>`,
    };
  },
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
        ${c.kind === 'dish' && c.main && c.main !== '__none' ? '' : `<div class="specials">
          <button class="tile ${c.kind === 'leftovers' ? 'on' : ''}" data-a="cKind" data-k="leftovers"><span class="e">🍲</span>Reste</button>
          <button class="tile ${c.kind === 'out' ? 'on' : ''}" data-a="cKind" data-k="out"><span class="e">🛵</span>Auswärts</button>
          <button class="tile ${c.main === '__none' && c.kind === 'dish' ? 'on' : ''}" data-a="cPick" data-id="__none"><span class="e">🥗</span>Nur Beilagen</button>
        </div>`}
        ${c.kind === 'out' ? `<div class="c-h">Was genau? <small>optional</small></div><input class="note-in" id="c-note" placeholder="z. B. Pizza bestellen" value="${esc(c.note)}">
          <div class="chips">${['Pizza bestellen', 'Döner', 'Restaurant', 'Bei Oma'].map(n => `<button class="chip" data-a="cNote" data-n="${n}">${n}</button>`).join('')}</div>` : ''}
        ${c.kind === 'leftovers' ? `<p class="muted" style="margin:14px 2px 0">Resteessen landet nicht auf der Einkaufsliste.</p>` : ''}
        <div class="c-h">Hauptgericht</div>
        ${c.main && c.main !== '__none' && !c.showAll && !c.q ? '' : `<label class="search" style="max-width:none">${ic('search')}<input id="c-q" type="search" placeholder="Gericht suchen …" value="${esc(c.q)}" autocomplete="off"></label>
        <div class="seg seg-full">${[['sugg', 'Lange nicht'], ['fav', '♥ Favoriten'], ['all', 'A–Z']].map(([k, l]) => `<button class="${c.filter === k ? 'on' : ''}" data-a="cFilter" data-f="${k}">${l}</button>`).join('')}</div>`}
        <div class="plist" id="c-grid">${composeGrid()}</div>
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
    const st = s(), c = ui.sheet, d = c.id ? st.dishes[c.id] : (c.draft || null);
    // Bestehendes Gericht: erst eine ruhige Ansicht, Bearbeiten erst auf Wunsch
    if (d && c.id && !c.edit) {
      const n = FA.timesEaten(st, d.id), since = FA.daysSince(st, d.id);
      const fmtL = l => { const ing = st.ings[l.ing]; return `<li>${esc(ing ? ing.name : '?')}<span>${l.qty != null ? FA.fmtNum(l.qty) + ' ' + esc(l.unit || (ing && ing.unit) || '') : ''}</span></li>`; };
      const sd = d.type === 'main' ? d.sides.map(x => st.dishes[x]).filter(Boolean) : [];
      return {
        head: `<div style="flex:1"><p class="eyebrow">${d.type === 'main' ? 'Hauptgericht' : 'Beilage'}</p></div><button class="ibtn" data-a="close" aria-label="Schließen">${ic('x')}</button>`,
        body: `<div class="v-top">${art(d)}<h2>${esc(d.name)}</h2><button class="heart-btn ${d.fav ? 'on' : ''}" data-a="dFav" data-id="${d.id}" aria-label="Favorit">♥</button></div>
          <p class="v-meta">Zuletzt: ${FA.fmtSince(since)}${n ? ` · ${n}× in 90 Tagen` : ''}${FA.plannedDays(st, d.id).length ? ` · geplant: ${esc(FA.plannedDays(st, d.id).join(', '))}` : ''}</p>
          ${d.type === 'main' ? `<div class="v-sec"><h4>Beilagen</h4><div class="v-sides">${sd.length ? 'mit ' + sd.map(x => (x.id === d.defaultSide ? '<span class="star">★</span> ' : '') + esc(x.name)).join(' oder ') : 'ohne feste Beilage'}</div></div>` : ''}
          <div class="v-sec"><h4>Zutaten${d.type === 'main' ? ` · für ${FA.household(st)} Personen` : ''}</h4>${d.base.length ? `<ul class="v-ings">${d.base.map(fmtL).join('')}</ul>` : '<p class="muted" style="margin:0">Noch keine Zutaten eingetragen.</p>'}</div>
          ${d.optional.length ? `<div class="v-sec"><h4>Extras nach Wahl</h4><ul class="v-ings">${d.optional.map(fmtL).join('')}</ul></div>` : ''}
          ${d.recipe ? `<div class="v-sec"><h4>Rezeptnotiz</h4><p class="v-note">${esc(d.recipe)}</p></div>` : ''}`,
        foot: `<button class="btn ghost" data-a="dEdit" style="flex:1">${ic('edit')} Bearbeiten</button>${d.type === 'main' ? `<button class="btn primary" data-a="planDish" data-id="${d.id}" style="flex:1.4">Einplanen</button>` : ''}`,
      };
    }
    return {
      head: `<div style="flex:1"><p class="eyebrow">${c.draft ? 'Aus Foto erkannt' : d ? esc(d.name) : 'Neu'}</p><h3>${c.draft ? esc(d.name) : d ? 'Bearbeiten' : (c.type === 'side' ? 'Neue Beilage' : 'Neues Gericht')}</h3></div><button class="ibtn" data-a="close" aria-label="Schließen">${ic('x')}</button>`,
      body: `${c.draft ? `<div class="df-ai-msg ${c.simulated ? 'miss' : 'ok'}" style="margin:0 0 14px">${c.simulated ? '<b>Simulation:</b> Das Foto wird noch nicht wirklich ausgewertet – hier ein Beispielrezept.' : 'Rezept erkannt.'} Bitte prüfen und ergänzen. Gespeichert wird erst mit „Speichern“.</div>` : ''}<div id="df"></div>`,
      mount(body) {
        const back = () => { if (c.id) { c.edit = false; renderSheet(); } else closeSheet(); };
        FA.mountDishForm(body.querySelector('#df'), s(), d, { type: c.type, focus: c.ai ? 'ai' : 'name', hideAi: !!c.id,
          onCancel: back,
          onDelete: c.draft ? undefined : id => { const sn = snap(); FA.deleteDish(s(), id); closeSheet(); commit(); FA.toast('Gericht gelöscht', () => restore(sn)); },
          onSave: x => { S.save(); render(); FA.toast(`„${x.name}“ gespeichert`); if (c.id) back(); else { ui.sheet = { t: 'dish', id: x.id }; renderSheet(); } } });
      },
    };
  },
  planTo() {
    const st = s(), d = st.dishes[ui.sheet.id], t = FA.today();
    const days = FA.rangeDays(st).filter(x => x >= t);
    return {
      head: sheetHead(esc(d.name), 'Auf welchen Tag?'),
      body: `<div class="acts-list">${days.map(x => { const o = FA.entryOn(st, x); return `<button class="act" data-a="planTo" data-id="${d.id}" data-date="${x}">${o ? entryArt(o) : `<span class="art plus">${ic('plus')}</span>`}<span>${FA.wdLong(x)}, ${FA.dm(x)}<small>${o ? 'ersetzt ' + esc(FA.entryParts(st, o).title) : 'noch frei'}</small></span></button>`; }).join('')}
        <button class="act" data-a="planTo" data-id="${d.id}" data-date=""><span class="e">📥</span><span>Ohne festen Tag<small>wird trotzdem eingekauft</small></span></button></div>`,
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
          <span class="src">${r.status === 'dupe' ? 'steht schon auf der Liste – wird übersprungen' : r.status === 'unsure' ? 'unsicher erkannt – bitte prüfen' : FA.catOf(FA.categorize(r.name, s())).name}</span></div></div>`).join('') || '<p class="muted">Keine neuen Einträge gefunden.</p>'}
        ${c.ticks.length ? `<div class="c-h">Auf dem Papier abgehakt</div>${c.ticks.map((t, i) => `<div class="item" style="background:var(--surface-2);margin-bottom:5px"><button class="cbox" style="${t.on ? 'background:var(--lime-line);border-color:var(--lime-line);color:#fff' : ''}" data-a="scanTick" data-i="${i}">${ic('check')}</button><div class="txt"><span class="nm">${esc(t.name)}</span><span class="src">als erledigt markieren</span></div></div>`).join('')}` : ''}`,
      foot: `<button class="btn ghost" data-a="close">Verwerfen</button><span class="sum"></span><button class="btn primary" data-a="scanApply" ${n ? '' : 'disabled style="opacity:.5"'}>${n} übernehmen</button>` };
  },
  settings() {
    return {
      head: `<div style="flex:1"><p class="eyebrow">Einstellungen</p><h3>Darstellung &amp; Daten</h3></div><button class="ibtn" data-a="close">${ic('x')}</button>`,
      body: `<div class="settings-row"><div><b>Haushalt</b><div class="muted">Für so viele Personen sind eure Gerichte gedacht</div></div><span class="stepper"><button data-a="household" data-n="-1" aria-label="weniger">−</button><span>${FA.household(s())} Pers.</span><button data-a="household" data-n="1" aria-label="mehr">+</button></span></div>
        <div class="settings-row"><div><b>Darstellung</b><div class="muted">Gilt nur für dieses Gerät</div></div><div class="seg">${[['light', 'Hell'], ['dark', 'Dunkel'], ['auto', 'Wie Handy']].map(([k, l]) => `<button class="${getMode() === k ? 'on' : ''}" data-a="mode" data-m="${k}">${l}</button>`).join('')}</div></div>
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
  listPrefs: () => openSheet({ t: 'listprefs' }),
  quick: d => { const sn = snap(), x = s().dishes[d.id]; FA.setDay(s(), d.date, { kind: 'dish', main: x.id, sides: x.defaultSide ? [x.defaultSide] : [], opts: [], note: '' }); commit(); FA.toast(`${FA.dayName(d.date)}: ${x.name}${x.defaultSide ? ' mit ' + s().dishes[x.defaultSide].name : ''}`, () => restore(sn)); },
  special: d => { const sn = snap(); FA.setDay(s(), d.date, { kind: d.k, main: null, sides: [], opts: [], note: d.k === 'out' ? '' : '' }); commit(); FA.toast(`${FA.dayName(d.date)}: ${d.k === 'out' ? 'Auswärts' : 'Resteessen'}`, () => restore(sn)); },
  eaten: d => { const sn = snap(); FA.markEaten(s(), d.id); commit(); FA.toast('Als gegessen gespeichert – fließt in die Historie ein', () => restore(sn)); },
  uneaten: d => { FA.unmarkEaten(s(), d.id); commit(); },
  carry: d => { const sn = snap(); const to = d.to === 'next' ? FA.nextFreeDay(s(), FA.today()) : null; FA.moveEntry(s(), d.id, to); commit(); FA.toast(to ? `Verschoben auf ${FA.dayName(to)}` : 'In die Ideenablage gelegt', () => restore(sn)); },
  pick: d => openSheet({ t: 'pick', date: d.date || null, entryId: d.id || null, filter: 'long', q: '' }),
  pFilter: d => { ui.sheet.filter = d.f; ui.sheet.q = ''; renderSheet(); },
  pChoose: d => {
    const st = s(), x = st.dishes[d.id], c = ui.sheet, e = c.entryId && st.plan.find(y => y.id === c.entryId);
    placeEntry(c, { kind: 'dish', main: x.id, sides: x.defaultSide ? [x.defaultSide] : [], opts: [], note: '', people: e ? e.people || null : null }, snap());
  },
  pSpecial: d => {
    const c = ui.sheet;
    if (d.k !== 'sides') return placeEntry(c, { kind: d.k, main: null, sides: [], opts: [], note: '', people: null }, snap());
    openCompose(c.date || null, c.entryId ? { entryId: c.entryId } : {});
    Object.assign(ui.sheet, { kind: 'dish', main: '__none', opts: [] }); renderSheet();
  },
  day: d => openSheet({ t: 'day', id: d.id }),
  moveSheet: d => openSheet({ t: 'move', id: d.id }),
  moveTo: d => {
    const sn = snap(), st = s(); FA.moveEntry(st, d.id, d.date || null);
    const e = st.plan.find(x => x.id === d.id); if (e && e.status === 'skipped') e.status = 'planned';
    closeSheet(); commit(); FA.toast(d.date ? `Auf ${FA.dayName(d.date)} gelegt` : 'Ohne festen Tag abgelegt', () => restore(sn));
  },
  notEaten: d => { const st = s(); FA.unmarkEaten(st, d.id); const e = st.plan.find(x => x.id === d.id); if (e) e.status = 'skipped'; commit(); },
  range: () => openSheet({ t: 'range' }),
  zettel: () => openSheet({ t: 'zettel' }),
  mode: d => { try { localStorage.setItem(MODE_KEY, d.m); } catch (e) { /* privat-Modus */ } applyTheme(); renderSheet(); },
  cShowAll: () => { ui.sheet.showAll = true; renderSheet(); },
  fab: () => {
    if (ui.view === 'list') { const el = document.getElementById('l-add'); if (el) { el.focus(); el.scrollIntoView({ block: 'center', behavior: 'smooth' }); } return; }
    if (ui.view === 'lib') return A.newChoice();
    openSheet({ t: 'pick', date: FA.freeDays(s())[0] || null, entryId: null, filter: 'long', q: '' });
  },
  del: d => { const sn = snap(); FA.removeEntry(s(), d.id); if (ui.sheet) closeSheet(); commit(); FA.toast('Entfernt', () => restore(sn)); },
  rangeStart: d => { s().range.start = d.d; commit(); },
  rangeLen: d => { s().range.days = Math.max(2, Math.min(14, s().range.days + +d.n)); commit(); },
  planDish: d => openSheet({ t: 'planTo', id: d.id }),
  planTo: d => {
    const st = s(), x = st.dishes[d.id], sn = snap();
    const data = { kind: 'dish', main: x.id, sides: x.defaultSide ? [x.defaultSide] : [], opts: [], note: '', people: null };
    if (d.date) { const ex = FA.entryOn(st, d.date); if (ex && ex.status === 'eaten') FA.unmarkEaten(st, ex.id); FA.setDay(st, d.date, Object.assign({ status: 'planned' }, data)); }
    else st.plan.push(Object.assign({ id: FA.uid(), date: null, status: 'planned' }, data));
    closeSheet(); commit(); FA.toast(`${d.date ? FA.dayName(d.date) : 'Ohne Tag'}: ${x.name}`, () => restore(sn));
  },
  delQuick: d => { const st = s(), e = st.plan.find(x => x.id === d.id); if (!e) return; const sn = snap(), n = FA.entryParts(st, e).title; FA.removeEntry(st, d.id); commit(); FA.toast(`${n} entfernt`, () => restore(sn)); },
  clearWeek: () => {
    const st = s(), list = clearable(st); if (!list.length) return;
    if (!confirm(`${list.length} geplante ${list.length === 1 ? 'Mahlzeit' : 'Mahlzeiten'} entfernen (ab heute und „Ohne festen Tag“)? Bereits Gegessenes bleibt.`)) return;
    const sn = snap(), ids = new Set(list.map(e => e.id));
    st.plan = st.plan.filter(e => !ids.has(e.id)); commit();
    FA.toast('Woche geleert', () => restore(sn));
  },
  itemEdit: d => openSheet({ t: 'cat', id: d.id }),
  catNew: () => { const el = document.getElementById('l-add'); const p = FA.parseItem(el ? el.value : ''); if (!p.name) return; openSheet({ t: 'cat', name: p.name }); },
  catSet: d => {
    const st = s(), c = ui.sheet, k = FA.catOf(d.c);
    if (c.id) {
      const m = st.list.manual.find(x => x.id === c.id); if (!m) return closeSheet();
      const sn = snap(); FA.setCategory(st, m.name, d.c); closeSheet(); commit();
      FA.toast(`„${m.name}“ → ${k.emoji} ${k.name} – wird gemerkt`, () => restore(sn));
    } else {
      ui.newCat = d.c; closeSheet(); showCatHint();
      const el = document.getElementById('l-add'); if (el) el.focus();
    }
  },
  dEdit: () => { ui.sheet.edit = true; renderSheet(); },
  dFav: d => { const x = s().dishes[d.id]; x.fav = !x.fav; commit(); renderSheet(); },
  libType: d => { ui.libType = d.t; render(); },
  libSort: d => { ui.libSort = d.k; render(); },
  fav: d => { const x = s().dishes[d.id]; x.fav = !x.fav; commit(); },
  editDish: d => { ui.sheet = { t: 'dish', id: d.id }; renderSheet(true); },
  newChoice: () => { ui.sheet = { t: 'newChoice' }; renderSheet(true); },
  newDish: d => { ui.sheet = { t: 'dish', id: null, type: d.type || 'main', ai: !!d.ai }; renderSheet(true); },
  chk: d => { FA.toggleCheck(s(), d.k); commit(); },
  have: d => { FA.toggleHave(s(), d.ing); commit(); },
  mdel: d => { const sn = snap(); FA.removeManual(s(), d.id); if (ui.sheet) closeSheet(); commit(); FA.toast('Entfernt', () => restore(sn)); },
  addItem: () => addItem(),
  clearDone: () => { const sn = snap(); FA.clearChecked(s()); commit(); FA.toast('Abgehakte zurückgesetzt', () => restore(sn)); },
  print: () => { if (ui.sheet) closeSheet(); const r = FA.print(s()); S.save(); if (r && !r.fits) FA.toast('Sehr lange Liste – passt auch verkleinert nicht ganz auf eine Seite.'); },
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
function showCatHint() {
  const el = document.getElementById('l-add'), h = document.getElementById('l-cat'); if (!el || !h) return;
  const v = el.value.trim(); h.hidden = !v; if (!v) return;
  const c = FA.catOf(ui.newCat || FA.guessCat(s(), v));
  h.innerHTML = `${c.emoji} ${esc(c.name)} <span class="chg">▾</span>`; h.classList.toggle('set', !!ui.newCat);
}
function addItem() {
  const el = document.getElementById('l-add'); if (!el) return;
  const v = el.value.trim(); if (!v) { el.focus(); return; }
  const sn = snap(), r = FA.addManual(s(), v); if (!r) return;
  if (ui.newCat) { FA.setCategory(s(), r.m.name, ui.newCat); ui.newCat = null; }
  el.value = ''; commit();
  const cat = FA.catOf(r.m.cat);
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
  if (t.id === 'p-q') { ui.sheet.q = t.value; document.getElementById('p-list').innerHTML = pickList(); }
  if (t.id === 'c-q') { ui.sheet.q = t.value; document.getElementById('c-grid').innerHTML = composeGrid(); }
  if (t.id === 'c-note') ui.sheet.note = t.value;
  if (t.id === 'l-add') { if (!t.value.trim()) ui.newCat = null; showCatHint(); }
});
document.addEventListener('change', ev => {
  if (ev.target.id === 'lib-sort') { ui.libSort = ev.target.value; render(); }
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
  if (ev.key === 'Escape' && ui.sheet) closeSheet();
  if ((ev.key === 'Enter' || ev.key === ' ') && ev.target.matches && ev.target.matches('div.wrow[data-a]')) { ev.preventDefault(); ev.target.click(); }
});
window.addEventListener('hashchange', () => { const v = location.hash.slice(1); if (VIEWS[v] && v !== ui.view) { ui.view = v; render(true); } });
window.APP = { S, render: () => { render(); if (ui.sheet && ui.sheet.t === 'settings') renderSheet(); }, closeSheet: () => ui.sheet && closeSheet() };
render(true);
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => {});
})();

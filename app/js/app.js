(() => {
'use strict';
const APP_VERSION = '2.29';
const S = FA.store('familie');  /* Speicher-Adapter: aktuell lokal im Browser, später Supabase */
/* Design (POWER): Farbwelt 0–7 und Darstellung hell/dunkel/System – nur für dieses Gerät, eigene versionierte Schlüssel.
   Das erste Setzen passiert schon im <head> von index.html, hier nur Wechsel und Systemänderungen. */
const THEMES = [["Navy & Pop", "#141B2E", "#FFD23F", "#FF5A4E", "#FFF6EA"], ["Schwarz & Neon", "#0E0E0E", "#C6FF1A", "#FF4FA3", "#F3F3EE"], ["Aubergine & Mango", "#2D1B3D", "#FFB020", "#FF6FA8", "#FFF4EC"], ["Wald & Koralle", "#16302B", "#FF6F59", "#FFC93C", "#F4F1E8"], ["Espresso & Kürbis", "#2B1D16", "#FF8C2B", "#FF8FAB", "#FFF5EB"], ["Petrol & Pink", "#0D3B45", "#FF5DA2", "#5EEAD4", "#EEF6F5"], ["Bordeaux & Zitrone", "#4A0E23", "#FFE047", "#FF8A7A", "#FFF6F3"], ["Indigo & Mint", "#1E1B4B", "#34F5C5", "#FF7A6B", "#F2F1FA"], ["Salbei & Leinen", "#DCE6D4", "#CFE0C3", "#EAD9C4", "#F5F3EE"], ["Rosé & Creme", "#F2DCD8", "#F4C7C0", "#F3D9CF", "#FBF5F2"], ["Lavendel & Nebel", "#E1DDF1", "#D3CCF2", "#E3DEF4", "#F5F4FA"], ["Meerblau & Sand", "#D7E6EE", "#BFD8E6", "#D9E8EF", "#F3F6F7"]];  // [Name, Dunkel, Akzent, Kachel, Hintergrund] – Farbwelten 2.18
const THEME_KEY = 'wew.theme.v1', MODE_KEY = 'wew.mode.v1', VIVID_KEY = 'wew.vivid.v1';
const lsGet = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* privat-Modus */ } };
const getTheme = () => { const v = lsGet(THEME_KEY); return /^([0-9]|1[01])$/.test(v || '') ? +v : 0; };
const getMode = () => { let v = lsGet(MODE_KEY); if (v == null) { const old = lsGet('was-essen-wir:mode'); v = old === 'auto' ? 'system' : old; } return ['light', 'dark', 'system'].includes(v) ? v : 'light'; };
const darkMQ = matchMedia('(prefers-color-scheme: dark)');
function applyTheme() {
  const m = getMode(), dark = m === 'dark' || (m === 'system' && darkMQ.matches), root = document.documentElement;
  root.dataset.theme = String(getTheme()); root.dataset.mode = dark ? 'dark' : 'light';
  // Farbe für den Bereich um Kamera/Statusleiste: iOS versteht dort kein oklch → in #rrggbb umrechnen
  // Safari übernimmt eine geänderte Farbe oft erst nach Neustart – darum das meta-Element ersetzen statt nur ändern
  const col = toHex(getComputedStyle(document.body || root).backgroundColor) || (dark ? '#111410' : '#FAFBF8');
  const old = document.querySelector('meta[name=theme-color]');
  if (!old || old.content !== col) { const m = document.createElement('meta'); m.name = 'theme-color'; m.content = col; if (old) old.replaceWith(m); else document.head.appendChild(m); }
}
function toHex(c) {
  try { const x = document.createElement('canvas').getContext('2d'); x.canvas.width = x.canvas.height = 1; x.fillStyle = '#000'; x.fillStyle = c; x.fillRect(0, 0, 1, 1);
    const d = x.getImageData(0, 0, 1, 1).data; return '#' + [d[0], d[1], d[2]].map(n => n.toString(16).padStart(2, '0')).join(''); } catch (e) { return ''; }
}
applyTheme();
darkMQ.addEventListener && darkMQ.addEventListener('change', () => { if (getMode() === 'system') applyTheme(); });
applyTheme();
const s = () => S.state;
const esc = FA.esc;
const ui = { justChecked: new Set(), view: (location.hash.slice(1) || 'home'), moving: null, libType: 'main', libSort: 'long', libQ: '', sheet: null, lastT: null };

const I = {
  dish: '<path d="M7 3v6.5a2 2 0 0 0 4 0V3M9 3v18M17 21V3c-2 1.5-3 4-3 7v3h3"/>',
  inbox: '<path d="M5.5 5h13l2 8.5V19a1.5 1.5 0 0 1-1.5 1.5H5A1.5 1.5 0 0 1 3.5 19v-5.5z"/><path d="M3.5 13.5h5l1.5 2.5h4l1.5-2.5h5"/>',
  undo: '<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>',
  pot: '<path d="M4 10h16v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5z"/><path d="M2 10h20M9 6.5c0-1 1-1.5 1-2.5M14 6.5c0-1 1-1.5 1-2.5"/>',
  pin: '<path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>',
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
  barcode: '<path d="M3.5 7V5a1.5 1.5 0 0 1 1.5-1.5h2M17 3.5h2A1.5 1.5 0 0 1 20.5 5v2M20.5 17v2a1.5 1.5 0 0 1-1.5 1.5h-2M7 20.5H5A1.5 1.5 0 0 1 3.5 19v-2M7.5 8v8M10.5 8v8M13 8v8M16.5 8v8"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M19 12a7 7 0 0 0-.1-1.2l2-1.6-2-3.4-2.4 1a7 7 0 0 0-2-1.2L14 3h-4l-.5 2.6a7 7 0 0 0-2 1.2l-2.4-1-2 3.4 2 1.6A7 7 0 0 0 5 12a7 7 0 0 0 .1 1.2l-2 1.6 2 3.4 2.4-1a7 7 0 0 0 2 1.2L10 21h4l.5-2.6a7 7 0 0 0 2-1.2l2.4 1 2-3.4-2-1.6c.1-.4.1-.8.1-1.2z"/>',
};
const ic = n => `<svg class="i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${I[n]}</svg>`;
const art = (d, cls) => FA.dishArt(d, cls);
const partArt = (p, cls = '') => `<span class="art icon-art ${cls}">${ic(p.emoji === '🍲' ? 'pot' : p.emoji === '🛵' ? 'pin' : 'dish')}</span>`;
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
  document.getElementById('tabbar').innerHTML = NAV.map(([v, l, i]) => `<button class="tab ${ui.view === v ? 'on' : ''}" data-a="go" data-v="${v}" aria-label="${l}${v === 'list' && n ? `, ${n} offen` : ''}" ${ui.view === v ? 'aria-current="page"' : ''}>${ic(i)}<span class="tl">${l}</span>${v === 'list' && n ? `<span class="badge">${n}</span>` : ''}</button>`).join('');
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
/* ---------- POWER-Design: Kopf, Heute-Karte, Tageszeilen, Einkaufskarte ---------- */
const topBar = () => `<div class="topbar"><span class="brand"><span class="mark" aria-hidden="true">✦</span>Was essen wir?</span><button class="icon-btn" data-a="settings" aria-label="Einstellungen">${ic('gear')}</button></div>`;
const isoWeek = iso => { const d = FA.parse(iso); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() + 3 - (d.getDay() + 6) % 7); const w1 = new Date(d.getFullYear(), 0, 4); return 1 + Math.round(((d - w1) / 864e5 - 3 + (w1.getDay() + 6) % 7) / 7); };
// Bild eines Eintrags in der Kachel: Foto, Teller-Illustration oder Symbol
const picOf = e => { const p = FA.entryParts(s(), e); const d = p.dish || (p.sideDishes && p.sideDishes[0]); return d ? art(d) : partArt(p); };
function weekRow(d, t, i) {
  const st = s(), e = FA.entryOn(st, d), isT = d === t, shade = `style="--shade:var(--tile${i % 4})"`;
  const dl = `<span class="date">${FA.wd(d)}<b>${FA.parse(d).getDate()}</b></span>`;
  if (!e) return `<button class="day empty ${isT ? 'today' : ''}" ${shade} data-a="pick" data-date="${d}">${dl}<span class="pic">${ic('plus')}</span><span class="copy"><b>Noch frei</b></span><span class="end">›</span></button>`;
  const p = FA.entryParts(st, e), sub = sidesText(st, e);
  const right = e.status === 'eaten' ? `<span class="end done-mark" title="Gegessen">${ic('check')}</span>` : d > t ? trashBtn(e) : '<span class="end">›</span>';
  return `<div class="day ${isT ? 'today' : ''} ${e.status === 'eaten' ? 'eaten' : ''}" ${shade} role="button" tabindex="0" data-a="day" data-id="${e.id}">${dl}<span class="pic">${picOf(e)}</span><span class="copy"><b>${esc(p.title)}</b>${sub ? `<small>${esc(sub)}</small>` : ''}</span>${right}</div>`;
}
/* Teller-Kachel für einen Tag (oder „Ohne festen Tag“) */
const FINE = matchMedia('(pointer:fine)').matches;  // Maus/Trackpad (Mac): Ziehen und Tastenkürzel
function dayTile(d, e, i, flex) {
  const st = s(), shape = i % 2 ? 'r' : 'l', anim = ui.animTiles ? `style="--shade:var(--tile${i % 4});animation-delay:${80 + i * 55}ms"` : `style="--shade:var(--tile${i % 4})"`;
  const when = flex ? '<span class="cal flex"><i>Ohne</i><em>Tag</em></span>' : `<span class="cal"><i>${FA.wd(d)}</i><em>${FA.parse(d).getDate()}</em></span>`;
  const landed = ui.landed && ((d && ui.landed === d) || (e && ui.landed === e.id)) ? 'landed' : '';
  if (!e) return `<button class="ptile open ${shape} ${ui.animTiles ? 'in' : ''}" ${anim} data-a="pick" data-date="${d}">${when}<span class="plus">${ic('plus')}</span><b>Was gibt's?</b></button>`;
  const p = FA.entryParts(st, e), sub = sidesText(st, e);
  return `<div class="ptile ${shape} ${landed} ${ui.animTiles ? 'in' : ''}" ${anim} role="button" tabindex="0" data-a="day" data-id="${e.id}" data-date="${d || ''}"${FINE ? ' draggable="true"' : ''}>${when}<span class="plate">${picOf(e)}</span><b>${esc(p.title)}</b>${sub ? `<small>${esc(sub)}</small>` : ''}</div>`;
}
const rangeShort = days => { if (!days.length) return 'Zeitraum wählen'; const a = FA.parse(days[0]), b = FA.parse(days[days.length - 1]);
  return a.getMonth() === b.getMonth() ? `${a.getDate()}.–${FA.dLong(days[days.length - 1])}` : `${FA.dLong(days[0]).replace(/(\. \S{3})\S*/, '$1')} – ${FA.dLong(days[days.length - 1]).replace(/(\. \S{3})\S*/, '$1')}`; };
function vHome() {
  if (ui.wk) return vNextWeek();
  const st = s(), t = FA.today(), days = FA.rangeDays(st);
  const left = days.filter(d => d >= t), planned = left.filter(d => FA.entryOn(st, d)).length;
  const flex = FA.flexEntries(st), te = FA.entryOn(st, t);
  const tp = te && FA.entryParts(st, te), tsub = te && sidesText(st, te);
  const next = days.filter(d => d > t);  // vergangene Tage und heute (steht in der Heute-Karte) nicht in der Liste
  const html = `
  <div class="wk-head"><h1 class="power">Woche</h1><div class="wk-right"><span class="edition" aria-label="Kalenderwoche ${isoWeek(days[0] || t)}">KW<b>${isoWeek(days[0] || t)}</b></span><button class="icon-btn" data-a="settings" aria-label="Einstellungen">${ic('gear')}</button></div></div>
  <button class="period-line" data-a="range" aria-label="Zeitraum ändern"><span>${rangeShort(days)} ›</span><small>${left.length ? `${planned} von ${left.length} geplant` : 'vorbei'}</small></button>
  ${days.includes(t) ? `<div class="hero ${ui.landed === t ? 'landed' : ''}" role="button" tabindex="0" ${te ? `data-a="day" data-id="${te.id}"` : `data-a="pick" data-date="${t}"`}>
    <span class="label">Heute · ${FA.wdLong(t)}</span><h2>${te ? esc(tp.title) : 'Was gibt’s heute?'}</h2><p>${te ? esc(tsub ? 'mit ' + tsub : tp.sub || '') : 'Tippen und ein Gericht wählen'}</p>
    <span class="hero-art ${te ? '' : 'empty'}">${te ? picOf(te) : `<span class="art">${ic('plus')}</span>`}</span></div>` : ''}
  ${next.length ? `<div class="section"><b>${days.includes(t) ? 'Die nächsten Tage' : 'Deine Woche'}</b></div>
  <div class="ptiles">${next.map((d, i) => dayTile(d, FA.entryOn(st, d), i)).join('')}</div>` : ''}
  ${wkNextBtn(st)}
  ${flex.length ? `<div class="section"><b>Ohne festen Tag</b><small>wird mit eingekauft</small></div>
  <div class="ptiles">${flex.map((e, i) => dayTile(null, e, i + next.length, true)).join('')}</div>` : ''}`;
  ui.animTiles = false; ui.landed = null;
  return homeWrap(html);
}
// „Nächste Woche“: die Tage direkt nach dem Zeitraum planen, ohne den Zeitraum (und damit die Einkaufsliste) zu verstellen
function wkNextBtn(st) {
  const nd = FA.nextDays(st), n = nd.filter(d => FA.entryOn(st, d)).length;
  return `<button class="wk-next" data-a="wkNext"><span>Nächste Woche${n ? ` <small>· ${n} geplant</small>` : ''}</span><span class="chev">›</span></button>`;
}
// Mac/breites Fenster: rechts neben der Woche die Einkaufsliste (abhaken geht direkt hier). Am Handy per CSS ausgeblendet.
function homeWrap(html) {
  const st = s(), P = FA.listPrefs(st), need = FA.shopping(st).filter(i => !i.have), open = need.filter(i => !i.checked);
  const groups = listGroups(st, need, P).map(g => {
    const its = g.items.filter(i => !i.checked || ui.justChecked.has(i.key));
    return its.length ? `<div class="hs-g"><h4><span class="e">${catIc(g.emoji)}</span>${esc(g.title)}</h4>${its.map(i => `<button class="hs-row ${i.checked ? 'done' : ''}" data-a="chk" data-k="${esc(i.key)}"><span class="cbox">${ic('check')}</span><span class="nm">${esc(i.name)}</span>${i.qty && i.qty !== '1×' ? `<span class="qty">${esc(i.qty)}</span>` : ''}</button>`).join('')}</div>` : '';
  }).join('');
  return `<div class="home-grid"><div class="home-main">${html}</div>
    <aside class="home-shop"><div class="hs-head"><div><b>Einkauf</b><small>${open.length ? `${open.length} offen` : 'alles erledigt'}</small></div>
      <button class="btn sm ghost" data-a="zettel">${ic('print')} Zettel</button><button class="btn sm" data-a="go" data-v="list">Liste ›</button></div>
      <div class="hs-body">${groups || '<p class="muted" style="margin:8px 4px">Nichts zu kaufen.</p>'}</div></aside></div>`;
}
function vNextWeek() {
  const st = s(), nd = FA.nextDays(st), n = nd.filter(d => FA.entryOn(st, d)).length;
  const html = `
  <div class="wk-head"><h1 class="power">Woche</h1><div class="wk-right"><span class="edition" aria-label="Kalenderwoche ${isoWeek(nd[0])}">KW<b>${isoWeek(nd[0])}</b></span><button class="icon-btn" data-a="settings" aria-label="Einstellungen">${ic('gear')}</button></div></div>
  <div class="period-line wk-nextline"><span>${rangeShort(nd)}</span><small>${n} von ${nd.length} geplant</small></div>
  <button class="wk-back" data-a="wkBack">‹ Zurück zu dieser Woche</button>
  <p class="wk-note">Nächste Woche kommt auf die Einkaufsliste, sobald sie dran ist.</p>
  <div class="ptiles">${nd.map((d, i) => dayTile(d, FA.entryOn(st, d), i)).join('')}</div>`;
  ui.animTiles = false; ui.landed = null;
  return homeWrap(html);
}
// Nächster Samstag/Montag für die Zeitraum-Auswahl (beim Design-Umbau 2.1 versehentlich entfernt)
function nextWeekday(dow) { let d = FA.today(); for (let i = 0; i < 8; i++, d = FA.addDays(d, 1)) if (FA.parse(d).getDay() === dow && i > 0) return d; return d; }
/* Gericht wählen: einfache Liste, sortiert nach „lange nicht gegessen“ */
// „zuletzt gegessen“-Schild: „noch nie“ nur zeigen, wenn überhaupt schon etwas gegessen wurde (sonst steht es überall)
function sinceTag(n) {
  if (n == null && !s().history.length) return '';
  return `<span class="when">${FA.fmtSince(n)}</span>`;
}
function pickList() {
  const st = s(), c = ui.sheet, q = c.q.trim().toLowerCase(), ds = d => FA.daysSince(st, d.id);
  const cur = c.entryId ? (st.plan.find(x => x.id === c.entryId) || {}).main : null;
  let list = FA.mains(st).filter(d => !q || d.name.toLowerCase().includes(q));
  if (!q && c.filter === 'fav') list = list.filter(d => d.fav);
  list.sort(!q && c.filter === 'long' ? (a, b) => (ds(b) ?? 9999) - (ds(a) ?? 9999) : (a, b) => a.name.localeCompare(b.name, 'de'));
  // schon diese Woche Geplantes nach unten
  const isPl = d => d.id !== cur && FA.plannedDays(st, d.id).length > 0;
  list = [...list.filter(d => !isPl(d)), ...list.filter(isPl)];
  return list.map(d => {
    const planned = isPl(d), side = d.defaultSide && st.dishes[d.defaultSide];
    return `<button class="prow ${d.id === cur ? 'cur' : ''} ${planned ? 'planned' : ''}" data-a="pChoose" data-id="${d.id}">${art(d)}<span class="pt"><b>${esc(d.name)}</b><small>${planned ? 'schon geplant: ' + esc(FA.plannedDays(st, d.id).join(', ')) : side ? 'mit ' + esc(side.name) : 'ohne feste Beilage'}</small></span>${sinceTag(ds(d))}</button>`;
  }).join('') || `<p class="muted" style="text-align:center;margin:20px 0">${q ? `Nichts gefunden. <button class="link" data-a="newDish" data-type="main">„${esc(c.q)}“ als neues Gericht anlegen</button>` : 'Noch keine Favoriten – in „Gerichte“ mit ♥ markieren.'}</p>`;
}
function wizSteps(c) { const st = s(), out = []; if (!c.preset) out.push('type'); out.push('name', 'how', 'ings', 'extras'); if (c.type !== 'side' && FA.sides(st).length) out.push('sides'); out.push('photo', 'done'); return out; }
function wizGo(c, step) { c.step = step; c.msg = c.step === 'ings' ? c.msg : ''; renderSheet(); const b = document.querySelector('#sheet .sheet-body'); if (b) b.scrollTop = 0; }
function wizDish(c) {
  const g = FA.guessEmoji(c.name) || {};
  return { id: null, type: c.type || 'main', name: c.name.trim(), emoji: g.emoji || (c.type === 'side' ? '🥗' : '🍽️'), tint: g.tint || '#E9D9B8', fav: false,
    base: c.lines.map(({ ing, qty, unit }) => ({ ing, qty, unit })), optional: c.extras.map(({ ing, qty, unit }) => ({ ing, qty, unit })),
    sides: c.type === 'side' ? [] : c.sides, defaultSide: c.type === 'side' ? null : c.def, recipe: c.recipe || '', plate: c.plate || undefined, plateHint: (c.plateHint || '').trim() || undefined };
}
function wizFill(c, d) {  // Ergebnis aus KI/Foto übernehmen
  if (d.name && !c.name.trim()) c.name = d.name;
  c.lines.splice(0, c.lines.length, ...d.base.map(l => ({ ...l, opt: false })));
  c.extras.splice(0, c.extras.length, ...d.optional.map(l => ({ ...l, opt: false })));
  if (c.type !== 'side') c.sides = d.sides || [];
}
function orderExtras(c) { const st = s(); return [st.dishes[c.main], ...c.sides.map(id => st.dishes[id])].filter(Boolean).filter(d => d.optional.length); }
// Beilagen-Schritt nur, wenn das Gericht passende Beilagen hat (Pizza & Co. brauchen keinen) – oder man ihn ausdrücklich will
function orderSteps(c) { const st = s(), m = st.dishes[c.main], st2 = []; if (FA.sides(st).length && (c.forceSides || (m && m.sides.length) || c.sides.length)) st2.push('sides'); if (orderExtras(c).length) st2.push('extras'); return st2; }
function orderNextDay(c) {
  const st = s(), fr = c.date && c.date > FA.rangeEnd(st) ? FA.freeDays(st, FA.nextDays(st)) : FA.freeDays(st);
  return fr.find(d => !c.date || d > c.date) || fr[0] || null;
}
function orderSave(c) {
  const st = s(), sn = snap(), e = c.entryId && st.plan.find(y => y.id === c.entryId);
  const data = { kind: 'dish', main: c.main, sides: c.sides, opts: c.opts.filter(k => orderExtras(c).some(d => k.startsWith(d.id + ':'))), note: '', people: c.people || null };
  let id;
  if (e) { Object.assign(e, data); if (e.status === 'eaten') FA.markEaten(st, e.id); id = e.id; }
  else if (c.date) { FA.setDay(st, c.date, data); id = FA.entryOn(st, c.date).id; }
  else { id = FA.uid(); st.plan.push(Object.assign({ id, date: null, status: 'planned' }, data)); }
  ui.landed = c.date || id; c.placedId = id; c.step = 'done'; c.sn = c.sn || sn;  // Rückgängig = Stand vor dem ersten Speichern
  commit(); renderSheet();
}
function placeEntry(c, data, sn) {
  const st = s(), e = c.entryId && st.plan.find(y => y.id === c.entryId);
  if (e) { Object.assign(e, data); if (e.status === 'eaten') FA.markEaten(st, e.id); }
  else if (c.date) FA.setDay(st, c.date, data);
  else st.plan.push(Object.assign({ id: FA.uid(), date: null, status: 'planned' }, data));
  const date = e ? e.date : c.date, p = FA.entryParts(st, data);
  ui.landed = date || (e && e.id) || null;
  closeSheet(); commit();
  FA.toast(`${date ? FA.dayName(date) : 'Ohne Tag'}: ${p.title}`, () => restore(sn));
}
function openSheet(o) { const was = !!ui.sheet; ui.sheet = o; renderSheet(!was); }

/* Was planmäßig gestern oder früher dran war, gilt automatisch als gegessen.
   Falls nicht: Tag antippen → „Doch nicht gegessen“. */
function autoEat() {
  if (FA.rollRange(s())) S.save();  // Zeitraum vorbei → rückt automatisch eine Woche weiter
  if (FA.mergeDuplicates(s())) S.save();  // doppelte Artikel (Varianten) zu einer Zeile zusammenlegen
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
    return `<button class="prow" data-a="editDish" data-id="${d.id}">${art(d)}<span class="pt"><b>${esc(d.name)}${d.fav ? ' <span class="fav">♥</span>' : ''}</b><small>${esc(sub)}</small></span>${sinceTag(FA.daysSince(st, d.id))}</button>`;
  }).join('') + `<button class="prow add" data-a="newChoice">${ic('plus')}<span class="pt"><b>${ui.libType === 'main' ? 'Neues Gericht' : 'Neue Beilage'}</b></span></button>`;
}
function vLib() {
  const st = s(), n = Object.values(st.dishes).filter(d => d.type === ui.libType).length;
  const hist = [...st.history].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 6);
  return `
  <div class="headline"><h1 class="power">Gerichte</h1><button class="new-btn" data-a="newChoice" aria-label="${ui.libType === 'main' ? 'Neues Gericht' : 'Neue Beilage'}">${ic('plus')}</button></div>
  <p class="period-text">${n} ${ui.libType === 'main' ? 'Hauptgerichte' : 'Beilagen'}</p>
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
  const changed = !i.manual && i.extra;
  // Menge direkt am Namen wie auf einem Zettel; „1ד lassen wir weg (eine Packung ist selbstverständlich)
  const showQty = P.qty && i.qty && (i.count == null || i.count !== 1 || changed || i.pu);
  return `<div class="item ${i.checked ? 'done' : ''}" data-key="${esc(i.key)}">
    <button class="cbox" data-a="chk" data-k="${esc(i.key)}" aria-label="Abhaken">${ic('check')}</button>
    <div class="txt" data-a="chk" data-k="${esc(i.key)}"><span class="nm">${esc(i.name)}</span>${showQty ? `<span class="qt ${changed ? 'changed' : ''}">${esc(i.qty)}</span>` : ''}
      ${(() => { const pl = FA.prodLine(FA.prodFor(s(), i.name)); return pl ? `<span class="prodl">${esc(pl)}</span>` : ''; })()}
      ${P.src ? `<span class="src ${P.src === 'auto' ? 'src-auto' : ''}">${esc(src)}</span>` : ''}</div>
    ${ui.editList ? `<button class="row-del del-red" data-a="rowDel" data-k="${esc(i.key)}" aria-label="Entfernen">${ic('trash')}</button>`
      : `<button class="edit-btn" data-a="item" data-k="${esc(i.key)}" aria-label="Menge und Details">${ic('edit')}</button>`}
  </div>`;
}
const listGroups = (st, items, P) => FA.listGroups(st, items, P);
/* Einkaufsmodus: nur die Liste zum Abhaken, groß, ohne Leisten; Display bleibt an */
function vShop() {
  const st = s(), all = FA.shopping(st).filter(i => !i.have), open = all.filter(i => !i.checked), done = all.filter(i => i.checked);
  const P = Object.assign({}, FA.listPrefs(st), { group: 'cat' });
  const row = i => { const pr = FA.prodFor(s(), i.name), pl = FA.prodLine(pr);
    return `<button class="sm-row ${i.checked ? 'done' : ''} ${pl ? 'has-prod' : ''}" data-a="chk" data-k="${esc(i.key)}"><span class="cbox">${ic('check')}</span><span class="nm">${esc(i.name)}${pl ? `<small>${esc(pl)}</small>` : ''}</span>${i.qty && i.qty !== '1×' ? `<span class="qty">${esc(i.qty)}</span>` : ''}${pr && pr.img ? `<img class="sm-img" src="${esc(pr.img)}" alt="" referrerpolicy="no-referrer" loading="lazy">` : ''}</button>`; };
  return `
  <div class="sm-top"><div class="sm-count"><b id="sm-n">${done.length}</b><span>von ${all.length} im Wagen</span></div><div class="track"><i id="sm-bar" style="width:${all.length ? Math.round(done.length / all.length * 100) : 0}%"></i></div><button class="btn sm" data-a="shopEnd">Beenden</button></div>
  <div class="sm-done" id="sm-done" ${open.length ? 'hidden' : ''}>${ic('check')}<b>Alles im Wagen!</b><button class="btn primary" data-a="shopEnd">Fertig eingekauft</button></div>
  ${FA.listGroups(st, all, P).map(g => { const full = g.items.every(i => i.checked);  // fertige Abteilung klappt auf eine Zeile zusammen
    return `<section class="sm-g ${full ? 'full' : ''}"><button class="sm-h" data-a="smFold">${catIc(g.ic)}<span>${esc(g.title)}</span><em>${full ? `${ic('check')} alles` : `${g.items.filter(i => !i.checked).length}`}</em></button><div class="sm-rows">${g.items.map(row).join('')}</div></section>`; }).join('')}
  <div class="sm-add"><input id="l-add" placeholder="Noch was vergessen? z. B. Kaffee" autocomplete="off" enterkeyhint="done"><button class="btn scan-btn" data-a="scan" aria-label="Strichcode scannen">${ic('barcode')}</button><button class="btn primary" data-a="addItem" aria-label="Hinzufügen">${ic('plus')}</button></div>`;
}
let wakeLock = null;
async function keepAwake(on) {
  try {
    if (on && 'wakeLock' in navigator) { if (!wakeLock) { wakeLock = await navigator.wakeLock.request('screen'); wakeLock.addEventListener('release', () => { wakeLock = null; }); } }
    else if (!on && wakeLock) { await wakeLock.release(); wakeLock = null; }
  } catch (e) { /* nicht unterstützt oder abgelehnt – Modus funktioniert trotzdem */ }
}
document.addEventListener('visibilitychange', () => { if (ui.shop && document.visibilityState === 'visible') keepAwake(true); });
function vList() {
  if (ui.shop) return vShop();
  const st = s(), P = FA.listPrefs(st), all = FA.shopping(st);
  const need = all.filter(i => !i.have), have = all.filter(i => i.have);
  const done = need.filter(i => i.checked).length;
  let days = FA.rangeDays(st).filter(d => d >= FA.today()); if (P.days) days = days.slice(0, P.days);
  const shown = P.checked === 'hide' ? need.filter(i => !i.checked || ui.justChecked.has(i.key)) : need;
  // Gerade (in diesem Besuch der Liste) abgehakte bleiben an ihrem Platz – erst beim nächsten Öffnen ans Ende
  const settled = i => i.checked && !ui.justChecked.has(i.key);
  const sortDone = its => P.checked === 'end' ? [...its.filter(i => !settled(i)), ...its.filter(settled)] : its;
  return `
  <div class="headline"><h1 class="power">Einkauf</h1></div>
  <p class="period-text">${days.length ? `Für ${FA.wd(days[0])} ${FA.dm(days[0])} – ${FA.wd(days[days.length - 1])} ${FA.dm(days[days.length - 1])}` : 'Kein Zeitraum'}${P.days ? ` · nächste ${P.days} Tage` : ''}</p>
  <section class="shophero">
    <div class="sh-top"><div><strong id="l-open">${need.length - done}</strong><small>Artikel offen · <span id="l-done">${done}</span> im Wagen</small></div>
      ${need.length - done > 0 && !ui.editList ? `<button class="btn shop-go" data-a="shopStart">${FA.iconSvg('sonst')} Einkaufen gehen</button>` : ''}</div>
    <div class="track"><i id="l-bar" style="width:${need.length ? Math.round(done / need.length * 100) : 0}%"></i></div>
  </section>
  ${ui.editList ? `<div class="list-tools"><button class="lt on" data-a="editList">${ic('check')}<span>Fertig</span></button></div>` : `<div class="list-tools">
    ${need.length && FA.shopping(st).some(i => !i.manual && !i.checked) ? `<button class="lt" data-a="stock">${ic('home')}<span>Vorrat</span></button>` : ''}
    <button class="lt" data-a="zettel">${ic('print')}<span>Zettel</span></button>
    ${need.length ? `<button class="lt" data-a="editList">${ic('edit')}<span>Bearbeiten</span></button>` : ''}</div>`}
  <section class="card list-head">
    ${ui.editList ? `<div class="edit-bar">${done ? `<button class="btn sm ghost" data-a="clearDone">Abgehakte entfernen (${done})</button>` : ''}${st.list.manual.length ? `<button class="btn sm ghost danger" data-a="delAllManual">Alle selbst ergänzten entfernen</button>` : ''}<span class="muted">Mülltonne = Artikel entfernen</span></div>` : ''}
    <div class="addrow"><div class="inp"><input id="l-add" placeholder="z. B. 2 Gurken" autocomplete="off" enterkeyhint="done"><button type="button" class="cat-hint" id="l-cat" data-a="catNew" hidden></button><div class="l-sugg" id="l-sugg" hidden></div></div><button class="btn scan-btn" data-a="scan" aria-label="Strichcode scannen">${ic('barcode')}</button><button class="btn primary" data-a="addItem" aria-label="Hinzufügen">${ic('plus')}</button></div>
    ${(() => { const f = FA.frequentItems(st); return f.length ? `<div class="freq"><button class="freq-edit" data-a="savedItems" aria-label="Häufig gekaufte Artikel bearbeiten">Häufig ✎</button>${f.map(n => `<button class="chip" data-a="addFreq" data-n="${esc(n)}">+ ${esc(n)}</button>`).join('')}</div>` : ''; })()}
  </section>
  <div class="cols">${listGroups(st, shown, P).map(g => `<section class="group"><h3><span class="e">${catIc(g.emoji)}</span>${esc(g.title)}<span class="n">${g.items.filter(i => !i.checked).length}</span></h3>${sortDone(g.items).map(i => itemRow(i, P)).join('')}</section>`).join('') || '<p class="muted">Nichts zu kaufen. Plane ein paar Abende oder schreib etwas dazu.</p>'}</div>
  ${P.checked === 'hide' && done ? `<p class="hint">${done} abgehakte Artikel ausgeblendet.</p>` : ''}
  ${have.length ? `<section class="have-sec"><p class="eyebrow" style="margin-bottom:6px">Haben wir schon · wird nicht gedruckt</p>${have.map(i => `<div class="item"><div class="txt"><span class="nm">${esc(i.name)}</span></div><button class="have-btn" data-a="buyAgain" data-k="${esc(i.key)}">Doch kaufen</button></div>`).join('')}</section>` : ''}`;
}

/* ---------- Render ---------- */
const VIEWS = { home: vHome, lib: vLib, list: vList };
function render(anim) {
  if (!VIEWS[ui.view]) ui.view = 'home';
  autoEat();
  const m = document.getElementById('main');
  if (anim) ui.animTiles = true;
  m.innerHTML = VIEWS[ui.view]();
  if (anim) { m.classList.remove('enter'); void m.offsetWidth; m.classList.add('enter'); window.scrollTo({ top: ui.restoreScroll ? ((ui.scrolls || {})[ui.view] || 0) : 0 }); ui.restoreScroll = false; }
  markLoaded(m);
  renderNav();
  document.body.classList.toggle('editing', !!ui.editList && ui.view === 'list');
  if (ui.sheet && ['compose', 'pick', 'range', 'day', 'move', 'order', 'stock'].includes(ui.sheet.t)) renderSheet();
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
  return list.map(d => `<button class="prow ${c.main === d.id ? 'cur' : ''}" data-a="cPick" data-id="${d.id}">${art(d)}<span class="pt"><b>${esc(d.name)}</b></span>${sinceTag(ds(d))}</button>`).join('')
    + (collapsed ? `<button class="link" data-a="cShowAll" style="margin:8px 4px 0">Anderes Hauptgericht wählen</button>` : '')
    || `<p class="muted">Nichts gefunden. <button class="link" data-a="newDish" data-type="main">„${esc(c.q)}“ als neues Gericht anlegen</button></p>`;
}
const shareIc = '<svg class="i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12M7.5 7.5 12 3l4.5 4.5"/><path d="M5 12v7a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-7"/></svg>';
const prefsIc = '<svg class="i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/></svg>';
// Abteilungs-Symbole (Linien) statt Emojis; nimmt Kategorie-ID oder das alte Emoji (Symbole liegen in core.js)
const catIc = x => {
  if (x === '✍️') return ic('edit'); if (x === '🍽') return ic('dish');
  const k = FA.CATS.find(c => c.id === x || c.emoji === x) || FA.catOf(x);
  return FA.iconSvg(k.id);
};
// Farbkopf im Stil der Heute-Karte für Fenster (Tag, Gericht)
const sheetHero = (label, title, sub, artHtml, d) => `<div class="hero sheet-hero">${d ? `<span class="cal"><i>${FA.wd(d)}</i><em>${FA.parse(d).getDate()}</em></span>` : ''}<span class="label">${label}</span><h2>${title}</h2>${sub ? `<p>${sub}</p>` : ''}<span class="hero-art">${artHtml}</span></div>`;
const closeOnly = (extra = '') => `<div style="flex:1"></div>${extra}<button class="ibtn" data-a="close" aria-label="Schließen">${ic('x')}</button>`;
const sheetHead = (eyebrow, title) => `<div style="flex:1"><p class="eyebrow">${eyebrow}</p><h3>${title}</h3></div><button class="ibtn" data-a="close" aria-label="Schließen">${ic('x')}</button>`;
const dateLabel = d => d ? `${FA.wdLong(d)}, ${FA.dLong(d)}` : 'Ohne festen Tag';
const SHEETS = {
  pick() {
    const st = s(), c = ui.sheet, e = c.entryId && st.plan.find(x => x.id === c.entryId);
    return {
      head: sheetHead(dateLabel(e ? e.date : c.date), e ? 'Anderes Gericht' : 'Was gibt’s?'),
      body: `<label class="search" style="max-width:none">${ic('search')}<input id="p-q" type="search" placeholder="Gericht suchen …" value="${esc(c.q)}" autocomplete="off"></label>
        <div class="seg seg-full">${[['long', 'Lange nicht'], ['fav', '♥ Favoriten'], ['az', 'A–Z']].map(([k, l]) => `<button class="${c.filter === k ? 'on' : ''}" data-a="pFilter" data-f="${k}">${l}</button>`).join('')}</div>
        <div class="pick-specials"><button data-a="pSpecial" data-k="leftovers"><span class="e">${ic('pot')}</span>Reste</button><button data-a="pSpecial" data-k="out"><span class="e">${ic('pin')}</span>Auswärts</button><button data-a="pSpecial" data-k="sides"><span class="e">${ic('lib')}</span>Nur Beilagen</button></div>
        <div class="plist" id="p-list">${pickList()}</div>`,
    };
  },
  day() {
    const st = s(), e = st.plan.find(x => x.id === ui.sheet.id);
    if (!e) return { head: sheetHead('', ''), body: '' };
    const p = FA.entryParts(st, e), sub = sidesText(st, e);
    const act = (a, em, title, small, more = '') => `<button class="act" data-a="${a}" data-id="${e.id}" ${more}><span class="e">${ic(em)}</span><span>${title}${small ? `<small>${small}</small>` : ''}</span><span class="chev">›</span></button>`;
    return {
      head: closeOnly(),
      body: `${sheetHero(e.date ? `Abendessen · ${FA.wdLong(e.date)}` : 'Ohne festen Tag', esc(p.title), esc([sub && 'mit ' + sub, e.kind === 'dish' ? `${e.people || FA.household(st)} Personen` : ''].filter(Boolean).join(' · ')) + (e.status === 'eaten' ? ' · gegessen' : e.status === 'skipped' ? ' · nicht gegessen' : ''), entryArt(e), e.date)}
        <div class="acts-list">
          ${e.kind === 'dish' && e.main ? `<button class="act cook" data-a="cook" data-id="${e.id}"><span class="e">${ic('pot')}</span><span>Zutaten & Rezept<small>Mengen für ${e.people || FA.household(st)} Personen</small></span><span class="chev">›</span></button>` : ''}
          ${act('pick', 'dish', 'Anderes Gericht')}
          ${e.kind === 'dish' ? act('editEntry', 'edit', 'Beilagen, Extras, Personen') : e.kind === 'out' ? act('editEntry', 'edit', 'Notiz ändern', 'z. B. „Pizza bestellen“') : ''}
          ${act('moveSheet', 'move', e.date ? 'Anderer Tag' : 'Auf einen Tag legen', e.date ? 'verschieben oder tauschen' : '')}
          ${e.date ? `<button class="act" data-a="moveTo" data-id="${e.id}" data-date=""><span class="e">${ic('inbox')}</span><span>Ohne festen Tag<small>wird trotzdem eingekauft</small></span></button>` : ''}
          ${e.status === 'eaten' ? `<button class="act" data-a="notEaten" data-id="${e.id}"><span class="e">${ic('undo')}</span><span>Doch nicht gegessen</span></button>` : ''}
          <button class="act danger" data-a="del" data-id="${e.id}"><span class="e">${ic('trash')}</span><span>Entfernen</span></button>
        </div>`,
    };
  },
  // Zum Kochen: alles für diesen Abend auf einen Blick (Gericht, gewählte Beilagen und Extras), Mengen für die Personenzahl
  cook() {
    const st = s(), e = st.plan.find(x => x.id === ui.sheet.id);
    if (!e) return { head: sheetHead('', ''), body: '' };
    const hh = FA.household(st), ppl = e.people || hh, fac = ppl / hh, p = FA.entryParts(st, e);
    const amt = (l, ing) => {
      if (l.qty == null || l.qty === '') return '';
      let q = Number(l.qty) * fac, u = l.unit || (ing && ing.unit) || '';
      if ((u === 'g' || u === 'ml') && q >= 1000) { q = Math.round(q / 100) / 10; u = u === 'g' ? 'kg' : 'l'; }  // 1.125 g → 1,1 kg
      else q = u === 'g' || u === 'ml' ? (q >= 100 ? Math.round(q / 10) * 10 : Math.round(q)) : Math.round(q * 4) / 4;
      return FA.fmtNum(q) + (u ? ' ' + u : '');
    };
    const li = l => { const ing = st.ings[l.ing]; return `<li>${esc(ing ? ing.name : '?')}<span>${esc(amt(l, ing))}</span></li>`; };
    const sec = (d, label) => {
      const opt = d.optional.filter(l => e.opts.includes(d.id + ':' + l.ing));
      return `<div class="v-sec"><h4>${label} · ${esc(d.name)}</h4>${d.base.length + opt.length ? `<ul class="v-ings">${[...d.base, ...opt].map(li).join('')}</ul>` : '<p class="muted" style="margin:0">Keine Zutaten eingetragen.</p>'}
        ${d.recipe ? `<p class="v-note" style="margin-top:8px">${esc(d.recipe)}</p>` : ''}</div>`;
    };
    const main = st.dishes[e.main], sides = e.sides.map(x => st.dishes[x]).filter(Boolean);
    return {
      head: `<button class="ibtn" data-a="day" data-id="${e.id}" aria-label="Zurück">‹</button><div style="flex:1"><p class="eyebrow">${esc(e.date ? FA.wdLong(e.date) : 'Ohne festen Tag')} · ${ppl} Personen</p><h3>Zutaten & Rezept</h3></div><button class="ibtn" data-a="close" aria-label="Schließen">${ic('x')}</button>`,
      body: `${main ? sec(main, 'Gericht') : ''}${sides.map(d => sec(d, 'Beilage')).join('')}
        ${ppl !== hh ? `<p class="muted" style="font-size:13px;margin-top:12px">Mengen umgerechnet von ${hh} auf ${ppl} Personen.</p>` : ''}`,
      foot: main ? `<button class="btn ghost" data-a="editDish" data-id="${main.id}" style="flex:1">${ic('edit')} Gericht ansehen / ändern</button>` : '',
    };
  },
  move() {
    const st = s(), e = st.plan.find(x => x.id === ui.sheet.id);
    if (!e) return { head: sheetHead('', ''), body: '' };
    const t = FA.today(), days = [...FA.rangeDays(st), ...FA.nextDays(st)].filter(d => d >= t && d !== e.date);
    return {
      head: sheetHead(esc(FA.entryParts(st, e).title), 'Auf welchen Tag?'),
      body: `<div class="acts-list">${days.map(d => { const o = FA.entryOn(st, d); return `<button class="act" data-a="moveTo" data-id="${e.id}" data-date="${d}">${o ? entryArt(o) : `<span class="art plus">${ic('plus')}</span>`}<span>${FA.wdLong(d)}, ${FA.dm(d)}<small>${o ? 'tauschen mit ' + esc(FA.entryParts(st, o).title) : 'noch frei'}</small></span></button>`; }).join('')}
        ${e.date ? `<button class="act" data-a="moveTo" data-id="${e.id}" data-date=""><span class="e">${ic('inbox')}</span><span>Ohne festen Tag</span></button>` : ''}</div>`,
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
        <p class="muted" style="margin:14px 2px 0">${rangeText(days)}</p>
        ${clearable(st).length ? `<div class="acts-list" style="margin-top:18px"><button class="act danger" data-a="clearWeek"><span class="e">${ic('trash')}</span><span>Woche leeren<small>${clearable(st).length} geplante Mahlzeiten entfernen</small></span></button></div>` : ''}`,
      foot: `<span class="sum"></span><button class="btn primary" data-a="close">Fertig</button>`,
    };
  },
  saved() {
    const st = s(), list = FA.savedItems(st);
    return {
      head: sheetHead('Für Vorschläge und „Häufig“', 'Gespeicherte Artikel'),
      body: `<p class="muted" style="margin:0 0 10px;font-size:14px">Alles, was ihr schon einmal selbst eingetippt habt. Falsches einfach löschen – es wird dann nicht mehr vorgeschlagen.</p>
        ${list.length ? `<div class="saved-list">${list.map(f => { const k = FA.catOf(FA.categorize(f.name, st)); return `<div class="saved-row"><span class="e">${catIc(k.id)}</span><span class="pt"><b>${esc(f.name)}</b><small>${f.n}× eingetippt</small></span><button class="row-del" data-a="savedDel" data-n="${esc(f.name)}" aria-label="Löschen">${ic('trash')}</button></div>`; }).join('')}</div>`
          : '<p class="muted">Noch nichts gespeichert.</p>'}`,
      foot: `<span class="sum"></span><button class="btn primary" data-a="close">Fertig</button>`,
    };
  },
  // Gescanntes Produkt bestätigen: Name für die Liste (wird mit dem Code gemerkt), Sorte/Foto von Open Food Facts
  scanItem() {
    const c = ui.sheet, p = c.prod;
    const head = sheetHead('Strichcode ' + esc(c.code), c.busy ? 'Suche Produkt …' : p && p.found ? 'Gefunden' : p && p.known ? 'Kenn ich schon' : 'Unbekanntes Produkt');
    if (c.busy) return { head, body: `<div class="wiz-busy"><span class="df-plate-spin"></span><b>Frage Open Food Facts …</b></div>` };
    const line = FA.prodLine(p);
    return {
      head,
      body: `${p && (p.img || line) ? `<div class="sc-prod">${p.img ? `<img src="${esc(p.img)}" alt="" referrerpolicy="no-referrer">` : `<span class="sc-noimg">${ic('barcode')}</span>`}<div><b>${esc(line || 'Produkt')}</b>${p.img ? '<small>Foto: Open Food Facts</small>' : ''}</div></div>` : ''}
        <label class="sc-name"><span>${p && (p.found || p.known) ? 'So steht es auf der Liste' : p && p.offline ? 'Kein Netz – wie heißt das Produkt?' : 'Nicht in der Datenbank – wie heißt es?'}</span>
        <input id="sc-name" type="text" maxlength="60" autocomplete="off" value="${esc(c.name || '')}" placeholder="z. B. Haferdrink"></label>
        ${p && p.opts && p.opts.length > 1 ? `<div class="sc-opts">${p.opts.map(o => `<button class="chip ${o === c.name ? 'on' : ''}" data-a="scanOpt" data-n="${esc(o)}">${esc(o)}</button>`).join('')}</div>` : ''}
        <p class="muted" style="font-size:13px;margin:8px 2px 0">Kurz halten (z. B. „Hafermilch“ statt „Oatly Barista Edition“). Die Sorte merkt sich die App beim Namen – auf der Liste steht sie klein darunter.</p>`,
      foot: `<button class="btn ghost" data-a="scan" style="flex:1">${ic('barcode')} Nochmal</button><button class="btn primary" data-a="scanAdd" style="flex:1.4" id="sc-go" ${(c.name || '').trim() ? '' : 'disabled'}>Auf die Liste</button>`,
    };
  },
  item() {
    const st = s(), it = FA.shopping(st).find(x => x.key === ui.sheet.key);
    if (!it) return { head: sheetHead('', ''), body: '<p class="muted">Der Artikel steht nicht mehr auf der Liste.</p>' };
    const k = FA.catOf(it.cat), weight = it.manual && it.count == null;
    const val = it.have ? 0 : weight ? it.qty : it.count;
    return {
      head: sheetHead(esc(k.name), esc(it.name)),
      body: `<div class="stepper-big"><button data-a="itemStep" data-d="-1" aria-label="weniger">−</button>
          <div class="val"><b>${esc(weight ? val : it.pu && !it.have ? it.qty : FA.fmtNum(val) + '×')}</b><small>${it.have ? 'haben wir schon' : 'kaufen'}</small></div>
          <button data-a="itemStep" data-d="1" aria-label="mehr">+</button></div>
        ${!it.manual ? `<div class="breakdown">${it.detail.map(([l, n]) => `<div>${esc(l)}<span>${esc(n)}</span></div>`).join('')}
          ${it.cook && it.detail.length > 1 ? `<div>Zusammen fürs Kochen<span>${esc(it.cook)}</span></div>` : ''}
          ${it.extra > 0 ? `<div>Extra dazu<span class="plus">+${FA.fmtNum(it.extra)}×</span></div>` : ''}
          ${it.extra < 0 && !it.have ? `<div>Haben wir schon<span class="minus">−${FA.fmtNum(-it.extra)}×</span></div>` : ''}
          <div class="tot">Zu kaufen<span>${it.have ? 'nichts' : it.qty}</span></div></div>
          ${it.extra || it.have ? `<button class="reset" data-a="itemReset">Zurück auf ${FA.fmtNum(it.base)}× für die Gerichte</button>` : ''}` : ''}
        ${(() => { const pr = FA.prodFor(st, it.name); return pr ? `<div class="sc-prod item-prod">${pr.img ? `<img src="${esc(pr.img)}" alt="" referrerpolicy="no-referrer">` : `<span class="sc-noimg">${ic('barcode')}</span>`}<div><small>Genau diese Sorte</small><b>${esc(FA.prodLine(pr) || pr.name)}</b>${pr.img ? '<small>Foto: Open Food Facts</small>' : ''}</div><button class="link" data-a="prodForget">Vergessen</button></div>` : ''; })()}
        <div class="acts-list">
          <button class="act" data-a="itemCat"><span class="e">${catIc(k.id)}</span><span>Kategorie<small>${esc(k.name)}</small></span><span class="chev">›</span></button>
          ${it.manual ? `<button class="act danger" data-a="mdel" data-id="${it.id}"><span class="e">${ic('trash')}</span><span>Von der Liste entfernen</span></button>`
            : !it.have ? `<button class="act" data-a="itemHave"><span class="e">${ic('home')}</span><span>Haben wir schon<small>nichts davon kaufen</small></span></button>` : ''}
        </div>`,
      foot: `<span class="sum"></span><button class="btn primary" data-a="close">Fertig</button>`,
    };
  },
  cat() {
    const st = s(), c = ui.sheet, m = c.id && st.list.manual.find(x => x.id === c.id);
    const name = m ? m.name : c.name, cur = m ? m.cat : c.back ? FA.catOf(FA.categorize(c.name, st)).id : (ui.newCat || FA.guessCat(st, c.name));
    return {
      head: sheetHead(m || c.back ? 'Kategorie' : 'Wird einsortiert unter …', esc(name)),
      body: `<div class="c-h" style="margin-top:4px">Kategorie <small>wird für „${esc(name)}“ gemerkt</small></div>
        <div class="cat-grid">${FA.CATS.map(k => `<button class="cat-tile ${k.id === cur ? 'on' : ''}" data-a="catSet" data-c="${k.id}"><span class="e">${catIc(k.id)}</span>${esc(k.name)}</button>`).join('')}</div>
        ${m && !c.back ? `<div class="acts-list" style="margin-top:16px"><button class="act danger" data-a="mdel" data-id="${m.id}"><span class="e">${ic('trash')}</span><span>Von der Liste entfernen</span></button></div>` : ''}`,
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
  /* Gericht-Assistent: eine Frage pro Schritt, oben wächst die Vorschau-Karte mit */
  wiz() {
    const st = s(), c = ui.sheet, steps = wizSteps(c), i = steps.indexOf(c.step), main = c.type === 'main';
    const tmp = { type: c.type || 'main', name: c.name || '', plate: c.plate, tint: '#E9D9B8', emoji: '' };
    const nIng = c.lines.length, sideN = c.sides.map(id => st.dishes[id] && st.dishes[id].name).filter(Boolean);
    const sub = [nIng ? `${nIng} ${nIng === 1 ? 'Zutat' : 'Zutaten'}` : '', c.extras.length ? `${c.extras.length} Extras` : '', sideN.length ? 'mit ' + sideN.slice(0, 2).join(' oder ') : ''].filter(Boolean).join(' · ');
    const hero = `<div class="hero sheet-hero wiz-hero"><span class="label">${c.step === 'done' ? 'Gespeichert' : c.type === 'side' ? 'Neue Beilage' : c.type ? 'Neues Hauptgericht' : 'Neu'}</span><h2 id="wiz-title">${c.name ? esc(c.name) : '…'}</h2>${sub ? `<p>${esc(sub)}</p>` : ''}<span class="hero-art">${c.busyPlate ? '<span class="art"><span class="df-plate-spin"></span></span>' : FA.dishArt(tmp)}</span></div>`;
    const dots = c.step === 'done' ? '' : `<div class="wiz-dots">${steps.filter(x => x !== 'done').map((x, n) => `<i class="${n <= i ? 'on' : ''}"></i>`).join('')}</div>`;
    const q = { link: 'Rezept aus Link', type: 'Was legst du an?', name: main ? 'Wie heißt das Gericht?' : 'Wie heißt die Beilage?', how: 'Wie kommen die Zutaten rein?', ings: 'Was kommt rein?', extras: 'Gibt’s Extras zum Dazuwählen?', sides: 'Was passt dazu?', photo: 'Noch ein Foto?', done: 'Fertig!' }[c.step];
    const head = `${(i > 0 || c.step === 'link') && c.step !== 'done' ? `<button class="ibtn" data-a="wizBack" aria-label="Zurück">‹</button>` : ''}<div style="flex:1"><h3>${q}</h3></div><button class="ibtn" data-a="close" aria-label="Schließen">${ic('x')}</button>`;
    const next = (label = 'Weiter ›') => `${c.name ? `<button class="btn ghost" data-a="wizSave">Speichern</button>` : ''}<button class="btn primary" data-a="wizNext" style="flex:1">${label}</button>`;
    let body = '', foot = '', mount;
    if (c.step === 'type') body = `<div class="o-grid"><button class="o-tile" data-a="wizType" data-t="main"><span class="o-art o-none">${ic('dish')}</span><b>Hauptgericht</b><small>z. B. Lasagne</small></button><button class="o-tile" data-a="wizType" data-t="side"><span class="o-art o-none">${ic('lib')}</span><b>Beilage</b><small>z. B. Reis</small></button></div>`;
    if (c.step === 'name') { body = `<input id="wiz-name" class="wiz-name" placeholder="${main ? 'z. B. Lasagne' : 'z. B. Kartoffelpüree'}" value="${esc(c.name)}" autocomplete="off" enterkeyhint="next">
      <button class="wiz-linkbtn" data-a="wizLinkStep">${FA.iconSvg('note')}<span><b>Oder: Rezept-Link einfügen</b><small>Chefkoch, Blog … – Name und Zutaten kommen von selbst</small></span><span class="chev">›</span></button>`; foot = `<button class="btn primary" data-a="wizNext" style="flex:1" ${c.name.trim() ? '' : 'disabled'} id="wiz-go">Weiter ›</button>`; mount = b => setTimeout(() => { const el = b.querySelector('#wiz-name'); el && el.focus(); }, 60); }
    if (c.step === 'link') {
      body = c.busy ? `<div class="wiz-busy"><span class="df-plate-spin"></span><b>${esc(c.busy)}</b></div>` : `<p class="muted wiz-hint">Link zum Rezept einfügen, z. B. von Chefkoch oder einem Foodblog. Instagram & Co. klappen meist nicht – dann lieber ein Screenshot.</p>
        <button class="btn primary wiz-paste" data-a="wizPaste">${FA.iconSvg('note')} Link aus der Zwischenablage einfügen</button>
        <input id="wiz-link" class="wiz-link" type="url" inputmode="url" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="oder hier einfügen: https://…" value="${esc(c.link || '')}">
        ${c.msg ? `<p class="wiz-msg">${esc(c.msg)}</p>` : ''}`;
      foot = c.busy ? '' : `<button class="btn primary" data-a="wizLinkGo" style="flex:1" ${c.link && c.link.trim() ? '' : 'disabled'} id="wiz-link-go">Rezept holen</button>`;
    }
    if (c.step === 'how') {
      body = c.busy ? `<div class="wiz-busy"><span class="df-plate-spin"></span><b>${esc(c.busy)}</b></div>` : `<div class="nc-list">
        <button class="nc" data-a="wizAi">${ic('spark')}<span class="nc-t"><b>KI macht’s</b><small>Schlägt Zutaten für „${esc(c.name)}“ vor – alles änderbar</small></span></button>
        <label class="nc">${FA.iconSvg('camera')}<span class="nc-t"><b>Rezept fotografieren</b><small>Foto oder Screenshot – die KI liest es</small></span><input type="file" id="wiz-file" accept="image/*" hidden></label>
        <button class="nc" data-a="wizNext">${ic('edit')}<span class="nc-t"><b>Selbst eintragen</b><small>Zutaten einzeln eingeben</small></span></button></div>${c.msg ? `<p class="wiz-msg">${esc(c.msg)}</p>` : ''}`;
    }
    if (c.step === 'ings' || c.step === 'extras') {
      const ex = c.step === 'extras';
      body = `${c.msg && !ex ? `<p class="wiz-msg ok">${esc(c.msg)}</p>` : ''}<p class="muted wiz-hint">${ex ? 'Zum Beispiel Parmesan oder Bacon – wählt ihr beim Einplanen dazu. Kein Muss, einfach weiter.' : main ? `Für ${FA.household(st)} Personen. Mengen sind freiwillig – ohne Menge kommt 1× auf die Liste.` : 'Mengen sind freiwillig.'}</p><div id="wiz-ie"></div>`;
      foot = next();
      mount = b => FA.mountIngEditor(b.querySelector('#wiz-ie'), s(), ex ? c.extras : c.lines, { optional: false, quickOnFocus: !ex, quick: !ex, placeholder: ex ? '+ Extra hinzufügen …' : '+ Zutat hinzufügen …', empty: ex ? 'Noch keine Extras.' : 'Noch keine Zutaten.' });
    }
    if (c.step === 'sides') {
      body = `<div class="o-grid">${FA.sides(st).map(x => `<button class="o-tile ${c.sides.includes(x.id) ? 'on' : ''}" data-a="wizSide" data-id="${x.id}"><span class="o-art">${art(x)}</span><b>${esc(x.name)}</b>${c.def === x.id ? '<small>★ Standard</small>' : ''}</button>`).join('')}</div>
        ${c.sides.length ? `<div class="c-h">Standard <small>wird beim Einplanen vorausgewählt (freiwillig)</small></div><div class="chips"><button class="chip ${!c.def ? 'on' : ''}" data-a="wizStd" data-id="">keiner</button>${c.sides.map(id => `<button class="chip ${c.def === id ? 'on' : ''}" data-a="wizStd" data-id="${id}">★ ${esc(st.dishes[id].name)}</button>`).join('')}</div>` : ''}`;
      foot = next();
    }
    if (c.step === 'photo') {
      body = `<div class="nc-list"><button class="nc" data-a="wizPlate" ${c.busyPlate ? 'disabled' : ''}>${ic('spark')}<span class="nc-t"><b>${c.plate ? 'Nochmal erzeugen' : 'Teller erzeugen'}</b><small>${c.busyPlate ? 'Wird gekocht … bis zu einer Minute' : 'KI macht ein Foto passend zu Name und Zutaten'}</small></span></button></div>
        <label class="wiz-hint"><span>Was soll drauf? <small>optional – hilft bei Namen wie „Fingerfood“</small></span><input id="wiz-hint" type="text" maxlength="200" autocomplete="off" placeholder="z. B. Chicken Wings, Mini-Schnitzel, Gemüsesticks" value="${esc(c.plateHint || '')}"></label>${c.msg ? `<p class="wiz-msg">${esc(c.msg)}</p>` : ''}`;
      foot = `<button class="btn primary" data-a="wizSave" style="flex:1" ${c.busyPlate ? 'disabled' : ''}>${ic('check')} ${c.plate ? 'Speichern' : 'Ohne Foto speichern'}</button>`;
    }
    if (c.step === 'done') {
      body = `<div class="acts-list">${main ? `<button class="act" data-a="planDish" data-id="${c.savedId}"><span class="e">${ic('plan')}</span><span>Gleich einplanen<small>Tag aussuchen</small></span><span class="chev">›</span></button>` : ''}
        <button class="act" data-a="newChoice"><span class="e">${ic('plus')}</span><span>Noch ${main ? 'ein Gericht' : 'eine Beilage'} anlegen</span><span class="chev">›</span></button>
        <button class="act" data-a="wizUndo"><span class="e">${ic('undo')}</span><span>Doch nicht speichern</span></button></div>`;
      foot = `<button class="btn primary" data-a="close" style="flex:1">Fertig</button>`;
    }
    return { head, body: hero + dots + body, foot, mount };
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
          <button class="tile ${c.kind === 'leftovers' ? 'on' : ''}" data-a="cKind" data-k="leftovers"><span class="e">${ic('pot')}</span>Reste</button>
          <button class="tile ${c.kind === 'out' ? 'on' : ''}" data-a="cKind" data-k="out"><span class="e">${ic('pin')}</span>Auswärts</button>
          <button class="tile ${c.main === '__none' && c.kind === 'dish' ? 'on' : ''}" data-a="cPick" data-id="__none"><span class="e">${ic('lib')}</span>Nur Beilagen</button>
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
          ${sideList.map(x => `<button class="chip ${c.sides.includes(x.id) ? 'on' : ''} ${rec.includes(x.id) ? 'rec' : ''}" data-a="cSide" data-id="${x.id}">${esc(x.name)}${m && m.defaultSide === x.id ? ' <small>★</small>' : ''}</button>`).join('')}
          <button class="chip" data-a="cNewSide" style="color:var(--accent)">${ic('plus')} Neue Beilage</button>
        </div>
        ${optSrc.length ? `<div class="c-h">Extras <small>nur Ausgewähltes kommt auf die Liste</small></div>
          ${optSrc.map(d => `<div style="margin-bottom:10px">${optSrc.length > 1 ? `<div class="muted" style="font-size:13px;margin:0 0 6px">${esc(d.name)}</div>` : ''}<div class="chips">${d.optional.map(l => { const k = d.id + ':' + l.ing; return `<button class="chip ${c.opts.includes(k) ? 'on' : ''}" data-a="cOpt" data-k="${k}">${esc(st.ings[l.ing].name)}</button>`; }).join('')}</div></div>`).join('')}` : ''}` : ''}
        ${c.kind === 'dish' && c.main ? `<div class="c-h">Personen <small>Mengen werden automatisch angepasst</small></div>
          <div style="display:flex;align-items:center;gap:10px"><span class="stepper"><button data-a="cPeople" data-n="-1" aria-label="weniger">−</button><span>${c.people || FA.household(st)} Pers.</span><button data-a="cPeople" data-n="1" aria-label="mehr">+</button></span>${c.people && c.people !== FA.household(st) ? `<button class="link" data-a="cPeople" data-n="0">zurück auf ${FA.household(st)}</button>` : ''}</div>` : ''}
      `,
      foot: `<div class="sum">${p ? `<b>${esc(p.title)}</b>${esc(p.sub)}${c.people && c.people !== FA.household(st) ? ` · ${c.people} Pers.` : ''}` : 'Noch nichts ausgewählt'}</div>
        ${c.entryId ? `<button class="btn ghost" data-a="del" data-id="${c.entryId}">Entfernen</button>` : ''}
        <button class="btn primary" data-a="cSave" ${p ? '' : 'disabled style="opacity:.5"'}>${ic('check')} Übernehmen</button>`,
    };
  },
  /* Bestell-Ablauf nach der Gerichtswahl: Beilage → Extras → fertig (+ „Weiter: nächster freier Tag“) */
  order() {
    const st = s(), c = ui.sheet, m = st.dishes[c.main];
    if (!m) return { head: closeOnly(), body: '' };
    const steps = orderSteps(c), idx = steps.indexOf(c.step);
    const tmp = { kind: 'dish', main: m.id, sides: c.sides, opts: c.opts, note: '' }, p = FA.entryParts(st, tmp);
    const dots = c.step === 'done' ? '' : `<div class="o-steps">${['Gericht', ...steps.map(x => x === 'sides' ? 'Beilage' : 'Extras')].map((l, i) => `<span class="${i <= idx + 1 ? 'on' : ''}">${i <= idx ? '✓ ' : ''}${l}</span>`).join('<i></i>')}</div>`;
    const hero = sheetHero(c.step === 'done' ? (c.date ? 'Eingeplant · ' + FA.wdLong(c.date) : 'Eingeplant · ohne festen Tag') : (c.date ? 'Abendessen · ' + FA.wdLong(c.date) : 'Ohne festen Tag'), esc(m.name), esc(p.sub || ''), art(m), c.date);
    const head = `${c.step !== 'done' ? `<button class="ibtn" data-a="oBack" aria-label="Zurück">‹</button>` : ''}<div style="flex:1"><p class="eyebrow">${c.date ? FA.wdLong(c.date) + ', ' + FA.dLong(c.date) : 'ohne festen Tag'}</p><h3>${c.step === 'sides' ? 'Was gibt’s dazu?' : c.step === 'extras' ? 'Noch Extras?' : 'Fertig!'}</h3></div><button class="ibtn" data-a="close" aria-label="Schließen">${ic('x')}</button>`;
    if (c.step === 'sides') {
      const all = FA.sides(st), rec = m.sides, list = [...all.filter(x => rec.includes(x.id)), ...all.filter(x => !rec.includes(x.id))];
      const last = idx === steps.length - 1;
      return { head, body: `${hero}${dots}
        <div class="o-grid">
          <button class="o-tile ${!c.sides.length ? 'on' : ''}" data-a="oNoSide"><span class="o-art o-none">${ic('x')}</span><b>Ohne Beilage</b></button>
          ${list.map(x => `<button class="o-tile ${c.sides.includes(x.id) ? 'on' : ''}" data-a="oSide" data-id="${x.id}"><span class="o-art">${art(x)}</span><b>${esc(x.name)}</b>${rec.includes(x.id) ? '<small>passt dazu</small>' : ''}</button>`).join('')}
        </div>
        <p class="muted" style="font-size:13px;margin:10px 2px 0">Mehrere möglich. Neue Beilagen legst du unter „Gerichte → Beilagen“ an.</p>`,
        foot: last ? `<button class="btn primary" data-a="oDone" style="flex:1">${ic('check')} Fertig</button>`
          : `<button class="btn ghost" data-a="oDone">Fertig</button><button class="btn primary" data-a="oNextStep" style="flex:1">Weiter ›</button>` };
    }
    if (c.step === 'extras') {
      const src = orderExtras(c);
      return { head, body: `${hero}${dots}
        ${src.map(d => `${src.length > 1 ? `<div class="c-h">${esc(d.name)}</div>` : '<div style="height:6px"></div>'}<div class="o-grid o-grid-sm">${d.optional.map(l => { const k = d.id + ':' + l.ing; return `<button class="o-tile sm ${c.opts.includes(k) ? 'on' : ''}" data-a="oOpt" data-k="${k}"><b>${esc(st.ings[l.ing].name)}</b></button>`; }).join('')}</div>`).join('')}
        <p class="muted" style="font-size:13px;margin:10px 2px 0">Nur Ausgewähltes kommt auf die Einkaufsliste.</p>
        ${steps.includes('sides') ? '' : `<button class="link" data-a="oAddSide" style="margin:12px 2px 0">+ Doch eine Beilage dazu?</button>`}`,
        foot: `<button class="btn primary" data-a="oDone" style="flex:1">${ic('check')} Fertig</button>` };
    }
    const nd = orderNextDay(c);
    return { head, body: `${hero}
      <div class="acts-list">
        ${nd ? `<button class="act" data-a="oNextDay" data-date="${nd}"><span class="e">${ic('plan')}</span><span>Weiter: ${FA.wdLong(nd)} planen<small>${FA.dLong(nd)} ist noch frei</small></span><span class="chev">›</span></button>` : ''}
        <button class="act" data-a="day" data-id="${c.placedId}"><span class="e">${ic('edit')}</span><span>Bearbeiten<small>Personen, anderer Tag, entfernen</small></span><span class="chev">›</span></button>
        ${!c.sides.length && !(st.dishes[c.main].sides || []).length && FA.sides(st).length ? `<button class="act" data-a="oAddSide"><span class="e">${ic('plus')}</span><span>Doch eine Beilage dazu?</span><span class="chev">›</span></button>` : ''}
        <button class="act" data-a="oUndo"><span class="e">${ic('undo')}</span><span>Rückgängig</span></button>
      </div>`,
      foot: `<button class="btn primary" data-a="close" style="flex:1">Schließen</button>` };
  },
  /* Vorrats-Check: einmal vor dem Einkauf durchgehen, was schon im Haus ist */
  stock() {
    const st = s(), c = ui.sheet;
    const items = FA.shopping(st).filter(i => !i.manual && !i.checked);
    const groups = FA.listGroups(st, items, Object.assign({}, FA.listPrefs(st), { group: 'cat' }));
    const nHave = items.filter(i => i.have).length;
    return {
      head: `<div style="flex:1"><p class="eyebrow">Einkauf</p><h3>Was haben wir schon?</h3></div><button class="ibtn" data-a="close" aria-label="Schließen">${ic('x')}</button>`,
      body: `<p class="muted" style="margin:0 2px 12px;font-size:14px">Einmal durchgehen, z. B. am Kühlschrank. Was ihr schon habt, antippen – es fliegt von der Liste.</p>
        ${groups.map(g => `<div class="c-h">${catIc(g.ic)} ${esc(g.title)}</div><div class="stock-list">${g.items.map(i => {
          const part = !i.have && i.extra < 0 ? -i.extra : 0;  // teilweise im Haus
          const need = i.base + Math.max(0, i.extra || 0);
          const ask = c.ask === i.key ? `<div class="stock-ask"><span>Wie viele habt ihr schon?</span><div>${Array.from({ length: Math.min(need, 6) }, (_, n) => n + 1).map(n => `<button class="chip ${n === part ? 'on' : ''}" data-a="stockSome" data-k="${esc(i.key)}" data-n="${n}">${n === need ? `Alle ${n}` : n}</button>`).join('')}${part ? `<button class="chip" data-a="stockSome" data-k="${esc(i.key)}" data-n="0">Doch alle kaufen</button>` : ''}</div></div>` : '';
          return `<button class="stock-row ${i.have ? 'on' : ''} ${part ? 'part' : ''}" data-a="stockToggle" data-k="${esc(i.key)}"><span class="pt"><b>${esc(i.name)}</b><small>${esc(i.sources.filter(x => !/haben wir|extra/.test(x)).join(', '))}${part ? ` · ${part} schon da` : ''}</small></span>
          ${i.have ? '' : `<span class="qty">${esc(i.qty)}</span>`}<span class="tog">${i.have ? `${ic('check')} Haben wir` : part ? `${part} da` : 'Haben wir'}</span></button>${ask}`; }).join('')}</div>`).join('')}`,
      foot: `${c.changed && c.sn ? `<button class="btn ghost" data-a="stockUndo">Alles zurück</button>` : ''}<button class="btn primary" data-a="close" style="flex:1">${ic('check')} Fertig${nHave ? ` · ${nHave} im Haus` : ''}</button>`,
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
        head: closeOnly(`<button class="heart-btn ${d.fav ? 'on' : ''}" data-a="dFav" data-id="${d.id}" aria-label="Favorit">♥</button>`),
        body: `${sheetHero(d.type === 'main' ? 'Hauptgericht' : 'Beilage', esc(d.name), [since == null && !st.history.length ? '' : 'Zuletzt: ' + FA.fmtSince(since), n ? `${n}× in 90 Tagen` : '', FA.plannedDays(st, d.id).length ? `geplant: ${esc(FA.plannedDays(st, d.id).join(', '))}` : ''].filter(Boolean).join(' · '), art(d))}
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
    const row = x => { const o = FA.entryOn(st, x); return `<button class="act ${o ? 'taken' : ''}" data-a="planTo" data-id="${d.id}" data-date="${x}">${o ? entryArt(o) : `<span class="art plus">${ic('plus')}</span>`}<span>${FA.wdLong(x)}, ${FA.dm(x)}<small>${o ? 'ersetzt ' + esc(FA.entryParts(st, o).title) : 'noch frei'}</small></span></button>`; };
    return {
      head: sheetHead(esc(d.name), 'Auf welchen Tag?'),
      body: `<div class="acts-list">${days.map(row).join('')}
        <div class="c-h">Nächste Woche</div>${FA.nextDays(st).map(row).join('')}
        <button class="act" data-a="planTo" data-id="${d.id}" data-date=""><span class="e">${ic('inbox')}</span><span>Ohne festen Tag<small>wird trotzdem eingekauft</small></span></button></div>`,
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
        + row('„Wofür“ anzeigen', 'Welches Gericht den Artikel braucht – am Handy spart „Nur am Mac“ Platz', seg('src', [['auto', 'Nur am Mac'], ['true', 'Immer'], ['false', 'Nie']]))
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
          <span class="src">${r.status === 'dupe' ? 'steht schon auf der Liste – wird übersprungen' : r.status === 'qty' ? 'steht schon drauf – Menge wird übernommen' : r.status === 'unsure' ? 'unsicher erkannt – bitte prüfen' : FA.catOf(FA.categorize(r.name, s())).name}</span></div></div>`).join('') || '<p class="muted">Keine neuen Einträge gefunden.</p>'}
        ${c.ticks.length ? `<div class="c-h">Auf dem Papier abgehakt</div>${c.ticks.map((t, i) => `<div class="item" style="background:var(--surface-2);margin-bottom:5px"><button class="cbox" style="${t.on ? 'background:var(--lime-line);border-color:var(--lime-line);color:#fff' : ''}" data-a="scanTick" data-i="${i}">${ic('check')}</button><div class="txt"><span class="nm">${esc(t.name)}</span><span class="src">als erledigt markieren</span></div></div>`).join('')}` : ''}`,
      foot: `<button class="btn ghost" data-a="close">Verwerfen</button><span class="sum"></span><button class="btn primary" data-a="scanApply" ${n ? '' : 'disabled style="opacity:.5"'}>${n} übernehmen</button>` };
  },
  data() {
    return {
      head: `<button class="ibtn" data-a="settings" aria-label="Zurück">‹</button><div style="flex:1"><p class="eyebrow">Einstellungen</p><h3>Daten &amp; Sicherung</h3></div><button class="ibtn" data-a="close" aria-label="Schließen">${ic('x')}</button>`,
      body: `<div class="acts-list">
          <button class="act" data-a="exportData"><span class="e">${ic('inbox')}</span><span>Sicherung speichern<small>Alle Gerichte, Pläne und die Liste als Datei</small></span></button>
          <label class="act" style="cursor:pointer"><span class="e">${ic('undo')}</span><span>Sicherung laden<small>Ersetzt die aktuellen Daten – auf allen Geräten</small></span><input type="file" id="imp-file" accept="application/json,.json" hidden></label>
        </div>
        <div class="acts-list" style="margin-top:22px"><button class="act danger" data-a="startFresh"><span class="e">${ic('trash')}</span><span>Neu starten<small>Plan, Verlauf und Einkaufsliste leeren – Gerichte bleiben. Gilt für alle Geräte im Haushalt.</small></span></button></div>`,
    };
  },
  settings() {
    return {
      head: `<div style="flex:1"><p class="eyebrow">Einstellungen</p><h3>Darstellung &amp; Daten</h3></div><button class="ibtn" data-a="close">${ic('x')}</button>`,
      body: `<div class="settings-row"><div><b>Haushalt</b><div class="muted">Für so viele Personen sind eure Gerichte gedacht</div></div><span class="stepper"><button data-a="household" data-n="-1" aria-label="weniger">−</button><span>${FA.household(s())} Pers.</span><button data-a="household" data-n="1" aria-label="mehr">+</button></span></div>
        <div class="settings-block"><b>Farbwelt</b><div class="muted">Gilt nur für dieses Gerät</div>
          <div class="palettes">${THEMES.map(([n, h, a, d, bg], i) => `${i === 0 ? '<p class="pal-group">Kräftig</p>' : i === 8 ? '<p class="pal-group">Ruhig</p>' : ''}<button class="palette ${getTheme() === i ? 'on' : ''}" data-a="setTheme" data-i="${i}" aria-pressed="${getTheme() === i}"><span class="colors"><i style="background:${h}"></i><i style="background:${a}"></i><i style="background:${d}"></i><i style="background:${bg}"></i></span><b>${esc(n)}</b></button>`).join('')}</div></div>
        <div class="settings-row"><div><b>Darstellung</b><div class="muted">Gilt nur für dieses Gerät</div></div><div class="seg">${[['light', 'Hell'], ['dark', 'Dunkel'], ['system', 'System']].map(([k, l]) => `<button class="${getMode() === k ? 'on' : ''}" data-a="mode" data-m="${k}" aria-pressed="${getMode() === k}">${l}</button>`).join('')}</div></div>
        <div class="settings-row"><div><b>Gespeicherte Artikel</b><div class="muted">Vorschläge und „Häufig“ beim Einkauf</div></div><button class="btn sm" data-a="savedItems">Bearbeiten</button></div>
        <div class="settings-row"><div><b>Daten &amp; Sicherung</b><div class="muted">Sichern, Sicherung laden, neu starten</div></div><button class="btn sm" data-a="dataSheet">Öffnen</button></div>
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
  root.querySelector('.sheet').dataset.t = ui.sheet.t;  // z. B. feste Höhe im Bestell-Ablauf
  const body = root.querySelector('.sheet-body');
  const top = ui.lastT === ui.sheet.t ? body.scrollTop : 0;
  const active = document.activeElement && document.activeElement.id;
  root.querySelector('.sheet-head').innerHTML = r.head;
  body.innerHTML = r.body;
  const foot = root.querySelector('.sheet-foot');
  foot.innerHTML = r.foot || ''; foot.hidden = !r.foot;
  if (r.mount) r.mount(body);
  body.scrollTop = top; markLoaded(root);
  if (active === 'c-q' || active === 'c-note') { const el = document.getElementById(active); if (el) { el.focus(); el.setSelectionRange(el.value.length, el.value.length); } }
  ui.lastT = ui.sheet.t;
}
/* iPhone: Wischen im Fenster soll nie den Hintergrund mitscrollen (auch wenn das Fenster selbst nichts zu scrollen hat) */
document.getElementById('sheet').addEventListener('touchmove', e => {
  const b = e.target.closest('.sheet-body');
  if (!b || b.scrollHeight <= b.clientHeight + 1) e.preventDefault();
}, { passive: false });
function closeSheet() {
  ui.sheet = null; ui.lastT = null;
  const root = document.getElementById('sheet');
  root.classList.remove('open');
  document.body.classList.remove('locked');
  setTimeout(() => { if (!ui.sheet) root.innerHTML = ''; }, 380);
}

/* ---------- Aktionen ---------- */
const A = {
  go: d => { (ui.scrolls = ui.scrolls || {})[ui.view] = scrollY; ui.restoreScroll = d.v !== ui.view; ui.editList = false; ui.justChecked = new Set(); if (d.v === 'home' && ui.view === 'home') ui.wk = 0; ui.view = d.v; ui.moving = null; history.replaceState(null, '', '#' + d.v); render(true); },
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
    const o = { t: 'order', date: e ? e.date : c.date, entryId: c.entryId || null, main: x.id, sides: x.defaultSide ? [x.defaultSide] : [], opts: [], people: e ? e.people || null : null, back: c };
    const steps = orderSteps(o);
    if (!steps.length) { ui.sheet = o; return orderSave(o); }
    o.step = steps[0]; openSheet(o);
  },
  oSide: d => { const c = ui.sheet; c.sides = c.sides.includes(d.id) ? c.sides.filter(x => x !== d.id) : [...c.sides, d.id]; renderSheet(); },
  oNoSide: () => { ui.sheet.sides = []; renderSheet(); },
  oOpt: d => { const c = ui.sheet; c.opts = c.opts.includes(d.k) ? c.opts.filter(x => x !== d.k) : [...c.opts, d.k]; renderSheet(); },
  oNextStep: () => { const c = ui.sheet, st2 = orderSteps(c); c.step = st2[st2.indexOf(c.step) + 1] || c.step; renderSheet(); document.querySelector('#sheet .sheet-body').scrollTop = 0; },
  oBack: () => { const c = ui.sheet, st2 = orderSteps(c), i = st2.indexOf(c.step); if (i > 0) { c.step = st2[i - 1]; renderSheet(); } else openSheet(c.back); },
  oDone: () => orderSave(ui.sheet),
  stock: () => openSheet({ t: 'stock', sn: snap() }),
  stockToggle: d => {
    const st = s(), c = ui.sheet, it = FA.shopping(st).find(x => x.key === d.k); if (!it || it.manual) return;
    // Mehr als 1 nötig (oder schon teilweise da): erst fragen, wie viele im Haus sind
    if (!it.have && (it.base + Math.max(0, it.extra) >= 2)) { c.ask = c.ask === it.key ? null : it.key; renderSheet(); return; }
    if (it.have) { delete st.list.have[it.ing]; st.list.manual = st.list.manual.filter(m => m.ing !== it.ing); }
    else { st.list.have[it.ing] = true; st.list.manual = st.list.manual.filter(m => m.ing !== it.ing); }
    c.changed = true; commit(); renderSheet();
  },
  stockSome: d => {
    const st = s(), c = ui.sheet, it = FA.shopping(st).find(x => x.key === d.k); if (!it) return;
    const n = +d.n;
    if (n === 0) { delete st.list.have[it.ing]; st.list.manual = st.list.manual.filter(m => m.ing !== it.ing); }  // zurück auf die Menge für die Gerichte
    else { const need = it.base + Math.max(0, it.extra); if (n >= need) { st.list.have[it.ing] = true; st.list.manual = st.list.manual.filter(m => m.ing !== it.ing); } else FA.setExtra(st, it, need - n - it.base); }
    c.ask = null; c.changed = true; commit(); renderSheet();
  },
  stockUndo: () => { const c = ui.sheet; restore(c.sn); c.sn = snap(); c.changed = false; renderSheet(); FA.toast('Alles wieder auf der Liste'); },
  oAddSide: () => { const c = ui.sheet; c.forceSides = true; if (c.step === 'done') { c.entryId = c.placedId; } c.step = 'sides'; renderSheet(); document.querySelector('#sheet .sheet-body').scrollTop = 0; },
  oUndo: () => { const c = ui.sheet; if (c.sn) restore(c.sn); closeSheet(); FA.toast('Rückgängig gemacht'); },
  oNextDay: d => openSheet({ t: 'pick', date: d.date, entryId: null, filter: 'long', q: '' }),
  pSpecial: d => {
    const c = ui.sheet;
    if (d.k !== 'sides') return placeEntry(c, { kind: d.k, main: null, sides: [], opts: [], note: '', people: null }, snap());
    openCompose(c.date || null, c.entryId ? { entryId: c.entryId } : {});
    Object.assign(ui.sheet, { kind: 'dish', main: '__none', opts: [] }); renderSheet();
  },
  day: d => openSheet({ t: 'day', id: d.id }),
  cook: d => openSheet({ t: 'cook', id: d.id }),
  moveSheet: d => openSheet({ t: 'move', id: d.id }),
  moveTo: d => {
    const sn = snap(), st = s(); FA.moveEntry(st, d.id, d.date || null);
    const e = st.plan.find(x => x.id === d.id); if (e && e.status === 'skipped') e.status = 'planned';
    closeSheet(); commit(); FA.toast(d.date ? `Auf ${FA.dayName(d.date)} gelegt` : 'Ohne festen Tag abgelegt', () => restore(sn));
  },
  notEaten: d => { const st = s(); FA.unmarkEaten(st, d.id); const e = st.plan.find(x => x.id === d.id); if (e) e.status = 'skipped'; commit(); },
  range: () => openSheet({ t: 'range' }),
  prodForget: () => { const it = FA.shopping(s()).find(x => x.key === ui.sheet.key); if (!it) return; const sn = snap(); FA.forgetProd(s(), it.name); commit(); renderSheet(); FA.toast('Sorte vergessen', () => restore(sn)); },
  scan: () => { closeSheet(); openScanner(code => scanFound(code)); },
  scanOpt: d => { ui.sheet.name = d.n; renderSheet(); },
  scanAdd: () => {
    const c = ui.sheet, name = (c.name || '').trim(); if (!name) return;
    const sn = snap(), r = FA.addScanned(s(), c.prod || { code: c.code }, name);
    closeSheet(); ui.justChecked = new Set(); commit();
    const line = FA.prodLine(c.prod);
    if (r && r.merged === 'exists') offerPlusOne(r);
    else FA.toast(`${name} auf der Liste${line ? ' (' + line + ')' : ''}`, () => restore(sn));
  },
  wkNext: () => { ui.wk = 1; render(true); },
  wkBack: () => { ui.wk = 0; render(true); },
  zettel: () => openSheet({ t: 'zettel' }),
  mode: d => { lsSet(MODE_KEY, d.m); applyTheme(); renderSheet(); },
  setTheme: d => { lsSet(THEME_KEY, d.i); applyTheme(); renderSheet(); },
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
    st.plan = st.plan.filter(e => !ids.has(e.id)); if (ui.sheet) closeSheet(); commit();
    FA.toast('Woche geleert', () => restore(sn));
  },
  item: d => openSheet({ t: 'item', key: d.k }),
  savedItems: () => openSheet({ t: 'saved' }),
  savedDel: d => { const sn = snap(); FA.forgetFrequent(s(), d.n); S.save(); render(); renderSheet(); FA.toast(`„${d.n}“ gelöscht`, () => { restore(sn); renderSheet(); }); },
  pickSugg: d => { const el = document.getElementById('l-add'); if (!el) return; const p = FA.parseItem(el.value); el.value = (p.n != null ? FA.fmtNum(p.n) + (p.unit && p.unit !== 'Stk' ? ' ' + p.unit : '') + ' ' : '') + d.n; addItem(); },
  itemStep: d => { FA.adjustItem(s(), ui.sheet.key, +d.d); commit(); renderSheet(); },
  itemReset: () => { const st = s(), it = FA.shopping(st).find(x => x.key === ui.sheet.key); if (!it) return; delete st.list.have[it.ing]; st.list.manual = st.list.manual.filter(m => m.ing !== it.ing); commit(); renderSheet(); },
  itemHave: () => { const st = s(), it = FA.shopping(st).find(x => x.key === ui.sheet.key); if (!it) return; const sn = snap(); st.list.have[it.ing] = true; st.list.manual = st.list.manual.filter(m => m.ing !== it.ing); closeSheet(); commit(); FA.toast(`${it.name}: haben wir schon`, () => restore(sn)); },
  itemCat: () => { const st = s(), it = FA.shopping(st).find(x => x.key === ui.sheet.key); if (!it) return; openSheet(it.manual ? { t: 'cat', id: it.id, back: { t: 'item', key: it.key } } : { t: 'cat', name: it.name, back: { t: 'item', key: it.key } }); },
  buyAgain: d => { const st = s(), it = FA.shopping(st).find(x => x.key === d.k); if (!it) return; delete st.list.have[it.ing]; st.list.manual = st.list.manual.filter(m => m.ing !== it.ing); commit(); },
  catNew: () => { const el = document.getElementById('l-add'); const p = FA.parseItem(el ? el.value : ''); if (!p.name) return; openSheet({ t: 'cat', name: p.name }); },
  catSet: d => {
    const st = s(), c = ui.sheet, k = FA.catOf(d.c);
    if (c.id || c.back) {
      const m = c.id && st.list.manual.find(x => x.id === c.id), name = m ? m.name : c.name;
      const sn = snap(); FA.setCategory(st, name, d.c);
      if (c.back) { S.save(); render(); openSheet(c.back); } else { closeSheet(); commit(); }
      FA.toast(`„${name}“ → ${k.name} – wird gemerkt`, () => restore(sn));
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
  newChoice: () => { ui.sheet = { t: 'wiz', step: 'name', type: ui.libType || 'main', preset: true, name: '', lines: [], extras: [], sides: [], def: null, plate: null, msg: '' }; renderSheet(true); },
  wizType: d => { const c = ui.sheet; c.type = d.t; wizGo(c, 'name'); },
  wizNext: () => { const c = ui.sheet, st2 = wizSteps(c); if (c.step === 'name' && !c.name.trim()) return; wizGo(c, st2[st2.indexOf(c.step) + 1]); },
  wizBack: () => { const c = ui.sheet, st2 = wizSteps(c); if (c.step === 'link') { c.busy = ''; wizGo(c, 'name'); return; } wizGo(c, st2[Math.max(0, st2.indexOf(c.step) - 1)]); },
  wizLinkStep: () => { const c = ui.sheet; c.msg = ''; wizGo(c, 'link'); },
  wizPaste: async () => {
    const c = ui.sheet; let t = '';
    try { t = await navigator.clipboard.readText(); } catch (e) { /* Browser erlaubt kein Lesen */ }
    const m = String(t || '').match(/https?:\/\/\S+/i);
    if (!m) { c.msg = t ? 'In der Zwischenablage ist kein Link.' : 'Einfügen ging nicht – bitte den Link unten ins Feld einfügen (lange drücken → Einsetzen).'; renderSheet(); return; }
    c.link = m[0]; A.wizLinkGo();
  },
  wizLinkGo: async () => {
    const c = ui.sheet; if (!c.link || !c.link.trim()) return;
    c.busy = 'Rezept wird geholt …'; c.msg = ''; renderSheet();
    try {
      const r = await FA.recipeFromUrl(s(), c.link);
      if (ui.sheet !== c) return;
      const d = FA.draftFromRecipe(s(), r);
      wizFill(c, d);  // eigener Name bleibt, sonst der von der Seite
      c.recipe = d.recipe || ''; c.busy = '';
      c.msg = (r.simulated ? 'Simulation (ohne Anmeldung): Beispielrezept statt Link. ' : '') + 'Rezept übernommen – bitte kurz prüfen.';
      wizGo(c, 'ings');
    } catch (e) { c.busy = ''; c.msg = e.message; if (ui.sheet === c) renderSheet(); }
  },
  wizSide: d => { const c = ui.sheet; c.sides = c.sides.includes(d.id) ? c.sides.filter(x => x !== d.id) : [...c.sides, d.id]; if (!c.sides.includes(c.def)) c.def = null; renderSheet(); },
  wizStd: d => { ui.sheet.def = d.id || null; renderSheet(); },
  wizAi: async () => {
    const c = ui.sheet; c.busy = 'KI überlegt …'; renderSheet();
    const r = await FA.aiDraft(s(), c.name, c.type);
    c.busy = '';
    if (ui.sheet !== c) return;
    if (r.matched) { c.lines.splice(0, c.lines.length, ...r.lines.filter(l => !l.opt).map(l => ({ ...l, opt: false }))); c.extras.splice(0, c.extras.length, ...r.lines.filter(l => l.opt).map(l => ({ ...l, opt: false }))); if (c.type !== 'side') c.sides = r.sides || []; c.msg = (r.simulated === false ? '' : 'Simulation: ') + 'Vorschlag übernommen – bitte kurz prüfen.'; wizGo(c, 'ings'); }
    else { c.msg = r.note || 'Die KI hatte keine Idee – trag es einfach selbst ein.'; renderSheet(); }
  },
  wizPlate: async () => {
    const c = ui.sheet; c.busyPlate = true; c.msg = ''; renderSheet();
    try { const r = await FA.makePlate(s(), wizDish(c), c.lines, c.extras); if (ui.sheet !== c) return; c.plate = r.url; if (r.simulated) c.msg = 'Simulation – ohne Anmeldung gibt es nur ein Beispielbild.'; }
    catch (e) { c.msg = e.message; }
    c.busyPlate = false; if (ui.sheet === c) renderSheet();
  },
  wizUndo: () => { const c = ui.sheet; if (c.sn) restore(c.sn); closeSheet(); FA.toast('Nicht gespeichert'); },
  wizSave: () => {
    const c = ui.sheet; if (!c.name.trim()) { wizGo(c, 'name'); return; }
    const sn = snap(), d = wizDish(c); if (!d.plate) delete d.plate;
    FA.saveDish(s(), d); commit(); c.savedId = d.id; c.sn = sn; wizGo(c, 'done');
  },
  newDish: d => { ui.sheet = { t: 'dish', id: null, type: d.type || 'main', ai: !!d.ai }; renderSheet(true); },
  shopStart: () => {
    ui.shop = true; ui.editList = false; document.body.classList.add('shopmode'); keepAwake(true);
    const de = document.documentElement, ios = /iPhone|iPad|iPod/.test(navigator.userAgent);
    if (!ios && de.requestFullscreen && !document.fullscreenElement) de.requestFullscreen().catch(() => {});
    render(true);
  },
  smFold: (d, el) => { const g = el && el.closest('.sm-g'); if (g && g.classList.contains('full')) g.classList.toggle('open'); },
  shopEnd: () => {
    const st = s(), n = FA.shopping(st).filter(i => i.checked && !i.have).length;
    if (n && confirm(`${n} abgehakte ${n === 1 ? 'Artikel' : 'Artikel'} von der Liste nehmen?`)) { const sn = snap(); FA.clearChecked(st); commit(); FA.toast('Abgehakte entfernt', () => restore(sn)); }
    ui.shop = false; document.body.classList.remove('shopmode'); keepAwake(false);
    if (document.fullscreenElement && document.exitFullscreen) document.exitFullscreen().catch(() => {});
    render(true);
  },
  chk: d => {
    const st = s(); FA.toggleCheck(st, d.k); ui.justChecked.add(d.k); S.save();
    if (ui.shop) {  // wie auf dem Papier: durchgestrichen bleibt die Zeile an ihrem Platz
      const on = !!st.list.checked[d.k];
      document.querySelectorAll(`.sm-row[data-k="${CSS.escape(d.k)}"]`).forEach(r => r.classList.toggle('done', on));
      const all = FA.shopping(st).filter(i => !i.have), n = all.filter(i => i.checked).length;
      const nEl = document.getElementById('sm-n'), bar = document.getElementById('sm-bar'), fin = document.getElementById('sm-done');
      if (nEl) nEl.textContent = n; if (bar) bar.style.width = (all.length ? Math.round(n / all.length * 100) : 0) + '%';
      if (fin) { fin.hidden = n < all.length; if (!fin.hidden) window.scrollTo({ top: 0, behavior: 'smooth' }); }
      document.querySelectorAll('.sm-g').forEach(g => {
        const left = g.querySelectorAll('.sm-row:not(.done)').length, em = g.querySelector('.sm-h em');
        if (em) em.innerHTML = left ? left : `${ic('check')} alles`;
        if (!left && !g.classList.contains('full')) setTimeout(() => { if (!g.querySelector('.sm-row:not(.done)')) g.classList.add('full'); }, 500);
        if (left) g.classList.remove('full', 'open');
      });
      renderNav(); return;
    }
    const on = !!st.list.checked[d.k];
    try { if (on && navigator.vibrate) navigator.vibrate(12); } catch (e) { /* */ }
    if (ui.view !== 'list' || ui.editList) return render();
    document.querySelectorAll(`.item[data-key="${CSS.escape(d.k)}"]`).forEach(row => { row.classList.toggle('done', on); row.classList.remove('pop'); void row.offsetWidth; if (on) row.classList.add('pop'); });
    updateListHead(); renderNav();
  },
  have: d => { FA.toggleHave(s(), d.ing); commit(); },
  mdel: d => { const sn = snap(); FA.removeManual(s(), d.id); if (ui.sheet) closeSheet(); commit(); FA.toast('Entfernt', () => restore(sn)); },
  addItem: () => addItem(),
  clearDone: () => { const sn = snap(); FA.clearChecked(s()); commit(); FA.toast('Abgehakte entfernt', () => restore(sn)); },
  editList: () => { ui.editList = !ui.editList; render(); },
  rowDel: d => {
    const st = s(), it = FA.shopping(st).find(x => x.key === d.k); if (!it) return;
    const sn = snap();
    if (it.manual) FA.removeManual(st, it.id);
    else { st.list.have[it.ing] = true; st.list.manual = st.list.manual.filter(m => m.ing !== it.ing); }  // kommt aus einem Gericht → „Haben wir schon“
    commit(); FA.toast(it.manual ? `${it.name} entfernt` : `${it.name}: wird nicht gekauft`, () => restore(sn));
  },
  delAllManual: () => {
    const st = s(), n = st.list.manual.length; if (!n) return;
    if (!confirm(`Alle ${n} selbst ergänzten Artikel und Zusatzmengen entfernen? Was die Gerichte brauchen, bleibt auf der Liste.`)) return;
    const sn = snap(); st.list.manual.forEach(m => delete st.list.checked['m:' + m.id]); st.list.manual = []; commit();
    FA.toast('Selbst ergänzte entfernt', () => restore(sn));
  },
  print: () => { if (ui.sheet) closeSheet(); const r = FA.print(s()); S.save(); if (r && !r.fits) FA.toast('Sehr lange Liste – passt auch verkleinert nicht ganz auf eine Seite.'); },
  lp: d => { const st = s(); const v = d.v === 'true' ? true : d.v === 'false' ? false : /^\d+$/.test(d.v) ? +d.v : d.v; st.list.prefs = Object.assign({}, st.list.prefs, { [d.k]: v }); S.save(); render(); renderSheet(); },
  scanToggle: d => { const r = ui.sheet.rows[+d.i]; r.on = !r.on; renderSheet(); },
  scanTick: d => { const t = ui.sheet.ticks[+d.i]; t.on = !t.on; renderSheet(); },
  scanApply: () => {
    const st = s(), c = ui.sheet, sn = snap();
    const added = c.rows.filter(r => r.on && r.name.trim()).map(r => FA.addManual(st, r.name.trim())).filter(r => r && r.merged !== 'exists');
    c.ticks.filter(t => t.on).forEach(t => { st.list.checked[t.key] = true; });
    closeSheet(); commit();
    FA.toast(`${added.length} ergänzt${c.ticks.some(t => t.on) ? ', Abgehaktes übernommen' : ''}`, () => restore(sn));
  },
  close: () => closeSheet(),
  settings: () => { const was = !!ui.sheet; ui.sheet = { t: 'settings' }; renderSheet(!was); },
  dataSheet: () => { ui.sheet = { t: 'data' }; renderSheet(); },
  exportData: () => {
    const blob = new Blob([JSON.stringify(s(), null, 2)], { type: 'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `was-essen-wir-sicherung-${FA.today()}.json`;
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    FA.toast('Sicherung heruntergeladen');
  },
  startFresh: () => {
    if (!confirm('Plan, Verlauf und Einkaufsliste leeren? Deine Gerichte und Beilagen bleiben erhalten.')) return;
    const sn = snap(), st = s(); st.plan = []; st.history = []; st.list = Object.assign({}, st.list, { checked: {}, have: {}, manual: [] }); st.range = { start: FA.today(), days: 7 };
    closeSheet(); commit(); FA.toast('Geleert', () => restore(sn));
  },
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
  addFreq: d => { const sn = snap(), r = FA.addManual(s(), d.n); if (r && r.merged === 'exists') return offerPlusOne(r); commit(); FA.toast(`+ ${d.n}`, () => restore(sn)); },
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
      rows: (r.items || []).map(it => {
        const p = FA.parseItem(it.name), dupe = isDupe(p.name);
        const status = dupe ? (p.n != null ? 'qty' : 'dupe') : it.sure === false ? 'unsure' : 'new';
        return { name: it.name, status, on: status === 'new' || status === 'qty' };
      }),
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
/* Zähler, Balken und Gruppenzahlen nach dem Abhaken aktualisieren, ohne die Liste neu zu zeichnen */
function updateListHead() {
  const need = FA.shopping(s()).filter(i => !i.have), done = need.filter(i => i.checked).length;
  const set = (id, v) => { const e = document.getElementById(id); if (e) e.textContent = v; };
  set('l-open', need.length - done); set('l-done', done);
  const bar = document.getElementById('l-bar'); if (bar) bar.style.width = (need.length ? Math.round(done / need.length * 100) : 0) + '%';
  document.querySelectorAll('.cols .group').forEach(g => { const n = g.querySelectorAll('.item:not(.done)').length, el = g.querySelector('h3 .n'); if (el) el.textContent = n; });
}
/* Steht schon drauf: nichts ungefragt ändern, aber „+1“ anbieten */
function offerPlusOne(r) {
  const it = r.item, what = it.manual ? '' : it.sources.length ? ` (${it.sources.filter(x => !/extra|haben wir/.test(x)).map(x => x.split(' · ').pop()).join(', ')})` : '';
  FA.toast(`${it.name} steht schon drauf: ${it.have ? 'haben wir' : it.qty}${what}`, () => { const sn = snap(); FA.adjustItem(s(), it.key, 1); commit(); FA.toast(`${it.name}: jetzt ${(FA.shopping(s()).find(x => x.key === it.key) || {}).qty || ''}`, () => restore(sn)); }, '+1');
}
function showCatHint() {
  const el = document.getElementById('l-add'), h = document.getElementById('l-cat'); if (!el || !h) return;
  const v = el.value.trim(); h.hidden = !v; if (!v) return;
  const c = FA.catOf(ui.newCat || FA.guessCat(s(), v));
  h.innerHTML = `${catIc(c.id)} ${esc(c.name)} <span class="chg">▾</span>`; h.classList.toggle('set', !!ui.newCat);
}
function addItem() {
  const el = document.getElementById('l-add'); if (!el) return;
  const v = el.value.trim(); if (!v) { el.focus(); return; }
  hideSugg();
  // Spracheingabe liefert oft „Joghurt, Reis und Schnittlauch“ → mehrere Artikel
  const parts = v.split(/\s*(?:,|;|\n|\s+und\s+|\s+&\s+)\s*/i).map(x => x.trim()).filter(Boolean);
  const sn = snap();
  if (parts.length > 1) {
    ui.newCat = null;
    const res = parts.map(x => FA.addManual(s(), x)).filter(Boolean), dup = res.filter(r => r.merged === 'exists').length;
    el.value = ''; commit();
    FA.toast(`${res.length - dup} Artikel ergänzt${dup ? ` · ${dup} ${dup === 1 ? 'stand' : 'standen'} schon drauf` : ''}`, () => restore(sn));
    const n = document.getElementById('l-add'); n && n.focus();
    return;
  }
  const r = FA.addManual(s(), v); if (!r) return;
  el.value = '';
  if (r.merged === 'exists') { ui.newCat = null; showCatHint(); return offerPlusOne(r); }
  if (ui.newCat) { FA.setCategory(s(), r.m.name, ui.newCat); r.m.cat = ui.newCat; ui.newCat = null; }
  commit();
  const cat = FA.catOf(r.m.cat);
  FA.toast(r.merged ? `„${r.into}“: jetzt ${r.m.qty}` : `${r.m.qty} ${r.m.name} → ${cat.name}`, () => restore(sn));
  const n = document.getElementById('l-add'); n && n.focus();
}
/* Vorschläge unter dem Eingabefeld */
function showSugg() {
  const el = document.getElementById('l-add'), box = document.getElementById('l-sugg'); if (!el || !box) return;
  const p = FA.parseItem(el.value), q = /[,;]|\sund\s/i.test(el.value) ? '' : p.name;
  const list = q ? FA.suggestItems(s(), q, 5) : [];
  box.hidden = !list.length; if (!list.length) return;
  box.innerHTML = list.map(x => `<button type="button" class="sugg-row" data-a="pickSugg" data-n="${esc(x.name)}"><span class="e">${catIc(x.cat)}</span><span class="pt">${esc(x.name)}</span>${x.n > 1 ? `<small>${x.n}× gekauft</small>` : ''}</button>`).join('');
}
function hideSugg() { const box = document.getElementById('l-sugg'); if (box) box.hidden = true; }

document.addEventListener('click', ev => {
  const el = ev.target.closest('[data-a]');
  if (!el || el.disabled) return;
  if (el.closest('.df') && !el.closest('#df')) return;
  const f = A[el.dataset.a];
  if (f) { ev.preventDefault(); ev.stopPropagation(); f(el.dataset, el); }
});
document.addEventListener('input', ev => {
  if (ev.target.id === 'sc-name' && ui.sheet) { ui.sheet.name = ev.target.value; const b = document.getElementById('sc-go'); if (b) b.disabled = !ev.target.value.trim(); return; }
  if (ev.target.id === 'wiz-hint' && ui.sheet) { ui.sheet.plateHint = ev.target.value; return; }
  if (ev.target.id === 'wiz-link' && ui.sheet) { ui.sheet.link = ev.target.value; const b = document.getElementById('wiz-link-go'); if (b) b.disabled = !ev.target.value.trim(); return; }
  const t = ev.target;
  if (t.id === 'wiz-name' && ui.sheet && ui.sheet.t === 'wiz') { ui.sheet.name = t.value; const h = document.getElementById('wiz-title'); if (h) h.textContent = t.value.trim() || '…'; const g = document.getElementById('wiz-go'); if (g) g.disabled = !t.value.trim(); }
  if (t.id === 'lib-q') { ui.libQ = t.value; document.getElementById('lib-grid').innerHTML = libGrid(); }
  if (t.id === 'p-q') { ui.sheet.q = t.value; document.getElementById('p-list').innerHTML = pickList(); }
  if (t.id === 'c-q') { ui.sheet.q = t.value; document.getElementById('c-grid').innerHTML = composeGrid(); }
  if (t.id === 'c-note') ui.sheet.note = t.value;
  if (t.id === 'l-add') { if (!t.value.trim()) ui.newCat = null; showCatHint(); showSugg(); }
});
document.addEventListener('change', ev => {
  if (ev.target.id === 'wiz-file' && ev.target.files[0] && ui.sheet && ui.sheet.t === 'wiz') {
    const c = ui.sheet, f = ev.target.files[0]; c.busy = 'Rezept wird gelesen …'; renderSheet();
    FA.recipeFromImage(s(), f).then(r => { c.busy = ''; wizFill(c, FA.draftFromRecipe(s(), r)); c.msg = (r.simulated ? 'Simulation: ' : '') + 'Rezept erkannt – bitte kurz prüfen.'; if (ui.sheet === c) wizGo(c, 'ings'); })
      .catch(e => { c.busy = ''; c.msg = e.message; if (ui.sheet === c) renderSheet(); });
  }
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
/* Tastatur auf dem Handy: Fenster immer im sichtbaren Bereich ÜBER der Tastatur halten.
   iOS legt die Tastatur sonst einfach über feste Elemente – Eingabe, Vorschläge und Knöpfe wären verdeckt. */
(() => {
  const vv = window.visualViewport; if (!vv) return;
  const de = document.documentElement;
  const upd = () => {
    const kb = Math.max(0, Math.round(innerHeight - vv.height - vv.offsetTop));
    de.style.setProperty('--vvh', Math.round(vv.height) + 'px');
    de.style.setProperty('--vvt', Math.round(vv.offsetTop) + 'px');
    de.style.setProperty('--kb', kb + 'px');
    document.body.classList.toggle('kb-open', kb > 80);
  };
  vv.addEventListener('resize', upd); vv.addEventListener('scroll', upd); upd();
})();
// Feld im Fenster nach dem Öffnen der Tastatur in die Mitte holen (jedes Eingabefeld)
document.addEventListener('focusin', ev => {
  const t = ev.target; if (innerWidth >= 900 || !t.matches || !t.matches('input:not([type=checkbox]):not([type=file]), textarea')) return;
  if (!t.closest('#sheet, .ie-pop') || t.readOnly) return;  // readonly = öffnet am Handy den Eingabe-Bildschirm, nichts verschieben
  setTimeout(() => { if (document.activeElement === t) t.scrollIntoView({ block: t.matches('.ie-input, .df-ai-in, #c-q, #p-q') ? 'start' : 'center', behavior: 'smooth' }); }, 320);
});
// Tippen in einem Fenster (Handy): Fußleiste ausblenden und das Feld nach oben holen, damit Vorschläge nicht verdeckt werden
document.addEventListener('focusin', ev => {
  const t = ev.target, root = document.getElementById('sheet');
  if (innerWidth >= 900 || !root.contains(t) || !t.matches('.ie-input, .df-ai-in, #c-q, #p-q, #c-note, .ie-pop-own input') || t.readOnly) return;
  root.classList.add('kb');
});
document.addEventListener('focusout', ev => { const root = document.getElementById('sheet'); setTimeout(() => { const a = document.activeElement; if (!a || !root.contains(a) || !a.matches('input, textarea')) root.classList.remove('kb'); }, 120); });
document.addEventListener('focusin', ev => { if (ev.target.id === 'l-add') { const h = ev.target.closest('.list-head'); if (h) h.classList.add('typing'); } });
document.addEventListener('focusout', ev => {
  if (ev.target.id !== 'l-add') return;
  setTimeout(() => { hideSugg(); const el = document.getElementById('l-add'), h = el && el.closest('.list-head'); if (h && document.activeElement !== el && !el.value) h.classList.remove('typing'); }, 300);
});
document.addEventListener('keydown', ev => {
  if (ev.key === 'Enter' && ev.target.id === 'l-add') { ev.preventDefault(); addItem(); }
  if (ev.key === 'Enter' && ev.target.id === 'wiz-name') { ev.preventDefault(); A.wizNext(); }
  if (ev.key === 'Escape') hideSugg();
  if (ev.key === 'Escape' && ui.sheet) closeSheet();
  if ((ev.key === 'Enter' || ev.key === ' ') && ev.target.matches && ev.target.matches('div.wrow[data-a]')) { ev.preventDefault(); ev.target.click(); }
});
/* ---------- Strichcode scannen (Kamera) ----------
   Android/Chrome: eingebauter BarcodeDetector; iPhone/Safari: Quagga2 (vendor/, wird erst beim ersten Scan geladen).
   Ein Code gilt erst, wenn er zweimal gleich gelesen wurde und die Prüfziffer stimmt. */
function eanOk(c) {
  if (!/^\d{8}$|^\d{12,13}$/.test(c)) return false;
  const d = c.padStart(13, '0').split('').map(Number), sum = d.slice(0, 12).reduce((a, x, i) => a + x * (i % 2 ? 3 : 1), 0);
  return (10 - sum % 10) % 10 === d[12] || c.length === 8;
}
function loadQuagga() {
  return window.Quagga ? Promise.resolve() : new Promise((res, rej) => { const sc = document.createElement('script'); sc.src = 'vendor/quagga2-1.13.0.min.js'; sc.onload = res; sc.onerror = () => rej(new Error('Scanner konnte nicht geladen werden.')); document.head.appendChild(sc); });
}
function openScanner(onCode) {
  const ov = document.createElement('div'); ov.className = 'scanner';
  ov.innerHTML = `<div class="sc-view" id="sc-view"><video playsinline muted></video></div><div class="sc-frame"><i></i></div>
    <div class="sc-top"><b>Strichcode in den Rahmen halten</b><small id="sc-msg">Leere Packung? Einfach scannen – sie kommt auf die Liste.</small></div>
    <div class="sc-bottom"><button class="btn ghost" data-x="type">Code eintippen</button><button class="btn" data-x="close">Abbrechen</button></div>`;
  document.body.appendChild(ov); document.body.classList.add('locked');
  let stream = null, timer = null, quagga = false, last = '', done = false;
  const msg = t => { const m = ov.querySelector('#sc-msg'); if (m) m.textContent = t; };
  const stop = () => { clearInterval(timer); if (stream) stream.getTracks().forEach(t => t.stop()); if (quagga && window.Quagga) { try { Quagga.offDetected(); Quagga.stop(); } catch (e) { /* */ } } ov.remove(); if (!ui.sheet) document.body.classList.remove('locked'); };
  const hit = code => {
    if (done || !eanOk(code)) return;
    if (code !== last) { last = code; return; }  // zweimal gleich = sicher
    done = true; try { navigator.vibrate && navigator.vibrate(30); } catch (e) { /* */ } stop(); onCode(code);
  };
  ov.addEventListener('click', e => {
    const x = e.target.closest('[data-x]'); if (!x) return;
    if (x.dataset.x === 'close') stop();
    if (x.dataset.x === 'type') { const c = (prompt('Zahlen unter dem Strichcode:') || '').replace(/\D/g, ''); if (c) { if (!FA.codeOk(c)) { msg('Das sind keine 8–14 Ziffern.'); return; } done = true; stop(); onCode(c); } }
  });
  (async () => {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { msg('Diese Kamera geht hier nicht – tipp den Code ein.'); return; }
    try {
      if ('BarcodeDetector' in window && (await BarcodeDetector.getSupportedFormats()).includes('ean_13')) {
        const det = new BarcodeDetector({ formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e'] });
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1280 } }, audio: false });
        const v = ov.querySelector('video'); v.srcObject = stream; await v.play();
        timer = setInterval(async () => { if (done || v.readyState < 2) return; try { const r = await det.detect(v); if (r[0]) { const v0 = r[0].rawValue; hit(v0); hit(v0); } } catch (e) { /* */ } }, 180);  // eingebauter Detektor ist zuverlässig: ein Treffer reicht
        return;
      }
      await loadQuagga(); if (done || !ov.isConnected) return;
      ov.querySelector('video').remove();
      Quagga.init({ inputStream: { type: 'LiveStream', target: ov.querySelector('#sc-view'), constraints: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 } } },
        decoder: { readers: ['ean_reader', 'ean_8_reader', 'upc_reader', 'upc_e_reader'] }, locate: true, frequency: 8 }, err => {
        if (err) { msg(/Permission|NotAllowed/i.test(String(err)) ? 'Kamera nicht erlaubt – in den Einstellungen freigeben oder Code eintippen.' : 'Kamera startet nicht – tipp den Code ein.'); return; }
        if (done || !ov.isConnected) { try { Quagga.stop(); } catch (e) { /* */ } return; }
        quagga = true; Quagga.start(); Quagga.onDetected(r => r && r.codeResult && hit(r.codeResult.code));
      });
    } catch (e) { msg(/NotAllowed|Permission/i.test(e.name + e.message) ? 'Kamera nicht erlaubt – in den Einstellungen freigeben oder Code eintippen.' : 'Kamera startet nicht – tipp den Code ein.'); }
  })();
}
async function scanFound(code) {
  const c = { t: 'scanItem', code, busy: true, prod: null, name: '' };
  openSheet(c);
  const p = await FA.lookupCode(s(), code);
  if (ui.sheet !== c) return;
  c.prod = p; c.busy = false; c.name = p.name || '';
  renderSheet();
  if (!p.found && !p.known) setTimeout(() => { const el = document.getElementById('sc-name'); if (el && !matchMedia('(pointer:coarse)').matches) el.focus(); }, 80);
}
/* ---------- Mac: Abendessen per Maus auf einen anderen Tag ziehen (belegter Tag = tauschen) ---------- */
(() => {
  if (!FINE) return;
  const main = document.getElementById('main'); let dragId = null;
  const tileOf = e => e.target.closest && e.target.closest('.ptile');
  main.addEventListener('dragstart', e => { const t = tileOf(e); if (!t || !t.dataset.id) return; dragId = t.dataset.id; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', dragId); t.classList.add('dragging'); });
  main.addEventListener('dragend', () => { dragId = null; main.querySelectorAll('.dragging,.drop-on').forEach(x => x.classList.remove('dragging', 'drop-on')); });
  main.addEventListener('dragover', e => { const t = tileOf(e); if (!dragId || !t || t.dataset.id === dragId) return; e.preventDefault(); main.querySelectorAll('.drop-on').forEach(x => x !== t && x.classList.remove('drop-on')); t.classList.add('drop-on'); });
  main.addEventListener('dragleave', e => { const t = tileOf(e); if (t && !t.contains(e.relatedTarget)) t.classList.remove('drop-on'); });
  main.addEventListener('drop', e => {
    const t = tileOf(e); if (!dragId || !t) return; e.preventDefault();
    const date = t.dataset.date || '', from = s().plan.find(x => x.id === dragId);
    if (from && (from.date || '') !== date) A.moveTo({ id: dragId, date });
  });
})();
/* ---------- Mac: Tastenkürzel (nicht beim Tippen) ---------- */
document.addEventListener('keydown', ev => {
  if (!FINE || ev.metaKey || ev.ctrlKey || ev.altKey || (ev.target.closest && ev.target.closest('input, textarea, select, [contenteditable]'))) return;
  const k = ev.key, go = v => A.go({ v });
  if (ui.sheet) return;  // offenes Fenster: nur Esc (oben)
  if (k === '1') go('home'); else if (k === '2') go('lib'); else if (k === '3') go('list');
  else if (k === '/') {
    ev.preventDefault();
    if (ui.view === 'list') { const el = document.getElementById('l-add'); if (el) el.focus(); }
    else { if (ui.view !== 'lib') go('lib'); const el = document.getElementById('lib-q'); if (el) el.focus(); }
  }
  else if (k === 'n' || k === 'N') { ev.preventDefault(); A.newChoice(); }
  else if (ui.view === 'home' && k === 'ArrowRight' && !ui.wk) A.wkNext();
  else if (ui.view === 'home' && k === 'ArrowLeft' && ui.wk) A.wkBack();
  else if (k === '?') FA.toast('Tasten: 1 2 3 Reiter · / Suchen · N Neues Gericht · ← → Woche · Esc schließt');
});
window.addEventListener('hashchange', () => { const v = location.hash.slice(1); if (VIEWS[v] && v !== ui.view) { ui.view = v; render(true); } });
/* ---------- Native Details: Fenster zum Schließen runterziehen, Bilder sanft einblenden ---------- */
// Fenster am Griff/Kopf nach unten ziehen = schließen (nur Handy; Knöpfe bleiben)
(() => {
  const root = document.getElementById('sheet'); let y0 = null, dy = 0, sh = null;
  root.addEventListener('pointerdown', e => {
    if (innerWidth >= 900 || !e.target.closest('.grab, .sheet-head') || e.target.closest('button, input, a, label')) return;
    sh = root.querySelector('.sheet'); y0 = e.clientY; dy = 0; sh.style.transition = 'none'; root.setPointerCapture && root.setPointerCapture(e.pointerId);
  });
  root.addEventListener('pointermove', e => { if (y0 == null) return; dy = Math.max(0, e.clientY - y0); sh.style.transform = `translateY(${dy}px)`; });
  const end = () => { if (y0 == null) return; y0 = null; sh.style.transition = ''; sh.style.transform = ''; if (dy > 90) closeSheet(); dy = 0; };
  root.addEventListener('pointerup', end); root.addEventListener('pointercancel', end);
})();
function markLoaded(el) { el.querySelectorAll('.art img').forEach(i => { if (i.complete) i.classList.add('ok'); }); }
document.addEventListener('load', e => { if (e.target.tagName === 'IMG') e.target.classList.add('ok'); }, true);
document.addEventListener('error', e => { if (e.target.tagName === 'IMG') e.target.classList.add('ok'); }, true);
window.APP = { S, render: () => { render(); if (ui.sheet && ui.sheet.t === 'settings') renderSheet(); }, closeSheet: () => ui.sheet && closeSheet() };
render(true);
// Android: Rezept aus einer anderen App hierher geteilt (Manifest „share_target“) → Assistent mit dem Link öffnen
(() => {
  const q = new URLSearchParams(location.search), all = [q.get('url'), q.get('text'), q.get('title')].filter(Boolean).join(' ');
  const m = all.match(/https?:\/\/\S+/i);
  if (!q.has('url') && !q.has('text') && !q.has('title')) return;  // Chrome hängt die geteilten Werte als ?url=…&text=… an
  history.replaceState(null, '', location.pathname + '#lib');
  ui.view = 'lib'; render(true);
  ui.sheet = { t: 'wiz', step: 'link', type: 'main', preset: true, name: '', lines: [], extras: [], sides: [], def: null, plate: null,
    link: m ? m[0] : '', msg: m ? 'Link übernommen – tippe auf „Rezept holen“.' : 'Im Geteilten war kein Link.' };
  renderSheet(true);
})();
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => {});
})();

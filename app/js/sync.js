/* ==========================================================================
   Anmeldung, Haushalt und Synchronisierung mit Supabase.
   Aktiv nur, wenn config.js ausgefüllt ist – sonst läuft die App rein lokal.
   Prinzip: Jeder Datensatz (Gericht, Plan-Eintrag, Listenartikel …) ist eine Zeile
   in „records“. Lokale Änderungen werden als Differenz hochgeladen, fremde Änderungen
   kommen per Echtzeit-Kanal herein. Offline wird lokal weitergearbeitet und später
   nachgeholt. Konflikte: Wer zuletzt speichert, gewinnt – pro Datensatz.
   ========================================================================== */
(function () {
  'use strict';
  const CFG = window.WEW_CONFIG || {};
  if (!CFG.supabaseUrl || !CFG.supabaseAnonKey) return;
  const esc = FA.esc;
  const META_KEY = 'was-essen-wir:sync';
  const SEP = '\u0001';
  let sb = null, user = null, hh = null, last = new Map(), cursor = null, status = 'verbinde', channel = null;
  let pushTimer = null, pullTimer = null, pushing = false, pushAgain = false, ready = false;

  /* ---------- Abbildung: App-Zustand ⇄ Datensätze ---------- */
  const byId = (getArr, setArr) => ({
    get: s => getArr(s).map(e => [e.id, e]),
    set: (s, id, v) => { const a = getArr(s), i = a.findIndex(e => e.id === id); if (i < 0) a.push(v); else a[i] = v; },
    del: (s, id) => setArr(s, getArr(s).filter(e => e.id !== id)),
  });
  const byKey = (getObj, val) => ({
    get: s => Object.entries(getObj(s)).map(([k, v]) => [k, val ? true : v]),
    set: (s, id, v) => { getObj(s)[id] = val ? true : v; },
    del: (s, id) => { delete getObj(s)[id]; },
  });
  const SETTINGS = {
    range: [s => s.range, (s, v) => { s.range = v; }],
    listprefs: [s => s.list.prefs, (s, v) => { s.list.prefs = v; }],
    people: [s => s.prefs.people, (s, v) => { s.prefs.people = v; }],
    printed: [s => s.list.printed, (s, v) => { s.list.printed = v; }],
    hiddenStaples: [s => s.list.hiddenStaples, (s, v) => { s.list.hiddenStaples = v; }],
  };
  const COLLS = {
    ing: byKey(s => s.ings), dish: byKey(s => s.dishes),
    plan: byId(s => s.plan, (s, a) => { s.plan = a; }),
    hist: byId(s => s.history, (s, a) => { s.history = a; }),
    manual: byId(s => s.list.manual, (s, a) => { s.list.manual = a; }),
    checked: byKey(s => s.list.checked, true), have: byKey(s => s.list.have, true),
    freq: byKey(s => (s.list.freq = s.list.freq || {})),
    catlearn: byKey(s => (s.list.catLearn = s.list.catLearn || {})),  // gelernte Kategorien (ab 1.9)
    codes: byKey(s => (s.list.codes = s.list.codes || {})),  // gescannte Strichcodes → Name/Sorte (ab 2.29)
    setting: {
      get: s => Object.entries(SETTINGS).map(([k, [g]]) => [k, g(s)]).filter(([, v]) => v != null),
      set: (s, id, v) => SETTINGS[id] && SETTINGS[id][1](s, v),
      del: (s, id) => SETTINGS[id] && SETTINGS[id][1](s, undefined),
    },
  };
  function snapshot(s) {
    const m = new Map();
    for (const c in COLLS) for (const [id, v] of COLLS[c].get(s)) m.set(c + SEP + id, JSON.stringify(v));
    return m;
  }
  function emptyState(old) {
    return { v: FA.VERSION, ings: {}, dishes: {}, plan: [], history: [], range: { start: FA.today(), days: 7 },
      list: { checked: {}, have: {}, manual: [], freq: {}, catLearn: {}, codes: {} }, prefs: { app: (old && old.prefs && old.prefs.app) || {} } };
  }

  /* ---------- Metadaten (welcher Stand ist schon synchron?) ---------- */
  function loadMeta() {
    try { const m = JSON.parse(localStorage.getItem(META_KEY)); if (m && hh && m.hid === hh.id) { last = new Map(m.last); cursor = m.cursor; return true; } } catch (e) { /* */ }
    last = new Map(); cursor = null; return false;
  }
  function saveMeta() { try { localStorage.setItem(META_KEY, JSON.stringify({ hid: hh && hh.id, hh: hh && { id: hh.id, name: hh.name, join_code: hh.join_code }, last: [...last], cursor })); } catch (e) { /* */ } }
  // Zuletzt bekannter Haushalt – damit die App auch ohne Netz (Supermarkt!) sofort mit den Daten dieses Geräts startet
  function cachedHH() { try { const m = JSON.parse(localStorage.getItem(META_KEY)); return m && m.hh && m.hh.id === m.hid ? m.hh : null; } catch (e) { return null; } }
  let offlineStart = false, retryTimer = null;
  function goOffline() {
    offlineStart = true; ready = false; FA.onSave = null;
    FA.AI.invoke = async () => { throw new Error('Ohne Internet geht die KI leider nicht.'); };
    setStatus('offline'); hideGate(); APP.render();
    clearTimeout(retryTimer); retryTimer = setTimeout(() => { if (!ready) boot(); }, 20000);
  }
  function setStatus(s) { status = s; const el = document.getElementById('sync-state'); if (el) el.textContent = statusText(); }
  const statusText = () => ({ ok: 'Synchron ✓', sync: 'Synchronisiere …', offline: 'Offline – wird nachgeholt', verbinde: 'Verbinde …' })[status] || status;

  /* ---------- Hochladen ---------- */
  function schedulePush(ms = 700) { if (!ready) return; clearTimeout(pushTimer); pushTimer = setTimeout(push, ms); }
  async function push() {
    if (!ready) return;
    if (pushing) { pushAgain = true; return; }
    pushing = true;
    try {
      const cur = snapshot(APP.S.state), rows = [], keys = [];
      for (const [k, v] of cur) if (last.get(k) !== v) { const [coll, id] = k.split(SEP); rows.push({ household_id: hh.id, coll, id, data: JSON.parse(v), deleted: false }); keys.push([k, v]); }
      for (const k of last.keys()) if (!cur.has(k)) { const [coll, id] = k.split(SEP); rows.push({ household_id: hh.id, coll, id, data: null, deleted: true }); keys.push([k, null]); }
      // Schutzsperre (nach dem Datenverlust vom 3.12.): Will dieses Gerät auf einen Schlag mehrere Gerichte löschen,
      // ist das fast immer ein kaputter/zurückgesetzter Stand – dann NICHT hochladen, sondern vom Server neu laden.
      const delDishes = rows.filter(r => r.deleted && r.coll === 'dish').length;
      const allDishes = [...last.keys()].filter(k => k.startsWith('dish' + SEP)).length;
      if (delDishes >= 3 || (allDishes && delDishes / allDishes > .3)) {
        const ok = confirm(`Achtung: Auf diesem Gerät würden ${delDishes} Gerichte für den ganzen Haushalt gelöscht.\n\nWirklich löschen? (Abbrechen = nichts hochladen und den Stand vom Server neu laden)`);
        if (!ok) { pushing = false; await reloadFromServer(); return; }
      }
      if (rows.length) {
        setStatus('sync');
        for (let i = 0; i < rows.length; i += 400) {
          const { error } = await sb.from('records').upsert(rows.slice(i, i + 400));
          if (error) throw error;
        }
        keys.forEach(([k, v]) => { if (v == null) last.delete(k); else last.set(k, v); });
        saveMeta();
      }
      setStatus('ok');
    } catch (e) { console.warn('Sync (hochladen):', e); setStatus('offline'); clearTimeout(pushTimer); pushTimer = setTimeout(push, 15000); }
    finally { pushing = false; if (pushAgain) { pushAgain = false; schedulePush(200); } }
  }

  /* ---------- Herunterladen ---------- */
  function schedulePull(ms = 300) { clearTimeout(pullTimer); pullTimer = setTimeout(pull, ms); }
  async function fetchSince(since) {
    const out = [];
    for (let page = 0; ; page++) {
      let q = sb.from('records').select('coll,id,data,deleted,updated_at').eq('household_id', hh.id).order('updated_at').range(page * 1000, page * 1000 + 999);
      if (since) q = q.gt('updated_at', since);
      const { data, error } = await q;
      if (error) throw error;
      out.push(...data);
      if (data.length < 1000) return out;
    }
  }
  async function pull() {
    if (!ready) return;
    try {
      // 5 Sekunden Überlappung, damit gleichzeitige Änderungen nicht verloren gehen
      const since = cursor ? new Date(new Date(cursor).getTime() - 5000).toISOString() : null;
      const recs = await fetchSince(since);
      const st = APP.S.state, cur = snapshot(st);
      let changed = false;
      for (const r of recs) {
        const k = r.coll + SEP + r.id, c = COLLS[r.coll];
        if (!cursor || r.updated_at > cursor) cursor = r.updated_at;
        if (!c) continue;
        if (cur.get(k) !== last.get(k)) continue; // lokale, noch nicht hochgeladene Änderung hat Vorrang
        const v = r.deleted ? null : JSON.stringify(r.data);
        if (v === (last.get(k) ?? null)) continue;
        if (r.deleted) { c.del(st, r.id); last.delete(k); } else { c.set(st, r.id, r.data); last.set(k, v); }
        changed = true;
      }
      saveMeta();
      if (changed) { APP.S.save(true); APP.render(); }
      setStatus('ok');
    } catch (e) { console.warn('Sync (laden):', e); setStatus('offline'); }
  }

  /* ---------- Haushalt laden / anlegen ---------- */
  async function loadHousehold() {
    const { data, error } = await sb.from('members').select('household_id, households(id,name,join_code)').eq('user_id', user.id).maybeSingle();
    if (error) throw error;
    return data ? data.households : null;
  }
  // Alles vom Server neu übernehmen (z. B. wenn die Schutzsperre einen verdächtigen Stand verhindert hat)
  async function reloadFromServer() {
    const recs = await fetchSince(null), st = emptyState(APP.S.state);
    last = new Map(); cursor = null;
    for (const r of recs) { if (!cursor || r.updated_at > cursor) cursor = r.updated_at; if (r.deleted || !COLLS[r.coll]) continue; COLLS[r.coll].set(st, r.id, r.data); last.set(r.coll + SEP + r.id, JSON.stringify(r.data)); }
    APP.S.replace(st); saveMeta(); APP.render(); setStatus('ok');
  }
  async function startSync(fresh) {
    const known = loadMeta();
    if (fresh || !known || APP.S.fresh || APP.S.state._seed) {  // Beispieldaten nie hochladen, sondern vom Server holen
      // Erster Start auf diesem Gerät für diesen Haushalt: Daten komplett aus der Datenbank übernehmen
      const recs = await fetchSince(null);
      const live = recs.filter(r => !r.deleted);
      if (live.length) {
        const st = emptyState(APP.S.state);
        last = new Map(); cursor = null;
        for (const r of recs) { if (!cursor || r.updated_at > cursor) cursor = r.updated_at; if (r.deleted || !COLLS[r.coll]) continue; COLLS[r.coll].set(st, r.id, r.data); last.set(r.coll + SEP + r.id, JSON.stringify(r.data)); }
        APP.S.replace(st); saveMeta(); APP.closeSheet(); APP.render();
      } else { last = new Map(); cursor = null; saveMeta(); }
      APP.S.fresh = false;  // nur beim allerersten Abgleich komplett übernehmen
    }
    ready = true;
    FA.onSave = () => schedulePush();
    FA.AI.invoke = async (task, payload) => {
      const { data, error } = await sb.functions.invoke('ai', { body: Object.assign({ task }, payload) });
      if (error) { let msg = ''; try { msg = (await error.context.json()).error; } catch (e) { /* */ } throw new Error(msg || 'Die KI ist gerade nicht erreichbar.'); }
      return data;
    };
    await pull(); await push();
    if (channel) sb.removeChannel(channel);
    channel = sb.channel('records-' + hh.id)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'records', filter: `household_id=eq.${hh.id}` }, () => schedulePull())
      .subscribe();
    hideGate();
    APP.render();
  }

  /* ---------- Anmelde-Oberfläche ---------- */
  let gateMode = 'login', gateMsg = '';
  function gate(html) {
    let el = document.getElementById('auth');
    if (!el) { el = document.createElement('div'); el.id = 'auth'; document.body.appendChild(el); }
    el.innerHTML = `<div class="auth-card"><div class="auth-logo">🍽</div>${html}</div>`;
    el.hidden = false; document.body.classList.add('locked');
    const f = el.querySelector('input'); if (f) setTimeout(() => f.focus(), 50);
  }
  function hideGate() { const el = document.getElementById('auth'); if (el) el.hidden = true; document.body.classList.remove('locked'); }
  function showLogin() {
    const reg = gateMode === 'register';
    gate(`<h2>${reg ? 'Konto anlegen' : 'Anmelden'}</h2><p class="muted">${reg ? 'Jede Person bekommt ein eigenes Konto. Danach verbindet ihr euch über einen Haushalt.' : 'Melde dich an, damit eure Pläne auf allen Geräten gleich sind.'}</p>
      <form data-s-form="${reg ? 'register' : 'login'}">
        <input type="email" name="email" placeholder="E-Mail" autocomplete="email" required>
        <input type="password" name="pw" placeholder="Passwort${reg ? ' (mind. 8 Zeichen)' : ''}" autocomplete="${reg ? 'new-password' : 'current-password'}" minlength="${reg ? 8 : 1}" required>
        ${gateMsg ? `<p class="auth-msg">${esc(gateMsg)}</p>` : ''}
        <button class="btn primary" type="submit">${reg ? 'Konto anlegen' : 'Anmelden'}</button>
      </form>
      <button class="link" data-s="${reg ? 'toLogin' : 'toRegister'}">${reg ? 'Ich habe schon ein Konto' : 'Neu hier? Konto anlegen'}</button>
      ${reg ? '' : '<button class="link" data-s="reset" style="margin-top:6px;color:var(--muted)">Passwort vergessen?</button>'}`);
  }
  function showHousehold() {
    gate(`<h2>Euer Haushalt</h2><p class="muted">Eine Person legt den Haushalt an, alle anderen treten mit dem Code bei.</p>
      <form data-s-form="create" class="auth-box"><b>Neuen Haushalt anlegen</b>
        <input name="name" placeholder="Name, z. B. Familie Muster" value="Familie">
        <label class="auth-check"><input type="checkbox" name="all"> Auch Plan, Verlauf und Liste von diesem Gerät übernehmen</label>
        <small class="muted">Sonst werden nur die Gerichte und Beilagen übernommen.</small>
        <button class="btn primary" type="submit">Anlegen</button></form>
      <form data-s-form="join" class="auth-box"><b>Mit Code beitreten</b>
        <input name="code" placeholder="Einladungscode, z. B. 7F3K2A" autocapitalize="characters" autocomplete="off">
        <button class="btn" type="submit">Beitreten</button></form>
      ${gateMsg ? `<p class="auth-msg">${esc(gateMsg)}</p>` : ''}
      <button class="link" data-s="logout" style="color:var(--muted)">Abmelden (${esc(user.email)})</button>`);
  }
  async function afterLogin() {
    if (ready || loggingIn) return;
    loggingIn = true;
    try { await afterLogin2(); } finally { loggingIn = false; }
  }
  let loggingIn = false;
  async function afterLogin2() {
    if (!offlineStart) gate('<h2>Einen Moment …</h2><p class="muted">Daten werden geladen.</p>');
    try {
      const h = await loadHousehold();
      if (!h) { hh = null; offlineStart = false; gateMsg = ''; showHousehold(); return; }
      hh = h;
      await startSync(false);
    } catch (e) {
      console.warn(e);
      if (offlineStart) return goOffline();  // kein Netz: mit den Daten dieses Geräts weiterarbeiten, später abgleichen
      gateMsg = 'Verbindung fehlgeschlagen. Bist du online?'; showLogin();
    }
  }

  document.addEventListener('submit', async ev => {
    const f = ev.target.closest('[data-s-form]'); if (!f) return;
    ev.preventDefault();
    const fd = new FormData(f), kind = f.dataset.sForm, btn = f.querySelector('button[type=submit]');
    btn.disabled = true; gateMsg = '';
    try {
      if (kind === 'login') {
        const { error } = await sb.auth.signInWithPassword({ email: fd.get('email'), password: fd.get('pw') });
        if (error) throw new Error(/confirm/i.test(error.message) ? 'Bitte bestätige zuerst deine E-Mail-Adresse (Link in der Mail).' : 'E-Mail oder Passwort stimmt nicht.');
      } else if (kind === 'register') {
        const { data, error } = await sb.auth.signUp({ email: fd.get('email'), password: fd.get('pw'), options: { emailRedirectTo: location.href.split('#')[0] } });
        if (error) throw new Error(error.message.includes('registered') ? 'Diese E-Mail ist schon registriert – bitte anmelden.' : 'Konto konnte nicht angelegt werden: ' + error.message);
        if (!data.session) { gateMode = 'login'; gateMsg = 'Fast geschafft: Bitte bestätige den Link in der E-Mail und melde dich dann an.'; showLogin(); return; }
      } else if (kind === 'create') {
        const { data, error } = await sb.rpc('create_household', { hname: fd.get('name') });
        if (error) throw new Error(error.message);
        hh = data;
        const st = APP.S.state;
        if (!fd.get('all')) { st.plan = []; st.history = []; st.list = { checked: {}, have: {}, manual: [], freq: {}, prefs: st.list.prefs }; st.range = { start: FA.today(), days: 7 }; APP.S.save(true); }
        last = new Map(); cursor = null; saveMeta();
        await startSync(false);
        FA.toast(`Haushalt angelegt. Einladungscode: ${hh.join_code}`);
        return;
      } else if (kind === 'join') {
        const { data, error } = await sb.rpc('join_household', { code: fd.get('code') });
        if (error) throw new Error(/nicht gefunden/.test(error.message) ? 'Diesen Code gibt es nicht.' : error.message);
        hh = data; await startSync(true); FA.toast(`Willkommen bei „${hh.name}“`); return;
      }
    } catch (e) {
      gateMsg = e.message;
      if (kind === 'create' || kind === 'join') showHousehold(); else showLogin();
    } finally { btn.disabled = false; }
  });
  document.addEventListener('click', async ev => {
    const b = ev.target.closest('[data-s]'); if (!b) return;
    ev.preventDefault();
    const a = b.dataset.s;
    if (a === 'toRegister' || a === 'toLogin') { gateMode = a === 'toRegister' ? 'register' : 'login'; gateMsg = ''; showLogin(); }
    if (a === 'reset') {
      const email = (document.querySelector('#auth input[name=email]') || {}).value;
      if (!email) { gateMsg = 'Bitte zuerst die E-Mail-Adresse eintragen.'; showLogin(); return; }
      await sb.auth.resetPasswordForEmail(email, { redirectTo: location.href.split('#')[0] });
      gateMsg = 'Falls es das Konto gibt, ist eine Mail zum Zurücksetzen unterwegs.'; showLogin();
    }
    if (a === 'logout') {
      if (!confirm('Abmelden? Die Daten bleiben online gespeichert.')) return;
      ready = false; FA.onSave = null; FA.AI.invoke = null; if (channel) sb.removeChannel(channel);
      await sb.auth.signOut(); localStorage.removeItem(META_KEY); hh = null; user = null; gateMode = 'login'; gateMsg = '';
      APP.closeSheet(); showLogin();
    }
    if (a === 'copyCode') { try { await navigator.clipboard.writeText(hh.join_code); FA.toast('Code kopiert'); } catch (e) { FA.toast('Code: ' + hh.join_code); } }
    if (a === 'syncNow') { await push(); await pull(); FA.toast(statusText()); }
  });

  /* ---------- Einstellungen: Konto & Haushalt ---------- */
  window.SYNC = {
    settingsHtml: () => !hh ? '' : `
      <div class="settings-row"><div><b>Haushalt „${esc(hh.name)}“</b><div class="muted">Einladungscode für weitere Familienmitglieder</div></div><button class="btn sm" data-s="copyCode" style="font-family:ui-monospace,monospace;letter-spacing:.08em">${esc(hh.join_code)}</button></div>
      <div class="settings-row"><div><b>Synchronisierung</b><div class="muted" id="sync-state">${statusText()}</div></div><button class="btn sm ghost" data-s="syncNow">Jetzt</button></div>
      <div class="settings-row"><div><b>Angemeldet</b><div class="muted">${esc(user ? user.email : '')}</div></div><button class="btn sm ghost" data-s="logout">Abmelden</button></div>
      <p class="sim-note">Daten liegen in eurer eigenen Supabase-Datenbank und sind nur für Mitglieder dieses Haushalts sichtbar. KI-Anfragen laufen über euren Server-Baustein (Tageslimit).</p>`,
  };

  /* ---------- Start ---------- */
  function loadLib() {
    return new Promise((res, rej) => {
      if (window.supabase) return res();
      const sc = document.createElement('script');
      sc.src = 'vendor/supabase-2.49.4.js';  // liegt in der App (Offline-Start), nicht mehr vom CDN
      sc.onload = res; sc.onerror = () => rej(new Error('Supabase-Bibliothek nicht geladen'));
      document.head.appendChild(sc);
    });
  }
  let booted = false;
  async function boot() {
    clearTimeout(retryTimer);
    // Gerät kennt den Haushalt schon → App sofort mit den Daten dieses Geräts zeigen, Abgleich läuft im Hintergrund
    const known = cachedHH();
    offlineStart = !!(known && !APP.S.fresh && !APP.S.state._seed);
    if (offlineStart) {
      hh = hh || known; setStatus(navigator.onLine === false ? 'offline' : 'verbinde');
      if (!ready) FA.AI.invoke = async () => { throw new Error('Noch keine Verbindung – die KI geht nur mit Internet.'); };  // nie in die Simulation fallen
    }
    else gate('<h2>Einen Moment …</h2><p class="muted">Verbinde mit eurer Datenbank.</p>');
    try { await loadLib(); } catch (e) { if (offlineStart) return goOffline(); gate('<h2>Keine Verbindung</h2><p class="muted">Bitte prüfe die Internetverbindung und lade die App neu.</p>'); return; }
    if (!sb) {
      sb = window.supabase.createClient(CFG.supabaseUrl, CFG.supabaseAnonKey, { auth: { persistSession: true, autoRefreshToken: true } });
      sb.auth.onAuthStateChange((evt, session) => {
        if (evt === 'PASSWORD_RECOVERY') { const pw = prompt('Neues Passwort (mind. 8 Zeichen):'); if (pw && pw.length >= 8) sb.auth.updateUser({ password: pw }).then(() => FA.toast('Passwort geändert')); }
        if (evt === 'SIGNED_IN' && session && (!user || user.id !== session.user.id)) { user = session.user; afterLogin(); }
      });
    }
    // Ohne Netz versucht Supabase die Sitzung lange zu erneuern – dann nach 6 s schon mal offline weiterarbeiten
    const sess = sb.auth.getSession().catch(e => ({ error: e }));
    let res = offlineStart ? await Promise.race([sess, new Promise(r => setTimeout(() => r({ timeout: true }), 6000))]) : await sess;
    if (res.timeout) { goOffline(); res = await sess; if (ready) return; }
    user = res.data && res.data.session && res.data.session.user;
    if (user) afterLogin();
    else if (offlineStart && (res.error || navigator.onLine === false)) goOffline();  // Sitzung ließ sich ohne Netz nicht erneuern
    else { offlineStart = false; showLogin(); }
    if (booted) return; booted = true;
    window.addEventListener('online', () => { if (ready) { push(); pull(); } else if (offlineStart) boot(); });
    document.addEventListener('visibilitychange', () => { if (ready && document.visibilityState === 'visible') { pull(); push(); } });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else setTimeout(boot, 0);
})();

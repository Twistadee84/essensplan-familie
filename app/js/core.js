/* ==========================================================================
   „Was essen wir?" – gemeinsamer Kern für alle drei Designprototypen
   Identische Beispieldaten + identische Logik (Planung, Einkaufsliste,
   Historie, KI-Simulation). Nur die Oberfläche unterscheidet sich.
   ========================================================================== */
(function (G) {
  'use strict';

  const VERSION = 6;

  /* ---------- Kategorien (Reihenfolge ≈ Weg durch den Supermarkt) ---------- */
  /* Abteilungen in grober Laufreihenfolge durch den Supermarkt (Lidl/Aldi/REWE ähnlich) */
  const CATS = [
    { id: 'obst', name: 'Obst & Gemüse', emoji: '🥦' },
    { id: 'back', name: 'Brot & Backwaren', emoji: '🥖' },
    { id: 'fleisch', name: 'Fleisch & Fisch', emoji: '🥩' },
    { id: 'kuehl', name: 'Wurst & Kühlregal', emoji: '🥓' },
    { id: 'molkerei', name: 'Milch, Käse & Eier', emoji: '🧀' },
    { id: 'fruehstueck', name: 'Frühstück', emoji: '🥣' },
    { id: 'trocken', name: 'Nudeln, Reis & Backen', emoji: '🍝' },
    { id: 'konserven', name: 'Konserven & Fertiges', emoji: '🥫' },
    { id: 'gewuerze', name: 'Gewürze, Öl & Saucen', emoji: '🧂' },
    { id: 'suess', name: 'Süßes & Snacks', emoji: '🍫' },
    { id: 'tk', name: 'Tiefkühl', emoji: '❄️' },
    { id: 'getraenke', name: 'Getränke', emoji: '🧃' },
    { id: 'drogerie', name: 'Drogerie & Baby', emoji: '🧴' },
    { id: 'haushalt', name: 'Haushalt', emoji: '🧽' },
    { id: 'tier', name: 'Tierbedarf', emoji: '🐾' },
    { id: 'sonst', name: 'Sonstiges', emoji: '🛒' },
  ];
  /* Unbekannte Kategorie (z. B. von einer neueren App-Version) → Sonstiges statt Absturz */
  const catOf = id => CATS.find(c => c.id === id) || CATS[CATS.length - 1];
  const UNITS = ['g', 'kg', 'ml', 'l', 'Stk', 'Pck', 'Dose', 'Glas', 'Bund', 'Becher', 'Flasche', 'EL', 'TL'];
  const UNIT_BASE = { g: ['g', 1], kg: ['g', 1000], ml: ['ml', 1], l: ['ml', 1000] };

  /* ---------- Zutatenkatalog ---------- */
  const ING_SEED = `
burgerbroetchen|Burgerbrötchen|back|Stk
hack|Rinderhack|fleisch|g
cheddar|Cheddar-Scheiben|molkerei|Pck
tomaten|Tomaten|obst|Stk
zwiebeln|Zwiebeln|obst|Stk
eisberg|Eisbergsalat|obst|Stk
bacon|Bacon|kuehl|Pck
gurken|Gewürzgurken|konserven|Glas
ketchup|Ketchup|konserven|Flasche
haehnchen|Hähnchenbrustfilet|fleisch|g
schnitzel|Schweineschnitzel|fleisch|Stk
paniermehl|Paniermehl|trocken|Pck
eier|Eier|molkerei|Stk
zitrone|Zitrone|obst|Stk
knoblauch|Knoblauch|obst|Stk
lasagneplatten|Lasagneplatten|trocken|Pck
passata|Passierte Tomaten|konserven|Pck
mozzarella|Mozzarella|molkerei|Stk
parmesan|Parmesan|molkerei|g
milch|Milch|molkerei|ml
butter|Butter|molkerei|g
mehl|Mehl|trocken|g
pizzateig|Pizzateig|kuehl|Pck
salami|Salami|kuehl|Pck
pilze|Champignons|obst|g
paprika|Paprika|obst|Stk
mais|Mais|konserven|Dose
schinken|Kochschinken|kuehl|Pck
wraps|Weizen-Wraps|back|Pck
gouda|Gouda gerieben|molkerei|g
avocado|Avocado|obst|Stk
schmand|Schmand|molkerei|Becher
spaghetti|Spaghetti|trocken|g
moehren|Möhren|obst|g
pommes|Pommes|tk|g
reis|Basmatireis|trocken|g
kroketten|Kroketten|tk|g
kartoffeln|Kartoffeln, mehligk.|obst|kg
zucchini|Zucchini|obst|Stk
brokkoli|Brokkoli|obst|Stk
gurke|Salatgurke|obst|Stk
kopfsalat|Kopfsalat|obst|Stk
radieschen|Radieschen|obst|Bund
dressing|Salatdressing|konserven|Flasche
baguette|Baguette|back|Stk
kraeuterbutter|Kräuterbutter|kuehl|Stk
brot|Bauernbrot|back|Stk
aufschnitt|Wurstaufschnitt|kuehl|Pck
kaese|Käseaufschnitt|molkerei|Pck
frischkaese|Frischkäse|molkerei|Pck
olivenoel|Olivenöl|konserven|ml
kokosmilch|Kokosmilch|konserven|Dose
currypaste|Currypaste|konserven|Glas
fischstaebchen|Fischstäbchen|tk|Pck
schnittlauch|Schnittlauch|obst|Bund`.trim().split('\n').map(r => r.split('|'));

  const L = (ing, qty, unit) => ({ ing, qty: qty == null ? null : qty, unit: unit || null });

  /* ---------- Gerichte & Beilagen ---------- */
  const DISH_SEED = [
    { id: 'haehnchen', type: 'main', name: 'Hähnchen', emoji: '🍗', tint: '#F6D58E', fav: true,
      base: [L('haehnchen', 600, 'g')], optional: [L('zitrone', 1, 'Stk'), L('knoblauch', 2, 'Stk')],
      sides: ['reis', 'pommes', 'ofengemuese', 'salat', 'pueree'], defaultSide: 'reis',
      recipe: 'Hähnchen mit Paprika, Salz und Öl einreiben, 25 Min. bei 200 °C in den Ofen.' },
    { id: 'schnitzel', type: 'main', name: 'Schnitzel', emoji: '🥩', tint: '#F3C7A6', fav: false,
      base: [L('schnitzel', 4, 'Stk'), L('paniermehl', 1, 'Pck'), L('eier', 2, 'Stk')], optional: [L('zitrone', 1, 'Stk')],
      sides: ['kroketten', 'salat', 'pommes', 'pueree'], defaultSide: 'kroketten', recipe: '' },
    { id: 'cheeseburger', type: 'main', name: 'Cheeseburger', emoji: '🍔', tint: '#F5C48B', fav: true,
      base: [L('burgerbroetchen', 4, 'Stk'), L('hack', 500, 'g'), L('cheddar', 1, 'Pck')],
      optional: [L('tomaten', 2, 'Stk'), L('zwiebeln', 1, 'Stk'), L('eisberg', 1, 'Stk'), L('bacon', 1, 'Pck'), L('gurken', 1, 'Glas'), L('ketchup', 1, 'Flasche')],
      sides: ['pommes', 'salat'], defaultSide: 'pommes', recipe: 'Patties à 125 g formen, scharf anbraten, Käse in der letzten Minute drauf.' },
    { id: 'lasagne', type: 'main', name: 'Lasagne', emoji: '🥘', tint: '#F2B39B', fav: false,
      base: [L('lasagneplatten', 1, 'Pck'), L('hack', 500, 'g'), L('passata', 1, 'Pck'), L('mozzarella', 1, 'Stk'), L('milch', 500, 'ml'), L('butter', 50, 'g'), L('mehl', 50, 'g')],
      optional: [L('parmesan', 50, 'g')], sides: ['salat', 'baguette'], defaultSide: null, recipe: '' },
    { id: 'pizza', type: 'main', name: 'Pizza', emoji: '🍕', tint: '#F7CF94', fav: true,
      base: [L('pizzateig', 2, 'Pck'), L('passata', 1, 'Pck'), L('mozzarella', 2, 'Stk')],
      optional: [L('salami', 1, 'Pck'), L('pilze', 250, 'g'), L('paprika', 1, 'Stk'), L('schinken', 1, 'Pck'), L('mais', 1, 'Dose'), L('zwiebeln', 1, 'Stk')],
      sides: ['salat'], defaultSide: null, recipe: '' },
    { id: 'wraps', type: 'main', name: 'Wraps', emoji: '🌯', tint: '#D9E4A6', fav: false,
      base: [L('wraps', 1, 'Pck'), L('haehnchen', 400, 'g'), L('gouda', 150, 'g')],
      optional: [L('avocado', 2, 'Stk'), L('tomaten', 2, 'Stk'), L('eisberg', 1, 'Stk'), L('mais', 1, 'Dose'), L('schmand', 1, 'Becher'), L('paprika', 1, 'Stk')],
      sides: [], defaultSide: null, recipe: '' },
    { id: 'spaghetti', type: 'main', name: 'Spaghetti Bolognese', emoji: '🍝', tint: '#F4B8A0', fav: true,
      base: [L('spaghetti', 500, 'g'), L('hack', 400, 'g'), L('passata', 1, 'Pck'), L('zwiebeln', 1, 'Stk'), L('moehren', 100, 'g')],
      optional: [L('parmesan', 50, 'g')], sides: ['salat'], defaultSide: null, recipe: '' },
    { id: 'abendbrot', type: 'main', name: 'Abendbrot', emoji: '🥪', tint: '#E9D9B8', fav: false,
      base: [L('brot', 1, 'Stk')],
      optional: [L('aufschnitt', 1, 'Pck'), L('kaese', 1, 'Pck'), L('frischkaese', 1, 'Pck'), L('radieschen', 1, 'Bund'), L('gurke', 1, 'Stk'), L('tomaten', 3, 'Stk'), L('eier', 4, 'Stk'), L('schnittlauch', 1, 'Bund')],
      sides: [], defaultSide: null, recipe: '' },
    { id: 'curry', type: 'main', name: 'Hähnchen-Curry', emoji: '🍛', tint: '#F3D27C', fav: false,
      base: [L('haehnchen', 500, 'g'), L('kokosmilch', 1, 'Dose'), L('currypaste', 1, 'Glas'), L('paprika', 2, 'Stk')],
      optional: [L('brokkoli', 1, 'Stk')], sides: ['reis'], defaultSide: 'reis', recipe: '' },
    { id: 'fischstaebchen', type: 'main', name: 'Fischstäbchen', emoji: '🐟', tint: '#BFD9E6', fav: false,
      base: [L('fischstaebchen', 1, 'Pck')], optional: [L('zitrone', 1, 'Stk')],
      sides: ['pueree', 'salat', 'pommes'], defaultSide: 'pueree', recipe: '' },
    // Beilagen
    { id: 'pommes', type: 'side', name: 'Pommes', emoji: '🍟', tint: '#F8DB8A', fav: false, base: [L('pommes', 750, 'g')], optional: [L('ketchup', 1, 'Flasche')], sides: [], defaultSide: null, recipe: '' },
    { id: 'reis', type: 'side', name: 'Reis', emoji: '🍚', tint: '#ECE6D6', fav: false, base: [L('reis', 300, 'g')], optional: [], sides: [], defaultSide: null, recipe: '' },
    { id: 'kroketten', type: 'side', name: 'Kroketten', emoji: '🧆', tint: '#EBC490', fav: false, base: [L('kroketten', 600, 'g')], optional: [], sides: [], defaultSide: null, recipe: '' },
    { id: 'pueree', type: 'side', name: 'Kartoffelpüree', emoji: '🥔', tint: '#EFDDB0', fav: false, base: [L('kartoffeln', 1, 'kg'), L('milch', 200, 'ml'), L('butter', 50, 'g')], optional: [], sides: [], defaultSide: null, recipe: '' },
    { id: 'ofengemuese', type: 'side', name: 'Ofengemüse', emoji: '🫑', tint: '#CFE3B0', fav: false, base: [L('zucchini', 1, 'Stk'), L('paprika', 2, 'Stk'), L('moehren', 300, 'g')], optional: [L('olivenoel', 30, 'ml')], sides: [], defaultSide: null, recipe: '' },
    { id: 'salat', type: 'side', name: 'Gemischter Salat', emoji: '🥗', tint: '#C9E5B9', fav: true, base: [L('kopfsalat', 1, 'Stk'), L('gurke', 1, 'Stk'), L('tomaten', 3, 'Stk')], optional: [L('radieschen', 1, 'Bund'), L('dressing', 1, 'Flasche')], sides: [], defaultSide: null, recipe: '' },
    { id: 'baguette', type: 'side', name: 'Baguette', emoji: '🥖', tint: '#EDD3A2', fav: false, base: [L('baguette', 1, 'Stk')], optional: [L('kraeuterbutter', 1, 'Stk')], sides: [], defaultSide: null, recipe: '' },
  ];

  // Historie: [Tage relativ zu heute, Hauptgericht | _left | _out | null, Beilagen]
  const HIST = [
    [-2, '_left'], [-3, 'abendbrot'], [-4, null, ['pueree', 'ofengemuese']], [-5, 'cheeseburger', ['pommes']], [-6, 'haehnchen', ['pommes']],
    [-8, 'abendbrot'], [-9, 'haehnchen', ['reis', 'ofengemuese']], [-10, '_out'], [-12, 'pizza', ['salat']], [-13, 'spaghetti'],
    [-15, 'cheeseburger', ['pommes', 'salat']], [-16, 'schnitzel', ['kroketten', 'salat']], [-17, 'abendbrot'], [-19, 'haehnchen', ['reis']],
    [-20, '_left'], [-22, 'spaghetti'], [-24, 'pizza'], [-25, 'fischstaebchen', ['pueree']], [-27, 'cheeseburger', ['pommes']],
    [-30, 'lasagne', ['salat']], [-33, 'haehnchen', ['pueree']], [-36, 'abendbrot'], [-41, 'wraps'], [-45, 'schnitzel', ['pommes']], [-63, 'curry', ['reis']],
  ];

  /* ---------- Hilfsfunktionen ---------- */
  const clone = o => JSON.parse(JSON.stringify(o));
  let _u = 0;
  const uid = () => Date.now().toString(36) + (++_u).toString(36) + Math.random().toString(36).slice(2, 5);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const pad = n => String(n).padStart(2, '0');
  const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const parse = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
  const today = () => iso(new Date());
  const addDays = (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return iso(d); };
  const diffDays = (a, b) => Math.round((parse(b) - parse(a)) / 864e5);
  const WD = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
  const WDL = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'];
  const MON = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
  const wd = s => WD[parse(s).getDay()];
  const wdLong = s => WDL[parse(s).getDay()];
  const dm = s => { const d = parse(s); return `${d.getDate()}.${d.getMonth() + 1}.`; };
  const dLong = s => { const d = parse(s); return `${d.getDate()}. ${MON[d.getMonth()]}`; };
  const rel = s => { const n = diffDays(today(), s); return n === 0 ? 'Heute' : n === 1 ? 'Morgen' : n === -1 ? 'Gestern' : n === 2 ? 'Übermorgen' : null; };
  const dayName = s => rel(s) || wdLong(s);
  const fmtNum = v => (Math.round(v * 100) / 100).toLocaleString('de-DE');
  const fmtSince = n => n == null ? 'noch nie' : n <= 0 ? 'heute' : n === 1 ? 'gestern' : n < 14 ? `vor ${n} Tagen` : n < 60 ? `vor ${Math.round(n / 7)} Wochen` : `vor ${Math.round(n / 30)} Monaten`;

  /* ---------- Seed ---------- */
  function seed() {
    const t = today();
    const s = { v: VERSION, ings: {}, dishes: {}, plan: [], history: [], range: { start: t, days: 7 },
      list: { checked: {}, have: { mehl: true, olivenoel: true }, manual: [] }, prefs: {} };
    ING_SEED.forEach(([id, name, cat, unit]) => { s.ings[id] = { id, name, cat, unit }; });
    DISH_SEED.forEach(d => { s.dishes[d.id] = clone(d); });
    const P = (o, kind, main, sides = [], opts = [], note = '') =>
      s.plan.push({ id: uid(), date: o == null ? null : addDays(t, o), kind, main, sides, opts, note, status: 'planned' });
    P(-1, 'dish', 'spaghetti', [], ['spaghetti:parmesan']);
    P(0, 'dish', 'haehnchen', ['reis', 'ofengemuese'], ['haehnchen:zitrone']);
    P(1, 'dish', 'cheeseburger', ['pommes'], ['cheeseburger:tomaten', 'cheeseburger:eisberg', 'cheeseburger:bacon']);
    P(3, 'leftovers', null);
    P(4, 'dish', 'lasagne', ['salat'], []);
    P(6, 'out', null, [], [], 'Pizza bestellen');
    P(null, 'dish', 'wraps', [], ['wraps:avocado', 'wraps:tomaten', 'wraps:schmand']);
    HIST.forEach(([o, m, sides]) => {
      const kind = m === '_left' ? 'leftovers' : m === '_out' ? 'out' : 'dish';
      s.history.push({ id: uid(), date: addDays(t, o), main: kind === 'dish' ? m : null, sides: sides || [], kind });
    });
    s.list.manual = [
      { id: uid(), name: 'Bananen', cat: 'obst' },
      { id: uid(), name: 'Mineralwasser', cat: 'getraenke' },
      { id: uid(), name: 'Spülmaschinentabs', cat: 'sonst' },
    ];
    return recat(s);
  }

  /* ---------- Migrationen: alten Datenstand schrittweise auf VERSION bringen ----------
     Bei jeder Änderung am Datenformat: VERSION erhöhen und hier einen Schritt ergänzen,
     z. B. MIGRATIONS[5] = s => { s.neuesFeld = s.neuesFeld || []; };
     Niemals Daten verwerfen. */
  const MIGRATIONS = {
    5: s => { s.list = s.list || {}; s.list.catLearn = s.list.catLearn || {}; },  // gelernte Kategorien
    6: s => recat(s),  // neue Abteilungen (Frühstück, Gewürze, Süßes, Drogerie, Haushalt, Tier)
  };
  /* Einmalig neu einsortieren: nur in die neuen Abteilungen bzw. raus aus „Sonstiges“.
     Was der Haushalt selbst festgelegt hat (catLearn), bleibt unangetastet. */
  const NEW_CATS = ['fruehstueck', 'gewuerze', 'suess', 'drogerie', 'haushalt', 'tier'];
  function recat(s) {
    const learn = (s.list && s.list.catLearn) || {};
    const fix = o => {
      if (!o || !o.name || learn[norm(o.name)]) return;
      const k = kwCat(o.name);
      if (!CATS.some(c => c.id === o.cat)) o.cat = k;
      else if (k !== o.cat && (NEW_CATS.includes(k) || (o.cat === 'sonst' && k !== 'sonst'))) o.cat = k;
    };
    Object.values(s.ings || {}).forEach(fix);
    ((s.list && s.list.manual) || []).forEach(fix);
    return s;
  }
  function migrate(s) {
    let v = Number(s.v) || 0;
    if (v > VERSION) return s;  // Daten von einer neueren App-Version: unverändert lassen
    while (v < VERSION) { v++; if (MIGRATIONS[v]) MIGRATIONS[v](s); }
    s.v = VERSION;
    // Fehlende Grundstruktur ergänzen (schützt vor Abstürzen bei unvollständigen Daten)
    s.ings = s.ings || {}; s.dishes = s.dishes || {}; s.plan = s.plan || []; s.history = s.history || [];
    s.range = s.range || { start: today(), days: 7 }; s.prefs = s.prefs || {};
    s.list = Object.assign({ checked: {}, have: {}, manual: [], catLearn: {} }, s.list || {});
    return s;
  }

  function store(key) {
    const K = 'was-essen-wir:' + key;
    let s = null;
    try { s = JSON.parse(localStorage.getItem(K)); } catch (e) { s = null; }
    // Nur wenn auf diesem Gerät gar nichts gespeichert ist, mit Beispieldaten starten.
    // Ältere Datenstände werden migriert – NIE durch Beispieldaten ersetzt, sonst würde
    // der Sync die echten Daten des Haushalts online löschen.
    const fresh = !s || typeof s !== 'object';
    if (fresh) { s = seed(); s._seed = true; } else s = migrate(s);  // _seed: reine Beispieldaten – dürfen nie in den Abgleich
    const api = {
      get state() { return s; },
      fresh,  // true = Gerät hatte keine eigenen Daten (sync.js lädt dann alles aus der Datenbank)
      save(silent) { try { localStorage.setItem(K, JSON.stringify(s)); } catch (e) { /* privat-Modus */ } if (!silent && G.FA.onSave) G.FA.onSave(); },
      replace(n) { s = n; try { localStorage.setItem(K, JSON.stringify(s)); } catch (e) { /* */ } },
      reset() { s = seed(); s._seed = true; api.save(); },
    };
    api.save();
    return api;
  }

  /* ---------- Kategorisierung ---------- */
  /* Wörterbuch: typische deutsche Einkaufsbegriffe je Abteilung (klein geschrieben, Mehrzahl wird automatisch erkannt).
     Ergänzen: einfach Wörter an die passende Zeile hängen. */
  const KW_SRC = {
    obst: `apfel,äpfel,banane,birne,tomate,cocktailtomate,rispentomate,cherrytomate,strauchtomate,gurke,salatgurke,minigurke,salat,kopfsalat,eisbergsalat,eisberg,feldsalat,rucola,romana,
      lollo,endivie,chicorée,radicchio,babyspinat,zwiebel,rote zwiebel,gemüsezwiebel,frühlingszwiebel,lauchzwiebel,schalotte,knoblauch,paprika,spitzpaprika,zucchini,möhre,möhren,karotte,
      bundmöhre,kartoffel,frühkartoffel,süßkartoffel,drilling,pilz,champignon,steinpilz,pfifferling,kräuterseitling,shiitake,zitrone,limette,avocado,kräuter,petersilie,schnittlauch,basilikum,
      dill,koriander,minze,rosmarin,thymian,salbei,ingwer,chili,peperoni,jalapeño,lauch,porree,sellerie,staudensellerie,knollensellerie,brokkoli,broccoli,blumenkohl,kohl,weißkohl,rotkohl,
      wirsing,spitzkohl,grünkohl,rosenkohl,pak choi,chinakohl,spinat,mangold,radieschen,rettich,kohlrabi,aubergine,kürbis,hokkaido,butternut,spargel,fenchel,maiskolben,rote bete,
      bohnen grün,grüne bohnen,buschbohnen,zuckerschote,erbsenschote,okra,artischocke,pastinake,petersilienwurzel,schwarzwurzel,topinambur,rhabarber,erdbeere,himbeere,heidelbeere,
      blaubeere,brombeere,johannisbeere,stachelbeere,beere,traube,weintraube,kiwi,mango,ananas,melone,wassermelone,honigmelone,orange,blutorange,mandarine,clementine,grapefruit,pomelo,
      pfirsich,nektarine,pflaume,zwetschge,kirsche,aprikose,granatapfel,feige,dattel frisch,papaya,maracuja,passionsfrucht,litschi,physalis,kaki,quitte,kokosnuss,obst,gemüse,kresse,
      sprossen,keimlinge,suppengrün,salatmischung,salatherz,obstsalat,smoothie-mix`,
    back: `brot,brötchen,semmel,schrippe,weckle,toast,toastbrot,vollkorntoast,sandwichtoast,baguette,ciabatta,fladenbrot,pide,naan,pita,wrap,tortilla,tortillas,croissant,brezel,laugenbrezel,
      laugenstange,laugenbrötchen,vollkornbrot,roggenbrot,mischbrot,dinkelbrot,sauerteigbrot,bauernbrot,körnerbrot,pumpernickel,knäckebrot,zwieback,kuchen,blechkuchen,muffin,donut,
      berliner,krapfen,hörnchen,stuten,hefezopf,rosinenbrötchen,burgerbrötchen,hotdog-brötchen,buns,aufbackbrötchen,aufbackbaguette,brioche,bagel,panini,focaccia,tortenboden,
      biskuitboden,mürbeteigboden,waffelbrot,pumpkin brot,backwaren,brötchentüte`,
    fleisch: `hack,hackfleisch,rinderhack,gemischtes hack,schweinehack,hähnchen,hühnchen,huhn,hähnchenbrust,hähnchenschenkel,hähnchenkeule,chicken wings,hähnchenflügel,pute,putenbrust,
      putenschnitzel,putengeschnetzeltes,rind,rindfleisch,rinderfilet,rinderbraten,rinderrouladen,roulade,suppenfleisch,beinscheibe,schwein,schweinefleisch,schweinefilet,schweinenacken,
      schweinebauch,schweinebraten,schnitzel,kotelett,nackensteak,steak,rumpsteak,hüftsteak,entrecote,filet,braten,gulasch,geschnetzeltes,gyros,spare ribs,rippchen,ribs,haxe,eisbein,
      kassler,kasseler,leber,ente,entenbrust,gans,lamm,lammkeule,lammkotelett,kalb,kalbfleisch,wild,reh,hirsch,bratwurst,grillwurst,rostbratwurst,cevapcici,frikadelle,bulette,mett,
      fisch,lachs,lachsfilet,forelle,kabeljau,seelachs,alaska-seelachs,scholle,dorade,wolfsbarsch,zander,pangasius,thunfischsteak,garnele,garnelen,scampi,shrimps,muscheln,miesmuscheln,
      tintenfisch,calamari,fleisch,grillfleisch,marinade fleisch`,
    kuehl: `bacon,speck,frühstücksspeck,schinkenwürfel,speckwürfel,schinken,kochschinken,katenschinken,serrano,parmaschinken,salami,aufschnitt,wurst,wurstaufschnitt,fleischwurst,lyoner,
      mortadella,leberwurst,teewurst,mettwurst,cabanossi,chorizo,leberkäse,wiener,würstchen,wienerle,frankfurter,weißwurst,geflügelwurst,putenaufschnitt,sülze,räucherlachs,matjes,
      hering,bismarckhering,fischsalat,tofu,räuchertofu,tempeh,seitan,vegane wurst,veggie,pizzateig,blätterteig,flammkuchenteig,quicheteig,strudelteig,hefeteig,teig,croissantteig,
      gnocchi,schupfnudeln,maultaschen,spätzle,frische nudeln,tortellini,ravioli,hummus,tzatziki,kräuterquark,aufstrich,brotaufstrich,feinkostsalat,kartoffelsalat,nudelsalat,
      krautsalat,coleslaw,eiersalat,fleischsalat,pesto frisch,guacamole,salsa frisch,antipasti,oliven frisch,feinkost,quiche,fertigsalat,sushi,sandwich fertig`,
    molkerei: `milch,vollmilch,frischmilch,h-milch,fettarme milch,laktosefrei,buttermilch,kefir,ayran,joghurt,jogurt,naturjoghurt,griechischer joghurt,fruchtjoghurt,trinkjoghurt,skyr,quark,
      magerquark,speisequark,sahne,schlagsahne,kochsahne,sprühsahne,saure sahne,sauerrahm,schmand,crème fraîche,creme fraiche,butter,süßrahmbutter,kräuterbutter,margarine,
      frischkäse,käse,reibekäse,streukäse,gouda,emmentaler,edamer,tilsiter,bergkäse,butterkäse,cheddar,mozzarella,burrata,parmesan,grana padano,pecorino,feta,hirtenkäse,schafskäse,
      halloumi,grillkäse,camembert,brie,gorgonzola,ziegenkäse,mascarpone,ricotta,hüttenkäse,körniger frischkäse,scheibenkäse,käsescheiben,raclettekäse,eier,ei,freilandeier,bio-eier,
      pudding,grießpudding,milchreis,dessert,hafermilch,haferdrink,sojamilch,sojadrink,mandelmilch,mandeldrink,reisdrink,kokosdrink,drink,milchdrink,kakaodrink,eiskaffee,
      milchschnitte,quarkspeise,joghurtdrink`,
    fruehstueck: `müsli,knuspermüsli,cornflakes,haferflocken,porridge,granola,cerealien,schoko-müsli,frühstücksflocken,marmelade,konfitüre,gelee,fruchtaufstrich,honig,nutella,nussnougatcreme,
      schokocreme,erdnussbutter,mandelmus,cashewmus,ahornsirup,agavendicksaft,rübenkraut,kaffee,kaffeebohnen,kaffeepulver,espresso,espressobohnen,instantkaffee,löslicher kaffee,
      kaffeepads,pads,kaffeekapseln,kapseln,cappuccino,tee,schwarztee,grüntee,früchtetee,kräutertee,pfefferminztee,kamillentee,rooibos,chai,teebeutel,kakao,kakaopulver,trinkschokolade,
      kaba,nesquik,zwieback frühstück,toastaufstrich,brotbelag süß,frühstück`,
    trocken: `nudel,nudeln,pasta,spaghetti,spaghettini,linguine,penne,fusilli,farfalle,rigatoni,tagliatelle,bandnudeln,makkaroni,maccheroni,hörnchennudeln,spirelli,lasagne,lasagneplatten,
      cannelloni,suppennudeln,eiernudeln,vollkornnudeln,reisnudeln,glasnudeln,mie nudeln,mie,udon,soba,reis,basmati,basmatireis,jasminreis,langkornreis,risottoreis,milchreis trocken,
      wildreis,vollkornreis,couscous,bulgur,quinoa,hirse,polenta,grieß,hartweizengrieß,linsen,rote linsen,berglinsen,kichererbsen trocken,mehl,weizenmehl,dinkelmehl,vollkornmehl,
      speisestärke,stärke,maisstärke,zucker,rohrzucker,puderzucker,vanillezucker,brauner zucker,gelierzucker,backpulver,natron,hefe,trockenhefe,vanille,vanilleschote,backaroma,
      schokotropfen,kuvertüre,zartbitter kuvertüre,streusel,zuckerstreusel,mandeln,gemahlene mandeln,mandelblättchen,haselnüsse,walnüsse,cashew,cashewkerne,pinienkerne,sonnenblumenkerne,
      kürbiskerne,leinsamen,chiasamen,sesam,kerne,nüsse,nuss,rosinen,cranberries,datteln,getrocknete aprikosen,trockenobst,trockenfrüchte,kokosraspel,paniermehl,semmelbrösel,
      panko,kartoffelpüree pulver,kartoffelpüree,püreepulver,knödel pulver,kloßmehl,instant,tortilla chips backen,backmischung,puddingpulver,götterspeise,tortenguss,gelatine,agar`,
    konserven: `dose,dosen,konserve,passierte tomaten,passiert,passierte,stückige tomaten,gehackte tomaten,pizzatomaten,geschälte tomaten,tomaten dose,tomatenmark,mais,mais dose,bohnen,
      kidneybohnen,weiße bohnen,baked beans,kichererbsen,linsen dose,erbsen dose,erbsen und möhren,champignons dose,sauerkraut,rotkohl glas,gewürzgurke,cornichons,silberzwiebeln,
      rote bete glas,oliven,kapern,peperoni glas,jalapeños glas,artischockenherzen,getrocknete tomaten,thunfisch,thunfisch dose,sardinen,makrele dose,hering dose,kokosmilch,
      kokoscreme,apfelmus,mus,pfirsiche dose,ananas dose,mandarinen dose,obstkonserve,fertigsuppe,suppe,tütensuppe,eintopf dose,ravioli dose,fertiggericht,instantnudeln,
      5-minuten-terrine,fix,würzmischung fix,fix für,gemüsebrühe glas,ajvar,antipasti glas,babynahrung glas,glas`,
    gewuerze: `salz,meersalz,jodsalz,kräutersalz,pfeffer,pfefferkörner,gewürz,gewürze,paprikapulver,edelsüß,rosenscharf,currypulver,curry,chilipulver,chiliflocken,cayenne,kreuzkümmel,
      kümmel,zimt,muskat,muskatnuss,oregano,majoran,lorbeer,lorbeerblätter,nelken,piment,kurkuma,ingwerpulver,knoblauchpulver,zwiebelpulver,italienische kräuter,kräuter der provence,
      tk-kräuter getrocknet,gyrosgewürz,grillgewürz,hähnchengewürz,steakgewürz,brühe,gemüsebrühe,hühnerbrühe,rinderbrühe,brühwürfel,fond,bratenfond,öl,olivenöl,rapsöl,sonnenblumenöl,
      sesamöl,kokosöl,bratöl,essig,balsamico,apfelessig,weißweinessig,kräuteressig,ketchup,curryketchup,senf,mittelscharfer senf,dijonsenf,süßer senf,mayo,mayonnaise,remoulade,
      sauce,soße,sojasauce,sojasoße,teriyaki,worcestersauce,tabasco,sriracha,sambal,sambal oelek,chilisauce,süß-sauer,bbq,bbq-sauce,grillsauce,cocktailsauce,knoblauchsauce,
      hollandaise,bratensoße,soßenbinder,pesto,pesto genovese,pesto rosso,currypaste,tomatensauce,pastasauce,dressing,salatdressing,salatkrönung,maggi,würze,flüssigwürze,
      tahin,harissa,senfsauce,meerrettich,wasabi`,
    suess: `schokolade,schoki,zartbitterschokolade,vollmilchschokolade,tafel schokolade,pralinen,schokoriegel,riegel,müsliriegel,kinderriegel,kinder schokolade,snickers,mars,twix,bounty,
      kitkat,milka,ritter sport,lindt,merci,toffifee,raffaello,überraschungsei,kekse,butterkekse,cookies,keks,prinzenrolle,leibniz,oreo,waffeln,waffelröllchen,löffelbiskuit,
      gummibärchen,haribo,fruchtgummi,weingummi,lakritz,bonbons,kaugummi,lutscher,marshmallows,chips,kartoffelchips,paprikachips,tortilla chips,nachos,erdnussflips,flips,
      salzstangen,brezeln snack,cracker,salzcracker,popcorn,nüsse snack,erdnüsse,studentenfutter,nussmischung,süßigkeiten,süßes,snacks,knabberzeug,dominosteine,lebkuchen,
      spekulatius,stollen,schokoweihnachtsmann,osterhase,mon cheri,eis am stiel`,
    tk: `tk,tiefkühl,tiefgekühlt,gefroren,pommes,pommes frites,wedges,kroketten,rösti,röstinchen,kartoffeltaschen,fischstäbchen,backfisch,schlemmerfilet,tk-lachs,erbsen,tk-erbsen,
      tk-spinat,rahmspinat,blattspinat,tk-gemüse,gemüsemischung,buttergemüse,kaisergemüse,brokkoli tk,beerenmischung,tk-beeren,tk-himbeeren,tiefkühlpizza,pizza,steinofenpizza,
      flammkuchen tk,baguettes tk,lasagne tk,tk-kräuter,eis,eiscreme,speiseeis,vanilleeis,schokoeis,eiswürfel,magnum,cornetto,tk-hähnchen,chicken nuggets,nuggets,cordon bleu tk,
      frühlingsrollen,gyoza,dumplings,tk-garnelen,blätterteig tk,kräuterbaguette`,
    getraenke: `wasser,mineralwasser,sprudel,stilles wasser,medium,saft,apfelsaft,orangensaft,o-saft,traubensaft,multivitaminsaft,kirschsaft,ananassaft,tomatensaft,direktsaft,nektar,
      schorle,apfelschorle,saftschorle,cola,cola zero,coca-cola,pepsi,fanta,sprite,mezzo mix,spezi,limo,limonade,eistee,ice tea,bionade,energy,energydrink,red bull,club mate,mate,
      tonic,tonic water,ginger ale,bitter lemon,sirup,getränkesirup,bier,pils,weizen,weißbier,radler,alkoholfrei,malzbier,wein,rotwein,weißwein,rosé,sekt,prosecco,secco,
      champagner,aperol,likör,schnaps,wodka,gin,rum,whisky,korn,glühwein,cider,getränk,getränke,kasten,leergut`,
    drogerie: `zahnpasta,zahncreme,zahnbürste,zahnseide,mundspülung,shampoo,spülung,haarspülung,haarkur,duschgel,duschbad,seife,flüssigseife,handseife,deo,deodorant,deospray,creme,
      handcreme,bodylotion,lotion,gesichtscreme,sonnencreme,sonnenspray,after sun,lippenpflege,labello,nivea,rasierer,rasierklingen,rasierschaum,rasiergel,wattepads,wattestäbchen,
      tampons,binden,slipeinlagen,damenhygiene,inkontinenz,windeln,pampers,feuchttücher,babytücher,babyöl,babypuder,wundcreme,schnuller,babynahrung,babybrei,milchnahrung,
      pflaster,verband,kopfschmerztabletten,tabletten,vitamine,nahrungsergänzung,taschentücher,tempo,papiertaschentücher,kosmetiktücher,toilettenpapier,klopapier,feuchtes toilettenpapier,
      serum,hyaluron,balea,alverde,dm,rossmann,ebelin,isana,dove,colgate,elmex,odol,head & shoulders,always,o.b.,haargel,haarspray,haarfarbe,nagellack,make-up,schminke,abschminktücher,kontaktlinsenmittel,ohrstöpsel,kondome,drogerie,hygiene`,
    haushalt: `spülmittel,spüli,handspülmittel,spülmaschinentabs,tabs,geschirrspültabs,klarspüler,regeneriersalz,spülmaschinensalz,waschmittel,colorwaschmittel,vollwaschmittel,flüssigwaschmittel,
      weichspüler,persil,ariel,lenor,fleckentferner,gallseife,putzmittel,allzweckreiniger,reiniger,badreiniger,wc-reiniger,glasreiniger,entkalker,essigreiniger,scheuermilch,
      backofenreiniger,schwamm,schwämme,spülschwamm,putzlappen,mikrofasertuch,spültuch,küchenrolle,küchenpapier,haushaltsrolle,zewa,somat,finish,frosch,pril,meister proper,domestos,sagrotan,swiffer,servietten,alufolie,frischhaltefolie,backpapier,
      gefrierbeutel,zipbeutel,müllbeutel,müllsäcke,biobeutel,brotdose,butterbrotpapier,kerzen,teelichter,streichhölzer,feuerzeug,batterien,akku,glühbirne,leuchtmittel,
      grillkohle,anzünder,blumenerde,tüten,tragetasche,einkaufstasche,staubsaugerbeutel,handschuhe,gummihandschuhe,haushalt`,
    tier: `katzenfutter,trockenfutter,nassfutter,katzenstreu,streu,hundefutter,leckerli,leckerlis,kauknochen,hundekotbeutel,vogelfutter,meisenknödel,fischfutter,kaninchenfutter,heu,
      tierfutter,futter,whiskas,felix,sheba,tierbedarf`,
  };
  const KW = Object.fromEntries(Object.entries(KW_SRC).map(([c, v]) => [c, v.split(',').map(w => w.trim()).filter(Boolean)]));
  const norm = x => String(x == null ? '' : x).trim().toLowerCase();
  const KW_LIST = Object.entries(KW).flatMap(([cat, ws]) => ws.map(w => [w.trim(), cat]));
  const SUFFIX = ['', 'n', 'en', 's', 'e', 'er', 'es'];
  /* Bester Wörterbuch-Treffer für einen Namen. Im Deutschen bestimmt das Wortende, was es ist:
     Hafer|milch, Tomaten|soße, Preisel|beeren. Darum zählen Treffer am Wortende am meisten. */
  function bestMatch(name, list) {
    const n = norm(name);
    const words = n.split(/[^a-zäöüßàâçéèêëîïôûù]+/).filter(Boolean);
    let best = null, score = 0;
    const take = (sc, v) => { if (sc > score) { score = sc; best = v; } };
    for (const [k, v] of list) {
      if (k.includes(' ')) { if (n.includes(k)) take(300 + k.length, v); continue; }
      words.forEach((w, wi) => {
        const last = wi === words.length - 1 ? 20 : 0;
        if (SUFFIX.some(x => w === k + x)) take(200 + k.length + last, v);
        else if ((k.length >= 3 || k === 'öl') && SUFFIX.some(x => w.endsWith(k + x))) take(150 + k.length + last, v);
        else if (k.length >= 4 && w.startsWith(k)) take(60 + k.length + last, v);
        else if (k.length >= 5 && w.includes(k)) take(40 + k.length, v);
      });
    }
    return best;
  }
  function kwCat(name) {
    if (/^(tk|tiefkühl)[\s-]/.test(norm(name))) return 'tk';
    return bestMatch(name, KW_LIST) || 'sonst';
  }
  /* Verkaufseinheiten: Was steckt üblicherweise in dem, was man einmal in den Wagen legt?
     Nur zum Umrechnen von Rezeptmengen („300 g + 400 g Hack“ → 2×). g/ml = Inhalt, Stk = Stück pro Packung. */
  const PACK_SRC = `hack,hackfleisch,rinderhack,schweinehack:g500|hähnchenbrust,hähnchenbrustfilet,hähnchenfilet,putenbrust,geschnetzeltes:g500|lachs,lachsfilet:g250|
    speck,speckwürfel,schinkenwürfel,bacon:g150|schinken,kochschinken:g200|milch,hafermilch,haferdrink:ml1000|sahne,kochsahne,schlagsahne,schmand,saure sahne,sauerrahm,crème fraîche,creme fraiche:g200,ml200|
    frischkäse:g200|quark,magerquark:g500|joghurt,naturjoghurt:g500|butter:g250|mozzarella:g125|feta,hirtenkäse,schafskäse:g200|reibekäse,streukäse,käse gerieben:g200|
    parmesan,grana padano:g150|mascarpone,ricotta:g250|eier,ei:Stk10|nudeln,nudel,spaghetti,penne,fusilli,farfalle,tagliatelle,makkaroni,pasta:g500|lasagneplatten:g500,Stk20|
    reis,basmati,basmatireis,jasminreis,risottoreis:g1000|mehl:g1000|zucker:g1000|haferflocken:g500|linsen,rote linsen,couscous,bulgur,quinoa:g500|
    passierte tomaten,passierte,passiert:g500,ml500|stückige tomaten,gehackte tomaten,pizzatomaten,tomaten dose:g400|tomatenmark:g200|kokosmilch:ml400,g400|
    kidneybohnen,weiße bohnen,kichererbsen:g400|mais:g300|olivenöl:ml500|öl,rapsöl,sonnenblumenöl:ml1000|essig,balsamico:ml500|sojasauce,sojasoße:ml150|ketchup:ml500,g500|
    senf:g250|honig:g500|pesto:g190|currypaste:g100|brühe,gemüsebrühe,hühnerbrühe:ml5000|pommes:g750|erbsen:g750|spinat,rahmspinat,blattspinat:g450|kroketten:g600|
    fischstäbchen:Stk15,g450|blätterteig,pizzateig,flammkuchenteig:Stk1,g400|gnocchi,schupfnudeln,spätzle,tortellini,maultaschen:g500|tortilla,tortillas,wrap,wraps:Stk8|
    burgerbrötchen,buns:Stk4|toast,toastbrot:Stk20|zwiebel,zwiebeln:Stk8,g1000|kartoffel,kartoffeln:Stk12,g2000|möhre,möhren,karotte,karotten:Stk8,g1000|
    tomate,tomaten,cocktailtomaten,rispentomaten:Stk6,g500|knoblauch:Stk10|champignons,champignon,pilze:g400|äpfel,apfel:Stk6,g1000|bananen,banane:Stk5|
    paniermehl,semmelbrösel:g400|speisestärke:g400|cheddar:g200,Stk10|kartoffelpüree:g200`;
  const PACK_LIST = PACK_SRC.split('|').map(x => x.trim()).filter(Boolean).flatMap(e => {
    const [ws, sz] = e.split(':'); const size = {};
    sz.split(',').forEach(p => { const m = p.match(/^(g|ml|Stk)(\d+)$/); if (m) size[m[1]] = +m[2]; });
    return ws.split(',').map(w => [w.trim(), size]);
  });
  const packOf = name => bestMatch(name, PACK_LIST);
  // Vorrat (Salz, Öl, Mehl …): ohne Mengenangabe höchstens 1× – egal wie viele Gerichte es brauchen
  const VORRAT = new Set(['gewuerze']);
  const VORRAT_WORDS = ['mehl', 'zucker', 'salz', 'pfeffer', 'öl', 'olivenöl', 'essig', 'brühe', 'backpulver', 'speisestärke', 'paniermehl', 'honig', 'senf', 'ketchup', 'reis', 'nudeln'];
  const isVorrat = ing => VORRAT.has(ing.cat) || VORRAT_WORDS.includes(norm(ing.name));
  /* Vom Haushalt gelernte Kategorien (z. B. „Hafermilch“ → Molkerei), werden mit synchronisiert */
  const learnedCat = (s, name) => (s && s.list && s.list.catLearn && s.list.catLearn[norm(name)]) || null;
  function setCategory(s, name, cat) {
    if (!CATS.some(c => c.id === cat)) return;
    s.list.catLearn = s.list.catLearn || {};
    s.list.catLearn[norm(name)] = cat;
    s.list.manual.forEach(m => { if (norm(m.name) === norm(name)) m.cat = cat; });
    const ing = findIng(s, name); if (ing) ing.cat = cat;
  }
  function findIng(s, name) {
    const n = name.trim().toLowerCase();
    return Object.values(s.ings).find(i => i.name.toLowerCase() === n) || null;
  }
  function categorize(name, s) {
    const l = learnedCat(s, name); if (l) return l;
    if (s) { const f = findIng(s, name); if (f) return f.cat; }
    return kwCat(name);
  }
  function ensureIngredient(s, name, unit) {
    const f = findIng(s, name);
    if (f) return f.id;
    const cat = categorize(name, s);
    const id = 'x' + uid();
    s.ings[id] = { id, name: name.trim().replace(/^./, c => c.toUpperCase()), cat, unit: unit || (['fleisch', 'trocken'].includes(cat) ? 'g' : 'Stk') };
    return id;
  }
  function searchIngredients(s, q, exclude = []) {
    const n = q.trim().toLowerCase();
    if (!n) return [];
    return Object.values(s.ings)
      .filter(i => !exclude.includes(i.id) && i.name.toLowerCase().includes(n))
      .sort((a, b) => (b.name.toLowerCase().startsWith(n) - a.name.toLowerCase().startsWith(n)) || a.name.localeCompare(b.name))
      .slice(0, 6);
  }
  function popularIngredients(s, exclude = [], n = 10) {
    const c = {};
    Object.values(s.dishes).forEach(d => [...d.base, ...d.optional].forEach(l => { c[l.ing] = (c[l.ing] || 0) + 1; }));
    return Object.keys(c).filter(id => !exclude.includes(id) && s.ings[id]).sort((a, b) => c[b] - c[a]).slice(0, n).map(id => s.ings[id]);
  }

  /* ---------- Gerichte ---------- */
  const mains = s => Object.values(s.dishes).filter(d => d.type === 'main');
  const sides = s => Object.values(s.dishes).filter(d => d.type === 'side');
  function saveDish(s, d) {
    if (!d.id) d.id = d.name.toLowerCase().replace(/[^a-zäöüß0-9]+/g, '-').slice(0, 24) + '-' + uid().slice(-4);
    s.dishes[d.id] = d;
    return d;
  }
  function deleteDish(s, id) {
    delete s.dishes[id];
    Object.values(s.dishes).forEach(d => { d.sides = d.sides.filter(x => x !== id); if (d.defaultSide === id) d.defaultSide = null; });
    s.plan.forEach(e => {
      if (e.main === id) { e.main = null; }
      e.sides = e.sides.filter(x => x !== id);
      e.opts = e.opts.filter(o => !o.startsWith(id + ':'));
    });
    s.plan = s.plan.filter(e => e.kind !== 'dish' || e.main || e.sides.length);
  }

  /* ---------- Planung ---------- */
  const rangeDays = s => Array.from({ length: s.range.days }, (_, i) => addDays(s.range.start, i));
  const entryOn = (s, date) => s.plan.find(e => e.date === date && e.status !== 'skipped') || null;
  const flexEntries = s => s.plan.filter(e => e.date == null && e.status === 'planned');
  const pastOpen = s => { const t = today(); return s.plan.filter(e => e.date && e.date < t && e.status === 'planned').sort((a, b) => a.date.localeCompare(b.date)); };
  function setDay(s, date, data) {
    const ex = date ? entryOn(s, date) : null;
    if (ex) { Object.assign(ex, data); return ex; }
    const e = Object.assign({ id: uid(), date, kind: 'dish', main: null, sides: [], opts: [], note: '', status: 'planned' }, data);
    s.plan.push(e);
    return e;
  }
  function moveEntry(s, id, target) {
    const e = s.plan.find(x => x.id === id);
    if (!e) return;
    if (target) {
      const other = entryOn(s, target);
      if (other && other !== e) { other.date = e.date; if (other.status === 'eaten' && !other.date) other.status = 'planned'; }
    }
    e.date = target || null;
    if (e.status === 'skipped') e.status = 'planned';
  }
  const removeEntry = (s, id) => { s.plan = s.plan.filter(e => e.id !== id); s.history = s.history.filter(h => h.entry !== id); };
  function markEaten(s, id) {
    const e = s.plan.find(x => x.id === id);
    if (!e) return;
    e.status = 'eaten';
    if (!e.date) e.date = today();
    s.history = s.history.filter(h => h.entry !== id);
    s.history.push({ id: uid(), entry: e.id, date: e.date, main: e.main, sides: [...e.sides], kind: e.kind });
  }
  function unmarkEaten(s, id) {
    const e = s.plan.find(x => x.id === id);
    if (e) e.status = 'planned';
    s.history = s.history.filter(h => h.entry !== id);
  }
  function nextFreeDay(s, from) {
    let d = from || today();
    for (let i = 0; i < 60; i++, d = addDays(d, 1)) if (!entryOn(s, d)) return d;
    return null;
  }
  function freeDays(s, days) { const t = today(); return (days || rangeDays(s)).filter(d => d >= t && !entryOn(s, d)); }
  // Die Tage direkt nach dem Zeitraum („Nächste Woche“) – gleich lang wie der Zeitraum
  const rangeEnd = s => addDays(s.range.start, s.range.days - 1);
  const nextDays = s => Array.from({ length: s.range.days }, (_, i) => addDays(s.range.start, s.range.days + i));
  // Ist der Zeitraum vorbei, rückt er im selben Rhythmus weiter (Sa–Fr bleibt Sa–Fr). true = geändert
  function rollRange(s) {
    const t = today(); let n = 0;
    while (rangeEnd(s) < t && n++ < 200) s.range.start = addDays(s.range.start, s.range.days);
    return n > 0;
  }

  function entryParts(s, e) {
    if (!e) return null;
    if (e.kind === 'leftovers') return { title: 'Resteessen', sub: e.note || 'Kein Einkauf nötig', emoji: '🍲', tint: '#E3DCCF' };
    if (e.kind === 'out') return { title: e.note || 'Auswärts / bestellt', sub: 'Heute kocht niemand', emoji: '🛵', tint: '#D8D4EE' };
    const m = e.main && s.dishes[e.main];
    const sd = e.sides.map(id => s.dishes[id]).filter(Boolean);
    if (m) return { title: m.name, sub: sd.length ? 'dazu ' + joinAnd(sd.map(x => x.name)) : '', emoji: m.emoji, tint: m.tint, dish: m, sideDishes: sd };
    if (sd.length) return { title: sd[0].name, sub: sd.length > 1 ? 'dazu ' + joinAnd(sd.slice(1).map(x => x.name)) : 'als Hauptgang', emoji: sd[0].emoji, tint: sd[0].tint, sideDishes: sd };
    return { title: 'Leer', sub: '', emoji: '🍽️', tint: '#ddd' };
  }
  const joinAnd = arr => arr.length < 2 ? arr.join('') : arr.slice(0, -1).join(', ') + ' & ' + arr[arr.length - 1];
  const optLabels = (s, e) => e.opts.map(o => { const [d, i] = o.split(':'); return s.ings[i] && s.dishes[d] ? s.ings[i].name : null; }).filter(Boolean);

  /* ---------- Historie & Abwechslung ---------- */
  function lastEaten(s, id) {
    let last = null;
    s.history.forEach(h => { if ((h.main === id || h.sides.includes(id)) && (!last || h.date > last)) last = h.date; });
    return last;
  }
  const daysSince = (s, id) => { const l = lastEaten(s, id); return l == null ? null : diffDays(l, today()); };
  function timesEaten(s, id, days = 90) {
    const from = addDays(today(), -days);
    return s.history.filter(h => h.date >= from && (h.main === id || h.sides.includes(id))).length;
  }
  function suggestions(s, n = 6) {
    const planned = new Set(s.plan.filter(e => e.status === 'planned' && (!e.date || e.date >= today())).map(e => e.main));
    return mains(s).filter(d => !planned.has(d.id))
      .map(d => { const ds = daysSince(s, d.id); return { d, score: Math.min(ds == null ? 90 : ds, 90) + (d.fav ? 12 : 0) }; })
      .sort((a, b) => b.score - a.score).slice(0, n).map(x => x.d);
  }

  /* ---------- Einkaufsliste ---------- */
  const LIST_DEFAULTS = { group: 'cat', days: 0, checked: 'end', qty: true, src: 'auto', flex: true, pcols: 2, pblank: 8, pplan: true, psize: 'auto' };
  const listPrefs = s => Object.assign({}, LIST_DEFAULTS, s.list.prefs || {});
  const household = s => (s.prefs && s.prefs.people) || 4;
  // Gewichte/Volumen exakt skalieren, Stückzahlen/Packungen aufrunden
  function scaleQty(q, unit, f) {
    if (f === 1) return q;
    if (UNIT_BASE[unit]) { const v = q * f; return unit === 'kg' || unit === 'l' ? Math.round(v * 10) / 10 : v >= 500 ? Math.round(v / 50) * 50 : v >= 100 ? Math.round(v / 10) * 10 : Math.round(v); }
    return Math.ceil(q * f - 1e-9);
  }
  /* Einkaufsliste. Der Zettel zeigt Einkaufsmengen (Anzahl ×), nicht Kochmengen:
     - Zutat ohne Menge: 1× pro Gericht (Vorrat wie Salz/Öl höchstens 1×)
     - Stück/Gewicht mit bekannter Verkaufseinheit: aufrunden (300 g + 400 g Hack → 2×)
     - Packung/Dose/Becher … im Rezept: direkt als Anzahl
     - Personenzahl je Abend skaliert mit
     Selbst ergänzte Zusatzmengen hängen als Einträge (unit 'x', auch negativ) an der Zutat. */
  const COUNT_UNITS = ['x', 'Stk', 'Pck', 'Dose', 'Glas', 'Bund', 'Becher', 'Flasche', 'Netz', 'Beutel', 'Tafel'];
  const isCountUnit = u => !u || COUNT_UNITS.includes(u);
  const cntText = n => fmtNum(n) + '×';
  // Einkaufsmenge mit Packungseinheit: „2 Kisten“, „1 Bund“, „3 Gläser“ (Stk/ohne Einheit bleibt „2×“)
  const PLURAL = { Dose: 'Dosen', Glas: 'Gläser', Flasche: 'Flaschen', Netz: 'Netze', Tafel: 'Tafeln' };
  const unitPl = u => PLURAL[u] || (/e$/.test(u) ? u + 'n' : /ung$/.test(u) ? u + 'en' : u);
  const packText = (n, u) => u ? fmtNum(n) + ' ' + (n === 1 ? u : unitPl(u)) : cntText(n);
  function shopping(s) {
    const t = today(), P = listPrefs(s), until = P.days ? addDays(t, P.days - 1) : null;
    const items = {};
    const hh = household(s);
    const add = (l, label, fac = 1) => {
      const ing = s.ings[l.ing];
      if (!ing) return;
      const it = items[l.ing] || (items[l.ing] = { key: l.ing, ing: l.ing, name: ing.name, cat: ing.cat, perDish: 0, direct: 0, stk: 0, w: {}, small: false, cook: {}, sources: [], detail: [], units: new Set(), mixed: false });
      const pack = packOf(ing.name) || {};
      let note = '';
      if (l.qty == null || l.qty === '') { it.perDish += fac; it.mixed = true; note = '1×'; }
      else {
        const q = Number(l.qty) * fac, u = l.unit || ing.unit || 'Stk';
        const named = (isCountUnit(u) || !UNIT_BASE[u]) && u !== 'Stk' && u !== 'x' && !(u === 'EL' || u === 'TL');
        if (named) it.units.add(u); else it.mixed = true;
        if (u === 'EL' || u === 'TL') { it.small = true; note = fmtNum(Number(l.qty)) + ' ' + u; }
        else if (u === 'Stk' && pack.Stk) { it.stk += q; note = fmtNum(q) + ' Stk'; }
        else if (isCountUnit(u) || !UNIT_BASE[u]) { it.direct += q; note = u === 'Stk' || u === 'x' ? fmtNum(Math.ceil(q - 1e-9)) + '×' : packText(Math.ceil(q - 1e-9), u); }  // eigene Einheiten (Kiste, Beutel …) zählen wie Stück
        else { const [k, f] = UNIT_BASE[u] || [u, 1]; it.w[k] = (it.w[k] || 0) + q * f; note = fmtAmounts({ [k]: q * f }); }
      }
      if (!it.sources.includes(label)) it.sources.push(label);
      it.detail.push([label, note]);
    };
    s.plan.forEach(e => {
      if (e.kind !== 'dish' || e.status !== 'planned') return;
      if (e.date && e.date < t) return;
      if (e.date && until && e.date > until) return;
      if (e.date && e.date > rangeEnd(s)) return;  // „Nächste Woche“ kommt erst auf die Liste, wenn sie dran ist
      if (!e.date && !P.flex) return;
      const fac = (e.people || hh) / hh;
      const label = (e.date ? wd(e.date) : 'Ohne Tag') + ' · ' + entryParts(s, e).title + (e.people && e.people !== hh ? ` (${e.people} P.)` : '');
      const got = e.bought || [];  // schon eingekaufte Zutaten dieses Abendessens
      [e.main, ...e.sides].filter(Boolean).forEach(id => {
        const d = s.dishes[id];
        if (!d) return;
        d.base.forEach(l => { if (!got.includes(l.ing)) add(l, label, fac); });
        d.optional.forEach(l => { if (e.opts.includes(d.id + ':' + l.ing) && !got.includes(l.ing)) add(l, label, fac); });
      });
    });
    // Anzahl für die Gerichte ausrechnen
    Object.values(items).forEach(it => {
      const ing = s.ings[it.ing], pack = packOf(it.name) || {};
      let n = it.direct + (isVorrat(ing) ? Math.min(1, it.perDish) : it.perDish);
      if (it.stk) n += pack.Stk ? it.stk / pack.Stk : it.stk;
      const cook = [];
      for (const k in it.w) {
        cook.push(fmtAmounts({ [k]: it.w[k] }));
        n += pack[k] ? it.w[k] / pack[k] : 1;  // unbekannte Packungsgröße: einmal kaufen
      }
      n = Math.ceil(n - 1e-9);
      if (!n && it.small) n = 1;
      it.base = Math.max(n, 1);
      it.cookText = cook.join(' + ');
      it.pu = !it.mixed && it.units.size === 1 ? [...it.units][0] : null;  // alle Gerichte nennen dieselbe Packungseinheit
    });
    const out = Object.values(items).map(it => ({
      key: it.key, ing: it.ing, name: it.name, cat: it.cat, base: it.base, extra: 0, count: it.base, pu: it.pu, qty: packText(it.base, it.pu), cook: it.cookText,
      detail: it.detail, sources: it.sources, manual: false, checked: !!s.list.checked[it.key], have: !!s.list.have[it.ing],
    }));
    s.list.manual.forEach(m => {
      // Selbst ergänzt, aber das gleiche wie ein Artikel aus dem Plan → als Zusatzmenge in derselben Zeile
      const host = m.ing && out.find(o => !o.manual && o.ing === m.ing);
      if (host) {
        if (m.n != null) {
          if (isCountUnit(m.unit)) host.extra += m.n;
          else { const pack = packOf(host.name) || {}, [k, f] = UNIT_BASE[m.unit] || [m.unit, 1]; host.extra += pack[k] ? Math.ceil(m.n * f / pack[k] - 1e-9) : 1; }
        }
        host.extraIds = [...(host.extraIds || []), m.id];
        return;
      }
      const cnt = isCountUnit(m.unit);
      out.push({ key: 'm:' + m.id, id: m.id, name: m.name, cat: m.cat, manual: true, count: cnt ? (m.n != null ? m.n : 1) : null,
        qty: cnt ? cntText(m.n != null ? m.n : 1) : fmtQty(m.n, m.unit), unit: cnt ? 'x' : m.unit, n: m.n,
        sources: [], detail: [], checked: !!s.list.checked['m:' + m.id], have: false });
    });
    out.forEach(o => {
      if (o.manual) return;
      o.count = Math.max(0, o.base + o.extra); o.qty = packText(o.count, o.pu);
      if (o.count === 0) o.have = true;
      if (o.extra > 0) o.sources.push(`+${fmtNum(o.extra)} extra`);
      if (o.extra < 0 && o.count > 0) o.sources.push(`−${fmtNum(-o.extra)} haben wir`);
    });
    const order = CATS.map(c => c.id);
    out.sort((a, b) => (order.indexOf(catOf(a.cat).id) - order.indexOf(catOf(b.cat).id)) || a.name.localeCompare(b.name, 'de'));
    return out;
  }
  /* Doppelte selbst ergänzte Einträge zusammenlegen (z. B. „Rinderhack“ + „Rinderhackfleisch“, oder ein früher
     eingetippter Artikel, den jetzt auch ein Gericht braucht). Regel wie beim Eintippen: Zahl = gewünschte Gesamtmenge.
     Gibt true zurück, wenn sich etwas geändert hat. */
  function mergeDuplicates(s) {
    let changed = false;
    const list = shopping(s);
    // 1) eigenständige Einträge, die zu einer Zutat aus den Gerichten gehören
    list.filter(i => i.manual && i.count != null).forEach(m => {
      const host = list.find(h => !h.manual && canon(h.name) === canon(m.name));
      if (!host) return;
      const want = m.count, cur = shopping(s).find(h => h.key === host.key);
      s.list.manual = s.list.manual.filter(x => x.id !== m.id); delete s.list.checked['m:' + m.id];
      if (cur && !cur.have && want > cur.count) setExtra(s, cur, want - cur.base);
      changed = true;
    });
    // 2) eigenständige Einträge untereinander
    const seen = new Map();
    s.list.manual.filter(m => !m.ing).forEach(m => {
      const k = canon(m.name), first = seen.get(k);
      if (!first) { seen.set(k, m); return; }
      if (isCountUnit(first.unit) && isCountUnit(m.unit)) { first.n = Math.max(first.n != null ? first.n : 1, m.n != null ? m.n : 1); first.unit = 'x'; first.qty = cntText(first.n); }
      s.list.manual = s.list.manual.filter(x => x !== m); delete s.list.checked['m:' + m.id];
      changed = true;
    });
    return changed;
  }
  /* Menge eines Listenartikels ändern (− / + im Artikel-Fenster). key = Zutat-ID oder 'm:<id>' */
  function adjustItem(s, key, delta) {
    if (key.startsWith('m:')) {
      const m = s.list.manual.find(x => x.id === key.slice(2)); if (!m) return;
      if (isCountUnit(m.unit)) { m.n = Math.max(1, (m.n != null ? m.n : 1) + delta); m.unit = 'x'; m.qty = cntText(m.n); }
      else { const step = m.unit === 'g' || m.unit === 'ml' ? ((m.n || 0) >= 500 ? 100 : 50) : 0.5; m.n = Math.max(step, Math.round(((m.n || 0) + delta * step) * 100) / 100); m.qty = fmtQty(m.n, m.unit); }
      return;
    }
    const it = shopping(s).find(i => i.key === key); if (!it) return;
    if (it.have) { delete s.list.have[it.ing]; s.list.manual = s.list.manual.filter(m => m.ing !== it.ing); return; }  // „Doch kaufen“: zurück auf die Menge für die Gerichte
    const target = Math.max(0, it.count + delta);
    if (target === 0) { s.list.have[it.ing] = true; s.list.manual = s.list.manual.filter(m => m.ing !== it.ing); return; }
    setExtra(s, it, target - it.base);
  }
  // Zusatzmenge (Anzahl) einer Plan-Zutat setzen; vorhandene Zusatz-Einträge werden zusammengefasst
  function setExtra(s, it, extra) {
    s.list.manual = s.list.manual.filter(m => m.ing !== it.ing);
    if (extra) s.list.manual.push({ id: uid(), name: it.name, ing: it.ing, cat: it.cat, n: extra, unit: 'x', qty: '' });
  }
  function fmtAmounts(a) {
    return Object.entries(a).map(([u, v]) => {
      if (u === 'g') return v >= 1000 ? fmtNum(v / 1000) + ' kg' : fmtNum(v) + ' g';
      if (u === 'ml') return v >= 1000 ? fmtNum(v / 1000) + ' l' : fmtNum(v) + ' ml';
      return fmtNum(v) + ' ' + u;
    }).join(' + ');
  }
  function groupByCat(items) {
    return CATS.map(c => ({ cat: c, items: items.filter(i => catOf(i.cat).id === c.id) })).filter(g => g.items.length);
  }
  /* ---------- Freitext-Artikel verstehen: „2 Gurken“, „500 g Hack“, „Milch 2 l“ ---------- */
  const UNIT_WORDS = { g: 'g', gr: 'g', gramm: 'g', kg: 'kg', kilo: 'kg', ml: 'ml', l: 'l', liter: 'l', stk: 'Stk', 'stück': 'Stk', st: 'Stk', x: 'Stk',
    pck: 'Pck', pack: 'Pck', packung: 'Pck', packungen: 'Pck', 'päckchen': 'Pck', dose: 'Dose', dosen: 'Dose', glas: 'Glas', 'gläser': 'Glas',
    bund: 'Bund', becher: 'Becher', flasche: 'Flasche', flaschen: 'Flasche', netz: 'Netz', beutel: 'Beutel', tafel: 'Tafel', tafeln: 'Tafel' };
  const UNIT_RX = Object.keys(UNIT_WORDS).sort((a, b) => b.length - a.length).join('|');
  function parseItem(text) {
    const t = String(text || '').trim().replace(/\s+/g, ' ');
    const num = v => Number(String(v).replace(',', '.'));
    let m = t.match(new RegExp(`^(\\d+(?:[.,]\\d+)?)\\s*(${UNIT_RX})?\\.?\\s+(.+)$`, 'i'));
    if (!m) { const b = t.match(new RegExp(`^(.+?)\\s+(\\d+(?:[.,]\\d+)?)\\s*(${UNIT_RX})?\\.?$`, 'i')); if (b) m = [b[0], b[2], b[3], b[1]]; }
    if (!m) return { name: t, n: null, unit: null };
    const name = m[3].trim().replace(/^./, c => c.toUpperCase());
    return { name, n: num(m[1]), unit: m[2] ? UNIT_WORDS[m[2].toLowerCase()] : null };
  }
  // Wortstamm grob: Gurken/Gurke → gurk, Tomaten → tomat, Eier → eier
  const stem = w => w.toLowerCase().trim().replace(/(en|n|s|e)$/, '');
  /* Einheitliche Form eines Artikelnamens, damit Varianten desselben Produkts zusammenfallen:
     Rinderhackfleisch = Rinderhack, Karotten = Möhren, Hähnchenbrustfilet = Hähnchenbrust, Eier = Ei.
     Verschiedene Produkte (Rinderhack ≠ Schweinehack) bleiben getrennt. */
  const SYN = [[/hackfleisch$/, 'hack'], [/^hack$/, 'hack'], [/karotte(n)?$/, 'möhre'], [/mohrrübe(n)?$/, 'möhre'], [/hähnchenbrustfilet(s)?$/, 'hähnchenbrust'],
    [/hühnchen/, 'hähnchen'], [/hühnerbrust$/, 'hähnchenbrust'], [/lachsfilet(s)?$/, 'lachs'], [/^eier$/, 'ei'], [/lauchzwiebel(n)?$/, 'frühlingszwiebel'],
    [/joghurt$/, 'joghurt'], [/jogurt$/, 'joghurt'], [/^h-milch$/, 'milch'], [/^vollmilch$/, 'milch'], [/kartoffel(n)?$/, 'kartoffel'], [/tomate(n)?$/, 'tomate'], [/^gurke(n)?$/, 'salatgurke']];
  function canon(name) {
    let n = norm(name).replace(/\s*\(.*?\)\s*/g, '').replace(/[\s-]+/g, '');
    for (const [rx, to] of SYN) n = n.replace(rx, to);
    return stem(n);
  }
  function matchName(a, b) {
    const x = canon(a), y = canon(b);
    if (x === y) return 2;
    return x.length >= 4 && y.endsWith(x) ? 1 : 0;  // „Gurke“ passt zu „Salatgurke“
  }
  function findCatalog(s, name) {
    const exact = findIng(s, name); if (exact) return exact;
    const hits = Object.values(s.ings).map(i => [i, matchName(name, i.name)]).filter(([, q]) => q).sort((a, b) => b[1] - a[1] || a[0].name.length - b[0].name.length);
    return hits.length ? hits[0][0] : null;
  }
  const fmtQty = (n, unit) => n == null ? '' : fmtNum(n) + ' ' + (unit || 'Stk');
  /* Fügt einen Artikel hinzu. Rückgabe sagt, was passiert ist (für die Meldung):
     { m, merged: 'plan'|'manual'|null, into: Name } */
  /* Selbst ergänzen (Eintippen, Häufig-Knöpfe, Zettel-Scan).
     „Apfelsaft“ → 1×, „3x Joghurt“ / „Bratwurst 20x“ → 3× / 20×, „500 g Hack“ → 500 g.
     Steht der Artikel schon drauf: ohne Zahl nichts ändern (Rückgabe merged:'exists', die Oberfläche bietet „+1“ an),
     mit Zahl die Menge dazuzählen. */
  function addManual(s, text) {
    const p = parseItem(text);
    if (!p.name) return null;
    if (p.unit === 'Stk') p.unit = 'x';
    const list = shopping(s).filter(i => !i.checked);
    const onList = list.map(i => [i, matchName(p.name, i.name)]).filter(([, q]) => q).sort((a, b) => b[1] - a[1])[0];
    const key = p.name.toLowerCase(); s.list.freq = s.list.freq || {}; s.list.freq[key] = { name: p.name, n: ((s.list.freq[key] || {}).n || 0) + 1 };
    if (onList) {
      const it = onList[0];
      if (p.n == null) return { item: it, merged: 'exists', into: it.name };
      // Zahl bei einem Artikel, der schon draufsteht = gewünschte Gesamtmenge („6x Milch“ → 6×), nie weniger als nötig
      if (it.manual) {
        const m = s.list.manual.find(x => x.id === it.id);
        if (isCountUnit(p.unit) && isCountUnit(m.unit)) { m.n = Math.max(m.n != null ? m.n : 1, p.n); m.unit = 'x'; m.qty = cntText(m.n); }
        else if (!isCountUnit(p.unit) && (UNIT_BASE[p.unit] || [p.unit])[0] === (UNIT_BASE[m.unit] || [m.unit])[0]) {
          const [, f1] = UNIT_BASE[m.unit] || [m.unit, 1], [, f2] = UNIT_BASE[p.unit] || [p.unit, 1];
          m.n = Math.max(m.n || 0, Math.round(p.n * f2 / f1 * 100) / 100); m.qty = fmtQty(m.n, m.unit);
        } else return { item: it, merged: 'exists', into: it.name };
        return { m, merged: 'manual', into: m.name };
      }
      if (it.have) { delete s.list.have[it.ing]; s.list.manual = s.list.manual.filter(x => x.ing !== it.ing); }
      const cur = shopping(s).find(i => i.key === it.key);
      const pack = packOf(it.name) || {}, [k, f] = UNIT_BASE[p.unit] || [p.unit, 1];
      const want = isCountUnit(p.unit) ? p.n : pack[k] ? Math.ceil(p.n * f / pack[k] - 1e-9) : 1;
      if (want > cur.count) setExtra(s, cur, want - cur.base);
      return { m: { name: it.name, cat: it.cat, qty: cntText(Math.max(want, cur.count)) }, merged: 'plan', into: it.name };
    }
    const cat = findCatalog(s, p.name);
    const unit = p.n == null ? 'x' : (p.unit || 'x');
    const m = { id: uid(), name: p.name, cat: learnedCat(s, p.name) || (cat ? cat.cat : kwCat(p.name)), n: p.n, unit, qty: isCountUnit(unit) ? cntText(p.n != null ? p.n : 1) : fmtQty(p.n, unit) };
    s.list.manual.push(m);
    return { m, merged: null };
  }
  /* ---------- Strichcodes (Open Food Facts) ----------
     s.list.codes[code] = { name, brand, size, img, cat, t } – pro Haushalt gemerkt (Sync „codes“), danach auch offline.
     Die Sorte hängt am Namen: jeder Listenartikel mit diesem Namen zeigt „Marke · Größe“ (auch Zutaten aus Gerichten). */
  const OFF_CAT = [  // Open-Food-Facts-Kategorien → unsere Abteilungen (erste passende gewinnt)
    [/frozen/, 'tk'], [/plant-based-milk|milk-substitute|dairies|milks|cheeses|yogurts|creams|butters|eggs/, 'molkerei'],
    [/sausages|hams|cold-cuts|prepared-meats|tofu/, 'kuehl'], [/meats|poultr|fishes|seafood/, 'fleisch'],
    [/breakfast-cereals|mueslis|spreads|jams|honeys|coffees|teas\b/, 'fruehstueck'], [/breads|pastries|viennoiseries/, 'back'],
    [/pastas|rices|flours|baking|sugars/, 'trocken'], [/canned|soups|ready-meals|meals/, 'konserven'],
    [/sauces|condiments|spices|oils|vinegars|ketchup|mustards|salts/, 'gewuerze'], [/snacks|sweets|chocolates|biscuits|confectioner|chips|crisps/, 'suess'],
    [/beverages|waters|juices|sodas|beers|wines/, 'getraenke'], [/fruits|vegetables/, 'obst'], [/baby/, 'drogerie'], [/pet-food|dog|cat-food/, 'tier'],
  ];
  const codeOk = c => /^\d{8,14}$/.test(String(c || ''));
  async function lookupCode(s, code) {
    s.list.codes = s.list.codes || {};
    const known = s.list.codes[code];
    if (known) return { ...known, code, known: true };
    let p = null;
    try {
      const r = await fetch(`https://world.openfoodfacts.org/api/v2/product/${code}.json?fields=product_name,product_name_de,generic_name_de,brands,quantity,categories_tags,image_front_small_url`, { signal: AbortSignal.timeout ? AbortSignal.timeout(7000) : undefined });
      if (r.ok) { const d = await r.json(); p = d && d.status === 1 ? d.product : null; }
    } catch (e) { return { code, found: false, offline: true }; }
    if (!p) return { code, found: false };
    const tags = (p.categories_tags || []).join(' ');
    // Deutsche Namen der genauesten Kategorien (z. B. en:oat-based-drinks → „Hafermilch“) als kurze Vorschläge
    let catNames = [];
    const last = (p.categories_tags || []).slice(-2).reverse();
    if (last.length) try {
      const t = await (await fetch(`https://world.openfoodfacts.org/api/v2/taxonomy?tagtype=categories&tags=${last.map(encodeURIComponent).join(',')}&lc=de&fields=name`, { signal: AbortSignal.timeout ? AbortSignal.timeout(5000) : undefined })).json();
      catNames = last.map(k => t && t[k] && t[k].name && t[k].name.de).filter(Boolean);
    } catch (e) { /* ohne Vorschläge weiter */ }
    const clip = x => String(x || '').replace(/\s+/g, ' ').trim().slice(0, 60);
    const prodName = clip(p.product_name_de || p.product_name), generic = clip(p.generic_name_de);
    const short = x => x && x.length <= 22 && x.split(' ').length <= 3;
    const opts = [...new Set([short(prodName) ? prodName : '', ...catNames, generic, prodName].filter(Boolean))].slice(0, 4);
    // bekannter Name (Liste, Zutaten, Häufig) zuerst – dann landet es in derselben Zeile
    const knownNames = [...shopping(s).map(i => i.name), ...Object.values(s.ings || {}).map(i => i.name), ...Object.values(s.list.freq || {}).map(f => f.name)];
    const hitKnown = opts.map(o => knownNames.find(n => canon(n) === canon(o))).find(Boolean);
    const name = hitKnown || opts[0] || '';
    const cat = (OFF_CAT.find(([re]) => re.test(tags)) || [])[1] || (name ? kwCat(name) : 'sonst');
    return { code, found: true, name, opts, brand: String(p.brands || '').split(',')[0].trim().slice(0, 40), size: String(p.quantity || '').trim().slice(0, 20),
      img: /^https:\/\/images\.openfoodfacts\.org\//.test(p.image_front_small_url || '') ? p.image_front_small_url : '', cat };
  }
  // Gescanntes Produkt merken und auf die Liste setzen (Name = wie er auf der Liste stehen soll, z. B. „Haferdrink“)
  function addScanned(s, prod, name) {
    name = String(name || '').trim().slice(0, 60); if (!name || !codeOk(prod.code)) return null;
    s.list.codes = s.list.codes || {};
    s.list.codes[prod.code] = { name, brand: prod.brand || '', size: prod.size || '', img: prod.img || '', cat: prod.cat || '', t: Date.now() };
    if (prod.cat && !learnedCat(s, name) && !findCatalog(s, name)) setCategory(s, name, prod.cat);
    return addManual(s, name);
  }
  // Sorte zum Namen: zuletzt gescanntes Produkt mit diesem (kanonischen) Namen
  function prodFor(s, name) {
    const codes = s.list && s.list.codes; if (!codes || !name) return null;
    const k = canon(name); let best = null;
    for (const c in codes) { const x = codes[c]; if (x && x.name && canon(x.name) === k && (!best || (x.t || 0) > (best.t || 0))) best = { ...x, code: c }; }
    return best;
  }
  const prodLine = p => p ? [p.brand, p.size].filter(Boolean).join(' · ') : '';
  function forgetProd(s, name) { const k = canon(name), c = s.list.codes || {}; Object.keys(c).forEach(x => { if (c[x] && canon(c[x].name) === k) delete c[x]; }); }
  const guessCat = (s, text) => { const p = parseItem(text), c = findCatalog(s, p.name); return learnedCat(s, p.name) || (c ? c.cat : kwCat(p.name)); };
  const STAPLES = ['Milch', 'Brot', 'Eier', 'Butter', 'Kaffee', 'Bananen', 'Joghurt', 'Käse', 'Äpfel', 'Toilettenpapier'];
  function frequentItems(s, n = 8) {
    const onList = new Set(shopping(s).map(i => i.name.toLowerCase()));
    const own = Object.values(s.list.freq || {}).sort((a, b) => b.n - a.n).map(x => x.name);
    const hidden = s.list.hiddenStaples || [];
    const all = [...own, ...STAPLES.filter(x => !hidden.includes(x.toLowerCase()) && !own.some(o => o.toLowerCase() === x.toLowerCase()))];
    return all.filter(x => !onList.has(x.toLowerCase())).slice(0, n);
  }
  /* Vorschläge beim Tippen: erst was ihr oft eingetippt habt, dann Zutaten aus euren Gerichten, dann das Wörterbuch */
  function suggestItems(s, q, n = 5) {
    q = norm(q); if (q.length < 2) return [];
    const hidden = new Set(s.list.hiddenStaples || []), seen = new Set(), out = [];
    const cap = w => w.replace(/^./, c => c.toUpperCase());
    const cand = [
      ...Object.values(s.list.freq || {}).map(f => [f.name, 1000 + f.n, f.n]),
      ...Object.values(s.ings || {}).map(i => [i.name, 500, 0]),
      ...KW_LIST.filter(([w]) => w.length >= 3 && !/[^a-zäöüß ]/.test(w)).map(([w]) => [cap(w), 100, 0]),
    ];
    for (const [name, base, cnt] of cand) {
      const k = norm(name); if (!k || seen.has(k) || hidden.has(k) || k === q) continue;
      const words = k.split(/[^a-zäöüß]+/);
      let sc = k.startsWith(q) ? 3 : words.some(w => w.startsWith(q)) ? 2 : q.length >= 3 && k.includes(q) ? 1 : 0;
      if (!sc) continue;
      seen.add(k); out.push({ name, n: cnt, score: base + sc * 10000 - k.length });
    }
    return out.sort((a, b) => b.score - a.score).slice(0, n).map(x => ({ name: x.name, n: x.n, cat: categorize(x.name, s) }));
  }
  const savedItems = s => Object.values(s.list.freq || {}).sort((a, b) => b.n - a.n || a.name.localeCompare(b.name, 'de'));
  function forgetFrequent(s, name) { if (s.list.freq) delete s.list.freq[name.toLowerCase()]; (s.list.hiddenStaples = s.list.hiddenStaples || []).push(name.toLowerCase()); }
  // Liste als Text zum Teilen (WhatsApp, Nachrichten, AirDrop)
  function shareText(s) {
    const P = listPrefs(s), items = shopping(s).filter(i => !i.have && !i.checked);
    let days = rangeDays(s).filter(d => d >= today()); if (P.days) days = days.slice(0, P.days);
    const head = `🛒 Einkaufsliste${days.length ? ` (${wd(days[0])} ${dm(days[0])} – ${wd(days[days.length - 1])} ${dm(days[days.length - 1])})` : ''}`;
    return head + '\n' + listGroups(s, items, P).map(g => `\n${g.title}\n` + g.items.map(i => `☐ ${i.name}${P.qty && i.qty ? ' – ' + i.qty : ''}`).join('\n')).join('\n');
  }
  function toggleCheck(s, key) { if (s.list.checked[key]) delete s.list.checked[key]; else s.list.checked[key] = true; }
  function toggleHave(s, ing) { if (s.list.have[ing]) delete s.list.have[ing]; else s.list.have[ing] = true; }
  function removeManual(s, id) { s.list.manual = s.list.manual.filter(m => m.id !== id); delete s.list.checked['m:' + id]; }
  const plannedDays = (s, id) => s.plan.filter(e => e.status === 'planned' && e.main === id && (!e.date || e.date >= today())).map(e => e.date ? wd(e.date) : 'ohne Tag');
  /* Abgehakte „von der Liste nehmen“: Selbst ergänzte werden gelöscht. Zutaten aus Gerichten werden bei den
     betroffenen Abendessen als eingekauft gemerkt (e.bought) – sonst stünden sie sofort wieder offen auf der Liste.
     Kommt später ein neues Gericht mit derselben Zutat dazu, erscheint sie dafür wieder. */
  function clearChecked(s) {
    const t = today(), P = listPrefs(s), until = P.days ? addDays(t, P.days - 1) : null;
    const done = Object.keys(s.list.checked).filter(k => s.list.checked[k] && !k.startsWith('m:'));
    s.plan.forEach(e => {
      if (e.kind !== 'dish' || e.status !== 'planned' || (e.date && e.date < t) || (e.date && until && e.date > until) || (!e.date && !P.flex)) return;
      const uses = new Set();
      [e.main, ...e.sides].filter(Boolean).forEach(id => { const d = s.dishes[id]; if (!d) return;
        d.base.forEach(l => uses.add(l.ing)); d.optional.forEach(l => { if (e.opts.includes(d.id + ':' + l.ing)) uses.add(l.ing); }); });
      const add = done.filter(ing => uses.has(ing) && !(e.bought || []).includes(ing));
      if (add.length) e.bought = [...(e.bought || []), ...add];
    });
    // Zusatzmengen (+/−) zu gekauften Zutaten gehören mit weg
    s.list.manual = s.list.manual.filter(m => !s.list.checked['m:' + m.id] && !(m.ing && done.includes(m.ing)));
    s.list.checked = {};
  }

  /* ---------- Gruppierung (für Liste und Druck identisch) ---------- */
  function listGroups(s, items, P) {
    P = P || listPrefs(s);
    if (P.group === 'az') return [{ title: 'Alle Artikel', emoji: '🛒', ic: 'sonst', items: [...items].sort((a, b) => a.name.localeCompare(b.name, 'de')) }];
    if (P.group === 'dish') {
      const order = s.plan.filter(e => e.kind === 'dish').sort((a, b) => (a.date || '9').localeCompare(b.date || '9')).map(e => (e.date ? wd(e.date) : 'Ohne Tag') + ' · ' + entryParts(s, e).title);
      const map = new Map();
      items.forEach(i => { const k = i.manual ? 'Selbst hinzugefügt' : i.sources[0]; if (!map.has(k)) map.set(k, []); map.get(k).push(i); });
      return [...map.entries()].sort((a, b) => { const ia = order.indexOf(a[0]), ib = order.indexOf(b[0]); return (ia < 0 ? 999 : ia) - (ib < 0 ? 999 : ib); })
        .map(([k, its]) => ({ title: k, emoji: k === 'Selbst hinzugefügt' ? '✍️' : '🍽', ic: k === 'Selbst hinzugefügt' ? 'edit' : 'dish', items: its }));
    }
    return groupByCat(items).map(g => ({ title: g.cat.name, emoji: g.cat.emoji, ic: g.cat.id, items: g.items }));
  }


  /* ---------- Liniensymbole (nur Pfade, damit sie auch auf die PDF-Leinwand gezeichnet werden können) ---------- */
  const ICON_P = {
    obst: ['M12 7c-2-1.5-6-1-6.5 3.5S8 20 10 20c1 0 1.2-.5 2-.5s1 .5 2 .5c2 0 5-5 4.5-9.5S14 5.5 12 7z', 'M12 7c0-2 1-3.5 3-4'],
    back: ['M5 11a3.5 3.5 0 0 1 1-6.5h12a3.5 3.5 0 0 1 1 6.5V19a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1z', 'M10 9l-1.5 2M14 9l-1.5 2'],
    fleisch: ['M15.5 4.5c3 0 5 2.2 5 5.2 0 4.8-5 9.8-10.5 9.8-4 0-6.5-2-6.5-5 0-3.5 3-4.5 5-6s3-4 7-4z', 'M13 9.5a2 2 0 1 0 4 0a2 2 0 1 0-4 0'],
    kuehl: ['M5 15c6 0 10-4 10-10a2.5 2.5 0 0 1 5 0c0 8.5-6.5 15-15 15a2.5 2.5 0 0 1 0-5z'],
    molkerei: ['M8 2.5h8M8.5 2.5v3L6 9.5V20a1 1 0 0 0 1 1h10a1 1 0 0 0 1-1V9.5l-2.5-4v-3', 'M6 12h12'],
    fruehstueck: ['M5 9h12v5a5 5 0 0 1-5 5h-2a5 5 0 0 1-5-5z', 'M17 10h1.5a2.5 2.5 0 0 1 0 5H17M9 3c0 1-1 1.5-1 2.5M13 3c0 1-1 1.5-1 2.5'],
    trocken: ['M12 21V8', 'M12 8c-2.5 0-3.5-2-3.5-4.5C11 3.5 12 5.5 12 8zM12 8c2.5 0 3.5-2 3.5-4.5C13 3.5 12 5.5 12 8zM12 13c-2.5 0-4-1.5-4.5-4 2.5 0 4 1.5 4.5 4zM12 13c2.5 0 4-1.5 4.5-4-2.5 0-4 1.5-4.5 4zM12 18c-2.5 0-4-1.5-4.5-4 2.5 0 4 1.5 4.5 4zM12 18c2.5 0 4-1.5 4.5-4-2.5 0-4 1.5-4.5 4z'],
    konserven: ['M6 6a6 2.5 0 1 0 12 0a6 2.5 0 1 0-12 0', 'M6 6v12c0 1.4 2.7 2.5 6 2.5s6-1.1 6-2.5V6M6 11c0 1.4 2.7 2.5 6 2.5s6-1.1 6-2.5'],
    gewuerze: ['M8 9h8l1 10.5a1.5 1.5 0 0 1-1.5 1.5h-7A1.5 1.5 0 0 1 7 19.5z', 'M8.5 9 9 5a3 3 0 0 1 6 0l.5 4M11 5.5h.01M13 5.5h.01'],
    suess: ['M8.5 8.5a5 5 0 1 0 7 7 5 5 0 0 0-7-7z', 'M8.5 8.5 7 4 4 7l4.5 1.5M15.5 15.5 17 20l3-3-4.5-1.5'],
    tk: ['M12 2v20M3.3 7l17.4 10M3.3 17 20.7 7', 'm9.5 3.5 2.5 2 2.5-2M9.5 20.5l2.5-2 2.5 2'],
    getraenke: ['M10 2.5h4M10.5 2.5V6c0 1-2.5 2-2.5 4.5V20a1 1 0 0 0 1 1h6a1 1 0 0 0 1-1v-9.5C16 8 13.5 7 13.5 6V2.5', 'M8 13h8'],
    drogerie: ['M7.5 10.5h9V20a1 1 0 0 1-1 1h-7a1 1 0 0 1-1-1z', 'M10 10.5V7h4v3.5M12 7V3.5h3.5M15.5 3.5V5'],
    haushalt: ['M5.5 8h13a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2z', 'M3.5 12h17M8 15h.01M12 15.5h.01M16 15h.01'],
    tier: ['M5.2 9a1.8 1.8 0 1 0 3.6 0a1.8 1.8 0 1 0-3.6 0', 'M9.2 5.5a1.8 1.8 0 1 0 3.6 0a1.8 1.8 0 1 0-3.6 0', 'M13.7 6.5a1.8 1.8 0 1 0 3.6 0a1.8 1.8 0 1 0-3.6 0', 'M16.2 11a1.8 1.8 0 1 0 3.6 0a1.8 1.8 0 1 0-3.6 0', 'M8.5 17c0-3 2-5.5 4.5-5.5s4 2.5 4 4.5c0 2.5-2 3.5-4 3.5s-4.5.5-4.5-2.5z'],
    sonst: ['M3 4h2.5l2 11h10l2-7.5H7', 'M7.6 19a1.4 1.4 0 1 0 2.8 0a1.4 1.4 0 1 0-2.8 0', 'M14.6 19a1.4 1.4 0 1 0 2.8 0a1.4 1.4 0 1 0-2.8 0'],
    dish: ['M7 3v6.5a2 2 0 0 0 4 0V3M9 3v18M17 21V3c-2 1.5-3 4-3 7v3h3'],
    edit: ['M4 20h4L19 9l-4-4L4 16z'],
    bowl: ['M3 11h18a9 9 0 0 1-18 0Z', 'M8 7.5c0-1.5 1-2 1-3.5M12 7.5c0-1.5 1-2 1-3.5M16 7.5c0-1.5 1-2 1-3.5'],
    spark: ['M12 3.5l1.7 5 5 1.7-5 1.7-1.7 5-1.7-5-5-1.7 5-1.7z', 'M19 15.5l.7 1.8 1.8.7-1.8.7-.7 1.8-.7-1.8-1.8-.7 1.8-.7z'],
    note: ['M6 3.5h9l4 4V20a.5.5 0 0 1-.5.5h-12.5a.5.5 0 0 1-.5-.5V4a.5.5 0 0 1 .5-.5z', 'M14.5 3.5V8h4.5M8.5 12h7M8.5 15.5h7'],
    camera: ['M4 8.5A1.5 1.5 0 0 1 5.5 7h2l1.5-2h6l1.5 2h2A1.5 1.5 0 0 1 20 8.5v9a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 17.5z', 'M9 13a3 3 0 1 0 6 0a3 3 0 1 0-6 0'],
  };
  const iconSvg = (id, cls = 'i') => `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${(ICON_P[id] || ICON_P.sonst).map(d => `<path d="${d}"/>`).join('')}</svg>`;

  /* ---------- Druck (druckoptimiertes Layout, passt sich auf eine Seite an) ---------- */
  const PAGE_H_MM = 297 - 2 * 12, PAGE_W_MM = 210 - 2 * 12;
  /* Baut den Druckzettel aus reinen Daten. Alle Texte werden maskiert, Zahlen begrenzt –
     so kann auch ein manipulierter Link auf print.html keinen Code einschleusen. */
  function printHtml(d) {
    d = d || {};
    const num = (v, min, max, def) => { v = Math.round(Number(v)); return Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : def; };
    const arr = v => Array.isArray(v) ? v : [];
    const meals = arr(d.meals).map(m => `<span class="fp-meal"><i>${esc(arr(m)[0])}</i>${esc(arr(m)[1])}</span>`).join('');
    const sec = (title, icon, rows, n) => `<section><h2>${iconSvg(icon, 'fp-ic')}<span>${esc(title)}</span>${n != null ? `<em>${n}</em>` : ''}</h2>${rows}</section>`;
    return `
      <header><div><h1>Einkauf</h1><p>${esc(d.range)}</p></div><div class="fp-count"><b>${num(d.count, 0, 9999, 0)}</b><span>Artikel</span></div></header>
      ${d.meals ? `<div class="fp-meals">${meals}</div>` : ''}
      ${(() => {
        // Spalten selbst verteilen statt CSS-„columns“ (iPhone-Safari ignoriert die beim Drucken → alles in einer Spalte, 2 Seiten)
        const blank = num(d.blank, 0, 30, 8), cols = num(d.cols, 1, 4, 2);
        const secs = arr(d.groups).map(g => ({ w: 2 + arr(g && g.i).length, h: sec(g && g.t, g && g.ic, arr(g && g.i).map(i =>
          `<div class="fp-i"><span class="fp-box"></span><span class="fp-n">${esc(arr(i)[0])}</span>${arr(i)[1] != null && arr(i)[1] !== '' ? `<span class="fp-q">${esc(arr(i)[1])}</span>` : ''}</div>`).join(''), arr(g && g.i).length) }));
        secs.push({ w: 2 + blank * 1.3, h: sec('Noch dazu', 'edit', '<div class="fp-i fp-blank"><span class="fp-box"></span><span class="fp-line"></span></div>'.repeat(blank)) });
        const total = secs.reduce((a, x) => a + x.w, 0), out = Array.from({ length: cols }, () => []);
        let acc = 0, c = 0;
        for (const x of secs) { if (c < cols - 1 && acc > 0 && acc + x.w / 2 > total / cols * (c + 1)) c++; out[c].push(x.h); acc += x.w; }
        return `<div class="fp-cols">${out.map(col => `<div class="fp-col">${col.join('')}</div>`).join('')}</div>`;
      })()}
      <p class="fp-foot">Ergänzt? Zettel mit der App abfotografieren: Einkauf → Zettel → Abfotografieren.</p>`;
  }
  function print(s) {
    const P = listPrefs(s);
    const items = shopping(s).filter(i => !i.have && !i.checked);
    let days = rangeDays(s).filter(d => d >= today());
    if (P.days) days = days.slice(0, P.days);
    s.list.printed = { at: today(), names: items.map(i => i.name) };
    const data = {
      range: days.length ? dm(days[0]) + ' – ' + dm(days[days.length - 1]) : '',
      count: items.length,
      meals: P.pplan ? days.map(d => { const e = entryOn(s, d); return [wd(d), e ? entryParts(s, e).title : '—']; }) : null,
      cols: P.pcols, blank: P.pblank,
      groups: listGroups(s, items, P).map(g => ({ t: g.title, ic: g.ic, i: g.items.map(i => [i.name, P.qty ? i.qty : null]) })),
    };
    let el = document.getElementById('fa-print');
    if (!el) { el = document.createElement('div'); el.id = 'fa-print'; document.body.appendChild(el); }
    el.innerHTML = printHtml(data);
    // Größe: fest oder automatisch so verkleinern, dass alles auf eine A4-Seite passt
    let scale = P.psize === 'compact' ? .82 : 1;
    if (P.psize === 'auto') {
      el.classList.add('fp-measure');
      const limit = PAGE_H_MM * 96 / 25.4 * .93;  // Puffer: Safari druckt etwas größer (Schrift, Kopf-/Fußzeilen) – sonst wird's eine 2. Seite
      for (scale = 1; scale > .55; scale -= .04) { el.style.setProperty('--s', scale); if (el.offsetHeight <= limit) break; }
      el.classList.remove('fp-measure');
    }
    el.style.setProperty('--s', Math.max(scale, .55).toFixed(2));
    // iPhone/iPad: Home-Bildschirm-Apps dürfen nicht drucken → eigene Druckseite öffnen
    const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    // iPhone/iPad immer als fertiges PDF: Safaris eigener Druck zerlegt das Layout (Spalten, Seitenumbrüche)
    if (ios) {
      // Zuverlässigster Weg auf dem iPhone: fertiges PDF über das Teilen-Menü (dort „Drucken“)
      const file = new File([listPdf(s)], 'Einkaufszettel.pdf', { type: 'application/pdf' });
      if (navigator.canShare && navigator.canShare({ files: [file] })) navigator.share({ files: [file], title: 'Einkaufszettel' }).catch(() => {});
      else { const url = 'print.html#' + encodeURIComponent(JSON.stringify({ d: data, s: Math.max(scale, .55).toFixed(2) })); if (!window.open(url, '_blank')) location.href = url; }
    } else window.print();
    return { scale, fits: P.psize !== 'auto' || scale > .55 };
  }
  /* ---------- Einkaufszettel als PDF (A4, für iPhone-Druck und zum Verschicken) ----------
     Zeichnet den Zettel auf eine Leinwand (200 dpi) und verpackt das Bild als einseitiges PDF. */
  function drawList(s) {
    const P = listPrefs(s), W = 1654, H = 2339, M = 95;
    const items = shopping(s).filter(i => !i.have && !i.checked);
    let days = rangeDays(s).filter(d => d >= today()); if (P.days) days = days.slice(0, P.days);
    const groups = listGroups(s, items, P).map(g => ({ title: g.title, ic: g.ic, n: g.items.length, rows: g.items.map(i => ({ n: i.name, q: P.qty ? i.qty : '' })) }));
    groups.push({ title: 'Noch dazu', ic: 'edit', rows: Array.from({ length: P.pblank }, () => ({ blank: true })) });
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const x = c.getContext('2d'), F = '-apple-system, "Helvetica Neue", Helvetica, Arial, sans-serif';
    const cols = P.pcols, gap = 60, colW = (W - 2 * M - (cols - 1) * gap) / cols;
    const meals = P.pplan ? days.map(d => { const e = entryOn(s, d); return [wd(d).toUpperCase(), e ? entryParts(s, e).title : '—']; }) : [];
    const spacing = v => { if ('letterSpacing' in x) x.letterSpacing = v; };
    const rr = (X, Y, w, h, r) => { x.beginPath(); if (x.roundRect) x.roundRect(X, Y, w, h, r); else x.rect(X, Y, w, h); };
    const icon = (id, X, Y, size, lw) => { x.save(); x.translate(X, Y); x.scale(size / 24, size / 24); x.lineWidth = lw * 24 / size; x.lineCap = 'round'; x.lineJoin = 'round'; x.strokeStyle = '#111';
      for (const d of (ICON_P[id] || ICON_P.sonst)) x.stroke(new Path2D(d)); x.restore(); };
    // Gerichte-Zeile: Positionen der Schildchen berechnen (umbrechen, wenn zu lang)
    function mealLayout(k) {
      const out = []; let X = M, Y = 0; const h = 40 * k;
      for (const [w, t] of meals) {
        x.font = `900 ${Math.round(17 * k)}px ${F}`; spacing(`${Math.round(1.5 * k)}px`); const tw = x.measureText(w).width + 18 * k; spacing('0px');
        x.font = `600 ${Math.round(22 * k)}px ${F}`; const nw = x.measureText(t).width;
        const total = tw + 10 * k + nw + 26 * k;
        if (X + total > W - M && X > M) { X = M; Y += h + 10 * k; }
        out.push({ w, t, X, Y, tw, h }); X += total;
      }
      return { out, height: meals.length ? Y + h : 0 };
    }
    function layout(k) {
      const ml = mealLayout(k);
      const headH = 150 * k + (meals.length ? ml.height + 84 * k : 24 * k), rowH = 52 * k, gH = 64 * k, gGap = 30 * k;
      const top = M + headH, bottom = H - M - 40 * k, place = [];
      let col = 0, y = top;
      for (const g of groups) {
        const need = gH + g.rows.length * rowH;
        if (y + Math.min(need, gH + 2 * rowH) > bottom && y > top) { col++; y = top; }
        if (col >= cols) return null;
        place.push({ t: 'h', col, y, g });
        y += gH;
        for (const r of g.rows) {
          if (y + rowH > bottom) { col++; y = top; if (col >= cols) return null; }
          place.push({ t: 'r', col, y, r });
          y += rowH;
        }
        y += gGap;
      }
      return { place, rowH, gH, ml };
    }
    let k = P.psize === 'compact' ? .82 : 1, L = layout(k);
    if (P.psize === 'auto') while (!L && k > .5) { k -= .04; L = layout(k); }
    if (!L) { k = Math.max(k, .5); L = layout(k) || { place: [], rowH: 52 * k, gH: 64 * k, ml: mealLayout(k) }; }
    x.fillStyle = '#fff'; x.fillRect(0, 0, W, H); x.fillStyle = '#111'; x.textBaseline = 'alphabetic';
    // Kopf: großes EINKAUF, Zeitraum, Anzahl im Kreis
    x.font = `900 ${Math.round(110 * k)}px ${F}`; spacing(`${Math.round(-5 * k)}px`); x.fillText('EINKAUF', M - 4, M + 92 * k); spacing('0px');
    x.font = `700 ${Math.round(30 * k)}px ${F}`; x.fillText(days.length ? dm(days[0]) + ' – ' + dm(days[days.length - 1]) : '', M, M + 138 * k);
    const R = 64 * k, cxp = W - M - R, cyp = M + 70 * k;
    x.lineWidth = 5 * k; x.strokeStyle = '#111'; x.beginPath(); x.arc(cxp, cyp, R, 0, Math.PI * 2); x.stroke();
    x.textAlign = 'center'; x.font = `900 ${Math.round(54 * k)}px ${F}`; x.fillText(String(items.length), cxp, cyp + 12 * k);
    x.font = `800 ${Math.round(15 * k)}px ${F}`; spacing(`${Math.round(2 * k)}px`); x.fillText('ARTIKEL', cxp, cyp + 38 * k); spacing('0px'); x.textAlign = 'left';
    // Gerichte der Woche als Schildchen zwischen zwei Linien
    if (meals.length) {
      const y0 = M + 170 * k; x.fillRect(M, y0, W - 2 * M, 5 * k);
      for (const m of L.ml.out) {
        const Y = y0 + 22 * k + m.Y;
        x.fillStyle = '#111'; rr(m.X, Y, m.tw, m.h, 8 * k); x.fill();
        x.fillStyle = '#fff'; x.font = `900 ${Math.round(17 * k)}px ${F}`; spacing(`${Math.round(1.5 * k)}px`); x.fillText(m.w, m.X + 9 * k, Y + 27 * k); spacing('0px');
        x.fillStyle = '#111'; x.font = `600 ${Math.round(22 * k)}px ${F}`; x.fillText(m.t, m.X + m.tw + 10 * k, Y + 28 * k);
      }
      x.fillRect(M, y0 + 22 * k + L.ml.height + 18 * k, W - 2 * M, 2);
    }
    const cx = col => M + col * (colW + gap);
    for (const p of L.place) {
      const X = cx(p.col);
      if (p.t === 'h') {
        icon(p.g.ic, X, p.y + 8 * k, 38 * k, 3.2 * k);
        x.fillStyle = '#111'; x.font = `900 ${Math.round(23 * k)}px ${F}`; spacing(`${Math.round(2.2 * k)}px`);
        x.fillText(p.g.title.toUpperCase(), X + 52 * k, p.y + 36 * k, colW - 110 * k); spacing('0px');
        if (p.g.n != null) { x.fillStyle = '#555'; x.textAlign = 'right'; x.font = `800 ${Math.round(21 * k)}px ${F}`; x.fillText(String(p.g.n), X + colW, p.y + 36 * k); x.textAlign = 'left'; x.fillStyle = '#111'; }
        x.fillRect(X, p.y + 54 * k, colW, 4 * k);
      } else {
        const r = p.r, mid = p.y + L.rowH / 2, box = 28 * k;
        x.lineWidth = 3.2 * k; x.strokeStyle = '#111'; rr(X + 2, mid - box / 2, box, box, 7 * k); x.stroke();
        if (r.blank) { x.fillStyle = '#bbb'; x.fillRect(X + box + 20 * k, p.y + L.rowH - 6 * k, colW - box - 20 * k, 2); x.fillStyle = '#111'; continue; }
        let qw = 0;
        if (r.q) {
          x.font = `800 ${Math.round(21 * k)}px ${F}`; const tw = x.measureText(r.q).width; qw = tw + 26 * k;
          x.lineWidth = 2.6 * k; rr(X + colW - qw, mid - 16 * k, qw, 32 * k, 16 * k); x.stroke();
          x.textAlign = 'center'; x.fillText(r.q, X + colW - qw / 2, mid + 8 * k); x.textAlign = 'left';
        }
        x.font = `650 ${Math.round(30 * k)}px ${F}`; let n = r.n; const maxW = colW - box - 24 * k - qw - 14 * k;
        while (n.length > 3 && x.measureText(n).width > maxW) n = n.slice(0, -2) + '…';
        x.fillText(n, X + box + 20 * k, mid + 11 * k);
        x.fillStyle = '#e2e2e2'; x.fillRect(X, p.y + L.rowH - 2, colW, 1.5); x.fillStyle = '#111';
      }
    }
    x.font = `400 ${Math.round(20 * k)}px ${F}`; x.fillStyle = '#666';
    x.fillText('Ergänzt? Zettel mit der App abfotografieren: Einkauf → Zettel → Abfotografieren.', M, H - M + 10);
    s.list.printed = { at: today(), names: items.map(i => i.name) };
    return c;
  }
  function jpegPdf(bytes, w, h) {
    const enc = new TextEncoder(), parts = [], offs = []; let len = 0;
    const push = v => { const b = typeof v === 'string' ? enc.encode(v) : v; parts.push(b); len += b.length; };
    const obj = (n, body) => { offs[n] = len; push(`${n} 0 obj\n`); body(); push('\nendobj\n'); };
    push('%PDF-1.4\n');
    obj(1, () => push('<< /Type /Catalog /Pages 2 0 R >>'));
    obj(2, () => push('<< /Type /Pages /Kids [3 0 R] /Count 1 >>'));
    obj(3, () => push('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>'));
    obj(4, () => { push(`<< /Type /XObject /Subtype /Image /Width ${w} /Height ${h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${bytes.length} >>\nstream\n`); push(bytes); push('\nendstream'); });
    const content = 'q 595 0 0 842 0 0 cm /Im0 Do Q';
    obj(5, () => push(`<< /Length ${content.length} >>\nstream\n${content}\nendstream`));
    const xref = len;
    push('xref\n0 6\n0000000000 65535 f \n' + [1, 2, 3, 4, 5].map(n => String(offs[n]).padStart(10, '0') + ' 00000 n \n').join(''));
    push(`trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`);
    return new Blob(parts, { type: 'application/pdf' });
  }
  function listPdf(s) {
    const c = drawList(s), b64 = c.toDataURL('image/jpeg', .9).split(',')[1], bin = atob(b64), bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return jpegPdf(bytes, c.width, c.height);
  }

  const PRINT_CSS = `
  #fa-print{display:none;--s:1;font:calc(11pt * var(--s))/1.3 -apple-system,"Helvetica Neue",Arial,sans-serif;color:#111;background:#fff}
  #fa-print.fp-measure{display:block;position:absolute;left:-10000px;top:0;width:${PAGE_W_MM}mm;visibility:hidden}
  #fa-print header{display:flex;justify-content:space-between;align-items:flex-end;gap:1em;margin-bottom:.7em}
  #fa-print h1{font-size:3em;font-weight:900;line-height:.9;margin:0;letter-spacing:-.05em;text-transform:uppercase}
  #fa-print header p{margin:.35em 0 0;font-size:.95em;font-weight:700}
  #fa-print .fp-count{display:flex;flex-direction:column;align-items:center;justify-content:center;width:4.6em;height:4.6em;border:2.5px solid #111;border-radius:50%;line-height:1}
  #fa-print .fp-count b{font-size:1.9em;font-weight:900;letter-spacing:-.04em}
  #fa-print .fp-count span{font-size:.62em;font-weight:800;text-transform:uppercase;letter-spacing:.08em;margin-top:.15em}
  #fa-print .fp-meals{display:flex;flex-wrap:wrap;gap:.35em .5em;font-size:.8em;margin:0 0 1em;padding:.6em 0;border-top:2.5px solid #111;border-bottom:1px solid #111}
  #fa-print .fp-meal{display:inline-flex;align-items:center;gap:.35em;font-weight:600}
  #fa-print .fp-meal i{font-style:normal;font-weight:900;font-size:.8em;letter-spacing:.06em;text-transform:uppercase;background:#111;color:#fff;border-radius:.3em;padding:.12em .4em;-webkit-print-color-adjust:exact;print-color-adjust:exact}
  #fa-print .fp-cols{display:flex;gap:9mm;align-items:flex-start}
  #fa-print .fp-col{flex:1;min-width:0}
  #fa-print section{break-inside:avoid;margin:0 0 1em}
  #fa-print h2{display:flex;align-items:center;gap:.45em;font-size:.82em;font-weight:900;text-transform:uppercase;letter-spacing:.09em;margin:0 0 .2em;padding-bottom:.35em;border-bottom:2px solid #111}
  #fa-print h2 span{flex:1}
  #fa-print h2 em{font-style:normal;font-weight:800;font-size:.9em;color:#555}
  #fa-print .fp-ic{width:1.6em;height:1.6em;stroke-width:1.9;flex:none}
  #fa-print .fp-i{display:flex;align-items:center;gap:.6em;padding:.3em 0;border-bottom:1px solid #e2e2e2}
  #fa-print .fp-box{width:1em;height:1em;border:1.6px solid #111;border-radius:.28em;flex:none}
  #fa-print .fp-n{flex:1;font-weight:650}
  #fa-print .fp-q{font-size:.8em;font-weight:800;white-space:nowrap;border:1.4px solid #111;border-radius:99px;padding:0 .55em}
  #fa-print .fp-line{flex:1;height:1.25em}
  #fa-print .fp-blank{border-bottom:1px solid #bbb;padding:.55em 0}
  #fa-print .fp-foot{margin-top:.6em;font-size:.75em;color:#666}
  @media print{
    @page{size:A4;margin:12mm}
    body>*:not(#fa-print){display:none!important}
    html,body{background:#fff!important;color:#000!important}
    #fa-print{display:block}
  }`;

  /* ---------- KI-Simulation (kein echter API-Aufruf) ---------- */
  const AI_LIB = [
    { k: ['burger'], type: 'main', name: 'Cheeseburger', emoji: '🍔', base: [['Burgerbrötchen', 4, 'Stk'], ['Rinderhack', 500, 'g'], ['Cheddar-Scheiben', 1, 'Pck']], optional: [['Tomaten', 2, 'Stk'], ['Zwiebeln', 1, 'Stk'], ['Eisbergsalat', 1, 'Stk'], ['Bacon', 1, 'Pck'], ['Gewürzgurken', 1, 'Glas']], sides: ['Pommes', 'Gemischter Salat'] },
    { k: ['chili'], type: 'main', name: 'Chili con Carne', emoji: '🌶️', base: [['Rinderhack', 500, 'g'], ['Kidneybohnen', 1, 'Dose'], ['Mais', 1, 'Dose'], ['Passierte Tomaten', 1, 'Pck'], ['Zwiebeln', 2, 'Stk']], optional: [['Schmand', 1, 'Becher'], ['Paprika', 1, 'Stk']], sides: ['Reis', 'Baguette'] },
    { k: ['gulasch'], type: 'main', name: 'Gulasch', emoji: '🍲', base: [['Rindergulasch', 800, 'g'], ['Zwiebeln', 3, 'Stk'], ['Paprika', 2, 'Stk'], ['Tomatenmark', 1, 'Pck']], optional: [['Schmand', 1, 'Becher']], sides: ['Kartoffelpüree', 'Reis'] },
    { k: ['kürbis', 'suppe'], type: 'main', name: 'Kürbissuppe', emoji: '🎃', base: [['Hokkaido-Kürbis', 1, 'Stk'], ['Kokosmilch', 1, 'Dose'], ['Zwiebeln', 1, 'Stk'], ['Gemüsebrühe', 1, 'Pck']], optional: [['Kürbiskerne', 1, 'Pck']], sides: ['Baguette'] },
    { k: ['flammkuchen'], type: 'main', name: 'Flammkuchen', emoji: '🫓', base: [['Flammkuchenteig', 2, 'Pck'], ['Schmand', 1, 'Becher'], ['Zwiebeln', 2, 'Stk']], optional: [['Speckwürfel', 1, 'Pck'], ['Lauch', 1, 'Stk']], sides: ['Gemischter Salat'] },
    { k: ['pesto', 'pasta', 'nudel'], type: 'main', name: 'Pasta mit Pesto', emoji: '🍝', base: [['Penne', 500, 'g'], ['Pesto', 1, 'Glas']], optional: [['Parmesan', 50, 'g'], ['Kirschtomaten', 250, 'g']], sides: ['Gemischter Salat'] },
    { k: ['taco', 'fajita'], type: 'main', name: 'Tacos', emoji: '🌮', base: [['Taco-Shells', 1, 'Pck'], ['Rinderhack', 500, 'g'], ['Gouda gerieben', 150, 'g']], optional: [['Tomaten', 2, 'Stk'], ['Eisbergsalat', 1, 'Stk'], ['Schmand', 1, 'Becher'], ['Avocado', 2, 'Stk']], sides: [] },
    { k: ['bratkartoffel'], type: 'side', name: 'Bratkartoffeln', emoji: '🥔', base: [['Kartoffeln, festk.', 1, 'kg'], ['Zwiebeln', 1, 'Stk']], optional: [['Speckwürfel', 1, 'Pck']], sides: [] },
    { k: ['couscous'], type: 'side', name: 'Couscous', emoji: '🍚', base: [['Couscous', 250, 'g'], ['Gemüsebrühe', 1, 'Pck']], optional: [['Minze', 1, 'Bund']], sides: [] },
    { k: ['wedges', 'kartoffelspalten', 'spalten'], type: 'side', name: 'Kartoffelspalten', emoji: '🥔', base: [['Kartoffeln, festk.', 1, 'kg'], ['Olivenöl', 30, 'ml']], optional: [['Rosmarin', 1, 'Bund']], sides: [] },
    { k: ['rotkohl'], type: 'side', name: 'Rotkohl', emoji: '🥬', base: [['Rotkohl (Glas)', 1, 'Glas']], optional: [['Apfel', 1, 'Stk']], sides: [] },
    { k: ['nudeln', 'spätzle'], type: 'side', name: 'Spätzle', emoji: '🍜', base: [['Spätzle', 500, 'g']], optional: [], sides: [] },
    { k: ['erbsen', 'möhren'], type: 'side', name: 'Erbsen & Möhren', emoji: '🥕', base: [['Erbsen TK', 300, 'g'], ['Möhren', 300, 'g']], optional: [['Butter', 20, 'g']], sides: [] },
  ];
  async function aiDraft(s, text, type) {
    if (AI.endpoint || AI.invoke) {
      try {
        const r = await callAi('dishText', { text, type });
        const d = draftFromRecipe(s, r);
        return { simulated: false, matched: true, type: d.type, name: d.name, emoji: d.emoji, sides: d.sides,
          lines: [...d.base.map(l => ({ ...l, opt: false })), ...d.optional.map(l => ({ ...l, opt: true }))],
          note: 'KI-Vorschlag – alles bearbeitbar, gespeichert wird erst mit „Speichern“.' };
      } catch (e) { return { simulated: false, matched: false, name: '', note: e.message }; }
    }
    return new Promise(resolve => setTimeout(() => {
      const t = text.toLowerCase();
      const m = t.match(/für\s*(\d+)/);
      const persons = m ? +m[1] : 4;
      const f = persons / 4;
      const hit = AI_LIB.filter(x => !type || x.type === type).find(x => x.k.some(k => t.includes(k)));
      const scale = ([n, q, u]) => ({ name: n, qty: q == null ? null : (u === 'g' || u === 'ml') ? Math.round(q * f / 10) * 10 : u === 'kg' ? Math.round(q * f * 10) / 10 : Math.max(1, Math.round(q * f)), unit: u });
      if (!hit) {
        const name = text.replace(/für\s*\d+\s*(personen|pers\.?)?/i, '').replace(/selbstgemacht(e|er|es)?/i, '').trim();
        return resolve({ simulated: true, matched: false, type: type || 'main', name: name ? name[0].toUpperCase() + name.slice(1) : '', emoji: '🍽️', lines: [], sides: [],
          note: 'Die Simulation kennt dieses Gericht nicht. Eine echte KI würde hier Zutaten vorschlagen – bitte selbst ergänzen.' });
      }
      const lines = [...hit.base.map(x => ({ ...scale(x), opt: false })), ...hit.optional.map(x => ({ ...scale(x), opt: true }))]
        .map(x => ({ ing: ensureIngredient(s, x.name, x.unit), qty: x.qty, unit: x.unit, opt: x.opt }));
      const sideIds = hit.sides.map(n => Object.values(s.dishes).find(d => d.type === 'side' && d.name.toLowerCase() === n.toLowerCase())).filter(Boolean).map(d => d.id);
      resolve({ simulated: true, matched: true, type: hit.type, name: hit.name, emoji: hit.emoji, lines, sides: sideIds,
        note: `Vorschlag für ${persons} Personen. Alles ist bearbeitbar – gespeichert wird erst mit „Speichern“.` });
    }, 650 + Math.random() * 400));
  }

  /* ---------- KI-Schnittstelle (austauschbar) ----------
     Solange AI_ENDPOINT leer ist, wird simuliert. Später zeigt er auf einen eigenen
     Server-Baustein (z. B. Supabase Edge Function), der den API-Schlüssel hält.
     Erwartete Antworten:
       scanList     → { items:[{name, sure}], checked:[name] }
       recipeImage  → { type, name, emoji, ingredients:[{name, qty, unit, optional}], sides:[name] } */
  const AI = { endpoint: null, invoke: null };  // invoke wird nach der Anmeldung von sync.js gesetzt
  function shrinkImage(file, max = 1600) {
    return new Promise((resolve, reject) => {
      const img = new Image(), url = URL.createObjectURL(file);
      img.onload = () => {
        const k = Math.min(1, max / Math.max(img.width, img.height));
        const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url);
        resolve(c.toDataURL('image/jpeg', .82));
      };
      img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Bild konnte nicht gelesen werden')); };
      img.src = url;
    });
  }
  async function callAi(task, payload) {
    if (AI.invoke) return AI.invoke(task, payload);
    const r = await fetch(AI.endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ task, ...payload }) });
    if (r.status === 429) throw new Error('Tageslimit für KI-Anfragen erreicht.');
    if (!r.ok) throw new Error('Die KI ist gerade nicht erreichbar.');
    return r.json();
  }
  const wait = ms => new Promise(r => setTimeout(r, ms));
  // KI-Teller: Bild wird im Server-Baustein erzeugt und im Supabase-Speicher abgelegt; zurück kommt nur die Adresse
  // Teller-Bild: Name + Zutaten (+ Extras); „Was soll drauf?“ (d.plateHint) hat Vorrang – hilft bei Sammelnamen wie „Fingerfood“
  async function makePlate(s, d, lines, extras) {
    const names = ls => (ls || []).map(l => s.ings[l.ing] && s.ings[l.ing].name).filter(Boolean);
    const ings = names(lines).slice(0, 12), ex = names(extras).slice(0, 8);
    const side = d.defaultSide && s.dishes[d.defaultSide] ? s.dishes[d.defaultSide].name : '';
    const hint = String(d.plateHint || '').trim().slice(0, 200);
    if (AI.endpoint || AI.invoke) return Object.assign(await callAi('plate', { name: d.name, ings, extras: ex, hint, side: d.type === 'side' ? '' : side, type: d.type }), { simulated: false });
    await wait(1200);
    return { url: 'img/plates/burger.svg', simulated: true };
  }
  async function scanList(s, file) {
    const image = await shrinkImage(file);
    const onList = shopping(s).map(i => i.name);
    if (AI.endpoint || AI.invoke) return Object.assign(await callAi('scanList', { image, printed: (s.list.printed || {}).names || onList }), { simulated: false, image });
    await wait(900 + Math.random() * 500);
    const pool = ['Kaffee', 'Batterien', 'Toilettenpapier', 'Joghurt', 'Äpfel', 'Zahnpasta', 'Brötchen', 'Butter', 'Taschentücher', 'Haferflocken'];
    const lower = onList.map(n => n.toLowerCase());
    const fresh = pool.filter(n => !lower.includes(n.toLowerCase())).sort(() => Math.random() - .5).slice(0, 3);
    const open = shopping(s).filter(i => !i.checked && !i.have);
    const dupe = open[Math.floor(Math.random() * open.length)];
    const tick = open.filter(i => i !== dupe)[Math.floor(Math.random() * Math.max(1, open.length - 1))];
    return { simulated: true, image,
      items: [...fresh.map(name => ({ name, sure: true })), ...(dupe ? [{ name: dupe.name, sure: true }] : []), { name: 'Brokoli', sure: false }],
      checked: tick ? [tick.name] : [] };
  }
  async function recipeFromImage(s, file) {
    const image = file ? await shrinkImage(file) : null;
    if (image && (AI.endpoint || AI.invoke)) return Object.assign(await callAi('recipeImage', { image }), { simulated: false });
    await wait(1100 + Math.random() * 500);
    const mains = AI_LIB.filter(x => x.type === 'main' && !Object.values(s.dishes).some(d => d.name === x.name));
    const hit = (mains.length ? mains : AI_LIB.filter(x => x.type === 'main'))[Math.floor(Math.random() * (mains.length || 1))];
    return { simulated: true, type: 'main', name: hit.name, emoji: hit.emoji,
      ingredients: [...hit.base.map(([name, qty, unit]) => ({ name, qty, unit, optional: false })), ...hit.optional.map(([name, qty, unit]) => ({ name, qty, unit, optional: true }))],
      sides: hit.sides };
  }
  // Rezept-Link (Chefkoch, Blogs …): der Server-Baustein holt die Seite, die KI macht daraus ein Gericht für 4 Personen
  async function recipeFromUrl(s, url) {
    url = String(url || '').trim();
    if (!/^https?:\/\/\S+\.\S+/i.test(url)) throw new Error('Das sieht nicht nach einem Link aus.');
    if (AI.endpoint || AI.invoke) {
      const r = await callAi('recipeUrl', { url });
      if (!r || !Array.isArray(r.ingredients) || !r.ingredients.length) throw new Error('Auf der Seite habe ich kein Rezept gefunden – vielleicht klappt ein Foto oder Screenshot.');
      return Object.assign(r, { simulated: false });
    }
    return recipeFromImage(s, null);  // ohne Anmeldung: Beispielrezept (simulated: true)
  }
  // Ergebnis eines Foto-Rezepts in einen Gericht-Entwurf übersetzen (vorhandene Zutaten/Beilagen wiederverwenden)
  // Salz, Pfeffer, Wasser, Öl stehen in fast jedem Rezept – die hat man im Haus, sie kommen nicht ins Gericht
  const BASICS = /^(salz|pfeffer|salz und pfeffer|salz & pfeffer|wasser|öl|olivenöl|rapsöl|sonnenblumenöl|pflanzenöl|speiseöl|bratöl|neutrales öl|meersalz|schwarzer pfeffer)$/i;
  function draftFromRecipe(s, r) {
    const lines = (r.ingredients || []).filter(x => x && x.name && !BASICS.test(String(x.name).trim().replace(/\s*\(.*\)$/, ''))).map(x => ({ ing: ensureIngredient(s, x.name, x.unit), qty: x.qty == null ? null : x.qty, unit: x.unit || null, opt: !!x.optional }));
    const sides = (r.sides || []).map(n => Object.values(s.dishes).find(d => d.type === 'side' && d.name.toLowerCase() === String(n).toLowerCase())).filter(Boolean).map(d => d.id);
    return { id: null, type: r.type === 'side' ? 'side' : 'main', name: r.name || '', emoji: r.emoji || (guessEmoji(r.name) || {}).emoji || '🍽️', tint: (guessEmoji(r.name) || {}).tint || '#E9D9B8', fav: false,
      base: lines.filter(l => !l.opt).map(({ ing, qty, unit }) => ({ ing, qty, unit })), optional: lines.filter(l => l.opt).map(({ ing, qty, unit }) => ({ ing, qty, unit })),
      sides, defaultSide: null, recipe: String(r.note || '').trim().slice(0, 2000) };
  }

  /* ---------- Zutaten-Editor (wiederverwendbares Widget) ---------- */
  /* ---------- Eingabe-Bildschirm (Handy): Feld oben, Vorschläge darunter, Tastatur unten – nichts wird verdeckt ---------- */
  const onPhone = () => matchMedia('(max-width: 899px) and (pointer: coarse)').matches;
  // o: { value, placeholder, hint, suggest(q) → [{label, meta, key}], pick(item, text) → true = offen lassen, submit(text) → true = offen lassen, done }
  function openTyper(o) {
    const ov = document.createElement('div'); ov.className = 'typer';
    ov.innerHTML = `<div class="typer-head"><input class="typer-in" type="text" autocomplete="off" autocorrect="on" autocapitalize="sentences" spellcheck="true" enterkeyhint="done" name="t${Date.now()}" placeholder="${esc(o.placeholder || '')}"><button type="button" class="typer-done">Fertig</button></div>
      ${o.hint ? `<p class="typer-hint">${esc(o.hint)}</p>` : ''}<div class="typer-added"></div><div class="typer-list"></div>`;
    document.body.appendChild(ov);
    const inp = ov.querySelector('.typer-in'), list = ov.querySelector('.typer-list'), added = ov.querySelector('.typer-added');
    inp.value = o.value || '';
    let items = [];
    const draw = () => {
      items = o.suggest ? o.suggest(inp.value) : [];
      list.innerHTML = items.map((it, i) => `<button type="button" class="typer-item" data-i="${i}"><span>${esc(it.label)}</span>${it.meta ? `<small>${esc(it.meta)}</small>` : ''}</button>`).join('');
    };
    const close = () => { ov.remove(); o.done && o.done(); };
    const after = (keep, label) => {
      if (!keep) return close();
      if (label) { const c = document.createElement('span'); c.textContent = '✓ ' + label; added.appendChild(c); }
      inp.value = ''; draw(); inp.focus();
    };
    list.addEventListener('mousedown', e => e.preventDefault());  // Tastatur bleibt offen
    list.addEventListener('click', e => { const b = e.target.closest('.typer-item'); if (!b) return; const it = items[+b.dataset.i]; after(o.pick(it, inp.value), it.label); });
    inp.addEventListener('input', draw);
    inp.addEventListener('keydown', e => {
      if (e.key !== 'Enter') return; e.preventDefault();
      if (!inp.value.trim()) return close();
      if (items[0] && o.pick) return after(o.pick(items[0], inp.value), items[0].label);
      if (o.submit) after(o.submit(inp.value), inp.value.trim());
    });
    ov.querySelector('.typer-done').addEventListener('click', () => { if (o.submit && inp.value.trim() && o.submitOnDone) o.submit(inp.value); close(); });
    draw(); inp.focus();  // synchron im Tipp – nur so öffnet das iPhone die Tastatur
    if (o.select) inp.select();
    return ov;
  }

  function mountIngEditor(el, s, lines, cfg = {}) {
    el.classList.add('ie');
    el.innerHTML = `<div class="ie-lines"></div>
      <div class="ie-add"><input class="ie-input" type="text" placeholder="${cfg.placeholder || 'Zutat tippen … z. B. „Tom“'}" autocomplete="off" enterkeyhint="done" ${onPhone() ? 'readonly' : ''}><div class="ie-sugg" hidden></div></div>
      <div class="ie-quick"></div>`;
    const linesEl = el.querySelector('.ie-lines'), input = el.querySelector('.ie-input'), sugg = el.querySelector('.ie-sugg'), quick = el.querySelector('.ie-quick');
    let hi = 0, opts = [];
    // Zeile = ruhiger Text; Menge/Einheit/Entfernen im eigenen kleinen Fenster (kein × direkt neben der Auswahl mehr)
    const amount = l => { const ing = s.ings[l.ing]; return l.qty == null || l.qty === '' ? '' : fmtNum(Number(l.qty)) + ' ' + (l.unit || (ing && ing.unit) || ''); };
    const lineHtml = (l, i) => {
      const ing = s.ings[l.ing];
      return `<button type="button" class="ie-line ie-row ${l.opt ? 'is-opt' : ''}" data-i="${i}"><span class="ie-name">${esc(ing ? ing.name : '?')}</span>${amount(l) ? `<span class="ie-amt">${esc(amount(l))}</span>` : `<span class="ie-amt none">Menge</span>`}<span class="ie-chev">›</span></button>`;
    };
    function editLine(i) {
      const l = lines[i], ing = l && s.ings[l.ing]; if (!ing) return;
      const pack = packOf(ing.name) || {};
      // eigene Einheiten, die ihr schon irgendwo benutzt habt, werden mit angeboten
      const own = [...new Set(Object.values(s.dishes).flatMap(d => [...d.base, ...d.optional]).map(x => x.unit).filter(u => u && !UNITS.includes(u)))];
      const units = [...new Set([l.unit, ing.unit, ...Object.keys(pack), ...UNITS, ...own])].filter(u => u && (UNITS.includes(u) || own.includes(u) || u === l.unit));
      let typing = false, renaming = false;
      // Schnellwerte je Einheit: Menge mit einem Tipp statt Tastatur
      const quickVals = () => { const u = l.unit || ing.unit; return u === 'g' || u === 'ml' ? [100, 200, 250, 500, 750, 1000] : u === 'kg' || u === 'l' ? [0.5, 1, 1.5, 2] : u === 'EL' || u === 'TL' ? [1, 2, 3, 4] : [1, 2, 3, 4, 5, 6]; };
      // Umbenennen: Tippfehler korrigieren, ohne andere Gerichte zu verfälschen
      const rename = v => {
        v = v.trim().replace(/[<>"]/g, '').slice(0, 40); if (!v || v === ing.name) return;
        const other = findIng(s, v);
        if (other && other.id !== ing.id) { l.ing = other.id; return; }            // gibt es schon → darauf umstellen
        const usedElsewhere = Object.values(s.dishes).some(d => d.id !== cfg.dishId && [...d.base, ...d.optional].some(x => x.ing === ing.id))
          || s.list.manual.some(m => m.ing === ing.id);
        if (usedElsewhere || !String(ing.id).startsWith('x')) { l.ing = ensureIngredient(s, v, ing.unit); return; }   // woanders benutzt oder Grund-Katalog → eigene neue Zutat
        ing.name = v.replace(/^./, c => c.toUpperCase());                          // nur hier benutzt → einfach umbenennen
      };
      const stepOf = () => { const u = l.unit || ing.unit; return u === 'g' || u === 'ml' ? ((Number(l.qty) || 0) >= 500 ? 100 : 50) : u === 'kg' || u === 'l' ? 0.5 : 1; };
      const ov = document.createElement('div'); ov.className = 'ie-pop';
      const close = () => { ov.remove(); draw(); };
      const paint = () => {
        const none = l.qty == null || l.qty === '';
        ov.innerHTML = `<div class="ie-pop-bg" data-x="close"></div><div class="ie-pop-card" role="dialog" aria-modal="true">
          ${renaming ? `<div class="ie-pop-h">Zutat umbenennen</div><div class="ie-pop-rename"><input value="${esc(ing.name)}" maxlength="40" aria-label="Name der Zutat" enterkeyhint="done" autocomplete="off" autocorrect="on" autocapitalize="sentences" spellcheck="true" name="zutat-${Date.now()}"><button type="button" data-x="renOk">Übernehmen</button></div><button type="button" class="ie-pop-cancel" data-x="renNo">Abbrechen</button>`
            : `<div class="ie-pop-head"><button type="button" class="ie-pop-name" data-x="ren" aria-label="Namen ändern"><b>${esc(ing.name)}</b><span>✎</span></button><button type="button" class="ie-pop-done" data-x="close">Fertig</button></div>`}
${renaming ? '' : `
          <div class="ie-pop-h">Menge</div>
          <div class="ie-pop-qty"><button type="button" data-x="minus" aria-label="weniger">−</button><input inputmode="decimal" value="${none ? '' : String(l.qty).replace('.', ',')}" placeholder="–" aria-label="Menge" ${onPhone() ? 'readonly' : ''}><button type="button" data-x="plus" aria-label="mehr">+</button></div>
          <div class="ie-pop-quick">${quickVals().map(v => `<button type="button" class="${!none && Number(l.qty) === v ? 'on' : ''}" data-x="qv" data-v="${v}">${fmtNum(v)}</button>`).join('')}</div>
          <div class="ie-pop-h">Einheit</div>
          <div class="ie-pop-units"><button type="button" class="${none ? 'on' : ''}" data-x="none">ohne Menge</button>${units.map(u => `<button type="button" class="${!none && (l.unit || ing.unit) === u ? 'on' : ''}" data-x="unit" data-u="${esc(u)}">${esc(u)}</button>`).join('')}
            ${typing ? '' : `<button type="button" class="own" data-x="own">+ Eigene</button>`}</div>
          ${typing ? `<div class="ie-pop-own"><input maxlength="16" placeholder="z. B. Beutel, Kiste, Netz" aria-label="Eigene Einheit" enterkeyhint="done"><button type="button" data-x="ownOk">Übernehmen</button></div>` : ''}
          ${cfg.optional === false ? '' : `<div class="ie-pop-h">Wann?</div><div class="ie-pop-units"><button type="button" class="${!l.opt ? 'on' : ''}" data-x="opt" data-v="0">immer</button><button type="button" class="${l.opt ? 'on' : ''}" data-x="opt" data-v="1">nach Wahl</button></div>`}
          <button type="button" class="ie-pop-del" data-x="del">Zutat entfernen</button>`}</div>`;
        const inp = ov.querySelector('.ie-pop-qty input');
        if (inp) inp.addEventListener('input', () => { const v = parseFloat(inp.value.replace(',', '.')); l.qty = isNaN(v) ? null : v; ov.querySelectorAll('[data-x=none]').forEach(b => b.classList.toggle('on', l.qty == null)); });
      };
      ov.addEventListener('click', e => {
        const b = e.target.closest('[data-x]'); if (!b) return;
        const x = b.dataset.x;
        if (x === 'close') return close();
        if (x === 'del') { const removed = lines.splice(i, 1)[0]; close(); toast(`${ing.name} entfernt`, () => { lines.splice(i, 0, removed); draw(); }); return; }
        if (x === 'minus') { const st = stepOf(); l.qty = Math.max(0, Math.round(((Number(l.qty) || 0) - st) * 100) / 100) || null; }
        if (x === 'plus') { const st = stepOf(); l.qty = Math.round(((Number(l.qty) || 0) + st) * 100) / 100; if (!l.unit) l.unit = ing.unit; }
        if (x === 'none') l.qty = null;
        if (x === 'qv') l.qty = Number(b.dataset.v);
        if (x === 'unit') {
          const from = l.unit || ing.unit, to = b.dataset.u, q = Number(l.qty);
          const conv = { 'kg>g': 1000, 'g>kg': .001, 'l>ml': 1000, 'ml>l': .001 }[from + '>' + to];  // kg↔g, l↔ml umrechnen
          if (l.qty != null && l.qty !== '' && conv) l.qty = Math.round(q * conv * 1000) / 1000;
          l.unit = to; if (l.qty == null || l.qty === '') l.qty = to === 'g' || to === 'ml' ? 100 : 1;
        }
        if (x === 'opt') l.opt = b.dataset.v === '1';
        if (x === 'ren' && onPhone()) {
          openTyper({ value: ing.name, select: true, placeholder: 'Name der Zutat', hint: 'Tippfehler korrigieren und „Fertig“ tippen.', submitOnDone: true,
            submit: v => { rename(v); return false; }, done: () => { ov.remove(); draw(); editLine(i); } });
          return;
        }
        if (x === 'ren') { renaming = true; paint(); const f = ov.querySelector('.ie-pop-rename input'); if (f) { f.focus(); f.select(); } return; }
        if (x === 'renNo') { renaming = false; paint(); return; }
        if (x === 'renOk') { rename((ov.querySelector('.ie-pop-rename input') || {}).value || ''); renaming = false; ov.remove(); draw(); editLine(i); return; }
        if (x === 'own') { typing = true; paint(); const f = ov.querySelector('.ie-pop-own input'); f && f.focus(); return; }
        if (x === 'ownOk') { const v = ((ov.querySelector('.ie-pop-own input') || {}).value || '').trim().replace(/[<>"]/g, '').slice(0, 16); if (v) { l.unit = v; if (l.qty == null || l.qty === '') l.qty = 1; if (!units.includes(v)) units.push(v); } typing = false; }
        paint();
      });
      ov.addEventListener('keydown', e => { if (e.key !== 'Enter') return; if (e.target.closest('.ie-pop-own')) { e.preventDefault(); ov.querySelector('[data-x=ownOk]').click(); } if (e.target.closest('.ie-pop-rename')) { e.preventDefault(); ov.querySelector('[data-x=renOk]').click(); } });
      document.body.appendChild(ov); paint();
    }
    function draw() {
      const base = lines.map((l, i) => [l, i]).filter(([l]) => !l.opt), opt = lines.map((l, i) => [l, i]).filter(([l]) => l.opt);
      if (cfg.optional === false) linesEl.innerHTML = lines.map((l, i) => lineHtml(l, i)).join('') || (cfg.empty ? `<div class="ie-empty">${cfg.empty}</div>` : '');
      else linesEl.innerHTML = (lines.length ? '' : `<div class="ie-empty">Noch keine Zutaten – einfach unten lostippen.</div>`)
        + (base.length ? `<div class="ie-group">Immer dabei</div>` + base.map(([l, i]) => lineHtml(l, i)).join('') : '')
        + (opt.length ? `<div class="ie-group">Nach Wahl <small>– bei der Planung per Klick</small></div>` + opt.map(([l, i]) => lineHtml(l, i)).join('') : '');
      const pop = cfg.quick === false ? [] : popularIngredients(s, lines.map(l => l.ing), 8);
      quick.innerHTML = pop.length ? `<span class="ie-qlabel">Häufig:</span>` + pop.map(i => `<button type="button" class="ie-chip" data-id="${i.id}">+ ${esc(i.name)}</button>`).join('') : '';
      cfg.onChange && cfg.onChange();
    }
    // „1 kg Pizzamehl“ / „2 Zwiebeln“ → Menge und Einheit gleich übernehmen, gesucht wird nur der Name
    let typed = { name: '', n: null, unit: null };
    function add(id) {
      const ing = s.ings[id], u = typed.unit && UNITS.includes(typed.unit) ? typed.unit : ing.unit;
      lines.push({ ing: id, qty: typed.n != null ? typed.n : null, unit: u, opt: !!cfg.defaultOpt });
      typed = { name: '', n: null, unit: null }; input.value = ''; sugg.hidden = true; draw(); input.focus();
    }
    function showSugg() {
      typed = parseItem(input.value);
      const q = (typed.n != null ? typed.name : input.value).trim();
      const amt = typed.n != null ? ` · ${fmtNum(typed.n)}${typed.unit && UNITS.includes(typed.unit) ? ' ' + typed.unit : '×'}` : '';
      if (!q) { sugg.hidden = true; return; }
      const res = searchIngredients(s, q, lines.map(l => l.ing));
      const exact = res.some(r => r.name.toLowerCase() === q.toLowerCase()) || findIng(s, q);
      opts = res.map(r => ({ id: r.id, label: r.name + amt, meta: catOf(r.cat).name }));
      if (!exact) opts.push({ create: q, label: `„${q}“ neu anlegen${amt}`, meta: catOf(categorize(q, s)).name });
      hi = Math.min(hi, opts.length - 1);
      sugg.innerHTML = opts.map((o, i) => `<button type="button" class="ie-s ${i === hi ? 'is-hi' : ''}" data-k="${i}"><span>${esc(o.label)}</span><small>${esc(o.meta)}</small></button>`).join('');
      sugg.hidden = false;
    }
    function pick(i) { const o = opts[i]; if (!o) return; add(o.create ? ensureIngredient(s, o.create) : o.id); }
    input.addEventListener('input', () => { hi = 0; showSugg(); });
    input.addEventListener('keydown', e => {
      if (e.key === 'ArrowDown') { hi = Math.min(hi + 1, opts.length - 1); showSugg(); e.preventDefault(); }
      else if (e.key === 'ArrowUp') { hi = Math.max(hi - 1, 0); showSugg(); e.preventDefault(); }
      else if (e.key === 'Enter') { e.preventDefault(); if (input.value.trim()) pick(hi); }
      else if (e.key === 'Escape') { sugg.hidden = true; e.stopPropagation(); }
    });
    input.addEventListener('blur', () => setTimeout(() => { sugg.hidden = true; }, 150));
    if (cfg.quickOnFocus) { quick.hidden = true; input.addEventListener('focus', () => { if (!onPhone()) quick.hidden = false; }); }
    // Handy: Antippen öffnet den Eingabe-Bildschirm (mehrere Zutaten nacheinander, Vorschläge oben, nichts verdeckt)
    if (onPhone()) {
      if (cfg.quickOnFocus) quick.hidden = true;
      input.addEventListener('mousedown', e => e.preventDefault());  // kein Fokus aufs Platzhalter-Feld → Fenster springt nicht, erster Tipp zählt
      input.addEventListener('click', e => {
        e.preventDefault(); input.blur();
        openTyper({
          placeholder: cfg.placeholder ? cfg.placeholder.replace(/^\+ /, '') : 'Zutat, z. B. „2 Zwiebeln“',
          hint: 'Mehrere nacheinander möglich. Menge gleich mit eintippen, z. B. „500 g Hack“.',
          suggest: v => {
            const t = parseItem(v), q = (t.n != null ? t.name : v).trim();
            const amt = t.n != null ? ` · ${fmtNum(t.n)}${t.unit && UNITS.includes(t.unit) ? ' ' + t.unit : '×'}` : '';
            if (!q) return popularIngredients(s, lines.map(l => l.ing), 8).map(i => ({ label: i.name, meta: 'häufig', key: i.id }));
            const res = searchIngredients(s, q, lines.map(l => l.ing)).map(r => ({ label: r.name + amt, meta: catOf(r.cat).name, key: r.id }));
            if (!findIng(s, q)) res.push({ label: `„${q}“ neu anlegen${amt}`, meta: catOf(categorize(q, s)).name, create: q });
            return res;
          },
          pick: (it, v) => { typed = parseItem(v); if (typed.n == null) typed = { name: '', n: null, unit: null }; add(it.create ? ensureIngredient(s, it.create) : it.key); input.blur(); return true; },
          done: () => draw(),
        });
      });
    }
    sugg.addEventListener('mousedown', e => e.preventDefault());
    sugg.addEventListener('click', e => { const b = e.target.closest('.ie-s'); if (b) pick(+b.dataset.k); });
    quick.addEventListener('click', e => { const b = e.target.closest('.ie-chip'); if (b) add(b.dataset.id); });
    linesEl.addEventListener('click', e => { const row = e.target.closest('.ie-line'); if (row) editLine(+row.dataset.i); });
    draw();
    return { redraw: draw, focus: () => input.focus() };
  }

  /* ---------- Gericht-Formular (wiederverwendbar, Stil je Prototyp) ---------- */
  const EMOJIS = ['🍗', '🍔', '🍕', '🍝', '🥘', '🌯', '🥪', '🍛', '🐟', '🥩', '🌮', '🍲', '🥟', '🍜', '🫓', '🌭', '🥙', '🍳', '🥞', '🎃', '🌶️', '🍤', '🍟', '🍚', '🥔', '🥗', '🥖', '🫑', '🧆', '🥕', '🥦', '🥬', '🍽️'];
  /* Passendes Symbol + Farbe zum Namen raten (längster Treffer gewinnt) */
  const EMOJI_KW = [
    ['🍖', '#F3C7A6', 'ribs spare rippchen haxe kotelett braten schäufele kassler'], ['🥩', '#F3C7A6', 'steak schnitzel rinderfilet cordon roulade frikadelle bulette hacksteak'],
    ['🍗', '#F6D58E', 'hähnchen huhn chicken geflügel pute wings nuggets hühnchen ente'], ['🍔', '#F5C48B', 'burger'],
    ['🌭', '#F5C48B', 'würstchen hot dog hotdog bratwurst currywurst wiener'], ['🍕', '#F7CF94', 'pizza calzone'], ['🫓', '#EDD3A2', 'flammkuchen fladen'],
    ['🥙', '#EDD3A2', 'döner gyros kebab pita'], ['🧆', '#EBC490', 'falafel kroketten'], ['🌮', '#F7CF94', 'taco tacos quesadilla nachos fajita'], ['🌯', '#D9E4A6', 'wrap wraps burrito'],
    ['🍝', '#F4B8A0', 'spaghetti pasta nudel nudeln penne carbonara bolognese tagliatelle makkaroni'], ['🥘', '#F2B39B', 'lasagne auflauf gratin moussaka paella pfanne'],
    ['🍲', '#E9D9B8', 'eintopf gulasch suppe linsen erbsensuppe ragout stew'], ['🌶️', '#F2B39B', 'chili'], ['🍜', '#F6D58E', 'ramen nudelsuppe pho mie asia'],
    ['🍛', '#F3D27C', 'curry dal dhal'], ['🍚', '#ECE6D6', 'reis risotto couscous bulgur'], ['🍣', '#F4B8A0', 'sushi'],
    ['🥟', '#EDD3A2', 'maultaschen dumpling gyoza ravioli tortellini pierogi knödel klöße'], ['🐟', '#BFD9E6', 'fisch lachs forelle kabeljau seelachs thunfisch scholle'],
    ['🍤', '#F4B8A0', 'garnelen shrimps scampi'], ['🥗', '#C9E5B9', 'salat bowl'], ['🥔', '#EFDDB0', 'kartoffel kartoffeln püree bratkartoffeln rösti ofenkartoffel'],
    ['🍟', '#F8DB8A', 'pommes wedges fritten'], ['🥪', '#E9D9B8', 'brot abendbrot sandwich toast stulle'], ['🍳', '#F6D58E', 'omelett rührei spiegelei shakshuka eier'],
    ['🥞', '#F7CF94', 'pfannkuchen pancakes crepes eierkuchen'], ['🧇', '#F7CF94', 'waffel waffeln'], ['🥦', '#C9E5B9', 'brokkoli blumenkohl gemüse'],
    ['🫑', '#CFE3B0', 'paprika ofengemüse'], ['🥕', '#F5C48B', 'möhren karotten möhre'], ['🎃', '#F5C48B', 'kürbis'], ['🍄', '#E6E0D4', 'pilz pilze champignons'],
    ['🧀', '#F6D58E', 'käse raclette fondue käsespätzle'], ['🥖', '#EDD3A2', 'baguette brötchen'], ['🥬', '#C9E5B9', 'kohl rotkohl sauerkraut spinat'],
  ].flatMap(([e, t, w]) => w.split(' ').map(k => [k, e, t]));
  function guessEmoji(name) {
    const n = ' ' + String(name || '').toLowerCase() + ' ';
    let best = null;
    for (const [k, e, t] of EMOJI_KW) if (n.includes(k) && (!best || k.length > best[0].length)) best = [k, e, t];
    return best ? { emoji: best[1], tint: best[2] } : null;
  }
  const TINTS = ['#F6D58E', '#F5C48B', '#F2B39B', '#F4B8A0', '#D9E4A6', '#C9E5B9', '#BFD9E6', '#D8D4EE', '#EDD3A2', '#E9D9B8'];

  function mountDishForm(el, s, dish, cfg = {}) {
    const d = dish ? clone(dish) : { id: null, type: cfg.type || 'main', name: cfg.name || '', emoji: cfg.type === 'side' ? '🥗' : '🍽️', tint: TINTS[Math.floor(Math.random() * TINTS.length)], fav: false, base: [], optional: [], sides: [], defaultSide: null, recipe: '' };
    // Zutaten und Extras (nach Wahl) getrennt bearbeiten
    const lines = d.base.map(l => ({ ...l, opt: false })), extras = d.optional.map(l => ({ ...l, opt: false }));
    const setLines = all => { lines.splice(0, lines.length, ...all.filter(l => !l.opt).map(l => ({ ...l, opt: false }))); extras.splice(0, extras.length, ...all.filter(l => l.opt).map(l => ({ ...l, opt: false }))); };
    const isNew = !dish || !dish.id;
    let sidePanel = false;
    let warned = false;
    el.classList.add('df');
    el.innerHTML = `
      <div class="df-ai ${cfg.focus === 'ai' ? '' : 'collapsed'}" ${cfg.hideAi ? 'hidden' : ''}>
        <div class="df-ai-top" role="button" tabindex="0"><span class="df-ai-label">✨ Mit KI ausfüllen</span><span class="df-ai-hint">Name oder Rezeptfoto – KI trägt Zutaten ein</span>${AI.endpoint || AI.invoke ? '' : '<span class="df-sim">Simulation</span>'}</div>
        <div class="df-ai-row"><input class="df-ai-in" type="text" placeholder="${d.type === 'side' ? 'z. B. „Bratkartoffeln“' : 'z. B. „Selbstgemachte Cheeseburger für 4 Personen“'}"><button type="button" class="df-ai-go">Vorschlag</button><label class="df-ai-cam" title="Rezept fotografieren">${iconSvg('camera')}<input type="file" accept="image/*" capture="environment" hidden></label></div>
        <div class="df-ai-msg" hidden></div>
      </div>
      <div class="df-head">
        <button type="button" class="df-emoji" aria-label="Symbol wählen" style="--tint:${d.tint}">${d.emoji}</button>
        <input class="df-name" type="text" placeholder="${d.type === 'side' ? 'Name der Beilage' : 'Name des Gerichts'}" value="${esc(d.name)}">
        <button type="button" class="df-fav ${d.fav ? 'on' : ''}" aria-label="Favorit">♥</button>
      </div>
      <div class="df-plate">
        <span class="df-plate-img"></span>
        <span class="df-plate-txt"><b>Teller-Bild</b><small></small></span>
        <button type="button" class="df-plate-go"></button>
        <input class="df-plate-hint" type="text" maxlength="200" autocomplete="off" placeholder="Was soll drauf? (optional, z. B. Chicken Wings, Gemüsesticks)" value="${esc(d.plateHint || '')}">
      </div>
      <div class="df-emojis" hidden>${EMOJIS.map(x => `<button type="button" data-e="${x}">${x}</button>`).join('')}<label class="df-photo">📷 Foto<input type="file" accept="image/*" hidden></label></div>
      <div class="df-type" role="tablist" ${isNew && !cfg.lockType ? '' : 'hidden'}>
        <button type="button" data-t="main" class="${d.type === 'main' ? 'on' : ''}">Hauptgericht</button>
        <button type="button" data-t="side" class="${d.type === 'side' ? 'on' : ''}">Beilage</button>
      </div>
      <div class="df-sec"><div class="df-h"><i class="df-ic">${iconSvg('sonst')}</i>Zutaten <small>${d.type === 'side' ? 'Mengen sind optional' : 'für ' + household(s) + ' Personen, Mengen optional'}</small></div><div class="df-ings"></div></div>
      <div class="df-sec"><div class="df-h"><i class="df-ic">${iconSvg('spark')}</i>Extras <small>beim Planen wählbar</small></div><div class="df-extras"></div></div>
      <div class="df-sec df-sides-sec"><div class="df-h"><i class="df-ic">${iconSvg('bowl')}</i>Beilagen <small>★ = wird beim Einplanen vorausgewählt (freiwillig)</small></div><div class="df-sides"></div><div class="df-side-panel" hidden></div></div>
      <details class="df-sec df-recipe" ${d.recipe ? 'open' : ''}><summary class="df-h"><i class="df-ic">${iconSvg('note')}</i>Rezeptnotiz <small>optional</small></summary><textarea rows="3" placeholder="Kurze Notiz, Link oder Ablauf …">${esc(d.recipe)}</textarea></details>
      <div class="df-warn" hidden></div>
      ${dish && dish.id && cfg.onDelete ? `<button type="button" class="df-del df-del-link">${d.type === 'side' ? 'Beilage' : 'Gericht'} löschen</button>` : ''}
      <div class="df-actions"><span></span>
        <div><button type="button" class="df-cancel">Abbrechen</button><button type="button" class="df-save">Speichern</button></div>
      </div>`;
    const $ = q => el.querySelector(q);
    const onCh = () => { warned = false; $('.df-warn').hidden = true; };
    const ie = mountIngEditor($('.df-ings'), s, lines, { dishId: d.id, optional: false, quickOnFocus: true, placeholder: '+ Zutat hinzufügen …', empty: 'Noch keine Zutaten.', onChange: onCh });
    const ieX = mountIngEditor($('.df-extras'), s, extras, { dishId: d.id, optional: false, quick: false, placeholder: '+ Extra hinzufügen, z. B. Petersilie …', onChange: onCh });
    const redrawIngs = () => { ie.redraw(); ieX.redraw(); };
    let plateBusy = false, plateMsg = '';
    const drawPlate = () => {
      
      const u = plateUrl(d);
      $('.df-plate-img').innerHTML = plateBusy ? '<span class="df-plate-spin"></span>' : u ? `<img src="${esc(u)}" alt="">` : '<img src="img/plates/empty.svg" alt="" style="opacity:.7">';
      $('.df-plate-txt small').textContent = plateBusy ? 'Wird gekocht … das dauert bis zu einer Minute' : plateMsg || (u ? 'Gefällt nicht? Einfach nochmal erzeugen.' : (d.type === 'side' ? 'KI macht ein Foto passend zur Beilage' : 'KI macht ein Foto passend zum Gericht'));
      const go = $('.df-plate-go'); go.disabled = plateBusy; go.textContent = u ? 'Nochmal' : '✨ Erzeugen';
    };
    drawPlate();
    $('.df-plate-hint').addEventListener('input', e => { const v = e.target.value.trim(); if (v) d.plateHint = v; else delete d.plateHint; });
    async function runPlate() {
      d.name = $('.df-name').value.trim();
      if (!d.name) { plateMsg = 'Bitte erst den Namen eingeben.'; drawPlate(); $('.df-name').focus(); return; }
      plateBusy = true; plateMsg = ''; drawPlate();
      try {
        const r = await makePlate(s, d, lines, extras);
        d.plate = r.url; plateMsg = r.simulated ? 'Simulation – ohne Anmeldung gibt es nur ein Beispielbild.' : 'Fertig! Gespeichert wird mit „Speichern“.';
      } catch (err) { plateMsg = err.message; }
      plateBusy = false; drawPlate();
    }
    const drawSides = () => {
      $('.df-sides-sec').hidden = d.type !== 'main';
      if (d.defaultSide && !d.sides.includes(d.defaultSide)) d.defaultSide = null;
      const all = sides(s).filter(x => x.id !== d.id);
      $('.df-sides').innerHTML = d.sides.map(id => all.find(x => x.id === id)).filter(Boolean)
        .map(x => `<span class="df-chip ${d.defaultSide === x.id ? 'std' : ''}">${d.defaultSide === x.id ? '★ ' : ''}${esc(x.name)}</span>`).join('')
        + `<button type="button" class="df-chip df-side-toggle">${sidePanel ? 'Fertig' : '+ Beilage'}</button>`;
      const p = $('.df-side-panel'); p.hidden = !sidePanel;
      p.innerHTML = all.map(x => { const on = d.sides.includes(x.id);
        return `<div class="df-prow" data-id="${x.id}"><label><input type="checkbox" ${on ? 'checked' : ''}> ${esc(x.name)}</label>${on ? `<button type="button" class="df-std ${d.defaultSide === x.id ? 'on' : ''}">${d.defaultSide === x.id ? '★ Standard' : 'als Standard'}</button>` : ''}</div>`; }).join('');
    };
    drawSides();
    el.addEventListener('click', e => {
      const t = e.target;
      if (t.closest('.df-ai.collapsed .df-ai-top')) { $('.df-ai').classList.remove('collapsed'); setTimeout(() => $('.df-ai-in').focus(), 30); return; }
      if (t.closest('.df-emoji')) { $('.df-emojis').hidden = !$('.df-emojis').hidden; return; }
      const em = t.closest('.df-emojis [data-e]');
      if (em) { d.emoji = em.dataset.e; d.emojiSet = true; d.photo = null; $('.df-emoji').textContent = d.emoji; $('.df-emoji').style.backgroundImage = ''; $('.df-emojis').hidden = true; return; }
      if (t.closest('.df-fav')) { d.fav = !d.fav; t.closest('.df-fav').classList.toggle('on', d.fav); return; }
      const ty = t.closest('.df-type [data-t]');
      if (ty) { d.type = ty.dataset.t; el.querySelectorAll('.df-type button').forEach(b => b.classList.toggle('on', b.dataset.t === d.type)); drawSides(); drawPlate(); return; }
      if (t.closest('.df-side-toggle')) { sidePanel = !sidePanel; drawSides(); return; }
      const pr = t.closest('.df-prow');
      if (pr && t.closest('.df-std')) { d.defaultSide = d.defaultSide === pr.dataset.id ? null : pr.dataset.id; drawSides(); return; }  // nochmal tippen = kein Standard
      if (t.closest('.df-plate-go')) { runPlate(); return; }
      if (t.closest('.df-ai-go')) runAi();
      if (t.closest('.df-cancel')) cfg.onCancel && cfg.onCancel();
      if (t.closest('.df-del')) cfg.onDelete && cfg.onDelete(d.id);
      if (t.closest('.df-save')) save();
    });
    $('.df-photo input').addEventListener('change', e => {
      const f = e.target.files[0]; if (!f) return;
      const r = new FileReader();
      r.onload = () => {
        const img = new Image();
        img.onload = () => { // verkleinern, damit localStorage nicht platzt
          const c = document.createElement('canvas'), z = 160; c.width = c.height = z;
          const k = Math.max(z / img.width, z / img.height), w = img.width * k, h = img.height * k;
          c.getContext('2d').drawImage(img, (z - w) / 2, (z - h) / 2, w, h);
          d.photo = c.toDataURL('image/jpeg', .8); d.emojiSet = true;
          const b = $('.df-emoji'); b.textContent = ''; b.style.backgroundImage = `url(${d.photo})`; $('.df-emojis').hidden = true;
        };
        img.src = r.result;
      };
      r.readAsDataURL(f);
    });
    if (d.photo) { const b = $('.df-emoji'); b.textContent = ''; b.style.backgroundImage = `url(${d.photo})`; }
    el.addEventListener('change', e => {
      const pr = e.target.closest('.df-prow'); if (!pr || e.target.type !== 'checkbox') return;
      const id = pr.dataset.id;
      d.sides = e.target.checked ? [...d.sides, id] : d.sides.filter(x => x !== id);
      drawSides();
    });
    const autoEmoji = !dish || !dish.id || d.emoji === '🍽️';
    $('.df-name').addEventListener('input', e => {
      if (!autoEmoji || d.emojiSet || d.photo) return;
      const g = guessEmoji(e.target.value);
      const em = g ? g.emoji : (d.type === 'side' ? '🥗' : '🍽️');
      if (em !== d.emoji) { d.emoji = em; if (g) d.tint = g.tint; const b = $('.df-emoji'); b.textContent = em; b.style.setProperty('--tint', d.tint); b.animate([{ transform: 'scale(.7) rotate(-15deg)' }, { transform: 'none' }], { duration: 280, easing: 'cubic-bezier(.2,.9,.3,1.4)' }); }
    });
    $('.df-ai-in').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); runAi(); } });
    $('.df-ai-cam input').addEventListener('change', async e => {
      const f = e.target.files[0]; if (!f) return;
      const msg = $('.df-ai-msg'); msg.hidden = false; msg.className = 'df-ai-msg'; msg.textContent = 'Rezept wird gelesen …';
      try {
        const r = await recipeFromImage(s, f), dd = draftFromRecipe(s, r);
        d.name = dd.name; $('.df-name').value = dd.name; d.type = dd.type; d.emoji = dd.emoji; $('.df-emoji').textContent = dd.emoji;
        setLines([...dd.base.map(l => ({ ...l, opt: false })), ...dd.optional.map(l => ({ ...l, opt: true }))]); redrawIngs();
        d.sides = dd.sides; d.defaultSide = dd.defaultSide;
        el.querySelectorAll('.df-type button').forEach(b => b.classList.toggle('on', b.dataset.t === d.type)); drawSides();
        msg.className = 'df-ai-msg ok';
        msg.innerHTML = r.simulated ? '<b>Simulation:</b> Das Foto wird noch nicht wirklich ausgewertet – hier ein Beispielrezept. Alles bearbeitbar, gespeichert wird erst mit „Speichern“.' : 'Rezept erkannt – bitte prüfen. Gespeichert wird erst mit „Speichern“.';
      } catch (err) { msg.className = 'df-ai-msg miss'; msg.textContent = err.message; }
      e.target.value = '';
    });
    async function runAi() {
      const txt = $('.df-ai-in').value.trim();
      const msg = $('.df-ai-msg');
      if (!txt) { $('.df-ai-in').focus(); return; }
      const btn = $('.df-ai-go'); btn.disabled = true; btn.textContent = 'Denke …';
      const r = await aiDraft(s, txt, cfg.lockType ? d.type : null);
      btn.disabled = false; btn.textContent = 'Vorschlag';
      if (r.name) { d.name = r.name; $('.df-name').value = r.name; }
      if (r.matched) {
        d.type = r.type; d.emoji = r.emoji; $('.df-emoji').textContent = r.emoji;
        setLines(r.lines); redrawIngs();
        d.sides = r.sides; d.defaultSide = null;
        el.querySelectorAll('.df-type button').forEach(b => b.classList.toggle('on', b.dataset.t === d.type)); drawSides();
      }
      msg.hidden = false; msg.className = 'df-ai-msg ' + (r.matched ? 'ok' : 'miss');
      msg.innerHTML = `${r.simulated === false ? '' : '<b>Simulierte KI:</b> '}${esc(r.note)}`;
    }
    function save() {
      d.name = $('.df-name').value.trim();
      d.recipe = el.querySelector('.df-recipe textarea').value.trim();
      const warn = $('.df-warn');
      if (!d.name) { warn.hidden = false; warn.textContent = 'Bitte gib dem Gericht einen Namen.'; $('.df-name').focus(); return; }
      if (!lines.length && !extras.length && !warned) {
        warned = true; warn.hidden = false;
        warn.innerHTML = `<b>${d.type === 'side' ? 'Diese Beilage' : 'Dieses Gericht'} hat noch keine Zutaten.</b> Dann landet nichts auf der Einkaufsliste. Nochmal „Speichern“ tippen, um trotzdem zu speichern.`;
        return;
      }
      d.base = lines.map(({ ing, qty, unit }) => ({ ing, qty, unit }));
      d.optional = extras.map(({ ing, qty, unit }) => ({ ing, qty, unit }));
      if (d.type === 'side') { d.sides = []; d.defaultSide = null; }
      if (d.defaultSide && !d.sides.includes(d.defaultSide)) d.defaultSide = null;
      saveDish(s, d);
      cfg.onSave && cfg.onSave(d);
    }
    if (isNew || cfg.focus === 'ai') setTimeout(() => (cfg.focus === 'ai' ? $('.df-ai-in') : $('.df-name')).focus({ preventScroll: true }), 60);
  }

  /* ---------- Kleinkram für die Oberflächen ---------- */
  function toast(msg, undo, label) {
    let el = document.querySelector('.fa-toast');
    if (!el) { el = document.createElement('div'); el.className = 'fa-toast'; document.body.appendChild(el); }
    el.innerHTML = `<span>${esc(msg)}</span>${undo ? `<button type="button">${esc(label || 'Rückgängig')}</button>` : ''}`;
    el.classList.remove('show'); void el.offsetWidth; el.classList.add('show');
    if (undo) el.querySelector('button').onclick = () => { undo(); el.classList.remove('show'); };
    clearTimeout(toast._t); toast._t = setTimeout(() => el.classList.remove('show'), 3600);
  }
  /* Teller-Illustrationen (POWER-Design) für typische Gerichte; eigene Fotos haben Vorrang, sonst Symbol */
  const PLATES = [['chicken', 'hähnchen hühnchen huhn chicken pute wings nuggets geflügel'], ['fish', 'fisch lachs forelle seelachs kabeljau fischstäbchen scholle thunfisch'],
    ['burger', 'burger cheeseburger hamburger'], ['pizza', 'pizza flammkuchen calzone'], ['lasagne', 'lasagne auflauf gratin moussaka cannelloni'],
    ['curry', 'curry dal dhal chili'], ['schnitzel', 'schnitzel cordon kotelett'], ['wrap', 'wrap wraps burrito döner gyros tortilla quesadilla']]
    .flatMap(([f, w]) => w.split(' ').map(k => [k, f]));
  const plateOf = d => d && d.type !== 'side' ? bestMatch(d.name, PLATES) : null;
  const plateUrl = d => d && typeof d.plate === 'string' && /^(https:\/\/|img\/)/.test(d.plate) ? d.plate : null;
  function dishArt(d, cls = '') {
    if (!d) return '';
    if (d.photo) return `<span class="art ${cls}" style="--tint:${d.tint};background-image:url(${d.photo})"></span>`;
    const pl = plateOf(d);
    if (plateUrl(d)) return `<span class="art plate photo angled ${cls}" style="--tint:${d.tint}"><img src="${esc(d.plate)}" alt="" loading="lazy"></span>`;
    if (pl) return `<span class="art plate ${cls}" style="--tint:${d.tint}"><img src="img/plates/${pl}.svg" alt="" loading="lazy"></span>`;
    // ohne Bild: schlichter leerer Teller statt Emoji
    return `<span class="art plate photo angled empty ${cls}" style="--tint:${d.tint}"><img src="img/plates/empty.svg" alt="" loading="lazy"></span>`;
  }
  function theme(prefKey, store) {
    const s = store.state;
    const apply = () => {
      const p = s.prefs[prefKey] || {};
      document.documentElement.dataset.theme = p.mode || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
      document.documentElement.dataset.palette = p.palette || 'a';
    };
    apply();
    return {
      get mode() { return document.documentElement.dataset.theme; },
      get palette() { return document.documentElement.dataset.palette; },
      toggle() { s.prefs[prefKey] = Object.assign({}, s.prefs[prefKey], { mode: this.mode === 'dark' ? 'light' : 'dark' }); store.save(); apply(); },
      setPalette(p) { s.prefs[prefKey] = Object.assign({}, s.prefs[prefKey], { palette: p }); store.save(); apply(); },
    };
  }

  const st = document.createElement('style'); st.textContent = PRINT_CSS; document.head.appendChild(st);

  G.FA = {
    VERSION, CATS, catOf, UNITS, EMOJIS, clone, uid, esc, iso, parse, today, addDays, diffDays, wd, wdLong, dm, dLong, rel, dayName, fmtSince, fmtNum,
    seed, store, migrate, printHtml, categorize, ensureIngredient, searchIngredients, popularIngredients, findIng,
    mains, sides, saveDish, deleteDish,
    rangeDays, entryOn, flexEntries, pastOpen, setDay, moveEntry, removeEntry, markEaten, unmarkEaten, nextFreeDay, freeDays, rangeEnd, nextDays, rollRange, entryParts, optLabels, joinAnd,
    lastEaten, daysSince, timesEaten, suggestions,
    shopping, adjustItem, setExtra, mergeDuplicates, canon, packOf, groupByCat, addManual, parseItem, guessCat, setCategory, learnedCat, plannedDays, toggleCheck, toggleHave, removeManual, clearChecked, print,
    aiDraft, guessEmoji, AI, scanList, recipeFromImage, recipeFromUrl, lookupCode, addScanned, prodFor, prodLine, forgetProd, codeOk, draftFromRecipe, listPrefs, listGroups, listPdf, drawList, LIST_DEFAULTS, household, frequentItems, forgetFrequent, suggestItems, savedItems, shareText, mountIngEditor, mountDishForm, toast, dishArt, ICON_P, iconSvg, plateOf, plateUrl, makePlate, theme,
  };
})(window);

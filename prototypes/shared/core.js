/* ==========================================================================
   „Was essen wir?" – gemeinsamer Kern für alle drei Designprototypen
   Identische Beispieldaten + identische Logik (Planung, Einkaufsliste,
   Historie, KI-Simulation). Nur die Oberfläche unterscheidet sich.
   ========================================================================== */
(function (G) {
  'use strict';

  const VERSION = 4;

  /* ---------- Kategorien (Reihenfolge ≈ Weg durch den Supermarkt) ---------- */
  const CATS = [
    { id: 'obst', name: 'Obst & Gemüse', emoji: '🥦' },
    { id: 'back', name: 'Backwaren', emoji: '🥖' },
    { id: 'fleisch', name: 'Fleisch & Fisch', emoji: '🥩' },
    { id: 'kuehl', name: 'Kühlregal', emoji: '🧊' },
    { id: 'molkerei', name: 'Molkereiprodukte', emoji: '🧀' },
    { id: 'trocken', name: 'Nudeln, Reis & Co.', emoji: '🍝' },
    { id: 'konserven', name: 'Konserven & Saucen', emoji: '🥫' },
    { id: 'tk', name: 'Tiefkühl', emoji: '❄️' },
    { id: 'getraenke', name: 'Getränke', emoji: '🧃' },
    { id: 'sonst', name: 'Sonstiges', emoji: '🛒' },
  ];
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
    return s;
  }

  function store(key) {
    const K = 'was-essen-wir:' + key;
    let s = null;
    try { s = JSON.parse(localStorage.getItem(K)); } catch (e) { s = null; }
    if (!s || s.v !== VERSION) s = seed();
    const api = {
      get state() { return s; },
      save() { try { localStorage.setItem(K, JSON.stringify(s)); } catch (e) { /* privat-Modus */ } },
      reset() { s = seed(); api.save(); },
    };
    api.save();
    return api;
  }

  /* ---------- Kategorisierung ---------- */
  const KW = {
    obst: ['apfel', 'äpfel', 'banane', 'birne', 'tomate', 'gurke', 'salat', 'zwiebel', 'knoblauch', 'paprika', 'zucchini', 'möhre', 'karotte', 'kartoffel', 'pilz', 'champignon', 'zitrone', 'limette', 'avocado', 'kräuter', 'petersilie', 'schnittlauch', 'basilikum', 'beere', 'traube', 'orange', 'mandarine', 'lauch', 'porree', 'spinat', 'brokkoli', 'blumenkohl', 'radieschen', 'ingwer', 'obst', 'gemüse', 'mango', 'kiwi', 'kürbis', 'aubergine', 'rucola', 'süßkartoffel', 'koriander', 'minze', 'rosmarin', 'thymian', 'dill', 'salbei'],
    fleisch: ['hack', 'hähnchen', 'huhn', 'pute', 'rind', 'schwein', 'schnitzel', 'bratwurst', 'würstchen', 'lachs', 'fisch', 'steak', 'gulasch', 'garnelen', 'filet', 'frikadelle'],
    kuehl: ['bacon', 'speck', 'schinken', 'salami', 'aufschnitt', 'tofu', 'pizzateig', 'blätterteig', 'gnocchi', 'hummus', 'tortellini', 'flammkuchenteig'],
    molkerei: ['milch', 'käse', 'joghurt', 'quark', 'sahne', 'butter', 'schmand', 'frischkäse', 'mozzarella', 'parmesan', 'cheddar', 'gouda', 'feta', 'eier', 'crème fraîche', 'creme fraiche', 'skyr'],
    back: ['brot', 'brötchen', 'toast', 'baguette', 'wrap', 'tortilla', 'croissant', 'brezel', 'ciabatta', 'fladenbrot'],
    tk: ['tk ', 'tiefkühl', 'pommes', 'eis', 'kroketten', 'fischstäbchen', 'erbsen', 'spinat tk', 'rahmspinat'],
    konserven: ['dose', 'passiert', 'tomatenmark', 'mais', 'bohnen', 'kokosmilch', 'ketchup', 'senf', 'mayo', 'soße', 'sauce', 'pesto', 'gurken', 'brühe', 'currypaste', 'dressing', 'öl', 'essig', 'kichererbsen', 'thunfisch'],
    trocken: ['nudel', 'spaghetti', 'penne', 'reis', 'mehl', 'zucker', 'haferflocken', 'müsli', 'linsen', 'couscous', 'lasagne', 'paniermehl', 'gewürz', 'salz', 'pfeffer', 'bulgur', 'backpulver', 'hefe'],
    getraenke: ['wasser', 'saft', 'cola', 'bier', 'wein', 'limo', 'sprudel', 'tee', 'kaffee', 'schorle', 'sirup'],
    sonst: ['spülmittel', 'tabs', 'küchenrolle', 'klopapier', 'toilettenpapier', 'müllbeutel', 'waschmittel', 'zahnpasta', 'alufolie', 'backpapier', 'windeln', 'schokolade', 'chips', 'kekse', 'gummibärchen', 'taschentücher', 'batterien'],
  };
  function findIng(s, name) {
    const n = name.trim().toLowerCase();
    return Object.values(s.ings).find(i => i.name.toLowerCase() === n) || null;
  }
  function categorize(name, s) {
    if (s) { const f = findIng(s, name); if (f) return f.cat; }
    const n = ' ' + name.toLowerCase() + ' ';
    let best = 'sonst', len = 0;
    for (const cat in KW) for (const k of KW[cat]) if (n.includes(k) && k.length > len) { best = cat; len = k.length; }
    return best;
  }
  function ensureIngredient(s, name, unit) {
    const f = findIng(s, name);
    if (f) return f.id;
    const cat = categorize(name);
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
  function freeDays(s) { const t = today(); return rangeDays(s).filter(d => d >= t && !entryOn(s, d)); }

  function entryParts(s, e) {
    if (!e) return null;
    if (e.kind === 'leftovers') return { title: 'Resteessen', sub: e.note || 'Kein Einkauf nötig', emoji: '🍲', tint: '#E3DCCF' };
    if (e.kind === 'out') return { title: e.note || 'Auswärts / bestellt', sub: 'Heute kocht niemand', emoji: '🛵', tint: '#D8D4EE' };
    const m = e.main && s.dishes[e.main];
    const sd = e.sides.map(id => s.dishes[id]).filter(Boolean);
    if (m) return { title: m.name, sub: sd.length ? 'mit ' + joinAnd(sd.map(x => x.name)) : '', emoji: m.emoji, tint: m.tint, dish: m, sideDishes: sd };
    if (sd.length) return { title: sd[0].name, sub: sd.length > 1 ? 'mit ' + joinAnd(sd.slice(1).map(x => x.name)) : 'als Hauptgang', emoji: sd[0].emoji, tint: sd[0].tint, sideDishes: sd };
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
  function shopping(s) {
    const t = today();
    const items = {};
    const add = (l, label) => {
      const ing = s.ings[l.ing];
      if (!ing) return;
      const it = items[l.ing] || (items[l.ing] = { key: l.ing, ing: l.ing, name: ing.name, cat: ing.cat, amounts: {}, sources: [] });
      if (l.qty != null && l.qty !== '') {
        const u = l.unit || ing.unit;
        const [k, f] = UNIT_BASE[u] || [u, 1];
        it.amounts[k] = (it.amounts[k] || 0) + Number(l.qty) * f;
      }
      if (!it.sources.includes(label)) it.sources.push(label);
    };
    s.plan.forEach(e => {
      if (e.kind !== 'dish' || e.status !== 'planned') return;
      if (e.date && e.date < t) return;
      const label = (e.date ? wd(e.date) : 'Flex') + ' · ' + entryParts(s, e).title;
      [e.main, ...e.sides].filter(Boolean).forEach(id => {
        const d = s.dishes[id];
        if (!d) return;
        d.base.forEach(l => add(l, label));
        d.optional.forEach(l => { if (e.opts.includes(d.id + ':' + l.ing)) add(l, label); });
      });
    });
    const out = Object.values(items).map(it => ({
      key: it.key, ing: it.ing, name: it.name, cat: it.cat, qty: fmtAmounts(it.amounts), sources: it.sources, manual: false,
      checked: !!s.list.checked[it.key], have: !!s.list.have[it.ing],
    }));
    s.list.manual.forEach(m => out.push({ key: 'm:' + m.id, id: m.id, name: m.name, cat: m.cat, qty: m.qty || '', sources: [], manual: true, checked: !!s.list.checked['m:' + m.id], have: false }));
    const order = CATS.map(c => c.id);
    out.sort((a, b) => (order.indexOf(a.cat) - order.indexOf(b.cat)) || a.name.localeCompare(b.name, 'de'));
    return out;
  }
  function fmtAmounts(a) {
    return Object.entries(a).map(([u, v]) => {
      if (u === 'g') return v >= 1000 ? fmtNum(v / 1000) + ' kg' : fmtNum(v) + ' g';
      if (u === 'ml') return v >= 1000 ? fmtNum(v / 1000) + ' l' : fmtNum(v) + ' ml';
      return fmtNum(v) + ' ' + u;
    }).join(' + ');
  }
  function groupByCat(items) {
    return CATS.map(c => ({ cat: c, items: items.filter(i => i.cat === c.id) })).filter(g => g.items.length);
  }
  function addManual(s, name, qty) {
    const m = { id: uid(), name: name.trim(), cat: categorize(name, s), qty: qty || '' };
    s.list.manual.push(m);
    return m;
  }
  function toggleCheck(s, key) { if (s.list.checked[key]) delete s.list.checked[key]; else s.list.checked[key] = true; }
  function toggleHave(s, ing) { if (s.list.have[ing]) delete s.list.have[ing]; else s.list.have[ing] = true; }
  function removeManual(s, id) { s.list.manual = s.list.manual.filter(m => m.id !== id); delete s.list.checked['m:' + id]; }
  function clearChecked(s) {
    s.list.manual = s.list.manual.filter(m => !s.list.checked['m:' + m.id]);
    s.list.checked = {};
  }

  /* ---------- Druck (gemeinsames, druckoptimiertes Layout) ---------- */
  function print(s) {
    const items = shopping(s).filter(i => !i.have && !i.checked);
    const days = rangeDays(s).filter(d => d >= today());
    const meals = days.map(d => { const e = entryOn(s, d); return `<span><b>${wd(d)}</b> ${e ? esc(entryParts(s, e).title) : '—'}</span>`; }).join('');
    let el = document.getElementById('fa-print');
    if (!el) { el = document.createElement('div'); el.id = 'fa-print'; document.body.appendChild(el); }
    el.innerHTML = `
      <header><h1>Einkaufszettel</h1><p>${days.length ? dm(days[0]) + ' – ' + dm(days[days.length - 1]) : ''} · ${items.length} Artikel</p></header>
      <div class="fp-meals">${meals}</div>
      <div class="fp-cols">${groupByCat(items).map(g => `
        <section><h2>${g.cat.name}</h2>${g.items.map(i => `<div class="fp-i"><span class="fp-box"></span><span class="fp-n">${esc(i.name)}</span><span class="fp-q">${esc(i.qty)}</span></div>`).join('')}</section>`).join('')}
        <section><h2>Noch dazu</h2>${'<div class="fp-i fp-blank"><span class="fp-box"></span><span class="fp-line"></span></div>'.repeat(6)}</section>
      </div>`;
    window.print();
  }
  const PRINT_CSS = `
  #fa-print{display:none}
  @media print{
    @page{size:A4;margin:14mm 12mm}
    body>*:not(#fa-print){display:none!important}
    html,body{background:#fff!important;color:#000!important}
    #fa-print{display:block;font:11pt/1.35 -apple-system,"Helvetica Neue",Arial,sans-serif;color:#000}
    #fa-print header{display:flex;justify-content:space-between;align-items:baseline;border-bottom:2px solid #000;padding-bottom:4px;margin-bottom:6px}
    #fa-print h1{font-size:20pt;margin:0;letter-spacing:-.02em}
    #fa-print header p{margin:0;font-size:10pt}
    .fp-meals{display:flex;flex-wrap:wrap;gap:2px 14px;font-size:9pt;margin-bottom:10px;color:#333}
    .fp-cols{columns:2;column-gap:10mm}
    #fa-print section{break-inside:avoid;margin:0 0 10px}
    #fa-print h2{font-size:9.5pt;text-transform:uppercase;letter-spacing:.08em;margin:0 0 3px;padding-bottom:2px;border-bottom:1px solid #999}
    .fp-i{display:flex;align-items:center;gap:7px;padding:3.5px 0;border-bottom:1px dotted #ccc}
    .fp-box{width:11px;height:11px;border:1.4px solid #000;border-radius:2px;flex:none}
    .fp-n{flex:1;font-weight:600}
    .fp-q{font-size:9.5pt;color:#333;white-space:nowrap}
    .fp-line{flex:1;height:14px}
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
  function aiDraft(s, text, type) {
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

  /* ---------- Zutaten-Editor (wiederverwendbares Widget) ---------- */
  function mountIngEditor(el, s, lines, cfg = {}) {
    el.classList.add('ie');
    el.innerHTML = `<div class="ie-lines"></div>
      <div class="ie-add"><input class="ie-input" type="text" placeholder="${cfg.placeholder || 'Zutat tippen … z. B. „Tom“'}" autocomplete="off" enterkeyhint="done"><div class="ie-sugg" hidden></div></div>
      <div class="ie-quick"></div>`;
    const linesEl = el.querySelector('.ie-lines'), input = el.querySelector('.ie-input'), sugg = el.querySelector('.ie-sugg'), quick = el.querySelector('.ie-quick');
    let hi = 0, opts = [];
    const lineHtml = (l, i) => {
      const ing = s.ings[l.ing];
      return `<div class="ie-line ${l.opt ? 'is-opt' : ''}" data-i="${i}">
        <span class="ie-name">${esc(ing ? ing.name : '?')}</span>
        <input class="ie-qty" inputmode="decimal" placeholder="Menge" value="${l.qty == null ? '' : String(l.qty).replace('.', ',')}" aria-label="Menge">
        <select class="ie-unit" aria-label="Einheit">${UNITS.map(u => `<option ${u === (l.unit || (ing && ing.unit)) ? 'selected' : ''}>${u}</option>`).join('')}</select>
        ${cfg.optional === false ? '' : `<button type="button" class="ie-opt" title="Zwischen „immer“ und „nach Wahl“ wechseln">${l.opt ? 'nach Wahl' : 'immer'}</button>`}
        <button type="button" class="ie-del" aria-label="Entfernen">×</button></div>`;
    };
    function draw() {
      const base = lines.map((l, i) => [l, i]).filter(([l]) => !l.opt), opt = lines.map((l, i) => [l, i]).filter(([l]) => l.opt);
      linesEl.innerHTML = (lines.length ? '' : `<div class="ie-empty">Noch keine Zutaten – einfach unten lostippen.</div>`)
        + (base.length ? `<div class="ie-group">Immer dabei</div>` + base.map(([l, i]) => lineHtml(l, i)).join('') : '')
        + (opt.length ? `<div class="ie-group">Nach Wahl <small>– bei der Planung per Klick</small></div>` + opt.map(([l, i]) => lineHtml(l, i)).join('') : '');
      const pop = popularIngredients(s, lines.map(l => l.ing), 8);
      quick.innerHTML = pop.length ? `<span class="ie-qlabel">Häufig:</span>` + pop.map(i => `<button type="button" class="ie-chip" data-id="${i.id}">+ ${esc(i.name)}</button>`).join('') : '';
      cfg.onChange && cfg.onChange();
    }
    function add(id) { const ing = s.ings[id]; lines.push({ ing: id, qty: null, unit: ing.unit, opt: !!cfg.defaultOpt }); input.value = ''; sugg.hidden = true; draw(); input.focus(); }
    function showSugg() {
      const q = input.value.trim();
      if (!q) { sugg.hidden = true; return; }
      const res = searchIngredients(s, q, lines.map(l => l.ing));
      const exact = res.some(r => r.name.toLowerCase() === q.toLowerCase()) || findIng(s, q);
      opts = res.map(r => ({ id: r.id, label: r.name, meta: CATS.find(c => c.id === r.cat).name }));
      if (!exact) opts.push({ create: q, label: `„${q}“ neu anlegen`, meta: CATS.find(c => c.id === categorize(q)).name });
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
    sugg.addEventListener('mousedown', e => e.preventDefault());
    sugg.addEventListener('click', e => { const b = e.target.closest('.ie-s'); if (b) pick(+b.dataset.k); });
    quick.addEventListener('click', e => { const b = e.target.closest('.ie-chip'); if (b) add(b.dataset.id); });
    linesEl.addEventListener('click', e => {
      const row = e.target.closest('.ie-line'); if (!row) return;
      const i = +row.dataset.i;
      if (e.target.closest('.ie-del')) { lines.splice(i, 1); draw(); }
      else if (e.target.closest('.ie-opt')) { lines[i].opt = !lines[i].opt; draw(); }
    });
    linesEl.addEventListener('change', e => {
      const row = e.target.closest('.ie-line'); if (!row) return;
      const l = lines[+row.dataset.i];
      if (e.target.classList.contains('ie-qty')) { const v = parseFloat(e.target.value.replace(',', '.')); l.qty = isNaN(v) ? null : v; }
      if (e.target.classList.contains('ie-unit')) l.unit = e.target.value;
    });
    draw();
    return { redraw: draw, focus: () => input.focus() };
  }

  /* ---------- Gericht-Formular (wiederverwendbar, Stil je Prototyp) ---------- */
  const EMOJIS = ['🍗', '🍔', '🍕', '🍝', '🥘', '🌯', '🥪', '🍛', '🐟', '🥩', '🌮', '🍲', '🥟', '🍜', '🫓', '🌭', '🥙', '🍳', '🥞', '🎃', '🌶️', '🍤', '🍟', '🍚', '🥔', '🥗', '🥖', '🫑', '🧆', '🥕', '🥦', '🥬', '🍽️'];
  const TINTS = ['#F6D58E', '#F5C48B', '#F2B39B', '#F4B8A0', '#D9E4A6', '#C9E5B9', '#BFD9E6', '#D8D4EE', '#EDD3A2', '#E9D9B8'];

  function mountDishForm(el, s, dish, cfg = {}) {
    const d = dish ? clone(dish) : { id: null, type: cfg.type || 'main', name: cfg.name || '', emoji: cfg.type === 'side' ? '🥗' : '🍽️', tint: TINTS[Math.floor(Math.random() * TINTS.length)], fav: false, base: [], optional: [], sides: [], defaultSide: null, recipe: '' };
    const lines = [...d.base.map(l => ({ ...l, opt: false })), ...d.optional.map(l => ({ ...l, opt: true }))];
    let warned = false;
    el.classList.add('df');
    el.innerHTML = `
      <div class="df-ai">
        <div class="df-ai-top"><span class="df-ai-label">✨ Mit KI erfassen</span><span class="df-sim">Simulation</span></div>
        <div class="df-ai-row"><input class="df-ai-in" type="text" placeholder="${d.type === 'side' ? 'z. B. „Bratkartoffeln“' : 'z. B. „Selbstgemachte Cheeseburger für 4 Personen“'}"><button type="button" class="df-ai-go">Vorschlag</button></div>
        <div class="df-ai-msg" hidden></div>
      </div>
      <div class="df-head">
        <button type="button" class="df-emoji" aria-label="Symbol wählen" style="--tint:${d.tint}">${d.emoji}</button>
        <input class="df-name" type="text" placeholder="${d.type === 'side' ? 'Name der Beilage' : 'Name des Gerichts'}" value="${esc(d.name)}">
        <button type="button" class="df-fav ${d.fav ? 'on' : ''}" aria-label="Favorit">♥</button>
      </div>
      <div class="df-emojis" hidden>${EMOJIS.map(x => `<button type="button" data-e="${x}">${x}</button>`).join('')}<label class="df-photo">📷 Foto<input type="file" accept="image/*" hidden></label></div>
      <div class="df-type" role="tablist">
        <button type="button" data-t="main" class="${d.type === 'main' ? 'on' : ''}">Hauptgericht</button>
        <button type="button" data-t="side" class="${d.type === 'side' ? 'on' : ''}">Beilage</button>
      </div>
      <div class="df-sec"><div class="df-h">Zutaten <small>Mengen sind optional</small></div><div class="df-ings"></div></div>
      <div class="df-sec df-sides-sec"><div class="df-h">Passende Beilagen <small>Tippen = passt · ★ = Standard</small></div><div class="df-sides"></div></div>
      <details class="df-sec df-recipe" ${d.recipe ? 'open' : ''}><summary class="df-h">Rezeptnotiz <small>optional</small></summary><textarea rows="3" placeholder="Kurze Notiz, Link oder Ablauf …">${esc(d.recipe)}</textarea></details>
      <div class="df-warn" hidden></div>
      <div class="df-actions">
        ${dish && cfg.onDelete ? '<button type="button" class="df-del">Löschen</button>' : '<span></span>'}
        <div><button type="button" class="df-cancel">Abbrechen</button><button type="button" class="df-save">Speichern</button></div>
      </div>`;
    const $ = q => el.querySelector(q);
    const ie = mountIngEditor($('.df-ings'), s, lines, { onChange: () => { warned = false; $('.df-warn').hidden = true; } });
    const drawSides = () => {
      $('.df-sides-sec').hidden = d.type !== 'main';
      $('.df-sides').innerHTML = sides(s).filter(x => x.id !== d.id).map(x => {
        const on = d.sides.includes(x.id), def = d.defaultSide === x.id;
        return `<span class="df-side ${on ? 'on' : ''}" data-id="${x.id}"><button type="button" class="df-side-t">${x.emoji} ${esc(x.name)}</button>${on ? `<button type="button" class="df-star ${def ? 'on' : ''}" title="Als Standard">★</button>` : ''}</span>`;
      }).join('');
    };
    drawSides();
    el.addEventListener('click', e => {
      const t = e.target;
      if (t.closest('.df-emoji')) { $('.df-emojis').hidden = !$('.df-emojis').hidden; return; }
      const em = t.closest('.df-emojis [data-e]');
      if (em) { d.emoji = em.dataset.e; d.photo = null; $('.df-emoji').textContent = d.emoji; $('.df-emoji').style.backgroundImage = ''; $('.df-emojis').hidden = true; return; }
      if (t.closest('.df-fav')) { d.fav = !d.fav; t.closest('.df-fav').classList.toggle('on', d.fav); return; }
      const ty = t.closest('.df-type [data-t]');
      if (ty) { d.type = ty.dataset.t; el.querySelectorAll('.df-type button').forEach(b => b.classList.toggle('on', b.dataset.t === d.type)); drawSides(); return; }
      const sd = t.closest('.df-side');
      if (sd) {
        const id = sd.dataset.id;
        if (t.closest('.df-star')) d.defaultSide = d.defaultSide === id ? null : id;
        else if (d.sides.includes(id)) { d.sides = d.sides.filter(x => x !== id); if (d.defaultSide === id) d.defaultSide = null; }
        else d.sides.push(id);
        drawSides(); return;
      }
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
          d.photo = c.toDataURL('image/jpeg', .8);
          const b = $('.df-emoji'); b.textContent = ''; b.style.backgroundImage = `url(${d.photo})`; $('.df-emojis').hidden = true;
        };
        img.src = r.result;
      };
      r.readAsDataURL(f);
    });
    if (d.photo) { const b = $('.df-emoji'); b.textContent = ''; b.style.backgroundImage = `url(${d.photo})`; }
    $('.df-ai-in').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); runAi(); } });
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
        lines.splice(0, lines.length, ...r.lines); ie.redraw();
        d.sides = r.sides; d.defaultSide = r.sides[0] || null;
        el.querySelectorAll('.df-type button').forEach(b => b.classList.toggle('on', b.dataset.t === d.type)); drawSides();
      }
      msg.hidden = false; msg.className = 'df-ai-msg ' + (r.matched ? 'ok' : 'miss');
      msg.innerHTML = `<b>Simulierte KI:</b> ${esc(r.note)}`;
    }
    function save() {
      d.name = $('.df-name').value.trim();
      d.recipe = el.querySelector('.df-recipe textarea').value.trim();
      const warn = $('.df-warn');
      if (!d.name) { warn.hidden = false; warn.textContent = 'Bitte gib dem Gericht einen Namen.'; $('.df-name').focus(); return; }
      if (!lines.length && !warned) {
        warned = true; warn.hidden = false;
        warn.innerHTML = `<b>${d.type === 'side' ? 'Diese Beilage' : 'Dieses Gericht'} hat noch keine Zutaten.</b> Dann landet nichts auf der Einkaufsliste. Nochmal „Speichern“ tippen, um trotzdem zu speichern.`;
        return;
      }
      d.base = lines.filter(l => !l.opt).map(({ ing, qty, unit }) => ({ ing, qty, unit }));
      d.optional = lines.filter(l => l.opt).map(({ ing, qty, unit }) => ({ ing, qty, unit }));
      if (d.type === 'side') { d.sides = []; d.defaultSide = null; }
      if (d.defaultSide && !d.sides.includes(d.defaultSide)) d.defaultSide = null;
      saveDish(s, d);
      cfg.onSave && cfg.onSave(d);
    }
    setTimeout(() => (cfg.focus === 'ai' ? $('.df-ai-in') : $('.df-name')).focus({ preventScroll: true }), 60);
  }

  /* ---------- Kleinkram für die Oberflächen ---------- */
  function toast(msg, undo) {
    let el = document.querySelector('.fa-toast');
    if (!el) { el = document.createElement('div'); el.className = 'fa-toast'; document.body.appendChild(el); }
    el.innerHTML = `<span>${esc(msg)}</span>${undo ? '<button type="button">Rückgängig</button>' : ''}`;
    el.classList.remove('show'); void el.offsetWidth; el.classList.add('show');
    if (undo) el.querySelector('button').onclick = () => { undo(); el.classList.remove('show'); };
    clearTimeout(toast._t); toast._t = setTimeout(() => el.classList.remove('show'), 3600);
  }
  function dishArt(d, cls = '') {
    if (!d) return '';
    return d.photo ? `<span class="art ${cls}" style="--tint:${d.tint};background-image:url(${d.photo})"></span>` : `<span class="art ${cls}" style="--tint:${d.tint}">${d.emoji}</span>`;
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
    VERSION, CATS, UNITS, EMOJIS, clone, uid, esc, iso, parse, today, addDays, diffDays, wd, wdLong, dm, dLong, rel, dayName, fmtSince, fmtNum,
    seed, store, categorize, ensureIngredient, searchIngredients, popularIngredients, findIng,
    mains, sides, saveDish, deleteDish,
    rangeDays, entryOn, flexEntries, pastOpen, setDay, moveEntry, removeEntry, markEaten, unmarkEaten, nextFreeDay, freeDays, entryParts, optLabels, joinAnd,
    lastEaten, daysSince, timesEaten, suggestions,
    shopping, groupByCat, addManual, toggleCheck, toggleHave, removeManual, clearChecked, print,
    aiDraft, mountIngEditor, mountDishForm, toast, dishArt, theme,
  };
})(window);

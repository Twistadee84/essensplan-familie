# „Was essen wir?“ – Hinweise für Claude Code

Familien-App zur Abendessen-Planung mit automatischer Einkaufsliste. Läuft live auf GitHub Pages
(Repository `Twistadee84/essensplan-familie`), Daten in Supabase. Nutzer: Daniel und seine Frau (Mac + iPhone).
**Wichtigstes Ziel: einfache, intuitive Bedienung.** Lieber weniger Funktionen als verwirrende.
Kommunikation mit Daniel auf Deutsch, Schritte für Git/Terminal kurz erklären.

## Aufbau
- `app/` = die veröffentlichte App (reines HTML/CSS/JS, kein Build-Schritt). Jeder Push auf `main` veröffentlicht `app/` automatisch (`.github/workflows/pages.yml`).
- `app/js/core.js` – Daten, Logik (Planung, Einkaufsliste, Kategorien), Druck/PDF, KI-Anbindung, Formular-Widgets
- `app/js/app.js` – Oberfläche: Ansichten Woche / Gerichte / Einkauf, Fenster (SHEETS), Aktionen (A)
- `app/js/sync.js` – Anmeldung, Haushalt, Synchronisierung mit Supabase (nur aktiv, wenn `config.js` gefüllt ist)
- `supabase/schema.sql`, `supabase/functions/ai/index.ts` – Datenbank und KI-Server-Baustein (werden von Hand im Supabase-Dashboard eingespielt)
- `prototypes/` – alte Design-Entwürfe, werden nicht veröffentlicht

## Regeln (wichtig!)
- **Niemals Nutzerdaten durch Beispieldaten ersetzen.** Bei Änderungen am Datenformat `VERSION` in core.js erhöhen und eine Migration in `MIGRATIONS` ergänzen. Sonst überschreibt der Sync die echten Daten in Supabase.
- Bei jeder neuen Version **drei Stellen** anpassen: `APP_VERSION` in app.js, alle `?v=` in index.html, `CACHE` in sw.js.
- Alle Texte aus Daten mit `esc()` maskieren, bevor sie in HTML landen.
- Testen: im Ordner `app/` → `python3 -m http.server 4173` → http://localhost:4173. Ohne Anmeldung testen: `config.js` vorübergehend leeren (nicht committen!).
- Vor dem Commit: `node --check app/js/*.js`.

## Stand
- 1.6: Schutz vor Datenverlust bei Versionswechsel, Druckseite gegen eingeschleusten Code abgesichert
- 1.7: Einkaufseingabe versteht Mengen („2 Gurken“) und führt Doppelte zusammen, Begriff „Ohne Tag“ überall,
  „+ Gericht“-Knopf mit Auswahl, Vorschläge ohne bereits Geplantes, diverse Bedien-Kleinigkeiten
- 1.8: „Woche“ und „Planen“ zusammengelegt (nur noch 3 Reiter). Zeitraum-Zeile → Fenster „Zeitraum“.
  Tag antippen → Fenster mit großen Feldern (Anderes Gericht, Beilagen/Personen, Anderer Tag, Ohne festen Tag, Entfernen).
  Gericht wählen = einfache Liste (Lange nicht / Favoriten / A–Z). Vergangene Abende gelten automatisch als gegessen
  (`autoEat`; „Doch nicht gegessen“ setzt Status `skipped`). Einkauf: ein Knopf „Zettel“ (Drucken, Teilen, Abfotografieren, Anpassen).
  Gerichte als kompakte Liste (Suche + eine Filterzeile, keine Infokästen/Kacheln).
  Gericht antippen → ruhige Ansicht (Zutaten, Beilagen, Einplanen/Bearbeiten); Formular aufgeräumt:
  Zutaten und Extras getrennt, „Häufig“ erst beim Tippen, Beilagen über „+ Beilage“, Löschen unten.
  Mülltonne an geplanten Tagen (ab morgen) und „Ohne festen Tag“, „Woche leeren“ unter der Liste (Gegessenes bleibt).
  (Plus-Knopf unten rechts in 2.0 wieder entfernt – verdeckte Inhalte.) Dunkelmodus pro Gerät (Einstellungen → Darstellung, localStorage `was-essen-wir:mode`), mehr Kontrast.
- 1.9: Schlauere Einkaufs-Kategorien: Wortende zählt (Hafer|milch), viel größere Stichwortliste (`KW`/`kwCat` in core.js).
  Kategorie änderbar (Hinweis unter dem Eingabefeld antippen, „Ändern“ an selbst ergänzten Artikeln); Korrekturen werden
  pro Haushalt gemerkt (`s.list.catLearn`, Sync-Sammlung `catlearn`, Datenformat VERSION 5 mit Migration).
  16 Abteilungen statt 10 (neu: Frühstück, Gewürze/Öl/Saucen, Süßes & Snacks, Drogerie & Baby, Haushalt, Tierbedarf),
  Wörterbuch mit ~1.200 Begriffen (`KW_SRC`), einmalige Neueinsortierung `recat` (VERSION 6). Unbekannte Kategorie-IDs → `catOf` → Sonstiges.
  Hinweis: Version 1.8 blendet Artikel mit neuen Kategorien aus – beide Handys zeitnah aktualisieren.
- 2.0: Einkaufszettel zeigt Einkaufsmengen als „Anzahl ד statt Kochmengen (`shopping()` in core.js):
  Zutat ohne Menge = 1× pro Gericht (Vorrat wie Salz/Öl max. 1×), Gramm/Stück werden über Verkaufseinheiten (`PACK_SRC`)
  aufgerundet, Personenzahl skaliert mit. Ein Mengen-Knopf pro Zeile öffnet das Artikel-Fenster (− / +, Aufschlüsselung,
  Kategorie, Haben wir). Zusatzmengen = manuelle Einträge mit `ing` und `unit:'x'` (auch negativ), siehe `adjustItem`/`setExtra`.
  Eintippen/Scan: ohne Zahl 1×; Zahl bei vorhandenem Artikel = gewünschte Gesamtmenge; ohne Zahl doppelt → Hinweis mit „+1“.
  Foto-/Text-Rezepte lassen Salz, Pfeffer, Öl, Wasser weg (`BASICS`).
  Vorschläge beim Tippen (`suggestItems`: eingetippte Artikel `s.list.freq` → Zutaten → Wörterbuch), Tipp fügt direkt hinzu.
  Einkauf → „Bearbeiten“ (ersetzt „Erledigte leeren“): Mülltonne je Zeile, Abgehakte entfernen, alle selbst ergänzten entfernen.
  Abhaken ändert nur die Zeile (kein Neuaufbau, `updateListHead`); gerade Abgehakte bleiben bis zum nächsten Öffnen an ihrem Platz
  (`ui.justChecked`). Handy: kompakte einzeilige Liste, „Wofür“ standardmäßig „Nur am Mac“ (`src:'auto'`), „Häufig“ erst beim Tippen.
  Namensvarianten fallen zusammen (`canon`/`SYN`: Rinderhackfleisch = Rinderhack, Karotten = Möhren …), doppelte Einträge
  legt `mergeDuplicates` beim Rendern zusammen. Rinderhack ≠ Schweinehack bleibt getrennt.
  „Häufig ✎“ / Einstellungen → „Gespeicherte Artikel“ zum Löschen. Eingabe mit Kommas/„und“ (Spracheingabe) → mehrere Artikel.
- 2.1: POWER-Design (Entwurf von ChatGPT, nur Optik): 8 Farbwelten (`css/themes.css`, `data-theme` 0–7, Standard 4
  „Pistachio & Coral“) + `data-mode` light|dark am <html>, gesetzt per Inline-Skript in index.html vor dem ersten Zeichnen.
  Pro Gerät gespeichert (`wew.theme.v1`, `wew.mode.v1`: light|dark|system). App-Farbnamen (--surface, --lime …) sind in app.css
  auf die Farbwelt abgebildet. Systemschrift statt Figtree (kein Google Fonts mehr). Teller-Illustrationen `img/plates/*.svg`
  über `plateOf`/`dishArt`. Woche: Markenkopf, WOCHENPLAN + KW, Heute-Karte, Tageszeilen, Einkaufskarte. Tippflächen ≥ 44 px.
  Fehler im Entwurf korrigiert: `:root, [data-theme="4"]` überschrieb Paletten 0–3.
  „Farben: Sanft / Kräftig“ (`data-vivid`, Schlüssel `wew.vivid.v1`, Standard Kräftig): `css/vivid.css` hebt Sättigung im
  Display-P3-Farbraum (oklch, aus themes.css erzeugt). Farbmischungen in app.css daher `in oklab`, nicht `in srgb`.
- 2.2: Woche kompakter (7 Tage + Einkaufskarte passen auch mit iPhone-Statusleiste/Home-Balken), untere Leiste als schwebende
  Milchglas-Kapsel, nur der aktive Knopf zeigt sein Wort. Lesbares auf weißen Karten, Hintergrund in Palettenfarbe.
- 2.3: Zeitraum-Knopf repariert (Hilfsfunktion `nextWeekday` war beim Umbau verloren). Einkaufskarte auf der Woche entfernt
  (Leiste unten zeigt Einkauf mit Zahl). „Ohne festen Tag“ erscheint nur, wenn dort etwas liegt; kein „+ Gericht ohne Tag“ mehr.
  Tipp: nach größeren Umbauten alle Fenster einmal automatisch öffnen und auf Fehler prüfen.
- 2.4: Startseite neu: schlanker Kopf (WOCHE, KW, Zahnrad), Zeitraum-Zeile mit „x von y geplant“, Heute-Karte,
  darunter „Die nächsten Tage“ als Teller-Kacheln (`dayTile`, 2 Spalten; vergangene Tage nicht mehr sichtbar, keine Mülltonnen).
  „Woche leeren“ jetzt im Fenster „Zeitraum“. Effekte: Kacheln gleiten herein, Teller dreht beim Antippen und fliegt ins
  Tagesfenster (`flyPlate`, nur Handy), neu eingeplantes Gericht „landet“ (`ui.landed`). Alles aus bei „Bewegung reduzieren“.
  Achtung: Das Browserfenster im Code-Tab ist mit dem echten Konto angemeldet – beim Testen nichts einplanen/ändern.
- 2.5: KI-Teller: im Gericht-Formular „Teller-Bild ✨ Erzeugen“ (`makePlate` in core.js → Edge-Function-Aufgabe `plate`).
  Bild: OpenAI Images (`OPENAI_IMAGE_MODEL`, Standard gpt-image-2.6-flare), Stil fest im Server (schräg, matt-schwarzer Teller,
  freigestellt, flache Gerichte aufgetürmt). Abgelegt im öffentlichen Storage-Bucket `plates`, im Gericht steht nur `d.plate` (URL).
  Eigenes Tageslimit `PLATE_DAILY_LIMIT` (Spalte `ai_usage.plates`). Anzeige über `dishArt`/`plateUrl` (Klasse `angled`, dreht nicht).
  Kacheln: Kalenderblatt (`.cal`), Teller bis 116 px; Zählung „x von y geplant“ ab heute.
- 2.6: Schräge KI-Teller drehen nicht mehr (auch Heute-Karte). Heute-Karte: KI-Teller groß (190 px) hinter der Schrift
  (Schein in Kartenfarbe per text-shadow). Kleine Kacheln behalten 116 px ohne Überlappung (groß sah dort komisch aus).
  Bildqualität bleibt „medium“ (~0,04 $ pro Bild). OpenAI-Schlüssel braucht Rechte für Images („All“).
- 2.7: Startseiten-Stil in die Fenster übertragen: Tag- und Gericht-Fenster haben oben eine Farbkarte (`sheetHero`, Klasse
  `.sheet-hero`, Kalenderblatt beim Tag, Herz im Fensterkopf). Name über KI-Tellern als schwarzes Schild (wie Kalenderblatt).
  Gerichte-Liste: KI-Teller freigestellt, „zuletzt“ als schwarzes Schild. Fliegender Teller (`flyPlate`) entfernt – wirkte unruhig.
  Keine Emojis mehr in der Oberfläche: Liniensymbole (`I` in app.js, Abteilungen `CAT_I`/`catIc`), Gerichte ohne Bild →
  Linien-Teller `img/plates/empty.svg`, Reste/Auswärts → Symbol (`partArt`). KI-Bild auch für Beilagen (Schale statt Teller,
  `type` an die Edge Function). Kopfbereich iPhone: theme-color als #rrggbb (iOS versteht kein oklch).
- 2.8: iPhone: Abstand oben +18 px – Safari legt unter die Statusleiste einen Unschärfe-Streifen, der „WOCHE“ verwischte.
- 2.9: Rückgängig-Leiste direkt über der unteren Leiste (stand noch auf Höhe des alten Plus-Knopfs). Farbwelt-Wechsel: meta theme-color wird ersetzt statt geändert, damit Safari sofort umfärbt.
- 2.10: Einkaufszettel neu gestaltet (großes EINKAUF, Anzahl im Kreis, Tages-Schildchen, Abteilungen mit Liniensymbolen,
  Mengen als Kapseln) – in `printHtml` (Mac-Druck/print.html) und `drawList` (PDF-Leinwand) gleich. Symbole zentral in core.js
  (`ICON_P`/`iconSvg`, nur Pfade → auch per Path2D zeichenbar). Spalten werden selbst verteilt (kein CSS `columns`).
  iPhone/iPad drucken immer über das PDF (Safaris eigener Druck zerlegt das Layout). Auto-Verkleinerung mit 7 % Puffer.
- 2.11: Bedienkomfort: Einstellungen → „Daten & Sicherung“ als eigenes Fenster (Sichern, Laden, Neu starten); „Beispieldaten
  zurücksetzen“ entfernt. „Neu starten“ behält gelernte Kategorien/Häufig (`st.list` wird nur teilweise geleert).
  Gericht-Auswahl: diese Woche Geplantes unten und blass; „noch nie“-Schild nur, wenn es schon Verlauf gibt (`sinceTag`).
  Formular: Symbol-Knopf/Emoji-Auswahl weg, KI eingeklappt („✨ Mit KI ausfüllen“), feste Knopfleiste unten.
  Fensterfuß am Handy: Zusammenfassung eigene Zeile mit „…“ über den Knöpfen.
  Standardbeilage (★) freiwillig: wird nicht mehr automatisch gesetzt, „als Standard“ nochmal tippen = keiner (auch KI-Entwürfe ohne ★).
- 2.12: Bestell-Ablauf beim Einplanen (Fenster `order`): Gericht wählen → „Was gibt’s dazu?“ (Beilagen als Kacheln mit Bild,
  mehrere möglich, Standardbeilage vorausgewählt) → „Noch Extras?“ (nur wenn vorhanden) → „Fertig!“ mit „Weiter: <Tag> planen“
  (nächster freier Tag im Zeitraum) und „Rückgängig“. Leere Schritte werden übersprungen, „Fertig“ ist immer möglich.
  Hilfsfunktionen `orderSteps`/`orderExtras`/`orderNextDay`/`orderSave` in app.js.
  Beilagen-Schritt nur, wenn das Gericht passende Beilagen hinterlegt hat (Pizza: direkt Extras); Ausweg „Doch eine Beilage dazu?“.
- 2.13: Vorrats-Check im Einkauf („Vorrat checken“, Fenster `stock`): alle Zutaten aus Gerichten (nicht selbst ergänzte, nicht
  abgehakte) nach Abteilung, je Zeile Schalter „Haben wir“ (= `st.list.have`), „Alles zurück“ stellt den Stand beim Öffnen her.
  Bewusst kein Zutaten-Schritt im Bestell-Ablauf (falscher Zeitpunkt, doppelte Zutaten über mehrere Gerichte).
  Teilmengen: bei ≥2 nötig fragt die Zeile „Wie viele habt ihr schon?“ (1 … alle, „Doch alle kaufen“) → `FA.setExtra` mit negativem Extra.
- 2.14: Einkaufsmodus („Einkaufen gehen“, `ui.shop`, `vShop`): nur die Liste, große Zeilen nach Abteilung, Abgehaktes bleibt
  wie auf dem Zettel durchgestrichen an seinem Platz (kein Neuaufbau, nur Zähler/Balken), Feld „Noch was vergessen?“, oben „x von y im Wagen“ + „Beenden“ (fragt, ob Abgehaktes weg soll).
  Leisten ausgeblendet (`body.shopmode`), Display bleibt an (Screen Wake Lock, nach App-Wechsel neu), Android zusätzlich Vollbild.
  Fehler behoben: „Abgehakte entfernen“ löschte bei Zutaten aus Gerichten nur das Häkchen → sie standen sofort wieder offen da.
  Jetzt merkt `clearChecked` sie je Abendessen als eingekauft (neues optionales Feld `e.bought` = Zutaten-IDs, keine Migration nötig);
  `shopping()` lässt sie weg. Ein später neu geplantes Gericht mit derselben Zutat bringt sie wieder auf die Liste.
- 2.15: Einkaufsmodus kompakt: je Abteilung ein Block mit durchgehender Liste (48-px-Zeilen, Trennlinien), Anzahl offener rechts; komplett abgehakte Abteilung klappt auf eine Zeile „✓ alles“ zusammen (antippen = wieder aufklappen).
  Menge direkt hinter dem Namen; Abteilungsüberschrift steht über dem weißen Block, Symbol im schwarzen Kästchen.
- 2.16: Gericht-Assistent für neue Gerichte/Beilagen (Fenster `wiz`, ersetzt das Auswahlfenster „Gericht anlegen“): Name →
  „Wie kommen die Zutaten rein?“ (KI aus Name / Rezeptfoto / selbst) → Zutaten → Extras → Beilagen (+ ★ Standard, nur Hauptgericht)
  → Teller-Foto → Fertig („Gleich einplanen“, „Noch eins“, „Doch nicht speichern“). Oben wächst eine Vorschau-Karte mit, „Speichern“
  geht ab dem Namen jederzeit. Bestehende Gerichte bearbeitet weiter das Formular. Formular: kein eckiger Fokus-Rahmen am Namen,
  „Speichern“ lesbar. Bearbeiten-Formular in Bereichs-Karten (Zutaten/Extras/Beilagen/Rezeptnotiz) mit Symbol im schwarzen Kästchen.
  Zutaten-Editor (`mountIngEditor`): Zeile ist nur noch Text „Speck · 150 g ›“; Antippen öffnet ein eigenes kleines Fenster
  (`.ie-pop`, an body gehängt): Menge − / Feld / +, Einheit als Kacheln (passende zuerst, kg↔g und l↔ml werden umgerechnet),
  „ohne Menge“, ggf. immer/nach Wahl, unten rot „Zutat entfernen“ mit Rückgängig. Kein × mehr direkt in der Zeile.
  „+ Eigene“ Einheit (z. B. Kiste, Beutel; max. 16 Zeichen), schon benutzte eigene Einheiten werden mit angeboten; auf der Einkaufsliste zählen sie wie Stück.
- 2.17: **Datenverlust 3.12. ~17:49**: Ein Gerät hat die Beispieldaten in den Abgleich geschrieben (alle eigenen Gerichte,
  Plan, Verlauf, Liste, Gelerntes überschrieben/gelöscht; Auslöser nicht sicher geklärt – vermutlich ein Gerät mit
  zurückgesetztem Stand, z. B. alte Version mit „Beispieldaten zurücksetzen“). Schutzsperren: (1) frisch erzeugte Beispieldaten
  tragen `_seed` und werden nie hochgeladen – sync.js holt dann immer erst den Server-Stand; (2) `push()` fragt nach, wenn
  ≥3 Gerichte bzw. >30 % der Gerichte auf einmal gelöscht würden, und lädt bei „Abbrechen“ den Server-Stand neu
  (`reloadFromServer`). Daniel baut die Gerichte neu auf; Beispieldaten auf dem Server danach geleert.
- 2.18: Native-App-Gefühl (alle Plattformen): kein Markieren/Kontextmenü bei langem Drücken (außer in Eingabefeldern/Notizen),
  kein Doppeltipp-Zoom (`touch-action:manipulation`), Eingabefelder auf Touch-Geräten ≥16 px (sonst iOS-Zoom), Drück-Effekt
  (scale .97) für alles Antippbare. Neues App-Icon (Teller mit Besteck auf Dunkelgrün, `icons/icon.svg`, PNG 180/192/512,
  maskable, Favicon) und Startbilder `icons/splash/*` für 11 iPhone-Größen; Android-Startbild über Manifest-Farbe #214D44.
  PNGs werden mit `qlmanage` + `sips` aus SVG erzeugt (kein Grafikprogramm nötig).
  **Neue Farbwelten** (ersetzen die 8 alten, `css/themes.css` neu): Navy & Pop (Standard 0), Schwarz & Neon, Aubergine & Mango,
  Wald & Koralle, Espresso & Kürbis, Petrol & Pink, Bordeaux & Zitrone, Indigo & Mint. Prinzip: helle Seite, dunkle Karten/Leiste
  (--hero/--dock), Akzent `--pop` (aktiver Reiter, Namens-Schild, Einkaufs-Knöpfe), Kacheltext #111. Auf P3-Displays automatisch
  kräftiger (`@media (color-gamut:p3)`, oklch). Einstellung „Sanft/Kräftig“ und vivid.css entfernt – immer kräftig.
  Icon/Startbild jetzt Navy (#141B2E). Achtung: app.css mappt `--accent` auf `--dock` – Palettenakzent heißt deshalb `--pop`.
- 2.19: Native-App-Gefühl II (schrumpfende Überschrift ausprobiert, von Daniel abgelehnt): Reiterwechsel
  als kurzes Überblenden + Scroll-Position je Reiter (`ui.scrolls`), abgerundete Systemschrift für Überschriften/Zahlen
  (`--display: ui-rounded …`), Fenster am Griff/Kopf nach unten ziehen = schließen (nur Handy, >90 px), Teller-Bilder blenden
  sanft ein (`.art img.ok`, `markLoaded`).
- KI-Teller-Stil ab 2.19 (Edge Function): cremeweißer Teller/Schale, Studio- + Gegenlicht (helle Kante, hebt sich von dunklen Karten ab), Werbefoto-Farben, kein Schatten (setzt die App per CSS).
- 2.20: Zutaten-Eingabe versteht Mengen („1 kg Pizzamehl“, „2 Zwiebeln“ → Menge/Einheit übernommen, gesucht/angelegt wird nur der Name; `parseItem` im Zutaten-Editor). Tippen in Fenstern am Handy blendet die Fußleiste aus (`#sheet.kb`) und holt das Feld nach oben, damit Vorschläge nicht verdeckt werden.
- 2.21: Tastatur am Handy: Fenster (`#sheet`) und Zutaten-Fenster (`.ie-pop`) werden per `visualViewport` (CSS-Variablen
  `--vvh`/`--vvt`/`--kb`, Klasse `body.kb-open`) immer auf den sichtbaren Bereich über der Tastatur gesetzt; bei offener Tastatur
  füllt das Fenster diesen Bereich, Farbkarte/Punkte/Hinweise/Teller-Bild und untere Leiste werden ausgeblendet, das Feld wird
  in den Blick gescrollt. Viewport-Meta `interactive-widget=resizes-content` für Android.
  Test ohne Konto: Kopie mit leerer config.js im Scratchpad auf Port 4180 (`python3 -m http.server 4180`).
  Zutat umbenennen: im Zutaten-Fenster Namen antippen (✎). Gibt es den Namen schon → Zeile zeigt darauf; wird die Zutat in anderen
  Gerichten/der Liste benutzt oder gehört sie zum Grund-Katalog → neue Zutat für diese Zeile; sonst (eigene, nur hier) → umbenannt.
- 2.21 (Forts.): **Eingabe-Bildschirm** am Handy (`openTyper` in core.js, nur `(max-width:899px) and (pointer:coarse)`):
  Feld ganz oben + „Fertig“, Vorschläge darunter, Tastatur unten – nichts verdeckt, nichts verschiebt sich. Genutzt für
  „+ Zutat hinzufügen“ (mehrere nacheinander, Mengen mit eintippen, ✓-Liste des Hinzugefügten) und „Zutat umbenennen“.
  Fokus muss synchron im Tipp gesetzt werden (sonst keine iPhone-Tastatur). Mengen am Handy ohne Tastatur: Zahlenfeld
  readonly, dafür Schnellwerte je Einheit (g/ml 100…1000, kg/l 0,5…2, Stück 1…6) plus − / +.
  Farb-Fix: `--lime` zeigt jetzt auf `--pop` (vorher auf die dunkle Karte → Text auf dunklen Knöpfen wie „Speichern“ unsichtbar),
  `--lime-ink` #111; Dunkelmodus: `--lime-text` = `--pop`, „Speichern“/Beilagen-Schilder/Löschen im Formular angepasst.
  Prüfweg: Kontrast-Scan per Skript über alle 8 Farbwelten hell/dunkel (Startseite, Gerichte, Einkauf, Fenster) – Grenze 2,5:1.
  **Ruhige Farbwelten 8–11** (auf Wunsch von Julia, pro Gerät wählbar): Salbei & Leinen, Rosé & Creme, Lavendel & Nebel,
  Meerblau & Sand – helle Pastell-Karten (`--onHero` dunkel), sanfte Kacheln, dunkle Leiste, ohne P3-Verstärkung.
  Einstellungen gruppiert „Kräftig“ / „Ruhig“. Theme-Regex jetzt 0–11 (app.js `getTheme`, index.html Kopf-Skript).
- 2.22: Einkaufsliste zeigt Packungseinheiten („2 Kisten“, „1 Bund“, „3 Gläser“) statt „2ד, wenn alle Gerichte für die Zutat
  dieselbe Einheit nennen (`it.pu`, `packText`/`unitPl` in core.js); gemischt, ohne Menge oder Stk → weiter „2ד. Gilt für Liste,
  Einkaufsmodus, Zettel, Artikel-Fenster. „Häufig“-Zeile im Formular am Handy nie (der Eingabe-Bildschirm zeigt sie), am Mac weiße Kapseln.
- 2.23: Bedienkomfort-Runde. **Offline-Start**: supabase-js liegt in `app/vendor/` (nicht mehr CDN) und im SW-Cache; sync.js merkt
  sich den Haushalt in der Sync-Metadatei (`hh`) und zeigt die App sofort mit den Gerätedaten (`offlineStart`), Abgleich im Hintergrund;
  ohne Netz `goOffline` (Status „Offline – wird nachgeholt“, KI meldet Fehler statt Simulation, erneuter Versuch nach 20 s / „online“).
  SW: Netz zuerst, nach 3 s Cache; fremde Adressen (Supabase, Bilder) werden nicht abgefangen.
  **Nächste Woche**: Umschalter „Diese Woche / Nächste Woche“ (`ui.wk`, `FA.nextDays`), Gerichte → Einplanen und „Anderer Tag“ bieten
  auch nächste Woche an. Einkaufsliste nur bis Zeitraum-Ende (`FA.rangeEnd`); vorbei → Zeitraum rückt im selben Rhythmus weiter (`rollRange`).
  **Tagesfenster** oben „Zutaten & Rezept“ (Fenster `cook`, Mengen auf Personenzahl umgerechnet, gewählte Beilagen/Extras).
  **Einkauf-Kopf**: Karte mit „Einkaufen gehen“, darunter Werkzeugzeile Vorrat / Zettel / Bearbeiten (Stift je Zeile bleibt).
  Bestell-Ablauf mit fester Fensterhöhe (`.sheet[data-t=order]`), letzter Knopf „Schließen“.
  **Mac** (≥1180 px): rechts neben der Woche die Einkaufsliste zum Abhaken (`homeWrap`); Maus: Tageskacheln auf andere Tage ziehen
  (belegt = tauschen, „Ohne Tag“ möglich); Tasten 1/2/3, /, N, ← →, ?, Esc (nur `pointer:fine`, nicht beim Tippen).
  Hinweis: Im Browserfenster des Code-Tabs lassen sich keine Service Worker registrieren – Offline nur am echten Gerät prüfbar.
- 2.24: „+ Zutat hinzufügen“ öffnet am Handy mit dem ersten Tipp den Eingabe-Bildschirm (vorher sprang das Fenster beim Fokus des
  readonly-Feldes – Fußleiste weg – und der Tipp ging ins Leere). readonly-Felder lösen kein `#sheet.kb`/Scrollen mehr aus, `mousedown` verhindert den Fokus.
- 2.25: Android: dunkler Balken unter der Leiste (Systemleiste) – Manifest `theme_color`/`background_color` von Navy #141B2E auf helles
  Neutral #F5F3EE (passt zu den hellen Seiten aller Farbwelten; Startbild jetzt hell). Vermutung, nicht belegt: Android/Chrome färbt die Systemleiste
  installierter Apps mit der Manifest-Farbe; Chrome übernimmt Manifest-Änderungen erst beim nächsten App-Update (kann Tage dauern) oder nach Neu-Installieren.
- 2.26: Umschalter „Diese/Nächste Woche“ oben wieder entfernt (zu präsent, mehr Scrollen – geplant wird fast immer nur eine Woche).
  Nur noch eine dezente Zeile „Nächste Woche ›“ unter den Tagen; dort oben „‹ Zurück zu dieser Woche“.
- 2.27: Teller-Bild: optionales Feld „Was soll drauf?“ (Formular `.df-plate-hint`, Assistent `#wiz-hint`), gespeichert als `d.plateHint`
  (optional, keine Migration) und bei „Nochmal“ wiederverwendet. `makePlate` schickt zusätzlich Extras + `hint`. Edge Function: `platePrompt`
  behandelt den Namen nur als Titel; Sammelbegriffe (Fingerfood, Abendbrot, Tapas …) → nur die genannten Speisen. Edge Function muss neu eingespielt werden.
- 2.28: **Rezept aus Link**: im Assistenten unter dem Namen „Oder: Rezept-Link einfügen“ (Schritt `link`, Knopf liest die Zwischenablage,
  sonst Feld). `FA.recipeFromUrl` → Edge-Function-Aufgabe `recipeUrl`: Server holt die Seite (`fetchPage`: nur http(s), keine IPs/localhost,
  max. 3 MB, 10 s, Weiterleitungen geprüft), nimmt bevorzugt schema.org-Rezeptdaten (JSON-LD), sonst Seitentext; die KI (Text, sehr günstig)
  macht daraus Gericht für 4 Personen + `note` → Rezeptnotiz. Zu wenig Text (Instagram, Bezahlschranke) → Hinweis auf Foto/Screenshot,
  zählt dann nicht gegen das Tageslimit. Android: `share_target` im Manifest (GET ?url/&text/&title) öffnet den Assistenten mit dem Link.
  Edge Function muss neu eingespielt werden; Android übernimmt das Teilen-Ziel erst nach Neu-Installieren/WebAPK-Update.
- KI-Teller-Gefäß (nur Edge Function): Suppen/Eintöpfe/Curry/Chili con Carne/Gulasch/Bowl → tiefer Suppenteller (`DEEP`), Gefäß im Feld
  „Was soll drauf?“ (Schüssel, Brett, Auflaufform …, `VESSEL`) gewinnt, sonst flacher Teller; Auftürmen nur noch bei Nudeln/Reis/Salat. Currywurst bleibt flach.
- 2.29: **Strichcode scannen** (Open Food Facts, ohne KI): Knopf neben „+“ im Einkauf und Einkaufsmodus → Kamera (`openScanner`:
  Android `BarcodeDetector`, sonst Quagga2 `vendor/quagga2-1.13.0.min.js`, erst beim Scannen geladen; Code zählt erst nach 2 gleichen
  Lesungen + Prüfziffer; „Code eintippen“ als Ausweg). `FA.lookupCode`: erst `s.list.codes`, sonst OFF-API (Produkt + deutsche
  Kategorienamen über die Taxonomie → Namensvorschläge, bekannter Name gewinnt; Abteilung über `OFF_CAT`). Fenster `scanItem`: Name
  bestätigen/kürzen → `FA.addScanned` (merkt Code → Name/Marke/Größe/Foto, Sync-Sammlung `codes`, optionales Feld, keine Migration).
  Sorte hängt am Namen (`prodFor`): Liste/Einkaufsmodus zeigen „Marke · Größe“ (+ Foto im Einkaufsmodus), Artikel-Fenster „Genau diese Sorte“
  mit „Vergessen“. Fotos von images.openfoodfacts.org mit Hinweis „Foto: Open Food Facts“. Kamera nur über https (GitHub Pages) – im
  Code-Tab-Browser und in der LAN-Testkopie nicht testbar.

## Design-Vorgaben von Daniel
- Überwiegend Handy-Nutzung: große Tippflächen, Aktionen in Fenstern statt kleiner Symbol-Knöpfe.
- Ruhig: keine Wischgesten, kein Konfetti, keine verspielten Animationen (wurde ausprobiert und abgelehnt).
- Farbwelten: 8 kräftige + 4 ruhige (Stand 2.21) – nicht weiter ausbauen ohne Wunsch. Vor größeren Umbauten erst eine Vorschau im echten App-Stil zeigen (`prototypes/`).

## Als Nächstes (Vorschläge, mit Daniel abstimmen)
1. Startseite am Mac: Einkaufs-Karte rechts ggf. noch ausbauen.
4. Schrift Figtree selbst hosten statt Google Fonts (Datenschutz).
5. Fotos von Gerichten in Supabase Storage statt als Base64 im Datensatz.
6. Haushalt: Einladungscode erneuerbar machen, Mitglieder anzeigen.
7. Code aufteilen in ES-Module (core.js ist zu groß) und Tests für die Einkaufslogik (`node --test`).
8. README in `app/` aktualisieren (beschreibt noch „nur lokal“ und „KI simuliert“).

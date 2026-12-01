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
  Plus-Knopf unten rechts (nur Handy). Dunkelmodus pro Gerät (Einstellungen → Darstellung, localStorage `was-essen-wir:mode`), mehr Kontrast.
- 1.9: Schlauere Einkaufs-Kategorien: Wortende zählt (Hafer|milch), viel größere Stichwortliste (`KW`/`kwCat` in core.js).
  Kategorie änderbar (Hinweis unter dem Eingabefeld antippen, „Ändern“ an selbst ergänzten Artikeln); Korrekturen werden
  pro Haushalt gemerkt (`s.list.catLearn`, Sync-Sammlung `catlearn`, Datenformat VERSION 5 mit Migration).
  16 Abteilungen statt 10 (neu: Frühstück, Gewürze/Öl/Saucen, Süßes & Snacks, Drogerie & Baby, Haushalt, Tierbedarf),
  Wörterbuch mit ~1.200 Begriffen (`KW_SRC`), einmalige Neueinsortierung `recat` (VERSION 6). Unbekannte Kategorie-IDs → `catOf` → Sonstiges.
  Hinweis: Version 1.8 blendet Artikel mit neuen Kategorien aus – beide Handys zeitnah aktualisieren.

## Design-Vorgaben von Daniel
- Überwiegend Handy-Nutzung: große Tippflächen, Aktionen in Fenstern statt kleiner Symbol-Knöpfe.
- Ruhig: keine Wischgesten, kein Konfetti, keine verspielten Animationen (wurde ausprobiert und abgelehnt).
- Keine weiteren Farbthemen. Vor größeren Umbauten erst eine Vorschau im echten App-Stil zeigen (`prototypes/`).

## Als Nächstes (Vorschläge, mit Daniel abstimmen)
1. Startseite am Mac: Einkaufs-Karte rechts ggf. noch ausbauen.
3. Offline-Start: `supabase-js` lokal ablegen (`app/vendor/`) und im Service Worker cachen; App mit lokalen Daten starten, wenn offline.
4. Schrift Figtree selbst hosten statt Google Fonts (Datenschutz).
5. Fotos von Gerichten in Supabase Storage statt als Base64 im Datensatz.
6. Haushalt: Einladungscode erneuerbar machen, Mitglieder anzeigen.
7. Code aufteilen in ES-Module (core.js ist zu groß) und Tests für die Einkaufslogik (`node --test`).
8. README in `app/` aktualisieren (beschreibt noch „nur lokal“ und „KI simuliert“).

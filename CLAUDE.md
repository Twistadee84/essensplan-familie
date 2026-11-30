# „Was essen wir?“ – Hinweise für Claude Code

Familien-App zur Abendessen-Planung mit automatischer Einkaufsliste. Läuft live auf GitHub Pages
(Repository `Twistadee84/essensplan-familie`), Daten in Supabase. Nutzer: Daniel und seine Frau (Mac + iPhone).
**Wichtigstes Ziel: einfache, intuitive Bedienung.** Lieber weniger Funktionen als verwirrende.
Kommunikation mit Daniel auf Deutsch, Schritte für Git/Terminal kurz erklären.

## Aufbau
- `app/` = die veröffentlichte App (reines HTML/CSS/JS, kein Build-Schritt). Jeder Push auf `main` veröffentlicht `app/` automatisch (`.github/workflows/pages.yml`).
- `app/js/core.js` – Daten, Logik (Planung, Einkaufsliste, Kategorien), Druck/PDF, KI-Anbindung, Formular-Widgets
- `app/js/app.js` – Oberfläche: Ansichten Woche / Planen / Gerichte / Einkauf, Fenster (SHEETS), Aktionen (A)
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

## Als Nächstes (Vorschläge, mit Daniel abstimmen)
1. **„Woche“ und „Planen“ zu einem Reiter zusammenlegen** (Übersicht + Bearbeiten-Modus), dann nur noch 3 Reiter.
2. Zeitraum-Auswahl unter Planen vereinfachen (eine Zeile „Mo 30.11. – So 6.12. ›“ mit Auswahlfenster).
3. Offline-Start: `supabase-js` lokal ablegen (`app/vendor/`) und im Service Worker cachen; App mit lokalen Daten starten, wenn offline.
4. Schrift Figtree selbst hosten statt Google Fonts (Datenschutz).
5. Fotos von Gerichten in Supabase Storage statt als Base64 im Datensatz.
6. Haushalt: Einladungscode erneuerbar machen, Mitglieder anzeigen.
7. Code aufteilen in ES-Module (core.js ist zu groß) und Tests für die Einkaufslogik (`node --test`).
8. README in `app/` aktualisieren (beschreibt noch „nur lokal“ und „KI simuliert“).

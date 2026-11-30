# Was essen wir?

Familien-App zur Abendessen-Planung mit automatischer Einkaufsliste. Design „Mint Sorbet“.

## Starten

- **Am Mac:** `index.html` doppelklicken. Das reicht.
- **Am iPhone / Android (gleiches WLAN):** im Terminal in diesem Ordner starten:

  ```bash
  python3 -m http.server 4173
  ```

  Dann am Handy `http://<IP-des-Macs>:4173` öffnen und über „Teilen → Zum Home-Bildschirm“ installieren.

## Aufbau

| Datei | Inhalt |
|---|---|
| `js/core.js` | Logik: Gerichte, Planung, Einkaufsliste (Mengen addieren, Kategorien), Historie, Druck, KI-Simulation, Speicher |
| `js/app.js` | Oberfläche: Woche, Planen, Gerichte, Einkauf, Auswahlfenster, Einstellungen |
| `css/app.css`, `css/widgets.css` | Design |
| `manifest.webmanifest`, `sw.js`, `icons/` | Installierbar als App, offline nutzbar (nur über http/https) |

**Technik:** reines HTML/CSS/JavaScript ohne Build-Schritt und ohne Abhängigkeiten. Das ist schnell, kostet nichts im Betrieb und läuft auf jedem günstigen Static-Hosting (z. B. GitHub Pages, Netlify).

**Daten** liegen derzeit nur lokal im Browser (localStorage). Über Einstellungen → „Exportieren“ lässt sich eine Sicherungsdatei erstellen. Der Speicher ist in `FA.store()` gekapselt, damit später eine gemeinsame Online-Datenbank (z. B. Supabase) angebunden werden kann. Das passiert erst nach ausdrücklicher Freigabe.

**KI-Funktionen** sind simuliert und als „Simulation“ gekennzeichnet. Eine echte KI läuft später nur serverseitig, API-Schlüssel kommen nie in den Browser.

Die Kamera ist an zwei Stellen eingebunden:
- **Einkauf → Zettel scannen:** findet Handgeschriebenes und Abgehaktes und zeigt eine Vorschau zum Prüfen.
- **Gerichte → Rezept fotografieren:** erzeugt ein bearbeitbares Gericht.

Für die echte Erkennung wird nur `FA.AI.endpoint` auf den eigenen Server-Baustein gesetzt; das erwartete Antwortformat steht in `js/core.js` bei „KI-Schnittstelle“. Fotos werden vor dem Senden auf max. 1600 px verkleinert, um Kosten zu sparen.

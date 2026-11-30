# Online-Einrichtung „Was essen wir?“ (Phase 5)

Dauer: ca. 20 Minuten. Alles läuft im **neuen, eigenen** Supabase-Projekt – deine alte App und ihre Datenbank bleiben unberührt.

> **Niemals weitergeben:** dein OpenAI-Schlüssel, den Supabase-„service_role“-Schlüssel und dein Datenbank-Passwort.
> **Darf öffentlich sein:** die Project URL und der „anon public“-Schlüssel (die Daten schützt die Datenbank selbst).

---

## 1. Supabase-Projekt anlegen

1. Auf [supabase.com/dashboard](https://supabase.com/dashboard) → **New project**
   - Name: `was-essen-wir`, Region: **Frankfurt (eu-central-1)**
   - Datenbank-Passwort gut aufbewahren (wird von der App nicht gebraucht).
2. **SQL Editor** → *New query* → den kompletten Inhalt von [`supabase/schema.sql`](supabase/schema.sql) einfügen → **Run**.
   Danach steht „Success. No rows returned“.
3. **Authentication → Sign In / Providers → Email**: aktiviert lassen, „Confirm email“ **an** lassen.

## 2. KI-Baustein (Edge Function) anlegen

1. **Edge Functions** → *Deploy a new function* → **Via Editor**.
2. Name: **`ai`** (genau so).
3. Den Beispielcode komplett ersetzen durch den Inhalt von [`supabase/functions/ai/index.ts`](supabase/functions/ai/index.ts) → **Deploy**.
   „Verify JWT“ eingeschaltet lassen.
4. **Edge Functions → Secrets** → *Add new secret*:
   - `OPENAI_API_KEY` = dein Schlüssel von [platform.openai.com/api-keys](https://platform.openai.com/api-keys)
   - optional `AI_DAILY_LIMIT` = z. B. `40` (Anfragen pro Tag und Haushalt)
5. Empfehlung: bei OpenAI unter *Settings → Limits* ein Monatslimit setzen (z. B. 5 $).
   Ein Zettel-Scan kostet mit dem voreingestellten Modell `gpt-4o-mini` grob unter 1 Cent.

## 3. App mit der Datenbank verbinden

1. **Project Settings → API** (bzw. *Data API* und *API Keys*):
   - **Project URL** (z. B. `https://abcd1234.supabase.co`)
   - **anon public** Key (lange Zeichenkette, beginnt mit `eyJ…` oder `sb_publishable_…`)
2. Beide in [`app/config.js`](app/config.js) eintragen – oder mir in den Chat schreiben, dann trage ich sie ein.

## 4. Auf GitHub veröffentlichen

1. Auf [github.com/new](https://github.com/new) ein Repository `was-essen-wir` anlegen (**ohne** README). Bei einem kostenlosen GitHub-Konto muss es **Public** sein, damit Pages funktioniert. Dein Code ist dann sichtbar, eure Daten nicht.
2. Im Terminal im Projektordner (der Code ist schon lokal mit Git gesichert):

   ```bash
   git remote add origin https://github.com/DEIN-NAME/was-essen-wir.git
   ```

   ```bash
   git push -u origin main
   ```

   Beim ersten Push fragt GitHub nach der Anmeldung (Browser-Fenster oder Token).
3. Im Repository: **Settings → Pages → Source: GitHub Actions**. Nach 1–2 Minuten steht dort die Adresse, z. B. `https://dein-name.github.io/was-essen-wir/`.
4. Zurück in Supabase: **Authentication → URL Configuration**
   - *Site URL* = diese Pages-Adresse
   - *Redirect URLs*: dieselbe Adresse hinzufügen.
   Dann führen die Bestätigungs-Mails auf eure App.

## 5. Loslegen

1. Pages-Adresse am Mac öffnen → **Konto anlegen** → Mail bestätigen → anmelden.
2. **Haushalt anlegen**. Den **Einladungscode** findest du unter *Einstellungen*.
3. Deine Frau öffnet die Adresse am iPhone → eigenes Konto anlegen → **Mit Code beitreten**.
4. Am iPhone in Safari: *Teilen → Zum Home-Bildschirm*.

Neue Versionen der App: Änderungen committen und `git push` – GitHub veröffentlicht automatisch.

## Kosten

- **Supabase Free:** 0 €. Hinweis: Kostenlose Projekte pausieren nach 7 Tagen *ohne jede Nutzung*. Bei täglicher Nutzung kein Thema; sonst im Dashboard mit einem Klick wieder starten.
- **GitHub Pages:** 0 €.
- **OpenAI:** nur pro Nutzung, typischerweise wenige Cent im Monat.

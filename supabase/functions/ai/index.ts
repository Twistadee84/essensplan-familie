// „Was essen wir?" – KI-Server-Baustein (Supabase Edge Function „ai“).
// Hält den API-Schlüssel; die App schickt nur Foto/Text und bekommt strukturiertes JSON zurück.
//
// Secrets (Supabase → Edge Functions → Secrets):
//   OPENAI_API_KEY      (Pflicht bei AI_PROVIDER=openai)
//   AI_PROVIDER         openai (Standard) | anthropic
//   OPENAI_MODEL        Standard: gpt-4o-mini   (günstig, kann Bilder lesen)
//   ANTHROPIC_API_KEY / ANTHROPIC_MODEL   nur falls AI_PROVIDER=anthropic
//   AI_DAILY_LIMIT      Standard: 40 Anfragen pro Haushalt und Tag
//   OPENAI_IMAGE_MODEL  Standard: gpt-image-2.6-flare   (KI-Teller, braucht OPENAI_API_KEY)
//   OPENAI_IMAGE_QUALITY  Standard: medium
//   PLATE_DAILY_LIMIT   Standard: 100 Teller-Bilder pro Haushalt und Tag
// Speicher: öffentlicher Storage-Bucket „plates“ (siehe schema.sql)
import { createClient } from "jsr:@supabase/supabase-js@2";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, "Content-Type": "application/json" } });

const UNITS = "g, kg, ml, l, Stk, Pck, Dose, Glas, Bund, Becher, Flasche, EL, TL";
const DISH_FORMAT = `{"type":"main"|"side","name":string,"emoji":string,"servings":number,
"ingredients":[{"name":string,"qty":number|null,"unit":string|null,"optional":boolean}],"sides":[string]}`;
const PROMPTS: Record<string, (p: any) => string> = {
  scanList: (p) => `Du siehst ein Foto eines ausgedruckten deutschen Einkaufszettels, auf dem handschriftlich ergänzt oder abgehakt wurde.
Gedruckt standen darauf diese Artikel: ${JSON.stringify((p.printed || []).slice(0, 200))}.
Aufgabe:
1. Finde alle HANDSCHRIFTLICH ergänzten Artikel (auch in den Leerzeilen unter „Noch dazu“ oder am Rand). Gedruckte Artikel NICHT aufnehmen.
2. Finde gedruckte Artikel, deren Kästchen erkennbar abgehakt oder die durchgestrichen sind.
Schreibe Artikel in normaler deutscher Schreibweise (z. B. „Brokoli“ → „Brokkoli“), Mengen nur wenn dabeistehend im Namen (z. B. „2 Gurken“).
Setze "sure": false, wenn du dir bei einem Wort nicht sicher bist.
Antworte NUR mit JSON: {"items":[{"name":string,"sure":boolean}],"checked":[string]}`,
  recipeImage: () => `Du siehst ein Foto oder einen Screenshot eines Rezepts. Erfasse es als Familiengericht für 4 Personen (Mengen ggf. umrechnen).
Trenne Grundzutaten von optionalen/variablen Zutaten (Toppings, Beläge, Garnitur → optional: true).
Typische Vorratsartikel wie Salz, Pfeffer, Öl, Wasser weglassen. Einheiten nur aus: ${UNITS}.
"sides": passende Beilagen auf Deutsch (z. B. "Reis", "Pommes", "Gemischter Salat"), leer wenn das Gericht vollständig ist.
"emoji": ein passendes Essens-Emoji. Antworte NUR mit JSON: ${DISH_FORMAT}`,
  dishText: (p) => `Erstelle aus dieser Beschreibung ein Familiengericht: "${String(p.text || "").slice(0, 300)}".
${p.type === "side" ? "Es ist eine BEILAGE (type: side)." : "Standard: Hauptgericht."} Mengen für die genannte Personenzahl, sonst für 4 Personen.
Grundzutaten vs. optionale Zutaten (Beläge, Toppings) trennen; Salz, Pfeffer, Öl, Wasser weglassen. Einheiten nur aus: ${UNITS}.
"sides": passende Beilagen auf Deutsch. Antworte NUR mit JSON: ${DISH_FORMAT}`,
};

// KI-Teller: einheitlicher Stil (schräg von vorne, cremeweißer Teller, Studio- + Gegenlicht, freigestellt) – passend zu den dunklen Karten ab 2.18
const clean = (v: unknown, n: number) => String(v ?? "").replace(/[\r\n"]+/g, " ").trim().slice(0, n);
function platePrompt(p: any) {
  const list = (v: unknown, n: number) => (Array.isArray(v) ? v : []).slice(0, n).map((x: unknown) => clean(x, 40)).filter(Boolean);
  const ings = list(p.ings, 12), extras = list(p.extras, 8);
  const hint = clean(p.hint, 200);  // „Was soll drauf?“ aus der App – hat Vorrang
  const side = clean(p.side, 60);
  const isSide = p.type === "side";
  const dish = isSide ? "Schale" : "Teller";
  const what = hint
    ? `Auf dem ${dish} genau das: ${hint}.`
    : ings.length ? `Auf dem ${dish} sind diese Speisen bzw. Zutaten deutlich erkennbar: ${ings.join(", ")}${extras.length ? ` (gern auch etwas davon: ${extras.join(", ")})` : ""}.` : "";
  return `Fotorealistisches Food-Foto. Name des Gerichts: „${clean(p.name, 80)}“${side ? `, serviert mit ${side}` : ""}${isSide ? " (als Beilage)" : ""}.
${what}
- Der Name ist nur ein Titel. Ist er ein Sammelbegriff (z. B. Fingerfood, Abendbrot, Tapas, Grillteller, Resteessen, Snackteller), zeige NUR die genannten Speisen, hübsch gemischt angerichtet – nichts anderes dazu erfinden
- Perspektive: schräg von vorne, ca. 30–35°, leicht von oben, ${dish} mittig
- ${isSide ? "Gefäß: kleine, runde, cremeweiße Keramikschale (Bowl), von der Seite leicht als Ellipse sichtbar" : "Teller: runder, cremeweißer Keramikteller mit schmalem Rand, von der Seite leicht als Ellipse sichtbar"}
- ${isSide ? "Eine Beilagen-Portion, appetitlich und hausgemacht, schön gehäuft in der Schale" : "Eine Portion für eine Person, appetitlich und hausgemacht. Flache Gerichte (Nudeln, Reis, Curry, Eintopf, Salat) hoch aufgetürmt anrichten, damit das Gericht Höhe hat"}
- Licht: weiches Studiolicht von vorne plus deutliches Gegenlicht von hinten, das eine helle Kante um ${dish} und Essen zeichnet
- Werbefoto-Look: sehr kräftige, satte Farben, glänzend, knackig scharf, hoher Kontrast
- Hintergrund komplett transparent, nur ${dish} und Essen, freigestellt, KEIN Schatten darunter
- ${dish} füllt ca. 85 % der Breite, unten etwas Luft
- Kein Text, kein Besteck, keine Deko, keine Tischfläche`;
}
async function makePlate(p: any, householdId: string, admin: any) {
  const key = Deno.env.get("OPENAI_API_KEY");
  if (!key) throw new Error("Kein OPENAI_API_KEY für Teller-Bilder.");
  const req = (background: string) => fetch("https://api.openai.com/v1/images/generations", {
    method: "POST",
    headers: { "Authorization": `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      model: Deno.env.get("OPENAI_IMAGE_MODEL") || "gpt-image-2.6-flare", prompt: platePrompt(p), n: 1, size: "1024x1024",
      quality: Deno.env.get("OPENAI_IMAGE_QUALITY") || "medium", background, output_format: "webp", output_compression: 80,
    }),
  });
  let r = await req("transparent");
  if (r.status === 400) { const t = await r.text(); console.error(t); if (/background|transparent/i.test(t)) r = await req("auto"); else throw new Error(`OpenAI 400: ${t.slice(0, 200)}`); }
  if (!r.ok) throw new Error(`OpenAI ${r.status}: ${(await r.text()).slice(0, 200)}`);
  const d = await r.json();
  const b64 = d.data?.[0]?.b64_json; if (!b64) throw new Error("Kein Bild erhalten.");
  const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
  const path = `${householdId}/${crypto.randomUUID()}.webp`;
  const { error } = await admin.storage.from("plates").upload(path, bytes, { contentType: "image/webp", cacheControl: "31536000" });
  if (error) throw error;
  return { url: admin.storage.from("plates").getPublicUrl(path).data.publicUrl };
}

async function askOpenAI(prompt: string, image?: string) {
  const content: any[] = [{ type: "text", text: prompt }];
  if (image) content.push({ type: "image_url", image_url: { url: image, detail: "high" } });
  const r = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: { "Authorization": `Bearer ${Deno.env.get("OPENAI_API_KEY")}`, "Content-Type": "application/json" },
    body: JSON.stringify({ model: Deno.env.get("OPENAI_MODEL") || "gpt-4o-mini", response_format: { type: "json_object" }, temperature: 0.2, messages: [{ role: "user", content }] }),
  });
  if (!r.ok) throw new Error(`OpenAI ${r.status}: ${(await r.text()).slice(0, 200)}`);
  const d = await r.json();
  return JSON.parse(d.choices[0].message.content);
}

async function askAnthropic(prompt: string, image?: string) {
  const content: any[] = [];
  if (image) {
    const [meta, data] = image.split(",");
    content.push({ type: "image", source: { type: "base64", media_type: meta.match(/image\/[a-z]+/)?.[0] || "image/jpeg", data } });
  }
  content.push({ type: "text", text: prompt });
  const r = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "x-api-key": Deno.env.get("ANTHROPIC_API_KEY") || "", "anthropic-version": "2023-06-01", "Content-Type": "application/json" },
    body: JSON.stringify({ model: Deno.env.get("ANTHROPIC_MODEL") || "claude-haiku-5-5", max_tokens: 2000, messages: [{ role: "user", content }] }),
  });
  if (!r.ok) throw new Error(`Anthropic ${r.status}: ${(await r.text()).slice(0, 200)}`);
  const d = await r.json();
  const text = d.content.map((c: any) => c.text || "").join("");
  return JSON.parse(text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1));
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ error: "Nur POST" }, 405);
  try {
    const auth = req.headers.get("Authorization") || "";
    const url = Deno.env.get("SUPABASE_URL")!;
    const userClient = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: auth } } });
    const { data: { user } } = await userClient.auth.getUser();
    if (!user) return json({ error: "Bitte anmelden." }, 401);
    const admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const { data: m } = await admin.from("members").select("household_id").eq("user_id", user.id).maybeSingle();
    if (!m) return json({ error: "Kein Haushalt." }, 403);

    const body = await req.json();
    const task = String(body.task || "");
    if (!PROMPTS[task] && task !== "plate") return json({ error: "Unbekannte Aufgabe." }, 400);
    if (body.image && String(body.image).length > 6_000_000) return json({ error: "Bild zu groß." }, 413);

    const today0 = new Date().toISOString().slice(0, 10);
    if (task === "plate") {
      if (!clean(body.name, 80)) return json({ error: "Bitte erst einen Namen eingeben." }, 400);
      const pLimit = Number(Deno.env.get("PLATE_DAILY_LIMIT") || 100);
      const { data: pu } = await admin.from("ai_usage").select("count, plates").eq("household_id", m.household_id).eq("day", today0).maybeSingle();
      if ((pu?.plates || 0) >= pLimit) return json({ error: `Heute schon ${pLimit} Teller erzeugt – morgen geht's weiter.` }, 429);
      await admin.from("ai_usage").upsert({ household_id: m.household_id, day: today0, count: pu?.count || 0, plates: (pu?.plates || 0) + 1 });
      try { return json(await makePlate(body, m.household_id, admin)); } catch (e) {
        // verständliche Ursache an die App zurückgeben (enthält keine Schlüssel)
        const t = String((e as Error)?.message || e); console.error(t);
        const why = /verif/i.test(t) ? "OpenAI verlangt erst eine Verifizierung der Organisation (platform.openai.com → Settings → Organization)."
          : /scope|permission|401|403/i.test(t) ? "Der OpenAI-Schlüssel darf keine Bilder erzeugen – Rechte für „Images“ prüfen."
          : /model/i.test(t) ? "Das Bildmodell ist nicht verfügbar – OPENAI_IMAGE_MODEL prüfen."
          : /bucket|storage|row-level/i.test(t) ? "Bild konnte nicht gespeichert werden – Bilderspeicher „plates“ prüfen."
          : /billing|quota|limit/i.test(t) ? "OpenAI-Guthaben oder -Limit erreicht."
          : "Teller konnte nicht erzeugt werden. Bitte später erneut versuchen.";
        return json({ error: why }, 502);
      }
    }

    // Tageslimit pro Haushalt
    const limit = Number(Deno.env.get("AI_DAILY_LIMIT") || 40);
    const today = new Date().toISOString().slice(0, 10);
    const { data: u } = await admin.from("ai_usage").select("count").eq("household_id", m.household_id).eq("day", today).maybeSingle();
    if ((u?.count || 0) >= limit) return json({ error: "Tageslimit für KI-Anfragen erreicht." }, 429);
    await admin.from("ai_usage").upsert({ household_id: m.household_id, day: today, count: (u?.count || 0) + 1 });

    const provider = (Deno.env.get("AI_PROVIDER") || "openai").toLowerCase();
    const prompt = PROMPTS[task](body);
    const result = provider === "anthropic" ? await askAnthropic(prompt, body.image) : await askOpenAI(prompt, body.image);
    return json(result);
  } catch (e) {
    console.error(e);
    return json({ error: "Die KI konnte die Anfrage gerade nicht bearbeiten. Bitte später erneut versuchen." }, 502);
  }
});

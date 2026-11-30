// „Was essen wir?" – KI-Server-Baustein (Supabase Edge Function „ai“).
// Hält den API-Schlüssel; die App schickt nur Foto/Text und bekommt strukturiertes JSON zurück.
//
// Secrets (Supabase → Edge Functions → Secrets):
//   OPENAI_API_KEY      (Pflicht bei AI_PROVIDER=openai)
//   AI_PROVIDER         openai (Standard) | anthropic
//   OPENAI_MODEL        Standard: gpt-4o-mini   (günstig, kann Bilder lesen)
//   ANTHROPIC_API_KEY / ANTHROPIC_MODEL   nur falls AI_PROVIDER=anthropic
//   AI_DAILY_LIMIT      Standard: 40 Anfragen pro Haushalt und Tag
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
    if (!PROMPTS[task]) return json({ error: "Unbekannte Aufgabe." }, 400);
    if (body.image && String(body.image).length > 6_000_000) return json({ error: "Bild zu groß." }, 413);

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

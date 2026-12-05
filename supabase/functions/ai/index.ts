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
const LINK_FORMAT = `{"type":"main"|"side","name":string,"emoji":string,"servings":number,
"ingredients":[{"name":string,"qty":number|null,"unit":string|null,"optional":boolean}],"sides":[string],"note":string}`;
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
  recipeUrl: (p) => `Hier ist ein Rezept von einer Webseite (Text, ggf. gekürzt):
"""
${String(p.text || "").slice(0, 14000)}
"""
Erfasse es als Familiengericht für 4 Personen (Mengen von der angegebenen Portionszahl umrechnen, sinnvoll runden).
Zutatennamen kurz und einkaufstauglich auf Deutsch (z. B. „Zwiebel“ statt „1 Zwiebel(n), fein gewürfelt“).
Trenne Grundzutaten von optionalen/variablen Zutaten (Toppings, Beläge, Garnitur → optional: true).
Typische Vorratsartikel wie Salz, Pfeffer, Öl, Wasser weglassen. Einheiten nur aus: ${UNITS}.
"sides": passende Beilagen auf Deutsch, leer wenn das Gericht vollständig ist. "emoji": ein passendes Essens-Emoji.
"note": die Zubereitung kurz in 3–6 Sätzen (Temperaturen, Zeiten behalten), ohne Zutatenliste.
Steht im Text kein Rezept, antworte mit {"name":"","ingredients":[]}.
Antworte NUR mit JSON: ${LINK_FORMAT}`,
  dishText: (p) => `Erstelle aus dieser Beschreibung ein Familiengericht: "${String(p.text || "").slice(0, 300)}".
${p.type === "side" ? "Es ist eine BEILAGE (type: side)." : "Standard: Hauptgericht."} Mengen für die genannte Personenzahl, sonst für 4 Personen.
Grundzutaten vs. optionale Zutaten (Beläge, Toppings) trennen; Salz, Pfeffer, Öl, Wasser weglassen. Einheiten nur aus: ${UNITS}.
"sides": passende Beilagen auf Deutsch. Antworte NUR mit JSON: ${DISH_FORMAT}`,
};

// KI-Teller: einheitlicher Stil (schräg von vorne, cremeweißer Teller, Studio- + Gegenlicht, freigestellt) – passend zu den dunklen Karten ab 2.18
const clean = (v: unknown, n: number) => String(v ?? "").replace(/[\r\n"]+/g, " ").trim().slice(0, n);
// Gefäß passend zum Gericht: Suppen & Eintöpfe tief, sonst flacher Teller; ein Gefäß im Feld „Was soll drauf?“ gewinnt
const DEEP = /(suppe|eintopf|chili con|chili sin|^chili$|gulasch|curry(?!wurst|ketchup|soße|sauce)|dal\b|ramen|pho\b|brühe|bouillon|ragout|frikassee|soljanka|minestrone|borschtsch|porridge|milchreis|griesbrei|grießbrei|bowl|stew)/i;
const VESSEL = /(schüssel|schale|bowl|brett|glas\b|gläser|pfanne|topf|teller|auflaufform|form\b|korb|tasse|becher|blech|platte|etagere)/i;
function platePrompt(p: any) {
  const list = (v: unknown, n: number) => (Array.isArray(v) ? v : []).slice(0, n).map((x: unknown) => clean(x, 40)).filter(Boolean);
  const ings = list(p.ings, 12), extras = list(p.extras, 8);
  const hint = clean(p.hint, 200);  // „Was soll drauf?“ aus der App – hat Vorrang
  const side = clean(p.side, 60);
  const name = clean(p.name, 80);
  const isSide = p.type === "side";
  const own = !!hint && VESSEL.test(hint);                 // Gefäß selbst angegeben
  const deep = !own && DEEP.test(`${name} ${hint}`);       // Suppe, Eintopf, Curry …
  const dish = own ? "Gefäß" : deep ? "Suppenteller" : isSide ? "Schale" : "Teller";
  const vessel = own ? `Gefäß: genau wie angegeben („${hint}“); wenn keine Farbe genannt ist, cremeweiß, von der Seite leicht als Ellipse sichtbar`
    : deep ? "Gefäß: tiefer, runder, cremeweißer Keramik-Suppenteller (bzw. Schale) mit Rand, randvoll mit dem Gericht gefüllt, von der Seite leicht als Ellipse sichtbar – KEIN flacher Teller"
    : isSide ? "Gefäß: kleine, runde, cremeweiße Keramikschale (Bowl), von der Seite leicht als Ellipse sichtbar"
    : "Teller: runder, flacher, cremeweißer Keramikteller mit schmalem Rand, von der Seite leicht als Ellipse sichtbar";
  const plating = deep ? "Eine Portion für eine Person, appetitlich und hausgemacht, flüssige Gerichte normal eingefüllt (nicht aufgetürmt), ggf. mit etwas Topping obendrauf"
    : isSide ? "Eine Beilagen-Portion, appetitlich und hausgemacht, schön gehäuft"
    : "Eine Portion für eine Person, appetitlich und hausgemacht. Nudeln, Reis und Salat hoch aufgetürmt anrichten, damit das Gericht Höhe hat";
  const what = hint
    ? `Zu sehen ist genau das: ${hint}.`
    : ings.length ? `Zu sehen sind diese Speisen bzw. Zutaten, deutlich erkennbar: ${ings.join(", ")}${extras.length ? ` (gern auch etwas davon: ${extras.join(", ")})` : ""}.` : "";
  return `Fotorealistisches Food-Foto. Name des Gerichts: „${name}“${side ? `, serviert mit ${side}` : ""}${isSide ? " (als Beilage)" : ""}.
${what}
- Der Name ist nur ein Titel. Ist er ein Sammelbegriff (z. B. Fingerfood, Abendbrot, Tapas, Grillteller, Resteessen, Snackteller), zeige NUR die genannten Speisen, hübsch gemischt angerichtet – nichts anderes dazu erfinden
- Perspektive: schräg von vorne, ca. 30–35°, leicht von oben, ${dish} mittig
- ${vessel}
- ${plating}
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

// ---------- Rezept-Link: Seite abholen und das Rezept herauslösen ----------
// Nur normale Webadressen; keine IP-Adressen/localhost (kein Zugriff auf interne Dienste), max. 3 MB, 10 s.
function safeUrl(raw: string): URL {
  let u: URL;
  try { u = new URL(raw.trim()); } catch { throw new Error("Das sieht nicht nach einem Link aus."); }
  if (!/^https?:$/.test(u.protocol)) throw new Error("Nur normale Web-Links (https://…) gehen.");
  const h = u.hostname.toLowerCase();
  if (!h.includes(".") || h === "localhost" || h.endsWith(".local") || h.endsWith(".internal") || /^[\d.]+$/.test(h) || h.includes(":") || h.startsWith("["))
    throw new Error("Diese Adresse kann ich nicht abrufen.");
  return u;
}
async function fetchPage(raw: string) {
  let u = safeUrl(raw);
  for (let hop = 0; hop < 5; hop++) {
    const r = await fetch(u, { redirect: "manual", signal: AbortSignal.timeout(10000), headers: {
      "User-Agent": "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1",
      "Accept": "text/html,application/xhtml+xml", "Accept-Language": "de-DE,de;q=0.9" } });
    if (r.status >= 300 && r.status < 400 && r.headers.get("location")) { u = safeUrl(new URL(r.headers.get("location")!, u).href); continue; }
    if (!r.ok) throw new Error(r.status === 403 || r.status === 401 ? "Die Seite lässt mich nicht rein." : `Seite nicht erreichbar (${r.status}).`);
    const reader = r.body!.getReader(); const parts: Uint8Array[] = []; let n = 0;
    for (;;) { const { done, value } = await reader.read(); if (done) break; n += value.length; if (n > 3_000_000) { reader.cancel(); break; } parts.push(value); }
    const buf = new Uint8Array(n > 3_000_000 ? 3_000_000 : n); let o = 0; for (const p of parts) { if (o + p.length > buf.length) break; buf.set(p, o); o += p.length; }
    return { html: new TextDecoder().decode(buf.subarray(0, o)), url: u.href };
  }
  throw new Error("Zu viele Weiterleitungen.");
}
const decodeEnt = (t: string) => t.replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&#(\d+);/g, (_, d) => String.fromCharCode(+d));
function findRecipe(node: any): any {
  if (!node || typeof node !== "object") return null;
  if (Array.isArray(node)) { for (const x of node) { const r = findRecipe(x); if (r) return r; } return null; }
  const t = node["@type"]; if (t === "Recipe" || (Array.isArray(t) && t.includes("Recipe"))) return node;
  return findRecipe(node["@graph"]) || findRecipe(node.mainEntity) || null;
}
const stepsText = (x: any): string[] => !x ? [] : typeof x === "string" ? [x] : Array.isArray(x) ? x.flatMap(stepsText) : x.text ? [String(x.text)] : x.itemListElement ? stepsText(x.itemListElement) : [];
// Liefert den Rezepttext für die KI: bevorzugt die strukturierten Rezeptdaten (schema.org), sonst den Seitentext
function recipeText(html: string) {
  for (const m of html.matchAll(/<script[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)) {
    try {
      const r = findRecipe(JSON.parse(m[1].trim()));
      if (r && Array.isArray(r.recipeIngredient) && r.recipeIngredient.length) {
        const yieldTxt = Array.isArray(r.recipeYield) ? r.recipeYield.join(" ") : r.recipeYield || "";
        return decodeEnt(`Name: ${r.name || ""}\nPortionen: ${yieldTxt}\nZutaten:\n- ${r.recipeIngredient.join("\n- ")}\nZubereitung:\n${stepsText(r.recipeInstructions).join("\n")}`).slice(0, 14000);
      }
    } catch { /* kaputtes JSON-LD überspringen */ }
  }
  const meta = (p: string) => (html.match(new RegExp(`<meta[^>]+(?:property|name)=["']${p}["'][^>]+content=["']([^"']*)`, "i")) || [])[1] || "";
  const title = meta("og:title") || (html.match(/<title[^>]*>([^<]*)/i) || [])[1] || "";
  const body = html.replace(/<(script|style|noscript|svg|header|footer|nav)[\s\S]*?<\/\1>/gi, " ").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
  return decodeEnt(`Titel: ${title}\n${meta("og:description") || meta("description")}\n${body}`).slice(0, 14000);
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
    if (task === "recipeUrl") {
      // Seite holen, bevor das Tageslimit zählt – ein toter Link kostet nichts
      try { const page = await fetchPage(String(body.url || "")); body.text = recipeText(page.html); body.image = undefined; }
      catch (e) { const msg = String((e as Error)?.message || e); return json({ error: /timed out|abort/i.test(msg) ? "Die Seite antwortet zu langsam." : msg.length < 80 ? msg : "Die Seite konnte nicht geladen werden." }, 422); }
      if (String(body.text).replace(/\s/g, "").length < 120) return json({ error: "Hier komme ich nicht ran – mach lieber ein Foto oder einen Screenshot vom Rezept." }, 422);
    }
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

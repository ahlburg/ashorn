// Tar emot felanmälan och dispensansökan, sparar dem och mejlar styrelsen.
// Mejl skickas bara när RESEND_API_KEY och MEJL_FRAN är satta.
import { createClient } from "npm:@supabase/supabase-js@2";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const MOTTAGARE: Record<string, string[]> = {
  fel: ["vagchef@ashorn.se"],
  dispens: ["ordf@ashorn.se", "vagchef@ashorn.se"],
};
const FELTYPER = ["Potthål eller skada i vägen", "Träd eller grenar", "Snö eller is", "Skylt", "Vatten, dike eller trumma", "Annat"];
const svar = (kod: number, kropp: unknown) =>
  new Response(JSON.stringify(kropp), { status: kod, headers: { ...CORS, "Content-Type": "application/json" } });
class Fel extends Error {}

const txt = (v: unknown, max: number, namn = "", krav = false) => {
  const s = typeof v === "string" ? v.replace(/[\u0000-\u0008\u000b-\u001f]/g, "").trim() : "";
  if (krav && !s) throw new Fel(`Fyll i ${namn}.`);
  if (s.length > max) throw new Fel(`Texten är för lång: ${namn}.`);
  return s;
};
const tal = (v: unknown, min: number, max: number, namn: string) => {
  const n = Number(String(v ?? "").replace(",", "."));
  if (!Number.isFinite(n) || n < min || n > max) throw new Fel(`Kontrollera ${namn}.`);
  return n;
};

// deno-lint-ignore no-explicit-any
const granska = (d: any) => {
  const namn = txt(d.namn, 120, "namn", d.typ === "dispens");
  const telefon = txt(d.telefon, 40, "telefon", d.typ === "dispens").replace(/[^\d+()\s-]/g, "");
  const epost = txt(d.epost, 160, "e-post", d.typ === "dispens");
  if (epost && !/^[^\s@<>,;"]+@[^\s@<>,;"]+\.[^\s@<>,;"]+$/.test(epost)) throw new Fel("Kontrollera e-postadressen.");
  if (d.typ === "fel") {
    if (!FELTYPER.includes(d.feltyp)) throw new Fel("Välj vad det gäller.");
    const u: Record<string, unknown> = {
      feltyp: d.feltyp,
      plats: txt(d.plats, 300, "plats", !d.position),
      beskrivning: txt(d.beskrivning, 3000, "beskrivning", true),
    };
    if (d.position) u.position = { lat: tal(d.position.lat, -90, 90, "positionen"), lon: tal(d.position.lon, -180, 180, "positionen") };
    return { typ: "fel", namn, telefon, epost, uppgifter: u };
  }
  if (d.typ === "dispens") {
    if (d.kostnad !== true || d.behorig !== true) throw new Fel("Kryssa i båda rutorna för att kunna ansöka.");
    if (!Array.isArray(d.transporter) || !d.transporter.length || d.transporter.length > 10) throw new Fel("Lägg till mellan 1 och 10 transporter.");
    // deno-lint-ignore no-explicit-any
    const transporter = d.transporter.map((t: any) => {
      const tid = txt(t.tid, 16, "datum och klockslag", true);
      if (!/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(tid)) throw new Fel("Kontrollera datum och klockslag.");
      return {
        tid, bolag: txt(t.bolag, 120, "transportbolag", true), regnr: txt(t.regnr, 40, "registreringsnummer"),
        vikt: tal(t.vikt, 0.1, 100, "bruttovikten"), axlar: tal(t.axlar, 1, 20, "antal axlar"),
        fordon: txt(t.fordon, 80, "fordonstyp", true), last: txt(t.last, 300, "last", true),
      };
    });
    return { typ: "dispens", namn, telefon, epost, uppgifter: {
      fastighet: txt(d.fastighet, 120, "fastighetsbeteckning", true),
      angelagenhet: txt(d.angelagenhet, 3000, "varför transporten inte kan vänta", true),
      transporter, godkant: true,
    } };
  }
  throw new Fel("Okänt ärende.");
};

// Cloudflare Turnstile. Krävs så snart TURNSTILE_SECRET är satt.
const arManniska = async (kod: unknown, ip: string) => {
  const hemlig = Deno.env.get("TURNSTILE_SECRET");
  if (!hemlig) return;
  const nekad = new Fel("Kontrollen att du är en människa gick inte igenom. Försök igen.");
  if (typeof kod !== "string" || !kod || kod.length > 2048) throw nekad;
  const r = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ secret: hemlig, response: kod, remoteip: ip }),
  });
  const s = await r.json();
  if (!s.success) { console.warn("Turnstile nekade", s["error-codes"]); throw nekad; }
};

const mejla = async (a: ReturnType<typeof granska>, nummer: number, bilder: number) => {
  const nyckel = Deno.env.get("RESEND_API_KEY"), fran = Deno.env.get("MEJL_FRAN");
  if (!nyckel || !fran) return;
  // deno-lint-ignore no-explicit-any
  const u = a.uppgifter as any;
  const rader = a.typ === "fel"
    ? [`Gäller: ${u.feltyp}`, `Plats: ${u.plats || "se kartan"}`,
       u.position ? `Karta: https://www.openstreetmap.org/?mlat=${u.position.lat}&mlon=${u.position.lon}#map=17/${u.position.lat}/${u.position.lon}` : "",
       "", u.beskrivning, "", bilder ? `Bilder: ${bilder} st, finns i ärendet på hemsidan.` : ""]
    : [`Fastighet: ${u.fastighet}`, "",
       // deno-lint-ignore no-explicit-any
       ...u.transporter.map((t: any) => `${t.tid.replace("T", " ")}: ${t.bolag}, ${t.regnr || "regnr saknas"}, ${t.vikt} ton, ${t.axlar} axlar, ${t.fordon}. Last: ${t.last}`),
       "", `Varför transporten inte kan vänta: ${u.angelagenhet}`];
  const text = [...rader, "", `Från: ${a.namn || "anonym"} ${a.telefon} ${a.epost}`, "", "Hantera ärendet: https://ashorn.se/arenden"].join("\n");
  const r = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${nyckel}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: fran, to: MOTTAGARE[a.typ], ...(a.epost && { reply_to: a.epost }), text,
      subject: (a.typ === "fel" ? `Felanmälan ${nummer}: ${u.feltyp}` : `Dispensansökan ${nummer}: ${u.fastighet}`).replace(/[\r\n]+/g, " "),
    }),
  });
  if (!r.ok) console.error("Mejlet gick inte iväg", r.status, await r.text());
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: CORS });
  if (req.method !== "POST") return svar(405, { fel: "Metoden stöds inte." });
  try {
    if (Number(req.headers.get("content-length") ?? 0) > 13_000_000) throw new Fel("Bilderna är för stora.");
    const form = await req.formData();
    const d = JSON.parse(String(form.get("data") ?? "{}"));
    if (d.webbplats) return svar(200, { nummer: 0 }); // dold ruta som bara robotar fyller i
    const arende = granska(d);
    const ip = (req.headers.get("x-forwarded-for") ?? "okand").split(",")[0].trim();
    await arManniska(d.turnstile, ip);
    const filer: Uint8Array[] = [];
    for (const f of form.getAll("bild").slice(0, 3)) {
      if (!(f instanceof File) || f.size > 4_000_000) throw new Fel("En bild är för stor.");
      const b = new Uint8Array(await f.arrayBuffer());
      if (b[0] !== 0xff || b[1] !== 0xd8 || b[2] !== 0xff) throw new Fel("En bild gick inte att läsa.");
      filer.push(b);
    }
    const hemlig = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const sb = createClient(Deno.env.get("SUPABASE_URL")!, hemlig, { auth: { persistSession: false } });
    const hash = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(hemlig + ip)));
    const avsandare = [...hash.slice(0, 16)].map((x) => x.toString(16).padStart(2, "0")).join("");
    const bilder = filer.map(() => `${new Date().getFullYear()}/${crypto.randomUUID()}.jpg`);
    const { data, error } = await sb.rpc("ny_arende", {
      p_avsandare: avsandare, p_typ: arende.typ, p_namn: arende.namn, p_telefon: arende.telefon,
      p_epost: arende.epost, p_uppgifter: arende.uppgifter, p_bilder: bilder,
    }).single<{ id: string; nummer: number }>();
    if (error) {
      if (/for_manga/.test(error.message)) return svar(429, { fel: "Det har kommit många ärenden på kort tid. Vänta en stund eller ring vägchefen." });
      throw error;
    }
    const klara: string[] = [];
    for (let i = 0; i < filer.length; i++) {
      const { error: e } = await sb.storage.from("arenden").upload(bilder[i], filer[i], { contentType: "image/jpeg" });
      if (e) console.error("Bild sparades inte", e.message); else klara.push(bilder[i]);
    }
    if (klara.length !== bilder.length) await sb.from("arenden").update({ bilder: klara }).eq("id", data.id);
    await mejla(arende, data.nummer, klara.length).catch((e) => console.error("Mejlfel", e));
    return svar(200, { nummer: data.nummer });
  } catch (e) {
    if (e instanceof Fel) return svar(400, { fel: e.message });
    console.error(e);
    return svar(500, { fel: "Det gick inte att skicka. Försök igen om en stund eller ring vägchefen." });
  }
});

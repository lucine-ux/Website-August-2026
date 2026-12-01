// Back to Breath shop worker ("btb-shop"): delivers the Deep Reset audios after a Stripe Payment Link purchase.
//
// How it works
//   1. Each Stripe Payment Link sends the buyer to
//      https://www.backtobreath.net.au/thanks?session_id={CHECKOUT_SESSION_ID}
//   2. thanks.html calls GET /order?session_id=... here. This worker asks Stripe if that checkout was paid,
//      works out which audios were bought from the product names, and returns short lived signed links.
//   3. GET /file/<audio>?exp=...&sig=... streams the audio from the private R2 bucket (play or download).
//
// The audio files are NOT in the GitHub repo (it's public). They live in a private Cloudflare R2 bucket.
//
// Set up in Cloudflare (Workers > btb-shop > Settings), never in this file:
//   Binding  AUDIOS            R2 bucket "btb-audios" holding too-much.mp3, burnout.mp3, anxiety.mp3,
//                              night-spiral.mp3, before-snap.mp3 (any audio extension works)
//   Secret   STRIPE_KEY        Stripe restricted LIVE key (rk_live_...), permission: Checkout Sessions = Read
//   Secret   STRIPE_TEST_KEY   Stripe restricted TEST key (rk_test_...), same permission. Used for test purchases.
//   Optional ALLOWED_ORIGIN    defaults to the two backtobreath.net.au addresses plus the test preview site
//   Optional FLODESK_API_KEY + SEGMENT_AUDIO_BUYERS: adds each buyer to that Flodesk segment with custom fields
//            audio_link (their thank you page, which keeps working) and audio_bought, so a Flodesk workflow can email it.

const AUDIOS = {
  "too-much":     { title: "When everything is too much",          match: /too\s*much|sensory/i },
  "burnout":      { title: "Reset your burnt out nervous system",  match: /burn/i },
  "anxiety":      { title: "Anxiety and overthinking reset",       match: /anxiety|overthink/i },
  "night-spiral": { title: "Stop the night spiral",                match: /night/i },
  "before-snap":  { title: "Before you snap",                      match: /snap|rage/i },
};
const BUNDLE = /bundle|series|all\s*(five|5)/i;
const LINK_HOURS = 12; // signed audio links last this long; the thanks page makes fresh ones on every visit

const enc = new TextEncoder();
const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
async function sign(secret, text) {
  const key = await crypto.subtle.importKey("raw", enc.encode("btb-shop:" + secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return hex(await crypto.subtle.sign("HMAC", key, enc.encode(text)));
}
function sameText(a, b) {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

// Which audios a list of Stripe line item names unlocks
export function audiosFor(names) {
  const out = new Set();
  for (const n of names) {
    if (BUNDLE.test(n)) { Object.keys(AUDIOS).forEach((k) => out.add(k)); continue; }
    for (const [k, a] of Object.entries(AUDIOS)) if (a.match.test(n)) { out.add(k); break; }
  }
  return Object.keys(AUDIOS).filter((k) => out.has(k)); // keep the series order
}

const TYPES = { mp3: "audio/mpeg", m4a: "audio/mp4", aac: "audio/aac", wav: "audio/wav", ogg: "audio/ogg" };

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const origin = request.headers.get("Origin") || "";
    const allowed = (env.ALLOWED_ORIGIN || "https://backtobreath.net.au,https://www.backtobreath.net.au,https://claude-project-thread-qv89t9-website-august-2026.lucinesetian.workers.dev").split(",").map((s) => s.trim());
    const cors = { "Access-Control-Allow-Origin": allowed.includes(origin) ? origin : allowed[0], "Vary": "Origin" };
    const json = (obj, status = 200) => new Response(JSON.stringify(obj), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store", ...cors } });

    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: { ...cors, "Access-Control-Allow-Methods": "GET", "Access-Control-Allow-Headers": "Content-Type" } });
    if (request.method !== "GET" && request.method !== "HEAD") return json({ error: "GET only" }, 405);

    // 1. Check a Stripe checkout and hand back signed audio links
    if (url.pathname === "/order") {
      const sid = url.searchParams.get("session_id") || "";
      if (!/^cs_(test|live)_[A-Za-z0-9]{10,200}$/.test(sid)) return json({ error: "bad_session" }, 400);
      const test = sid.startsWith("cs_test_");
      const key = test ? env.STRIPE_TEST_KEY : env.STRIPE_KEY;
      if (!key) return json({ error: "not_configured" }, 500);

      const res = await fetch("https://api.stripe.com/v1/checkout/sessions/" + sid + "?expand[]=line_items", { headers: { Authorization: "Bearer " + key } });
      if (res.status === 404) return json({ error: "not_found" }, 404);
      if (!res.ok) return json({ error: "stripe_error", status: res.status }, 502);
      const s = await res.json();
      if (s.status !== "complete" || !["paid", "no_payment_required"].includes(s.payment_status)) return json({ error: "not_paid" }, 402);

      const names = (s.line_items?.data || []).map((li) => li.description || li.price?.nickname || "");
      const keys = audiosFor(names);
      if (!keys.length) return json({ error: "no_audios", names }, 404);

      const exp = Math.floor(Date.now() / 1000) + LINK_HOURS * 3600;
      const base = url.origin + "/file/";
      const items = [];
      for (const k of keys) {
        const sig = await sign(key, k + "." + exp);
        const q = "?exp=" + exp + "&sig=" + sig;
        items.push({ id: k, title: AUDIOS[k].title, play: base + k + q, download: base + k + q + "&dl=1" });
      }
      const first = (s.customer_details?.name || "").trim().split(/\s+/)[0] || "";
      const email = (s.customer_details?.email || "").trim().toLowerCase();
      if (email && env.FLODESK_API_KEY && env.SEGMENT_AUDIO_BUYERS) {
        const link = "https://www.backtobreath.net.au/thanks?session_id=" + sid;
        const body = { email, first_name: first, segment_ids: [env.SEGMENT_AUDIO_BUYERS], custom_fields: { audio_link: link, audio_bought: keys.map((k) => AUDIOS[k].title).join(", ") } };
        const send = () => fetch("https://api.flodesk.com/v1/subscribers", { method: "POST", headers: { "Content-Type": "application/json", Authorization: "Basic " + btoa(env.FLODESK_API_KEY + ":"), "User-Agent": "Back to Breath shop (backtobreath.net.au)" }, body: JSON.stringify(body) });
        const job = send().then((r) => { if (!r.ok) { delete body.custom_fields; return send(); } }).catch(() => {});
        if (ctx && ctx.waitUntil) ctx.waitUntil(job);
      }
      return json({ ok: true, test, name: first.slice(0, 40), items });
    }

    // 2. Stream one audio from R2, if its signed link is valid
    const m = url.pathname.match(/^\/file\/([a-z-]+)$/);
    if (m && AUDIOS[m[1]]) {
      const k = m[1];
      const exp = Number(url.searchParams.get("exp") || 0);
      const sig = url.searchParams.get("sig") || "";
      if (!exp || exp < Date.now() / 1000) return new Response("This link has expired. Open your thank you page again for a fresh one.", { status: 403 });
      const keysToTry = [env.STRIPE_KEY, env.STRIPE_TEST_KEY].filter(Boolean);
      let ok = false;
      for (const sk of keysToTry) if (sameText(await sign(sk, k + "." + exp), sig)) ok = true;
      if (!ok) return new Response("Link not valid.", { status: 403 });
      if (!env.AUDIOS) return new Response("Audio storage not set up yet.", { status: 500 });

      const listed = await env.AUDIOS.list({ prefix: k + "." });
      const obj0 = listed.objects[0];
      if (!obj0) return new Response("This audio isn't uploaded yet.", { status: 404 });
      const ext = obj0.key.split(".").pop().toLowerCase();

      const obj = await env.AUDIOS.get(obj0.key, { range: request.headers, onlyIf: request.headers });
      if (!obj) return new Response("Not found", { status: 404 });
      const h = new Headers();
      h.set("Content-Type", obj.httpMetadata?.contentType || TYPES[ext] || "application/octet-stream");
      h.set("Accept-Ranges", "bytes");
      h.set("Cache-Control", "private, max-age=3600");
      h.set("X-Robots-Tag", "noindex");
      h.set("ETag", obj.httpEtag);
      if (url.searchParams.get("dl")) h.set("Content-Disposition", 'attachment; filename="' + AUDIOS[k].title.replace(/[^A-Za-z ]/g, "") + " (Back to Breath)." + ext + '"');
      if (!("body" in obj)) return new Response(null, { status: 304, headers: h }); // onlyIf matched
      let status = 200;
      if (request.headers.get("Range") && obj.range) {
        const r = obj.range;
        const start = r.offset ?? (r.suffix != null ? Math.max(0, obj.size - r.suffix) : 0);
        const len = r.length ?? obj.size - start;
        h.set("Content-Range", "bytes " + start + "-" + (start + len - 1) + "/" + obj.size);
        h.set("Content-Length", String(len));
        status = 206;
      } else h.set("Content-Length", String(obj.size));
      return new Response(request.method === "HEAD" ? null : obj.body, { status, headers: h });
    }

    return json({ error: "not_found" }, 404);
  },
};

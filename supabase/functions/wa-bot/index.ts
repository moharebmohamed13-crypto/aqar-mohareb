// مساعد واتساب عقار محارب
// يستقبل رسائل العملاء من WhatsApp Cloud API، ويرد من بيانات الموقع وردود محارب باستخدام Gemini.
// Secrets المطلوبة: WA_TOKEN, WA_PHONE_ID, WA_VERIFY_TOKEN, WA_APP_SECRET, GEMINI_KEY, (اختياري) GEMINI_MODEL
import { createClient } from "npm:@supabase/supabase-js@2";

const SITE = "https://moharebmohamed13-crypto.github.io/aqar-mohareb/";
const env = (k: string, d = "") => Deno.env.get(k) ?? d;
const db = createClient(env("SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY"));
const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type" };
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...cors, "Content-Type": "application/json" } });
const abs = (u?: string | null) => (!u ? "" : /^https?:/.test(u) ? u : SITE + u.replace(/^\.?\//, ""));

// ---------- واتساب ----------
async function wa(payload: Record<string, unknown>) {
  const r = await fetch(`https://graph.facebook.com/v21.0/${env("WA_PHONE_ID")}/messages`, {
    method: "POST",
    headers: { Authorization: `Bearer ${env("WA_TOKEN")}`, "Content-Type": "application/json" },
    body: JSON.stringify({ messaging_product: "whatsapp", ...payload }),
  });
  if (!r.ok) console.error("wa send", r.status, await r.text());
  return r.ok;
}
const sendText = (to: string, body: string) => wa({ to, type: "text", text: { body, preview_url: true } });
const sendImage = (to: string, link: string, caption: string) => wa({ to, type: "image", image: { link, caption } });
async function log(phone: string, role: string, body: string) {
  await db.from("bot_messages").insert({ wa_phone: phone, role, body: body.slice(0, 4000) });
}
async function notifyOwner(text: string) {
  try { await db.rpc("send_admin_wa", { p_text: text }); } catch (e) { console.error("notify", e); }
}

// ---------- بيانات الموقع ----------
async function siteData() {
  const today = new Date().toISOString().slice(0, 10);
  const until = new Date(Date.now() + 120 * 864e5).toISOString().slice(0, 10);
  const [{ data: ch }, { data: bl }, { data: ans }, { data: cfg }] = await Promise.all([
    db.from("chalets").select("id, code, title, offer_type, rooms, bathrooms, area_m2, floor, view, max_guests, price_night, weekend_price, price_week, price_total, down_payment, installment_period, description, cover_image, status, villages(name)").eq("is_visible", true),
    db.from("blocked_dates").select("chalet_id, day").gte("day", today).lte("day", until),
    db.from("bot_answers").select("question, answer").order("sort_order"),
    db.from("bot_config").select("*").eq("id", 1).single(),
  ]);
  const busy: Record<string, string[]> = {};
  (bl || []).forEach((b) => (busy[b.chalet_id] ||= []).push(b.day));
  const chalets = (ch || []).map((c: any) => ({
    code: c.code, village: c.villages?.name, title: c.title, type: c.offer_type === "rent" ? "إيجار" : "بيع",
    rooms: c.rooms, bathrooms: c.bathrooms, area_m2: c.area_m2, floor: c.floor, view: c.view, max_guests: c.max_guests,
    price_night: c.price_night, weekend_price: c.weekend_price, price_week: c.price_week,
    price_total: c.price_total, down_payment: c.down_payment, installment_period: c.installment_period,
    status: c.status, about: (c.description || "").slice(0, 300), booked_days: busy[c.id] || [],
    link: `${SITE}chalet.html?id=${c.id}`, _img: abs(c.cover_image),
  }));
  return { chalets, answers: ans || [], cfg: cfg as any, today };
}

// ---------- Gemini ----------
// الموديل: GEMINI_MODEL لو متحدد، وإلا gemini-3.5-flash-lite (المجاني اللي جوجل بتوصي بيه)،
// ولو رفض (مش موجود أو خلص الحد) بيجرّب موديلات flash تانية متاحة على المفتاح
let MODEL = "";
async function candidates() {
  const list = [env("GEMINI_MODEL"), MODEL, "gemini-3.5-flash-lite"].filter(Boolean);
  try {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models?pageSize=200&key=${env("GEMINI_KEY")}`);
    const { models = [] } = await r.json();
    models.map((m: any) => String(m.name).replace("models/", ""))
      .filter((n: string) => /flash/.test(n) && !/image|tts|live|audio|omni/.test(n))
      .sort().reverse().forEach((n: string) => list.push(n));
  } catch { /* */ }
  return [...new Set(list)].slice(0, 6);
}
async function think(phone: string, name: string, text: string, test?: { role: string; body: string }[]) {
  const { chalets, answers, cfg, today } = await siteData();
  if (!cfg?.enabled && !test) return null;
  let hist: any[] = test || [];
  if (!test) { const { data } = await db.from("bot_messages").select("role, body").eq("wa_phone", phone).order("created_at", { ascending: false }).limit(12); hist = (data || []).reverse(); }
  const history = hist.map((m) => `${m.role === "customer" ? "العميل" : "المساعد"}: ${m.body}`).join("\n");
  const sys = `إنت "${cfg.assistant_name}" على واتساب عقار محارب في راس سدر. بترد بالمصري، باحترام واختصار، من غير إيموجي.
النهارده ${today}. اسم العميل على واتساب: ${name || "مش معروف"}.
لو دي أول رسالة في المحادثة ابدأ بالترحيب ده: ${cfg.greeting}
عرّف نفسك إنك المساعد لو اتسألت، وما تقولش إنك محارب.
حدودك: ${cfg.rules}
جاوب بس من البيانات اللي تحت. لو المعلومة مش موجودة ما تخمّنش: قول للعميل إنك هتتأكد وترجعله، وحط need_owner=true واكتب السؤال في owner_question.
لو العميل سأل على شاليه أو عايز ترشيح، حط أكوادهم في show_codes (٣ بالكتير) والسيستم هيبعت صورهم ولينكاتهم، فما تكتبش اللينكات في الرد.
booked_days هي الأيام المحجوزة. ليلة الخروج مش بتتحسب.
لما العميل يبقى جاهز يحجز ابعتله لينك صفحة الشاليه عشان يطلب الحجز منها، وحط booking_ready بالتفاصيل.
ردود محارب على الأسئلة المتكررة: ${JSON.stringify(answers)}
الشاليهات: ${JSON.stringify(chalets.map(({ _img, ...c }) => c))}
رجّع JSON بس بالشكل ده: {"reply":"","show_codes":[],"need_owner":false,"owner_question":"","booking_ready":null}`;
  const payload = JSON.stringify({
    systemInstruction: { parts: [{ text: sys }] },
    contents: [{ role: "user", parts: [{ text: `${history ? "المحادثة لحد دلوقتي:\n" + history + "\n\n" : ""}رسالة العميل الجديدة: ${text}` }] }],
    generationConfig: { responseMimeType: "application/json", temperature: 0.3 },
  });
  const call = (m: string) => fetch(`https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent?key=${env("GEMINI_KEY")}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: payload });
  let r = await call(MODEL || env("GEMINI_MODEL") || "gemini-3.5-flash-lite");
  if (!r.ok && (r.status === 404 || r.status === 429)) {
    for (const m of await candidates()) { r = await call(m); if (r.ok) { MODEL = m; break; } }
  }
  if (!r.ok) { const err = await r.text(); console.error("gemini", r.status, err); return { error: `Gemini ${r.status} ${MODEL}`, reply: "", need_owner: true, owner_question: text, show_codes: [], booking_ready: null, chalets }; }
  const out = await r.json();
  let res: any = {};
  try { res = JSON.parse(out.candidates?.[0]?.content?.parts?.[0]?.text || "{}"); } catch { res = { need_owner: true, owner_question: text }; }
  return { ...res, chalets };
}

// ---------- رسالة عميل ----------
async function onMessage(phone: string, name: string, text: string) {
  await log(phone, "customer", text);
  const res = await think(phone, name, text);
  if (!res) return; // المساعد متوقف
  const fallback = "تمام، هتأكد من المعلومة دي وأرجعلك في أقرب وقت.";
  const reply = (res.reply || (res.need_owner ? fallback : "")).trim();
  if (reply) { await sendText(phone, reply); await log(phone, "bot", reply); }
  for (const code of (res.show_codes || []).slice(0, 3)) {
    const c = res.chalets.find((x: any) => String(x.code) === String(code));
    if (!c) continue;
    const price = c.type === "إيجار" ? (c.price_night ? `${c.price_night} جنيه في الليلة` : "") : (c.price_total ? `${c.price_total} جنيه` : "");
    const cap = [`${c.title} — ${c.village}`, `كود ${c.code}`, price, c.link].filter(Boolean).join("\n");
    if (c._img) await sendImage(phone, c._img, cap); else await sendText(phone, cap);
    await log(phone, "bot", `[شاليه ${c.code}]`);
  }
  if (res.need_owner) {
    await db.from("bot_questions").insert({ wa_phone: phone, customer_name: name || null, question: res.owner_question || text });
    await notifyOwner(`سؤال من عميل مستني ردك (${name || phone}):\n${res.owner_question || text}\nرد عليه من لوحة التحكم ← مساعد واتساب`);
  }
  if (res.booking_ready) {
    await notifyOwner(`عميل جاهز يحجز (${name || phone} — ${phone}):\n${typeof res.booking_ready === "string" ? res.booking_ready : JSON.stringify(res.booking_ready)}`);
  }
}

// ---------- أدوات لوحة التحكم (للأدمن بس) ----------
async function isAdmin(req: Request) {
  const user = createClient(env("SUPABASE_URL"), env("SUPABASE_ANON_KEY"), { global: { headers: { Authorization: req.headers.get("Authorization") || "" } } });
  const { data } = await user.rpc("is_admin");
  return !!data;
}
// تجربة المساعد من لوحة التحكم من غير واتساب
async function testChat(req: Request, text: string, history: { role: string; body: string }[]) {
  if (!(await isAdmin(req))) return json({ error: "not admin" }, 403);
  const res: any = await think("test", "محارب (تجربة)", text, (history || []).slice(-12));
  const cards = (res.show_codes || []).slice(0, 3).map((code: string) => res.chalets.find((x: any) => String(x.code) === String(code))).filter(Boolean)
    .map((c: any) => ({ code: c.code, title: c.title, village: c.village, img: c._img, link: c.link, price: c.type === "إيجار" ? c.price_night : c.price_total, type: c.type }));
  return json({ error: res.error || null, reply: res.reply || "", cards, need_owner: !!res.need_owner, owner_question: res.owner_question || "", booking_ready: res.booking_ready || null });
}
async function ownerReply(req: Request, id: number) {
  if (!(await isAdmin(req))) return json({ error: "not admin" }, 403);
  const { data: q } = await db.from("bot_questions").select("*").eq("id", id).single();
  if (!q?.answer) return json({ error: "no answer" }, 400);
  const sent = await sendText(q.wa_phone, q.answer);
  if (sent) await log(q.wa_phone, "owner", q.answer);
  return json({ sent });
}

// التأكد إن الرسالة جاية من ميتا فعلًا
async function signed(req: Request, raw: string) {
  const secret = env("WA_APP_SECRET");
  const sig = req.headers.get("x-hub-signature-256") || "";
  if (!secret || !sig.startsWith("sha256=")) return false;
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const mac = new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(raw)));
  const hex = [...mac].map((b) => b.toString(16).padStart(2, "0")).join("");
  return hex === sig.slice(7);
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  const url = new URL(req.url);
  if (req.method === "GET") { // تأكيد الـ webhook من ميتا
    const ok = url.searchParams.get("hub.mode") === "subscribe" && url.searchParams.get("hub.verify_token") === env("WA_VERIFY_TOKEN");
    return new Response(ok ? url.searchParams.get("hub.challenge") : "forbidden", { status: ok ? 200 : 403 });
  }
  const raw = await req.text();
  let body: any = {};
  try { body = JSON.parse(raw); } catch { /* */ }
  if (body.action === "owner_reply") return ownerReply(req, Number(body.id));
  if (body.action === "test") return testChat(req, String(body.text || ""), body.history);
  if (!(await signed(req, raw))) return new Response("bad signature", { status: 401 });
  const value = body?.entry?.[0]?.changes?.[0]?.value;
  const msg = value?.messages?.[0];
  if (msg?.type === "text") {
    const name = value?.contacts?.[0]?.profile?.name || "";
    try { await onMessage(msg.from, name, msg.text.body); } catch (e) { console.error(e); }
  }
  return json({ ok: true });
});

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
let WEEKEND: number[] = [4, 5];
// إجمالي الإيجار بالظبط: ليالي الويك إند بسعر الويك إند
function stayTotal(c: any, nights: string[]) {
  return nights.reduce((t, n) => t + (WEEKEND.includes(new Date(n + "T12:00:00Z").getUTCDay()) && c.weekend_price ? c.weekend_price : c.price_night || 0), 0);
}
function stayLine(c: any, nights: string[]) {
  const w = nights.filter((n) => WEEKEND.includes(new Date(n + "T12:00:00Z").getUTCDay())).length;
  const p = `سعر الليلة ${c.price_night} جنيه${c.weekend_price && c.weekend_price !== c.price_night ? ` (والويك إند ${c.weekend_price})` : ""}`;
  return `${c.title} – ${c.village}، ${p}${nights.length ? `، وإجمالي ${nights.length} ${nights.length === 1 ? "ليلة" : nights.length === 2 ? "ليلتين" : "ليالي"}${w && c.weekend_price ? ` منهم ${w} ويك إند` : ""}: ${stayTotal(c, nights)} جنيه` : ""}.`;
}
const UNIT: Record<number, string> = { 0: "استوديو", 1: "غرفة", 2: "غرفتين", 3: "٣ غرف", 4: "٤ غرف" };
async function siteData() {
  const today = new Date().toISOString().slice(0, 10);
  const until = new Date(Date.now() + 120 * 864e5).toISOString().slice(0, 10);
  const [{ data: ch }, { data: bl }, { data: ans }, { data: cfg }] = await Promise.all([
    db.from("chalets").select("id, code, title, offer_type, rooms, bathrooms, area_m2, floor, view, max_guests, price_night, weekend_price, price_week, price_total, down_payment, installment_period, description, cover_image, status, village_id, villages(name, map_url)").eq("is_visible", true),
    db.from("blocked_dates").select("chalet_id, day").gte("day", today).lte("day", until),
    db.from("bot_answers").select("question, answer").order("sort_order"),
    db.from("bot_config").select("*").eq("id", 1).single(),
  ]);
  const { data: ss } = await db.from("site_settings").select("theme").limit(1).maybeSingle();
  WEEKEND = (ss as any)?.theme?.rules?.weekend || [4, 5];
  const busy: Record<string, string[]> = {};
  (bl || []).forEach((b) => (busy[b.chalet_id] ||= []).push(b.day));
  const chalets = (ch || []).map((c: any) => ({
    code: c.code, village: c.villages?.name, village_location: c.villages?.map_url || null, _vid: c.village_id, title: c.title, unit: UNIT[c.rooms] ?? `${c.rooms} غرف`, type: c.offer_type === "rent" ? "إيجار" : "بيع",
    rooms: c.rooms, bathrooms: c.bathrooms, area_m2: c.area_m2, floor: c.floor, view: c.view, max_guests: c.max_guests,
    price_night: c.price_night, weekend_price: c.weekend_price, price_week: c.price_week,
    price_total: c.price_total, down_payment: c.down_payment, installment_period: c.installment_period,
    status: c.status, about: (c.description || "").slice(0, 300), booked_days: busy[c.id] || [],
    link: `${SITE}chalet.html?id=${c.id}`, _img: abs(c.cover_image), _id: c.id,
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
async function think(phone: string, name: string, text: string, test?: { role: string; body: string }[], known = "") {
  const { chalets, answers, cfg, today } = await siteData();
  if (!cfg?.enabled && !test) return null;
  let hist: any[] = test || [];
  if (!test) { const { data } = await db.from("bot_messages").select("role, body").eq("wa_phone", phone).order("created_at", { ascending: false }).limit(12); hist = (data || []).reverse(); }
  const history = hist.map((m) => `${m.role === "customer" ? "العميل" : "المساعد"}: ${m.body}`).join("\n");
  const sys = `إنت "${cfg.assistant_name}" على واتساب عقار محارب في راس سدر. بترد بالمصري، باحترام واختصار، من غير إيموجي.
النهارده ${today}. اسم العميل على واتساب: ${name || "مش معروف"}.${known ? `
ده عميل قديم اتعامل معانا قبل كده واسمه ${known}: في أول رسالة رحّب بيه باسمه (زي "أهلًا تاني يا ${known}، نورتنا") قبل رسالة الترحيب.` : ""}
عرّف نفسك إنك المساعد لو اتسألت، وما تقولش إنك محارب.
حدودك: ${cfg.rules}

امشي بالخطوات دي بالترتيب، وما تقفزش خطوة:
١. أول رسالة في المحادثة: رد برسالة الترحيب دي زي ما هي بالظبط: "${cfg.greeting}"${cfg.ask_type_msg ? ` وبعدها: "${cfg.ask_type_msg}"` : ""}. ما تبعتش أي شاليه.
٢. لو اختار 1 أو قال إيجار: ابعتله الرسالة دي زي ما هي: "${cfg.rent_ask_msg}"
   لو اختار 2 أو قال شراء: ابعتله الرسالة دي زي ما هي: "${cfg.sale_ask_msg}"
   لو اختار 3 أو قال عنده شاليه عايز يبيعه أو يعرضه: ابعتله الرسالة دي زي ما هي: "${cfg.offer_ask_msg}"
   لو العميل كان باعت التفاصيل أصلًا، اعتبر الخطوة دي اتعملت.
٣. لو التفاصيل لسه ناقصة حاجة مهمة (في الإيجار: التواريخ وعدد الغرف، في الشراء: عدد الغرف)، اسأل عن الناقص بس.
٤. إيجار أو شراء، لما التفاصيل تكمل: اختار شاليه واحد بس هو الأنسب من نفس النوع (إيجار أو بيع)، وحط كوده في show_codes. لازم يكون:
   - نفس عدد الغرف اللي طلبه بالظبط (ما تبعتش غرفة لحد طالب غرفتين ولا العكس، ولا فيلا ولا استوديو إلا لو طلبه).
   - في الإيجار: متاح في كل الليالي (مفيش يوم من أيام إقامته في booked_days، وليلة الخروج مش بتتحسب)، ويساع عدد الأفراد.
   - في الشراء: في حدود ميزانيته لو قالها.
   - في القرية اللي طلبها لو حدد قرية.
   اكتب في الرد جملة قصيرة عنه وسعره (وفي الإيجار إجمالي الليالي)، والسيستم هيبعت صورته ولينكه، فما تكتبش لينكات.
٥. لو قال مش عاجبني أو عايز غيره: ابعت شاليه واحد تاني بنفس الشروط، ما يكونش اتبعتله قبل كده (الشاليهات اللي اتبعتت مكتوبة في المحادثة كده: [شاليه الكود]).
٦. لو رفض شاليهين، أو طلب يشوف كل المتاح: ما تبعتش شاليه تالت. حط send_list بعدد الغرف والقرية والنوع، وقوله إنك بعتله لينك فيه كل الشاليهات اللي بنفس عدد الغرف يختار منها براحته.
٧. لو سأل على شاليه معيّن (بالكود أو من لينك أو من الكتالوج) وطلع محجوز في تواريخه: ابدأ الرد بالرسالة دي زي ما هي: "${cfg.unavailable_msg}" وبعدها اعرض شاليه بديل واحد بنفس عدد الغرف متاح في التواريخ دي.
٨. لو مفيش ولا شاليه مناسب خالص: قوله بصراحة إن مفيش، واقترح يغيّر التاريخ أو إن محارب يكلمه.
٩. لما يختار شاليه للإيجار ويقول عايز يحجز أو يأكد: حط want_confirm=true (السيستم هيبعتله رسالة تأكيد الحجز والتعليمات لوحده، فما تكتبهمش)، واكتب في reply جملة قصيرة زي "تمام، دي خطوات تأكيد الحجز:"، وحط booking_ready: {"code":"","check_in":"YYYY-MM-DD","check_out":"YYYY-MM-DD","guests":عدد}.
   ما تقولش أبدًا إن الحجز اتأكد. التأكيد بيبقى من محارب بعد ما يراجع التحويل.
١٠. عرض شاليه للبيع (اختيار 3): لما صاحب الشاليه يبعت التفاصيل، رد: "وصلت التفاصيل، محارب هيراجعها ويكلمك قريب." وحط owner_lead فيه ملخص التفاصيل كلها.
لو سأل عن اللوكيشن أو العنوان أو إزاي يوصل: رد بالشكل ده بالظبط (ده الاستثناء الوحيد اللي تكتب فيه لينك): "ده لوكيشن القرية عشان توصل بسهولة:\n(village_location بتاع القرية)\nولو احتجت أي مساعدة في الطريق كلمني."
أي سؤال تاني: جاوب من البيانات اللي تحت بس. لو المعلومة مش موجودة ما تخمّنش: قول للعميل إنك هتتأكد وترجعله، وحط need_owner=true واكتب السؤال في owner_question.

ردود محارب على الأسئلة المتكررة: ${JSON.stringify(answers)}
لو العميل طلب يكلم محارب أو حد بني آدم: حط talk_to_owner=true وقوله إن محارب هيكلمه في أقرب وقت.
الشاليهات: ${JSON.stringify(chalets.map(({ _img, _vid, _id, ...c }) => c))}
اكتب بالعربي بس. الاستوديو مش غرفة: rooms=0 يعني استوديو، rooms=1 يعني غرفة وريسبشن.
رجّع JSON بس بالشكل ده: {"reply":"","show_codes":[],"rooms_wanted":null,"stay":null,"send_list":null,"want_confirm":false,"talk_to_owner":false,"owner_lead":"","need_owner":false,"owner_question":"","booking_ready":null}
rooms_wanted: عدد الغرف اللي العميل طلبه (رقم) أول ما يقوله، وكرره في كل رد بعدها. stay: {"check_in":"YYYY-MM-DD","check_out":"YYYY-MM-DD","guests":عدد الأفراد} أول ما تعرفهم، وكرره في كل رد بعدها.
send_list لما تستخدمها شكلها: {"rooms":2,"village":"اسم القرية","type":"إيجار"}`;
  const payload = JSON.stringify({
    systemInstruction: { parts: [{ text: sys }] },
    contents: [{ role: "user", parts: [{ text: `${history ? "المحادثة لحد دلوقتي:\n" + history + "\n\n" : ""}رسالة العميل الجديدة: ${text}` }] }],
    generationConfig: { responseMimeType: "application/json", temperature: 0.3 },
  });
  const call = (m: string) => fetch(`https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent?key=${env("GEMINI_KEY")}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: payload });
  let r = await call(MODEL || env("GEMINI_MODEL") || "gemini-3.5-flash-lite");
  for (let i = 0; i < 2 && r.status >= 500; i++) { await new Promise((ok) => setTimeout(ok, 1200 * (i + 1))); r = await call(MODEL || env("GEMINI_MODEL") || "gemini-3.5-flash-lite"); }
  if (!r.ok && (r.status === 404 || r.status === 429 || r.status >= 500)) {
    for (const m of await candidates()) { r = await call(m); if (r.ok) { MODEL = m; break; } }
  }
  if (!r.ok) { const err = await r.text(); console.error("gemini", r.status, err); return { error: `Gemini ${r.status} ${MODEL}`, reply: "", need_owner: true, owner_question: text, show_codes: [], booking_ready: null, chalets, cfg }; }
  const out = await r.json();
  let res: any = {};
  try { res = JSON.parse(out.candidates?.[0]?.content?.parts?.[0]?.text || "{}"); } catch { res = { need_owner: true, owner_question: text }; }
  // تأمين: ما يتبعتش غير شاليه بنفس عدد الغرف، متاح في كل الليالي، ويساع الأفراد، وما اتبعتش قبل كده
  const shown = new Set([...history.matchAll(/\[شاليه ([^\]]+)\]/g)].map((m) => m[1]));
  const want = res.rooms_wanted;
  const st = res.stay || {};
  const nights: string[] = [];
  if (st.check_in && st.check_out) for (let d = new Date(st.check_in); d < new Date(st.check_out) && nights.length < 60; d = new Date(d.getTime() + 864e5)) nights.push(d.toISOString().slice(0, 10));
  const fits = (c: any) => (want === null || want === undefined || Number(c.rooms) === Number(want)) && !shown.has(String(c.code))
    && (!nights.length || c.type === "إيجار") && !nights.some((n) => c.booked_days.includes(n)) && (!st.guests || !c.max_guests || c.max_guests >= Number(st.guests));
  const asked = (res.show_codes || []).length > 0;
  res.show_codes = (res.show_codes || []).map(String).filter((code: string) => { const c = chalets.find((x) => String(x.code) === code); return c && fits(c); });
  if (asked && !res.show_codes.length) {
    const alt = chalets.find((c) => fits(c) && (!res.send_list));
    if (alt) res.show_codes = [String(alt.code)];
    else {
      res.reply = `للأسف مفيش شاليه ${UNIT[Number(want)] ?? ""}${shown.size ? " تاني" : ""} متاح في التواريخ دي. تحب نشوف تاريخ تاني، ولا محارب يكلمك بنفسه يشوفلك حل؟`.replace("  ", " ");
      res.send_list = null;
    }
  }
  if (res.show_codes?.length && nights.length) {
    const c = chalets.find((x) => String(x.code) === String(res.show_codes[0]));
    const pre = cfg.unavailable_msg && String(res.reply || "").includes(String(cfg.unavailable_msg).slice(0, 20)) ? cfg.unavailable_msg + "\n\n" : "";
    if (c && c.type === "إيجار" && c.price_night) res.reply = pre + `${shown.size ? "ده شاليه تاني متاح في التواريخ دي:" : "لقيتلك الشاليه ده متاح في التواريخ دي:"}\n${stayLine(c, nights)}`;
  }
  res.reply = String(res.reply || "").replace(/[\u0E00-\u0E7F\u4E00-\u9FFF]+/g, "");
  return { ...res, chalets, cfg };
}

// لينك صفحة النتايج بنفس عدد الغرف (والقرية لو محددة)
function listLink(chalets: any[], sl: any) {
  if (!sl) return "";
  const v = chalets.find((c) => sl.village && c.village === sl.village)?._vid || chalets.find((c) => String(c.rooms) === String(sl.rooms))?._vid || chalets[0]?._vid;
  const q = new URLSearchParams({ v, o: sl.type === "بيع" ? "sale" : "rent" });
  if (sl.rooms !== undefined && sl.rooms !== null && sl.rooms !== "") q.set("r", String(sl.rooms));
  return `${SITE}results.html?${q}`;
}

// ---------- رسالة عميل ----------
const waTo = (p: string) => { const d = String(p || "").replace(/\D/g, ""); return d.startsWith("0") ? "2" + d : d; };
const last10 = (p: string) => String(p || "").replace(/\D/g, "").slice(-10);
const fill = (t: string, v: Record<string, string>) => Object.entries(v).reduce((a, [k, x]) => a.split(`{${k}}`).join(x), t);
const dmy = (d: string) => { const [y, m, dd] = String(d).split("-"); return `${Number(dd)}/${Number(m)}`; };
const nightsOf = (a: string, b: string) => Math.round((new Date(b).getTime() - new Date(a).getTime()) / 864e5);

// صورة أو ملف (إيصال، بطاقة، صور شاليه): ما بتروحش للذكاء الاصطناعي، بتوصل لمحارب بس
async function onMedia(phone: string, name: string, kind: string) {
  const { data: cfg } = await db.from("bot_config").select("enabled").eq("id", 1).single();
  if (!cfg?.enabled) return;
  await log(phone, "customer", `[${kind}]`);
  if (await paused(phone)) return;
  const msg = "وصلت، محارب هيراجعها ويرد عليك في أقرب وقت.";
  await sendText(phone, msg); await log(phone, "bot", msg);
  await notifyOwner(`${name || phone} بعت ${kind} على واتساب (ممكن إيصال تحويل أو بطاقة أو صور شاليه). راجعها من واتساب.`);
}

// المساعد بيسكت في المحادثة 12 ساعة لما محارب يرد بنفسه أو العميل يطلبه
async function paused(phone: string) {
  const { data } = await db.from("bot_pause").select("until").eq("wa_phone", phone).maybeSingle();
  return !!data && new Date(data.until).getTime() > Date.now();
}
const pause = (phone: string, hours = 12) => db.from("bot_pause").upsert({ wa_phone: phone, until: new Date(Date.now() + hours * 3600e3).toISOString() });
async function knownName(phone: string) {
  const { data } = await db.from("booking_requests").select("name, phone").eq("status", "accepted").order("created_at", { ascending: false }).limit(500);
  const b = (data || []).find((x) => last10(x.phone) === last10(phone));
  return b ? String(b.name).split(" ")[0] : "";
}
// الإجمالي والديبوزيت (أغلى ليلة) لرسالة التأكيد
function depositLine(chalets: any[], bk: any) {
  if (!bk || typeof bk !== "object" || !bk.code || !bk.check_in || !bk.check_out) return "";
  const c = chalets.find((x) => String(x.code) === String(bk.code));
  if (!c?.price_night) return "";
  const nights: string[] = [];
  for (let d = new Date(bk.check_in); d < new Date(bk.check_out) && nights.length < 60; d = new Date(d.getTime() + 864e5)) nights.push(d.toISOString().slice(0, 10));
  if (!nights.length) return "";
  const dep = Math.max(...nights.map((n) => (WEEKEND.includes(new Date(n + "T12:00:00Z").getUTCDay()) && c.weekend_price ? c.weekend_price : c.price_night)));
  return `إجمالي الحجز: ${stayTotal(c, nights)} جنيه (${nights.length} ${nights.length === 1 ? "ليلة" : nights.length === 2 ? "ليلتين" : "ليالي"})\nالديبوزيت المطلوب تحويله: ${dep} جنيه`;
}

// فويس: المساعد مش بيسمع، بيبلّغ محارب ويطلب كتابة
async function onVoice(phone: string, name: string) {
  const { data: cfg } = await db.from("bot_config").select("enabled, voice_msg").eq("id", 1).single();
  if (!cfg?.enabled) return;
  await log(phone, "customer", "[فويس]");
  if (await paused(phone)) return;
  await sendText(phone, cfg.voice_msg); await log(phone, "bot", cfg.voice_msg);
  await notifyOwner(`${name || phone} بعت فويس على واتساب، اسمعه ورد عليه.`);
}

// رسالة التقييم: لو العميل بعت أي حاجة يوم مغادرته، وما اتبعتلوش قبل كده
async function maybeReview(phone: string, cfg: any) {
  const today = new Date(Date.now() + 2 * 3600e3).toISOString().slice(0, 10);
  const { data: bk } = await db.from("booking_requests").select("id, phone, chalet_id").eq("status", "accepted").eq("check_out", today);
  const b = (bk || []).find((x) => last10(x.phone) === last10(phone));
  if (!b) return;
  const { count } = await db.from("bot_messages").select("id", { count: "exact", head: true }).eq("wa_phone", phone).eq("body", "[رسالة التقييم]").gte("created_at", today);
  if (count) return;
  await sendText(phone, fill(cfg.review_msg, { "اللينك": `${SITE}index.html?chalet=${b.chalet_id}#review` }));
  await log(phone, "bot", "[رسالة التقييم]");
}

async function onMessage(phone: string, name: string, text: string) {
  await log(phone, "customer", text);
  if (await paused(phone)) return; // محارب ماسك المحادثة
  const { count: prior } = await db.from("bot_messages").select("id", { count: "exact", head: true }).eq("wa_phone", phone).eq("role", "bot");
  const res = await think(phone, name, text, undefined, prior ? "" : await knownName(phone));
  if (!res) return; // المساعد متوقف
  const fallback = "تمام، هتأكد من المعلومة دي وأرجعلك في أقرب وقت.";
  const reply = (res.reply || (res.need_owner ? fallback : "")).trim();
  if (reply) { await sendText(phone, reply); await log(phone, "bot", reply); }
  const ll = listLink(res.chalets, res.send_list);
  if (ll) { await sendText(phone, ll); await log(phone, "bot", "[لينك الشاليهات]"); }
  for (const code of (res.show_codes || []).slice(0, 1)) {
    const c = res.chalets.find((x: any) => String(x.code) === String(code));
    if (!c) continue;
    const price = c.type === "إيجار" ? (c.price_night ? `${c.price_night} جنيه في الليلة` : "") : (c.price_total ? `${c.price_total} جنيه` : "");
    const cap = [`${c.title} — ${c.village}`, `كود ${c.code}`, price, c.link].filter(Boolean).join("\n");
    if (c._img) await sendImage(phone, c._img, cap); else await sendText(phone, cap);
    await log(phone, "bot", `[شاليه ${c.code}]`);
  }
  if (res.want_confirm) {
    const dl = depositLine(res.chalets, res.booking_ready);
    const cm = dl ? `${dl}\n\n${res.cfg.confirm_msg}` : res.cfg.confirm_msg;
    await sendText(phone, cm); await log(phone, "bot", cm);
    const rules = `${res.cfg.house_rules_msg}\n\nتحويل الديبوزيت معناه إنك موافق على التعليمات دي.`;
    await sendText(phone, rules); await log(phone, "bot", "[التعليمات]");
  }
  const bk = res.booking_ready;
  if (bk && typeof bk === "object" && bk.code && bk.check_in && bk.check_out) {
    const c = res.chalets.find((x: any) => String(x.code) === String(bk.code));
    if (c) {
      const { data: exist } = await db.from("booking_requests").select("id").eq("chalet_id", c._id).eq("check_in", bk.check_in).eq("status", "pending").ilike("notes", `%${phone}%`).limit(1);
      if (!exist?.length) await db.from("booking_requests").insert({ chalet_id: c._id, kind: "rent", name: (name || "عميل واتساب").slice(0, 80).padEnd(2, "."), phone: "+" + phone, check_in: bk.check_in, check_out: bk.check_out, guests: Math.min(30, Math.max(1, Number(bk.guests) || 1)), notes: `من مساعد واتساب ${phone}`, status: "pending" });
    }
  }
  if (res.talk_to_owner) { await pause(phone); await notifyOwner(`${name || phone} (${phone}) عايز يكلمك إنت. المساعد وقف في المحادثة دي 12 ساعة.`); }
  if (res.owner_lead) await notifyOwner(`عرض شاليه للبيع من ${name || phone} (${phone}):\n${res.owner_lead}`);
  await maybeReview(phone, res.cfg);
  if (res.need_owner) {
    await db.from("bot_questions").insert({ wa_phone: phone, customer_name: name || null, question: res.owner_question || text });
    await notifyOwner(`سؤال من عميل مستني ردك (${name || phone}):\n${res.owner_question || text}\nرد عليه من لوحة التحكم ← مساعد واتساب`);
  }
  if (res.booking_ready) {
    await notifyOwner(`عميل جاهز يحجز (${name || phone} — ${phone}):\n${typeof res.booking_ready === "string" ? res.booking_ready : JSON.stringify(res.booking_ready)}`);
  }
}

// ---------- المتابعة (بتشتغل كل نص ساعة من pg_cron) ----------
// لو المساعد بعت شاليه والعميل ما ردش 3 ساعات: رسالة متابعة واحدة، مش بليل، وجوه الـ 24 ساعة المجانية
async function followups(token: string) {
  const { data: sec } = await db.from("bot_cron").select("token").eq("id", 1).maybeSingle();
  if (!sec?.token || token !== sec.token) return json({ error: "forbidden" }, 403);
  const { data: cfg } = await db.from("bot_config").select("enabled, followup_msg").eq("id", 1).single();
  const hour = (new Date().getUTCHours() + 2) % 24; // القاهرة
  if (!cfg?.enabled || !cfg.followup_msg || hour < 10 || hour >= 22) return json({ sent: 0 });
  const since = new Date(Date.now() - 23 * 3600e3).toISOString();
  const { data: rows } = await db.from("bot_messages").select("wa_phone, role, body, created_at").gte("created_at", since).neq("wa_phone", "test").order("created_at", { ascending: false }).limit(2000);
  const by: Record<string, any[]> = {};
  (rows || []).forEach((m) => (by[m.wa_phone] ||= []).push(m));
  let sent = 0;
  for (const [phone, ms] of Object.entries(by)) {
    const last = ms[0];
    if (last.role !== "bot" || !String(last.body).startsWith("[شاليه")) continue;
    if (Date.now() - new Date(last.created_at).getTime() < 3 * 3600e3) continue;
    if (ms.some((m) => m.body === "[متابعة]")) continue;
    if (!ms.some((m) => m.role === "customer")) continue;
    if (await paused(phone)) continue; // لازم العميل يكون كاتب جوه الـ 24 ساعة
    if (await sendText(phone, cfg.followup_msg)) { await log(phone, "bot", "[متابعة]"); sent++; }
  }
  return json({ sent });
}

// ملخص يومي لمحارب الساعة 11 بليل
async function daily(token: string) {
  const { data: sec } = await db.from("bot_cron").select("token").eq("id", 1).maybeSingle();
  if (!sec?.token || token !== sec.token) return json({ error: "forbidden" }, 403);
  const { data: cfg } = await db.from("bot_config").select("enabled").eq("id", 1).single();
  if (!cfg?.enabled) return json({ sent: false });
  const since = new Date(Date.now() - 24 * 3600e3).toISOString();
  const [{ data: ms }, { count: reqs }, { count: qs }] = await Promise.all([
    db.from("bot_messages").select("wa_phone").eq("role", "customer").gte("created_at", since).neq("wa_phone", "test").limit(5000),
    db.from("booking_requests").select("id", { count: "exact", head: true }).eq("status", "pending"),
    db.from("bot_questions").select("id", { count: "exact", head: true }).eq("status", "pending"),
  ]);
  const people = new Set((ms || []).map((m) => m.wa_phone)).size;
  await notifyOwner(`ملخص النهارده من مساعد واتساب:\n- ${people} عميل كلموا\n- ${reqs || 0} طلب حجز مستنيك\n- ${qs || 0} سؤال مستني ردك`);
  return json({ sent: true });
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
  const cards = (res.show_codes || []).slice(0, 1).map((code: string) => res.chalets.find((x: any) => String(x.code) === String(code))).filter(Boolean)
    .map((c: any) => ({ code: c.code, title: c.title, village: c.village, img: c._img, link: c.link, price: c.type === "إيجار" ? c.price_night : c.price_total, type: c.type }));
  const dl = depositLine(res.chalets || [], res.booking_ready);
  return json({ extra: res.want_confirm ? [dl ? `${dl}\n\n${res.cfg.confirm_msg}` : res.cfg.confirm_msg, `${res.cfg.house_rules_msg}\n\nتحويل الديبوزيت معناه إنك موافق على التعليمات دي.`] : [], lead: res.owner_lead || "", error: res.error || null, list: listLink(res.chalets || [], res.send_list), reply: res.reply || "", cards, need_owner: !!res.need_owner, owner_question: res.owner_question || "", booking_ready: res.booking_ready || null });
}
// رسالة "تم الحجز" بعد ما محارب يقبل الطلب من لوحة التحكم
async function bookedMsg(req: Request, id: number) {
  if (!(await isAdmin(req))) return json({ error: "not admin" }, 403);
  const [{ data: r }, { data: cfg }] = await Promise.all([
    db.from("booking_requests").select("*, chalets(id, code, title, villages(name, map_url))").eq("id", id).single(),
    db.from("bot_config").select("*").eq("id", 1).single(),
  ]);
  if (!r || !cfg?.enabled || r.kind !== "rent") return json({ sent: false });
  const ch: any = r.chalets || {};
  const text = fill(cfg.booked_msg, {
    "الشاليه": `${ch.title} – ${ch.villages?.name || ""} (كود ${ch.code})`,
    "الوصول": dmy(r.check_in), "المغادرة": dmy(r.check_out), "الليالي": String(nightsOf(r.check_in, r.check_out)),
    "اللينك": `${SITE}chalet.html?id=${ch.id}`,
    "اللوكيشن": ch.villages?.map_url || `${SITE}chalet.html?id=${ch.id}`,
  });
  const to = waTo(r.phone);
  const sent = await sendText(to, text);
  if (sent) await log(to, "owner", text);
  return json({ sent });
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
  if (body.action === "booked") return bookedMsg(req, Number(body.id));
  if (body.action === "daily") return daily(String(body.token || ""));
  if (body.action === "followups") return followups(String(body.token || ""));
  if (body.action === "test") return testChat(req, String(body.text || ""), body.history);
  if (!(await signed(req, raw))) return new Response("bad signature", { status: 401 });
  const value = body?.entry?.[0]?.changes?.[0]?.value;
  for (const e of value?.message_echoes || []) { // محارب رد بنفسه من تطبيق واتساب بيزنس
    if (e?.to) { await pause(e.to); await log(e.to, "owner", e?.text?.body || "[رد محارب]"); }
  }
  const msg = value?.messages?.[0];
  const name = value?.contacts?.[0]?.profile?.name || "";
  try {
    if (msg?.type === "text") await onMessage(msg.from, name, msg.text.body);
    else if (msg?.type === "audio") await onVoice(msg.from, name);
    else if (msg && ["image", "document", "video"].includes(msg.type)) await onMedia(msg.from, name, msg.type === "image" ? "صورة" : msg.type === "video" ? "فيديو" : "ملف");
  } catch (e) { console.error(e); }
  return json({ ok: true });
});

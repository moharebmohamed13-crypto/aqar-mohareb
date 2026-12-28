// لينك الحجز اللي جوه رسالة العميل. صفحة واحدة:
// العميل (?k=): جملة انتظار ← اسم ورقم ← تم
// محارب (?o= اللينك الخاص اللي بيوصله في تنبيه الواتساب، من غير دخول): «متاح / مش متاح» ← الرد ومعاه بيانات التحويل ← «العربون وصل»
import { idsLine, NO_IDS, chaletLines, commBox, commHint, ownerText, ownerMsgBox, askOwner, askedAt, arbBox, priceBox, ownerForm, contactUrl } from './comm.js?v=19';
import { enMsgs, langPick } from './msg.js?v=1';
import { sb, esc, num, money, icon, waLink, T, EN, tr, L, thumb } from './lib.js?v=40';
import { $, bar, footer, fmtDay, nightsBetween, payRowsHtml } from './ui.js?v=82';
import { SUPABASE_URL, SUPABASE_KEY } from './config.js?v=19';
import { me, saveMe, addReq } from './guest.js?v=20';

document.body.classList.add('lux');
const page = $('#page');
const qs = new URLSearchParams(location.search);
let k = qs.get('k') || '';
const own = qs.get('o') || ''; // رقم سري لكل استفسار، بيتبعت لمحارب بس
const s = await bar({ back: 'index.html', title: tr('حجزك', 'Your booking') });
footer(s);
document.title = `${tr('حجزك', 'Your booking')} | ${tr('عقار مُحارب', 'Aqar Mohareb')}`;

let q = null; let paid = false; let cancelled = false; let taken = false;
// «١:٥٨ بالليل» بدل «١:٥٨ ص»
const till = () => { const d = new Date(q.hold_until); const o = { timeZone: 'Africa/Cairo', hour: 'numeric', minute: '2-digit' };
  if (EN) return d.toLocaleTimeString('en-GB', { ...o, hour12: true });
  const h = Number(d.toLocaleTimeString('en-GB', { timeZone: 'Africa/Cairo', hour: '2-digit', hour12: false }).slice(0, 2)) % 24;
  return `${d.toLocaleTimeString('ar-EG', { ...o, hour12: true }).replace(/\s*[صم]\s*$/, '')} ${h < 5 || h >= 18 ? 'بالليل' : h < 12 ? 'الصبح' : h < 16 ? 'الظهر' : 'العصر'}`; };
// العميل فتح لينك قديم وعنده طلب أحدث من نفس الموبايل
const newest = () => { try { const v = Object.values(JSON.parse(localStorage.getItem('aqar-ask-links')) || {}); const last = v[v.length - 1]; return last && last !== k && v.includes(k) ? `<a class="btn btn-dark btn-block" href="b?k=${encodeURIComponent(last)}">${tr('افتح آخر طلب ليك', 'Open your latest request')}</a>` : ''; } catch { return ''; } };
const again = () => `chalet.html?id=${encodeURIComponent(q.chalet.id)}&from=${q.check_in}&to=${q.check_out}&g=${q.guests || 2}&book=1`;
const nightsW = (n) => tr(n === 1 ? 'ليلة' : n === 2 ? 'ليلتين' : `${num(n)} ليالي`, `${n} ${n === 1 ? 'night' : 'nights'}`);
const wa = (text, label, cls = 'btn-dark') => `<a class="btn ${cls} btn-block" target="_blank" rel="noopener" href="${waLink(s, text)}">${icon('whatsapp')} ${label}</a>`;
const others = () => `<a class="btn btn-soft btn-block" href="index.html#list">${tr('شوف شاليهات تانية', 'See other chalets')}</a>`;
const box = (h, p, extra = '') => { page.innerHTML = `<div class="wrap bk"><h1>${h}</h1>${p ? `<p class="bk-p">${p}</p>` : ''}${extra}</div>`; };
// «الخميس ٢٤ ديسمبر (شهر ١٢)»
const fullDay = (s0) => { const [y, m, d] = s0.split('-').map(Number); const wd = new Date(y, m - 1, d).toLocaleDateString(EN ? 'en-GB' : 'ar-EG', { weekday: 'long' }); return EN ? `${wd} ${fmtDay(s0)} ${y}` : `${wd} ${fmtDay(s0)} (شهر ${num(m)})`; };
const sumHtml = () => { const c = q.chalet; const n = nightsBetween(q.check_in, q.check_out);
  const rows = [[tr('تاريخ الاستلام', 'Check-in'), fullDay(q.check_in)], [tr('تاريخ المغادرة', 'Check-out'), fullDay(q.check_out)], [tr('عدد الليالي', 'Nights'), num(n)], [tr('عدد الأيام', 'Days'), num(n + 1)], ...(q.guests ? [[tr('عدد الأفراد', 'Guests'), num(q.guests)]] : [])];
  return `<div class="bk-sum"><div class="sum"><img src="${esc(thumb(c.cover_image))}" alt=""><div><b>${esc(EN && !c.title_en ? c.code : L(c, 'title') || c.code)}</b><span>${tr('رقم الشاليه', 'Chalet no.')} <bdi dir="ltr">${esc(c.code)}</bdi></span></div></div><div class="rows">${rows.map(([l, v]) => `<div><span>${l}</span><b>${v}</b></div>`).join('')}</div></div>`; };
// الفلوس في ٣ سطور، والتأمين لوحده تحتهم
const payHtml = () => { const total = Number(q.total) || 0; const arb = Number(q.arboun) || 0;
  return `<div class="rows">${payRowsHtml({ nights: 1, total, arboun: arb, deposit: q.deposit })}</div>`; };

// ============ العميل ============
function draw() {
  const hi = tr(`أهلًا، بخصوص الحجز ده\n\nرقم الحجز: ${q.ref}\n${dates()}`, `Hello, about booking no. ${q.ref}`);
  if (q.state === 'waiting') return box(tr('لسه بنتأكد', 'We are checking'), tr('هنرد عليك على واتساب. لما نقولك متاح، افتح نفس اللينك وكمّل حجزك.', 'We will reply on WhatsApp. Once we say it is available, open this same link to complete your booking.'), sumHtml() + others());
  if (taken) return box(tr('الأيام دي اتحجزت', 'These dates were just booked'), tr('حد تاني حجزها. اختار أيام أو شاليه تاني.', 'Someone else booked them. Choose other dates or another chalet.'), sumHtml() + others() + wa(hi, tr('كلمنا على واتساب', 'Message us on WhatsApp')));
  if (q.state === 'expired') return box(tr('الساعة خلصت والحجز اتلغى', 'The hour ended and the hold was cancelled'), tr('لسه عايزه؟ احجزه تاني بدوسة واحدة.', 'Still want it? Book it again with one tap.'), `${sumHtml()}${btn('renew', tr('احجز تاني', 'Book again'))}${others()}`);
  if (q.state === 'closed' && cancelled) return box(tr('الحجز اتلغى', 'The booking was cancelled'), tr('لسه عايزه؟ اطلبه تاني ونتأكدلك من الأيام.', 'Still want it? Ask again and we will check the dates.'), `${sumHtml()}<a class="btn btn-dark btn-block" data-new href="${esc(again())}">${tr('احجز تاني', 'Book again')}</a>${others()}`);
  if (q.state === 'closed') return box(tr('الشاليه مش متاح في الأيام دي', 'Not available on these dates'), tr('اختار شاليه تاني، أو كلمنا على واتساب ونرشحلك.', 'Choose another chalet, or message us and we will suggest one.'), sumHtml() + newest() + others() + wa(hi, tr('كلمنا على واتساب', 'Message us on WhatsApp')));
  if (q.state === 'done') return paid
    ? box(tr('حجزك متأكد', 'Your booking is confirmed'), tr('العربون وصل. مستنينك.', 'We received your deposit. See you soon.'), sumHtml() + payHtml())
    : box(tr('حجزك اتسجل', 'Your booking is registered'), tr('فاضل العربون. كلمنا على واتساب ونبعتلك بيانات التحويل.', 'Only the deposit is left. Message us on WhatsApp for the transfer details.'), sumHtml() + payHtml() + wa(tr(`أهلًا، كمّلت حجزي\n\nرقم الحجز: ${q.ref}\n${dates()}\nالعربون: ${money(q.arboun)}\n\nابعتلي بيانات التحويل.`, `Hello, I completed booking no. ${q.ref}. Please send the deposit transfer details.`), tr('اطلب بيانات التحويل', 'Get the transfer details')));

  const lines = String(T('houseRules') || '').split('\n').map((x) => x.replace(/^[-•\s]+/, '').trim()).filter(Boolean);
  const pol = String(T('cancelPolicy') || '').trim();
  box(tr('متاح، كمّل حجزك', 'Available. Complete your booking'), tr(`الشاليه محجوزلك لمدة ساعة واحدة، وبتخلص الساعة ${till()}. أكّد قبلها عشان ما يتفتحش لغيرك.`, `The chalet is held for you for one hour, until ${till()}. Confirm before then to keep it.`), `${sumHtml()}${payHtml()}
    <form class="bk-f" novalidate>
      <label class="field">${tr('الاسم', 'Full name')}<input name="name" autocomplete="name" maxlength="80" value="${esc(me().name || '')}"></label>
      <label class="field">${tr('رقم الموبايل', 'Phone number')}<input name="phone" type="tel" inputmode="tel" autocomplete="tel" maxlength="20" dir="ltr" placeholder="01xxxxxxxxx" value="${esc(me().phone || '')}"></label>
      <p class="err" role="alert" hidden></p>
      <button class="btn btn-dark btn-block" type="submit">${tr('أكّد الحجز', 'Confirm booking')}</button>
      <p class="bk-p">${tr('مفيش دفع هنا. بتأكيدك إنت موافق على تعليمات الإقامة وسياسة الإلغاء.', 'Nothing is paid here. By confirming you accept the house rules and cancellation policy.')}${pol ? ` ${esc(pol)}` : ''}</p>
      ${lines.length ? `<details class="house-rules"><summary>${tr('تعليمات الإقامة', 'House rules')}</summary><ul>${lines.map((l) => `<li>${esc(l)}</li>`).join('')}</ul></details>` : ''}
    </form>`);
  const f = $('.bk-f'); const er = $('.err', f); const go = $('[type=submit]', f);
  const say = (m, el) => { er.textContent = m; er.hidden = !m; el?.focus(); };
  f.addEventListener('submit', async (e) => {
    e.preventDefault(); if (go.disabled) return;
    // الأرقام اللي بتتكتب بالعربي بتتحول
    const phone = f.phone.value.replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[^\d+]/g, ''); const name = f.name.value.trim();
    if (name.length < 2) return say(tr('اكتب اسمك.', 'Please enter your name.'), f.name);
    if (!/^\+?\d{8,15}$/.test(phone)) return say(tr('اكتب رقم موبايل صحيح.', 'Please enter a valid phone number.'), f.phone);
    say(''); go.disabled = true; const label = go.textContent; go.textContent = tr('بيتسجل…', 'Saving…');
    const guests = Math.min(q.guests || 1, Number(q.chalet.max_guests) || 30);
    const { data, error } = await sb.rpc('complete_inquiry', { p_token: k, p_name: name, p_phone: phone, p_guests: guests, p_notes: null });
    if (error) {
      if (/not_open|expired/.test(error.message)) return load();
      go.disabled = false; go.textContent = label;
      return say(error.message.includes('dates_conflict') ? tr('الأيام دي اتحجزت. كلمنا على واتساب ونشوفلك بديل.', 'These dates were just booked. Message us on WhatsApp for another option.') : tr('حصلت مشكلة، جرّب تاني أو كلمنا على واتساب.', 'Something went wrong. Try again or message us on WhatsApp.'));
    }
    saveMe(name, phone); if (data) addReq(data, phone);
    await load(); scrollTo(0, 0); return null;
  });
  return null;
}

// ============ محارب ============
let row = null; let bk = null;
// صفحة صور البطايق اللي بتروح للمالك مفيهاش مفتاح محارب. موبايله هو بس اللي بيفتكر يرجّعه لأنهي حجز
const backTo = () => { if (!MSG.ids_key) return; try { const m = JSON.parse(localStorage.getItem('aqar-ids-back')) || {}; delete m[MSG.ids_key]; m[MSG.ids_key] = ownKey(); const ks = Object.keys(m); ks.slice(0, Math.max(ks.length - 60, 0)).forEach((x) => delete m[x]); localStorage.setItem('aqar-ids-back', JSON.stringify(m)); } catch { /* */ } };
async function loadAdmin() {
  if (own) { MSG = q; row = { status: q.row_status, name: q.name, phone: q.phone }; bk = q.state === 'done' ? {} : null; backTo(); return; }
  const { data } = await sb.from('inquiries').select('id, status, name, phone, owner_key').eq('token', k).maybeSingle();
  row = data; bk = null;
  MSG = (row?.owner_key && (await sb.rpc('owner_inquiry', { p_key: row.owner_key })).data) || {};
  if (row?.status === 'confirmed') { const { data: r } = await sb.from('booking_requests').select('id, name, phone, bookings(id, arboun, status)').eq('inquiry_id', row.id).maybeSingle(); if (r) { row.name = r.name; row.phone = r.phone; bk = Array.isArray(r.bookings) ? r.bookings[0] : r.bookings; } }
}
const btn = (a, t, cls = 'btn-dark') => `<button class="btn ${cls} btn-block" type="button" data-a="${a}">${t}</button>`;
// كل رسالة: كل معلومة في سطر لوحدها، وكل مجموعة بينها وبين اللي بعدها سطر فاضي
const dates = () => `الشاليه: ${q.chalet.code}
الوصول: ${fmtDay(q.check_in)}
المغادرة: ${fmtDay(q.check_out)}
الليالي: ${num(nightsBetween(q.check_in, q.check_out))}`;
// الرسايل دي بتتعدل من لوحة التحكم (إعدادات البوت)، ورقم إنستا باي بييجي منها مش مكتوب هنا
let MSG = {};
// الرسالة بلغة العميل (بتتسجل مع طلبه)، ومحارب يقدر يغيّرها بدوسة
const isEn = () => MSG.lang === 'en';
const em = (over = {}) => enMsgs({ ...q, name: row?.name, map_url: MSG.map_url, ...over });
// سطر البطايق في بيانات التحويل بيتبدل بلينك الرفع
const withIds = (tpl) => (MSG.ids_key ? idsLine(tpl, k, isEn()) : String(tpl || ''));
const hello = () => { const w = String(row?.name || '').trim(); return !w || w.startsWith('عميل واتساب') ? 'أهلًا بحضرتك' : `أهلًا بحضرتك أ/ ${w.split(/\s+/)[0]}`; };
// الحساب كله، كل رقم في سطر
const sums = (got) => { const tot = Number(q.total) || 0; const dep = Number(q.deposit) || 0; const arb = Number(q.arboun) || 0;
  return [`إجمالي الإيجار: ${money(tot)}`, ...(dep ? [`تأمين بيرجعلك عند الخروج: ${money(dep)}`, `الإجمالي: ${money(tot + dep)}`] : []), `${got ? 'العربون (وصل)' : 'العربون'}: ${money(arb)}`, `الباقي عند الوصول: ${money(tot + dep - arb)}`].join('\n'); };
const bill = () => `رقم الحجز: ${q.ref}
${dates().replace(/^.*$/m, () => chaletLines(q.chalet))}${q.guests ? `\nالأفراد: ${num(q.guests)}` : ''}

${sums(false)}`;
// «متاح» + الحساب + بيانات التحويل، كله في رسالة واحدة
const reply = () => isEn() ? em().reply(withIds(MSG.confirm_msg_en), more()) : `${hello()}، الشاليه متاح

${bill()}

الشاليه محجوزلك ${more() ? 'لحد' : 'ساعة واحدة\nلحد'}: الساعة ${till()}
لو محتاج وقت زيادة، قولّي وأزوّدهولك.

${withIds(MSG.confirm_msg)}`;
// الوقت اتزوّد (باقي أكتر من ساعة)
const more = () => new Date(q.hold_until) - Date.now() > 61 * 6e4;
const payMsg = () => isEn() ? em().pay(withIds(MSG.confirm_msg_en)) : `${hello()}، حجزك اتسجل وفاضل العربون

${bill()}

${withIds(MSG.confirm_msg)}`;
const noMsg = () => isEn() ? em().no() : `${hello()}

للأسف الشاليه مش متاح في الأيام دي

${dates()}

لو تحب أرشحلك شاليه تاني، قولّي.

باقي الشاليهات:
https://aqarmohareb.com`;
const doneMsg = () => { if (isEn()) return em().done(MSG.booked_msg_en); const m = { 'الشاليه': `${q.chalet.code}${q.chalet.title ? ` (${q.chalet.title})` : ''}`, 'الوصول': fmtDay(q.check_in), 'المغادرة': fmtDay(q.check_out), 'الليالي': num(nightsBetween(q.check_in, q.check_out)), 'اللينك': `https://aqarmohareb.com/${String(q.chalet.code).replace(/[^A-Za-z0-9]/g, '').toUpperCase() || `chalet.html?id=${q.chalet.id}`}`, 'اللوكيشن': MSG.map_url || '' };
  const rest = sums(true);
  const body = String(MSG.booked_msg || '').replace(/\{([^}]+)\}/g, (x, w) => (w in m ? m[w] : x));
  return `${hello()}\n\n${body.includes('\n\nالاستلام') ? body.replace('\n\nالاستلام', () => `\n\n${rest}\n\nالاستلام`) : `${body}\n\n${rest}`}`; };
const remind = () => isEn() ? em().remind() : `الوقت خلص والشاليه مابقاش محجوزلك

${dates()}

لو لسه عايزه، قولّي وأحجزهولك تاني.`;
const gone = () => isEn() ? em().gone() : `الحجز اتلغى عشان العربون ما وصلش

رقم الحجز: ${q.ref}
${dates()}

لو لسه عايزه، قولّي وأحجزهولك تاني.`;
// محارب عنده واتسابين على الآيفون: whatsapp-smb بيفتح «واتساب للأعمال» على محادثة العميل على طول. و wa.me بيفتح الشخصي
const IOS = /iPhone|iPad|iPod/.test(navigator.userAgent);
const waOut = (text, label, cls = 'btn-dark', sent = '') => {
  let n = String(row?.phone || '').replace(/\D/g, '').replace(/^00/, ''); if (n.startsWith('0')) n = `2${n}`;
  const x = encodeURIComponent(text); const web = `https://wa.me/${n}?text=${x}`; const biz = IOS && n;
  return `<a class="btn ${cls} btn-block" ${sent ? `data-sent="${sent}"` : ''} ${biz ? '' : 'target="_blank" rel="noopener"'} href="${biz ? `whatsapp-smb://send?phone=${n}&text=${x}` : web}">${icon('whatsapp')} ${label}</a>${biz && cls === 'btn-dark' ? `<a class="ow-w" ${sent ? `data-sent="${sent}"` : ''} href="${web}" target="_blank" rel="noopener">مفتحش؟ جرّب من هنا</a>` : ''}`;
};
// صفحة محارب: الخطوات فوق، والزرار الكبير ثابت تحت
const PH = '<path d="M6 3.5h3l1.5 4.5-2 1.5a12 12 0 0 0 6 6l1.5-2 4.5 1.5v3a2 2 0 0 1-2 2A16.5 16.5 0 0 1 4 5.5a2 2 0 0 1 2-2z"/>';
const CK = '<path d="M5 12.5l4.5 4.5L19 7.5"/>';
const sv = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const ownKey = () => own || row?.owner_key || '';
const idsRow = () => { if (!MSG.ids_key || !['open', 'done'].includes(q.state)) return ''; const c = Number(MSG.ids_count) || 0;
  return `<a class="ow-c ow-id" href="ids?o=${ownKey()}"><span>صور البطايق</span><b>${c ? `${num(c)} ${c > 2 && c < 11 ? 'صور' : 'صورة'}، افتحها` : 'لسه ما وصلتش'}</b></a>`; };
const ownPage = ({ title, steps = '', note = '', bill = '', main = '', more = '', edit = '', msg = '' }) => {
  document.body.classList.add('own-v'); const WA = /wa\.me\/|whatsapp-smb:/; const pick = langPick(MSG.lang);
  const n = nightsBetween(q.check_in, q.check_out); const c = q.chalet;
  page.innerHTML = `<div class="ow">
    <div class="ow-top"><a href="admin.html#/today" aria-label="رجوع للنهارده">${sv('<path d="M9 5l7 7-7 7"/>')}</a><h1>${title}</h1>${row?.phone ? `<a class="call" href="tel:${esc(row.phone)}">${sv(PH)}اتصل</a>` : ''}</div>
    ${steps}<p class="err" role="alert" ${msg ? '' : 'hidden'}>${msg}</p>${note}
    <section class="ow-c"><div class="ow-h"><img src="${esc(thumb(c.cover_image))}" alt=""><div><b>${esc(row?.name || 'عميل واتساب')}</b><span>${esc(L(c, 'title') || c.code)}</span><span>رقم الشاليه <bdi dir="ltr">${esc(c.code)}</bdi>${row?.phone ? ` · <bdi dir="ltr">${esc(row.phone)}</bdi>` : ''}</span></div></div>
      <div class="ow-r"><span>تاريخ الاستلام</span><b>${fullDay(q.check_in)}</b></div><div class="ow-r"><span>تاريخ المغادرة</span><b>${fullDay(q.check_out)}</b></div>
      <div class="ow-3"><div><b>${num(n)}</b><span>${n === 1 ? 'ليلة' : 'ليالي'}</span></div><div><b>${num(n + 1)}</b><span>أيام</span></div><div><b>${q.guests ? num(q.guests) : '-'}</b><span>أفراد</span></div></div></section>
    ${bill}${idsRow()}${!WA.test(main) && WA.test(more) ? pick : ''}${more ? `<div class="ow-m">${more}</div>` : ''}${edit}
  </div>${main ? `<div class="ow-bar"><div>${WA.test(main) ? pick : ''}${main}</div></div>` : ''}`;
};
const billHtml = () => { const tot = Number(q.total) || 0; const dep = Number(q.deposit) || 0; const arb = Number(q.arboun) || 0; const r = (l, v, k = '') => `<div class="ow-r ${k}"><span>${l}</span><b>${money(v)}</b></div>`;
  const np = Number(MSG.night_price) || 0;
  return `<section class="ow-c">${np ? r('سعر الليلة المتفق عليه', np) : ''}${r('إجمالي الإيجار', tot)}${dep ? r('تأمين بيرجع عند الخروج', dep) + r('الإجمالي', tot + dep) : ''}${r('الباقي عند الوصول', tot + dep - arb)}${r(paid ? 'العربون وصل' : 'العربون', arb, 'big')}</section>${row?.status === 'new' ? `<div class="ow-m">${btn('price', 'غيّر سعر الليلة', 'btn-soft')}</div>` : ''}`; };
// العربون معاه ولا عند المالك
const arbWith = () => { const g = Number(MSG.owner_given) || 0; const a = Number(q.arboun) || 0; return `<div class="ow-r"><span>${g > a ? 'وصل للمالك' : 'العربون مع مين'}</span><b>${!g ? 'معاك' : g > a ? money(g) : g === a ? 'عند المالك' : `عند المالك ${money(g)}، ومعاك ${money(a - g)}`}</b></div>`; };
const commHtml = () => `<section class="ow-c"><div class="ow-r"><span>عمولتك</span><b>${MSG.commission == null ? 'لسه ما اتحددتش' : money(MSG.commission)}</b></div>${arbWith()}</section>`;
const stepsHtml = (at) => `<ol class="ow-s">${['متاح', 'الرد', 'العربون', 'تم الحجز'].map((x, i) => `<li class="${i < at ? 'ok' : i === at ? 'now' : ''}"><i>${i < at ? sv(CK) : num(i + 1)}</i>${x}</li>`).join('')}</ol>`;
const noteHtml = (a, b = '') => `<div class="ow-n"><span>${a}</span>${b ? `<b>${b}</b>` : ''}</div>`;
const askBtn = () => btn('ask', MSG.asked_at ? 'اسأل المالك تاني' : 'اسأل المالك', 'btn-soft');
const ctBtn = (cls) => `<a class="btn ${cls} btn-block" data-sent="contact" href="${contactUrl(ownKey())}">أضف جهة اتصال المستأجر</a>`;
function drawAdmin(msg = '') {
  // البطايق وصلت: الرد وصله واتنفذ، فمفيش «ابعت الرد تاني». الرسالة الجاية هي «تم الحجز»
  const st = q.state; const o = { title: `حجز ${q.ref}`, msg }; const left = Math.max(1, Math.round((new Date(q.hold_until) - Date.now()) / 6e4));
  const re = MSG.replied; const got = Number(MSG.ids_count) > 0; const S = (x, y) => btn(x, y, 'btn-soft');
  if (st === 'open') {
    Object.assign(o, { steps: stepsHtml(re || got ? 2 : 1), note: noteHtml(got ? `البطايق وصلت، فاضل العربون. محجوز لحد ${till()}` : `محجوز لحد الساعة ${till()}`, left > 60 ? `${num(Math.floor(left / 60))} س ${num(left % 60)} د` : `${num(left)} دقيقة`), bill: billHtml() });
    o.main = re || got ? btn('paid', 'العربون وصل، أكّد الحجز') : waOut(reply(), 'ابعت الرد للعميل', 'btn-dark', 'reply');
    o.more = (got ? '' : re ? waOut(reply(), 'ابعت الرد تاني', 'btn-soft', 'reply') : S('paid', 'العربون وصل')) + S('more', 'زوّدله ساعة') + (row?.phone ? '' : S('copy', 'انسخ الرد')) + S('no', 'إلغاء');
  } else if (st === 'done' && bk && !paid) {
    Object.assign(o, { steps: stepsHtml(2), note: noteHtml('الأيام مقفولة ومستنيين العربون'), bill: billHtml(), main: btn('paid', 'العربون وصل'), more: waOut(payMsg(), 'ابعت بيانات التحويل', 'btn-soft', 'reply') + S('cancel', 'إلغاء الحجز') });
  } else if (st === 'done') { const sp = MSG.steps || {}; // بعد التأكيد: صاحب الشاليه، وبعده جهة الاتصال
    Object.assign(o, { steps: stepsHtml(MSG.done_sent ? 4 : 3), note: noteHtml(MSG.done_sent ? (sp.owner && sp.contact ? 'كله تمام: العميل وصاحب الشاليه اتبعتلهم، والرقم اتسجل' : 'العميل اتبعتله التأكيد، والحجز في الشيت') : 'اتسجل في الشيت، فاضل تبعتله التأكيد'), bill: billHtml() + commHtml(), main: MSG.done_sent ? (!sp.owner ? btn('omsg', 'ابعت لصاحب الشاليه') : !sp.contact ? ctBtn('btn-dark') : '') : waOut(doneMsg(), 'ابعتله «تم الحجز»', 'btn-dark', 'done'), more: (MSG.done_sent ? waOut(doneMsg(), 'ابعت التأكيد تاني', 'btn-soft', 'done') : '') + S('arb', 'تعديل العربون') + S('comm', MSG.commission == null ? 'حدد عمولتك' : 'تعديل عمولتك') + (MSG.done_sent && !sp.owner ? '' : S('omsg', sp.owner ? 'ابعت لصاحب الشاليه تاني' : 'ابعت لصاحب الشاليه')) + (MSG.done_sent && sp.owner && !sp.contact ? '' : ctBtn('btn-soft')) + S('unpaid', 'العربون لسه ما وصلش') });
  } else if (st === 'closed') {
    const no = row?.status === 'dismissed';
    Object.assign(o, { note: noteHtml(no ? 'قلت إنه مش متاح' : 'الحجز اتلغى والأيام اتفتحت'), main: no ? waOut(noMsg(), 'بلّغ العميل') : waOut(gone(), 'بلّغ العميل إنه اتلغى'), more: no ? S('yes', 'لأ، متاح') : '' });
  } else if (st === 'expired') {
    Object.assign(o, { note: noteHtml('الوقت خلص والعربون ما وصلش، والأيام اتفتحت'), bill: billHtml(), main: waOut(remind(), 'فكّر العميل'), more: S('yes', 'احجزهاله ساعة كمان') + S('paid', 'العربون وصل متأخر') + askBtn() + S('no', 'مش متاح') });
  } else Object.assign(o, { steps: stepsHtml(0), note: noteHtml(MSG.asked_at ? `${askedAt(MSG.asked_at)}، مستني رده` : 'الشاليه متاح في الأيام دي؟'), bill: billHtml(), main: `${askBtn()}<div class="ow-2" style="margin-top:10px">${btn('yes', 'متاح')}${S('no', 'مش متاح')}</div>` });
  o.edit = `<p class="ow-e"><a href="admin.html#/requests${st === 'done' || (st === 'closed' && row?.status !== 'dismissed') ? '' : `/inq/${esc(q.ref)}`}">تعديل البيانات أو السعر</a></p>`;
  ownPage(o);
}
// بعد ما الرسالة تتفتح في واتساب: الخطوة تتعلّم، والمهمة تتشال من «عليك دلوقتي»
page.addEventListener('click', (e) => {
  const a = e.target.closest('[data-sent]'); if (!a) return; const kind = a.dataset.sent; const key = qs.get('s') || own || row?.owner_key; if (!kind || !key) return;
  fetch(`${SUPABASE_URL}/rest/v1/rpc/owner_sent`, { method: 'POST', keepalive: true, headers: { apikey: SUPABASE_KEY, 'Content-Type': 'application/json' }, body: JSON.stringify({ p_key: key, p_kind: kind }) }).catch(() => {});
  if (qs.get('s')) return; if (kind === 'reply') MSG.replied = true; if (kind === 'done') MSG.done_sent = true; if (kind === 'contact') MSG.steps = { ...MSG.steps, contact: true }; setTimeout(() => drawAdmin(), 1500);
});
// تغيير لغة الرسالة: بيتحفظ لباقي رسايل نفس الحجز
page.addEventListener('click', async (e) => {
  const b = e.target.closest('[data-lgp]'); if (!b || b.dataset.lgp === (MSG.lang || 'ar')) return; const old = MSG.lang; const show = () => (qs.get('s') ? stayPage(qs.get('s'), q) : drawAdmin());
  MSG.lang = b.dataset.lgp; show(); const { error } = await sb.rpc('owner_lang', { p_key: qs.get('s') || ownKey(), p_lang: MSG.lang });
  if (error) { MSG.lang = old; show(); alert('اللغة ما اتغيرتش، جرّب تاني.'); }
});
addEventListener('pageshow', (e) => { if (e.persisted && own) load(); });
// العمولة بيكتبها محارب بنفسه مع كل تأكيد. العميل ما بيشوفهاش
const askComm = (pay) => new Promise((res) => {
  const d = document.createElement('dialog'); d.className = 'ow-d'; const rent = Math.max((Number(q.total) || 0) - (Number(q.housekeeping) || 0), 0); const cur = MSG.commission; // إجمالي الطلب داخل فيه الهاوس، والعمولة من الإيجار بس
  d.innerHTML = `<form method="dialog"><h2>${pay ? 'العربون وصل؟' : 'عمولتك في الحجز ده'}</h2><p>${pay ? 'لو وصل ناقص، غيّر الرقم والفرق يتضاف على الباقي.' : `الإيجار ${money(rent)}`}</p>${pay ? '<div data-arbx></div><p>عمولتك:</p>' : ''}
    <div data-cmx></div><p class="err" hidden></p>
    <button class="btn btn-dark btn-block" value="ok">${pay ? 'أكّد الحجز' : 'احفظ'}</button><button class="btn btn-soft btn-block" type="button" data-x>رجوع</button></form>`;
  document.body.appendChild(d); let out = null; const f = d.querySelector('form'); const er = d.querySelector('.err'); const ax = pay ? arbBox(d.querySelector('[data-arbx]'), sumOf()) : null;
  const cx = commBox(d.querySelector('[data-cmx]'), { rent: () => rent, nights: () => nightsBetween(q.check_in, q.check_out), cur, onchange: () => { er.hidden = true; } });
  if (cur == null) commHint(sb, { chalet: q.chalet.id, from: q.check_in, to: q.check_out, rent }).then(cx.suggest);
  f.onsubmit = (e) => { const ar = ax ? ax.read() : null; if (ar?.err) { e.preventDefault(); er.textContent = ar.err; er.hidden = false; ax.focus(); return; } const r = cx.read(); if (r.err) { e.preventDefault(); er.textContent = r.err; er.hidden = false; cx.focus(); return; } out = ax ? { cm: r.v, arb: ar.v, given: ar.given } : r.v; };
  d.querySelector('[data-x]').onclick = () => d.close(); d.onclose = () => { d.remove(); res(out); }; d.showModal(); (ax || cx).focus();
});
// سعر الحجز ده بس. سعر الويب سايت زي ما هو
const askPrice = () => new Promise((res) => {
  const d = document.createElement('dialog'); d.className = 'ow-d'; let out = null; const nights = nightsBetween(q.check_in, q.check_out); const site = Number(MSG.site_rent) || 0;
  d.innerHTML = `<form method="dialog"><h2>سعر الليلة في الحجز ده</h2><p>سعر الويب سايت ما بيتغيرش. لو سبت سعر العميل فاضي، يرجع لسعر الويب سايت: ${money(site)} لـ ${nightsW(nights)}.</p><div data-pbx></div><p class="err" role="alert" hidden></p><button class="btn btn-dark btn-block" value="ok">احفظ</button><button class="btn btn-soft btn-block" type="button" data-x>رجوع</button></form>`;
  document.body.appendChild(d); const er = d.querySelector('.err'); let warned = false; const go = d.querySelector('button[value]');
  const px = priceBox(d.querySelector('[data-pbx]'), { night: MSG.night_price, owner: MSG.owner_price, nights, hk: Number(q.housekeeping) || 0, deposit: Number(q.deposit) || 0, site });
  d.querySelector('form').oninput = () => { warned = false; er.hidden = true; go.textContent = 'احفظ'; };
  d.querySelector('form').onsubmit = (e) => { const r = px.read(); const stop = (t) => { e.preventDefault(); er.textContent = t; er.hidden = false; };
    if (r.err) { px.focus(); return stop(r.err); }
    if (r.mine < 0 && !warned) { warned = true; go.textContent = 'احفظ برضه'; return stop('السعر ده أقل من سعر المالك. متأكد؟'); }
    out = { p_night: r.night, p_owner: r.owner }; };
  d.querySelector('[data-x]').onclick = () => d.close(); d.onclose = () => { d.remove(); res(out); }; d.showModal(); px.focus();
});
const sumOf = () => ({ full: Number(q.arboun) || 0, total: Number(q.total) || 0, deposit: Number(q.deposit) || 0, given: Number(MSG.owner_given) || 0 });
let ownBad = ''; const saveOwn = (o) => keep('owner_contact', { p_phone: o.phone, p_name: o.name || null, p_unit: o.unit || null }).catch(() => { ownBad = 'بيانات المالك ما اتحفظتش، جرّب تاني.'; });
const askArb = () => new Promise((res) => {
  const d = document.createElement('dialog'); d.className = 'ow-d'; let out = null;
  d.innerHTML = '<form method="dialog"><h2>تعديل العربون</h2><p>اكتب كل اللي وصلك لحد دلوقتي.</p><div data-arbx></div><p class="err" hidden></p><button class="btn btn-dark btn-block" value="ok">احفظ</button><button class="btn btn-soft btn-block" type="button" data-x>رجوع</button></form>';
  document.body.appendChild(d); const ax = arbBox(d.querySelector('[data-arbx]'), sumOf()); const er = d.querySelector('.err');
  d.querySelector('form').onsubmit = (e) => { const r = ax.read(); if (r.err) { e.preventDefault(); er.textContent = r.err; er.hidden = false; ax.focus(); return; } out = r; };
  d.querySelector('[data-x]').onclick = () => d.close(); d.onclose = () => { d.remove(); res(out); }; d.showModal(); d.querySelector('h2').tabIndex = -1; d.querySelector('h2').focus(); // من غير كيبورد، عشان الخانتين والحفظ يبانوا مع بعض
});
const keep = (fn, body) => fetch(`${SUPABASE_URL}/rest/v1/rpc/${fn}`, { method: 'POST', keepalive: true, headers: { apikey: SUPABASE_KEY, 'Content-Type': 'application/json' }, body: JSON.stringify({ p_key: ownKey(), ...body }) }).then((r) => { if (!r.ok) throw new Error(fn); });
async function act(a, el) {
  if (a === 'copy') { try { await navigator.clipboard.writeText(reply()); el.textContent = 'اتنسخ. افتح محادثة العميل على واتساب والزقه'; } catch { prompt('انسخ الرد', reply()); } return; }
  if (a === 'cancel' && !confirm('تلغي الحجز وتفتح الأيام؟')) return;
  if (a === 'ask') {
    const o = MSG.owner || {};
    const went = await askOwner({ code: q.chalet.code, check_in: q.check_in, check_out: q.check_out, owner: o,
      save: saveOwn, sent: () => keep('owner_sent', { p_kind: 'ask' }).catch(() => {}) });
    if (went) { await load(ownBad); ownBad = ''; } return;
  }
  if (a === 'price') { const v = await askPrice(); if (!v) return; const { error: e } = await sb.rpc('owner_price', { p_key: ownKey(), ...v }); await load(e ? 'السعر ما اتغيرش، جرّب تاني.' : ''); return; }
  if (a === 'arb') { const v = await askArb(); if (v === null) return; const { error: e } = await sb.rpc('owner_paid', { p_key: ownKey(), p_amount: v.v }); const g = e ? null : await sb.rpc('owner_arb_with', { p_key: ownKey(), p_given: v.given }); await load(e ? 'العربون ما اتعدلش، جرّب تاني.' : g.error ? 'المبلغ اتحفظ، بس «العربون مع مين» ما اتحفظتش. جرّب تاني.' : ''); return; }
  let cm = null; let got = 0; let gv = 0;
  if (a === 'omsg') { // لو العمولة ناقصة يحددها الأول
    if (MSG.commission == null) { const v = await askComm(false); if (v === null) return; const { error: e } = await sb.rpc('owner_commission', { p_key: own || row?.owner_key || '', p_amount: v }); if (e) return void await load('العمولة ما اتحفظتش، جرّب تاني.'); MSG.commission = v; drawAdmin(); }
    // كل البيانات جاية مع الصفحة نفسها، فمش محتاجة دخول على لوحة التحكم
    let o = MSG.owner || {}; if (!o.phone || (!o.unit && !o.brief)) { const v = await ownerForm({ code: q.chalet.code, owner: o, btn: 'احفظ وكمّل', save: saveOwn }); if (!v) return; o = v; MSG.owner = v; if (ownBad) { drawAdmin(ownBad); ownBad = ''; } }
    const N = MSG.nights || {}; const hk = Number(q.housekeeping) || 0;
    return ownerMsgBox(ownerText({ code: q.chalet.code, unit: o.unit, check_in: q.check_in, check_out: q.check_out, guests: q.guests, rent: Math.max((Number(q.total) || 0) - hk, 0), commission: MSG.commission, housekeeping: MSG.hk_mine ? 0 : hk, given: MSG.owner_given, wk: N.wk, wkP: N.wkP, we: N.we, weP: N.weP, ids: Number(MSG.ids_count) ? MSG.ids_key : '' }), o.phone, undefined, Number(MSG.ids_count) ? undefined : NO_IDS, () => { keep('owner_sent', { p_kind: 'owner' }).catch(() => {}); MSG.steps = { ...MSG.steps, owner: true }; drawAdmin(); });
  }
  if (a === 'paid' || a === 'comm') { cm = await askComm(a === 'paid'); if (cm === null) return; if (a === 'paid') { got = cm.arb; gv = cm.given; cm = cm.cm; } }
  if (a === 'comm') { const { error: e } = await sb.rpc('owner_commission', { p_key: own || row?.owner_key || '', p_amount: cm }); await load(e ? 'العمولة ما اتحفظتش، جرّب تاني.' : ''); return; }
  if (a === 'unpaid' && !confirm('ترجّع الحجز لـ «مستني العربون»؟')) return;
  if (a === 'renew') { el.disabled = true; const { data, error } = await sb.rpc('renew_inquiry', { p_token: k }); taken = !error && data === 'taken'; await load(); scrollTo(0, 0); return; }
  if (a === 'no' && q.state === 'open' && !confirm('تلغي وتفتح الأيام تاني؟')) return;
  page.querySelectorAll('[data-a]').forEach((b) => { b.disabled = true; });
  let error;
  ({ error } = a === 'paid' ? await sb.rpc('owner_paid', { p_key: ownKey(), p_amount: got }) : await sb.rpc('owner_act', { p_key: ownKey(), p_action: a }));
  let gBad = false; if (!error && a === 'paid' && gv) gBad = !!(await sb.rpc('owner_arb_with', { p_key: ownKey(), p_given: gv })).error;
  if (!error && a === 'paid') { const r = await sb.rpc('owner_commission', { p_key: own || row?.owner_key || '', p_amount: cm }); if (r.error) { await load('الحجز اتأكد، بس العمولة ما اتحفظتش. دوس «حدد عمولتك».'); return; } }
  await load(error ? (String(error.message).includes('dates_conflict') ? 'فيه أيام منهم محجوزة أو مقفولة عندك. افتحها أو عدّل التواريخ من لوحة التحكم.' : 'حصلت مشكلة، جرّب تاني.') : gBad ? 'الحجز اتأكد، بس «العربون مع مين» ما اتحفظتش. دوس «تعديل العربون».' : '');
}
// حجز اتلغى والعميل بيطلبه تاني: ننسى الرقم القديم عشان ياخد لينك جديد
page.addEventListener('click', (e) => { if (!e.target.closest('[data-new]')) return; try { const m = JSON.parse(localStorage.getItem('aqar-ask-links')) || {}; Object.keys(m).forEach((x) => { if (m[x] === k) delete m[x]; }); localStorage.setItem('aqar-ask-links', JSON.stringify(m)); } catch { /* */ } });
page.addEventListener('click', (e) => { const b = e.target.closest('[data-a]'); if (b) act(b.dataset.a, b); if (e.target.closest('[data-again]')) load(); });

let adm = null; let endT = 0;
async function load(msg = '') {
  if (own) adm = true;
  if (adm === null) { const { data } = await sb.auth.getSession(); adm = !!data?.session && qs.get('c') !== '1' && !!(await sb.rpc('is_admin')).data; }
  const { data, error } = own ? await sb.rpc('owner_inquiry', { p_key: own }) : await sb.rpc('get_inquiry', { p_token: k });
  if (error || !data) {
    if (q) return null; // تحديث في الخلفية فشل: الصفحة تفضل زي ما هي
    return box(tr('اللينك ده مش شغال', 'This link does not work'), '', (error ? `<button class="btn btn-dark btn-block" type="button" data-again>${tr('جرّب تاني', 'Try again')}</button>` : '') + wa(tr('أهلًا، لينك الحجز مش بيفتح معايا', 'Hello, my booking link does not open'), tr('كلمنا على واتساب', 'Message us on WhatsApp'), error ? 'btn-soft' : 'btn-dark'));
  }
  q = data; if (own) k = q.token;
  paid = own ? !!q.paid : q.state === 'done' ? !!(await sb.rpc('inquiry_paid', { p_token: k })).data : false;
  cancelled = !own && !adm && q.state === 'closed' && (await sb.rpc('inquiry_row_status', { p_token: k })).data === 'confirmed';
  if (q.state !== 'expired') taken = false;
  // أول ما الساعة تخلص الصفحة تتغيّر لوحدها
  clearTimeout(endT); if (q.state === 'open') endT = setTimeout(() => load(), Math.min(Math.max(new Date(q.hold_until) - Date.now(), 0) + 1500, 2e9));
  if (adm) { await loadAdmin(); if (row) return drawAdmin(msg); }
  return draw();
}
// العميل مستني: الصفحة بتفتح لوحدها أول ما يتأكد، من غير ما يدوس حاجة
const wait = () => { if (!document.hidden && !qs.get('s') && q && (adm ? q.state === 'open' : q.state === 'waiting')) load(); };
setInterval(wait, 20000); document.addEventListener('visibilitychange', wait);

// ============ رسايل ما بعد الحجز: b?s=...&t=arrive|leave|review (لينك خاص بيوصل لمحارب في التنبيه) ============
async function stayPage(key, have = null) {
  const { data, error } = have ? { data: have } : await sb.rpc('stay_info', { p_key: key });
  if (error || !data) return box('اللينك ده مش شغال', '', error ? '<button class="btn btn-dark btn-block" type="button" onclick="location.reload()">جرّب تاني</button>' : '');
  q = data; row = { name: data.name, phone: data.phone }; if (!have) MSG = { lang: data.lang, map_url: data.map_url };
  const edit = `<p class="ow-e"><a href="admin.html#/ledger/${esc(data.id)}">تفاصيل الحجز في الشيت</a></p>`;
  if (data.status !== 'active') return ownPage({ title: 'الحجز ده اتلغى', edit });
  const t = ['arrive', 'leave', 'review'].includes(qs.get('t')) ? qs.get('t') : data.check_in >= data.today ? 'arrive' : data.check_out >= data.today ? 'leave' : 'review';
  const dep = Number(q.deposit) || 0; const rest = (q.paid_full ? 0 : Math.max((Number(q.total) || 0) - (Number(q.arboun) || 0), 0)) + dep;
  const m = { 'الاسم': q.name || '', 'الشاليه': `${q.chalet.code}${q.chalet.title ? ` (${q.chalet.title})` : ''}`, 'الوصول': fmtDay(q.check_in), 'المغادرة': fmtDay(q.check_out), 'الباقي': rest ? money(rest) : '', 'التأمين': dep ? money(dep) : '', 'اللوكيشن': q.map_url || '',
    'اللينك': (() => { const x = q.chalet.id ? String(q.chalet.code).toLowerCase().replace(/[^a-z0-9]/g, '') : ''; return `https://aqarmohareb.com/r${x ? `?${x}` : ''}`; })() };
  // السطر اللي معلومته مش موجودة بيتشال كله، ومعاه عنوانه
  const fillT = (tpl) => String(tpl || '').replace(/^.*بيرجعلك بعد استلام.*\n?/gm, (x) => (dep ? x : ''))
    .split('\n').filter((l, i, a) => { const none = (x) => [...String(x || '').matchAll(/\{([^}]+)\}/g)].some(([, w]) => w in m && !m[w]); return !none(l) && !(/:\s*$/.test(l) && none(a[i + 1])); })
    .join('\n').replace(/\{([^}]+)\}/g, (x, w) => (w in m ? m[w] : x)).replace(/\n{3,}/g, '\n\n').trim();
  const revEn = m['اللينك'];
  const msg = (tpl, en, over) => isEn() ? em({ due: rest }).fill(en, over) : `${hello()}\n\n${fillT(tpl).replace(/^أهلًا بحضرتك[،,]?\s*/, '')}`;
  if (t === 'arrive') { const now = q.check_in <= q.today; const txt = msg(q.arrive_msg, q.arrive_msg_en);
    return ownPage({ title: now ? 'واصل النهارده' : q.check_in === iso1(q.today) ? 'واصل بكره' : `واصل ${fmtDay(q.check_in)}`, note: rest ? noteHtml('هتستلم منه عند الوصول', money(rest)) : '', main: waOut(now ? txt.replace('مستنينك بكره', 'مستنينك النهارده').replace('See you tomorrow', 'See you today') : txt, 'ابعتله «مستنينك»', 'btn-dark', 'arrive'), edit }); }
  if (t === 'leave') return ownPage({ title: q.check_out === q.today ? 'خارج النهارده' : `خارج ${fmtDay(q.check_out)}`, note: dep ? noteHtml('التأمين، يرجعله بعد ما تستلم الشاليه', money(dep)) : '', main: waOut(msg(q.leave_msg, q.leave_msg_en), 'ابعتله رسالة المغادرة', 'btn-dark', 'leave'), edit });
  return ownPage({ title: 'خد رأيه في الإقامة', main: waOut(msg(q.review_msg, q.review_msg_en, { link: revEn }), 'اطلب رأيه', 'btn-dark', 'review'), edit });
}
const iso1 = (d) => { const [y, mo, da] = d.split('-').map(Number); return new Date(Date.UTC(y, mo - 1, da + 1)).toISOString().slice(0, 10); };
if (qs.get('s')) await stayPage(qs.get('s')); else await load();

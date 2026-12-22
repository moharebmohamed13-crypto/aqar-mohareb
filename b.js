// لينك الحجز اللي جوه رسالة العميل. صفحة واحدة:
// العميل (?k=): جملة انتظار ← اسم ورقم ← تم
// محارب (?o= اللينك الخاص اللي بيوصله في تنبيه الواتساب، من غير دخول): «متاح / مش متاح» ← «العربون وصل»
import { sb, esc, num, money, icon, waLink, T, EN, tr, L, thumb } from './lib.js?v=34';
import { $, bar, footer, fmtDay, nightsBetween, payRowsHtml } from './ui.js?v=59';
import { me, saveMe, addReq } from './guest.js?v=13';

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

// بعد «أكّد الحجز»: بيانات التحويل والخطوات قدام العميل على طول (الرقم من إعدادات البوت، وبيوصل للحجز ده بس)
let payTxt = '';
const payGuide = () => { const no = (payTxt.match(/(?:\+?2)?01\d{9}/) || [])[0]; const nm = ((payTxt.match(/باسم\s*:?\s*(.+)/) || [])[1] || '').trim(); if (!no) return '';
  const sent = tr(`أهلًا، حوّلت العربون\n\nرقم الحجز: ${q.ref}\n${dates()}\nالعربون: ${money(q.arboun)}\n\nهبعتلك صورة التحويل وصور البطايق.`, `Hello, I sent the deposit for booking no. ${q.ref}. The receipt and ID photos follow.`);
  return `<ol class="bk-st">
    <li><b>${tr('حوّل العربون على إنستا باي', 'Send the deposit on InstaPay')}</b>
      <div class="rows"><div><span>${tr('المبلغ', 'Amount')}</span><b>${money(q.arboun)}</b></div><div><span>${tr('الرقم', 'Number')}</span><b><bdi dir="ltr">${esc(no)}</bdi></b></div>${nm ? `<div><span>${tr('باسم', 'Name')}</span><b>${esc(nm)}</b></div>` : ''}</div>
      <button class="btn btn-soft btn-block" type="button" data-copy="${esc(no)}">${tr('انسخ الرقم', 'Copy the number')}</button></li>
    <li><b>${tr('جهّز الصور', 'Prepare the photos')}</b><p class="bk-p">${tr('صورة التحويل', 'The transfer receipt')}<br>${tr('صور البطايق وش وضهر', 'ID cards, both sides')}</p></li>
    <li><b>${tr('ابعتهم على واتساب', 'Send them on WhatsApp')}</b><p class="bk-p">${tr('الرسالة هتبقى مكتوبة. ابعتها، وبعدها ابعت الصور في نفس المحادثة.', 'The message is ready. Send it, then send the photos in the same chat.')}</p>
      ${wa(sent, tr('حوّلت، ابعت الصور', 'I paid, send the photos'))}</li>
  </ol><p class="bk-p">${tr('أول ما العربون يوصل، هنبعتلك تأكيد الحجز ولوكيشن القرية.', 'Once the deposit arrives, we will send your confirmation and the location.')}</p>`; };
page.addEventListener('click', async (e) => { const b = e.target.closest('[data-copy]'); if (!b) return; try { await navigator.clipboard.writeText(b.dataset.copy); b.textContent = tr('الرقم اتنسخ', 'Number copied'); } catch { prompt(tr('انسخ الرقم', 'Copy the number'), b.dataset.copy); } });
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
    : payGuide() ? box(tr('حجزك اتسجل، فاضل العربون', 'Booked. Only the deposit is left'), tr('٣ خطوات والحجز يتأكد.', '3 steps to confirm it.'), payGuide() + sumHtml() + payHtml())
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
async function loadAdmin() {
  if (own) { MSG = q; row = { status: q.row_status, name: q.name, phone: q.phone }; bk = q.state === 'done' ? {} : null; return; }
  const { data } = await sb.from('inquiries').select('id, status, name, phone, owner_key').eq('token', k).maybeSingle();
  row = data; bk = null;
  MSG = (row?.owner_key && (await sb.rpc('owner_inquiry', { p_key: row.owner_key })).data) || {};
  if (row?.status === 'confirmed') { const { data: r } = await sb.from('booking_requests').select('id, name, phone, bookings(id, arboun, status)').eq('inquiry_id', row.id).maybeSingle(); if (r) { row.name = r.name; row.phone = r.phone; bk = Array.isArray(r.bookings) ? r.bookings[0] : r.bookings; } }
}
const btn = (a, t, cls = 'btn-dark') => `<button class="btn ${cls} btn-block" type="button" data-a="${a}">${t}</button>`;
// كل رسالة: كل معلومة في سطر لوحدها، وكل مجموعة بينها وبين اللي بعدها سطر فاضي
const LINK = () => `https://aqarmohareb.com/b?k=${k}`;
const dates = () => `الشاليه: ${q.chalet.code}
الوصول: ${fmtDay(q.check_in)}
المغادرة: ${fmtDay(q.check_out)}
الليالي: ${num(nightsBetween(q.check_in, q.check_out))}`;
const reply = () => `أهلًا بحضرتك، الشاليه متاح

${dates()}

الشاليه محجوزلك لمدة ساعة واحدة
الحجز بيخلص: الساعة ${till()}
لو ما أكدتش قبلها، بيتلغى ويتفتح لغيرك

الإجمالي: ${money((Number(q.total) || 0) + (Number(q.deposit) || 0))}
العربون: ${money(q.arboun)}

عشان تأكد الحجز:
1- افتح اللينك
2- اكتب اسمك ورقمك ودوس «أكّد الحجز»
3- هتلاقي بيانات تحويل العربون قدامك
4- ابعتلي صورة التحويل وصور البطايق

لينك الحجز:
${LINK()}`;
// الرسايل دي بتتعدل من لوحة التحكم (إعدادات البوت)، ورقم إنستا باي بييجي منها مش مكتوب هنا
let MSG = {};
const hello = () => { const w = String(row?.name || '').trim(); return !w || w.startsWith('عميل واتساب') ? 'أهلًا بحضرتك' : `أهلًا بحضرتك أ/ ${w.split(/\s+/)[0]}`; };
// الحساب كله، كل رقم في سطر
const sums = (got) => { const tot = Number(q.total) || 0; const dep = Number(q.deposit) || 0; const arb = Number(q.arboun) || 0;
  return [`إجمالي الإيجار: ${money(tot)}`, ...(dep ? [`تأمين بيرجعلك عند الخروج: ${money(dep)}`, `الإجمالي: ${money(tot + dep)}`] : []), `${got ? 'العربون (وصل)' : 'العربون المطلوب دلوقتي'}: ${money(arb)}`, `الباقي عند الوصول: ${money(tot + dep - arb)}`].join('\n'); };
const payMsg = () => `${hello()}، حجزك اتسجل

رقم الحجز: ${q.ref}
${dates()}

${sums(false)}

${MSG.confirm_msg || ''}`;
const doneMsg = () => { const m = { 'الشاليه': `${q.chalet.code}${q.chalet.title ? ` (${q.chalet.title})` : ''}`, 'الوصول': fmtDay(q.check_in), 'المغادرة': fmtDay(q.check_out), 'الليالي': num(nightsBetween(q.check_in, q.check_out)), 'اللينك': `https://aqarmohareb.com/chalet.html?id=${q.chalet.id}`, 'اللوكيشن': MSG.map_url || '' };
  const rest = sums(true);
  const body = String(MSG.booked_msg || '').replace(/\{([^}]+)\}/g, (x, w) => (w in m ? m[w] : x));
  return `${hello()}\n\n${body.includes('\n\nالاستلام') ? body.replace('\n\nالاستلام', () => `\n\n${rest}\n\nالاستلام`) : `${body}\n\n${rest}`}`; };
const remind = () => `الساعة خلصت والحجز المؤقت اتلغى

${dates()}

لو لسه عايزه، احجزه تاني من هنا:
${LINK()}`;
const gone = () => `الحجز اتلغى عشان العربون ما وصلش

رقم الحجز: ${q.ref}
${dates()}

لو لسه عايزه، احجزه تاني من هنا:
${LINK()}`;
// محارب عنده واتسابين على الآيفون: whatsapp-smb بيفتح «واتساب للأعمال» على محادثة العميل على طول. و wa.me بيفتح الشخصي
const IOS = /iPhone|iPad|iPod/.test(navigator.userAgent);
const waOut = (text, label, cls = 'btn-dark') => {
  let n = String(row?.phone || '').replace(/\D/g, '').replace(/^00/, ''); if (n.startsWith('0')) n = `2${n}`;
  const x = encodeURIComponent(text); const web = `https://wa.me/${n}?text=${x}`; const biz = IOS && n;
  return `<a class="btn ${cls} btn-block" ${biz ? '' : 'target="_blank" rel="noopener"'} href="${biz ? `whatsapp-smb://send?phone=${n}&text=${x}` : web}">${icon('whatsapp')} ${label}</a>${biz ? `<p class="bk-p bk-l"><a href="${web}" target="_blank" rel="noopener">مفتحش؟ جرّب من هنا</a></p>` : ''}`;
};
function drawAdmin(msg = '') {
  const st = q.state; let h; let p = ''; let a = '';
  if (st === 'open') { h = 'مستني العميل يكمّل'; p = `محجوزله ساعة واحدة، وبتخلص الساعة ${till()}. ${row?.phone ? 'دوس الزرار، محادثته هتفتح والرد مكتوب، وابعت.' : 'فاضل تبعتله الرد: دوس الزرار، اختار محادثة العميل، وابعت.'}`; a = waOut(reply(), 'ابعت الرد للعميل') + (row?.phone ? '' : btn('copy', 'أو انسخ الرد', 'btn-soft')) + btn('no', 'إلغاء', 'btn-soft'); }
  else if (st === 'done' && bk && !paid) { h = 'العميل كمّل الحجز'; p = `${esc(row.name)} · <a href="tel:${esc(row.phone || '')}"><bdi dir="ltr">${esc(row.phone || '')}</bdi></a><br>بيانات التحويل ظاهرة قدامه. لما يبعتلك صورة التحويل والفلوس توصلك، دوس «العربون وصل».`; a = btn('paid', `العربون وصل (${money(q.arboun)})`) + waOut(payMsg(), 'ابعتله بيانات التحويل بنفسك', 'btn-soft') + btn('cancel', 'إلغاء الحجز', 'btn-soft') + payHtml(); }
  else if (st === 'done') { h = 'الحجز متأكد والعربون وصل'; p = `${esc(row.name)} · <bdi dir="ltr">${esc(row.phone || '')}</bdi>`; a = waOut(doneMsg(), 'ابعتله «تم الحجز»') + btn('unpaid', 'العربون لسه ما وصلش؟ ارجع خطوة', 'btn-soft') + payHtml(); }
  else if (st === 'closed') { h = row?.status === 'dismissed' ? 'قلت إنه مش متاح' : 'الحجز اتلغى'; p = row?.status === 'dismissed' ? '' : 'الأيام اتفتحت تاني.'; a = row?.status === 'dismissed' ? btn('yes', 'لأ، متاح', 'btn-soft') : waOut(gone(), 'بلّغ العميل إنه اتلغى'); }
  else if (st === 'expired') { h = 'الساعة خلصت والعميل ما كمّلش'; p = 'الأيام اتفتحت تاني. لو بعتله التذكير، يقدر يحجز تاني بدوسة.'; a = waOut(remind(), 'فكّر العميل') + btn('yes', 'احجزهاله ساعة كمان', 'btn-soft') + btn('no', 'مش متاح', 'btn-soft'); }
  else { h = 'الشاليه متاح في الأيام دي؟'; a = btn('yes', 'متاح') + btn('no', 'مش متاح', 'btn-soft'); }
  box(h, p, `${sumHtml()}<p class="err" role="alert" ${msg ? '' : 'hidden'}>${msg}</p>${a}
    <p class="bk-p bk-l"><a href="admin.html#/requests${st === 'done' || (st === 'closed' && row?.status !== 'dismissed') ? '' : `/inq/${esc(q.ref)}`}">تعديل من لوحة التحكم</a><a href="b?k=${esc(k)}&c=1">شوفها زي العميل</a></p>`);
}
async function act(a, el) {
  if (a === 'copy') { try { await navigator.clipboard.writeText(reply()); el.textContent = 'اتنسخ. افتح محادثة العميل على واتساب والزقه'; } catch { prompt('انسخ الرد', reply()); } return; }
  if (a === 'cancel' && !confirm('تلغي الحجز وتفتح الأيام؟')) return;
  if (a === 'paid' && !confirm(`استلمت ${money(q.arboun)} على إنستا باي؟\nلو لسه، دوس إلغاء وابعتله بيانات التحويل الأول.`)) return;
  if (a === 'unpaid' && !confirm('ترجّع الحجز لـ «مستني العربون»؟')) return;
  if (a === 'renew') { el.disabled = true; const { data, error } = await sb.rpc('renew_inquiry', { p_token: k }); taken = !error && data === 'taken'; await load(); scrollTo(0, 0); return; }
  if (a === 'no' && q.state === 'open' && !confirm('تلغي وتفتح الأيام تاني؟')) return;
  page.querySelectorAll('[data-a]').forEach((b) => { b.disabled = true; });
  let error;
  if (own) ({ error } = await sb.rpc('owner_act', { p_key: own, p_action: a }));
  else if (a === 'yes') {
    if (row.status === 'dismissed') ({ error } = await sb.from('inquiries').update({ status: 'new', offered_at: null, hold_until: null }).eq('id', row.id));
    if (!error) ({ error } = await sb.rpc('offer_inquiry', { p_id: row.id }));
  } else if (a === 'no') ({ error } = await sb.from('inquiries').update({ status: 'dismissed' }).eq('id', row.id));
  else if (a === 'paid') ({ error } = await sb.from('bookings').update({ arboun: Number(q.arboun) || 0 }).eq('id', bk.id));
  else if (a === 'unpaid') ({ error } = await sb.from('bookings').update({ arboun: 0 }).eq('id', bk.id));
  else if (a === 'cancel') ({ error } = await sb.from('bookings').update({ status: 'cancelled' }).eq('id', bk.id));
  await load(error ? (String(error.message).includes('dates_conflict') ? 'فيه أيام منهم محجوزة أو مقفولة عندك. افتحها أو عدّل التواريخ من لوحة التحكم.' : 'حصلت مشكلة، جرّب تاني.') : '');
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
  payTxt = !own && !adm && q.state === 'done' && !paid ? String((await sb.rpc('inquiry_pay_info', { p_token: k })).data || '') : '';
  cancelled = !own && !adm && q.state === 'closed' && (await sb.rpc('inquiry_row_status', { p_token: k })).data === 'confirmed';
  if (q.state !== 'expired') taken = false;
  // أول ما الساعة تخلص الصفحة تتغيّر لوحدها
  clearTimeout(endT); if (q.state === 'open') endT = setTimeout(() => load(), Math.min(Math.max(new Date(q.hold_until) - Date.now(), 0) + 1500, 2e9));
  if (adm) { await loadAdmin(); if (row) return drawAdmin(msg); }
  return draw();
}
// العميل مستني: الصفحة بتفتح لوحدها أول ما يتأكد، من غير ما يدوس حاجة
const wait = () => { if (!document.hidden && q && (adm ? q.state === 'open' : q.state === 'waiting')) load(); };
// بعد التحويل: الصفحة بتبقى «حجزك متأكد» لوحدها أول ما محارب يأكد العربون
const waitPaid = async () => { if (document.hidden || own || adm || !q || q.state !== 'done' || paid) return; if ((await sb.rpc('inquiry_paid', { p_token: k })).data) load(); };
setInterval(waitPaid, 20000); document.addEventListener('visibilitychange', waitPaid);
setInterval(wait, 20000); document.addEventListener('visibilitychange', wait);
await load();

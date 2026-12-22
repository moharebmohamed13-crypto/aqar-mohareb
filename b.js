// «كمّل حجزك»: اللينك اللي جوه رسالة العميل. بيفتح بس بعد ما محارب يدوس «متاح»
import { sb, esc, num, money, icon, waLink, T, EN, tr, L, thumb } from './lib.js?v=34';
import { $, bar, footer, fmtRange, nightsBetween, payRowsHtml } from './ui.js?v=54';
import { me, saveMe, addReq } from './guest.js?v=13';

document.body.classList.add('lux');
const page = $('#page');
const k = new URLSearchParams(location.search).get('k') || '';
const s = await bar({ back: 'index.html', title: tr('حجزك', 'Your booking') });
footer(s);
document.title = `${tr('كمّل حجزك', 'Complete your booking')} | ${tr('عقار مُحارب', 'Aqar Mohareb')}`;

const nightsW = (n) => tr(n === 1 ? 'ليلة' : n === 2 ? 'ليلتين' : `${num(n)} ليالي`, `${n} ${n === 1 ? 'night' : 'nights'}`);
const wa = (text, label, cls = 'btn-dark') => `<a class="btn ${cls} btn-block" target="_blank" rel="noopener" href="${waLink(s, text)}">${icon('whatsapp')} ${label}</a>`;
const box = (h, p, extra = '') => { page.innerHTML = `<div class="wrap bk"><div class="done"><h2>${h}</h2><p>${p}</p></div>${extra}</div>`; };
let q = null;

const sumHtml = () => { const c = q.chalet; const n = nightsBetween(q.check_in, q.check_out);
  return `<div class="sum"><img src="${esc(thumb(c.cover_image))}" alt=""><div><b>${esc(EN && !c.title_en ? c.code : L(c, 'title') || c.code)}</b><span>${tr('رقم الشاليه', 'Chalet no.')} <bdi dir="ltr">${esc(c.code)}</bdi></span><span>${fmtRange(q.check_in, q.check_out)}، ${nightsW(n)}</span></div></div>`; };
const payHtml = () => { const hk = Number(q.housekeeping) || 0; const total = Number(q.total) || 0; const dep = Number(q.deposit) || 0; const arb = Number(q.arboun) || 0;
  return `<div class="rows pay-rows">${hk ? `<div><span>${tr('الإيجار', 'Rent')}</span><b>${money(total - hk)}</b></div><div><span>+ ${tr('هاوس كيبنج', 'Housekeeping')}</span><b>${money(hk)}</b></div>` : ''}${payRowsHtml({ nights: nightsBetween(q.check_in, q.check_out), total, deposit: dep, due: total + dep, arboun: arb, rest: total + dep - arb })}</div>`; };
const until = () => new Date(q.hold_until).toLocaleString(EN ? 'en-GB' : 'ar-EG', { weekday: 'long', hour: 'numeric', minute: '2-digit', hour12: true, timeZone: 'Africa/Cairo' });

function draw() {
  const hi = tr(`أهلًا، بخصوص استفسار رقم ${q.ref}`, `Hello, about enquiry no. ${q.ref}`);
  if (q.state === 'waiting') return box(tr('لسه بنتأكد من الأيام', 'We are checking your dates'), tr('أول ما نأكدلك على واتساب إن الشاليه متاح، افتح نفس اللينك وكمّل حجزك.', 'Once we confirm on WhatsApp that the chalet is available, open this same link to complete your booking.'),
    `${sumHtml()}<button class="btn btn-dark btn-block" type="button" data-again>${tr('شوف تاني', 'Check again')}</button>${wa(hi, tr('كلمنا على واتساب', 'Message us on WhatsApp'), 'btn-soft')}`);
  if (q.state === 'expired') return box(tr('مدة الحجز المؤقت خلصت', 'The temporary hold has ended'), tr('كلمنا على واتساب ونشوفلك لو الأيام لسه فاضية.', 'Message us on WhatsApp and we will check if the dates are still free.'), `${sumHtml()}${wa(`${hi}${tr('، الأيام لسه متاحة؟', ', are the dates still available?')}`, tr('كلمنا على واتساب', 'Message us on WhatsApp'))}`);
  if (q.state === 'closed') return box(tr('اللينك ده مقفول', 'This link is closed'), tr('كلمنا على واتساب، أو اختار شاليه تاني.', 'Message us on WhatsApp or choose another chalet.'), `${wa(hi, tr('كلمنا على واتساب', 'Message us on WhatsApp'))}<a class="btn btn-soft btn-block" href="index.html#list">${tr('شوف الشاليهات', 'See chalets')}</a>`);
  if (q.state === 'done') return box(tr('حجزك اتسجل', 'Your booking is registered'), tr('فاضل العربون عشان الحجز يتثبت. ابعتلنا على واتساب ونبعتلك بيانات التحويل. لو حوّلته خلاص، يبقى كله تمام.', 'The deposit secures your booking. Message us on WhatsApp and we will send the transfer details. If you already paid it, you are all set.'),
    `${sumHtml()}${payHtml()}${wa(tr(`أهلًا، كمّلت بيانات حجزي رقم ${q.ref}. محتاج بيانات تحويل العربون.`, `Hello, I completed my booking no. ${q.ref}. Please send the deposit transfer details.`), tr('ابعتلنا على واتساب', 'Message us on WhatsApp'))}`);

  const lines = String(T('houseRules') || '').split('\n').map((x) => x.replace(/^[-•\s]+/, '').trim()).filter(Boolean);
  const pol = String(T('cancelPolicy') || '').trim();
  const max = Math.min(Number(q.chalet.max_guests) || 30, 30);
  page.innerHTML = `<div class="wrap bk">
    <h1>${tr('الشاليه متاح، كمّل حجزك', 'The chalet is available. Complete your booking')}</h1>
    <p class="bk-p">${tr(`الأيام محجوزة باسمك لحد ${until()}.`, `Your dates are held until ${until()}.`)}</p>
    ${sumHtml()}${payHtml()}
    <form class="bk-f" novalidate>
      <label class="field">${tr('الاسم', 'Full name')}<input name="name" autocomplete="name" maxlength="80" value="${esc(me().name || '')}"></label>
      <label class="field">${tr('رقم الموبايل', 'Phone number')}<input name="phone" type="tel" inputmode="tel" autocomplete="tel" maxlength="20" dir="ltr" placeholder="01xxxxxxxxx" value="${esc(me().phone || '')}"></label>
      <label class="field">${tr('عدد الأفراد', 'Guests')}<select name="guests">${Array.from({ length: max }, (_, i) => `<option value="${i + 1}"${i + 1 === Math.min(q.guests || 2, max) ? ' selected' : ''}>${num(i + 1)}</option>`).join('')}</select></label>
      <label class="field">${tr('ملاحظات (اختياري)', 'Notes (optional)')}<textarea name="notes" rows="2" maxlength="500"></textarea></label>
      ${pol ? `<div class="cancel-box">${icon('shield')}<div><b>${tr('سياسة الإلغاء', 'Cancellation policy')}</b><p>${esc(pol)}</p></div></div>` : ''}
      ${lines.length ? `<details class="house-rules"><summary>${tr('تعليمات الإقامة', 'House rules')}</summary><ul>${lines.map((l) => `<li>${esc(l)}</li>`).join('')}</ul></details>` : ''}
      <label class="rv-agree"><input type="checkbox" name="ok"><span>${tr('موافق على تعليمات الإقامة وسياسة الإلغاء', 'I accept the house rules and cancellation policy')}</span></label>
      <p class="err" role="alert" hidden></p>
      <button class="btn btn-dark btn-block" type="submit">${tr('أكّد الحجز', 'Confirm booking')}</button>
      <p class="bk-p">${tr('مفيش دفع هنا. العربون بنبعتلك بيانات تحويله على واتساب.', 'Nothing is paid here. We send the deposit transfer details on WhatsApp.')}</p>
    </form></div>`;
  const f = $('.bk-f'); const er = $('.err', f); const go = $('[type=submit]', f);
  const say = (m, el) => { er.textContent = m; er.hidden = !m; el?.focus(); };
  f.addEventListener('submit', async (e) => {
    e.preventDefault(); if (go.disabled) return;
    // الأرقام اللي بتتكتب بالعربي بتتحول
    const phone = f.phone.value.replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[^\d+]/g, ''); const name = f.name.value.trim();
    if (name.length < 2) return say(tr('اكتب اسمك.', 'Please enter your name.'), f.name);
    if (!/^\+?\d{8,15}$/.test(phone)) return say(tr('اكتب رقم موبايل صحيح.', 'Please enter a valid phone number.'), f.phone);
    if (!f.ok.checked) return say(tr('لازم توافق على التعليمات وسياسة الإلغاء الأول.', 'Please accept the rules and cancellation policy first.'), f.ok);
    say(''); go.disabled = true; const label = go.textContent; go.textContent = tr('بيتسجل…', 'Saving…');
    const { data, error } = await sb.rpc('complete_inquiry', { p_token: k, p_name: name, p_phone: phone, p_guests: Number(f.guests.value), p_notes: f.notes.value.trim() || null });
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

async function load() {
  const { data, error } = await sb.rpc('get_inquiry', { p_token: k });
  if (error || !data) {
    return box(tr('اللينك ده مش شغال', 'This link does not work'), error ? tr('فيه مشكلة في التحميل، جرّب تاني.', 'It could not load. Please try again.') : tr('كلمنا على واتساب ونظبطهالك.', 'Message us on WhatsApp and we will sort it out.'),
      `<button class="btn btn-soft btn-block" type="button" data-again>${tr('جرّب تاني', 'Try again')}</button>${wa(tr('أهلًا، لينك إكمال الحجز مش بيفتح معايا', 'Hello, my booking link does not open'), tr('كلمنا على واتساب', 'Message us on WhatsApp'))}`);
  }
  q = data; draw(); admin(); return null;
}
// محارب لو فتح اللينك من رسالة العميل وهو داخل بحسابه: زرار يوديه للاستفسار على طول
let adm = null;
async function admin() {
  if (adm === null) { const { data } = await sb.auth.getSession(); adm = data?.session ? !!(await sb.rpc('is_admin')).data : false; }
  if (adm && q && !$('.bk-adm')) $('.bk')?.insertAdjacentHTML('afterbegin', `<a class="btn btn-soft btn-block bk-adm" href="admin.html#/requests/inq/${encodeURIComponent(q.ref)}">افتح الاستفسار في لوحة التحكم</a>`);
}
page.addEventListener('click', (e) => { if (e.target.closest('[data-again]')) load(); });
await load();

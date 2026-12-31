// كل رسايل العميل من مكان واحد، عربي وإنجليزي. صفحة الطلب (b.js) ولوحة التحكم (admin.js) بياخدوا من هنا بس،
// عشان أي تعديل ينزل في الاتنين مع بعض. الفحص: node scripts/check-messages.mjs
// r: name, ref, chalet {id, code, title, title_en}, check_in, check_out, guests, total (إيجار + هاوس), housekeeping, deposit, arboun, hold_until, map_url
const slugOf = (c) => String(c?.code || '').replace(/[^A-Za-z0-9]/g, '').toUpperCase();
const linkOf = (c) => { const s = slugOf(c); return s ? `https://aqarmohareb.com/${s}` : c?.id ? `https://aqarmohareb.com/chalet.html?id=${c.id}` : ''; };
const nightsOf = (r) => Math.round((new Date(r.check_out) - new Date(r.check_in)) / 864e5) || 0;
const N = (x) => Number(x) || 0;
const first = (n) => { const w = String(n || '').trim(); return !w || w.startsWith('عميل واتساب') ? '' : w.split(/\s+/)[0]; };
const join = (...a) => a.filter(Boolean).join('\n\n');

const AR = {
  m: ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'],
  n: new Intl.NumberFormat('ar-EG'), cash: (x) => `${AR.n.format(N(x))} ج.م`,
  // «١:٥٨ بالليل» بدل «١:٥٨ ص»
  till: (t) => { const d = new Date(t); const h = Number(d.toLocaleTimeString('en-GB', { timeZone: 'Africa/Cairo', hour: '2-digit', hour12: false }).slice(0, 2)) % 24;
    return `الساعة ${d.toLocaleTimeString('ar-EG', { timeZone: 'Africa/Cairo', hour: 'numeric', minute: '2-digit', hour12: true }).replace(/\s*[صم]\s*$/, '')} ${h < 5 || h >= 18 ? 'بالليل' : h < 12 ? 'الصبح' : h < 16 ? 'الظهر' : 'العصر'}`; },
  hi: (n) => (first(n) ? `أهلًا بحضرتك أ/ ${first(n)}` : 'أهلًا بحضرتك'),
  l: { ref: 'رقم الحجز', chalet: 'الشاليه', photos: 'صور الشاليه', from: 'الوصول', to: 'المغادرة', nights: 'الليالي', guests: 'الأفراد', total: 'الإجمالي', totalHk: 'الإجمالي بالهاوس كيبنج', arb: 'العربون', got: 'العربون (وصل)', all: 'المبلغ كله وصل', rest: 'الباقي عند الوصول', dep: 'تأمين بيتدفع عند الوصول وبيرجعلك', rest2: 'الباقي من الحجز', dep2: 'تأمين بيرجعلك عند الخروج', due: 'الإجمالي اللي هتدفعه عند الوصول' },
  words: { chalet: 'الشاليه', from: 'الوصول', to: 'المغادرة', nights: 'الليالي', total: 'الإجمالي', link: 'اللينك', location: 'اللوكيشن', due: 'الباقي', all: 'المطلوب', deposit: 'التأمين', name: 'الاسم' },
  mark: '\n\nالاستلام', back: /^.*بيرجعلك بعد استلام.*\n?/gm,
  title: (c) => { const t = String(c?.title || '').trim(); return t && t !== c.code ? t : ''; },
};
const EN = {
  m: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
  n: new Intl.NumberFormat('en-US'), cash: (x) => `EGP ${EN.n.format(N(x))}`,
  till: (t) => new Date(t).toLocaleTimeString('en-US', { timeZone: 'Africa/Cairo', hour: 'numeric', minute: '2-digit' }),
  hi: (n) => (first(n) ? `Hello ${first(n)}` : 'Hello'),
  l: { ref: 'Booking no.', chalet: 'Chalet', photos: 'Photos', from: 'Check-in', to: 'Check-out', nights: 'Nights', guests: 'Guests', total: 'Total', totalHk: 'Total with housekeeping', arb: 'Down payment', got: 'Down payment (received)', all: 'Paid in full', rest: 'Due on arrival', dep: 'Refundable deposit, paid on arrival', rest2: 'Remaining for the booking', dep2: 'Deposit, refunded at check-out', due: 'Total to pay on arrival' },
  words: { chalet: 'chalet', from: 'check-in', to: 'check-out', nights: 'nights', total: 'total', link: 'link', location: 'location', due: 'due', all: 'total due', deposit: 'deposit', name: 'name' },
  mark: '\n\nCheck-in time', back: /^You get it back after.*\n?/gm,
  title: (c) => { const t = String(c?.title_en || '').trim(); return t && t !== c.code && !/[\u0600-\u06FF]/.test(t) ? t : ''; },
};

function build(X, r) {
  const { l } = X; const c = r.chalet || {}; const ar = X === AR;
  const tot = N(r.total); const dep = N(r.deposit); const arb = Math.min(N(r.arboun), tot || Infinity); const rest = Math.max(tot - arb, 0);
  const day = (s) => { const [, m, d] = String(s || '').split('-').map(Number); return m ? `${X.n.format(d)} ${X.m[m - 1]}` : ''; };
  const stay = [`${l.from}: ${day(r.check_in)}`, `${l.to}: ${day(r.check_out)}`, `${l.nights}: ${X.n.format(nightsOf(r))}`].join('\n');
  const dates = `${l.chalet}: ${c.code || ''}\n${stay}`;
  // الشاليه في الرسالة: الكود واسمه ولينك صوره (واتساب بيطلّع صورته مع اللينك)
  const photos = [`${l.chalet}: ${c.code || ''}`, X.title(c), ...(linkOf(c) ? [`${l.photos}:`, linkOf(c)] : [])].filter(Boolean).join('\n');
  // الإجمالي هو الإيجار والهاوس. لو فيه باقي وتأمين، آخر سطر بيجمعهم: اللي هيدفعه عند الوصول
  const sums = (got) => [`${N(r.housekeeping) ? l.totalHk : l.total}: ${X.cash(tot)}`, ...(got && arb >= tot && tot ? [l.all] : [...(arb ? [`${got ? l.got : l.arb}: ${X.cash(arb)}`] : []), `${dep && rest ? l.rest2 : l.rest}: ${X.cash(rest)}`]), ...(dep ? (rest ? [`${l.dep2}: ${X.cash(dep)}`, `${l.due}: ${X.cash(rest + dep)}`] : [`${l.dep}: ${X.cash(dep)}`]) : [])].join('\n');
  const bill = join([r.ref ? `${l.ref}: ${r.ref}` : '', photos].filter(Boolean).join('\n'), [stay, r.guests ? `${l.guests}: ${X.n.format(r.guests)}` : ''].filter(Boolean).join('\n'), sums(false));
  const due = r.due === undefined ? rest : N(r.due); const w = X.words;
  const words = { [w.chalet]: `${c.code || ''}${X.title(c) ? ` (${X.title(c)})` : ''}`, [w.from]: day(r.check_in), [w.to]: day(r.check_out), [w.nights]: X.n.format(nightsOf(r)), [w.total]: tot ? X.cash(tot) : '', [w.link]: linkOf(c), [w.location]: r.map_url || '', [w.due]: due ? X.cash(due) : '', [w.deposit]: dep ? X.cash(dep) : '', [w.all]: due + dep ? X.cash(due + dep) : '', [w.name]: r.name || '' };
  // السطر اللي معلومته مش موجودة بيتشال كله، ومعاه عنوانه
  const fill = (tpl, over = {}) => { const m = { ...words, ...over }; const none = (x) => [...String(x || '').matchAll(/\{([^}]+)\}/g)].some(([, k]) => k in m && !m[k]);
    return String(tpl || '').replace(X.back, (x) => (dep ? x : '')).split('\n').filter((y, i, a) => !none(y) && !(/:\s*$/.test(y) && none(a[i + 1]))).join('\n')
      .replace(/\{([^}]+)\}/g, (x, k) => (k in m ? m[k] : x)).replace(/\n{3,}/g, '\n\n').trim(); };
  const H = X.hi(r.name); const site = 'https://aqarmohareb.com';
  return {
    reply: (tpl, more) => join(`${H}${ar ? '، الشاليه متاح' : ', the chalet is available'}`, bill, r.hold_until ? (ar ? `الشاليه محجوزلك ${more ? 'لحد' : 'ساعة واحدة\nلحد'}: ${X.till(r.hold_until)}\nلو محتاج وقت زيادة، قولّي وأزوّدهولك.` : `The chalet is held for you${more ? '' : ' for one hour'}\nUntil: ${X.till(r.hold_until)}\nNeed more time? Just tell me.`) : '', fill(tpl)),
    pay: (tpl) => join(`${H}${ar ? '، حجزك اتسجل وفاضل العربون' : ', your booking is registered, only the down payment is left'}`, bill, fill(tpl)),
    no: () => join(H, ar ? 'للأسف الشاليه مش متاح في الأيام دي' : 'Sorry, the chalet is not available on these dates', dates, ar ? 'لو تحب أرشحلك شاليه تاني، قولّي.' : 'If you would like me to suggest another chalet, just tell me.', `${ar ? 'باقي الشاليهات' : 'All chalets'}:\n${site}`),
    done: (tpl) => { const b = fill(tpl); return join(H, b.includes(X.mark) ? b.replace(X.mark, () => `\n\n${sums(true)}${X.mark}`) : join(b, sums(true))); },
    remind: () => join(ar ? 'الوقت خلص والشاليه مابقاش محجوزلك' : 'The time is up and the chalet is no longer held for you', dates, ar ? 'لو لسه عايزه، قولّي وأحجزهولك تاني.' : 'If you still want it, tell me and I will hold it for you again.'),
    gone: () => join(ar ? 'الحجز اتلغى عشان العربون ما وصلش' : 'The booking was cancelled because the down payment was not received', [r.ref ? `${l.ref}: ${r.ref}` : '', dates].filter(Boolean).join('\n'), ar ? 'لو لسه عايزه، قولّي وأحجزهولك تاني.' : 'If you still want it, tell me and I will book it for you again.'),
    ids: (k) => join(H, dates, ar ? 'محتاج صور البطايق وش وضهر عشان تصريح الدخول.' : 'I need photos of your IDs (front and back) or passports for the entry permit.', k ? `${ar ? 'ارفعها من هنا' : 'Upload them here'}:\n${site}/ids?k=${k}` : ''),
    // باقي الفلوس وصل بعد «مستنينك»
    got: () => (ar ? 'المبلغ وصل، شكرًا ليك\nنورتنا، وإقامة سعيدة' : 'Payment received, thank you\nEnjoy your stay'),
    // «ابعتله الباقي»: الحساب بالتفاصيل، وفقرة InstaPay زي ما هي في رسالة «مستنينك». من غير رقم بترجع فاضية
    left: (tpl) => { const pay = String(tpl || '').split('\n\n').find((p) => /InstaPay/i.test(p) && /01\d{9}/.test(p)); const hk = N(r.housekeeping); const rent = tot - hk; const k = nightsOf(r); const all = rest + dep;
      if (!pay || !all || !rent || !k) return ''; const L = (x, v) => (v ? `${x}: ${X.cash(v)}` : '');
      const pr = (r.rates || []).length > 1 ? r.rates.map(([x, v]) => L(x, v)) : [L(ar ? 'سعر الليلة' : 'Price per night', rent / k)];
      return join(`${ar ? (first(r.name) ? `أهلًا ${first(r.name)}` : H) : H}\n${ar ? 'ده حساب شاليه' : 'Here is the bill for chalet'} ${c.code || ''}`,
        [...pr, `${l.nights}: ${X.n.format(k)}`, L(ar ? 'الإيجار' : 'Rent', rent), L(ar ? 'هاوس كيبنج' : 'Housekeeping', hk), L(ar ? 'وصل منك' : 'Received from you', arb), dep && rest ? L(ar ? 'الباقي' : 'Remaining', rest) : '', L(ar ? 'تأمين بيرجعلك' : 'Refundable deposit', dep)].filter(Boolean).join('\n'),
        `${ar ? 'المطلوب دلوقتي' : 'To pay now'}: ${X.cash(all)}`, pay); },
    // لو مفيش عليه فلوس، فقرة InstaPay بتتشال من رسالة «مستنينك»
    fill: (tpl, over) => join(H, fill(due + dep ? tpl : String(tpl || '').split('\n\n').filter((p) => !/InstaPay/i.test(p)).join('\n\n'), over).replace(/^أهلًا بحضرتك[،,]?\s*/, '')),
  };
}
export const clientMsgs = (r, lang) => build(lang === 'en' ? EN : AR, r);

// ============ فحص الرسالة قبل ما تتبعت: بيرجّع اللي ناقص فيها ============
export function msgGaps(kind, text, r = {}) {
  const g = []; const t = String(text || ''); const no = (ok, name) => { if (!ok && !g.includes(name)) g.push(name); };
  no(r.chalet?.code, 'كود الشاليه'); no(r.check_in && r.check_out && nightsOf(r) > 0, 'التواريخ');
  if (['reply', 'pay', 'ids'].includes(kind)) no(/aqarmohareb\.com\/ids\?k=[A-Za-z0-9]{12,24}(?![A-Za-z0-9])/.test(t), 'لينك صور البطايق');
  if (['reply', 'pay'].includes(kind)) { no(N(r.arboun) > 0, 'مبلغ العربون'); no(/(^|\D)01\d{9}(?!\d)/m.test(t), 'رقم إنستا باي'); }
  if (['reply', 'pay', 'done'].includes(kind)) no(N(r.total) > 0, 'السعر');
  if (['done', 'arrive'].includes(kind)) no(/https?:\/\/\S*(maps|goo\.gl)\S*/i.test(t), 'لوكيشن القرية');
  if (kind === 'review') no(/aqarmohareb\.com\/r\b/.test(t), 'لينك كتابة الرأي');
  no(!/\{[^}\n]*\}/.test(t) && !/undefined|\bnull\b|NaN|Invalid Date/.test(t), 'كلمة في نص الرسالة');
  const ls = t.split('\n'); const i = ls.findIndex((y, k) => /[:：]\s*$/.test(y) && !(ls[k + 1] || '').trim()); if (i >= 0) no(false, `معلومة «${ls[i].replace(/[:：]\s*$/, '').trim()}»`);
  return g;
}
const FIX = { 'لينك صور البطايق': 'حدّث الصفحة، ولو فضل ناقص قولي.', 'رقم إنستا باي': 'اكتبه في «بيانات التحويل» من رسايل الواتساب.', 'لوكيشن القرية': 'سجّله من «القرى».', 'السعر': 'سجّل سعر الحجز الأول.', 'مبلغ العربون': 'سجّل سعر الليلة الأول.' };
// بيظهر مكان زرار الإرسال لو الرسالة ناقصة
export const gapBox = (gaps, link) => `<div class="msg-gap" role="alert"><b>الرسالة ناقصها: ${gaps.join('، ')}</b><span>${gaps.map((x) => FIX[x]).filter(Boolean).join(' ') || 'كمّل البيانات الأول.'}</span>${link}</div>`;

// اختيار لغة الرسالة: عربي | English
export const langPick = (l) => `<div class="lgp" role="group" aria-label="لغة الرسالة"><span>لغة الرسالة</span><div><button type="button" data-lgp="ar" aria-pressed="${l !== 'en'}">عربي</button><button type="button" data-lgp="en" aria-pressed="${l === 'en'}" lang="en">English</button></div></div>`;

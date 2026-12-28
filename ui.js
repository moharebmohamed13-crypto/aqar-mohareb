import { L, sb, img, esc, num, money, icon, getSettings, waLink, T, SHOW, RULES, UNITS_CFG, UNIT_DEFAULTS, BRAND, weekendLabel, EN, tr, vt, thumb, setLang } from './lib.js?v=40';

export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const params = () => Object.fromEntries(new URLSearchParams(location.search));
export const logo = new URL('./logo-icon.png', import.meta.url).href;

// ---------- التواريخ ----------
export const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const parse = (s) => { if (!s) return null; const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
export const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
export const nightsBetween = (a, b) => Math.round((parse(b) - parse(a)) / 86400000);
const MONTHS = EN ? ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'] : ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
export const fmtDay = (s) => { const d = parse(s); return EN ? `${MONTHS[d.getMonth()].slice(0, 3)} ${d.getDate()}` : `${num(d.getDate())} ${MONTHS[d.getMonth()]}`; };
// نفس الشهر: «٢٠ ← ٢١ ديسمبر» بدل ما الشهر يتكرر
export const fmtRange = (a, b) => {
  const x = parse(a); const y = parse(b);
  if (!EN && x && y && x.getMonth() === y.getMonth() && x.getFullYear() === y.getFullYear()) return `${num(x.getDate())} ← ${fmtDay(b)}`;
  return `${fmtDay(a)} ${EN ? '→' : '←'} ${fmtDay(b)}`;
};

// ---------- سطر المصاريف وأقرب يوم فاضي (للكروت) ----------
// الكارت من بره بيعرض سعر الشاليه بس (الليلة والويك إند). النظافة والتأمين بيظهروا في صفحة الشاليه وخطوة الحجز
export function feesLine(c) {
  if (!c || c.offer_type === 'sale' || c.weekend_price == null || c.weekend_price === '' || Number(c.weekend_price) === Number(c.price_night)) return '';
  return `${tr('الويك إند', 'Weekend')} ${money(c.weekend_price)}`;
}
// سعر الموسم الجاي (زي رأس السنة) بسطر صغير تحت السعر، قبل ما العميل يختار أيامه
export function seasonLine(c) {
  if (!c || c.offer_type === 'sale') return '';
  const t = iso(new Date());
  // كل ليالي الموسم اتحجزت: مفيش داعي نعرض سعره
  const bk = new Set((_avail && _avail[c.id]) || []);
  const gone = (x) => { for (let d = parse(x.start_day < t ? t : x.start_day); iso(d) <= x.end_day; d = addDays(d, 1)) if (!bk.has(iso(d))) return false; return true; };
  const o = (Array.isArray(c._offers) ? c._offers : []).filter((x) => isSeason(x) && x.end_day >= t && Number(x.price) > 0 && !gone(x)).sort((a, b) => a.start_day.localeCompare(b.start_day))[0];
  return o ? `${seasonName(o)}: ${money(o.price)} ${tr('لليلة', '/ night')}` : '';
}
// شاليه «اسأل عن الإتاحة»: الويب سايت ما يدّعيش إنه عارف أيامه الفاضية
export const isAsk = (c) => !!c && c.offer_type === 'rent' && c.booking_mode === 'ask';
let _avail = null;
export const setAvail = (a) => { _avail = a || null; };
// أقرب ليلة فاضية من النهارده (من ملف الأيام المقفولة). null لو مفيش بيانات
export function nextFree(c) {
  if (!_avail || !c || c.offer_type === 'sale' || isAsk(c)) return null;
  const b = new Set(_avail[c.id] || []);
  const t = new Date(); t.setHours(0, 0, 0, 0);
  for (let i = 0; i < 120; i++) { const k = iso(addDays(t, i)); if (!b.has(k)) return k; }
  return null;
}
export function freeLabel(k) {
  if (!k) return '';
  const t = new Date(); t.setHours(0, 0, 0, 0);
  const d = Math.round((parse(k) - t) / 864e5);
  if (d <= 0) return tr('فاضي النهارده', 'Free tonight');
  if (d === 1) return tr('فاضي من بكره', 'Free from tomorrow');
  return `${tr('فاضي من', 'Free from')} ${fmtDay(k)}`;
}

export let UNITS = UNIT_DEFAULTS;
export const unitName = (r) => (UNITS.find((u) => u.rooms === Number(r)) || {}).name || '';

// ---------- حساب سعر الإقامة (الخميس والجمعة بسعر الويك إند + هاوس كيبنج) ----------
export const isWeekendNight = (d) => (RULES().weekend || []).includes(d.getDay());
// سعر الموسم (زي رأس السنة) ليه الأولوية، وبعده العرض
export const isSeason = (o) => o && o.kind === 'season';
export const seasonName = (o) => (EN ? o.label_en || o.label || 'Holiday rate' : o.label || 'سعر الموسم');
export const dayRate = (c, k) => { const L = Array.isArray(c._offers) ? c._offers : []; const hit = (x) => k >= x.start_day && k <= x.end_day; return L.find((x) => isSeason(x) && hit(x)) || L.find((x) => !isSeason(x) && hit(x)) || null; };
export function stayPrice(c, from, to) {
  const base = Number(c.price_night) || 0;
  const wk = c.weekend_price != null && c.weekend_price !== '' ? Number(c.weekend_price) : base;
  const offs = Array.isArray(c._offers) ? c._offers : [];
  const ymd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  let nights = 0; let wkN = 0; let rent = 0; let offN = 0; let offRent = 0; let top = 0; const sea = new Map();
  if (from && to) {
    for (let d = parse(from); d < parse(to); d = addDays(d, 1)) {
      nights++;
      const k = ymd(d); const o = dayRate(c, k);
      const np = o ? Number(o.price) : isWeekendNight(d) ? wk : base;
      top = Math.max(top, np);
      if (isSeason(o)) { const nm = seasonName(o); const g = sea.get(nm) || { name: nm, n: 0, sum: 0, same: true }; if (g.n && g.sum / g.n !== np) g.same = false; g.n++; g.sum += np; sea.set(nm, g); }
      else if (o) { offN++; offRent += np; } else if (isWeekendNight(d)) { wkN++; rent += wk; } else rent += base;
    }
  }
  const seas = [...sea.values()]; const seaN = seas.reduce((a, g) => a + g.n, 0);
  rent += offRent + seas.reduce((a, g) => a + g.sum, 0);
  const hk = nights ? Number(c.housekeeping_fee) || 0 : 0;
  const deposit = Number(c.security_deposit) || 0;
  // العربون ليلة واحدة (أغلى ليلة في الإقامة)، والباقي عند الوصول
  const arboun = nights ? top : 0;
  const total = rent + hk;
  return { nights, wkN, normN: nights - wkN - offN - seaN, offN, seas, seaN, offRent, base, wk, rent, hk, total, deposit, offs, arboun, due: total + deposit, rest: total + deposit - arboun };
}

// جدول الدفع: الإيجار + التأمين = الإجمالي، ناقص العربون = الباقي عند الوصول (ومكتوب إن التأمين منه وبيرجع عند الخروج)
export function payRowsHtml(p) {
  if (!p || !p.nights) return '';
  const dep = Number(p.deposit) || 0; const due = p.total + dep; const r = [];
  if (dep) {
    r.push(`<div><span>${tr('إجمالي الإيجار', 'Rental total')}</span><b>${money(p.total)}</b></div>`);
    r.push(`<div><span>+ ${tr('تأمين بيرجعلك عند الخروج', 'Deposit, refunded at check-out')}</span><b>${money(dep)}</b></div>`);
  }
  r.push(`<div class="tot"><span>${tr('الإجمالي', 'Total')}</span><b>${money(due)}</b></div>`);
  if (p.arboun) {
    r.push(`<div class="arb"><span>${tr('هتدفع عربون لتأكيد الحجز', 'Pay now to confirm')}</span><b>${money(p.arboun)}</b></div>`);
    r.push(`<div class="tot rest"><span>${tr('والباقي عند الوصول', 'And the rest on arrival')}</span><b>${money(due - p.arboun)}</b></div>`);
    if (dep) r.push(`<div class="back">${icon('shield')}<p>${tr(`منهم <b>${money(dep)}</b> تأمين بيرجعلك كامل عند الخروج لو مفيش تلفيات`, `<b>${money(dep)}</b> of this is a deposit, fully refunded at check-out if there is no damage`)}</p></div>`);
  }
  return r.join('');
}
// سعر الليلة لوحده: أيام عادية وويك إند
export function nightRatesHtml(c) {
  const p = stayPrice(c); const cell = (l, v) => `<div><span>${l}</span><b>${money(v)}</b></div>`;
  return `<div class="nt-rates">${p.wk !== p.base ? cell(tr('الليلة في الأيام العادية', 'Weekday night'), p.base) + cell(tr(`ليلة ${weekendLabel()}`, `${weekendLabel()} night`), p.wk) : cell(tr('سعر الليلة', 'Price per night'), p.base)}</div>`;
}

// صفوف تفاصيل السعر
export function priceRowsHtml(c, p) {
  const r = [];
  if (p.nights) {
    if (p.normN) r.push(`<div><span>${tr('أيام عادية', 'Weekdays')}: ${money(p.base)} × ${num(p.normN)}</span><b>${money(p.base * p.normN)}</b></div>`);
    if (p.wkN) r.push(`<div><span>${weekendLabel()}: ${money(p.wk)} × ${num(p.wkN)}</span><b>${money(p.wk * p.wkN)}</b></div>`);
    if (p.offN) r.push(`<div class="offer"><span>${tr('ليالي العرض', 'Offer nights')} × ${num(p.offN)}</span><b>${money(p.offRent)}</b></div>`);
    (p.seas || []).forEach((g) => r.push(`<div class="season"><span>${esc(g.name)} ${EN ? `× ${num(g.n)} ${g.n === 1 ? 'night' : 'nights'}` : g.n === 1 ? '(ليلة)' : g.n === 2 ? '(ليلتين)' : `× ${num(g.n)} ليالي`}</span><b>${money(g.sum)}</b></div>`));
    if (p.hk) r.push(`<div><span>+ ${tr('هاوس كيبنج', 'Housekeeping')}</span><b>${money(p.hk)}</b></div>`);
    r.push(payRowsHtml(p));
    return r.join('');
  } else {
    r.push(`<div><span>${tr('سعر الليلة (أيام الأسبوع)', 'Weeknight rate')}</span><b>${money(p.base)}</b></div>`);
    if (p.wk !== p.base) r.push(`<div><span>${tr(`ليلة ${weekendLabel()}`, `${weekendLabel()} night`)}</span><b>${money(p.wk)}</b></div>`);
    (p.offs || []).filter(isSeason).forEach((o) => r.push(`<div class="season"><span>${esc(seasonName(o))}: ${fmtRange(o.start_day, o.end_day)}</span><b>${money(o.price)} ${tr('/ الليلة', '/ night')}</b></div>`));
    (p.offs || []).filter((o) => !isSeason(o)).forEach((o) => r.push(`<div class="offer"><span>${tr('عرض', 'Offer')}: ${fmtRange(o.start_day, o.end_day)}</span><b>${money(o.price)} ${tr('/ الليلة', '/ night')}</b></div>`));
    if (c.housekeeping_fee) r.push(`<div><span>${tr('هاوس كيبنج (مرة واحدة للحجز)', 'Housekeeping (once per booking)')}</span><b>${money(c.housekeeping_fee)}</b></div>`);
  }
  if (p.deposit) r.push(`<div class="dep"><span>${tr('تأمين مسترد', 'Refundable deposit')}<small>${T('depositNote')}</small></span><b>${money(p.deposit)}</b></div>`);
  return r.join('');
}

// ---------- الهيدر ----------
export async function bar({ back, close, title, float } = {}) {
  const s = await getSettings();
  UNITS = UNITS_CFG();
  const br = BRAND();
  const el = $('#bar');
  el.className = float ? 'bar bar-float' : 'bar';
  if (float) {
    const onScroll = () => el.classList.toggle('scrolled', window.scrollY > 40);
    window.addEventListener('scroll', onScroll, { passive: true }); onScroll();
  }
  const left = close ? `<a class="bar-btn" href="${close}" aria-label="${tr('إغلاق', 'Close')}">${x()}</a>` : (back ? `<button class="bar-btn bar-lng" type="button" lang="${EN ? 'ar' : 'en'}" aria-label="${EN ? 'عربي' : 'English'}">${EN ? 'ع' : 'EN'}</button>` : '');
  el.innerHTML = `<div class="wrap">
    ${back ? `<a class="bar-btn" href="${back}" aria-label="${tr('رجوع', 'Back')}">${arrowBack()}</a>` : ''}
    ${title && back ? `<span class="bar-title">${esc(title)}</span>` : `<a class="brand" href="index.html"><img src="${br.logo ? esc(img(br.logo)) : logo}" alt=""><span><b>${esc(br.name)}</b><small>${esc(br.latin)}</small></span></a>`}
    <nav class="bar-links" aria-label="${tr('القائمة', 'Menu')}"><a href="index.html">${esc(T('navHome'))}</a><a href="index.html#list">${esc(T('navBook'))}</a><a href="#contact">${esc(T('navContact'))}</a></nav>
    ${left}
  </div>`;
  el.querySelector('.bar-lng')?.addEventListener('click', () => setLang(EN ? 'ar' : 'en'));
  return s;
}
export const x = () => '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
export const arrowBack = () => '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';
export const arrowNext = () => '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 12H5M11 6l-6 6 6 6"/></svg>';
export const calIcon = () => '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>';

const SOCIAL = {
  facebook: ['فيسبوك', '<path d="M14 8h3V4h-3a4 4 0 0 0-4 4v3H7v4h3v6h4v-6h3l1-4h-4V8z"/>'],
  instagram: ['إنستجرام', '<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="0.6" fill="currentColor"/>'],
  tiktok: ['تيك توك', '<path d="M14 3v11.5a3.5 3.5 0 1 1-3.5-3.5"/><path d="M14 3c.5 2.8 2.3 4.6 5 5"/>'],
  whatsapp: ['واتساب', '<path d="M4 20l1.3-3.9A8 8 0 1 1 8 18.7z"/><path d="M9 9.5c.3 2 2.5 4.2 4.5 4.5l1-1.2 1.8.8c-.2 1-1 1.6-2 1.6-3 0-6-3-6-6 0-1 .6-1.8 1.6-2l.8 1.8z"/>'],
  phone: ['اتصال', '<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z"/>'],
};
const SOCIAL_EN = { facebook: 'Facebook', instagram: 'Instagram', tiktok: 'TikTok', whatsapp: 'WhatsApp', phone: 'Call' };
const safeUrl = (u) => (/^https?:\/\//i.test(u || '') ? u : '');
export function socialBtns(s) {
  const links = {
    facebook: safeUrl(s.facebook), instagram: safeUrl(s.instagram), tiktok: safeUrl(s.tiktok),
    whatsapp: s.whatsapp ? waLink(s) : '', phone: s.phone ? `tel:${String(s.phone).replace(/[^\d+]/g, '')}` : '',
  };
  const btns = Object.entries(SOCIAL).filter(([k]) => links[k]).map(([k, [label, path]]) =>
    `<a href="${esc(links[k])}" aria-label="${EN ? SOCIAL_EN[k] : label}" title="${EN ? SOCIAL_EN[k] : label}"${k === 'phone' ? '' : ' target="_blank" rel="noopener"'}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${path}</svg></a>`).join('');
  return { links, btns };
}
export function footer(s) {
  const el = $('#contact');
  if (!el) return;
  el.className = 'foot';
  const { links, btns } = socialBtns(s);
  el.innerHTML = `<div class="wrap">
    ${btns && SHOW('socials') ? `<div class="foot-h"><b>${esc(T('footerTitle'))}</b><span></span></div><div class="socials">${btns}</div>` : ''}
    ${s.phone || s.whatsapp ? `<div class="foot-nums">${s.phone ? `<a href="${esc(links.phone)}">${tr('اتصال', 'Call')}: <span dir="ltr">${esc(s.phone)}</span></a>` : ''}${s.whatsapp ? `<a href="${esc(links.whatsapp)}" target="_blank" rel="noopener">${tr('واتساب', 'WhatsApp')}: <span dir="ltr">${esc(s.whatsapp)}</span></a>` : ''}</div>` : ''}
    <div class="foot-b"><span>© ${new Date().getFullYear()} ${esc(T('copyright'))}</span><span class="en">${esc(BRAND().latin)}</span></div></div>`;
}

// ---------- اللوحة السفلية ----------
// ---------- زرار الرجوع: كل نافذة بتفتح ليها خطوة في سجل المتصفح ----------
// الرجوع بيقفل آخر نافذة مفتوحة بس (مش بيطلّعك من الصفحة)
const LAYERS = []; let deadTop = false; // آخر نافذة اتقفلت بزرار ×، وخطوتها لسه في السجل
export function layer(closeFn) {
  const id = `L${Date.now()}${Math.random().toString(36).slice(2, 6)}`;
  try { if (history.state && history.state.dead) history.replaceState({ layer: id }, ''); else history.pushState({ layer: id }, ''); } catch { /* */ }
  LAYERS.push({ id, closeFn }); deadTop = false;
  return () => { // اتقفلت من جوه الصفحة (زرار ×)
    const i = LAYERS.findIndex((x) => x.id === id); if (i < 0) return;
    LAYERS.splice(i, 1);
    try { if (history.state && history.state.layer === id) { history.replaceState({ dead: true }, ''); deadTop = true; } } catch { /* */ }
  };
}
window.addEventListener('popstate', () => {
  const st = history.state || {}; const wasDead = deadTop; deadTop = false;
  // اقفل كل نافذة مالهاش خطوة في المكان اللي رجعنا له
  while (LAYERS.length && LAYERS[LAYERS.length - 1].id !== st.layer) { const top = LAYERS.pop(); top.closeFn(true); }
  // خطوة فاضية أو قديمة من نافذة اتقفلت قبل كده: عدّيها
  if (st.dead || (st.layer && !LAYERS.some((l) => l.id === st.layer))) history.back();
  // كان واقف على خطوة نافذة مقفولة: الرجوع يرجّعه فعلًا من أول مرة
  else if (wasDead && !st.layer && !st.home) history.back();
});

export function sheet(html, { label = '', onClose } = {}) {
  const scrim = document.createElement('div');
  scrim.className = 'scrim';
  scrim.innerHTML = `<div class="sheet" role="dialog" aria-modal="true" aria-label="${esc(label)}">${html}</div>`;
  const prevOverflow = document.body.style.overflow;
  document.body.style.overflow = 'hidden';
  let done = false; let unlayer = () => {};
  const close = (fromBack) => {
    if (done) return; done = true;
    scrim.remove();
    document.body.style.overflow = prevOverflow;
    document.removeEventListener('keydown', onKey);
    if (fromBack !== true) unlayer();
    onClose && onClose();
  };
  unlayer = layer(close);
  const onKey = (e) => { if (e.key === 'Escape') close(); };
  scrim.addEventListener('click', (e) => { if (e.target === scrim || e.target.closest('[data-close]')) close(); });
  document.addEventListener('keydown', onKey);
  document.body.appendChild(scrim);
  const first = scrim.querySelector('button, a, input');
  first && first.focus({ preventScroll: true });
  return { el: scrim.firstElementChild, close };
}

// ---------- معرض صور يتحرك لوحده ويتسحب يمين وشمال ----------
// على الموبايل المعرض بيحمّل المقاس المناسب، والصورة الكاملة لما العميل يكبّرها
const SMALL = Math.min(window.innerWidth, window.innerHeight) < 700;
// كل فيديو في المكان اللي محارب حطه فيه وسط الصور (pos)، ومن غير مكان بيبقى بعد الغلاف
export const mixMedia = (pics, videos, f = (v) => v) => { const out = [...pics]; videos.map((v, i) => ({ v, i, pos: Number.isInteger(v.pos) ? v.pos : i + 1 })).sort((a, b) => a.pos - b.pos).forEach(({ v, i, pos }) => out.splice(Math.min(pos, out.length), 0, f(v, i))); return out; };
export const chaletVideos = (c) => (Array.isArray(c.videos) ? c.videos : []).filter((v) => v && v.url && v.poster);
const PLAY = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8.5 5.6v12.8L18.6 12z"/></svg>';
export function videoBox(v) {
  const el = document.createElement('div');
  el.className = 'lb vbox';
  el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', tr('فيديو الشاليه', 'Chalet video'));
  el.innerHTML = `<video src="${esc(v.url)}" poster="${esc(img(v.poster))}" controls autoplay playsinline controlslist="nodownload"></video><p class="vbox-er" hidden>${tr('الفيديو ما اشتغلش. اتأكد من النت وجرّب تاني.', 'The video did not load. Check your connection and try again.')}</p><button class="lb-x" type="button" aria-label="${tr('إغلاق', 'Close')}">${x()}</button>`;
  const prev = document.body.style.overflow; document.body.style.overflow = 'hidden';
  document.body.appendChild(el);
  const vid = $('video', el); let done = false; let un = () => {};
  const close = (fromBack) => { if (done) return; done = true; vid.pause(); vid.removeAttribute('src'); vid.load(); el.remove(); document.body.style.overflow = prev; document.removeEventListener('keydown', onKey); if (fromBack !== true) un(); };
  const onKey = (e) => { if (e.key === 'Escape') close(); };
  un = layer(close);
  document.addEventListener('keydown', onKey);
  vid.addEventListener('error', () => { if (!done) $('.vbox-er', el).hidden = false; });
  $('.lb-x', el).addEventListener('click', () => close());
  el.addEventListener('click', (e) => { if (e.target === el) close(); });
  vid.play().catch(() => {}); $('.lb-x', el).focus({ preventScroll: true });
}
export function slidesHtml(pics, alt, cls = 'sheet-img', extra = '', videos = []) {
  const total = pics.length + videos.length;
  const vhtml = (v, i) => `<button type="button" class="vslide" data-video="${i}" data-src="${esc(v.url)}" data-poster="${esc(v.poster)}" aria-label="${tr('شغّل فيديو الشاليه', 'Play the chalet video')}"><img data-vp src="${esc(SMALL ? thumb(v.poster) : img(v.poster))}" alt="" loading="lazy" draggable="false"><span class="vplay">${PLAY}</span></button>`;
  return `<div class="${cls} slider" data-slider>
    <div class="slides">${mixMedia(pics.map((p, i) => `<img src="${esc(SMALL ? thumb(p) : img(p))}" data-full="${esc(img(p))}" ${i ? '' : 'fetchpriority="high" '}alt="${esc(alt)}${pics.length > 1 ? ` – ${tr('صورة', 'photo')} ${i + 1}` : ''}" ${i ? 'loading="lazy"' : ''} draggable="false">`), videos, vhtml).join('') || '<img alt="">'}</div>
    ${extra}
    ${total > 1 ? `<span class="count-pill" data-count>${num(1)} / ${num(total)}</span>
      <div class="sdots">${Array.from({ length: total }, (_, i) => `<i${i === 0 ? ' class="on"' : ''}></i>`).join('')}</div>` : ''}
  </div>`;
}
function thumbsHtml(pics) {
  return pics.length > 1 && SHOW('thumbs') ? `<div class="thumbs">${pics.map((p, i) => `<button type="button" data-i="${i}" aria-label="صورة ${i + 1}" aria-current="${i === 0}"><img src="${esc(thumb(p))}" alt="" loading="lazy"></button>`).join('')}</div>` : '';
}
export function wireSlider(root, { interval = 3500 } = {}) {
  const box = $('[data-slider]', root);
  if (!box) return;
  const track = $('.slides', box);
  const n = track.children.length;
  const count = $('[data-count]', box);
  const dots = $$('.sdots i', box);
  const thumbs = $$('.thumbs button', root);
  let cur = 0; let hold = 0; let t;
  const w = () => track.clientWidth || 1;
  const mark = (i) => {
    if (i === cur) return;
    cur = i;
    if (count) count.textContent = `${num(i + 1)} / ${num(n)}`;
    dots.forEach((d, j) => d.classList.toggle('on', j === i));
    thumbs.forEach((b, j) => b.setAttribute('aria-current', j === i));
    const tb = thumbs[i]; if (tb && tb.parentElement) { const r = tb.parentElement; r.scrollTo({ left: tb.offsetLeft - (r.clientWidth - tb.clientWidth) / 2, behavior: 'smooth' }); }
  };
  const go = (i, smooth = true) => {
    const k = (i + n) % n;
    mark(k);
    const left = k * w();
    try { track.scrollTo({ left, behavior: smooth ? 'smooth' : 'auto' }); } catch { track.scrollLeft = left; }
    setTimeout(() => { if (Math.abs(track.scrollLeft - left) > 4 && dragX === null) track.scrollLeft = left; }, 900);
  };
  track.addEventListener('scroll', () => mark(Math.min(n - 1, Math.max(0, Math.round(track.scrollLeft / w())))), { passive: true });
  thumbs.forEach((b) => b.addEventListener('click', () => { go(Number(b.dataset.i)); pause(); }));
  const pause = () => { hold = Date.now() + 6000; };
  ['pointerdown', 'touchstart', 'wheel'].forEach((ev) => track.addEventListener(ev, pause, { passive: true }));
  if (window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
    box.addEventListener('mouseenter', () => { hold = Infinity; });
    box.addEventListener('mouseleave', () => { hold = Date.now() + 1500; });
  }
  touchSwipe(box, '.slides');
  // سحب بالماوس على الكمبيوتر
  let dragX = null; let startLeft = 0; let startIdx = 0;
  // الضغط على الصورة يفتحها بمقاسها الكامل
  let downX = 0; let moved = false;
  track.addEventListener('pointerdown', (e) => { downX = e.clientX; moved = false; });
  track.addEventListener('pointermove', (e) => { if (Math.abs(e.clientX - downX) > 8) moved = true; });
  track.addEventListener('click', (e) => {
    const vb = e.target.closest('.vslide');
    if (vb) { if (moved && e.detail) return; hold = Date.now() + 8000; videoBox({ url: vb.dataset.src, poster: vb.dataset.poster }); return; }
    const im = e.target.closest('img');
    if (!im || moved) return;
    hold = Date.now() + 8000;
    const ims = [...track.querySelectorAll('img:not([data-vp])')];
    lightbox(ims.map((i) => i.dataset.full || i.currentSrc || i.src), ims.indexOf(im));
  });
  track.addEventListener('mousedown', (e) => { dragX = e.clientX; startLeft = track.scrollLeft; startIdx = cur; track.classList.add('drag'); e.preventDefault(); });
  window.addEventListener('mousemove', (e) => { if (dragX !== null) track.scrollLeft = startLeft - (e.clientX - dragX); });
  window.addEventListener('mouseup', (e) => {
    if (dragX === null) return;
    const d = e.clientX - dragX; dragX = null; track.classList.remove('drag');
    go(Math.abs(d) > 40 ? Math.min(n - 1, Math.max(0, startIdx + (d < 0 ? 1 : -1))) : startIdx);
  });
  if (n < 2 || !SHOW('autoplay')) return;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  t = setInterval(() => {
    if (!box.isConnected) return clearInterval(t);
    if (document.hidden || Date.now() < hold || dragX !== null) return;
    go(cur + 1, !reduce);
  }, interval);
}

// ---------- مشاركة الشاليه ----------
export const shareIcon = () => '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="M8.6 13.5l6.8 4M15.4 6.5l-6.8 4"/></svg>';
// لينك قصير بالكود: aqarmohareb.com/LH08 (نفس slugOf في scripts/build-share.mjs)
export function chaletUrl(c) { const s = String(c.code || '').replace(/[^A-Za-z0-9]/g, '').toUpperCase(); return new URL(s ? s : `c/${c.id}.html`, location.origin + location.pathname.replace(/[^/]*$/, '')).href; }
export async function shareChalet(c, villageName) {
  const url = chaletUrl(c);
  const title = `${c.title_en && EN ? c.title_en : c.title}${villageName ? ` – ${villageName}` : ''} | ${tr('عقار محارب', 'Aqar Mohareb')}`;
  const text = EN ? `Take a look at this chalet: ${c.title_en || c.title}${villageName ? ` in ${villageName}` : ''}` : `شوف الشاليه ده: ${c.title}${villageName ? ` في ${villageName}` : ''}`;
  if (navigator.share) { try { await navigator.share({ title, text, url }); return; } catch (e) { if (e && e.name === 'AbortError') return; } }
  const s = sheet(`<div class="sheet-handle"></div>
    <div class="sheet-top"><h2>${tr('شارك الشاليه', 'Share this chalet')}</h2><button class="x-btn" type="button" data-close aria-label="${tr('إغلاق', 'Close')}" style="background:var(--chip)">${x()}</button></div>
    <div class="sheet-pad" style="display:flex;flex-direction:column;gap:10px">
      <div class="share-link" dir="ltr">${esc(url)}</div>
      <button class="btn btn-dark btn-block" type="button" data-copy>${tr('نسخ اللينك', 'Copy link')}</button>
      <a class="btn btn-soft btn-block" href="https://wa.me/?text=${encodeURIComponent(`${text}\n${url}`)}" target="_blank" rel="noopener">${icon('whatsapp')} ${tr('ابعته على واتساب', 'Send on WhatsApp')}</a>
      <a class="btn btn-soft btn-block" href="https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}" target="_blank" rel="noopener">${tr('فيسبوك', 'Facebook')}</a>
    </div>`, { label: tr('مشاركة الشاليه', 'Share') });
  $('[data-copy]', s.el).addEventListener('click', async (e) => {
    try { await navigator.clipboard.writeText(url); } catch { const ta = document.createElement('textarea'); ta.value = url; document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove(); }
    e.currentTarget.textContent = tr('اتنسخ ✓', 'Copied');
  });
}

// ---------- عرض الصورة بمقاسها الكامل ----------
export function lightbox(srcs, start = 0) {
  const n = srcs.length;
  const el = document.createElement('div');
  el.className = 'lb';
  el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'عرض الصور');
  el.innerHTML = `<div class="lb-track">${srcs.map((u) => `<div class="lb-slide"><img src="${esc(u)}" alt="" draggable="false"></div>`).join('')}</div>
    <button class="lb-x" type="button" aria-label="إغلاق">${x()}</button>
    ${n > 1 ? `<span class="lb-count"></span>
      <button class="lb-nav lb-prev" type="button" aria-label="الصورة اللي قبل"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 6l-6 6 6 6"/></svg></button>
      <button class="lb-nav lb-next" type="button" aria-label="الصورة اللي بعد"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 6l6 6-6 6"/></svg></button>` : ''}`;
  const prevOverflow = document.body.style.overflow;
  document.body.style.overflow = 'hidden';
  document.body.appendChild(el);
  const track = $('.lb-track', el);
  const count = $('.lb-count', el);
  const w = () => track.clientWidth || 1;
  let cur = start;
  const show = () => { if (count) count.textContent = `${num(cur + 1)} / ${num(n)}`; };
  const go = (i, smooth = true) => { cur = (i + n) % n; track.scrollTo({ left: cur * w(), behavior: smooth ? 'smooth' : 'auto' }); show(); };
  track.addEventListener('scroll', () => { cur = Math.min(n - 1, Math.max(0, Math.round(track.scrollLeft / w()))); show(); }, { passive: true });
  requestAnimationFrame(() => go(start, false));
  let lbDone = false; let unlb = () => {};
  const close = (fromBack) => { if (lbDone) return; lbDone = true; el.remove(); document.body.style.overflow = prevOverflow; document.removeEventListener('keydown', onKey); if (fromBack !== true) unlb(); };
  unlb = layer(close);
  const onKey = (e) => { if (e.key === 'Escape') close(); if (e.key === 'ArrowRight') go(cur + 1); if (e.key === 'ArrowLeft') go(cur - 1); };
  document.addEventListener('keydown', onKey);
  $('.lb-x', el).addEventListener('click', close);
  $('.lb-prev', el)?.addEventListener('click', () => go(cur - 1));
  $('.lb-next', el)?.addEventListener('click', () => go(cur + 1));
  el.addEventListener('click', (e) => { if (e.target.classList.contains('lb-slide')) close(); });
  $('.lb-x', el).focus({ preventScroll: true });
}
function galleryHtml(pics, alt) {
  return slidesHtml(pics, alt, 'sheet-img', `<button class="x-btn" type="button" data-close aria-label="إغلاق">${x()}</button>`) + thumbsHtml(pics);
}
const wireGallery = (root) => wireSlider(root);
const uniq = (a) => a.filter(Boolean).filter((x, i, arr) => arr.indexOf(x) === i);

// معاينة القرية
export function villagePreview(v, { onChoose, chooseLabel = 'اختار القرية دي' } = {}) {
  const pics = uniq([v.cover_image, ...(v.gallery || [])]);
  const feats = (v.village_features || []).map((x) => x.features).filter(Boolean).sort((a, b) => a.sort_order - b.sort_order).slice(0, 8);
  const cs = v.chalets || [];
  const rentMin = Math.min(...cs.filter((c) => c.offer_type === 'rent' && c.price_night).map((c) => c.price_night));
  const s = sheet(`${galleryHtml(pics, v.name)}
    <div class="sheet-pad">
      <h2 class="h2" style="margin:0">${esc(v.name)}</h2>
      ${v.tagline ? `<div class="sub" style="font-size:13px">${esc(v.tagline)}</div>` : ''}
      ${v.description ? `<p class="prose" style="margin-top:8px">${esc(v.description)}</p>` : ''}
    </div>
    ${feats.length ? `<div class="sheet-pad" style="padding-top:0"><div class="feat-grid">${feats.map((f) => `<div class="feat">${icon(f.icon)}${esc(f.name)}</div>`).join('')}</div></div>` : ''}
    <div class="sheet-pad" style="padding-top:0"><div class="note-box"><span>${num(cs.length)} شاليه متاح</span>${isFinite(rentMin) ? `<b>يبدأ من ${money(rentMin)} / الليلة</b>` : ''}</div></div>
    <div class="sheet-actions">
      <button class="btn btn-dark" style="flex:1" type="button" data-choose>${chooseLabel}</button>
      <button class="btn btn-soft" type="button" data-close>رجوع</button>
    </div>`, { label: `معاينة ${v.name}` });
  wireGallery(s.el, pics);
  $('[data-choose]', s.el).addEventListener('click', () => { s.close(); onChoose && onChoose(v); });
  return s;
}

// معاينة الشاليه
export function chaletPreview(c, { onDates, detailsHref, villageName } = {}) {
  const pics = uniq([c.cover_image, ...(c.gallery || [])]);
  const feats = (c.chalet_features || []).map((x) => x.features).filter(Boolean).sort((a, b) => a.sort_order - b.sort_order);
  const isRent = c.offer_type === 'rent';
  const s = sheet(`${galleryHtml(pics, c.title)}
    <div class="sheet-pad">
      <div style="display:flex;align-items:center;justify-content:space-between;gap:8px"><span class="code">${esc(c.code)}</span>${SHOW('share') ? `<button class="share-btn" type="button" data-share aria-label="مشاركة الشاليه">${shareIcon()}<span>مشاركة</span></button>` : ''}</div>
      <h2 style="margin:2px 0 0;font-size:18px;font-weight:600">${esc(c.title)}</h2>
      <div class="sub">${esc(villageName || '')}${c.floor ? ` · ${esc(c.floor)}` : ''}</div>
      <div class="feat-grid" style="margin-top:12px">
        <div class="feat">${icon('bed')}${c.rooms != null ? (c.rooms === 0 ? 'استوديو' : `${num(c.rooms)} غرف`) : '—'}</div>
        <div class="feat">${icon('bath')}${c.bathrooms != null ? `${num(c.bathrooms)} حمام` : '—'}</div>
        <div class="feat">${icon('users')}${c.max_guests ? peopleW(c.max_guests) : '—'}</div>
        <div class="feat">${icon('eye')}${esc(c.view || '—')}</div>
      </div>
      ${feats.length ? `<div class="mini-tags" style="margin-top:10px">${feats.map((f) => `<span>${esc(f.name)}</span>`).join('')}</div>` : ''}
    </div>
    <div class="sheet-actions" style="flex-direction:column">
      <div class="price">${isRent ? `<b>${money(c.price_night)}</b><small>/ الليلة</small>` : `<b>${money(c.price_total)}</b>${c.down_payment ? `<small>مقدم ${money(c.down_payment)}</small>` : ''}`}</div>
      <div style="display:flex;gap:8px">
        ${isRent && onDates ? `<button class="btn btn-dark" style="flex:1" type="button" data-dates>اختار التواريخ</button>` : ''}
        <a class="btn ${isRent && onDates ? 'btn-soft' : 'btn-dark'}" style="${isRent && onDates ? '' : 'flex:1'}" href="${detailsHref}">كل التفاصيل</a>
      </div>
    </div>`, { label: `معاينة شاليه ${c.code}` });
  wireGallery(s.el, pics);
  const d = $('[data-dates]', s.el);
  d && d.addEventListener('click', () => { s.close(); onDates(c); });
  $('[data-share]', s.el)?.addEventListener('click', () => shareChalet(c, villageName));
  return s;
}

// سعر ليلة واحدة لشاليه: موسم أو عرض، وبعده الخميس والجمعة، وبعده السعر العادي
export const nightRate = (c, k) => { const o = dayRate(c, k); if (o) return Number(o.price); const w = Number(c.weekend_price); return w && isWeekendNight(parse(k)) ? w : Number(c.price_night) || 0; };

// ---------- تقويم الحجز ----------
// any: تقويم من غير شاليه معين (الصفحة الرئيسية). دالة بترجع سطر العدد للأيام المختارة
export async function calendarSheet(c, { from, to, guests = 2, onDone, villageName = '', steps = '', quick = false, any = null, dayMin = null } = {}) {
  // تقويم بطريقة Airbnb: الشهور تحت بعض بالسكرول، يوم الوصول والمغادرة دواير، والأيام اللي بينهم شريط واحد
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const R = RULES();
  const max = addDays(today, Number(R.windowDays) || 365);
  const maxG = c.max_guests || 10;
  let st = { from: from || null, to: to || null, guests: Math.min(guests, maxG) };
  const WD = EN ? ['Sat', 'Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri'] : ['سبت', 'أحد', 'اتنين', 'تلات', 'أربع', 'خميس', 'جمعة'];
  const nightsW = (n) => (EN ? `${num(n)} ${n === 1 ? 'night' : 'nights'}` : n === 1 ? 'ليلة واحدة' : n === 2 ? 'ليلتين' : `${num(n)} ${n < 11 ? 'ليالي' : 'ليلة'}`);
  // العروض الجاية: سطر واحد فوق التقويم بيشرحها، وأقل سعر بيظهر تحت
  const td0 = new Date(); const today0 = `${td0.getFullYear()}-${String(td0.getMonth() + 1).padStart(2, '0')}-${String(td0.getDate()).padStart(2, '0')}`;
  const OFFS = (Array.isArray(c._offers) ? c._offers : []).filter((o) => !isSeason(o) && o.end_day >= today0 && Number(o.price) > 0);
  const SEAS = (Array.isArray(c._offers) ? c._offers : []).filter((o) => isSeason(o) && o.end_day >= today0 && Number(o.price) > 0).sort((a, b) => a.start_day.localeCompare(b.start_day));
  const seaBanner = SEAS.map((o) => `<div class="ab-season">${esc(seasonName(o))} ${fmtRange(o.start_day, o.end_day)}: ${money(o.price)} ${tr('/ الليلة', '/ night')}</div>`).join('');
  const offMin = OFFS.length ? Math.min(...OFFS.map((o) => Number(o.price))) : null;
  const fromMin = offMin != null && offMin < Number(c.price_night) ? offMin : null;
  const offBanner = OFFS.length ? (() => {
    const a = OFFS.map((o) => (o.start_day < today0 ? today0 : o.start_day)).sort()[0];
    const b = OFFS.map((o) => o.end_day).sort().pop();
    return `<div class="ab-offer">${EN ? `Offer ${fmtRange(a, b)}: nights from ${money(offMin)}${fromMin ? ` instead of ${money(c.price_night)}` : ''}` : `عرض ${fmtRange(a, b)}: من ${money(offMin)}${fromMin ? ` بدل ${money(c.price_night)}` : ''}`}</div>`;
  })() : '';

  const s = sheet(`<div class="sheet-handle"></div>
    <div class="ab-top">
      <div>${steps ? `<p class="bk-st">${steps}</p>` : ''}<h2 data-title></h2><p class="ab-sub" data-sub></p></div>
      <button class="x-btn" type="button" data-close aria-label="${tr('إغلاق', 'Close')}">${x()}</button>
    </div>
    <div class="ab-nq" data-nights role="group" aria-label="${tr('عدد الليالي', 'Number of nights')}" hidden></div>
    <div class="ab-wd" aria-hidden="true">${WD.map((w, i) => `<span${isWeekendNight(new Date(2026, 0, 3 + i)) ? ' class="wk"' : ''}>${w}</span>`).join('')}</div>
    ${quick ? '' : `<div class="ab-key" aria-hidden="true"><span><i class="k-ok"></i>${tr('متاح، والسعر تحت اليوم', 'Available, price below')}</span>${OFFS.length ? `<span><i class="k-of"></i>${tr('عرض', 'Offer')}</span>` : ''}${SEAS.length ? `<span><i class="k-ss"></i>${SEAS.length === 1 ? esc(seasonName(SEAS[0])) : tr('سعر موسم', 'Holiday rate')}</span>` : ''}<span><i class="k-bk"></i>${tr('محجوز', 'Booked')}</span></div>`}
    ${quick ? '' : seaBanner}${offBanner}
    <div class="ab-months" data-months><div class="ab-loading">${tr('جاري تحميل الأيام المتاحة…', 'Loading availability…')}</div></div>
    <div class="ab-msg" data-msg aria-live="polite" hidden></div>
    <div class="ab-foot">
      <div class="ab-guests"><span>${tr('عدد الأفراد', 'Guests')} ${any ? '' : `<small>${tr('حتى', 'up to')} ${num(maxG)}</small>`}</span>
        <div class="ab-step"><button type="button" data-minus aria-label="${tr('تقليل', 'Remove')}">−</button><b data-g></b><button type="button" data-plus aria-label="${tr('زيادة', 'Add')}">+</button></div></div>
      <div class="ab-bar">
        <button type="button" class="ab-clear" data-reset>${tr('امسح التواريخ', 'Clear dates')}</button>
        <div class="ab-tot"><b data-total></b><small data-note></small></div>
        <button class="btn btn-dark ab-go" type="button" data-go>${tr('كمّل', 'Continue')}</button>
      </div>
    </div>`, { label: tr('تقويم الحجز', 'Booking calendar') });
  s.el.classList.add('ab-sheet');

  const box = $('[data-months]', s.el);
  const msg = $('[data-msg]', s.el);
  const { data } = any ? { data: [] } : await sb.from('blocked_dates').select('day').eq('chalet_id', c.id).gte('day', iso(today)).lte('day', iso(max));
  const booked = new Set((data || []).map((r) => r.day));
  // عدد الليالي بدوسة بعد يوم الوصول، عشان محدش يتلخبط بين الأيام والليالي
  const plus = (a, n) => iso(addDays(parse(a), n));
  const okN = (n) => n >= (Number(R.minNights) || 1) && !(Number(R.maxNights) && n > Number(R.maxNights)) && plus(st.from, n) <= iso(max) && free(st.from, plus(st.from, n));
  const wd = (k) => new Intl.DateTimeFormat(EN ? 'en-GB' : 'ar-EG', { weekday: 'long' }).format(parse(k));
  const NQ = $('[data-nights]', s.el);
  const drawN = () => {
    NQ.hidden = !st.from; if (!st.from) return;
    const n = st.to ? nightsBetween(st.from, st.to) : 0;
    NQ.innerHTML = [1, 2, 3, 4, 5].map((i) => `<button type="button" data-n="${i}" aria-pressed="${i === n}"${okN(i) ? '' : ' disabled'}>${EN ? `<b>${i}</b>${i === 1 ? 'night' : 'nights'}` : i === 1 ? '<b>١</b>ليلة' : i === 2 ? '<b>٢</b>ليلتين' : `<b>${num(i)}</b>ليالي`}</button>`).join('') + `<button type="button" data-n="more" aria-pressed="${n > 5}"><b>${n > 5 ? num(n) : '+'}</b>${tr('أكتر', 'More')}</button>`;
  };
  NQ.addEventListener('click', (e) => { const b = e.target.closest('[data-n]'); if (!b || b.disabled) return;
    if (b.dataset.n === 'more') { st.to = null; paint(); say(tr('دوس في التقويم على اليوم اللي هتمشي فيه.', 'Tap the day you leave on the calendar.')); return; }
    say(''); st.to = plus(st.from, Number(b.dataset.n)); paint(); });
  const oneNight = () => { if (!st.from || !st.to || nightsBetween(st.from, st.to) !== 1 || !okN(2)) return;
    msg.classList.add('ask'); msg.innerHTML = `<span>${tr(`كده ليلة واحدة: هتبات ${wd(st.from)}، وتمشي ${wd(st.to)}.`, `That is one night: you stay ${wd(st.from)} and leave ${wd(st.to)}.`)}</span><span class="ab-ask"><button type="button" class="btn btn-dark" data-yes>${tr(`أبات ${wd(st.to)} كمان`, `Stay ${wd(st.to)} too`)}</button><button type="button" class="btn btn-soft" data-no>${tr('تمام، ليلة', 'One night is fine')}</button></span>`; msg.hidden = false;
    $('[data-yes]', msg).onclick = () => { st.to = plus(st.from, 2); say(''); paint(); }; $('[data-no]', msg).onclick = () => say(''); };
  const free = (a, b) => { for (let d = parse(a); d < parse(b); d = addDays(d, 1)) if (booked.has(iso(d))) return false; return true; };
  const say = (m) => { msg.classList.remove('ask'); msg.textContent = m; msg.hidden = !m; };
  const ask = (k) => {
    msg.classList.add('ask');
    msg.innerHTML = `<span>${tr(`تغيّر يوم الوصول لـ ${fmtDay(k)} بدل ${fmtDay(st.from)}؟`, `Change check-in to ${fmtDay(k)} instead of ${fmtDay(st.from)}?`)}</span><span class="ab-ask"><button type="button" class="btn btn-dark" data-yes>${tr('أيوه، غيّره', 'Yes, change')}</button><button type="button" class="btn btn-soft" data-no>${tr('لأ', 'No')}</button></span>`;
    msg.hidden = false;
    $('[data-yes]', msg).onclick = () => { st.from = k; say(''); paint(); };
    $('[data-no]', msg).onclick = () => say('');
  };

  // سعر كل ليلة تحت اليوم: العرض الخاص الأول، وبعده سعر الخميس والجمعة، وبعده السعر العادي
  const PRICED = !!dayMin || (c.offer_type !== 'sale' && Number(c.price_night) > 0);
  const nightPrice = (date, k) => {
    if (!PRICED) return null;
    if (dayMin) { const v = dayMin(k, st.guests); return v ? { v, off: false } : null; }
    const o = dayRate(c, k);
    if (o) return { v: Number(o.price), off: !isSeason(o), ssn: isSeason(o) };
    const base = Number(c.price_night);
    const wk = c.weekend_price != null && c.weekend_price !== '' ? Number(c.weekend_price) : base;
    return { v: isWeekendNight(date) ? wk : base, off: false };
  };
  // الشهور مرة واحدة، وبعدين بنغيّر الكلاسات بس (سريع)
  const months = [];
  for (let m = new Date(today.getFullYear(), today.getMonth(), 1); m <= max; m = new Date(m.getFullYear(), m.getMonth() + 1, 1)) months.push(m);
  box.innerHTML = months.map((m) => {
    // الأسابيع اللي فاتت من الشهر ده مش بتتعرض، عشان اسم الشهر والأيام المتاحة يبانوا على طول
    const lead = (m.getDay() + 1) % 7; const d0 = m <= today ? Math.max(1, Math.floor((lead + today.getDate() - 1) / 7) * 7 - lead + 1) : 1; const off = d0 > 1 ? 0 : lead; const n = new Date(m.getFullYear(), m.getMonth() + 1, 0).getDate();
    let h = '';
    for (let i = 0; i < off; i++) h += '<span class="ab-e"></span>';
    for (let d = d0; d <= n; d++) {
      const date = new Date(m.getFullYear(), m.getMonth(), d); const k = iso(date);
      const past = date < today || date > max; const isB = booked.has(k);
      const pr = !past && !isB ? nightPrice(date, k) : null;
      h += `<button type="button" class="ab-d${past ? ' past' : ''}${isB ? ' booked' : ''}${PRICED ? ' has-p' : ''}${pr && pr.off ? ' off' : ''}${pr && pr.ssn ? ' ssn' : ''}" data-day="${k}" ${past || isB ? 'disabled' : ''} aria-label="${fmtDay(k)}${isB ? tr('، محجوز', ', booked') : ''}${pr ? `، ${pr.v} ${tr('جنيه', 'EGP')}` : ''}"><span>${num(d)}</span>${isB && !past ? `<em class="bk">${tr('محجوز', 'Booked')}</em>` : PRICED ? `<em>${pr ? num(pr.v) : ''}</em>` : ''}</button>`;
    }
    return `<section class="ab-m" data-m="${iso(m).slice(0, 7)}"><h3>${MONTHS[m.getMonth()]} ${EN ? m.getFullYear() : String(m.getFullYear()).replace(/\d/g, (x) => '٠١٢٣٤٥٦٧٨٩'[x])}</h3><div class="ab-g">${h}</div></section>`;
  }).join('');
  const cells = [...box.querySelectorAll('[data-day]')];

  // عدد الأفراد اتغير: أقل سعر لكل يوم بيتحسب للشاليهات اللي تكفيهم
  let gP = st.guests;
  const reprice = () => { if (!dayMin || gP === st.guests) return; gP = st.guests; cells.forEach((b) => { if (b.classList.contains('past')) return; const v = dayMin(b.dataset.day, st.guests); b.querySelector('em').textContent = v ? num(v) : ''; }); };
  function paint() {
    reprice();
    cells.forEach((b) => {
      const k = b.dataset.day;
      const st0 = k === st.from; const en0 = k === st.to;
      b.classList.toggle('start', st0); b.classList.toggle('end', en0);
      b.classList.toggle('range', !!(st.from && st.to && st.from !== st.to));
      b.classList.toggle('in', !!(st.from && st.to && k > st.from && k < st.to));
      b.setAttribute('aria-pressed', st0 || en0 ? 'true' : 'false');
      // يوم محجوز ينفع يبقى يوم مغادرة: كل الليالي من الوصول لحد اليوم اللي قبله فاضية
      if (b.classList.contains('booked') && !b.classList.contains('past')) {
        const co = !!(st.from && k > st.from && (!st.to || en0 || k === iso(addDays(parse(st.to), 1))) && free(st.from, k));
        // بعد اختيار الوصول: الأيام المحجوزة بعده تتداس عشان تظهر رسالة واضحة لو مش نافعة كيوم مغادرة
        b.disabled = !(st.from && !st.to && k > st.from) && !co; b.classList.toggle('co', co);
        b.setAttribute('aria-disabled', co ? 'false' : 'true');
        const em = b.querySelector('em'); if (em) em.textContent = co ? tr('مغادرة', 'Check-out') : tr('محجوز', 'Booked');
      }
    });
    const n = st.from && st.to ? nightsBetween(st.from, st.to) : 0;
    const pr = n ? stayPrice(c, st.from, st.to) : null;
    $('[data-title]', s.el).textContent = n ? nightsW(n) : st.from ? tr('هتقعد كام ليلة؟', 'How many nights?') : quick ? tr('هتيجي إمتى؟', 'When are you coming?') : tr('اختار يوم الوصول', 'Select check-in date');
    $('[data-sub]', s.el).textContent = n ? (n <= 3 ? tr(`هتبات ${Array.from({ length: n }, (_, i) => wd(plus(st.from, i))).join(' و')}، وتمشي ${wd(st.to)} ${fmtDay(st.to)}`, `You stay ${Array.from({ length: n }, (_, i) => wd(plus(st.from, i)).slice(0, 3)).join(', ')} and leave ${wd(st.to)}, ${fmtDay(st.to)}`) : tr(`تيجي ${wd(st.from)} ${fmtDay(st.from)}، وتمشي ${wd(st.to)} ${fmtDay(st.to)}`, `Arrive ${fmtDay(st.from)}, leave ${fmtDay(st.to)}`))
      : st.from ? `${tr('هتيجي', 'You arrive')} ${wd(st.from)} ${fmtDay(st.from)}${Number(R.minNights) > 1 ? ` · ${tr('أقل مدة', 'Minimum stay')} ${nightsW(Number(R.minNights))}` : ''}`
        : quick ? (dayMin ? tr('دوس على يوم الوصول. تحت كل يوم أقل سعر لليلة', 'Tap your arrival day. Lowest nightly price shown') : tr('دوس على اليوم اللي هتيجي فيه', 'Tap the day you arrive')) : `${tr('شاليه', 'Chalet')} ${esc(c.code || '')}${villageName ? ` · ${villageName}` : ''} · ${T('checkin')}`;
    $('[data-g]', s.el).textContent = num(st.guests);
    $('[data-minus]', s.el).disabled = st.guests <= 1;
    $('[data-plus]', s.el).disabled = st.guests >= maxG;
    $('[data-reset]', s.el).disabled = !st.from;
    $('[data-total]', s.el).textContent = n ? money(pr.total) : `${fromMin ? tr('من ', 'From ') : ''}${money(fromMin || c.price_night)} ${tr('/ الليلة', '/ night')}`;
    $('[data-note]', s.el).textContent = n ? `${tr('الإجمالي', 'Total')}${pr.hk ? tr(' شامل هاوس كيبنج', ' incl. housekeeping') : ''}${pr.deposit ? tr(`، + ${money(pr.deposit)} تأمين مسترد`, ` · + ${money(pr.deposit)} refundable deposit`) : ''}`
      : (c.weekend_price && Number(c.weekend_price) !== Number(c.price_night) ? `${weekendLabel()} ${money(c.weekend_price)}` : '');
    $('[data-go]', s.el).disabled = !n; drawN();
    cells.forEach((b) => { const k = b.dataset.day; const t = k === st.from ? tr('الوصول', 'Arrive') : k === st.to ? tr('المغادرة', 'Leave') : ''; if (t) b.dataset.tag = t; else delete b.dataset.tag; });
    if (any) { $('[data-total]', s.el).textContent = n ? any(st) : ''; $('[data-note]', s.el).textContent = ''; const g = $('[data-go]', s.el); g.textContent = !st.from && from ? tr('اعرض الكل', 'Show all') : tr('اعرضهم', 'Show'); g.disabled = !n && !(from && !st.from); }
  }
  box.addEventListener('click', (e) => {
    const b = e.target.closest('[data-day]');
    if (!b || b.disabled) return;
    const k = b.dataset.day; say('');
    if (booked.has(k)) {
      if (!(st.from && k > st.from)) return;
      if (!free(st.from, k)) { say(tr('فيه أيام محجوزة في الفترة دي. اختار يوم مغادرة أقرب.', 'Some nights in between are booked. Pick an earlier check-out.')); paint(); return; }
      if (nightsBetween(st.from, k) < (Number(R.minNights) || 1)) say(tr(`أقل مدة للحجز ${nightsW(Number(R.minNights))}.`, `Minimum stay is ${nightsW(Number(R.minNights))}.`));
      else if (Number(R.maxNights) && nightsBetween(st.from, k) > Number(R.maxNights)) say(tr(`أقصى مدة للحجز ${nightsW(Number(R.maxNights))}.`, `Maximum stay is ${nightsW(Number(R.maxNights))}.`));
      else st.to = k;
      paint(); return;
    }
    // دوسة على اليوم اللي بعد آخر يوم: نزوّد يوم (عشان اللي بيدوس على الأيام واحد واحد)
    if (st.from && st.to && k === iso(addDays(parse(st.to), 1)) && free(st.from, k) && !(Number(R.maxNights) && nightsBetween(st.from, k) > Number(R.maxNights))) { st.to = k; }
    // دوسة على اليوم اللي قبل يوم الوصول: نسأل الأول قبل ما نغيّر يوم الوصول
    else if (st.from && k === iso(addDays(parse(st.from), -1)) && (!st.to || free(k, st.to))) { ask(k); return; }
    // دوسة على آخر يوم تاني: نشيل يوم
    else if (st.from && st.to && k === st.to && nightsBetween(st.from, st.to) > Math.max(1, Number(R.minNights) || 1)) { st.to = iso(addDays(parse(st.to), -1)); }
    else if (!st.from || st.to || k <= st.from) { st.from = k; st.to = null; }
    else if (!free(st.from, k)) { say(tr('فيه أيام محجوزة في الفترة دي. اختار يوم مغادرة أقرب.', 'Some nights in between are booked. Pick an earlier check-out.')); }
    else if (nightsBetween(st.from, k) < (Number(R.minNights) || 1)) { say(tr(`أقل مدة للحجز ${nightsW(Number(R.minNights))}.`, `Minimum stay is ${nightsW(Number(R.minNights))}.`)); }
    else if (Number(R.maxNights) && nightsBetween(st.from, k) > Number(R.maxNights)) { say(tr(`أقصى مدة للحجز ${nightsW(Number(R.maxNights))}.`, `Maximum stay is ${nightsW(Number(R.maxNights))}.`)); }
    else st.to = k;
    paint(); if (st.to === k) oneNight();
  });
  $('[data-reset]', s.el).addEventListener('click', () => { st.from = null; st.to = null; say(''); paint(); });
  $('[data-plus]', s.el).addEventListener('click', () => { st.guests = Math.min(maxG, st.guests + 1); paint(); });
  $('[data-minus]', s.el).addEventListener('click', () => { st.guests = Math.max(1, st.guests - 1); paint(); });
  $('[data-go]', s.el).addEventListener('click', () => { s.close(); onDone && onDone({ ...st }); });
  if (st.from && st.to && !free(st.from, st.to)) { st.to = null; say(tr('التواريخ اللي كنت مختارها بقت محجوزة. اختار تاني.', 'Your earlier dates are now booked. Please choose again.')); }
  const goMonth = () => { const sec = st.from && box.querySelector(`[data-m="${st.from.slice(0, 7)}"]`); if (sec) { box.scrollTop = sec.offsetTop - box.offsetTop; return; } };
  paint();
  // افتح على شهر الوصول لو متحدد
  goMonth();
  return s;
}

export function statusBadge(s) {
  return { available: `<span class="badge b-ok">${tr('متاح', 'Available')}</span>`, reserved: `<span class="badge b-warn">${tr('محجوز', 'Booked')}</span>`, sold: `<span class="badge b-off">${tr('تم البيع', 'Sold')}</span>` }[s] || '';
}

// ---------- وصف الشاليه في سطر واضح (بيتكتب لوحده من بيانات الشاليه) ----------
export const roomsWord = (r) => (EN ? (r === 0 ? 'Studio' : r === 1 ? '1 bedroom' : r != null ? `${r} bedrooms` : '') : r === 0 ? 'استوديو' : r === 1 ? 'غرفة' : r === 2 ? 'غرفتين' : r != null ? `${num(r)} غرف` : '');
export function chaletHeadline(c) {
  const u = roomsWord(c.rooms);
  // الفيلا بتتكتب «فيلا ٣ غرف» مش «شاليه ٣ غرف»
  if (EN) return [c.is_villa ? (c.rooms ? `${c.rooms}-bedroom villa` : 'Villa') : c.rooms === 0 ? 'Studio' : c.rooms != null ? `${c.rooms}-bedroom chalet` : 'Chalet', vt(c.floor)].filter(Boolean).join(' · ');
  return [c.is_villa ? (u ? `فيلا ${u}` : 'فيلا') : u ? (c.rooms === 0 ? 'استوديو' : `شاليه ${u}`) : 'شاليه', c.floor].filter(Boolean).join(' · ');
}
// عنوان صفحة الشاليه: «الاسم · الكود». لو الاسم هو الكود (زي La_09) يبقى «النوع · الكود»، ولو الكود نفسه اسم (زي Alzuhur) يتكتب مرة واحدة
export function chaletTitle(c) {
  const code = String(c.code || '').trim(); const name = String((EN ? c.title_en : c.title) || '').trim();
  if (name && name !== code) return code && !name.includes(code) ? `${name} · ${code}` : name;
  if (name && !/^[A-Za-z]{1,3}_?[A-Za-z]?\.?\d+$/.test(name)) return name;
  return [chaletHeadline(c), code].filter(Boolean).join(' · ');
}
// العدد والمعدود: فرد واحد، فردين، ٣ أفراد، ١١ فرد
export const peopleW = (n) => (n === 1 ? 'فرد واحد' : n === 2 ? 'فردين' : `${num(n)} ${n < 11 ? 'أفراد' : 'فرد'}`);
export const nightsN = (n) => (n === 1 ? 'ليلة واحدة' : n === 2 ? 'ليلتين' : `${num(n)} ${n < 11 ? 'ليالي' : 'ليلة'}`);
export function chaletSubline(c) {
  if (EN) return [c.max_guests ? `Sleeps ${c.max_guests}` : '', c.view ? `${vt(c.view)} view` : ''].filter(Boolean).join(' · ');
  return [c.max_guests ? `يكفي ${peopleW(c.max_guests)}` : '', c.view ? `فيو ${c.view}` : ''].filter(Boolean).join(' · ');
}

// ---------- كارت الشاليه (النتائج، صفحة القرية، الرئيسية) ----------
const chev = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
export function chaletCardHtml(c, { rate, village = true } = {}) {
  const feats = (c.chalet_features || []).map((x) => x.features).filter(Boolean).sort((a, b) => a.sort_order - b.sort_order).slice(0, 2);
  const rent = c.offer_type === 'rent';
  const ps = cardMedia(c);
  const sub = chaletSubline(c);
  return `<article class="rcard">
    <div class="media">
      <div class="mslides" dir="ltr">${cardImgs(ps, chaletHeadline(c))}</div>
      ${ps.length > 1 ? `<button class="marr prev" type="button" data-mv="-1" aria-label="${tr('الصورة اللي قبلها', 'Previous photo')}">${chev('M15 6l-6 6 6 6')}</button><button class="marr next" type="button" data-mv="1" aria-label="${tr('الصورة اللي بعدها', 'Next photo')}">${chev('M9 6l6 6-6 6')}</button><div class="mdots">${ps.map((_, i) => `<i${i ? '' : ' class="on"'}></i>`).join('')}</div>` : ''}
      <a class="peek" href="chalet.html?id=${c.id}" aria-label="${tr('تفاصيل شاليه', 'Details, chalet')} ${esc(c.code)}">${icon('eye')}${tr('التفاصيل', 'Details')}</a>
    </div>
    <a class="info" href="chalet.html?id=${c.id}">
      <div style="display:flex;align-items:center;justify-content:space-between;gap:6px"><span class="code">${esc(c.code)}</span>${rent && c.status === 'available' && nextFree(c) ? `<span class="badge b-ok">${esc(freeLabel(nextFree(c)))}</span>` : rent && c.status === 'available' ? '' : statusBadge(c.status)}</div>
      <span class="ttl">${esc(chaletHeadline(c))}</span>
      ${rate ? `<span style="font-size:12px;color:#8A6D35;font-weight:600">★ ${num((rate.s / rate.n).toFixed(1))} <span style="color:var(--muted);font-weight:400">(${num(rate.n)})</span></span>` : ''}
      <span class="sub">${[village ? c.villages?.name : '', sub].filter(Boolean).map(esc).join(' · ')}</span>
      ${feats.length ? `<div class="mini-tags">${feats.map((f) => `<span>${esc(L(f, 'name'))}</span>`).join('')}</div>` : ''}
      <div class="bottom">
        <div class="price">${rent ? `<small>${tr('تبدأ من', 'From')}</small><b>${money(c.price_night)}</b><small>${tr('/ الليلة', '/ night')}</small>` : `<b>${money(c.price_total)}</b><small>${c.installment_period ? `${tr('تقسيط', 'Installments')} ${esc(c.installment_period)}` : tr('السعر الإجمالي', 'Total price')}</small>`}</div>
      </div>
      ${feesLine(c) ? `<p class="x-fees">${esc(feesLine(c))}</p>` : ''}
    </a>
  </article>`;
}
// اللي بيظهر في الكارت: ٨ بالكتير بنفس ترتيب محارب، والفيديوهات دايمًا منهم
export const cardMedia = (c) => {
  const m = mixMedia([c.cover_image, ...(c.gallery || [])].filter(Boolean).filter((x, i, a) => a.indexOf(x) === i), chaletVideos(c));
  for (let i = m.length - 1; i > 0 && m.length > 8; i--) if (typeof m[i] === 'string') m.splice(i, 1);
  return m;
};
// صور الكارت: الأولى بس بتتحمل، والباقي (data-src) لما العميل يقرّب يسحب
export const cardImgs = (ps, name, eager = false) => (ps.length ? ps : ['']).map((u, i) => (u && u.url ? `<span class="vslide" role="button" tabindex="0" data-src="${esc(u.url)}" data-poster="${esc(u.poster)}" aria-label="${tr('شغّل فيديو الشاليه', 'Play the chalet video')}"><img ${i ? 'data-src' : 'src'}="${esc(thumb(u.poster))}" alt="" draggable="false"><span class="vplay">${PLAY}</span></span>` : `<img ${i ? 'data-src' : 'src'}="${esc(thumb(u))}" alt="${i ? '' : `${esc(name)} – ${tr('صورة', 'photo')} 1`}"${i ? '' : eager ? ' fetchpriority="high"' : ' loading="lazy"'} draggable="false">`)).join('');
const fillTo = (tr, k) => { for (let i = 0; i <= Math.min(k, tr.children.length - 1); i++) { const k0 = tr.children[i]; const m = k0.classList.contains('vslide') ? k0.firstElementChild : k0; if (m.dataset.src) { m.src = m.dataset.src; m.removeAttribute('data-src'); } } };
// الكارت اللي العميل واقف عنده ثانية: نجهز صورته التانية بس، عشان السحب يبقى ناعم
const seen2 = 'IntersectionObserver' in window ? new IntersectionObserver((es) => es.forEach((e) => {
  const m = e.target; clearTimeout(m._t);
  if (e.isIntersecting) m._t = setTimeout(() => { fillTo(m, 1); seen2.unobserve(m); }, 900);
}), { threshold: 0.6 }) : null;
// السحب بالصباع بنعمله بنفسنا: المتصفحات اللي جوه الأبلكيشنات والآيفون كانت أوقات بتمنع سحب الصور
// root: أي عنصر، sel: شريط الصور جواه. الطالع والنازل سايبينه للصفحة
export function touchSwipe(root, sel) {
  let s = null; let block = 0;
  root.addEventListener('touchstart', (e) => {
    const el = e.touches.length === 1 && e.target.closest && e.target.closest(sel); s = null;
    if (!el || el.children.length < 2) return;
    cancelAnimationFrame(el._sw); const w = el.clientWidth || 1; const p = e.touches[0];
    s = { el, w, x: p.clientX, y: p.clientY, k: Math.round(el.scrollLeft / w), left: el.scrollLeft, dir: 0, t: e.timeStamp };
  }, { passive: true });
  root.addEventListener('touchmove', (e) => {
    if (!s) return; if (e.touches.length > 1) { if (s.dir === 1) end(0); s = null; return; }
    const dx = e.touches[0].clientX - s.x; const dy = e.touches[0].clientY - s.y;
    if (!s.dir) { if (Math.abs(dx) < 7 && Math.abs(dy) < 7) return; s.dir = Math.abs(dx) > Math.abs(dy) ? 1 : 2; if (s.dir === 1) s.el.style.scrollSnapType = 'none'; }
    if (s.dir !== 1) return;
    if (e.cancelable) e.preventDefault(); s.dx = dx;
    s.el.scrollLeft = Math.min((s.k + 1) * s.w, Math.max((s.k - 1) * s.w, s.left - dx));
  }, { passive: false });
  const end = (ts) => {
    const { el, w, k, dx = 0, t } = s; const fast = ts && ts - t < 300 && Math.abs(dx) > 24;
    const to = Math.min(el.children.length - 1, Math.max(0, k + (Math.abs(dx) > w * 0.22 || fast ? (dx < 0 ? 1 : -1) : 0))) * w;
    const from = el.scrollLeft; const t0 = performance.now(); block = Date.now() + 350;
    const go = (now) => { const q = Math.min(1, (now - t0) / 240); el.scrollLeft = from + (to - from) * (1 - (1 - q) ** 3); if (q < 1) el._sw = requestAnimationFrame(go); else { el.scrollLeft = to; el.style.scrollSnapType = ''; } };
    el._sw = requestAnimationFrame(go);
  };
  const up = (e) => { if (s && s.dir === 1) end(e.timeStamp); s = null; };
  root.addEventListener('touchend', up); root.addEventListener('touchcancel', up);
  root.addEventListener('click', (e) => { if (Date.now() < block && e.target.closest(sel)) { e.preventDefault(); e.stopPropagation(); } }, true);
}
// أسهم ونقط صور الكروت
export function wireCards(list) {
  touchSwipe(list, '.mslides');
  const watch = () => { if (seen2) list.querySelectorAll('.mslides').forEach((m) => { if (!m._w) { m._w = 1; seen2.observe(m); } }); };
  watch(); new MutationObserver(watch).observe(list, { childList: true, subtree: true });
  const near = (e) => { const m = e.target.closest && e.target.closest('.media'); const sl = m && m.querySelector('.mslides'); if (sl) fillTo(sl, Math.round(sl.scrollLeft / (sl.clientWidth || 1)) + 2); };
  list.addEventListener('touchstart', near, { passive: true }); list.addEventListener('pointerover', near, { passive: true });
  const play = (e) => { const v = e.target.closest && e.target.closest('.mslides .vslide'); if (!v || e.defaultPrevented) return; e.preventDefault(); e.stopPropagation(); videoBox({ url: v.dataset.src, poster: v.dataset.poster }); };
  list.addEventListener('click', play, true);
  list.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') play(e); }, true);
  list.addEventListener('click', (e) => {
    const mv = e.target.closest('[data-mv]');
    if (!mv) return;
    e.preventDefault(); e.stopPropagation();
    const tr = mv.parentElement.querySelector('.mslides');
    const w = tr.clientWidth || 1;
    const k = Math.min(tr.children.length - 1, Math.max(0, Math.round(tr.scrollLeft / w) + Number(mv.dataset.mv)));
    fillTo(tr, k + 1); tr.scrollTo({ left: k * w, behavior: 'smooth' });
  }, true);
  list.addEventListener('scroll', (e) => {
    const tr = e.target;
    if (!tr.classList || !tr.classList.contains('mslides')) return;
    const i = Math.round(tr.scrollLeft / (tr.clientWidth || 1)); fillTo(tr, i + 2);
    tr.parentElement.querySelectorAll('.mdots i').forEach((d, j) => d.classList.toggle('on', j === i));
  }, true);
}

// ---------- كروت القرى (الرئيسية وأول خطوة في الحجز) ----------
export const chaletsCount = (n) => (n === 1 ? 'شاليه واحد' : n === 2 ? 'شاليهين' : n < 11 ? `${num(n)} شاليهات` : `${num(n)} شاليه`);
export const sortVillages = (list) => [...list].sort((a, b) => (b.chalets || []).length - (a.chalets || []).length);
export function villageCardsHtml(list, { pick = false, selected = '' } = {}) {
  return list.map((v) => {
    const n = (v.chalets || []).length;
    const inner = `<span class="vlogo"><img src="${esc(img(v.cover_image))}" alt="" loading="lazy"></span>
      <span class="vtx"><b>${esc(v.name)}</b><small>${n ? chaletsCount(n) : 'قريبًا'}</small></span>`;
    const info = `<a class="vc-info" href="village.html?v=${encodeURIComponent(v.slug || v.id)}" aria-label="تفاصيل قرية ${esc(v.name)}">${icon('eye')}<span>تفاصيل القرية</span></a>`;
    if (!n) return `<div class="vc-wrap"><button type="button" class="vc soon" data-soon="${esc(v.name)}">${inner}</button>${v.description ? info : ''}</div>`;
    return `<div class="vc-wrap">${pick
      ? `<button type="button" class="vc opt" role="radio" aria-checked="${v.id === selected}" data-v="${v.id}"><span class="vtick">${icon('check')}</span>${inner}</button>`
      : `<a class="vc" href="index.html#list">${inner}</a>`}${info}</div>`;
  }).join('');
}
// لوحة "قريبًا" لما يدوس على قرية لسه مفيهاش شاليهات
export async function soonSheet(name) {
  const s = await getSettings();
  sheet(`<div class="sheet-handle"></div><div class="soon-sheet">
    <h3>قرية ${esc(name)}</h3>
    <p>شاليهات القرية دي هتنزل على الويب سايت قريب. لو محتاج شاليه فيها دلوقتي، ابعتلنا ونشوفلك المتاح.</p>
    <a class="btn btn-dark btn-block" href="${waLink(s, `أهلًا، عايز أعرف الشاليهات المتاحة في قرية ${name}`)}" target="_blank" rel="noopener">${icon('whatsapp')} اسألنا على واتساب</a>
    <button type="button" class="btn btn-soft btn-block" data-close>تمام</button>
  </div>`, { label: `قرية ${name}` });
}

// ---------- كروت القرى في الرئيسية: كل قرية فيها زرارين واضحين ----------
export function villageHomeCardsHtml(list) {
  return list.map((v) => {
    const n = (v.chalets || []).length;
    const det = v.description ? `<a class="v2-btn soft" href="village.html?v=${encodeURIComponent(v.slug || v.id)}">${icon('eye')}تفاصيل القرية</a>` : '';
    const main = n
      ? `<a class="v2-btn dark" href="index.html#list">شوف الشاليهات ${arrowNext()}</a>`
      : `<button type="button" class="v2-btn dark" data-soon="${esc(v.name)}">${icon('whatsapp')}اسأل عن المتاح</button>`;
    const href = n ? 'index.html#list' : '#';
    return `<article class="v2">
      <a class="v2-logo" href="${href}"${n ? '' : ` data-soon="${esc(v.name)}"`}><img src="${esc(img(v.cover_image))}" alt="" loading="lazy">
        <span class="v2-badge ${n ? 'on' : ''}">${n ? `${chaletsCount(n)} متاحة` : 'قريبًا'}</span></a>
      <div class="v2-body">
        <b>${esc(v.name)}</b>
        ${v.tagline ? `<small>${esc(v.tagline)}</small>` : ''}
      </div>
      <div class="v2-acts">${main}${det}</div>
    </article>`;
  }).join('');
}

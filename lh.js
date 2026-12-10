import { sb, img, esc, num, money, waLink, FOCUS, getSettings, BRAND, EN, tr, vt, L, setLang } from './lib.js?v=24';
import { $, $$, params, footer, wireCards, sheet } from './ui.js?v=28';

try { sessionStorage.setItem('aqar-lux', '1'); } catch { /* */ }
// النصوص الثابتة في الصفحة: data-en فيها الترجمة
if (EN) {
  $$('[data-en]').forEach((el) => { el.innerHTML = el.dataset.en; });
  $$('[data-en-aria]').forEach((el) => el.setAttribute('aria-label', el.dataset.enAria));
}
const lb = $('#x-lang');
lb.textContent = EN ? 'ع' : 'EN';
lb.setAttribute('lang', EN ? 'ar' : 'en');
lb.setAttribute('aria-label', EN ? 'العربية' : 'English');
lb.addEventListener('click', () => setLang(EN ? 'ar' : 'en'));

const s = await getSettings();
footer(s);
{ const br = BRAND(); if (br.logo) $('#x-logo').src = img(br.logo); }
if (s.whatsapp) { const a = $('#x-wa'); a.href = waLink(s, tr('مرحبًا، أستفسر عن الإقامة في لا هاسياندا', 'Hello, I would like to ask about staying at La Hacienda')); a.target = '_blank'; a.rel = 'noopener'; }

const p = params();
const F = FOCUS() || '8f4519ca-b17a-41e9-abd7-86f532bf448f';
const st = { o: p.o === 'sale' ? 'sale' : 'rent', rooms: p.r != null && p.r !== '' ? Number(p.r) : 'all' };

const [{ data: v0 }, { data: cs }] = await Promise.all([
  sb.from('villages').select('id, name, name_en, tagline, tagline_en, description, description_en, map_url').eq('id', F).maybeSingle(),
  sb.from('chalets').select('*').eq('village_id', F).eq('is_visible', true),
]);
const v = v0 ? { ...v0, name: L(v0, 'name'), tagline: L(v0, 'tagline'), description: L(v0, 'description') } : null;
const ALL = cs || [];
if (v) document.title = `${v.name} | ${tr('عقار مُحارب', 'Aqar Mohareb')}`;

const guestsW = (n) => (EN ? `${n} ${n === 1 ? 'guest' : 'guests'}` : n === 1 ? 'ضيف واحد' : n === 2 ? 'ضيفان' : n < 11 ? `${num(n)} ضيوف` : `${num(n)} ضيفًا`);
const roomsW = (r) => (EN ? (r === 0 ? 'Studio' : r === 1 ? '1 bedroom' : r != null ? `${r} bedrooms` : '') : r === 0 ? 'استوديو' : r === 1 ? 'غرفة' : r === 2 ? 'غرفتين' : r != null ? `${num(r)} غرف` : '');
const bathW = (b) => (!b ? '' : EN ? `${b} ${b === 1 ? 'bathroom' : 'bathrooms'}` : b === 1 ? 'حمام' : b === 2 ? 'حمامان' : `${num(b)} حمامات`);
const nameOf = (c) => (L(c, 'title') && L(c, 'title').trim()) || (c.rooms === 0 ? tr('استوديو', 'Studio') : tr('شاليه', 'Chalet'));
const roomsOf = (c) => (c.rooms >= 4 ? 4 : Number(c.rooms) || 0);
const KIND = EN ? { 0: 'studios', 1: '1-bedroom chalets', 2: '2-bedroom chalets', 3: '3-bedroom chalets', 4: 'villas' } : { 0: 'استوديو', 1: 'شاليه غرفة', 2: 'شاليه غرفتين', 3: 'شاليه ٣ غرف', 4: 'فيلا' };
const ROOM_CH = EN
  ? [['all', 'All'], [0, 'Studio'], [1, '1 bedroom'], [2, '2 bedrooms'], [3, '3 bedrooms'], [4, 'Villa']]
  : [['all', 'الكل'], [0, 'استوديو'], [1, 'غرفة'], [2, 'غرفتين'], [3, '٣ غرف'], [4, 'فيلا أو أكثر']];
const countW = (n) => (EN ? (n === 0 ? 'Not available' : `${n} ${n === 1 ? 'chalet' : 'chalets'}`) : n === 0 ? 'غير متاح حاليًا' : n === 1 ? 'شاليه واحد' : n === 2 ? 'شاليهان' : `${num(n)} ${n < 11 ? 'شاليهات' : 'شاليه'}`);
const chev = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;

function card(c) {
  const ps = [c.cover_image, ...(c.gallery || [])].filter(Boolean).filter((x, i, a) => a.indexOf(x) === i).slice(0, 8);
  const href = `chalet.html?id=${c.id}`;
  const specs = [c.max_guests ? guestsW(c.max_guests) : '', roomsW(c.rooms), bathW(c.bathrooms)].filter(Boolean).join(' · ');
  let price;
  if (c.offer_type === 'sale') price = `<b>${money(c.price_total)}</b><span>${c.installment_period ? `${tr('تقسيط', 'Installments')} ${esc(c.installment_period)}` : tr('السعر الإجمالي', 'Total price')}</span>`;
  else price = `<span>${tr('تبدأ من', 'From')}</span><b>${money(c.price_night)}</b><span>${tr('لليلة', '/ night')}</span>`;
  return `<article class="rcard x-card">
    <div class="media">
      <a class="mslides" dir="ltr" href="${href}" aria-label="${esc(nameOf(c))}">${(ps.length ? ps : ['']).map((u) => `<img src="${esc(img(u))}" alt="" loading="lazy" draggable="false">`).join('')}</a>
      ${ps.length > 1 ? `<button class="marr prev" type="button" data-mv="-1" aria-label="${tr('الصورة السابقة', 'Previous photo')}">${chev('M15 6l-6 6 6 6')}</button><button class="marr next" type="button" data-mv="1" aria-label="${tr('الصورة التالية', 'Next photo')}">${chev('M9 6l6 6-6 6')}</button><div class="mdots">${ps.map((_, i) => `<i${i ? '' : ' class="on"'}></i>`).join('')}</div>` : ''}
    </div>
    <a class="x-txt" href="${href}">
      <small>${esc(roomsW(c.rooms) || tr('شاليه', 'Chalet'))}${c.view ? ` · ${EN ? `${esc(vt(c.view))} view` : `إطلالة ${esc(c.view)}`}` : ''}</small>
      <h3>${esc(nameOf(c))}</h3>
      <hr>
      ${specs ? `<p>${specs}</p>` : ''}
      <div class="x-price">${price}</div>
      <span class="x-cta">${c.offer_type === 'sale' ? tr('اطلب معاينة', 'Request a viewing') : tr('احجز هذا الشاليه', 'Book this chalet')}<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 6l-6 6 6 6"/></svg></span>
    </a>
  </article>`;
}

function drawTypes() {
  $$('.x-tabs [data-o]').forEach((b) => b.setAttribute('aria-selected', b.dataset.o === st.o));
  const pool = ALL.filter((c) => c.offer_type === st.o);
  $('#types').innerHTML = ROOM_CH.map(([k, l]) => {
    const n = k === 'all' ? pool.length : pool.filter((c) => roomsOf(c) === k).length;
    return `<button type="button" class="x-t${n ? '' : ' none'}" role="radio" data-r="${k}" aria-checked="${String(st.rooms) === String(k)}"><b>${l}</b><small>${countW(n)}</small></button>`;
  }).join('');
}

function sync() {
  const q = new URLSearchParams();
  if (st.o === 'sale') q.set('o', 'sale');
  if (st.rooms !== 'all') q.set('r', st.rooms);
  history.replaceState(null, '', `lh.html${q.toString() ? `?${q}` : ''}`);
}

function drawList() {
  const pool = ALL.filter((c) => c.offer_type === st.o);
  const list = pool.filter((c) => st.rooms === 'all' || roomsOf(c) === st.rooms);
  const key = st.o === 'rent' ? 'price_night' : 'price_total';
  list.sort((a, b) => (Number(a[key]) || 9e9) - (Number(b[key]) || 9e9));
  const label = (ROOM_CH.find(([k]) => k === st.rooms) || [])[1];
  const sale = st.o === 'sale';
  $('#res-k').textContent = sale ? tr('للتمليك', 'For sale') : tr('للإيجار', 'For rent');
  $('#res-h').textContent = st.rooms === 'all' ? (sale ? tr('شاليهات للتمليك', 'Chalets for sale') : tr('اختر إقامتك', 'Choose your stay')) : label;
  const what = st.rooms !== 'all' ? KIND[st.rooms] : tr('شاليه', 'chalets');
  const wa = s.whatsapp ? waLink(s, EN ? `Hello, I am looking for ${what} ${sale ? 'for sale' : 'for rent'} in ${v?.name || 'La Hacienda'}` : `مرحبًا، أبحث عن ${what} ${sale ? 'للتمليك' : 'للإيجار'} في ${v?.name || 'لا هاسياندا'}`) : '';
  const none = EN ? `No ${st.rooms === 'all' ? 'chalets' : KIND[st.rooms]} ${sale ? 'for sale' : 'for rent'} right now` : `لا يوجد ${st.rooms === 'all' ? 'شاليهات' : KIND[st.rooms]} ${sale ? 'للتمليك' : 'للإيجار'} حاليًا`;
  $('#list').innerHTML = list.length ? list.map(card).join('') : `<div class="x-empty"><b>${none}</b><small>${tr('أخبرنا بما تبحث عنه، ونبلغك فور توفره.', 'Tell us what you are looking for and we will let you know as soon as it is available.')}</small>${wa ? `<a class="xb" href="${esc(wa)}" target="_blank" rel="noopener">${tr('تواصل معنا', 'Contact us')}</a>` : ''}</div>`;
}

function drawVillage() {
  if (!v) return;
  const pts = String(v.description || '').split(/\n+|(?<=\.)\s+/).map((x) => x.trim()).filter(Boolean).slice(0, 3);
  $('#vil').innerHTML = `<div class="x-head"><p class="x-k dark">${esc(v.tagline || tr('القرية', 'The resort'))}</p><h2>${tr('عن', 'About')} ${esc(v.name)}</h2><hr></div>
    ${pts.length ? `<ul class="x-pts">${pts.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
    <div class="x-acts">
      <a class="xb line" href="village.html?v=${v.id}">${tr('تفاصيل القرية', 'Resort details')}</a>
      ${v.map_url ? `<a class="x-map" href="${esc(v.map_url)}" target="_blank" rel="noopener"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/></svg>${tr('الموقع على الخريطة', 'View on map')}</a>` : ''}
    </div>
    ${s.whatsapp ? `<a class="x-other" href="${esc(waLink(s, tr('مرحبًا، أبحث عن شاليه في قرية أخرى في راس سدر', 'Hello, I am looking for a chalet in another resort in Ras Sudr')))}" target="_blank" rel="noopener"><span><b>${tr('تبحث في قرية أخرى؟', 'Looking at another resort?')}</b><small>${tr('نساعدك في الإيجار والتمليك في قرى راس سدر كلها.', 'We help with rentals and sales across all Ras Sudr resorts.')}</small></span><em>${tr('تواصل معنا', 'Contact us')}</em></a>` : ''}`;
  $('#vil').hidden = false;
}

document.addEventListener('click', (e) => {
  const t = e.target.closest('.x-tabs [data-o]');
  if (t) { st.o = t.dataset.o; st.rooms = 'all'; sync(); drawTypes(); drawList(); return; }
  const r = e.target.closest('[data-r]');
  if (r) {
    st.rooms = r.dataset.r === 'all' ? 'all' : Number(r.dataset.r);
    sync(); drawTypes(); drawList();
    $('#res').scrollIntoView({ behavior: 'smooth' });
  }
});

async function drawReviews() {
  const { data } = await sb.from('reviews').select('name, place, body, rating').eq('status', 'approved').order('sort_order').order('created_at', { ascending: false }).limit(6);
  const rv = data || [];
  $('#rv').innerHTML = `<div class="x-head"><p class="x-k dark">${tr('آراء الضيوف', 'Guest reviews')}</p><h2>${tr('قالوا عن إقامتهم', 'In their words')}</h2><hr></div>
    ${rv.length ? `<div class="x-rvs">${rv.map((r) => `<figure class="x-rv"><span class="x-stars" aria-label="${r.rating} / 5">${'★'.repeat(r.rating)}${'☆'.repeat(5 - r.rating)}</span><blockquote>${esc(r.body)}</blockquote><figcaption>${esc(r.name)}${r.place ? ` · ${esc(r.place)}` : ''}</figcaption></figure>`).join('')}</div>` : `<p class="x-rv-empty">${tr('كن أول من يشارك تجربته معنا.', 'Be the first to share your stay.')}</p>`}
    <button type="button" class="xb line x-rv-btn" data-review>${tr('شاركنا رأيك', 'Write a review')}</button>`;
}

function reviewForm() {
  let rating = 5;
  const sh = sheet(`<div class="sheet-handle"></div>
    <div class="sheet-top"><h2>${tr('شاركنا تجربتك', 'Share your stay')}</h2><button class="x-btn" type="button" data-close aria-label="${tr('إغلاق', 'Close')}" style="background:var(--chip)"><svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>
    <form class="sheet-pad x-rvf" id="rvf">
      <p class="x-rvf-lead">${tr('كيف كانت إقامتك؟ يظهر رأيك على الموقع بعد مراجعته.', 'How was your stay? Your review appears after we check it.')}</p>
      <div class="x-stars-pick" role="radiogroup" aria-label="${tr('التقييم', 'Rating')}">${[1, 2, 3, 4, 5].map((n) => `<button type="button" role="radio" data-n="${n}" aria-label="${n} / 5">★</button>`).join('')}</div>
      <label class="field">${tr('الاسم', 'Name')}<input name="name" required minlength="2" maxlength="60" autocomplete="name"></label>
      <label class="field">${tr('المدينة (اختياري)', 'City (optional)')}<input name="place" maxlength="80"></label>
      <label class="field">${tr('رقم الموبايل (اختياري، لا يظهر على الموقع)', 'Phone (optional, not shown)')}<input name="phone" type="tel" inputmode="tel" maxlength="20" dir="ltr" autocomplete="tel"></label>
      <label class="field">${tr('رأيك', 'Your review')}<textarea name="body" required minlength="5" maxlength="600" rows="4"></textarea></label>
      <button class="xb x-rvf-go" type="submit">${tr('إرسال', 'Send')}</button>
      <p class="x-rvf-err" id="rv-err" hidden></p>
    </form>`, { label: tr('شاركنا تجربتك', 'Share your stay'), onClose: () => { if (location.hash === '#review') history.replaceState(null, '', location.pathname + location.search); } });
  const f = sh.el.querySelector('#rvf');
  const paint = () => f.querySelectorAll('[data-n]').forEach((b) => { b.classList.toggle('on', Number(b.dataset.n) <= rating); b.setAttribute('aria-checked', Number(b.dataset.n) === rating); });
  paint();
  f.querySelector('.x-stars-pick').addEventListener('click', (e) => { const b = e.target.closest('[data-n]'); if (b) { rating = Number(b.dataset.n); paint(); } });
  f.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(f);
    const btn = f.querySelector('[type=submit]');
    btn.disabled = true; btn.textContent = tr('جارٍ الإرسال', 'Sending');
    const { error: er } = await sb.rpc('submit_review', { p_name: fd.get('name'), p_body: fd.get('body'), p_rating: rating, p_place: fd.get('place') || null, p_phone: fd.get('phone') || null, p_chalet: null });
    if (er) {
      const m = sh.el.querySelector('#rv-err'); m.hidden = false;
      m.textContent = er.message.includes('too_many') ? tr('يوجد ضغط الآن، حاول بعد قليل.', 'Too many requests. Please try again shortly.') : tr('تعذر الإرسال. تأكد من كتابة الاسم والرأي وحاول مرة أخرى.', 'Could not send. Please enter your name and review and try again.');
      btn.disabled = false; btn.textContent = tr('إرسال', 'Send'); return;
    }
    f.innerHTML = `<div class="x-rvf-done"><h3>${tr('شكرًا لك', 'Thank you')}</h3><p>${tr('وصلنا رأيك، وسيظهر على الموقع بعد مراجعته.', 'We received your review. It will appear after we check it.')}</p><button class="xb" type="button" data-close>${tr('تم', 'Done')}</button></div>`;
  });
}
document.addEventListener('click', (e) => { if (e.target.closest('[data-review]')) reviewForm(); });
if (location.hash === '#review') reviewForm();

wireCards($('#list'));
drawTypes();
drawList();
drawVillage();
drawReviews();

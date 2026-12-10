import { sb, img, esc, num, money, waLink, FOCUS, getSettings, BRAND } from './lib.js?v=23';
import { $, $$, params, footer, wireCards, sheet } from './ui.js?v=26';

const s = await getSettings();
footer(s);
{ const br = BRAND(); if (br.logo) $('#x-logo').src = img(br.logo); }
if (s.whatsapp) { const a = $('#x-wa'); a.href = waLink(s, 'مرحبًا، أستفسر عن الإقامة في لا هاسياندا'); a.target = '_blank'; a.rel = 'noopener'; }

const p = params();
try { sessionStorage.setItem('aqar-lux', '1'); } catch { /* */ }
const F = FOCUS() || '8f4519ca-b17a-41e9-abd7-86f532bf448f';
const st = { o: p.o === 'sale' ? 'sale' : 'rent', rooms: p.r != null && p.r !== '' ? Number(p.r) : 'all' };

const [{ data: v }, { data: cs }] = await Promise.all([
  sb.from('villages').select('id, name, tagline, description, map_url').eq('id', F).maybeSingle(),
  sb.from('chalets').select('*').eq('village_id', F).eq('is_visible', true),
]);
const ALL = cs || [];
if (v) document.title = `${v.name} | عقار مُحارب`;

const nightsW = (n) => (n === 1 ? 'ليلة واحدة' : n === 2 ? 'ليلتين' : n < 11 ? `${num(n)} ليالٍ` : `${num(n)} ليلة`);
const guestsW = (n) => (n === 1 ? 'ضيف واحد' : n === 2 ? 'ضيفان' : n < 11 ? `${num(n)} ضيوف` : `${num(n)} ضيفًا`);
const roomsW = (r) => (r === 0 ? 'استوديو' : r === 1 ? 'غرفة' : r === 2 ? 'غرفتين' : r != null ? `${num(r)} غرف` : '');
const bathW = (b) => (!b ? '' : b === 1 ? 'حمام' : b === 2 ? 'حمامان' : `${num(b)} حمامات`);
const nameOf = (c) => (c.title && c.title.trim()) || (c.rooms === 0 ? 'استوديو' : 'شاليه');
const roomsOf = (c) => (c.rooms >= 4 ? 4 : Number(c.rooms) || 0);
const KIND = { 0: 'استوديو', 1: 'شاليه غرفة', 2: 'شاليه غرفتين', 3: 'شاليه ٣ غرف', 4: 'فيلا' };
const ROOM_CH = [['all', 'الكل'], [0, 'استوديو'], [1, 'غرفة'], [2, 'غرفتين'], [3, '٣ غرف'], [4, 'فيلا أو أكثر']];
const chev = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;

function card(c) {
  const ps = [c.cover_image, ...(c.gallery || [])].filter(Boolean).filter((x, i, a) => a.indexOf(x) === i).slice(0, 8);
  const href = `chalet.html?id=${c.id}`;
  const specs = [c.max_guests ? guestsW(c.max_guests) : '', roomsW(c.rooms), bathW(c.bathrooms)].filter(Boolean).join(' · ');
  let price;
  if (c.offer_type === 'sale') price = `<b>${money(c.price_total)}</b><span>${c.installment_period ? `تقسيط ${esc(c.installment_period)}` : 'السعر الإجمالي'}</span>`;
  else price = `<span>تبدأ من</span><b>${money(c.price_night)}</b><span>لليلة</span>`;
  return `<article class="rcard x-card">
    <div class="media">
      <a class="mslides" dir="ltr" href="${href}" aria-label="${esc(nameOf(c))}">${(ps.length ? ps : ['']).map((u) => `<img src="${esc(img(u))}" alt="" loading="lazy" draggable="false">`).join('')}</a>
      ${ps.length > 1 ? `<button class="marr prev" type="button" data-mv="-1" aria-label="الصورة السابقة">${chev('M15 6l-6 6 6 6')}</button><button class="marr next" type="button" data-mv="1" aria-label="الصورة التالية">${chev('M9 6l6 6-6 6')}</button><div class="mdots">${ps.map((_, i) => `<i${i ? '' : ' class="on"'}></i>`).join('')}</div>` : ''}
    </div>
    <a class="x-txt" href="${href}">
      <small>${esc(c.rooms === 0 ? 'استوديو' : roomsW(c.rooms) || 'شاليه')}${c.view ? ` · إطلالة ${esc(c.view)}` : ''}</small>
      <h3>${esc(nameOf(c))}</h3>
      <hr>
      ${specs ? `<p>${specs}</p>` : ''}
      <div class="x-price">${price}</div>
      <span class="x-cta">${c.offer_type === 'sale' ? 'اطلب معاينة' : 'احجز هذا الشاليه'}<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 6l-6 6 6 6"/></svg></span>
    </a>
  </article>`;
}

function drawTypes() {
  $$('.x-tabs [data-o]').forEach((b) => b.setAttribute('aria-selected', b.dataset.o === st.o));
  const pool = ALL.filter((c) => c.offer_type === st.o);
  $('#types').innerHTML = ROOM_CH.map(([k, l]) => {
    const n = k === 'all' ? pool.length : pool.filter((c) => roomsOf(c) === k).length;
    return `<button type="button" class="x-t${n ? '' : ' none'}" role="radio" data-r="${k}" aria-checked="${String(st.rooms) === String(k)}"><b>${l}</b><small>${n === 0 ? 'غير متاح حاليًا' : n === 1 ? 'شاليه واحد' : n === 2 ? 'شاليهان' : `${num(n)} ${n < 11 ? 'شاليهات' : 'شاليه'}`}</small></button>`;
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
  $('#res-k').textContent = st.o === 'sale' ? 'للتمليك' : 'للإيجار';
  $('#res-h').textContent = st.rooms === 'all' ? (st.o === 'sale' ? 'شاليهات للتمليك' : 'اختر إقامتك') : label;
  const wa = s.whatsapp ? waLink(s, `مرحبًا، أبحث عن ${st.rooms !== 'all' ? KIND[st.rooms] : 'شاليه'} ${st.o === 'sale' ? 'للتمليك' : 'للإيجار'} في ${v?.name || 'لا هاسياندا'}`) : '';
  $('#list').innerHTML = list.length ? list.map(card).join('') : `<div class="x-empty"><b>لا يوجد ${st.rooms === 'all' ? 'شاليهات' : KIND[st.rooms]} ${st.o === 'sale' ? 'للتمليك' : 'للإيجار'} حاليًا</b><small>أخبرنا بما تبحث عنه، ونبلغك فور توفره.</small>${wa ? `<a class="xb" href="${esc(wa)}" target="_blank" rel="noopener">تواصل معنا</a>` : ''}</div>`;
}

function drawVillage() {
  if (!v) return;
  const pts = String(v.description || '').split(/\n+|(?<=\.)\s+/).map((x) => x.trim()).filter(Boolean).slice(0, 3);
  $('#vil').innerHTML = `<div class="x-head"><p class="x-k dark">${esc(v.tagline || 'القرية')}</p><h2>عن ${esc(v.name)}</h2><hr></div>
    ${pts.length ? `<ul class="x-pts">${pts.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
    <div class="x-acts">
      <a class="xb line" href="village.html?v=${v.id}">تفاصيل القرية</a>
      ${v.map_url ? `<a class="x-map" href="${esc(v.map_url)}" target="_blank" rel="noopener"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/></svg>الموقع على الخريطة</a>` : ''}
    </div>
    ${s.whatsapp ? `<a class="x-other" href="${esc(waLink(s, 'مرحبًا، أبحث عن شاليه في قرية أخرى في راس سدر'))}" target="_blank" rel="noopener"><span><b>تبحث في قرية أخرى؟</b><small>نساعدك في الإيجار والتمليك في قرى راس سدر كلها.</small></span><em>تواصل معنا</em></a>` : ''}`;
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
  $('#rv').innerHTML = `<div class="x-head"><p class="x-k dark">آراء الضيوف</p><h2>قالوا عن إقامتهم</h2><hr></div>
    ${rv.length ? `<div class="x-rvs">${rv.map((r) => `<figure class="x-rv"><span class="x-stars" aria-label="${r.rating} من 5">${'★'.repeat(r.rating)}${'☆'.repeat(5 - r.rating)}</span><blockquote>${esc(r.body)}</blockquote><figcaption>${esc(r.name)}${r.place ? ` · ${esc(r.place)}` : ''}</figcaption></figure>`).join('')}</div>` : '<p class="x-rv-empty">كن أول من يشارك تجربته معنا.</p>'}
    <button type="button" class="xb line x-rv-btn" data-review>شاركنا رأيك</button>`;
}

function reviewForm() {
  let rating = 5;
  const sh = sheet(`<div class="sheet-handle"></div>
    <div class="sheet-top"><h2>شاركنا تجربتك</h2><button class="x-btn" type="button" data-close aria-label="إغلاق" style="background:var(--chip)"><svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>
    <form class="sheet-pad x-rvf" id="rvf">
      <p class="x-rvf-lead">كيف كانت إقامتك؟ يظهر رأيك على الموقع بعد مراجعته.</p>
      <div class="x-stars-pick" role="radiogroup" aria-label="التقييم">${[1, 2, 3, 4, 5].map((n) => `<button type="button" role="radio" data-n="${n}" aria-label="${n} من 5">★</button>`).join('')}</div>
      <label class="field">الاسم<input name="name" required minlength="2" maxlength="60" autocomplete="name"></label>
      <label class="field">المدينة (اختياري)<input name="place" maxlength="80"></label>
      <label class="field">رقم الموبايل (اختياري، لا يظهر على الموقع)<input name="phone" type="tel" inputmode="tel" maxlength="20" dir="ltr" style="text-align:right" autocomplete="tel"></label>
      <label class="field">رأيك<textarea name="body" required minlength="5" maxlength="600" rows="4"></textarea></label>
      <button class="xb x-rvf-go" type="submit">إرسال</button>
      <p class="x-rvf-err" id="rv-err" hidden></p>
    </form>`, { label: 'شاركنا تجربتك', onClose: () => { if (location.hash === '#review') history.replaceState(null, '', location.pathname + location.search); } });
  const f = sh.el.querySelector('#rvf');
  const paint = () => f.querySelectorAll('[data-n]').forEach((b) => { b.classList.toggle('on', Number(b.dataset.n) <= rating); b.setAttribute('aria-checked', Number(b.dataset.n) === rating); });
  paint();
  f.querySelector('.x-stars-pick').addEventListener('click', (e) => { const b = e.target.closest('[data-n]'); if (b) { rating = Number(b.dataset.n); paint(); } });
  f.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(f);
    const btn = f.querySelector('[type=submit]');
    btn.disabled = true; btn.textContent = 'جارٍ الإرسال';
    const { error: er } = await sb.rpc('submit_review', { p_name: fd.get('name'), p_body: fd.get('body'), p_rating: rating, p_place: fd.get('place') || null, p_phone: fd.get('phone') || null, p_chalet: null });
    if (er) {
      const m = sh.el.querySelector('#rv-err'); m.hidden = false;
      m.textContent = er.message.includes('too_many') ? 'يوجد ضغط الآن، حاول بعد قليل.' : 'تعذر الإرسال. تأكد من كتابة الاسم والرأي وحاول مرة أخرى.';
      btn.disabled = false; btn.textContent = 'إرسال'; return;
    }
    f.innerHTML = '<div class="x-rvf-done"><h3>شكرًا لك</h3><p>وصلنا رأيك، وسيظهر على الموقع بعد مراجعته.</p><button class="xb" type="button" data-close>تم</button></div>';
  });
}
document.addEventListener('click', (e) => { if (e.target.closest('[data-review]')) reviewForm(); });
if (location.hash === '#review') reviewForm();

wireCards($('#list'));
drawTypes();
drawList();
drawVillage();
drawReviews();

import { SHOW, sb, img, esc, num, money, waLink, FOCUS, getSettings, BRAND, EN, tr, vt, L, setLang, thumb, staticData, chaletsChanged, startSb } from './lib.js?v=40';
import { chaletVideos, cardMedia, $, $$, params, footer, socialBtns, wireCards, sheet, fmtRange, feesLine, seasonLine, peopleW, calendarSheet, nightRate, stayPrice, parse, nightsBetween, setAvail, nextFree, freeLabel, isAsk, chaletHeadline, cardImgs, shareIcon, shareChalet } from './ui.js?v=83';
import { favs, isFav, toggleFav, me, saveMe, reqs, heartSvg, note, ACC, onAcc, signInEmail, signOutAcc, verifyCode, googleOn, signInGoogle } from './guest.js?v=20';
import { placeSheet, mark } from './place.js?v=56';

try { sessionStorage.setItem('aqar-lux', '1'); } catch { /* */ }
// النصوص الثابتة في الصفحة: data-en فيها الترجمة
if (EN) {
  $$('[data-en]').forEach((el) => { el.innerHTML = el.dataset.en; });
  $$('[data-en-aria]').forEach((el) => el.setAttribute('aria-label', el.dataset.enAria));
}
$$('.x-lng2 [data-lang]').forEach((b) => { b.setAttribute('aria-pressed', (b.dataset.lang === 'en') === EN); b.addEventListener('click', () => { if ((b.dataset.lang === 'en') !== EN) setLang(b.dataset.lang); }); });

// كل الطلبات مع بعض في نفس الوقت (بدل واحد ورا التاني) عشان الصفحة تفتح أسرع
const DEF_F = '8f4519ca-b17a-41e9-abd7-86f532bf448f';
const td0 = new Date(); const today0 = `${td0.getFullYear()}-${String(td0.getMonth() + 1).padStart(2, '0')}-${String(td0.getDate()).padStart(2, '0')}`;
const CH_SEL = '*, chalet_features(features(name, name_en, sort_order))';
const liveVillage = (f) => sb.from('villages').select('id, name, name_en, tagline, tagline_en, description, description_en, map_url').eq('id', f).maybeSingle();
const liveChalets = (f) => sb.from('chalets').select(CH_SEL).eq('village_id', f).eq('is_visible', true);
// الأول من الملفات الثابتة (سريعة)، ولو مش موجودة من قاعدة البيانات
const loadVillage = (f) => Promise.all([
  staticData('villages').then((d) => { const v = (d || []).find((x) => x.id === f); return v ? { data: v } : liveVillage(f); }),
  staticData('chalets').then((d) => (d ? { data: d.filter((c) => c.village_id === f), fromFile: true } : liveChalets(f))),
]);
// العروض من قاعدة البيانات على طول، بس الصفحة ما بتستناهاش
const loadOffers = (f) => sb.from('price_offers').select('chalet_id, start_day, end_day, price, chalets!inner(village_id)').eq('status', 'approved').eq('kind', 'offer').gte('end_day', today0).eq('chalets.village_id', f).order('start_day');
let pending = loadVillage(DEF_F);
const availP = staticData('avail');
const s = await getSettings();
footer(s);
{ const b = socialBtns(s).btns; const el = $('#x-soc'); if (b && SHOW('socials')) { el.innerHTML = b; $$('a', el).forEach((a) => { const n = document.createElement('small'); n.textContent = a.getAttribute('aria-label') || ''; a.append(n); }); } else { el.hidden = true; $('#x-soch').hidden = true; } }
{ const br = BRAND(); if (br.logo) $('#x-logo').src = img(br.logo); }

const p = params();
const F = FOCUS() || DEF_F;
if (F !== DEF_F) pending = loadVillage(F);
const st = { o: p.o === 'sale' ? 'sale' : 'rent', rooms: p.r === 'off' && p.o !== 'sale' ? 'off' : p.r != null && p.r !== '' && p.r !== 'off' ? Number(p.r) : 'all' };

const [{ data: v0 }, chRes] = await pending;
const cs = chRes.data;
setAvail(await availP);
const offersP = loadOffers(F); const offSt = ((await staticData('offers')) || []).filter((o) => (o.kind || 'offer') === 'offer');
const v = v0 ? { ...v0, name: L(v0, 'name'), tagline: L(v0, 'tagline'), description: L(v0, 'description') } : null;
let ALL = cs || [];
// «كيف أحجز؟»: الكلام بيمشي على وضع الشاليهات. كلها «اسأل» = النص اللي في الصفحة
{ const rents = ALL.filter((c) => c.offer_type === 'rent'); const asks = rents.filter(isAsk).length; const hb = $('#how-book');
  if (hb && rents.length && !asks) hb.textContent = tr('اختار الشاليه المناسب، وحدد تواريخ إقامتك من صفحته، وابعت طلب الحجز. بنأكد معاك الحجز على واتساب.', 'Choose a chalet, pick your dates on its page and send a booking request. We confirm with you on WhatsApp.'); }
// أيام العميل: بيختارها مرة واحدة، والقايمة والأسعار بيمشوا عليها
const YMD = /^\d{4}-\d\d-\d\d$/;
const okStay = (r) => (r && YMD.test(r.from) && YMD.test(r.to) && r.from >= today0 && nightsBetween(r.from, r.to) > 0 ? { from: r.from, to: r.to, guests: Math.max(1, Number(r.guests) || 2) } : null);
const kept = () => { try { const x = sessionStorage.getItem('aqar-stay'); return x ? okStay(JSON.parse(x)) : null; } catch { return null; } };
let stay = kept() || okStay({ from: p.from, to: p.to, guests: p.g });
const busy = await availP || {}; let busyLive = null; // {k, set}: المحجوز في أيام العميل من قاعدة البيانات
const stK = (r) => `${r.from}|${r.to}`;
const taken = (c, r) => (busyLive && busyLive.k === stK(r) ? busyLive.set.has(c.id) : (busy[c.id] || []).some((d) => d >= r.from && d < r.to));
const isFree = (c, r = stay) => !r || c.offer_type !== 'rent' || (!taken(c, r) && !(c.max_guests && c.max_guests < r.guests));
const checkBusy = () => { if (!stay) return; const k = stK(stay); if (busyLive && busyLive.k === k) return;
  sb.from('blocked_dates').select('chalet_id').gte('day', stay.from).lt('day', stay.to).then(({ data }) => { if (!data || !stay || stK(stay) !== k) return; const f = () => ALL.filter((c) => isFree(c)).map((c) => c.id).join(); const a = f(); busyLive = { k, set: new Set(data.map((x) => x.chalet_id)) }; if (f() !== a) { drawTypes(); drawList(); } }, () => {}); };
const rates = ((await staticData('offers')) || []).filter((o) => o.end_day >= today0).sort((a, b) => b.id - a.id);
const setRates = () => ALL.forEach((c) => { c._offers = rates.filter((o) => o.chalet_id === c.id); });
setRates();
const applyOffers = (offs) => (offs || []).forEach((o) => { const c = ALL.find((x) => x.id === o.chalet_id); if (c && !c._offer) c._offer = o; });
applyOffers((offSt || []).filter((o) => o.end_day >= today0));
if (v) document.title = `${v.name} | ${tr('عقار مُحارب', 'Aqar Mohareb')}`;

const guestsW = (n) => (EN ? `${n} ${n === 1 ? 'guest' : 'guests'}` : n === 1 ? 'ضيف واحد' : n === 2 ? 'ضيفان' : n < 11 ? `${num(n)} ضيوف` : `${num(n)} ضيفًا`);
const roomsW = (r) => (EN ? (r === 0 ? 'Studio' : r === 1 ? '1 bedroom' : r != null ? `${r} bedrooms` : '') : r === 0 ? 'استوديو' : r === 1 ? 'غرفة' : r === 2 ? 'غرفتين' : r != null ? `${num(r)} غرف` : '');
const bathW = (b) => (!b ? '' : EN ? `${b} ${b === 1 ? 'bathroom' : 'bathrooms'}` : b === 1 ? 'حمام' : b === 2 ? 'حمامان' : `${num(b)} حمامات`);
// بالإنجليزي: لو مفيش عنوان إنجليزي نكتب وصف الشاليه بالإنجليزي بدل ما يظهر العنوان العربي
const nameOf = (c) => (EN && !(c.title_en && c.title_en.trim()) ? chaletHeadline(c) : (L(c, 'title') && L(c, 'title').trim())) || (c.rooms === 0 ? tr('استوديو', 'Studio') : tr('شاليه', 'Chalet'));
const roomsOf = (c) => (c.is_villa || c.rooms >= 4 ? 4 : Number(c.rooms) || 0);
// الفيلا بتظهر تحت «فيلا» بس، عشان مجموع الأنواع يساوي عدد «الكل»
const hasOff = (c) => c.offer_type === 'rent' && !!c._offer && (!stay || (c._offer.start_day < stay.to && c._offer.end_day >= stay.from));
const fits = (c, k) => k === 'all' || (k === 'off' ? hasOff(c) : (k === 4 ? !!c.is_villa || Number(c.rooms) >= 4 : !c.is_villa && Number(c.rooms) === k));
const KIND = EN ? { 0: 'studios', 1: '1-bedroom chalets', 2: '2-bedroom chalets', 3: '3-bedroom chalets', 4: 'villas' } : { 0: 'استوديو', 1: 'شاليه غرفة', 2: 'شاليه غرفتين', 3: 'شاليه ٣ غرف', 4: 'فيلا' };
const ROOM_CH = EN
  ? [['all', 'All'], [0, 'Studio'], [1, '1 bedroom'], [2, '2 bedrooms'], [3, '3 bedrooms'], [4, 'Villa']]
  : [['all', 'الكل'], [0, 'استوديو'], [1, 'غرفة'], [2, 'غرفتين'], [3, '٣ غرف'], [4, 'فيلا']];
const OFF_CH = ['off', tr('عروض خاصة', 'Special offers')];
const villasW = (n) => (EN ? `${n} ${n === 1 ? 'villa' : 'villas'}` : n === 1 ? 'فيلا واحدة' : n === 2 ? 'فيلتين' : `${num(n)} ${n < 11 ? 'فيلات' : 'فيلا'}`);
const countW = (n, k = st.rooms) => (n && k === 4 ? villasW(n) : EN ? (n === 0 ? 'Not available' : `${n} ${n === 1 ? 'chalet' : 'chalets'}`) : n === 0 ? 'غير متاح حاليًا' : n === 1 ? 'شاليه واحد' : n === 2 ? 'شاليهان' : `${num(n)} ${n < 11 ? 'شاليهات' : 'شاليه'}`);
const chev = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;

const nightsW = (n) => (EN ? `for ${n} ${n === 1 ? 'night' : 'nights'}` : n === 1 ? 'لليلة واحدة' : n === 2 ? 'لليلتين' : `لـ ${num(n)} ${n < 11 ? 'ليالي' : 'ليلة'}`);
const whenW = (r) => { const f = (k, o) => new Intl.DateTimeFormat(EN ? 'en-GB' : 'ar-EG', o).format(parse(k)).replace('،', ''); const same = r.from.slice(0, 7) === r.to.slice(0, 7); const n = nightsBetween(r.from, r.to);
  return EN ? `${f(r.from, { weekday: 'short', day: 'numeric', ...(same ? {} : { month: 'short' }) })} to ${f(r.to, { weekday: 'short', day: 'numeric', month: 'short' })}`
    : `${f(r.from, { weekday: 'long' })} ${f(r.from, { day: 'numeric', ...(same ? {} : { month: 'long' }) })} لـ ${f(r.to, { weekday: 'long' })} ${f(r.to, { day: 'numeric', month: 'long' })}`; };
function drawWhen() {
  const el = $('#x-when'); el.hidden = st.o === 'sale'; el.classList.toggle('on', !!stay);
  const n = stay ? nightsBetween(stay.from, stay.to) : 0;
  $('small', el).textContent = stay ? `${tr('أيامك', 'Your dates')}${EN ? `, ${n} ${n === 1 ? 'night' : 'nights'}` : `، ${n === 1 ? 'ليلة واحدة' : n === 2 ? 'ليلتين' : `${num(n)} ${n < 11 ? 'ليالي' : 'ليلة'}`}`}` : '';
  $('b', el).textContent = stay ? whenW(stay) : tr('اختار أيام الحجز', 'Choose your dates');
  $('u', el).textContent = stay ? tr('تغيير', 'Change') : '';
}
const nextDay = (k) => { const d = parse(k); d.setDate(d.getDate() + 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
function pickDates() {
  const pool = ALL.filter((c) => c.offer_type === 'rent' && fits(c, st.rooms));
  // أقل سعر ليلة في اليوم ده من الشاليهات الفاضية اللي تكفي العدد
  const dayMin = (k, guests) => { const r = { from: k, to: nextDay(k), guests }; let m = 0; pool.forEach((c) => { const p = nightRate(c, k); if (p && (!m || p < m) && isFree(c, r)) m = p; }); return m; };
  const all = { id: null, offer_type: 'rent', price_night: 0, max_guests: Math.max(2, ...pool.map((c) => Number(c.max_guests) || 0)) };
  calendarSheet(all, { from: stay?.from, to: stay?.to, guests: stay?.guests, quick: true, dayMin, any: (r) => countW(pool.filter((c) => isFree(c, r)).length),
    onDone: (r) => { stay = r.from && r.to ? r : null; try { if (stay) sessionStorage.setItem('aqar-stay', JSON.stringify(stay)); else sessionStorage.removeItem('aqar-stay'); } catch { /* */ }
      sync(); drawTypes(); drawList(); checkBusy(); setTimeout(() => $('#res').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' }), 60); } });
}
$('#x-when').addEventListener('click', pickDates);
document.addEventListener('click', (e) => { if (e.target.closest('[data-when]')) pickDates(); else if (e.target.closest('[data-dates]')) { if (st.o !== 'rent') { st.o = 'rent'; st.rooms = 'all'; sync(); drawTypes(); drawList(); } pickDates(); } });
// لون الجزء اللي ورا ساعة الموبايل: زيتي والواجهة ظاهرة، وفاتح بعدها
new IntersectionObserver(([e]) => { document.documentElement.classList.toggle('ssn-dn', !e.isIntersecting); const m = $('meta[name="theme-color"]'); if (m) m.content = e.isIntersecting ? '#4A5541' : '#F8F6F0'; }).observe($('.x-in'));
// رجع من صفحة شاليه غيّر فيها الأيام
addEventListener('pageshow', (e) => { if (!e.persisted) return; const k = kept(); if ((k ? `${stK(k)}|${k.guests}` : '') !== (stay ? `${stK(stay)}|${stay.guests}` : '')) { stay = k; sync(); drawTypes(); drawList(); checkBusy(); } });
// كلمة «اسحب» على أول كارت، وبتختفي بعد أول مرة العميل يقلّب فيها
try { if (localStorage.getItem('aqar-sw')) document.documentElement.classList.add('sw-ok'); } catch { /* */ }
document.addEventListener('scroll', function sw(e) { const t = e.target; if (!t.classList || !t.classList.contains('mslides') || t.scrollLeft < 60) return;
  document.removeEventListener('scroll', sw, true); document.documentElement.classList.add('sw-ok'); try { localStorage.setItem('aqar-sw', '1'); } catch { /* */ } }, true);
function card(c) {
  const np = new Set([c.cover_image, ...(c.gallery || [])].filter(Boolean)).size; const ps = cardMedia(c);
  const my = stay && c.offer_type === 'rent' ? stay : null; const mp = my ? stayPrice(c, my.from, my.to) : null;
  const href = `chalet.html?id=${c.id}${my ? `&from=${my.from}&to=${my.to}&g=${my.guests}` : ''}`;
  const specs = [c.max_guests ? guestsW(c.max_guests) : '', roomsW(c.rooms), bathW(c.bathrooms), c.area_m2 ? `${num(c.area_m2)} ${tr('متر', 'm²')}` : ''].filter(Boolean).map((x) => `<span>${esc(x)}</span>`).join('<i aria-hidden="true">·</i>');
  const feats = (c.chalet_features || []).map((x) => x.features).filter(Boolean).sort((a, b) => a.sort_order - b.sort_order).slice(0, 4);
  let price;
  if (c.offer_type === 'sale') price = `<b>${money(c.price_total)}</b><span>${c.installment_period ? `${tr('تقسيط', 'Installments')} ${esc(c.installment_period)}` : tr('السعر الإجمالي', 'Total price')}</span>`;
  else price = `<span>${tr('تبدأ من', 'From')}</span><b>${money(c.price_night)}</b><span>${tr('لليلة', '/ night')}</span>`;
  if (mp) price = `<b>${money(mp.rent)}</b><span>${nightsW(mp.nights)}</span>`;
  else if (c.offer_type === 'rent' && c._offer) price = `<span class="x-offd">${fmtRange(c._offer.start_day, c._offer.end_day)}</span><b>${money(c._offer.price)}</b><span>${tr('لليلة', '/ night')}</span>${Number(c.price_night) > Number(c._offer.price) ? `<s>${money(c.price_night)}</s>` : ''}`;
  return `<article class="rcard x-card"${isAsk(c) ? ' data-ask' : ''}>
    <div class="media">
      <a class="mslides" dir="ltr" href="${href}" aria-label="${esc(nameOf(c))}">${cardImgs(ps, nameOf(c))}</a>
      ${hasOff(c) ? `<span class="x-offtag">${tr('عرض خاص', 'Special offer')}</span>` : ''}
      ${ps.length > 1 ? `<button class="marr prev" type="button" data-mv="-1" aria-label="${tr('الصورة السابقة', 'Previous photo')}">${chev('M15 6l-6 6 6 6')}</button><button class="marr next" type="button" data-mv="1" aria-label="${tr('الصورة التالية', 'Next photo')}">${chev('M9 6l6 6-6 6')}</button><div class="mdots">${ps.map((_, i) => `<i${i ? '' : ' class="on"'}></i>`).join('')}</div><span class="x-np">${chaletVideos(c).length ? `<svg class="x-npv" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8.5 5.6v12.8L18.6 12z"/></svg>${chaletVideos(c).length > 1 ? (EN ? `${chaletVideos(c).length} videos` : chaletVideos(c).length === 2 ? 'فيديوهين' : `${num(chaletVideos(c).length)} فيديوهات`) : tr('فيديو', 'Video')} · ` : `<em>${tr('اسحب', 'Swipe')}</em>`}${np === 2 ? tr('صورتين', '2 photos') : `${num(np)} ${EN ? 'photos' : np < 11 ? 'صور' : 'صورة'}`}</span>` : ''}
    </div>
    <div class="x-body">
    <a class="x-txt" href="${href}">
      <small>${esc(roomsW(c.rooms) || tr('شاليه', 'Chalet'))}${c.view ? ` · ${EN ? `${esc(vt(c.view))} view` : `إطلالة ${esc(c.view)}`}` : ''}</small>
      <h3>${esc(nameOf(c))}</h3>
      ${c.code ? `<span class="x-code">${tr('رقم الشاليه', 'Chalet no.')} <b dir="ltr">${esc(c.code)}</b></span>` : ''}
      <hr>
      ${specs ? `<p class="x-specs">${specs}</p>` : ''}
      ${L(c, 'description') ? `<p class="x-desc">${esc(L(c, 'description').replace(/\n+/g, ' '))}</p>` : ''}
      ${feats.length ? `<div class="x-feats">${feats.map((f) => `<span>${esc(L(f, 'name'))}</span>`).join('')}</div>` : ''}
      ${c.offer_type === 'rent' && !mp && nextFree(c) ? `<p class="x-free">${esc(freeLabel(nextFree(c)))}</p>` : ''}
      <div class="x-price">${price}</div>
      ${!mp && seasonLine(c) ? `<p class="x-fees">${esc(seasonLine(c))}</p>` : ''}
      ${!mp && feesLine(c) ? `<p class="x-fees">${esc(feesLine(c))}</p>` : ''}
      <span class="x-cta">${c.offer_type === 'sale' ? tr('اطلب معاينة', 'Request a viewing') : isAsk(c) ? tr('احجز الشاليه', 'Book this chalet') : tr('احجز هذا الشاليه', 'Book this chalet')}<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 6l-6 6 6 6"/></svg></span>
    </a>
      <div class="x-acts">
        <button type="button" class="x-act" data-fav="${c.id}" aria-pressed="${isFav(c.id)}" aria-label="${tr('احفظ في المفضلة', 'Save to favourites')}">${heartSvg}</button>
        ${SHOW('share') ? `<button type="button" class="x-act" data-sharec="${c.id}" aria-label="${tr('مشاركة الشاليه', 'Share this chalet')}">${shareIcon()}</button>` : ''}
      </div>
    </div>
  </article>`;
}

function drawTypes() {
  setTimeout(drawSale, 0);
  drawWhen();
  $$('.x-tabs [data-o]').forEach((b) => b.setAttribute('aria-selected', b.dataset.o === st.o));
  const h1 = $('#h'); const hh = st.o === 'sale' ? tr('اختار شاليهك', 'Choose your chalet') : L(s, 'hero_title') || tr('إقامة تبقى في الذاكرة', 'A stay to remember');
  // آخر كلمة في العنوان بلون اللوجو
  const hv = esc(hh).replace(/(\S+)$/, '<em>$1</em>'); if (h1 && h1.innerHTML !== hv) h1.innerHTML = hv;
  const pool = ALL.filter((c) => c.offer_type === st.o);
  // «عروض خاصة»: خيار تحت الأنواع، وبيظهر بس لو في عروض شغالة
  const offN = ALL.filter(hasOff).length; $('.x-hero').dataset.off = offN ? '1' : '';
  if (st.rooms === 'off' && !offN) { st.rooms = 'all'; sync(); }
  // كل شاليهات النوع ده أصغر من عدد الأفراد (مش محجوزة)
  const small = (k) => stay && st.o === 'rent' && pool.filter((c) => fits(c, k)).every((c) => c.max_guests && c.max_guests < stay.guests);
  $('#types').innerHTML = [...ROOM_CH, ...(st.o === 'rent' && offN ? [OFF_CH] : [])].map(([k, l]) => {
    const n = pool.filter((c) => fits(c, k) && isFree(c)).length;
    if (!n && k !== 'all' && (!stay || k === 'off' || !pool.some((c) => fits(c, k)))) return '';
    return `<button type="button" class="x-t${n ? '' : ' none'}${k === 'off' ? ' x-t-off' : ''}" role="radio" data-r="${k}" aria-checked="${String(st.rooms) === String(k)}"><b>${l}</b><small>${!n && small(k) ? tr('مش بتكفي العدد', 'Too small') : countW(n, k)}</small></button>`;
  }).join('');
  // سطر بيشرح إن القايمة متفلترة بعدد الأفراد
  const gn = $('#x-gn'); gn.hidden = !(st.o === 'rent' && stay && stay.guests > 2);
  if (!gn.hidden) gn.textContent = EN ? `Showing chalets that sleep ${stay.guests} guests. Change the number or the dates any time.` : `بندوّر على شاليهات تكفي ${peopleW(stay.guests)}. غيّر العدد أو الأيام لو تحب.`;
}

function sync() {
  const q = new URLSearchParams();
  if (st.o === 'sale') q.set('o', 'sale');
  if (st.rooms !== 'all') q.set('r', st.rooms);
  if (stay && st.o === 'rent') { q.set('from', stay.from); q.set('to', stay.to); q.set('g', stay.guests); }
  history.replaceState(null, '', `${location.pathname}${q.toString() ? `?${q}` : ''}`);
}

// زرار «شوف الشاليهات»: ثابت تحت طول ما النتايج لسه مش باينة، وبيقول العدد حسب اللي اختاره
const see = $('#x-see');
let seeDates = false; let inList = false; let preList = true; let pastWhen = false; let seeN = 0;
const paintSee = () => { if (!see) return; const need = !stay && st.o === 'rent'; const wr = $('#x-when').getBoundingClientRect(); const seen = wr.height ? (innerHeight - wr.top) / wr.height : 1; // الجزء الباين من شريط الأيام
  const d = need && ((pastWhen && inList) || (preList && !pastWhen && seen < .4)); if (d !== seeDates) { seeDates = d; see.classList.toggle('dates', d); seeText(seeN); } see.hidden = !d && (!preList || (need && !pastWhen && wr.bottom > innerHeight - 72)); };
const seeText = (n) => { seeN = n; if (see && seeDates) see.innerHTML = `<span>${tr('اختار أيام الحجز', 'Choose your dates')}</span>`; else if (see) see.innerHTML = `<span>${EN ? (n ? `See ${countW(n)}` : 'See more') : n ? `شوف ${st.rooms === 4 ? countW(n) : n === 1 ? 'الشاليه' : n === 2 ? 'الشاليهين' : !stay && n === (ALL.filter((c) => c.offer_type === st.o).length) ? `كل الشاليهات (${num(n)})` : `${countW(n)}`}` : 'كمّل لتحت'}</span>${chev('M6 9l6 6 6-6')}`; };
if (see) {
  see.addEventListener('click', (e) => { e.preventDefault(); if (seeDates) return pickDates(); $('#res').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' }); });
  // يختفي أول ما صورة أول شاليه تبان، ويرجع لو طلع لفوق تاني
  const io = new IntersectionObserver(([e]) => { inList = e.isIntersecting; paintSee(); }, { rootMargin: '0px 0px -120px 0px' });
  io.observe($('#list'));
  new IntersectionObserver(([e]) => { preList = !e.isIntersecting && e.boundingClientRect.top >= 0; paintSee(); }).observe($('#res-h'));
  // شريط الأيام طلع فوق الشاشة والعميل لسه ما اختارش: الزرار الثابت يبقى «اختار أيامك»
  new IntersectionObserver(([e]) => { pastWhen = !e.isIntersecting && e.boundingClientRect.top < 0; paintSee(); }).observe($('#x-search'));
  // ما يغطيش شريط الأيام على الشاشات القصيرة
  ['0px', '0px 0px -72px 0px'].forEach((rootMargin) => new IntersectionObserver(() => paintSee(), { threshold: [0, .4, 1], rootMargin }).observe($('#x-when')));
}
function drawList() {
  const pool = ALL.filter((c) => c.offer_type === st.o);
  const list = pool.filter((c) => fits(c, st.rooms) && isFree(c));
  const key = st.o === 'rent' ? 'price_night' : 'price_total';
  // «أول القايمة» من لوحة التحكم، وبعده ترتيب محارب (الرقم الأصغر فوق، والفاضي آخر حاجة)، وبعده الأرخص
  const ord = (c) => (c.sort_order == null ? 9e9 : c.sort_order);
  list.sort((a, b) => (b.featured ? 1 : 0) - (a.featured ? 1 : 0) || ord(a) - ord(b) || (Number(a[key]) || 9e9) - (Number(b[key]) || 9e9));
  seeText(list.length); paintSee();
  const label = ([...ROOM_CH, OFF_CH].find(([k]) => k === st.rooms) || [])[1];
  const sale = st.o === 'sale';
  $('#res-k').textContent = sale ? tr('للتمليك', 'For sale') : tr('للإيجار', 'For rent');
  $('#res-h').textContent = st.rooms === 'all' ? (sale ? tr('شاليهات للتمليك', 'Chalets for sale') : tr('اختار إقامتك', 'Choose your stay')) : label;
  const what = st.rooms !== 'all' ? KIND[st.rooms] : tr('شاليه', 'chalets');
  const wa = s.whatsapp ? waLink(s, EN ? `Hello, I am looking for ${what} ${sale ? 'for sale' : 'for rent'} in ${v?.name || 'La Hacienda'}` : `مرحبًا، أبحث عن ${what} ${sale ? 'للتمليك' : 'للإيجار'} في ${v?.name || 'لا هاسياندا'}`) : '';
  const none = EN ? `No ${st.rooms === 'all' ? 'chalets' : KIND[st.rooms]} ${sale ? 'for sale' : 'for rent'} right now` : `لا يوجد ${st.rooms === 'all' ? 'شاليهات' : KIND[st.rooms]} ${sale ? 'للتمليك' : 'للإيجار'} حاليًا`;
  $('#list').innerHTML = list.length ? list.map(card).join('') : stay && !sale ? `<div class="x-empty"><b>${tr('مفيش شاليه فاضي بالاختيار ده', 'Nothing free for this choice')}</b><small>${tr('جرّب أيام تانية، أو نوع شاليه تاني.', 'Try other dates or another chalet type.')}</small><button type="button" class="xb" data-when>${tr('غيّر الأيام', 'Change dates')}</button></div>` : `<div class="x-empty"><b>${none}</b><small>${tr('أخبرنا بما تبحث عنه، ونبلغك فور توفره.', 'Tell us what you are looking for and we will let you know as soon as it is available.')}</small>${wa ? `<a class="xb" href="${esc(wa)}" target="_blank" rel="noopener">${tr('تواصل معنا', 'Contact us')}</a>` : ''}</div>`;
}

// ============ التمليك: كل القرى، وطلب شراء، وعرض وحدة ============
const VL = (await staticData('villages')) || [];
function drawSale() {
  const sale = st.o === 'sale'; document.documentElement.classList.toggle('is-sale', sale);
  $('.x-where').textContent = sale ? tr('تمليك في قرى راس سدر', 'For sale across Ras Sudr resorts') : tr('شاليهات في لا هاسياندا', 'Chalets in La Hacienda');
  const box = $('#vils'); box.hidden = !sale; if (!sale || box.dataset.ok) return; box.dataset.ok = '1';
  const n = ALL.filter((c) => c.offer_type === 'sale').length;
  box.innerHTML = `<div class="sl-ask"><h2>${tr('بتدوّر على حاجة معينة؟', 'Looking for something specific?')}</h2><p>${tr('قولنا القرية وعدد الغرف، ونرد عليك بالمتاح.', 'Tell us the resort and bedrooms, and we will send you what is available.')}</p><button type="button" class="xb" data-want="">${tr('اطلب وحدة', 'Send a request')}</button></div>
    <div class="x-head"><h2>${tr('قرى راس سدر', 'Ras Sudr resorts')}</h2></div>
    <div class="vr">${VL.map((x, i) => { const has = x.id === F && n; const nm = L(x, 'name'); return `<a class="vr-c${has ? ' on' : ''}" href="village.html?v=${encodeURIComponent(x.slug || x.id)}">
      <img src="${esc(thumb(x.cover_image))}" alt="${esc(nm)}" ${i > 2 ? 'loading="lazy" ' : ''}decoding="async" width="300" height="225"><b>${esc(nm)}</b><small>${has ? countW(n, 'all') : tr('اسأل عن المتاح', 'Ask for availability')}</small></a>`; }).join('')}</div>
    <button type="button" class="x-other sl-own" data-own><span><b>${tr('عندك وحدة عايز تبيعها؟', 'Want to sell your unit?')}</b><small>${tr('ابعت بياناتها ونعرضها هنا.', 'Send us the details and we will list it here.')}</small></span><em>${tr('اعرض وحدتك', 'List it')}</em></button>`;
}
function saleForm(own, slug) {
  const any = tr('أي قرية', 'Any resort'); const o = (a, d) => a.map((x) => `<option${x === d ? ' selected' : ''}>${esc(x)}</option>`).join('');
  const names = VL.map((x) => L(x, 'name')); const cur = VL.find((x) => x.slug === slug || x.id === slug);
  const sh = sheet(`<div class="sheet-handle"></div><div class="sheet-top"><h2>${own ? tr('اعرض وحدتك', 'List your unit') : tr('اطلب وحدة تمليك', 'Request a unit')}</h2><button class="x-btn" type="button" data-close aria-label="${tr('إغلاق', 'Close')}" style="background:var(--chip)">${chev('M6 6l12 12M18 6L6 18')}</button></div>
    <form class="sheet-pad sl-f">
      <label class="field">${tr('القرية', 'Resort')}<select name="v">${o(own ? names : [any, ...names], cur ? L(cur, 'name') : '')}</select></label>
      <label class="field">${tr('عدد الغرف', 'Bedrooms')}<select name="r">${o([...(own ? [] : [tr('أي عدد', 'Any')]), ...ROOM_CH.slice(1).map((x) => x[1])], '')}</select></label>
      ${own ? '' : `<label class="field">${tr('الدفع', 'Payment')}<select name="p">${o([tr('كاش أو تقسيط', 'Cash or installments'), tr('كاش', 'Cash'), tr('تقسيط', 'Installments')], '')}</select></label>`}
      <label class="field">${own ? tr('السعر المطلوب', 'Asking price') : tr('الميزانية (لو تحب)', 'Budget (optional)')}<input name="b" inputmode="numeric" maxlength="20"></label>
      <button class="xb" type="submit">${tr('كمّل على واتساب', 'Continue on WhatsApp')}</button>
    </form>`, { label: own ? tr('اعرض وحدتك', 'List your unit') : tr('اطلب وحدة', 'Request a unit') });
  sh.el.querySelector('form').addEventListener('submit', (e) => { e.preventDefault(); const f = e.target;
    const rows = [[tr('القرية', 'Resort'), f.v.value], [tr('الغرف', 'Bedrooms'), f.r.value], [tr('الدفع', 'Payment'), f.p?.value], [own ? tr('السعر المطلوب', 'Asking price') : tr('الميزانية', 'Budget'), f.b.value.trim()]].filter((x) => x[1]).map((x) => x.join(': ')).join('\n');
    const url = waLink(s, `${own ? tr('أهلًا، عندي وحدة عايز أبيعها', 'Hello, I have a unit to sell') : tr('أهلًا، بدوّر على وحدة تمليك في راس سدر', 'Hello, I am looking to buy in Ras Sudr')}\n\n${rows}`); window.__wa = url; window.open(url, '_blank', 'noopener'); sh.close(); });
}
document.addEventListener('click', (e) => { const w = e.target.closest('[data-want]'); if (w) saleForm(false, w.dataset.want); else if (e.target.closest('[data-own]')) saleForm(true); });
if (p.want != null) setTimeout(() => saleForm(false, p.want), 300);

function drawVillage() {
  if (!v) return;
  const pts = String(v.description || '').replace(/\.\s+/g, '.\n').split(/\n+/).map((x) => x.trim()).filter(Boolean).slice(0, 3);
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
    st.rooms = ['all', 'off'].includes(r.dataset.r) ? r.dataset.r : Number(r.dataset.r);
    sync(); drawTypes(); drawList();
  }
});

async function drawReviews() {
  const sd = await staticData('reviews');
  const { data } = sd ? { data: sd.slice(0, 6) } : await sb.from('reviews').select('name, place, body, rating').eq('status', 'approved').order('sort_order').order('created_at', { ascending: false }).limit(6);
  const rv = data || [];
  // من غير آراء منشورة القسم كله مستخبي. لينك «اكتب رأيك» (#review) بيفضل شغال
  $('#rv').hidden = !rv.length;
  if (!rv.length) { $('#rv').innerHTML = ''; return; }
  $('#rv').innerHTML = `<div class="x-head"><p class="x-k dark">${tr('آراء الضيوف', 'Guest reviews')}</p><h2>${tr('قالوا عن إقامتهم', 'In their words')}</h2><hr></div>
    ${rv.length ? `<div class="x-rvs">${rv.map((r) => `<figure class="x-rv"><span class="x-stars" aria-label="${r.rating} / 5">${'★'.repeat(r.rating)}${'☆'.repeat(5 - r.rating)}</span><blockquote>${esc(r.body)}</blockquote><figcaption>${esc(r.name)}${r.place ? ` · ${esc(r.place)}` : ''}</figcaption></figure>`).join('')}</div>` : `<p class="x-rv-empty">${tr('كن أول من يشارك تجربته معنا.', 'Be the first to share your stay.')}</p>`}
    <button type="button" class="xb line x-rv-btn" data-review>${tr('شاركنا رأيك', 'Write a review')}</button>`;
}

function reviewForm() {
  let rating = 5;
  const sh = sheet(`<div class="sheet-handle"></div>
    <div class="sheet-top"><h2>${tr('شاركنا تجربتك', 'Share your stay')}</h2><button class="x-btn" type="button" data-close aria-label="${tr('إغلاق', 'Close')}" style="background:var(--chip)"><svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>
    <form class="sheet-pad x-rvf" id="rvf">
      <p class="x-rvf-lead">${tr('إيه رأيك في الإقامة؟ رأيك هيظهر على الويب سايت بعد ما نراجعه.', 'How was your stay? Your review appears after we check it.')}</p>
      <div class="x-stars-pick" role="radiogroup" aria-label="${tr('التقييم', 'Rating')}">${[1, 2, 3, 4, 5].map((n) => `<button type="button" role="radio" data-n="${n}" aria-label="${n} / 5">★</button>`).join('')}</div>
      <label class="field">${tr('الاسم', 'Name')}<input name="name" required minlength="2" maxlength="60" autocomplete="name"></label>
      <label class="field">${tr('رقم الموبايل (اختياري، مش هيظهر لحد)', 'Phone (optional, not shown)')}<input name="phone" type="tel" inputmode="tel" maxlength="20" dir="ltr" autocomplete="tel"></label>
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
    const { error: er } = await sb.rpc('submit_review', { p_name: fd.get('name'), p_body: fd.get('body'), p_rating: rating, p_place: null, p_phone: fd.get('phone') || null, p_chalet: (/^[0-9a-f-]{36}$/i.exec(new URLSearchParams(location.search).get('chalet') || '') || [null])[0] });
    if (er) {
      const m = sh.el.querySelector('#rv-err'); m.hidden = false;
      m.textContent = er.message.includes('too_many') ? tr('يوجد ضغط الآن، حاول بعد قليل.', 'Too many requests. Please try again shortly.') : tr('تعذر الإرسال. تأكد من كتابة الاسم والرأي وحاول مرة أخرى.', 'Could not send. Please enter your name and review and try again.');
      btn.disabled = false; btn.textContent = tr('إرسال', 'Send'); return;
    }
    f.innerHTML = `<div class="x-rvf-done"><h3>${tr('شكرًا لك', 'Thank you')}</h3><p>${tr('رأيك وصل، وهيظهر على الويب سايت بعد ما نراجعه.', 'We received your review. It will appear after we check it.')}</p><button class="xb" type="button" data-close>${tr('تم', 'Done')}</button></div>`;
  });
}
document.addEventListener('click', (e) => { if (e.target.closest('[data-review]')) reviewForm(); });
if (location.hash === '#review') reviewForm();

// ============ القوايم: تواصل ودليلك ============
const SV = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const IC = {
  whatsapp: '<path d="M4 20l1.3-3.9A8 8 0 1 1 8 19.1L4 20z"/>',
  phone: '<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z"/>',
  facebook: '<path d="M14 8h3V4h-3a4 4 0 0 0-4 4v3H7v4h3v6h4v-6h3l1-4h-4V8z"/>',
  instagram: '<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/>',
  tiktok: '<path d="M14 3v11.5a3.5 3.5 0 1 1-3.5-3.5"/><path d="M14 3c.5 2.8 2.3 4.6 5 5"/>',
  star: '<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/>',
  pin: '<path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>',
  place: '<path d="M4 21V9l8-6 8 6v12"/><path d="M9 21v-6h6v6"/>',
  food: '<path d="M7 3v8a2 2 0 0 0 4 0V3M9 11v10"/><path d="M17 21V3c-2 1.5-3 4-3 7h3"/>',
  kite: '<path d="M12 3l6 7-6 5-6-5z"/><path d="M12 15c0 3-2 4-4 6M12 15c1 2 3 2 4 4"/>',
  racket: '<circle cx="10" cy="9" r="6"/><path d="M14.5 13.5L20 19M18 21l3-3"/>',
  kayak: '<path d="M3 15c3 2 15 2 18 0"/><path d="M5 9l14 8M7 7l-2 2M19 17l2-2"/>',
  gym: '<path d="M6 8v8M18 8v8M3 10v4M21 10v4M6 12h12"/>',
  cart: '<path d="M3 4h2l2 11h11l2-8H7"/><circle cx="9" cy="19" r="1.5"/><circle cx="17" cy="19" r="1.5"/>',
  bag: '<path d="M5 8h14l-1 13H6z"/><path d="M9 8a3 3 0 0 1 6 0"/>',
  lamp: '<path d="M8 3h8l3 8H5z"/><path d="M12 11v8M8 21h8"/>',
  cross: '<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M12 8v8M8 12h8"/>',
  alert: '<path d="M12 3l9 16H3z"/><path d="M12 10v4M12 17h.01"/>',
  leaf: '<path d="M5 19c0-8 6-14 14-14 0 8-6 14-14 14z"/><path d="M5 19l8-8"/>',
};
const PIC = { 'سول للكايت سيرف': 'kite', 'بادل وتنس': 'racket', 'كاياك': 'kayak', 'الجيم': 'gym', 'باسم ماركت': 'cart', 'سول شوب': 'bag', 'هارت آند سول': 'lamp', 'صيدلية هايدي': 'cross', 'طوارئ': 'alert', 'فيجز آند أوليفز': 'leaf' };
const KIND_IC = { food: 'food', activity: 'kite', shop: 'bag', service: 'place' };
const GROUPS = [['food', tr('المطاعم', 'Dining')], ['activity', tr('الأنشطة', 'Activities')], ['shop', tr('التسوق', 'Shopping')], ['service', tr('خدمات', 'Services')]];
const chevM = SV(EN ? '<path d="M9 6l6 6-6 6"/>' : '<path d="M15 6l-6 6 6 6"/>');
const closeBtn = `<button class="x-btn" type="button" data-close aria-label="${tr('إغلاق', 'Close')}" style="background:var(--chip)"><svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button>`;
const telOf = (n) => `tel:${String(n).replace(/[^\d+]/g, '')}`;
const waOf = (n, text = '') => { let d = String(n).replace(/\D/g, ''); if (d.startsWith('0')) d = `2${d}`; return `https://wa.me/${d}${text ? `?text=${encodeURIComponent(text)}` : ''}`; };
const BI = (n) => `<i class="brand-ic" style="--ic:url(https://cdn.jsdelivr.net/npm/simple-icons@11/icons/${n}.svg)" aria-hidden="true"></i>`;
const tile = (href, inner, label, ext = true, attrs = '', sub = '') => `<a class="x-tile" ${href ? `href="${esc(href)}"` : 'href="#" role="button"'}${ext && href ? ' target="_blank" rel="noopener"' : ''} ${attrs}><span class="x-tile-box">${inner}</span><span class="x-tile-l">${esc(label)}</span>${sub ? `<span class="x-tile-s">${esc(sub)}</span>` : ''}</a>`;
// لو المكان ملوش لوجو: لوجو كتابي بحروف اسمه بدل ما المربع يبقى فاضي
const wordmark = (g) => { const [n, b] = String(L(g, 'name') || '').split('·').map((x) => x.trim()); return `<span class="x-wm"><b>${esc(n)}</b>${b ? `<small>${esc(b)}</small>` : ''}</span>`; };
const mi = (href, ic, label, sub, ext = true, attrs = '') => `<a class="x-mi" ${href ? `href="${esc(href)}"` : 'href="#" role="button"'}${ext && href ? ' target="_blank" rel="noopener"' : ''} ${attrs}><span class="x-mi-ic">${SV(IC[ic] || IC.place)}</span><span class="x-mi-t"><b>${esc(label)}</b>${sub ? `<small>${esc(sub)}</small>` : ''}</span><span class="x-mi-ch">${chevM}</span></a>`;

function contactMenu() {
  const safe = (u) => (/^https?:\/\//i.test(u || '') ? u : '');
  const direct = [
    s.whatsapp && tile(waLink(s, tr('مرحبًا، أستفسر عن الإقامة في لا هاسياندا', 'Hello, I would like to ask about staying at La Hacienda')), BI('whatsapp'), tr('واتساب', 'WhatsApp'), true, '', String(s.whatsapp)),
    s.phone && tile(telOf(s.phone), SV(IC.phone), tr('اتصال', 'Call'), false, '', s.phone),
  ].filter(Boolean);
  const social = [
    safe(s.facebook) && tile(s.facebook, BI('facebook'), tr('فيسبوك', 'Facebook')),
    safe(s.instagram) && tile(s.instagram, BI('instagram'), tr('إنستجرام', 'Instagram')),
    safe(s.tiktok) && tile(s.tiktok, BI('tiktok'), tr('تيك توك', 'TikTok')),
  ].filter(Boolean);
  const grp = (title, arr) => (arr.length ? `<div class="x-gsec"><h3 class="x-gh">${title}</h3><div class="x-tiles x-fill">${arr.join('')}</div></div>` : '');
  const items = grp(tr('كلّمنا', 'Talk to us'), direct) + grp(tr('تابعنا', 'Follow us'), social);
  const sh = sheet(`<div class="sheet-handle"></div>
    <div class="sheet-top"><h2>${tr('تواصل معنا', 'Contact us')}</h2>${closeBtn}</div>
    <div class="sheet-pad x-menu">${items}</div>`, { label: tr('تواصل معنا', 'Contact us') });
  sh.el.addEventListener('click', (e) => {
    if (e.target.closest('[data-review]') || e.target.closest('[data-profile]') || e.target.closest('[data-favs]') || e.target.closest('[data-reqs]') || e.target.closest('[data-acc]') || e.target.closest('[data-app]')) { e.preventDefault(); /* النافذة الجديدة بتفتح فوقها، والرجوع بيرجّعك هنا */ }
  });
}

let GUIDE = null;
async function guideMenu() {
  if (!GUIDE) { const sd = await staticData('places'); const { data } = sd ? { data: sd } : await sb.from('guide_places').select('*').eq('is_visible', true).order('sort_order'); GUIDE = data || []; }
  const sh = sheet(`<div class="sheet-handle"></div>
    <div class="sheet-top"><div><h2>${tr('الخدمات', 'Services')}</h2><div class="sub">${tr(`كل ما تحتاجه حول ${v?.name || 'لا هاسياندا'} وراس سدر`, `Everything you need around ${v?.name || 'La Hacienda'} and Ras Sudr`)}</div></div>${closeBtn}</div>
    <div class="sheet-pad x-menu"><a class="x-guide" href="ras-sedr.html"><b>${tr('دليل راس سدر', 'Ras Sudr guide')}</b><span>${tr('إزاي توصل، وأحسن وقت للكايت، وتاكل فين', 'Getting there, best kite season, where to eat')}</span></a>${GUIDE.length ? GROUPS.map(([k, title]) => { const items = GUIDE.filter((g) => (g.kind || 'service') === k); return items.length ? `<div class="x-gsec"><h3 class="x-gh">${title}</h3><div class="x-tiles x-fill">${items.map((g) => tile('', mark(g), '', false, `data-place="${g.id}" aria-label="${esc(L(g, 'name'))}"`, L(g, 'subtitle'))).join('')}</div></div>` : ''; }).join('') : `<p class="x-rvf-lead">${tr('قريبًا', 'Coming soon')}</p>`}</div>`, { label: tr('الخدمات', 'Services') });
  sh.el.addEventListener('click', (e) => { const g = e.target.closest('[data-place]'); if (g) { e.preventDefault(); placeSheet(GUIDE.find((x) => x.id === g.dataset.place), { onBack: () => {} }); } });
}

// ============ تعرّف على مُحارب (مسودة لحد ما نكتب النص النهائي) ============
const ME = {
  name: tr('محارب محمد', 'Moharb Mohamed'),
  role: tr('وسيط عقاري · راس سدر', 'Real estate broker · Ras Sudr'),
  line: tr('٥ سنوات في عقارات راس سدر · من أهل المدينة', '5 years in Ras Sudr real estate · local to the town'),
  bio: (!EN && s.about_text && s.about_text.trim()) || tr(
    'أنا محارب محمد، من أهل راس سدر، وأعمل في العقارات هنا منذ خمس سنوات. أعرف القرى السياحية في راس سدر، وأساعدك تختار إقامتك أو شاليهك بثقة، وأتابع معك بنفسي من أول سؤال.',
    'I am Moharb Mohamed, from Ras Sudr, and I have worked in real estate here for five years. I know the tourist resorts of Ras Sudr, and I help you choose your stay or your chalet with confidence, looking after you personally from the first question.'),
  facts: [[tr('٥', '5'), tr('سنوات خبرة', 'years of experience')], [tr('راس سدر', 'Ras Sudr'), tr('من أهل المدينة', 'born and raised')], [tr('مباشر', 'Direct'), tr('تتعامل معي شخصيًا', 'you deal with me')]],
};
const avatar = (cls) => (s.about_photo ? `<img class="${cls}" src="${esc(img(s.about_photo))}" alt="${esc(ME.name)}">` : `<span class="${cls} x-mono" aria-hidden="true">${tr('م', 'M')}</span>`);
$('#x-pill').innerHTML = `${avatar('x-meb-ph')}<small>${tr('مين مُحارب؟', 'About')}</small>`;
$('#x-me').innerHTML = `${avatar('x-me-ph')}<div class="x-me-t"><small>${tr('تعرّف على مُحارب', 'Meet Moharb')}</small><b>${esc(ME.name)}</b><em>${esc(ME.line)}</em></div><button type="button" class="xb line" data-profile>${tr('اقرأ المزيد', 'Read more')}</button>`;
function profileSheet() {
  sheet(`<div class="sheet-handle"></div>
    <div class="sheet-top"><h2>${tr('تعرّف على مُحارب', 'Meet Moharb')}</h2>${closeBtn}</div>
    <div class="sheet-pad x-prof">
      <div class="x-prof-head">${avatar('x-prof-ph')}<div><b>${esc(ME.name)}</b><small>${esc(ME.role)}</small></div></div>
      <p class="x-prof-bio">${esc(ME.bio)}</p>
      <div class="x-prof-facts">${ME.facts.map(([a, b]) => `<div><b>${a}</b><small>${b}</small></div>`).join('')}</div>
      ${s.whatsapp ? `<a class="xb" href="${esc(waLink(s, tr('أهلًا يا محارب، شفت الويب سايت بتاعك وعايز أستفسر', 'Hello Moharb, I saw your website and have a question')))}" target="_blank" rel="noopener">${tr('كلّمني على واتساب', 'Message me on WhatsApp')}</a>` : ''}
    </div>`, { label: tr('تعرّف على مُحارب', 'Meet Moharb') });
}

// لينك مباشر لمكان في الدليل (من صفحة الشاليه): lh.html?place=<id>
if (p.place) { (async () => { if (!GUIDE) { const sd = await staticData('places'); const { data } = sd ? { data: sd } : await sb.from('guide_places').select('*').eq('is_visible', true).order('sort_order'); GUIDE = data || []; } placeSheet(GUIDE.find((g) => g.id === p.place), { onBack: guideMenu }); })(); }

// ============ مفضلتي وطلباتي ============
function favsSheet() {
  const ids = favs();
  const list = ids.map((id) => ALL.find((c) => c.id === id)).filter(Boolean);
  const link = (c) => new URL(`chalet.html?id=${c.id}`, location.href).href;
  const msg = encodeURIComponent(`${tr('الشاليهات اللي عجبتني في لا هاسياندا:', 'Chalets I liked at La Hacienda:')}\n${list.map((c) => `${nameOf(c)}: ${link(c)}`).join('\n')}`);
  sheet(`<div class="sheet-handle"></div>
    <div class="sheet-top"><div><h2>${tr('مفضلتي', 'Favourites')}</h2><div class="sub">${ACC ? tr('محفوظة على حسابك', 'Saved to your account') : tr('محفوظة على موبايلك', 'Saved on this phone')}</div></div>${closeBtn}</div>
    <div class="sheet-pad x-menu">${list.length ? `<div class="x-rows">${list.map((c) => `<a class="x-row" href="chalet.html?id=${c.id}"><img src="${esc(thumb(c.cover_image))}" alt=""><span><b>${esc(nameOf(c))}</b><small>${c.offer_type === 'sale' ? money(c.price_total) : `${money(c.price_night)} ${tr('لليلة', '/ night')}`}</small></span><span class="x-mi-ch">${chevM}</span></a>`).join('')}</div>
      <a class="xb line" href="https://wa.me/?text=${msg}" target="_blank" rel="noopener">${tr('ابعتها لأهلك على واتساب', 'Share on WhatsApp')}</a>`
      : `<p class="x-rvf-lead">${tr('دوس على القلب اللي على أي شاليه عشان تحفظه هنا، وترجعله أو تبعته لأهلك تختاروا مع بعض.', 'Tap the heart on any chalet to save it here, then come back to it or share it with your family.')}</p>`}</div>`, { label: tr('مفضلتي', 'Favourites') });
}
async function reqsSheet() {
  const rs = ACC ? [{ id: 0 }] : reqs();
  const sh = sheet(`<div class="sheet-handle"></div>
    <div class="sheet-top"><div><h2>${tr('طلباتي', 'My requests')}</h2><div class="sub">${ACC ? tr('كل طلباتك على حسابك', 'All requests on your account') : tr('الطلبات اللي بعتها من الموبايل ده', 'Requests sent from this phone')}</div></div>${closeBtn}</div>
    <div class="sheet-pad x-menu" id="rq-list">${rs.length ? `<p class="x-rvf-lead">${tr('جاري التحميل…', 'Loading…')}</p>` : `<p class="x-rvf-lead">${tr('لسه مبعتش طلبات. لما تبعت طلب حجز هتلاقيه هنا وتتابع حالته.', 'No requests yet. When you send a booking request, you can follow it here.')}</p>`}</div>`, { label: tr('طلباتي', 'My requests') });
  if (!rs.length) return;
  const phone = rs[0].phone || me().phone;
  const { data } = ACC ? await sb.rpc('guest_requests') : await sb.rpc('my_requests', { p_ids: rs.map((x) => x.id), p_phone: phone });
  const ST = { pending: [tr('مستني التأكيد', 'Awaiting confirmation'), 'wait'], accepted: [tr('متأكد', 'Confirmed'), 'ok'], rejected: [tr('غير متاح', 'Not available'), 'off'] };
  const box = sh.el.querySelector('#rq-list');
  box.innerHTML = (data || []).length ? `<div class="x-rows">${data.map((r) => { const [lbl, cls] = ST[r.status] || [r.status, 'wait']; return `<a class="x-row" href="chalet.html?id=${r.chalet_id}"><img src="${esc(img(r.cover_image))}" alt=""><span><b>${esc(EN && r.title_en ? r.title_en : r.title || r.code || '')}</b><small>${r.check_in ? fmtRange(r.check_in, r.check_out) : tr('طلب معاينة', 'Viewing request')} · #${r.id}</small></span><em class="x-st ${cls}">${lbl}</em></a>`; }).join('')}</div>` : `<p class="x-rvf-lead">${tr('مش لاقيين طلباتك. لو غيرت رقمك كلمنا على واتساب.', 'We could not find your requests. Contact us on WhatsApp.')}</p>`;
}

// ============ «أضف للشاشة»: أيقونة الويب سايت على شاشة الجهاز ============
// أندرويد والكمبيوتر (كروم وإيدج): سؤال التثبيت بيطلع على طول. آيفون: أبل بتمنع ده، فبنوري العميل يدوس فين
const UA = navigator.userAgent;
const IOS = /iPhone|iPad|iPod/.test(UA) || (/Macintosh/.test(UA) && navigator.maxTouchPoints > 1);
const INAPP = /FBAN|FBAV|FB_IAB|Instagram|TikTok|musical_ly|Bytedance|Snapchat|Line\//i.test(UA);
const bip = (ms) => new Promise((ok) => { if (window.__bip || !ms) return ok(window.__bip); const t = setTimeout(() => ok(null), ms); addEventListener('aqar-bip', () => { clearTimeout(t); ok(window.__bip); }, { once: true }); });
const APPQ = new URLSearchParams(location.search).get('add') === '1';
if (APPQ) { const u = new URL(location.href); u.searchParams.delete('add'); history.replaceState(history.state, '', u); }
let addBar = null; const closeAdd = () => { addBar?.remove(); addBar = null; };
// شريط صغير فوق شريط المتصفح، من غير ما يغطي الصفحة: يفضل ظاهر وهو بيدوس
const addCard = (inner, down = false) => { closeAdd(); addBar = document.createElement('div'); addBar.className = 'x-add'; addBar.setAttribute('role', 'dialog'); addBar.setAttribute('aria-label', tr('أضف للشاشة', 'Add to screen'));
  addBar.innerHTML = `<button type="button" class="x-add-x" data-addx aria-label="${tr('إغلاق', 'Close')}">${SV('<path d="M6 6l12 12M18 6L6 18"/>')}</button>${inner}${down ? `<em class="x-add-d" aria-hidden="true">${SV('<path d="M12 4v15M6 13.5l6 6 6-6"/>')}</em>` : ''}`;
  addBar.addEventListener('click', (e) => { if (e.target.closest('[data-addx]')) closeAdd(); }); document.body.append(addBar); };
async function appAdd(auto = false) {
  const ev = await bip(!IOS && !INAPP && window.chrome ? (auto ? 4000 : 1200) : 0);
  if (ev) {
    const go = async () => { window.__bip = null; closeAdd(); try { ev.prompt(); await ev.userChoice; } catch { /* */ } };
    if (!auto) return go();
    addCard(`<b>${tr('عقار مُحارب على شاشتك', 'Aqar Mohareb on your screen')}</b><button type="button" class="xb" data-go>${tr('أضف للشاشة', 'Add to screen')}</button>`); addBar.querySelector('[data-go]').onclick = go; return;
  }
  const home = `https://aqarmohareb.com/?add=1${EN ? '&lang=en' : ''}`;
  if (INAPP) { // جوه فيسبوك وإنستجرام: نفتح سفاري أو كروم على طول، والشريط بيطلع هناك لوحده
    const to = IOS ? `x-safari-${home}` : `intent://${home.slice(8)}#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=${encodeURIComponent(home)};end`; const nm = IOS ? tr('افتح في سفاري', 'Open in Safari') : tr('افتح في كروم', 'Open in Chrome');
    addCard(`<b>${tr('لازم من المتصفح', 'Needs your browser')}</b><div class="x-add-b"><a class="xb" href="${to}">${nm}</a><button type="button" class="xb line" data-cp>${tr('انسخ اللينك', 'Copy link')}</button></div>`);
    addBar.querySelector('[data-cp]').onclick = () => navigator.clipboard.writeText(home).then(() => note(tr('اللينك اتنسخ', 'Link copied')), () => prompt('', home));
    location.href = to; return;
  }
  const share = SV('<path d="M12 15V3.5M8.5 6.5L12 3l3.5 3.5"/><path d="M8 10H5.5v11h13V10H16"/>'); const plus = SV('<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M12 8.5v7M8.5 12h7"/>');
  const dots = (h) => SV([5.5, 12, 18.5].map((n) => `<circle cx="${h ? n : 12}" cy="${h ? 12 : n}" r="1.5" fill="currentColor" stroke="none"/>`).join('')); const lines = SV('<path d="M4 7h16M4 12h16M9 17h11"/>');
  // مكان «مشاركة» في سفاري بيختلف: iOS 27 جوه ≡ ، و iOS 26 جوه ••• ، والأقدم ظاهرة لوحدها
  const sv = /CriOS|FxiOS|EdgiOS/.test(UA) ? 0 : Number((UA.match(/Version\/(\d+)/) || [])[1] || 0);
  const S = [share, tr('مشاركة', 'Share')]; const H = [plus, tr('إضافة إلى الشاشة الرئيسية', 'Add to Home Screen')]; let steps = [S, H];
  if (IOS) { if (sv >= 26) steps = [[sv >= 27 ? lines : dots(1), ''], S, H]; }
  else if (/Android/.test(UA)) steps = [[dots(), ''], H];
  else if (/Safari/.test(UA) && !/Chrome|Chromium|Edg/.test(UA)) steps = [S, [plus, tr('إضافة إلى Dock', 'Add to Dock')]];
  else steps = [[dots(), ''], [plus, tr('تثبيت', 'Install')]];
  addCard(`<b>${tr('دوس بالترتيب', 'Tap in this order')}</b><ol>${steps.map(([i, t]) => `<li>${i}${t ? `<span>${t}</span>` : ''}</li>`).join('')}</ol>${IOS ? `<small>${tr('مش ظاهرة؟ «عرض المزيد»', 'Not there? “View More”')}</small>` : ''}`, /iPhone|iPod/.test(UA) && sv > 0);
}
if (APPQ) setTimeout(() => appAdd(true), 400);
addEventListener('appinstalled', closeAdd);

// ============ سحب الصفحة لتحت = تحديث (الأيقونة على الآيفون). سفاري وكروم وأندرويد فيهم دي من نفسهم ============
if (IOS && navigator.standalone) {
  const el = document.createElement('div'); el.className = 'x-ptr'; el.setAttribute('aria-hidden', 'true'); el.innerHTML = SV('<path d="M19.5 12a7.5 7.5 0 1 1-2.4-5.5"/><path d="M19.8 3.4v4h-4"/>'); document.body.append(el);
  const NEED = 84; let y0 = null, x0 = 0, d = 0, busy = false;
  const show = (v) => { const p = Math.min(v / NEED, 1); el.style.opacity = p; el.style.transform = `translate(-50%, ${Math.min(v * .5, 56)}px) rotate(${p * 300}deg)`; el.classList.toggle('on', p === 1); };
  const reset = () => { y0 = null; d = 0; el.classList.add('back'); show(0); };
  addEventListener('touchstart', (e) => { y0 = null; if (busy || e.touches.length !== 1 || scrollY > 0 || document.querySelector('.scrim, dialog[open], .x-add') || document.body.style.overflow === 'hidden') return; y0 = e.touches[0].clientY; x0 = e.touches[0].clientX; d = 0; el.classList.remove('back'); }, { passive: true });
  addEventListener('touchmove', (e) => { if (y0 === null) return; const t = e.touches[0]; const dy = t.clientY - y0; const dx = Math.abs(t.clientX - x0); if (e.touches.length > 1 || scrollY > 0 || (d === 0 && dx > 8 && dx > dy)) return reset(); d = Math.max(dy - 10, 0); show(d); }, { passive: true });
  addEventListener('touchend', () => { if (y0 === null) return; if (d < NEED) return reset(); y0 = null; busy = true; el.classList.add('go'); setTimeout(() => location.reload(), 350); }, { passive: true });
  addEventListener('touchcancel', () => { if (y0 !== null) reset(); }, { passive: true });
}

document.addEventListener('click', (e) => {
  const sc = e.target.closest('[data-sharec]');
  if (sc) { e.preventDefault(); e.stopPropagation(); const c = ALL.find((x) => x.id === sc.dataset.sharec); if (c) shareChalet({ ...c, title: nameOf(c) }, v?.name); return; }
  const fv = e.target.closest('[data-fav]');
  if (fv) { e.preventDefault(); e.stopPropagation(); const on = toggleFav(fv.dataset.fav); fv.setAttribute('aria-pressed', on); note(on ? tr(ACC ? 'اتحفظ في مفضلتك · تلاقيها في حسابك' : 'اتحفظ في مفضلتك · تلاقيها في «تسجيل دخول»', ACC ? 'Saved · find it in your account' : 'Saved · find it under Sign in') : tr('اتشال من المفضلة', 'Removed from favourites')); return; }
  if (e.target.closest('[data-favs]')) { favsSheet(); return; }
  if (e.target.closest('[data-home]')) { scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); return; }
  if (e.target.closest('[data-reqs]')) { reqsSheet(); return; }
  if (e.target.closest('[data-acc]')) { accSheet(); return; }
  if (e.target.closest('[data-app]')) { const o = document.querySelectorAll('.scrim'); o.forEach((x) => x.click()); setTimeout(appAdd, o.length ? 250 : 0); /* الرجوع في السجل يخلص الأول */ return; }
  if (e.target.closest('[data-profile]')) { profileSheet(); return; }
  const m = e.target.closest('[data-menu]');
  if (!m) return;
  if (m.dataset.menu === 'contact') contactMenu(); else guideMenu();
});

wireCards($('#list'));
drawTypes();
drawList();
checkBusy();
requestAnimationFrame(() => setTimeout(startSb, 0));
// العروض من قاعدة البيانات: نعيد الرسم بس لو اتغيرت عن الملف
const offKey = () => ALL.filter((c) => c._offer).map((c) => `${c.id}|${c._offer.start_day}|${c._offer.end_day}|${Number(c._offer.price)}`).sort().join();
offersP.then(({ data }) => { if (!data) return; const k0 = offKey(); ALL.forEach((c) => { delete c._offer; }); applyOffers(data); if (offKey() !== k0) { drawTypes(); drawList(); } }, () => {});
// لو الملف الثابت أقدم من قاعدة البيانات (شاليه اتعدل من شوية)، نحدّث الصفحة من قاعدة البيانات
if (chRes.fromFile) {
  chaletsChanged(ALL).then(async (changed) => {
    if (!changed) return;
    const [{ data: fresh }, { data: offs }] = await Promise.all([liveChalets(F), offersP]);
    if (!fresh) return;
    ALL = fresh; setRates(); applyOffers(offs); drawTypes(); drawList();
  });
}
drawVillage();
drawReviews();

// ---------- ضيوف مُحارب: الدخول والحساب ----------
// كود الدخول بالإيميل: يتفعّل لما نربط Supabase بخدمة الإيميلات (Resend)
const EMAIL_CODE = false;
const G = '<svg class="g-ic" viewBox="0 0 24 24" aria-hidden="true"><path fill="#4285F4" d="M22.6 12.2c0-.8-.1-1.5-.2-2.2H12v4.3h6a5.1 5.1 0 0 1-2.2 3.3v2.7h3.6c2-1.9 3.2-4.7 3.2-8.1z"/><path fill="#34A853" d="M12 23c3 0 5.5-1 7.3-2.7l-3.6-2.7c-1 .7-2.2 1.1-3.7 1.1-2.9 0-5.3-1.9-6.2-4.5H2.1v2.8A11 11 0 0 0 12 23z"/><path fill="#FBBC05" d="M5.8 14.2a6.6 6.6 0 0 1 0-4.3V7.1H2.1a11 11 0 0 0 0 9.9l3.7-2.8z"/><path fill="#EA4335" d="M12 5.4c1.6 0 3.1.6 4.2 1.7l3.2-3.2A11 11 0 0 0 2.1 7.1l3.7 2.8C6.7 7.3 9.1 5.4 12 5.4z"/></svg>';
// الطلبات والمفضلة في مكان واحد: جوه «تسجيل دخول» قبل التسجيل، وجوه «حسابي» بعده
const accRow = (attr, ic, t, d, n = 0) => `<${attr ? `button type="button" ${attr}` : 'div'} class="acc-row">${ic}<span><b>${t}${n ? ` <i>${num(n)}</i>` : ''}</b><small>${d}</small></span>${attr ? `<em>${chevM}</em>` : ''}</${attr ? 'button' : 'div'}>`;
const accRows = () => `<div class="acc-rows">${accRow('data-reqs', SV('<rect x="4" y="4" width="16" height="17" rx="2"/><path d="M8 2v4M16 2v4M4 9h16M8 13h5M8 17h8"/>'), ACC ? tr('طلباتي', 'My requests') : tr('تراجع طلباتك', 'Review your requests'), tr('كل طلب بعته، واتأكد ولا لسه', 'Every request and whether it is confirmed'), ACC ? 0 : reqs().length)}${accRow('data-favs', heartSvg, ACC ? tr('مفضلتي', 'Favourites') : tr('تشوف مفضلتك', 'See your favourites'), tr('الشاليهات اللي حفظتها، على أي موبايل أو كمبيوتر', 'Chalets you saved, on any device'), favs().length)}${ACC ? '' : accRow('', SV('<path d="M4 20l1-4L16 5l3 3L8 19l-4 1z"/><path d="M14 7l3 3"/>'), tr('تحجز أسرع', 'Book faster'), tr('اسمك ورقمك بيتكتبوا لوحدهم', 'Your name and number are filled in'))}</div>`;
const appRow = () => (matchMedia('(display-mode: standalone)').matches || navigator.standalone ? '' : `<button type="button" class="acc-app" data-app>${tr('أضف للشاشة', 'Add to screen')}</button>`);
function accSheet() {
  const sh = sheet(`<div class="sheet-handle"></div>
    <div class="sheet-top"><div><h2>${ACC ? tr('حسابي', 'My account') : tr('تسجيل دخول', 'Sign in')}</h2><div class="sub">${ACC ? esc(ACC.email || '') : tr('حساب مجاني، من غير باسورد', 'Free account, no password')}</div></div>${closeBtn}</div>
    <div class="sheet-pad x-menu" data-accbox></div>`, { label: tr('حسابي', 'My account') });
  const box = sh.el.querySelector('[data-accbox]');
  const draw = () => {
    if (!ACC) {
      box.innerHTML = `<p class="acc-lead">${tr('لما تسجل دخولك هتقدر:', 'When you sign in you can:')}</p>${accRows()}
        <div data-gbox${INAPP ? ' hidden' : ''}><button class="xb g-btn" type="button" data-google>${G}${tr('الدخول بحساب جوجل', 'Continue with Google')}</button>
        <p class="acc-note">${tr('هتختار حسابك على جوجل وترجع هنا على طول. بيوصلنا اسمك وإيميلك بس.', 'Pick your Google account and you come straight back here. We only receive your name and email.')}</p>
        <button type="button" class="acc-mail" data-mail>${tr('معنديش جوجل، ادخل بالإيميل', 'No Google? Use email')}</button></div>
        <form class="acc-form" data-accform${INAPP ? '' : ' hidden'}>
          <label class="field">${tr('الإيميل', 'Email')}<input name="email" type="email" inputmode="email" autocomplete="email" required dir="ltr" placeholder="name@email.com"></label>
          <button class="xb" type="submit">${EMAIL_CODE ? tr('ابعتلي كود الدخول', 'Email me a code') : tr('ابعتلي لينك الدخول', 'Email me a sign-in link')}</button>
          <p class="acc-note">${EMAIL_CODE ? tr('هيوصلك كود على إيميلك، تكتبه هنا وتبقى مسجّل.', 'We will email you a code. Type it here and you are in.') : tr('هيوصلك إيميل فيه لينك. دوس عليه وهترجع هنا وإنت مسجّل.', 'We will email you a link. Tap it and you will come back here signed in.')}</p>
        </form>${appRow()}`;
      const mail = (only) => { const f = box.querySelector('[data-accform]'); if (!f) return; f.hidden = false; box.querySelector('[data-mail]').hidden = true; if (only) box.querySelector('[data-gbox]').hidden = true; else f.email.focus(); };
      box.querySelector('[data-mail]').addEventListener('click', () => mail());
      googleOn().then((on) => { if (!on) mail(true); });
      box.querySelector('[data-google]').addEventListener('click', async (e) => {
        const gb = e.currentTarget; gb.disabled = true;
        const { error } = await signInGoogle();
        if (error) { gb.disabled = false; mail(); note(tr('في مشكلة، جرب تاني أو ادخل بالإيميل', 'Something went wrong. Try again or use email')); }
      });
      const codeStep = (email) => {
        box.innerHTML = `<form class="acc-form" data-codeform>
            <div class="acc-sent"><b>${tr('افتح إيميلك', 'Check your email')}</b><p>${tr(`بعتنالك كود على <span dir="ltr">${esc(email)}</span>. اكتبه هنا. لو مش لاقيه، بص في الـ Spam.`, `We sent a code to <span dir="ltr">${esc(email)}</span>. Type it here. Check spam if you cannot find it.`)}</p></div>
            <label class="field">${tr('الكود', 'Code')}<input name="code" class="acc-code" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]*" maxlength="8" required dir="ltr" placeholder="------"></label>
            <button class="xb" type="submit">${tr('دخول', 'Sign in')}</button>
            <button class="acc-again" type="button" data-again>${tr('ابعت الكود تاني', 'Send the code again')}</button>
          </form>`;
        const f = box.querySelector('[data-codeform]'); f.code.focus();
        f.code.addEventListener('input', () => { f.code.value = f.code.value.replace(/\D/g, ''); if (f.code.value.length === 6) f.requestSubmit(); });
        f.addEventListener('submit', async (e) => {
          e.preventDefault(); const btn = f.querySelector('[type=submit]'); if (btn.disabled) return;
          btn.disabled = true; btn.textContent = tr('لحظة…', 'One moment…');
          const { error } = await verifyCode(email, f.code.value.trim());
          if (error) { btn.disabled = false; btn.textContent = tr('دخول', 'Sign in'); f.code.select(); note(tr('الكود مش صح أو خلص وقته. جرب تاني', 'Wrong or expired code. Try again')); return; }
          sh.close(); note(tr('أهلًا بيك في ضيوف مُحارب', 'Welcome to Mohareb Guests'));
        });
        f.querySelector('[data-again]').addEventListener('click', async (e) => {
          const ab = e.currentTarget; ab.disabled = true;
          const { error } = await signInEmail(email);
          note(error ? tr('استنى دقيقة وجرب تاني', 'Wait a minute and try again') : tr('بعتنا كود جديد', 'New code sent'));
          setTimeout(() => { ab.disabled = false; }, 30000);
        });
      };
      box.querySelector('[data-accform]').addEventListener('submit', async (e) => {
        e.preventDefault();
        const email = e.target.email.value.trim(); const btn = e.target.querySelector('button');
        btn.disabled = true; btn.textContent = tr('بيتبعت…', 'Sending…');
        const { error } = await signInEmail(email);
        if (error) { btn.disabled = false; btn.textContent = EMAIL_CODE ? tr('ابعتلي كود الدخول', 'Email me a code') : tr('ابعتلي لينك الدخول', 'Email me a sign-in link'); note(tr('في مشكلة، اتأكد من الإيميل وجرب تاني', 'Something went wrong. Check the email and try again')); return; }
        if (EMAIL_CODE) return codeStep(email);
        box.innerHTML = `<div class="acc-sent"><b>${tr('افتح إيميلك', 'Check your email')}</b><p>${tr(`بعتنالك لينك على <span dir="ltr">${esc(email)}</span>. دوس عليه وهترجع هنا وإنت مسجّل. لو مش لاقيه، بص في الـ Spam.`, `We sent a link to <span dir="ltr">${esc(email)}</span>. Tap it to come back signed in. Check spam if you cannot find it.`)}</p></div>`;
      });
      return;
    }
    box.innerHTML = `${accRows()}<p class="acc-lead">${tr('بياناتك في الحجز', 'Your booking details')}</p><form class="acc-form" data-profform>
        <label class="field">${tr('الاسم', 'Name')}<input name="name" value="${esc(ACC.name || '')}" autocomplete="name"></label>
        <label class="field">${tr('رقم الموبايل', 'Phone')}<input name="phone" type="tel" dir="ltr" style="text-align:right" value="${esc(ACC.phone || '')}" autocomplete="tel" placeholder="01xxxxxxxxx"></label>
        <button class="xb" type="submit">${tr('حفظ', 'Save')}</button></form>
      <button type="button" class="xb line" data-signout>${tr('تسجيل خروج', 'Sign out')}</button>${appRow()}`;
    box.querySelector('[data-profform]').addEventListener('submit', (e) => { e.preventDefault(); saveMe(e.target.name.value.trim(), e.target.phone.value.trim()); note(tr('اتحفظ', 'Saved')); });
    box.querySelector('[data-signout]').addEventListener('click', async () => { await signOutAcc(); sh.close(); note(tr('اتسجل خروجك', 'Signed out')); });
  };
  draw();
}
// أيقونة الدخول في الهيدر: «دخول»، وبعد التسجيل أول حرف من اسمه واسمه تحتها
const accBtn = $('#x-acc');
const drawAcc = () => {
  if (!accBtn || !ACC) return void (accBtn && accBtn.dataset.in && location.reload());
  const w = (ACC.name || '').trim().split(/\s+/); const nm = /^(عبد|أبو|ابو|أم|ام|Abd|Abdel|Abu)$/i.test(w[0]) && w[1] ? `${w[0]} ${w[1]}` : w[0];
  accBtn.dataset.in = '1'; accBtn.setAttribute('aria-label', tr('حسابي', 'My account'));
  const sm = accBtn.querySelector('small'); if (sm) sm.textContent = nm || tr('حسابي', 'Account');
  accBtn.classList.add('on'); const nb = $('#x-nacc span'); if (nb) nb.textContent = nm || tr('حسابي', 'Account');
};
onAcc(drawAcc); drawAcc();
// أول ما يرجع من لينك الإيميل
onAcc((a) => { if (a && /access_token|type=magiclink|code=/.test(location.hash + location.search)) { history.replaceState(null, '', location.pathname); note(tr('أهلًا بيك في ضيوف مُحارب', 'Welcome to Mohareb Guests')); } });

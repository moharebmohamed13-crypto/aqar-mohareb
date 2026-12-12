import { sb, img, esc, num, money, icon, waLink, waMessage, T, SHOW, weekendLabel, EN, tr, vt, L, thumb, staticData } from './lib.js?v=32';
import { $, $$, params, bar, footer, sheet, lightbox, calendarSheet, fmtRange, nightsBetween, statusBadge, calIcon, x, slidesHtml, wireSlider, stayPrice, priceRowsHtml, shareIcon, shareChalet, chaletHeadline, chaletSubline, isWeekendNight, parse, addDays, iso, setAvail, nextFree, freeLabel } from './ui.js?v=44';

import { isFav, toggleFav, me, saveMe, addReq, heartSvg, note, ACC } from './guest.js?v=9';
import { placeSheet, mark } from './place.js?v=18';
const p = params();
document.body.classList.add('lux');
const page = $('#page');
const fromSite = document.referrer && new URL(document.referrer).host === location.host;
// الطلبات بتبدأ مع بعض بدل ما تستنى بعض
const SEL = '*, villages(id, name, slug, tagline, cover_image, map_url, village_features(features(name, sort_order)), name_en), chalet_features(features(name, name_en, icon, sort_order, grp))';
const liveCh = () => (/^[0-9a-f-]{36}$/i.test(p.id || '')
  ? sb.from('chalets').select(SEL).eq('id', p.id).maybeSingle()
  : p.c ? sb.from('chalets').select(SEL).ilike('code', /^\d+$/.test(p.c) ? `L\\_H.${String(p.c).padStart(2, '0')}` : String(p.c).replace(/[%_]/g, (m) => `\\${m}`)).limit(1).maybeSingle()
  : Promise.resolve({ data: null }));
// الشاليه من الملف الثابت الأول (سريع)، ولو مش فيه من قاعدة البيانات
const pick = (list) => (!list ? null : /^[0-9a-f-]{36}$/i.test(p.id || '') ? list.find((x) => x.id === p.id)
  : p.c ? list.find((x) => (/^\d+$/.test(p.c) ? x.code === `L_H.${String(p.c).padStart(2, '0')}` : String(x.code).toLowerCase() === String(p.c).toLowerCase())) : null);
const chP = staticData('chalets').then((list) => { const hit = pick(list); return hit ? { data: hit, fromFile: true } : liveCh(); });
const td0 = new Date();
const offP = chP.then(({ data }) => (data ? sb.from('price_offers').select('start_day, end_day, price').eq('chalet_id', data.id).eq('status', 'approved').gte('end_day', `${td0.getFullYear()}-${String(td0.getMonth() + 1).padStart(2, '0')}-${String(td0.getDate()).padStart(2, '0')}`) : { data: null }));
const s = await bar({ back: fromSite ? 'javascript:history.back()' : 'index.html', title: tr('تفاصيل الشاليه', 'Chalet details') });
document.body.classList.add('has-dock');
footer(s);
const chRes = await chP;
const c = chRes.data;

if (c) window.__cid = c.id;
// لو الشاليه اتعدل بعد آخر تحديث للملف الثابت، نعيد فتح الصفحة من قاعدة البيانات
if (c && chRes.fromFile) {
  sb.from('chalets').select('updated_at').eq('id', c.id).maybeSingle().then(({ data }) => {
    if (data && data.updated_at !== c.updated_at && !document.querySelector('.scrim')) { const u = new URL(location.href); u.searchParams.set('live', '1'); location.replace(u); }
  }, () => {});
}
if (!c) {
  page.innerHTML = `<div class="wrap" style="padding-top:24px"><div class="empty">${tr('الشاليه ده مش موجود أو اتشال.', 'This chalet is no longer available.')} <a href="index.html">${tr('ارجع للرئيسية', 'Back to home')}</a></div></div>`;
} else {
  { let late = false; const { data: offs } = await Promise.race([offP, new Promise((ok) => setTimeout(() => { late = true; ok({ data: null }); }, 800))]); c._offers = offs || [];
    if (late) offP.then(({ data }) => { if (data && data.length && !document.querySelector('.scrim')) location.reload(); }, () => {}); }
  const v = c.villages || {};
  if (EN && v.name_en) v.name = v.name_en;
  const rent = c.offer_type === 'rent';
  const can = c.status === 'available';
  const pics = [c.cover_image, ...(c.gallery || [])].filter(Boolean).filter((x, i, a) => a.indexOf(x) === i);
  const feats = (c.chalet_features || []).map((x) => x.features).filter(Boolean).sort((a, b) => a.sort_order - b.sort_order);
  const hasF = (ic) => feats.some((f) => f.icon === ic);
  let stay = rent && p.from && p.to && nightsBetween(p.from, p.to) > 0 ? { from: p.from, to: p.to, guests: Number(p.g) || 2 } : null;
  // التواريخ اللي اختارها العميل: فاضية ولا لأ (null = لسه بنتأكد)
  let stayOk = null;
  const checkStay = async () => {
    if (!stay) { stayOk = null; return; }
    const k = `${stay.from}|${stay.to}`;
    const { data } = await sb.from('blocked_dates').select('day').eq('chalet_id', c.id).gte('day', stay.from).lt('day', stay.to);
    if (!stay || `${stay.from}|${stay.to}` !== k) return;
    stayOk = !(data && data.length); if (ready) render();
  };
  // العربون: ليلة واحدة، بسعر الويك إند لو الإقامة فيها خميس أو جمعة (نفس حساب سجل الحجوزات)
  const arboun = () => {
    if (!stay) return null;
    let we = false;
    for (let d = parse(stay.from); d < parse(stay.to); d = addDays(d, 1)) if (isWeekendNight(d)) { we = true; break; }
    const base = Number(c.price_night) || 0;
    return we && c.weekend_price != null && c.weekend_price !== '' ? Number(c.weekend_price) : base;
  };
  const arbounHtml = () => (rent && stay && arboun() ? `<div class="pay-box"><b>${tr('العربون', 'Deposit to confirm')} ${money(arboun())}</b><span>${tr('ليلة واحدة بإنستا باي (InstaPay) عشان الحجز يتأكد. الباقي عند الوصول، والدفع كاش عند الوصول متاح بس لوحده مش بيأكد الحجز.', 'One night via InstaPay confirms the booking. The rest is paid on arrival; cash on arrival is accepted but does not confirm the booking on its own.')}</span></div>` : '');
  let ready = false;
  staticData('avail').then((a) => { setAvail(a); if (ready && !stay && rent) render(); });
  document.title = `${chaletHeadline(c)} – ${v.name || ''} | ${tr('عقار محارب', 'Aqar Mohareb')}`;

  // سياسة الإلغاء: في المعاينة دايمًا، وفي الموقع الحالي بس لو اتكتبت من لوحة التحكم
  const showCancel = document.body.classList.contains('lux') || !!(s.theme && s.theme.texts && String(s.theme.texts.cancelPolicy || '').trim());
  // الأماكن القريبة (من دليل القرية)
  const near = Array.isArray(c.nearby) ? c.nearby.filter((x) => x && x.id) : [];
  let places = [];
  { const sd = await staticData('places'); const { data: gp } = sd ? { data: sd } : await sb.from('guide_places').select('*').eq('is_visible', true).order('sort_order'); places = gp || []; }
  const nearList = near.length
    ? near.map((x) => ({ ...places.find((g) => g.id === x.id), min: x.min, by: x.by })).filter((x) => x.name).slice(0, 4)
    : places.filter((g) => ['مطعم سول', 'باسم ماركت', 'سول للكايت سيرف'].includes(g.name)).map((g) => ({ ...g, min: null }));
  const NEAR_IC = { food: 'food', activity: 'sports', shop: 'market', service: 'clinic' };
  const nearHtml = nearList.length && v.id ? `<div class="block c-near"><h2 class="h3">${tr('حواليك في القرية', 'Around you')}</h2>
    <div class="near-row">${nearList.map((g) => `<button type="button" class="near" data-near="${g.id}">
      <span class="near-lg">${mark(g)}</span>
      <b>${esc(L(g, 'name'))}</b>
      <small>${g.min ? (g.by === 'car' ? (EN ? `${g.min} min by car` : `${num(g.min)} دقيقة بالعربية`) : (EN ? `${g.min} min walk` : `${num(g.min)} دقيقة مشي`)) : esc(L(g, 'subtitle') || '')}</small></button>`).join('')}</div></div>` : '';

  // آراء الشاليه ده، ولو لسه مفيش: آراء عامة من عملاء عقار محارب
  const RV = 'id, name, place, body, rating, image';
  const rvAll = await staticData('reviews');
  let { data: rvs } = rvAll ? { data: rvAll.filter((r) => r.chalet_id === c.id).slice(0, 10) } : await sb.from('reviews').select(RV).eq('status', 'approved').eq('chalet_id', c.id).order('sort_order').order('created_at', { ascending: false }).limit(10);
  const own = !!(rvs && rvs.length);
  if (!own) ({ data: rvs } = rvAll ? { data: rvAll.slice(0, 3) } : await sb.from('reviews').select(RV).eq('status', 'approved').order('sort_order').order('created_at', { ascending: false }).limit(3));
  rvs = rvs || [];
  const stars = (k) => '★'.repeat(k) + '☆'.repeat(5 - k);
  const avg = own ? rvs.reduce((a, r) => a + r.rating, 0) / rvs.length : 0;
  const rvHtml = rvs.length ? `<div class="block"><h2 class="h3">${own ? tr('اللي أجّروه بيقولوا', 'Guest reviews') : tr('آراء عملاء عقار محارب', 'What our guests say')}</h2>
    ${own ? `<p style="margin:-4px 0 0;font-size:13px;color:var(--muted)"><span style="color:#B8862E;letter-spacing:1px">${stars(Math.round(avg))}</span> ${num(avg.toFixed(1))} ${tr('من ٥', '/ 5')} · ${num(rvs.length)} ${EN ? 'reviews' : rvs.length > 10 ? 'رأي' : 'آراء'}</p>` : ''}
    <div class="rv-list">${rvs.map((r) => `<figure class="rv-c"><span style="color:#B8862E;letter-spacing:1px">${stars(r.rating)}</span><blockquote>${esc(r.body)}</blockquote>${r.image ? `<img src="${esc(img(r.image))}" alt="سكرين شوت من رسالة العميل" loading="lazy">` : ''}<figcaption><b>${esc(r.name)}</b>${r.place ? ` · ${esc(r.place)}` : ''}</figcaption></figure>`).join('')}</div></div>` : '';

  const specs = [
    ['bed', c.rooms === 0 ? tr('استوديو', 'Studio') : c.rooms != null ? num(c.rooms) : null, c.rooms === 0 ? '' : EN ? (c.rooms === 1 ? 'bedroom' : 'bedrooms') : c.rooms === 1 ? 'غرفة' : 'غرف'],
    ['bath', c.bathrooms != null ? num(c.bathrooms) : null, EN ? (c.bathrooms > 1 ? 'bathrooms' : 'bathroom') : 'حمام'],
    ['area', c.area_m2 ? `${num(c.area_m2)} ${tr('م²', 'm²')}` : null, ''],
    ['floor', vt(c.floor), ''],
    ['eye', c.view ? (EN ? `${vt(c.view)} view` : `فيو ${c.view}`) : null, ''],
    ['users', c.max_guests ? num(c.max_guests) : null, tr('أفراد', 'guests')],
  ].filter((x) => x[1]);

  // تعليمات الإقامة (بتتعدل من لوحة التحكم ← النصوص)
  function rulesHtml(compact) {
    const lines = String(T('houseRules') || '').split('\n').map((x) => x.replace(/^[-•\s]+/, '').trim()).filter(Boolean);
    if (!lines.length) return '';
    return `<details class="house-rules"${compact ? '' : ' open'}><summary>${tr('تعليمات الإقامة', 'House rules')}</summary><ul>${lines.map((l) => `<li>${esc(l)}</li>`).join('')}</ul></details>`;
  }

  function render() {
    const n = stay ? nightsBetween(stay.from, stay.to) : 0;
    const pr = rent ? stayPrice(c, stay?.from, stay?.to) : null;
    page.innerHTML = `
    <div class="wrap c-layout">
      <div>
        ${slidesHtml(pics, c.title, 'gal')}
        ${pics.length > 1 ? `<div class="thumbs" style="padding-inline:0">${pics.map((q, i) => `<button type="button" data-i="${i}" aria-label="صورة ${i + 1}" aria-current="${i === 0}"><img src="${esc(thumb(q))}" alt="" loading="lazy" onload="this.classList.add('ld')"></button>`).join('')}</div>` : ''}
        ${pics.length > 4 ? `<button type="button" class="all-ph" data-allph>${icon('grid')}${tr(`عرض كل الصور (${num(pics.length)})`, `Show all ${pics.length} photos`)}</button>` : ''}
        <div class="c-head am-up">
          <div style="display:flex;gap:6px;align-items:center">${rent && can ? (stay ? (stayOk === false ? `<span class="badge b-warn">${tr('محجوز في التواريخ دي', 'Booked on these dates')}</span>` : stayOk ? `<span class="badge b-ok">${tr('متاح', 'Available')} ${esc(fmtRange(stay.from, stay.to))}</span>` : '') : nextFree(c) ? `<span class="badge b-ok">${esc(freeLabel(nextFree(c)))}</span>` : '') : statusBadge(c.status)}<span class="tag code" style="padding:2px 9px">${esc(c.code)}</span>
            ${document.body.classList.contains('lux') ? `<button class="share-btn fav-btn" type="button" data-favc aria-pressed="${isFav(c.id)}" aria-label="${tr('احفظ في المفضلة', 'Save')}">${heartSvg}<span>${tr('احفظ', 'Save')}</span></button>` : ''}
            ${SHOW('share') ? `<button class="share-btn" type="button" data-share aria-label="${tr('مشاركة الشاليه', 'Share')}">${shareIcon()}<span>${tr('مشاركة', 'Share')}</span></button>` : ''}</div>
          <h1>${esc(chaletHeadline(c))}</h1>
          <span class="sub" style="display:flex;gap:6px;align-items:center;font-size:14px">${icon('pin')} ${tr('قرية', '')} ${esc(v.name || '')}${chaletSubline(c) ? ` · ${esc(chaletSubline(c))}` : ''}</span>
          ${L(c, 'title') && !chaletHeadline(c).includes(L(c, 'title').trim()) ? `<span class="sub" style="font-size:13px">${esc(L(c, 'title'))}</span>` : ''}
          ${L(c, 'description') ? `<p class="c-desc">${esc(L(c, 'description'))}</p>` : ''}
        </div>
        <div class="block am-up">
          <h2 class="h3">${tr('السعر', 'Price')}</h2>
          <div class="rows">
            ${rent ? `${priceRowsHtml(c, pr)}${c.price_week && !n ? `<div><span>${tr('سعر الأسبوع', 'Weekly rate')}</span><b>${money(c.price_week)}</b></div>` : ''}`
            : `
              <div class="tot"><span>${tr('السعر الإجمالي', 'Total price')}</span><b>${money(c.price_total)}</b></div>
              ${c.down_payment ? `<div><span>${tr('المقدم', 'Down payment')}</span><b>${money(c.down_payment)}</b></div>` : ''}
              ${c.installment_period ? `<div><span>${tr('مدة التقسيط', 'Installments')}</span><b>${esc(c.installment_period)}</b></div>` : ''}`}
          </div>
          ${rent && n && pr.wkN ? `<p class="price-note-box">${esc(T('seasonNote'))}</p>` : ''}
        </div>
        <div class="block"><h2 class="h3">${tr('المواصفات', 'Details')}</h2><div class="spec-grid am-list" style="margin-top:0">${specs.map(([ic, val, l]) => `<div class="spec">${icon(ic)}<b>${esc(val)}</b>${l ? `<small>${l}</small>` : ''}</div>`).join('')}</div>${L(c, 'beds') ? `<p class="c-beds">${icon('bed')}<span><b>${tr('السراير', 'Beds')}</b> ${esc(L(c, 'beds'))}</span></p>` : ''}</div>
        ${feats.length ? `<div class="block"><h2 class="h3">${tr('هتلاقي إيه في الشاليه', 'What this place offers')}</h2>
          <div class="am-hi">${feats.slice(0, 6).map((f) => `<div>${icon(f.icon)}<span>${esc(L(f, 'name'))}</span></div>`).join('')}</div>
          ${feats.length > 6 ? `<button type="button" class="btn btn-soft btn-block" data-amen>${tr(`كل المميزات (${num(feats.length)})`, `Show all ${feats.length} amenities`)}</button>` : ''}</div>` : ''}
        ${nearHtml}
        ${rent ? `<div class="block"><h2 class="h3">${tr('قبل ما تحجز', 'Before you book')}</h2>
          <div class="rules-q">
            <div>${icon('coin')}<span>${tr('الدفع بإنستا باي (InstaPay)', 'Payment by InstaPay')}</span></div>
            <div>${icon('cal')}<span>${tr('مفيش حد أدنى للحجز، تقدر تحجز أي عدد ليالي', 'No minimum stay, book any number of nights')}</span></div>
            <div>${icon('home')}<span>${tr('الكهربا والمياه شاملين في السعر', 'Electricity and water included')}</span></div>
            ${hasF('wifi') ? `<div>${icon('wifi')}<span>${tr('فيه واي فاي', 'Wi-Fi available')}</span></div>` : ''}
            ${hasF('kitchen') ? `<div>${icon('kitchen')}<span>${tr('فيه مطبخ', 'Kitchen available')}</span></div>` : ''}
            <div>${icon('home')}<span>${tr('العنوان: لا هاسياندا، راس سدر. قدام القرية يافطة كبيرة عليها لوجو لا هاسياندا.', 'Address: La Hacienda, Ras Sudr. A large sign with the La Hacienda logo marks the entrance.')}${v.map_url ? ` <a href="${esc(v.map_url)}" target="_blank" rel="noopener">${tr('افتح اللوكيشن', 'Open location')}</a>` : ''}</span></div>
            <div>${icon('pin')}<span>${tr('حوالي ٢٠٠ كم من القاهرة، يعني ساعتين ونص بالعربية تقريبًا عبر نفق الشهيد أحمد حمدي.', 'About 200 km from Cairo, roughly 2.5 hours by car via the Ahmed Hamdi Tunnel.')} <a href="ras-sedr.html#arrive">${tr('دليل راس سدر', 'Ras Sudr guide')}</a></span></div>
            <div>${icon('whatsapp')}<span>${tr('بنرد على الطلبات من ١٠ الصبح لحد ٢ بالليل', 'We reply to requests from 10 am to 2 am')}</span></div>
            <div>${icon('clock')}<span>${esc(T('checkin'))}</span></div>
            <div>${icon('door')}<span>${esc(T('checkout'))}</span></div>
            <div>${icon('moon')}<span>${esc(T('quietHours'))}</span></div>
            <div>${icon('users')}<span>${tr('عائلات أو مجموعات شباب، من غير اختلاط', 'Families or same-gender groups only')}</span></div>
            <div>${icon('noparty')}<span>${tr('ممنوع الحفلات والتجمعات الكبيرة', 'No parties or large gatherings')}</span></div>
            <div>${icon('nosmoke')}<span>${tr('التدخين برّه الشاليه بس', 'Smoking outdoors only')}</span></div>
            <div>${icon('paw')}<span>${c.pets_allowed ? tr('الحيوانات الأليفة مسموحة', 'Pets allowed') : tr('ممنوع الحيوانات الأليفة', 'No pets')}</span></div>
          </div>
          ${showCancel ? `<div class="cancel-box">${icon('shield')}<div><b>${tr('سياسة الإلغاء', 'Cancellation policy')}</b><p>${esc(T('cancelPolicy'))}</p></div></div>` : ''}
          ${rulesHtml(true)}</div>` : ''}
        ${rvHtml}
        ${rent ? `<div class="block" style="margin-top:${rvs.length ? '10px' : '26px'}"><button type="button" class="btn btn-soft btn-block" data-write>${rvs.length ? tr('اكتب رأيك في الشاليه ده', 'Review this chalet') : tr('أجّرت الشاليه ده؟ اكتب رأيك', 'Stayed here? Leave a review')}</button></div>` : ''}
      </div>
      <div class="c-side">
        <div class="dock"><div class="wrap">
          <div class="p">${rent ? `<b>${n ? money(pr.total) : money(c.price_night)}</b><small>${n ? `${num(n)} ${tr('ليالي', n === 1 ? 'night' : 'nights')}${pr.deposit ? ` + ${tr('تأمين', 'deposit')} ${money(pr.deposit)}` : ''}` : tr('/ الليلة', '/ night')}</small>` : `<b>${money(c.price_total)}</b><small>${c.down_payment ? `${tr('مقدم', 'Down payment')} ${money(c.down_payment)}` : tr('السعر الإجمالي', 'Total price')}</small>`}</div>
          ${can ? `<button class="btn btn-dark am-cta" type="button" data-req>${esc(rent ? T('btnRequest') : T('btnViewing'))}</button>` : `<span class="badge b-off" style="padding:8px 12px">${c.status === 'sold' ? tr('تم البيع', 'Sold') : tr('غير متاح حاليًا', 'Not available')}</span>`}
          <a class="btn btn-soft" href="${waLink(s, waMessage(s, c, v) + (stay ? tr(`\nمن ${stay.from} لـ ${stay.to} · ${stay.guests} أفراد`, `\nFrom ${stay.from} to ${stay.to} · ${stay.guests} guests`) : ''))}" target="_blank" rel="noopener" aria-label="${tr('تواصل عبر واتساب', 'WhatsApp')}">${icon('whatsapp')}</a>
        </div></div>
      </div>
    </div>`;
    wireSlider(page);
  }

  const openCal = (next) => calendarSheet(c, {
    from: stay?.from, to: stay?.to, guests: stay?.guests, villageName: v.name,
    onDone: (r) => {
      stay = r; stayOk = null; checkStay();
      history.replaceState(null, '', `chalet.html?id=${c.id}&from=${r.from}&to=${r.to}&g=${r.guests}`);
      render();
      if (next) setTimeout(next, 0);
    },
  });


  function openReview() {
    let rating = 5;
    const sh = sheet(`<div class="sheet-handle"></div>
      <div class="sheet-top"><h2>${tr('رأيك في', 'Review')} ${esc(L(c, 'title'))}</h2><button class="x-btn" type="button" data-close aria-label="${tr('إغلاق', 'Close')}" style="background:var(--chip)">${x()}</button></div>
      <form class="sheet-pad" id="rvf" style="display:flex;flex-direction:column;gap:12px;padding-bottom:22px">
        <p style="margin:0;font-size:13px;color:var(--muted)">${tr('رأيك بيساعد غيرك يختار، وهيظهر بعد مراجعته.', 'Your review helps others choose. It appears after we check it.')}</p>
        <div class="rv-pick" role="radiogroup" aria-label="${tr('التقييم', 'Rating')}" style="display:flex;gap:6px;justify-content:center;direction:ltr">${[1, 2, 3, 4, 5].map((k) => `<button type="button" role="radio" data-n="${k}" aria-label="${k} / 5" style="width:46px;height:46px;border:0;background:none;font-size:34px;cursor:pointer;padding:0">★</button>`).join('')}</div>
        <label class="field">${tr('اسمك', 'Your name')}<input name="name" required minlength="2" maxlength="60" autocomplete="name" placeholder="${tr('مثلاً: أحمد محمد', '')}"></label>
        <label class="field">${tr('رقم الموبايل (اختياري — مش هيظهر لحد)', 'Phone (optional, not shown)')}<input name="phone" type="tel" inputmode="tel" maxlength="20" dir="ltr" style="text-align:right" placeholder="01xxxxxxxxx" autocomplete="tel"></label>
        <label class="field">${tr('رأيك', 'Your review')}<textarea name="body" required minlength="5" maxlength="600" rows="4" placeholder="${tr('احكيلنا تجربتك في الشاليه…', 'Tell us about your stay')}"></textarea></label>
        <p class="err" id="rv-err" hidden></p>
        <button class="btn btn-dark btn-block" type="submit">${tr('ابعت رأيي', 'Send review')}</button>
      </form>`, { label: tr('اكتب رأيك', 'Write a review') });
    const f = $('#rvf', sh.el);
    const paint = () => f.querySelectorAll('[data-n]').forEach((b) => { b.style.color = Number(b.dataset.n) <= rating ? '#C9A96A' : '#E4DFD5'; b.setAttribute('aria-checked', Number(b.dataset.n) === rating); });
    paint();
    f.querySelector('.rv-pick').addEventListener('click', (e) => { const b = e.target.closest('[data-n]'); if (b) { rating = Number(b.dataset.n); paint(); } });
    f.addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(f);
      const btn = f.querySelector('[type=submit]');
      btn.disabled = true; btn.textContent = tr('بيتبعت…', 'Sending');
      const { error: er } = await sb.rpc('submit_review', { p_name: fd.get('name'), p_body: fd.get('body'), p_rating: rating, p_place: v.name || null, p_chalet: c.id, p_phone: fd.get('phone') || null });
      if (er) { const m = $('#rv-err', sh.el); m.hidden = false; m.textContent = er.message.includes('too_many') ? tr('فيه ضغط دلوقتي، جرّب كمان شوية.', 'Too many requests. Please try again shortly.') : tr('اتأكد إنك كتبت اسمك ورأيك وجرّب تاني.', 'Please enter your name and review, then try again.'); btn.disabled = false; btn.textContent = tr('ابعت رأيي', 'Send review'); return; }
      f.innerHTML = `<div style="text-align:center;display:flex;flex-direction:column;gap:8px;padding:10px 0"><div style="font-size:30px">✓</div><h3 style="margin:0">${tr('شكرًا ليك!', 'Thank you')}</h3><p style="margin:0;color:var(--muted)">${tr('رأيك وصل، وهيظهر بعد مراجعته.', 'Your review was received and will appear after we check it.')}</p><button class="btn btn-dark btn-block" type="button" data-close>${tr('تمام', 'Done')}</button></div>`;
    });
  }

  let rqDraft = null; // اللي الزبون كتبه في فورم الطلب، عشان ما يضيعش لما يرجع يعدل التواريخ
  const dayLabel = (iso) => new Date(iso + 'T00:00:00').toLocaleDateString(EN ? 'en-GB' : 'ar-EG', { weekday: 'long', day: 'numeric', month: 'long' });
  function openRequest() {
    if (rent && !stay) return openCal(openRequest);
    const n = stay ? nightsBetween(stay.from, stay.to) : 0;
    const pr = stay ? stayPrice(c, stay.from, stay.to) : null;
    const sh = sheet(`<div class="sheet-handle"></div>
      <div class="sheet-top"><h2>${rent ? tr('طلب الحجز', 'Booking request') : tr('طلب معاينة', 'Viewing request')}</h2><button class="x-btn" type="button" data-close aria-label="${tr('إغلاق', 'Close')}" style="background:var(--chip)">${x()}</button></div>
      <form class="sheet-pad" id="rq" style="display:flex;flex-direction:column;gap:12px" novalidate>
        <div id="rq-fields" style="display:flex;flex-direction:column;gap:12px">
        <div class="sum"><img src="${esc(thumb(c.cover_image))}" alt=""><div><b>${esc(L(c, 'title'))}</b><span>${esc(v.name || '')} · ${esc(c.code)}</span>
          ${stay ? `<span style="color:var(--ink)">${fmtRange(stay.from, stay.to)}، ${num(n)} ${tr('ليالي', n === 1 ? 'night' : 'nights')}، ${num(stay.guests)} ${tr('أفراد', 'guests')}</span><b>${money(pr.total)}${pr.hk ? ` <small style="font-weight:400;color:var(--muted)">${tr('شامل هاوس كيبنج', 'incl. housekeeping')}</small>` : ''}</b>` : `<b>${money(c.price_total)}</b>`}</div></div>
        ${stay ? `<button type="button" class="rq-recal" data-recal>${calIcon()} ${tr('تعديل التواريخ أو عدد الأفراد', 'Change dates or guests')}</button>` : ''}
        ${stay ? `<div class="price-note-box" style="margin:0">${esc(T('checkin'))} · ${esc(T('checkout'))}</div>` : ''}
        ${arbounHtml()}
        ${pr && (pr.deposit || pr.wkN) ? `<div class="price-note-box" style="margin:0">${pr.deposit ? `<b>${tr('تأمين مسترد', 'Refundable deposit')} ${money(pr.deposit)}</b> — ${esc(T('depositNote'))}` : ''}${pr.deposit && pr.wkN ? '<br>' : ''}${pr.wkN ? esc(T('seasonNote')) : ''}</div>` : ''}
        <label class="field">${tr('الاسم', 'Full name')}<input name="name" autocomplete="name" required minlength="2" maxlength="80" placeholder="${tr('اسمك بالكامل', '')}"></label>
        <label class="field">${tr('رقم الموبايل', 'Phone number')}<input name="phone" type="tel" autocomplete="tel" inputmode="tel" required dir="ltr" style="text-align:right" placeholder="01xxxxxxxxx"></label>
        <label class="field">${tr('ملاحظات (اختياري)', 'Notes (optional)')}<textarea name="notes" rows="2" maxlength="500" placeholder="${rent ? tr('أي طلب خاص؟', 'Any special request?') : tr('أنسب معاد للمعاينة؟', 'Best time for the viewing?')}"></textarea></label>
        ${rent ? `<p class="note-box" style="margin:0;display:block;line-height:1.7">${esc(T('requestNote'))}</p>` : ''}
        </div>
        <div id="rq-review" hidden style="display:flex;flex-direction:column;gap:12px"></div>
        <div class="rq-foot"><div id="rq-agree"></div>
        <p class="err" id="rq-err" hidden></p>
        <button class="btn btn-dark btn-block" type="submit" id="rq-go">${tr('راجع طلبك', 'Review your request')}</button>
        <a class="btn btn-soft btn-block" id="rq-wa" href="${waLink(s, waMessage(s, c, v) + (stay ? tr(`\nمن ${stay.from} لـ ${stay.to} · ${stay.guests} أفراد`, `\nFrom ${stay.from} to ${stay.to} · ${stay.guests} guests`) : ''))}" target="_blank" rel="noopener">${icon('whatsapp')} ${tr('أو كمّل على واتساب', 'Or continue on WhatsApp')}</a>
        </div>
      </form>`, { label: tr('طلب الحجز', 'Booking request') });
    const f = $('#rq', sh.el);
    { const m = me(); if (m.name && !f.name.value) f.name.value = m.name; if (m.phone && !f.phone.value) f.phone.value = m.phone; }
    if (rqDraft) { ['name', 'phone', 'notes'].forEach((k) => { if (rqDraft[k]) f[k].value = rqDraft[k]; }); }
    const keep = () => { rqDraft = { name: f.name.value, phone: f.phone.value, notes: f.notes.value }; };
    const rc = $('[data-recal]', sh.el);
    if (rc) rc.addEventListener('click', () => { keep(); openCal(() => { sh.close(); openRequest(); }); });
    const err = $('#rq-err', sh.el);
    const fields = $('#rq-fields', sh.el), review = $('#rq-review', sh.el), go = $('#rq-go', sh.el), wa = $('#rq-wa', sh.el);
    const sendLabel = rent ? tr('تأكيد وإرسال الطلب', 'Confirm and send') : tr('تأكيد وإرسال', 'Confirm and send');
    let mode = 'form';
    const backToForm = (focus) => { mode = 'form'; $('#rq-agree', sh.el).innerHTML = ''; review.hidden = true; fields.hidden = false; wa.hidden = false; go.textContent = tr('راجع طلبك', 'Review your request'); err.hidden = true; sh.el.querySelector('.sheet-top h2').textContent = rent ? tr('طلب الحجز', 'Booking request') : tr('طلب معاينة', 'Viewing request'); if (focus) f[focus].focus(); };
    const edit = (label, attr) => `<button type="button" class="rv-edit" ${attr}>${label}</button>`;
    // شاشة "راجع طلبك" قبل الإرسال
    const showReview = (name, phone) => {
      mode = 'review';
      sh.el.querySelector('.sheet-top h2').textContent = tr('راجع طلبك', 'Review your request');
      review.innerHTML = `
        <p class="rv-lead">${tr('اتأكد إن كل حاجة مظبوطة قبل ما تبعت. لو فيه حاجة محتاجة تتغير دوس «تعديل».', 'Check everything before sending. Tap Edit to change anything.')}</p>
        <div class="rv-sec"><div class="rv-h"><b>${tr('الشاليه', 'Chalet')}</b></div>
          <div class="rv-chalet"><img src="${esc(thumb(c.cover_image))}" alt=""><span><b>${esc(chaletHeadline(c))}</b><small>${esc(c.code)} · ${tr('قرية', '')} ${esc(v.name || '')}</small></span></div></div>
        ${stay ? `<div class="rv-sec"><div class="rv-h"><b>${tr('الإقامة', 'Stay')}</b>${edit(tr('تعديل', 'Edit'), 'data-rv-dates')}</div>
          <div class="rows"><div><span>${tr('الوصول', 'Check-in')}</span><b>${esc(dayLabel(stay.from))}</b></div><div><span>${tr('المغادرة', 'Check-out')}</span><b>${esc(dayLabel(stay.to))}</b></div><div><span>${tr('عدد الليالي', 'Nights')}</span><b>${num(n)}</b></div><div><span>${tr('عدد الأفراد', 'Guests')}</span><b>${num(stay.guests)}</b></div></div></div>
        <div class="rv-sec"><div class="rv-h"><b>${tr('الحساب', 'Price')}</b></div><div class="rows">${priceRowsHtml(c, pr)}</div>${arbounHtml()}</div>` : `<div class="rv-sec"><div class="rv-h"><b>${tr('السعر', 'Price')}</b></div><div class="rows"><div class="tot"><span>${tr('السعر الإجمالي', 'Total price')}</span><b>${money(c.price_total)}</b></div></div></div>`}
        <div class="rv-sec"><div class="rv-h"><b>${tr('بياناتك', 'Your details')}</b>${edit(tr('تعديل', 'Edit'), 'data-rv-info')}</div>
          <div class="rows"><div><span>${tr('الاسم', 'Name')}</span><b>${esc(name)}</b></div><div><span>${tr('الموبايل', 'Phone')}</span><b dir="ltr">${esc(phone)}</b></div>${f.notes.value.trim() ? `<div><span>${tr('ملاحظات', 'Notes')}</span><b style="font-weight:400">${esc(f.notes.value.trim())}</b></div>` : ''}</div></div>
        ${rent && showCancel ? `<div class="cancel-box">${icon('shield')}<div><b>${tr('سياسة الإلغاء', 'Cancellation policy')}</b><p>${esc(T('cancelPolicy'))}</p></div></div>` : ''}
        ${rent && rulesHtml(true) ? rulesHtml(true) : ''}`;
      $('#rq-agree', sh.el).innerHTML = rent && rulesHtml(true) ? `<label class="rv-agree"><input type="checkbox" id="rv-ok"><span>${tr('قريت تعليمات الإقامة وموافق عليها', 'I have read and accept the house rules')}</span></label>` : '';
      fields.hidden = true; review.hidden = false; wa.hidden = true; go.textContent = sendLabel; err.hidden = true;
      sh.el.scrollTop = 0;
      const d = $('[data-rv-dates]', review); if (d) d.onclick = () => { keep(); openCal(() => { sh.close(); openRequest(); }); };
      $('[data-rv-info]', review).onclick = () => backToForm('name');
    };
    f.addEventListener('submit', async (e) => {
      e.preventDefault();
      err.hidden = true;
      const name = f.name.value.trim();
      const phone = f.phone.value.replace(/[^\d+]/g, '');
      if (mode === 'form') {
        if (name.length < 2) { err.textContent = tr('اكتب اسمك', 'Please enter your name'); err.hidden = false; return f.name.focus(); }
        if (phone.length < 8) { err.textContent = tr('اكتب رقم موبايل صحيح', 'Please enter a valid phone number'); err.hidden = false; return f.phone.focus(); }
        return showReview(name, phone);
      }
      const ok = $('#rv-ok', sh.el);
      if (ok && !ok.checked) { err.textContent = tr('علّم على «موافق على تعليمات الإقامة» عشان تكمل', 'Please accept the house rules to continue'); err.hidden = false; return ok.focus(); }
      const btn = go;
      btn.disabled = true; btn.textContent = tr('بيتبعت...', 'Sending');
      const { data: id, error } = await sb.rpc('request_booking', {
        p_chalet: c.id, p_kind: rent ? 'rent' : 'viewing', p_name: name, p_phone: phone,
        p_in: stay?.from || null, p_out: stay?.to || null, p_guests: stay?.guests || null, p_notes: f.notes.value,
      });
      if (error) {
        btn.disabled = false; btn.textContent = sendLabel;
        err.textContent = error.message.includes('dates_not_available') ? tr('للأسف الأيام دي اتحجزت دلوقتي — اختار تواريخ تانية.', 'Sorry, these dates were just booked. Please choose other dates.') : tr('حصلت مشكلة، جرّب تاني أو كلمنا واتساب.', 'Something went wrong. Try again or contact us on WhatsApp.');
        if (error.message.includes('dates_not_available') && stay) {
          stayOk = false;
          // نعرض شاليهات تانية فاضية في نفس التواريخ (من ملف الأيام المقفولة)
          Promise.all([staticData('chalets'), staticData('avail')]).then(([list, av]) => {
            if (!list || !av) return;
            const days = []; for (let d = parse(stay.from); d < parse(stay.to); d = addDays(d, 1)) days.push(iso(d));
            const alt = list.filter((x) => x.id !== c.id && x.offer_type === 'rent' && x.status === 'available' && (!x.max_guests || x.max_guests >= (stay.guests || 1)) && !days.some((k) => (av[x.id] || []).includes(k))).sort((a2, b2) => Number(a2.price_night) - Number(b2.price_night)).slice(0, 2);
            $('#rq-alt', sh.el)?.remove();
            if (!alt.length) return;
            err.insertAdjacentHTML('afterend', `<div class="alt-box" id="rq-alt"><b>${tr('فاضيين في نفس التواريخ', 'Free on the same dates')}</b>${alt.map((x) => `<a href="chalet.html?id=${x.id}&from=${stay.from}&to=${stay.to}&g=${stay.guests}"><img src="${esc(thumb(x.cover_image))}" alt=""><span><b>${esc(chaletHeadline(x))}</b><small>${esc(x.code)} · ${money(x.price_night)} ${tr('/ الليلة', '/ night')}</small></span></a>`).join('')}</div>`);
          });
        }
        err.hidden = false;
        return;
      }
      const reqMsg = (rid) => {
        const pr = rent && stay ? stayPrice(c, stay.from, stay.to) : null;
        return EN
          ? [`Hello, booking request #${rid}`, `Chalet ${c.code}`, stay ? `${stay.from} to ${stay.to} (${pr.nights} nights)` : '', stay ? `${stay.guests} guests` : '', pr ? `Total: ${pr.total} EGP` : '', `Name: ${name}`].filter(Boolean).join('\n')
          : [`أهلًا، طلب ${rent ? 'حجز' : 'معاينة'} رقم ${rid}`, `شاليه ${c.code}`, stay ? `من ${fmtRange(stay.from, stay.to)}، ${pr.nights === 1 ? 'ليلة واحدة' : pr.nights === 2 ? 'ليلتين' : `${num(pr.nights)} ليالي`}` : '', stay ? `عدد الأفراد: ${num(stay.guests)}` : '', pr ? `الإجمالي: ${money(pr.total)}` : '', `الاسم: ${name}`].filter(Boolean).join('\n');
      };
      saveMe(name, phone); addReq(id, phone);
      if (ACC) sb.rpc('link_request_to_me', { p_id: id, p_phone: phone }).then(() => {});
      sh.el.innerHTML = `<div class="done">
        <span class="ok am-pop">${icon('check')}</span>
        <h2>${tr('طلبك وصل', 'Request received')}</h2>
        <p>${tr('رقم الطلب', 'Request')} <b style="color:var(--ink)">#${esc(id)}</b><br>${EN ? `We will contact you soon on ${esc(phone)} to confirm the ${rent ? 'booking' : 'viewing'}.` : `هنكلمك قريب على ${esc(phone)} نأكد ${rent ? 'الحجز' : 'المعاد'}.`}</p>
        ${document.body.classList.contains('lux') ? `<p class="done-track">${tr('تقدر تتابع طلبك في أي وقت من «تواصل» ثم «طلباتي».', 'You can follow your request anytime from Contact, then My requests.')}</p>` : ''}
        <p class="done-eta">${tr('بنرد على الطلبات خلال ساعة، من ١٠ الصبح لـ ٢ بالليل.', 'We usually reply within an hour, 10 am to 2 am.')}</p>
        <a class="btn btn-gold" target="_blank" rel="noopener" href="${waLink(s, reqMsg(id))}" style="margin-top:8px">${icon('whatsapp')} ${tr('ابعت الطلب على واتساب', 'Send the request on WhatsApp')}</a>
        <button class="btn btn-soft" type="button" data-close>${tr('إغلاق', 'Close')}</button>
      </div>`;
    });
  }

  page.addEventListener('click', (e) => {
    if (e.target.closest('[data-share]')) shareChalet(c, v.name);
    const nb = e.target.closest('[data-near]');
    if (nb) placeSheet(places.find((g) => g.id === nb.dataset.near));
    const fb = e.target.closest('[data-favc]');
    if (fb) { const on = toggleFav(c.id); fb.setAttribute('aria-pressed', on); note(on ? tr('اتحفظ في مفضلتك', 'Saved to your favourites') : tr('اتشال من المفضلة', 'Removed from favourites')); }
    if (e.target.closest('[data-cal]')) openCal();
    if (e.target.closest('[data-req]')) openRequest();
    if (e.target.closest('[data-write]')) openReview();
    if (e.target.closest('[data-allph]')) {
      const sh = sheet(`<div class="sheet-handle"></div><div class="sheet-top"><h2>${tr('كل الصور', 'All photos')}</h2><button class="x-btn" type="button" data-close aria-label="${tr('إغلاق', 'Close')}" style="background:var(--chip)">${x()}</button></div>
        <div class="sheet-pad ph-grid">${pics.map((q, i) => `<button type="button" data-ph="${i}"><img src="${esc(thumb(q))}" alt="" loading="lazy" decoding="async"></button>`).join('')}</div>`, { label: tr('كل الصور', 'All photos') });
      sh.el.addEventListener('click', (ev) => { const b = ev.target.closest('[data-ph]'); if (b) lightbox(pics.map(img), Number(b.dataset.ph)); });
    }
    if (e.target.closest('[data-amen]')) {
      const GR = [['sleep', tr('النوم', 'Bedroom')], ['kitchen', tr('المطبخ', 'Kitchen')], ['comfort', tr('الراحة والترفيه', 'Comfort')], ['outdoor', tr('برّه الشاليه', 'Outdoors')], ['safety', tr('الأمان', 'Safety')], ['', tr('تاني', 'Other')]];
      sheet(`<div class="sheet-handle"></div><div class="sheet-top"><h2>${tr('هتلاقي إيه في الشاليه', 'What this place offers')}</h2><button class="x-btn" type="button" data-close aria-label="${tr('إغلاق', 'Close')}" style="background:var(--chip)">${x()}</button></div>
        <div class="sheet-pad am-all">${GR.map(([k, l]) => { const fs = feats.filter((f) => (f.grp || '') === k); return fs.length ? `<h3>${l}</h3><ul>${fs.map((f) => `<li>${icon(f.icon)}${esc(L(f, 'name'))}</li>`).join('')}</ul>` : ''; }).join('')}</div>`, { label: tr('المميزات', 'Amenities') });
    }
  });
  ready = true; render(); checkStay();
  if (p.book === '1') openRequest();
}

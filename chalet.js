import { sb, img, esc, num, money, icon, waLink, waMessage, T, SHOW, weekendLabel, EN, tr, vt, L, thumb, staticData } from './lib.js?v=40';
import { $, $$, params, bar, footer, sheet, lightbox, calendarSheet, fmtRange, nightsBetween, statusBadge, calIcon, x, slidesHtml, wireSlider, stayPrice, priceRowsHtml, nightRatesHtml, shareIcon, shareChalet, chaletHeadline, chaletSubline, payRowsHtml, isWeekendNight, parse, addDays, iso, setAvail, nextFree, freeLabel, isAsk, fmtDay } from './ui.js?v=67';

import { isFav, toggleFav, me, saveMe, addReq, heartSvg, note, ACC, signInEmail } from './guest.js?v=19';
import { placeSheet, mark } from './place.js?v=40';
import { SUPABASE_URL, SUPABASE_KEY } from './config.js?v=19';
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
  : p.c ? (list.find((x) => (/^\d+$/.test(p.c) ? x.code === `L_H.${String(p.c).padStart(2, '0')}` : String(x.code).toLowerCase() === String(p.c).toLowerCase()))
    || (/^\d+$/.test(p.c) ? list.find((x) => x.code === `La_${String(p.c).padStart(2, '0')}`) : null)) : null);
const chP = staticData('chalets').then((list) => { const hit = pick(list); return hit ? { data: hit, fromFile: true } : liveCh(); });
const td0 = new Date();
const offP = chP.then(({ data }) => (data ? sb.from('price_offers').select('id, start_day, end_day, price, kind, label, label_en').eq('chalet_id', data.id).eq('status', 'approved').order('id', { ascending: false }).gte('end_day', `${td0.getFullYear()}-${String(td0.getMonth() + 1).padStart(2, '0')}-${String(td0.getDate()).padStart(2, '0')}`) : { data: null }));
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
  page.innerHTML = `<div class="wrap" style="padding-top:24px"><div class="empty"><p style="margin:0">${tr('الشاليه ده مش موجود أو اتشال.', 'This chalet is no longer available.')}</p><a class="btn btn-dark" href="index.html#list">${tr('شوف الشاليهات المتاحة', 'See available chalets')}</a></div></div>`;
} else {
  let ready = false;
  // العروض والمواسم من الملف الثابت على طول، ولو اتغيرت في قاعدة البيانات الصفحة تتحدث مكانها
  { const d0 = `${td0.getFullYear()}-${String(td0.getMonth() + 1).padStart(2, '0')}-${String(td0.getDate()).padStart(2, '0')}`;
    const key = (l) => l.map((o) => [o.id, o.start_day, o.end_day, Number(o.price), o.kind].join()).sort().join('|');
    const st = await staticData('offers');
    if (st && st.every((o) => o.kind)) { c._offers = st.filter((o) => o.chalet_id === c.id && o.end_day >= d0).sort((a, b) => b.id - a.id); offP.then(({ data }) => { if (data && key(data) !== key(c._offers)) { c._offers = data; if (ready) render(); } }, () => {}); }
    else c._offers = (await offP).data || []; }
  const v = c.villages || {};
  if (EN && v.name_en) v.name = v.name_en;
  const rent = c.offer_type === 'rent';
  const can = c.status === 'available';
  const ASK = isAsk(c); // من غير تقويم: العميل بيختار التواريخ ويسأل على واتساب
  const pics = [c.cover_image, ...(c.gallery || [])].filter(Boolean).filter((x, i, a) => a.indexOf(x) === i);
  const feats = (c.chalet_features || []).map((x) => x.features).filter(Boolean).sort((a, b) => a.sort_order - b.sort_order);
  const hasF = (ic) => feats.some((f) => f.icon === ic);
  let stay = rent && p.from && p.to && nightsBetween(p.from, p.to) > 0 ? { from: p.from, to: p.to, guests: Number(p.g) || 2 } : null;
  // التواريخ اللي اختارها العميل: فاضية ولا لأ (null = لسه بنتأكد)
  let stayOk = null;
  const checkStay = async () => {
    if (!stay || ASK) { stayOk = null; return; }
    const k = `${stay.from}|${stay.to}`;
    const { data } = await sb.from('blocked_dates').select('day').eq('chalet_id', c.id).gte('day', stay.from).lt('day', stay.to);
    if (!stay || `${stay.from}|${stay.to}` !== k) return;
    stayOk = !(data && data.length); if (ready) render();
  };
  const arboun = () => (stay ? stayPrice(c, stay.from, stay.to).arboun : null);
  staticData('avail').then((a) => { setAvail(a); if (ready && !stay && rent) render(); });
  document.title = `${chaletHeadline(c)} – ${v.name || ''} | ${tr('عقار مُحارب', 'Aqar Mohareb')}`;
  // لجوجل: وصف الشاليه واللينك الرسمي (صورة ونص المشاركة على فيسبوك وواتساب بييجوا من اللينك القصير)
  { const put = (sel, tag, at, k) => { let m = document.head.querySelector(sel); if (!m) { m = document.createElement(tag); Object.entries(at).forEach(([a, b]) => m.setAttribute(a, b)); document.head.append(m); } m.setAttribute(k[0], k[1]); };
    const txt = String(L(c, 'description') || '').replace(/\s+/g, ' ').trim(); const cut = txt.length > 150 ? `${txt.slice(0, 150).replace(/\s+\S*$/, '')}…` : txt;
    // الإيجار من غير سعر: جوجل بيحتفظ بالوصف القديم والأسعار بتتغير مع العروض
    const pr = !rent && Number(c.price_total) > 0 ? money(c.price_total) : '';
    put('meta[name="description"]', 'meta', { name: 'description' }, ['content', [cut || chaletHeadline(c), v.name, pr].filter(Boolean).join(' · ')]);
    put('link[rel="canonical"]', 'link', { rel: 'canonical' }, ['href', `https://aqarmohareb.com/chalet.html?id=${c.id}`]);
    if (c.cover_image) put('meta[property="og:image"]', 'meta', { property: 'og:image' }, ['content', `https://aqarmohareb.com/c/img/${c.id}.jpg`]); }

  // سياسة الإلغاء: في المعاينة دايمًا، وفي الموقع الحالي بس لو اتكتبت من لوحة التحكم
  const showCancel = document.body.classList.contains('lux') || !!(s.theme && s.theme.texts && String(s.theme.texts.cancelPolicy || '').trim());
  // الأماكن القريبة (من دليل القرية)
  let places = [];
  { const sd = await staticData('places'); const { data: gp } = sd ? { data: sd } : await sb.from('guide_places').select('*').eq('is_visible', true).order('sort_order'); places = gp || []; }
  // الوقت متسجل على المكان نفسه وواحد لكل الشاليهات. أول ٤: واحد من كل نوع والأقرب الأول، والباقي بزرار
  const nearAll = places.filter((g) => g.dist_min).map((g) => ({ ...g, min: g.dist_min, by: g.dist_by })).sort((a, b) => (a.by === 'car') - (b.by === 'car') || a.min - b.min || a.sort_order - b.sort_order);
  const nearTop = ['food', 'activity', 'shop', 'service'].map((k) => nearAll.find((g) => g.kind === k)).filter(Boolean);
  const nearList = [...nearTop, ...nearAll.filter((g) => !nearTop.includes(g))];
  const NEAR_IC = { food: 'food', activity: 'sports', shop: 'market', service: 'clinic' };
  const minTxt = (n) => (Number(n) === 1 ? 'دقيقة' : Number(n) === 2 ? 'دقيقتين' : `${num(n)} ${n <= 10 ? 'دقايق' : 'دقيقة'}`);
  const nearHtml = nearList.length && v.id ? `<div class="block c-near"><h2 class="h3">${tr('الأماكن القريبة', 'Around you')}</h2>
    <div class="near-row">${nearList.map((g, i) => `<button type="button" class="near" data-near="${g.id}"${i > 3 ? ' hidden' : ''}>
      <span class="near-lg">${mark(g)}</span>
      <b>${esc(L(g, 'name'))}</b>
      <small>${g.min ? (g.by === 'car' ? (EN ? `${g.min} min by car` : `${minTxt(g.min)} بالعربية`) : (EN ? `${g.min} min walk` : `${minTxt(g.min)} مشي`)) : esc(L(g, 'subtitle') || '')}</small></button>`).join('')}</div>${nearList.length > 4 ? `<button type="button" class="all-ph" data-nearall>${EN ? `Show all ${nearList.length} places` : `شوف كل الأماكن (${num(nearList.length)})`}</button>` : ''}</div>` : '';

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
          <div style="display:flex;gap:6px;align-items:center">${ASK && can ? '' : rent && can ? (stay ? (stayOk === false ? `<span class="badge b-warn">${tr('محجوز في التواريخ دي', 'Booked on these dates')}</span>` : stayOk ? `<span class="badge b-ok">${tr('متاح', 'Available')} ${esc(fmtRange(stay.from, stay.to))}</span>` : '') : nextFree(c) ? `<span class="badge b-ok">${esc(freeLabel(nextFree(c)))}</span>` : '') : statusBadge(c.status)}<span class="tag code" style="padding:2px 9px">${esc(c.code)}</span>
            ${document.body.classList.contains('lux') ? `<button class="share-btn fav-btn" type="button" data-favc aria-pressed="${isFav(c.id)}" aria-label="${tr('احفظ في المفضلة', 'Save')}">${heartSvg}<span>${tr('احفظ', 'Save')}</span></button>` : ''}
            ${SHOW('share') ? `<button class="share-btn" type="button" data-share aria-label="${tr('مشاركة الشاليه', 'Share')}">${shareIcon()}<span>${tr('مشاركة', 'Share')}</span></button>` : ''}</div>
          <h1>${esc(chaletHeadline(c))}</h1>
          <span class="sub" style="display:flex;gap:6px;align-items:center;font-size:14px">${icon('pin')} ${tr('قرية', '')} ${esc(v.name || '')}${chaletSubline(c) ? ` · ${esc(chaletSubline(c))}` : ''}</span>
          ${!(EN && !c.title_en) && L(c, 'title') && !chaletHeadline(c).includes(L(c, 'title').trim()) ? `<span class="sub" style="font-size:13px">${esc(L(c, 'title'))}</span>` : ''}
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
            <div>${icon(ASK ? 'check' : 'cal')}<span>${tr('مفيش حد أدنى للحجز، تقدر تحجز أي عدد ليالي', 'No minimum stay, book any number of nights')}</span></div>
            <div>${icon('home')}<span>${tr('الكهربا والمياه شاملين في السعر', 'Electricity and water included')}</span></div>
            ${hasF('wifi') ? `<div>${icon('wifi')}<span>${tr('فيه واي فاي', 'Wi-Fi available')}</span></div>` : ''}
            ${hasF('kitchen') ? `<div>${icon('kitchen')}<span>${tr('فيه مطبخ', 'Kitchen available')}</span></div>` : ''}
            <div>${icon('home')}<span>${tr('العنوان: لا هاسياندا، راس سدر. قدام القرية يافطة كبيرة عليها لوجو لا هاسياندا.', 'Address: La Hacienda, Ras Sudr. A large sign with the La Hacienda logo marks the entrance.')}${v.map_url ? ` <a href="${esc(v.map_url)}" target="_blank" rel="noopener">${tr('افتح اللوكيشن', 'Open location')}</a>` : ''}</span></div>
            <div>${icon('pin')}<span>${tr('حوالي ٢٠٠ كم من القاهرة، يعني ساعتين ونص بالعربية تقريبًا عبر نفق الشهيد أحمد حمدي.', 'About 200 km from Cairo, roughly 2.5 hours by car via the Ahmed Hamdi Tunnel.')} <a href="ras-sedr.html#arrive">${tr('دليل راس سدر', 'Ras Sudr guide')}</a></span></div>
            <div>${icon('whatsapp')}<span>${ASK ? tr('بنرد على الاستفسارات من ١٠ الصبح لحد ٢ بالليل', 'We reply to enquiries from 10 am to 2 am') : tr('بنرد على الطلبات من ١٠ الصبح لحد ٢ بالليل', 'We reply to requests from 10 am to 2 am')}</span></div>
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
          <div class="p">${rent ? `<b>${n ? money(pr.total) : (() => { const om = Math.min(...(c._offers || []).filter((o) => o.kind !== 'season').map((o) => Number(o.price)).filter((x) => x > 0)); return om < Number(c.price_night) ? `${tr('من ', 'From ')}${money(om)}` : money(c.price_night); })()}</b><small>${n ? `${num(n)} ${tr('ليالي', n === 1 ? 'night' : 'nights')}${pr.deposit ? ` + ${tr('تأمين', 'deposit')} ${money(pr.deposit)}` : ''}` : tr('/ الليلة', '/ night')}</small>` : `<b>${money(c.price_total)}</b><small>${c.down_payment ? `${tr('مقدم', 'Down payment')} ${money(c.down_payment)}` : tr('السعر الإجمالي', 'Total price')}</small>`}</div>
          ${can ? `<button class="btn btn-dark am-cta" type="button" data-req>${esc(ASK ? tr('اسأل عن الإتاحة', 'Ask about availability') : rent ? T('btnRequest') : T('btnViewing'))}</button>` : `<span class="badge b-off" style="padding:8px 12px">${c.status === 'sold' ? tr('تم البيع', 'Sold') : tr('غير متاح حاليًا', 'Not available')}</span>`}
          <a class="btn btn-soft"${ASK && stay ? ' data-ask-wa' : ''} href="${waLink(s, ASK ? askMsg(stay) : (stay ? `${tr('أهلًا، عندي سؤال عن الشاليه ده', 'Hello, I have a question about this chalet')}\n\n${stayLines(stay)}` : waMessage(s, c, v)))}" target="_blank" rel="noopener" aria-label="${tr('تواصل عبر واتساب', 'WhatsApp')}">${icon('whatsapp')}</a>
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


  // ---------- «اسأل عن الإتاحة»: من / إلى وعدد الأفراد، وبعدها واتساب ----------
  // لو فيه أيام مقفولة عندنا بنقول للعميل أنهي أيام بالظبط، وواتساب بيفضل شغال في كل الأحوال
  // نفس الشاليه والأيام = نفس رقم الاستفسار
  const store = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch { /* */ } return null; };
  let askKey = store('aqar-ask');
  if (!askKey) { askKey = crypto.randomUUID ? crypto.randomUUID() : '10000000-1000-4000-8000-100000000000'.replace(/[018]/g, (x0) => (x0 ^ (crypto.getRandomValues(new Uint8Array(1))[0] & (15 >> (x0 / 4)))).toString(16)); store('aqar-ask', askKey); }
  function askRef(r) {
    let h = 7; for (const ch of `${askKey}|${c.id}|${r.from}|${r.to}|${r.guests}`) h = (Math.imul(h, 31) + ch.charCodeAt(0)) >>> 0;
    return String(1000 + (h % 9000));
  }
  // لينك «كمّل حجزك» بيبقى جوه رسالة العميل، ورقمه السري بيتولد هنا. مقفول لحد ما محارب يدوس «متاح»
  const toks = (() => { try { return JSON.parse(store('aqar-ask-links')) || {}; } catch { return {}; } })();
  function askTok(r) {
    const id = `${c.id}|${r.from}|${r.to}|${r.guests}`;
    if (!toks[id]) {
      const A = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
      toks[id] = Array.from(crypto.getRandomValues(new Uint32Array(14)), (n0) => A[n0 % A.length]).join('');
      const ks = Object.keys(toks); if (ks.length > 60) delete toks[ks[0]];
      store('aqar-ask-links', JSON.stringify(toks));
    }
    return toks[id];
  }
  function logAsk(r) {
    try {
      const body = { p_chalet: c.id, p_in: r.from, p_out: r.to, p_guests: r.guests, p_ref: askRef(r), p_key: askKey, p_token: askTok(r), p_phone: me().phone || '', p_name: me().name || '', p_lang: EN ? 'en' : 'ar' };
      // keepalive: التسجيل بيكمل حتى لو الموبايل فتح واتساب
      fetch(`${SUPABASE_URL}/rest/v1/rpc/ask_booking`, { method: 'POST', keepalive: true, headers: { apikey: SUPABASE_KEY, 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).catch(() => {});
    } catch { /* التسجيل ما يعطلش واتساب أبدًا */ }
  }
  // «٢٣ و٢٤ ديسمبر» ، ولو ٤ أيام ورا بعض أو أكتر: «من ٢٣ لـ ٢٨ ديسمبر»
  function daysText(days) {
    const runs = [];
    days.forEach((k) => { const l = runs[runs.length - 1]; if (l && iso(addDays(parse(l[l.length - 1]), 1)) === k) l.push(k); else runs.push([k]); });
    const parts = runs.flatMap((l) => (l.length > 3 ? [{ a: l[0], b: l[l.length - 1] }] : l.map((k) => ({ a: k, b: k }))));
    const mon = (k) => k.slice(0, 7); const day = (k) => num(parse(k).getDate());
    if (EN) return parts.map((q) => (q.a === q.b ? fmtDay(q.a) : `${fmtDay(q.a)} to ${fmtDay(q.b)}`)).join(', ');
    return parts.map((q, i) => {
      const nx = parts[i + 1]; const end = nx && mon(nx.a) === mon(q.b) && mon(nx.b) === mon(q.b) ? day(q.b) : fmtDay(q.b);
      return q.a === q.b ? end : `من ${mon(q.a) === mon(q.b) ? day(q.a) : fmtDay(q.a)} لـ ${end}`;
    }).join(' و');
  }
  // كل معلومة في سطر لوحدها
  function stayLines(r) {
    return [[tr('الشاليه', 'Chalet'), c.code], [tr('القرية', 'Resort'), v.name], [tr('الوصول', 'Arrival'), fmtDay(r.from)], [tr('المغادرة', 'Departure'), fmtDay(r.to)], [tr('الليالي', 'Nights'), num(nightsBetween(r.from, r.to))], [tr('الأفراد', 'Guests'), num(r.guests)]].filter((x0) => x0[1]).map((x0) => x0.join(': ')).join('\n');
  }
  function askMsg(r) {
    if (!r) return waMessage(s, c, v);
    return `${tr('أهلًا، عايز أسأل عن الإتاحة', 'Hello, is this chalet available?')}

${me().name ? `${tr('الاسم', 'Name')}: ${me().name}\n` : ''}${stayLines(r)}
${tr('رقم الحجز', 'Booking no.')}: ${askRef(r)}`;
  }
  function openAsk() {
    const t0 = new Date(); t0.setHours(0, 0, 0, 0);
    const today = iso(t0); const last = iso(addDays(t0, 730)); const maxG = c.max_guests || 10;
    const q = { from: stay && stay.from >= today ? stay.from : '', to: stay && stay.from >= today ? stay.to : '', guests: Math.min(stay?.guests || 2, maxG) };
    const ok = () => !!(q.from && q.to && q.from >= today && q.to > q.from && q.to <= last);
    const fld = (k, l) => `<label class="ask-d"><span>${l}</span><b data-v="${k}"></b><input type="date" data-k="${k}" max="${last}" aria-label="${l}"></label>`;
    const sh = sheet(`<div class="sheet-handle"></div>
      <div class="sheet-top"><h2>${tr('اسأل عن الإتاحة', 'Ask about availability')}</h2><button class="x-btn" type="button" data-close aria-label="${tr('إغلاق', 'Close')}" style="background:var(--chip)">${x()}</button></div>
      <div class="sheet-pad ask-form">
        <p class="ask-p">${tr('اختار تواريخك وابعتها على واتساب. لو الشاليه متاح هنحجزهولك ساعة ونبعتلك الحساب وبيانات تحويل العربون.', 'Choose your dates and send them on WhatsApp. If the chalet is available we will hold it for an hour and send you the total and the deposit details.')}</p>
        <div class="ask-g">${fld('from', tr('من', 'From'))}${fld('to', tr('إلى', 'To'))}</div>
        ${nightRatesHtml(c)}
        <div class="ab-guests"><span>${tr('عدد الأفراد', 'Guests')} <small>${tr('حتى', 'up to')} ${num(maxG)}</small></span>
          <div class="ab-step"><button type="button" data-minus aria-label="${tr('تقليل', 'Remove')}">−</button><b data-g></b><button type="button" data-plus aria-label="${tr('زيادة', 'Add')}">+</button></div></div>
        <label class="field">${tr('الاسم', 'Your name')}<input data-wnm autocomplete="name" maxlength="80" value="${esc(me().name || '')}"></label>
        <label class="field">${tr('رقم الواتساب بتاعك', 'Your WhatsApp number')}<input data-wph type="tel" autocomplete="tel" inputmode="tel" maxlength="20" dir="ltr" placeholder="01xxxxxxxxx" value="${esc(me().phone || '')}"></label>
        <div class="ask-busy" data-busy role="status" hidden></div>
        <div class="rows" data-sum hidden></div>
        <p class="err" data-err role="alert" hidden></p>
        <a class="btn btn-dark btn-block" data-ask-go target="_blank" rel="noopener">${icon('whatsapp')} ${tr('اسأل عن الإتاحة', 'Ask about availability')}</a>
      </div>`, { label: tr('اسأل عن الإتاحة', 'Ask about availability') });
    const el = (k) => $(k, sh.el);
    const inp = { from: el('[data-k="from"]'), to: el('[data-k="to"]') };
    inp.from.value = q.from; inp.to.value = q.to; inp.from.min = today;
    // الأيام المقفولة: بتتجاب مرة واحدة، ولو ما جاتش الفورم بيشتغل عادي
    let shut = new Set();
    sb.from('blocked_dates').select('day').eq('chalet_id', c.id).gte('day', today).lte('day', last).then(({ data }) => { shut = new Set((data || []).map((d) => d.day)); paint(); }, () => {});
    const busy = () => {
      const b = el('[data-busy]'); const hit = [];
      if (ok() && nightsBetween(q.from, q.to) <= 366) for (let d = parse(q.from); iso(d) < q.to; d = addDays(d, 1)) if (shut.has(iso(d))) hit.push(iso(d));
      b.hidden = !hit.length; if (!hit.length) return;
      const all = hit.length === nightsBetween(q.from, q.to);
      b.innerHTML = `<b>${hit.length === 1 ? tr(`يوم ${daysText(hit)} محجوز`, `${daysText(hit)} is booked`) : tr(`محجوز: ${daysText(hit)}`, `Booked: ${daysText(hit)}`)}</b>
        <span>${all ? tr('تقدر تقدّم أو تأخّر، أو تبعتلنا على واتساب ونرشحلك بديل.', 'Try earlier or later dates, or message us and we will suggest another chalet.') : tr('باقي الأيام مش ظاهر عليها حجز، وبنأكدهالك على واتساب. وتقدر كمان تقدّم أو تأخّر.', 'Your other days show no booking, and we will confirm them on WhatsApp. You can also try earlier or later dates.')}</span>
        <a href="index.html#list">${tr('شوف شاليهات تانية', 'See other chalets')}</a>`;
    };
    const say = (m) => { const e = el('[data-err]'); e.textContent = m; e.hidden = !m; };
    const paint = () => {
      inp.to.min = iso(addDays(q.from >= today && q.from <= last ? parse(q.from) : t0, 1));
      ['from', 'to'].forEach((k) => { const b = el(`[data-v="${k}"]`); b.textContent = q[k] ? fmtDay(q[k]) : (k === 'from' ? tr('اختار يوم الوصول', 'Arrival day') : tr('اختار يوم المغادرة', 'Departure day')); b.classList.toggle('on', !!q[k]); });
      el('[data-g]').textContent = num(q.guests);
      el('[data-minus]').disabled = q.guests <= 1; el('[data-plus]').disabled = q.guests >= maxG;
      const good = ok(); const sum = el('[data-sum]'); sum.hidden = !good;
      const go = el('[data-ask-go]');
      if (good) { sum.innerHTML = priceRowsHtml(c, stayPrice(c, q.from, q.to)); go.href = waLink(s, askMsg(q)); } else go.removeAttribute('href');
      go.setAttribute('role', 'button'); go.tabIndex = 0; busy();
    };
    const why = () => (q.from && q.from < today ? tr('تاريخ البداية لازم يكون من النهارده.', 'The start date must be today or later.')
      : q.from && q.to && q.to <= q.from ? tr('تاريخ النهاية لازم يكون بعد البداية.', 'The end date must be after the start date.')
        : q.from > last || q.to > last ? tr('اختار تاريخ أقرب.', 'Please choose a closer date.') : '');
    Object.entries(inp).forEach(([k, i]) => {
      i.addEventListener('click', () => { try { i.showPicker(); } catch { /* المتصفح بيفتحه لوحده */ } });
      i.addEventListener('change', () => { q[k] = i.value; if (k === 'from' && q.to && q.to <= q.from) { q.to = ''; inp.to.value = ''; } say(why()); paint(); });
    });
    el('[data-minus]').onclick = () => { if (q.guests > 1) q.guests--; paint(); };
    el('[data-plus]').onclick = () => { if (q.guests < maxG) q.guests++; paint(); };
    el('[data-ask-go]').addEventListener('click', (e) => {
      if (!ok()) { e.preventDefault(); say(why() || tr('اختار تاريخ البداية والنهاية الأول.', 'Choose the start and end dates first.')); return; }
      const nm = el('[data-wnm]').value.trim().replace(/\s+/g, ' ');
      if (nm.length < 2) { e.preventDefault(); say(tr('اكتب اسمك.', 'Enter your name.')); el('[data-wnm]').focus(); return; }
      // الأرقام اللي بتتكتب بالعربي بتتحول
      const ph = el('[data-wph]').value.replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[^\d+]/g, '');
      if (!/^\+?\d{8,15}$/.test(ph)) { e.preventDefault(); say(tr('اكتب رقم الواتساب بتاعك عشان نرد عليك.', 'Enter your WhatsApp number so we can reply.')); el('[data-wph]').focus(); return; }
      say(''); saveMe(nm, ph);
      stay = { ...q }; el('[data-ask-go]').href = waLink(s, askMsg(stay)); logAsk(stay);
      history.replaceState(history.state, '', `chalet.html?id=${c.id}&from=${q.from}&to=${q.to}&g=${q.guests}`);
      render();
    });
    paint();
  }

  function openReview() {
    let rating = 5;
    const sh = sheet(`<div class="sheet-handle"></div>
      <div class="sheet-top"><h2>${tr('رأيك في', 'Review')} ${esc(EN && !c.title_en ? chaletHeadline(c) : L(c, 'title'))}</h2><button class="x-btn" type="button" data-close aria-label="${tr('إغلاق', 'Close')}" style="background:var(--chip)">${x()}</button></div>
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
    if (ASK) return openAsk();
    if (rent && !stay) return openCal(openRequest);
    const n = stay ? nightsBetween(stay.from, stay.to) : 0;
    const pr = stay ? stayPrice(c, stay.from, stay.to) : null;
    const title = rent ? tr('طلب الحجز', 'Booking request') : tr('طلب معاينة', 'Viewing request');
    const rules = rent ? rulesHtml(true) : '';
    // شاشة واحدة: الملخص، البيانات، الموافقة، وزرار واحد في الآخر. مفيش خطوة مراجعة ومفيش رجوع لأول الشاشة
    const sh = sheet(`<div class="sheet-handle"></div>
      <div class="sheet-top"><h2>${title}</h2><button class="x-btn" type="button" data-close aria-label="${tr('إغلاق', 'Close')}" style="background:var(--chip)">${x()}</button></div>
      <form class="sheet-pad rq-form" id="rq" novalidate>
        <div class="sum"><img src="${esc(thumb(c.cover_image))}" alt=""><div><b>${esc(EN && !c.title_en ? chaletHeadline(c) : L(c, 'title'))}</b><span>${esc(v.name || '')} · ${esc(c.code)}</span>
          ${stay ? `<span style="color:var(--ink)">${fmtRange(stay.from, stay.to)}، ${num(n)} ${tr('ليالي', n === 1 ? 'night' : 'nights')}، ${num(stay.guests)} ${tr('أفراد', 'guests')}</span><b>${money(pr.total)}${pr.hk ? ` <small style="font-weight:400;color:var(--muted)">${tr('شامل هاوس كيبنج', 'incl. housekeeping')}</small>` : ''}</b>` : `<b>${money(c.price_total)}</b>`}</div></div>
        ${stay ? `<button type="button" class="rq-recal" data-recal>${calIcon()} ${tr('تعديل التواريخ أو عدد الأفراد', 'Change dates or guests')}</button>` : ''}
        ${stay ? `<div class="price-note-box" style="margin:0">${esc(T('checkin'))} · ${esc(T('checkout'))}</div>` : ''}
        ${pr && pr.nights ? `<div class="rows pay-rows">${pr.hk ? `<div><span>${tr('الإيجار', 'Rent')} (${num(pr.nights)} ${tr(pr.nights === 1 ? 'ليلة' : pr.nights === 2 ? 'ليلتين' : 'ليالي', pr.nights === 1 ? 'night' : 'nights')})</span><b>${money(pr.rent)}</b></div><div><span>+ ${tr('هاوس كيبنج', 'Housekeeping')}</span><b>${money(pr.hk)}</b></div>` : ''}${payRowsHtml(pr)}</div>` : ''}
        ${pr && pr.wkN ? `<div class="price-note-box" style="margin:0">${esc(T('seasonNote'))}</div>` : ''}
        <label class="field">${tr('الاسم', 'Full name')}<input name="name" autocomplete="name" required minlength="2" maxlength="80" placeholder="${tr('اسمك بالكامل', '')}" aria-describedby="e-name"><span class="f-err" id="e-name" hidden></span></label>
        <label class="field">${tr('رقم الموبايل', 'Phone number')}<input name="phone" type="tel" autocomplete="tel" inputmode="tel" required dir="ltr" style="text-align:right" placeholder="01xxxxxxxxx" aria-describedby="e-phone"><span class="f-err" id="e-phone" hidden></span></label>
        ${ACC ? '' : `<label class="field">${tr('الإيميل (اختياري)', 'Email (optional)')}<input name="email" type="email" autocomplete="email" inputmode="email" maxlength="120" dir="ltr" style="text-align:right" placeholder="name@example.com" aria-describedby="e-email e-email-h"><small class="f-hint" id="e-email-h">${tr('هنبعتلك عليه لينك تتابع منه حجزك من أي موبايل.', 'We will email you a link to follow your booking from any device.')}</small><span class="f-err" id="e-email" hidden></span></label>`}
        <label class="field">${tr('ملاحظات (اختياري)', 'Notes (optional)')}<textarea name="notes" rows="2" maxlength="500" placeholder="${rent ? tr('أي طلب خاص؟', 'Any special request?') : tr('أنسب معاد للمعاينة؟', 'Best time for the viewing?')}"></textarea></label>
        ${rent ? `<p class="note-box" style="margin:0;display:block;line-height:1.7">${esc(T('requestNote'))}</p>` : ''}
        ${rent && showCancel ? `<div class="cancel-box">${icon('shield')}<div><b>${tr('سياسة الإلغاء', 'Cancellation policy')}</b><p>${esc(T('cancelPolicy'))}</p></div></div>` : ''}
        ${rules ? `${rules}<label class="rv-agree" id="agree-box"><input type="checkbox" id="rv-ok"><span>${tr('قريت تعليمات الإقامة وموافق عليها', 'I have read and accept the house rules')}</span></label><span class="f-err" id="e-ok" hidden></span>` : ''}
        <p class="err" id="rq-err" hidden></p>
        <button class="btn btn-dark btn-block" type="submit" id="rq-go">${tr('ابعت الطلب', 'Send request')}</button>
        <a class="rq-wa-link" id="rq-wa" href="${waLink(s, (stay ? `${tr('أهلًا، عندي سؤال عن الشاليه ده', 'Hello, I have a question about this chalet')}\n\n${stayLines(stay)}` : waMessage(s, c, v)))}" target="_blank" rel="noopener">${icon('whatsapp')} ${tr('أو كلّم على واتساب', 'Or message us on WhatsApp')}</a>
      </form>`, { label: title });
    const f = $('#rq', sh.el);
    { const m = me(); if (m.name && !f.name.value) f.name.value = m.name; if (m.phone && !f.phone.value) f.phone.value = m.phone; }
    const fk = ['name', 'phone', 'notes', ...(f.email ? ['email'] : [])];
    if (f.email && !f.email.value && me().email) f.email.value = me().email;
    if (rqDraft) { fk.forEach((k) => { if (rqDraft[k]) f[k].value = rqDraft[k]; }); }
    const keep = () => { rqDraft = Object.fromEntries(fk.map((k) => [k, f[k].value])); };
    fk.forEach((k) => f[k].addEventListener('input', keep));
    const rc = $('[data-recal]', sh.el);
    if (rc) rc.addEventListener('click', () => { keep(); openCal(() => { sh.close(); openRequest(); }); });
    const err = $('#rq-err', sh.el);
    const go = $('#rq-go', sh.el);
    const sendLabel = go.textContent;

    // الكيبورد لما يفتح: الحقل اللي العميل بيكتب فيه يفضل باين
    const keepVisible = () => { const a = document.activeElement; if (a && sh.el.contains(a) && /INPUT|TEXTAREA/.test(a.tagName)) a.scrollIntoView({ block: 'center' }); };
    if (window.visualViewport) { window.visualViewport.addEventListener('resize', keepVisible); }
    // غلط في حقل: ننزل له، نركّز عليه، ونكتب الرسالة تحته على طول
    const fieldErr = (el, box, text) => {
      box.textContent = text; box.hidden = false; el.setAttribute('aria-invalid', 'true');
      el.scrollIntoView({ block: 'center', behavior: 'smooth' });
      setTimeout(() => el.focus({ preventScroll: true }), 250);
    };
    const clearErr = (el, box) => { if (box) box.hidden = true; if (el) el.removeAttribute('aria-invalid'); };
    f.name.addEventListener('input', () => clearErr(f.name, $('#e-name', sh.el)));
    f.phone.addEventListener('input', () => clearErr(f.phone, $('#e-phone', sh.el)));
    f.email?.addEventListener('input', () => clearErr(f.email, $('#e-email', sh.el)));
    $('#rv-ok', sh.el)?.addEventListener('change', (ev) => clearErr(ev.target, $('#e-ok', sh.el)));
    // الأرقام العربي بتتحول لإنجليزي قبل ما نتأكد من الرقم
    const toLatin = (t) => String(t).replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[۰-۹]/g, (d) => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d));
    const phoneOk = (p) => /^(?:\+?20|0020)?0?1[0125]\d{8}$/.test(p) || /^\+\d{8,15}$/.test(p);

    f.addEventListener('submit', async (e) => {
      e.preventDefault();
      err.hidden = true;
      const name = f.name.value.trim().replace(/\s+/g, ' ');
      const phone = toLatin(f.phone.value).replace(/[^\d+]/g, '');
      if (name.length < 2) return fieldErr(f.name, $('#e-name', sh.el), tr('اكتب اسمك بالكامل', 'Please enter your full name'));
      if (!phoneOk(phone)) return fieldErr(f.phone, $('#e-phone', sh.el), tr('اكتب رقم موبايل صح', 'Please enter a valid mobile number'));
      const email = ACC ? (ACC.email || '') : (f.email ? f.email.value.trim().toLowerCase() : '');
      if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return fieldErr(f.email, $('#e-email', sh.el), tr('الإيميل مش مكتوب صح، صححه أو سيبه فاضي', 'Please check the email, or leave it empty'));
      const ok = $('#rv-ok', sh.el);
      if (ok && !ok.checked) return fieldErr(ok, $('#e-ok', sh.el), tr('علّم على «موافق على تعليمات الإقامة» عشان تكمل', 'Please accept the house rules to continue'));
      go.disabled = true; go.textContent = tr('بيتبعت...', 'Sending');
      const { data: id, error } = await sb.rpc('request_booking', {
        p_chalet: c.id, p_kind: rent ? 'rent' : 'viewing', p_name: name, p_phone: phone,
        p_in: stay?.from || null, p_out: stay?.to || null, p_guests: stay?.guests || null, p_notes: f.notes.value, p_email: email || null, p_lang: EN ? 'en' : 'ar',
      });
      if (error) {
        go.disabled = false; go.textContent = sendLabel;
        err.textContent = error.message.includes('dates_not_available') ? tr('للأسف الأيام دي اتحجزت دلوقتي — اختار تواريخ تانية.', 'Sorry, these dates were just booked. Please choose other dates.') : tr('حصلت مشكلة، جرّب تاني أو كلمنا واتساب.', 'Something went wrong. Try again or contact us on WhatsApp.');
        if (error.message.includes('dates_not_available') && stay) {
          stayOk = false;
          // نعرض شاليهات تانية فاضية في نفس التواريخ (من ملف الأيام المقفولة)
          Promise.all([staticData('chalets'), staticData('avail')]).then(([list, av]) => {
            if (!list || !av) return;
            const days = []; for (let d = parse(stay.from); d < parse(stay.to); d = addDays(d, 1)) days.push(iso(d));
            const alt = list.filter((x) => x.id !== c.id && x.offer_type === 'rent' && x.status === 'available' && !isAsk(x) && (!x.max_guests || x.max_guests >= (stay.guests || 1)) && !days.some((k) => (av[x.id] || []).includes(k))).sort((a2, b2) => Number(a2.price_night) - Number(b2.price_night)).slice(0, 2);
            $('#rq-alt', sh.el)?.remove();
            if (!alt.length) return;
            err.insertAdjacentHTML('afterend', `<div class="alt-box" id="rq-alt"><b>${tr('فاضيين في نفس التواريخ', 'Free on the same dates')}</b>${alt.map((x) => `<a href="chalet.html?id=${x.id}&from=${stay.from}&to=${stay.to}&g=${stay.guests}"><img src="${esc(thumb(x.cover_image))}" alt=""><span><b>${esc(chaletHeadline(x))}</b><small>${esc(x.code)} · ${money(x.price_night)} ${tr('/ الليلة', '/ night')}</small></span></a>`).join('')}</div>`);
          });
        }
        err.hidden = false;
        err.scrollIntoView({ block: 'center', behavior: 'smooth' });
        return;
      }
      const reqMsg = (rid) => {
        const L0 = (k0, v0) => `${k0}: ${v0}`;
        return [tr(`أهلًا، ده طلب ${rent ? 'حجز' : 'معاينة'}`, `Hello, this is a ${rent ? 'booking' : 'viewing'} request`), '',
          L0(tr('رقم الطلب', 'Request no.'), rid), L0(tr('الاسم', 'Name'), name), ...(stay ? stayLines(stay).split('\n') : [L0(tr('الشاليه', 'Chalet'), c.code)]),
          ...(pr ? ['',
            ...(pr.normN ? [L0(tr('أيام عادية', 'Weekdays'), `${money(pr.base)} × ${num(pr.normN)}`)] : []),
            ...(pr.wkN ? [L0(weekendLabel(), `${money(pr.wk)} × ${num(pr.wkN)}`)] : []),
            ...(pr.offN ? [L0(tr('ليالي العرض', 'Offer nights'), `${money(pr.offRent)} (${num(pr.offN)})`)] : []),
            ...(pr.seas || []).map((g) => L0(g.name, `${money(g.sum)} (${num(g.n)})`)),
            ...(pr.hk ? [L0(tr('هاوس كيبنج', 'Housekeeping'), money(pr.hk))] : []),
            ...(pr.deposit ? [L0(tr('تأمين بيرجع عند الخروج', 'Deposit, refunded at check-out'), money(pr.deposit))] : []),
            L0(tr('الإجمالي', 'Total'), money(pr.due)),
            ...(pr.arboun ? [L0(tr('العربون', 'To confirm'), money(pr.arboun)), L0(tr('الباقي عند الوصول', 'On arrival'), money(pr.rest))] : [])] : [])].join('\n');
      };
      saveMe(name, phone, email); addReq(id, phone); rqDraft = null;
      if (ACC) sb.rpc('link_request_to_me', { p_id: id, p_phone: phone }).then(() => {});
      const mailSent = !ACC && email ? await signInEmail(email).then((r) => !r.error).catch(() => false) : false;
      if (window.visualViewport) window.visualViewport.removeEventListener('resize', keepVisible);
      const row = (k, val, ltr) => `<div><span>${k}</span><b${ltr ? ' dir="ltr"' : ''}>${val}</b></div>`;
      const dep = rent && stay ? arboun() : null;
      sh.el.innerHTML = `<div class="done">
        <span class="ok am-pop">${icon('check')}</span>
        <h2>${tr('تم استلام طلبك', 'Request received')}</h2>
        <p>${tr('رقم الطلب', 'Request')} <b style="color:var(--ink)">#${esc(id)}</b><br>${EN ? `We will contact you on your number ${esc(phone)}.` : `هنتواصل معاك على رقمك <bdi dir="ltr">${esc(phone)}</bdi>.`}${mailSent ? `<br>${EN ? `We sent a link to ${esc(email)} to follow your booking.` : `بعتنالك لينك على <bdi dir="ltr">${esc(email)}</bdi> تتابع منه حجزك.`}` : ''}</p>
        <div class="rows done-sum">
          ${row(tr('الشاليه', 'Chalet'), `${esc(c.code)}${v.name ? ` · ${esc(v.name)}` : ''}`)}
          ${stay ? row(tr('التواريخ', 'Dates'), `${esc(fmtRange(stay.from, stay.to))} <small>${num(n)} ${tr(n === 1 ? 'ليلة' : n === 2 ? 'ليلتين' : 'ليالي', n === 1 ? 'night' : 'nights')}</small>`) + row(tr('الأفراد', 'Guests'), num(stay.guests)) : ''}
          ${pr && pr.deposit ? row(tr('الإيجار', 'Rent'), money(pr.total)) + row(tr('+ تأمين بيرجعلك عند الخروج', '+ Deposit, refunded at check-out'), money(pr.deposit)) : ''}
          ${pr ? row(tr('الإجمالي', 'Total'), money(pr.due)) : !rent ? row(tr('السعر', 'Price'), money(c.price_total)) : ''}
          ${dep ? row(tr('عربون تأكيد الحجز بإنستا باي بعد التواصل', 'Confirmation deposit via InstaPay, after we contact you'), money(dep)) + row(tr('الباقي عند الوصول', 'Paid on arrival'), money(pr.rest)) : ''}
          ${row(tr('الاسم', 'Name'), `${esc(name)} <small dir="ltr">${esc(phone)}</small>`)}
        </div>
        <p class="done-eta">${tr('بنرد على الطلبات خلال ساعة، من ١٠ الصبح لـ ٢ بالليل.', 'We usually reply within an hour, 10 am to 2 am.')}</p>
        <a class="btn btn-gold" target="_blank" rel="noopener" href="${waLink(s, reqMsg(id))}">${icon('whatsapp')} ${tr('ابعت الطلب على واتساب', 'Send the request on WhatsApp')}</a>
        <p class="done-change">${tr('عايز تغيّر حاجة؟ اكتبها في نفس رسالة الواتساب ومعاها رقم الطلب.', 'Need to change something? Add it to the same WhatsApp message with your request number.')}</p>
        ${document.body.classList.contains('lux') ? `<p class="done-track">${tr('تقدر تتابع طلبك في أي وقت من «تواصل» ثم «طلباتي».', 'You can follow your request anytime from Contact, then My requests.')}</p>` : ''}
        <button class="btn btn-soft" type="button" data-close>${tr('إغلاق', 'Close')}</button>
      </div>`;
      sh.el.scrollTop = 0;
    });
  }

  page.addEventListener('click', (e) => {
    if (e.target.closest('[data-share]')) shareChalet(c, v.name);
    const na = e.target.closest('[data-nearall]'); if (na) { page.querySelectorAll('.near[hidden]').forEach((x) => { x.hidden = false; }); na.remove(); return; }
    const nb = e.target.closest('[data-near]');
    if (nb) placeSheet(places.find((g) => g.id === nb.dataset.near));
    const fb = e.target.closest('[data-favc]');
    if (fb) { const on = toggleFav(c.id); fb.setAttribute('aria-pressed', on); note(on ? tr('اتحفظ في مفضلتك', 'Saved to your favourites') : tr('اتشال من المفضلة', 'Removed from favourites')); }
    if (e.target.closest('[data-cal]')) openCal();
    if (e.target.closest('[data-req]')) openRequest();
    if (e.target.closest('[data-ask-wa]') && stay) { if (me().phone) logAsk(stay); else { e.preventDefault(); openRequest(); } }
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

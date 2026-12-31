import { sb, img, esc, num, money, icon, waLink, waMessage, T, SHOW, weekendLabel, EN, tr, vt, L, thumb, staticData } from './lib.js?v=40';
import { $, $$, params, bar, footer, sheet, lightbox, calendarSheet, fmtRange, nightsBetween, statusBadge, calIcon, x, slidesHtml, depLine, chaletVideos, mixMedia, wireSlider, stayPrice, priceRowsHtml, nightRatesHtml, shareIcon, shareChalet, chaletHeadline, chaletTitle, chaletSubline, peopleW, nightsN, payRowsHtml, isWeekendNight, parse, addDays, iso, setAvail, nextFree, freeLabel, isAsk, fmtDay } from './ui.js?v=83';

import { isFav, toggleFav, me, saveMe, addReq, heartSvg, note, ACC, signInEmail } from './guest.js?v=20';
import { placeSheet, mark } from './place.js?v=57';
import { SUPABASE_URL, SUPABASE_KEY } from './config.js?v=19';
const p = params();
document.body.classList.add('lux');
// تقليب صور الشاليه: الصورة بتنزلق بهدوء والتانية بتتكشف من تحتها، وخط رفيع بدل النقط
function glide(root) {
  const box = root.querySelector('.gal[data-slider]'); const tr0 = box && box.querySelector('.slides'); const n = tr0 ? tr0.children.length : 0; if (n < 2) return;
  [...tr0.children].forEach((el) => { if (el.tagName !== 'IMG') return; const w = document.createElement('span'); w.className = 'sl'; el.replaceWith(w); w.appendChild(el); });
  const line = document.createElement('div'); line.className = 'g-bar'; line.setAttribute('aria-hidden', 'true'); line.innerHTML = `<i style="width:${100 / n}%"></i>`; box.appendChild(line);
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches; const ims = [...tr0.children].map((el) => el.querySelector('img')); let q = 0;
  const paint = () => { q = 0; const w = tr0.clientWidth || 1; const at = tr0.scrollLeft / w; line.firstChild.style.transform = `translateX(${at * 100}%)`;
    if (!still) ims.forEach((im, i) => { const d = at - i; const v = Math.abs(d) < 1 && Math.abs(d) > 0.002 ? `translate3d(${d * 38}%,0,0)` : ''; if (im && im.style.transform !== v) im.style.transform = v; }); };
  tr0.addEventListener('scroll', () => { if (!q) q = requestAnimationFrame(paint); }, { passive: true });
  // السحب بالصباع: بيمشي مع الإيد، ويكمّل بهدوء بعد ما تسيبه
  let s0 = null; let raf = 0; let block = 0;
  const stop = (e) => e.stopPropagation();
  tr0.addEventListener('touchstart', (e) => { stop(e); s0 = null; if (e.touches.length !== 1) return; cancelAnimationFrame(raf); const w = tr0.clientWidth || 1; const t = e.touches[0]; s0 = { w, x: t.clientX, y: t.clientY, k: Math.round(tr0.scrollLeft / w), left: tr0.scrollLeft, dir: 0, dx: 0, t: e.timeStamp }; }, { passive: true });
  const end = (ts) => { const { w, k, dx, t } = s0; const fast = ts - t < 300 && Math.abs(dx) > 20; const to = Math.min(n - 1, Math.max(0, k + (Math.abs(dx) > w * 0.2 || fast ? (dx < 0 ? 1 : -1) : 0))) * w; const from = tr0.scrollLeft; const t1 = performance.now(); const ms = still ? 1 : 460; block = Date.now() + 350;
    const go = (now) => { const z = Math.min(1, Math.max(0, (now - t1) / ms)); tr0.scrollLeft = from + (to - from) * (1 - (1 - z) ** 4); if (z < 1) raf = requestAnimationFrame(go); else { tr0.scrollLeft = to; tr0.style.scrollSnapType = ''; } }; raf = requestAnimationFrame(go); };
  tr0.addEventListener('touchmove', (e) => { stop(e); if (!s0) return; if (e.touches.length > 1) { if (s0.dir === 1) { s0.dx = 0; end(e.timeStamp); } s0 = null; return; }
    const dx = e.touches[0].clientX - s0.x; const dy = e.touches[0].clientY - s0.y; if (!s0.dir) { if (Math.abs(dx) < 7 && Math.abs(dy) < 7) return; s0.dir = Math.abs(dx) > Math.abs(dy) ? 1 : 2; if (s0.dir === 1) tr0.style.scrollSnapType = 'none'; }
    if (s0.dir !== 1) return; if (e.cancelable) e.preventDefault(); s0.dx = dx; tr0.scrollLeft = Math.min((s0.k + 1) * s0.w, Math.max((s0.k - 1) * s0.w, s0.left - dx)); }, { passive: false });
  // لمسة وقّفت الصورة في نص الطريق: تكمّل لأقرب صورة
  const up = (e) => { stop(e); if (s0 && s0.dir !== 2 && (s0.dir === 1 || Math.abs(s0.left - s0.k * s0.w) > 1)) end(e.timeStamp); s0 = null; };
  tr0.addEventListener('touchend', up); tr0.addEventListener('touchcancel', up);
  tr0.addEventListener('click', (e) => { if (Date.now() < block) { e.preventDefault(); e.stopImmediatePropagation(); } }, true);
}
const page = $('#page');
// صفحات المشاركة (/LH08 و /c/<id>) بتحوّل لهنا، فاللي جاي منها جاي من لينك مش من جوه الويب سايت
const refU = document.referrer ? new URL(document.referrer) : null;
const fromSite = !!refU && refU.host === location.host && !/^\/(c\/[^/]+|[A-Z0-9]{2,20}|[a-z]+[-_]?\d+)(\.html)?\/?$/.test(refU.pathname);
// جاي من لينك: أول رجوع يفتح الرئيسية، والرجوع اللي بعده يخرج عادي (المتصفح بيقبل الخطوة دي بعد أول لمسة بس)
if (!fromSite) {
  const goHome = () => { if (history.state && history.state.home) location.replace('index-try.html'); };
  window.addEventListener('popstate', goHome);
  const arm = () => {
    if (navigator.userActivation && !navigator.userActivation.isActive) return;
    ['pointerup', 'touchend', 'click', 'keydown'].forEach((t) => window.removeEventListener(t, arm, true));
    const st = history.state || {};
    if (st.at || st.layer || st.dead) return;
    try { history.replaceState({ home: 1 }, ''); history.pushState({ at: 1 }, ''); } catch { /* */ }
  };
  ['pointerup', 'touchend', 'click', 'keydown'].forEach((t) => window.addEventListener(t, arm, true));
}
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
const s = await bar({ back: fromSite ? 'javascript:history.back()' : 'index-try.html', title: tr('تفاصيل الشاليه', 'Chalet details') });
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
  const vids = chaletVideos(c);
  const strip = mixMedia(pics, vids, (x) => x.poster);
  const feats = (c.chalet_features || []).map((x) => x.features).filter(Boolean).sort((a, b) => a.sort_order - b.sort_order);
  const hasF = (ic) => feats.some((f) => f.icon === ic);
  // الأيام اللي العميل اختارها بتفضل معاه في كل الشاليهات، لحد ما يقفل الويب سايت
  const keep = (r) => { try { sessionStorage.setItem('aqar-stay', JSON.stringify({ from: r.from, to: r.to, guests: r.guests })); } catch { /* */ } };
  const okStay = (r) => (r && /^\d{4}-\d\d-\d\d$/.test(r.from) && /^\d{4}-\d\d-\d\d$/.test(r.to) && r.from >= iso(td0) && nightsBetween(r.from, r.to) > 0 ? { from: r.from, to: r.to, guests: Math.min(Math.max(1, Number(r.guests) || 2), c.max_guests || 99) } : null);
  let stay = rent ? okStay({ from: p.from, to: p.to, guests: p.g }) || (() => { try { return okStay(JSON.parse(sessionStorage.getItem('aqar-stay'))); } catch { return null; } })() : null;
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
  document.title = `${chaletTitle(c)} | ${tr('عقار محارب', 'Aqar Mohareb')}`;
  // لجوجل: وصف الشاليه واللينك الرسمي (صورة ونص المشاركة على فيسبوك وواتساب بييجوا من اللينك القصير)
  { const put = (sel, tag, at, k) => { let m = document.head.querySelector(sel); if (!m) { m = document.createElement(tag); Object.entries(at).forEach(([a, b]) => m.setAttribute(a, b)); document.head.append(m); } m.setAttribute(k[0], k[1]); };
    const txt = String(L(c, 'description') || '').replace(/\s+/g, ' ').trim(); const cut = txt.length > 150 ? `${txt.slice(0, 150).replace(/\s+\S*$/, '')}…` : txt;
    // الإيجار من غير سعر: جوجل بيحتفظ بالوصف القديم والأسعار بتتغير مع العروض
    const pr = !rent && Number(c.price_total) > 0 ? money(c.price_total) : '';
    put('meta[name="description"]', 'meta', { name: 'description' }, ['content', [cut || chaletHeadline(c), v.name, pr].filter(Boolean).join(' · ')]);
    put('link[rel="canonical"]', 'link', { rel: 'canonical' }, ['href', `https://aqarmohareb.com/chalet-try.html?id=${c.id}`]);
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
      <span class="near-lg">${mark(g, true)}</span>
      <b>${esc(L(g, 'name'))}</b>
      <small>${g.min ? (g.by === 'car' ? (EN ? `${g.min} min by car` : `${minTxt(g.min)} بالعربية`) : (EN ? `${g.min} min walk` : `${minTxt(g.min)} مشي`)) : esc(L(g, 'subtitle') || '')}</small></button>`).join('')}</div>${nearList.length > 4 ? `<button type="button" class="btn btn-soft btn-block" data-nearall>${EN ? `Show all ${nearList.length} places` : `شوف كل الأماكن (${num(nearList.length)})`}</button>` : ''}</div>` : '';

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
    ['users', c.max_guests ? (EN ? num(c.max_guests) : peopleW(c.max_guests)) : null, EN ? 'guests' : ''],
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
        ${slidesHtml(pics, c.title, 'gal', '', vids)}
        ${strip.length > 1 ? `<div class="thumbs" style="padding-inline:0">${strip.map((q, i) => `<button type="button" data-i="${i}" aria-label="صورة ${i + 1}" aria-current="${i === 0}"><img src="${esc(thumb(q))}" alt="" loading="lazy" onload="this.classList.add('ld')"></button>`).join('')}</div>` : ''}
        <div class="g-row">${pics.length > 4 ? `<button type="button" class="all-ph" data-allph>${icon('grid')}${tr(`عرض كل الصور (${num(pics.length)})`, `Show all ${pics.length} photos`)}</button>` : ''}<span>${document.body.classList.contains('lux') ? `<button class="share-btn fav-btn" type="button" data-favc aria-pressed="${isFav(c.id)}" aria-label="${tr('احفظ في المفضلة', 'Save')}">${heartSvg}<span>${tr('احفظ', 'Save')}</span></button>` : ''}${SHOW('share') ? `<button class="share-btn" type="button" data-share aria-label="${tr('مشاركة الشاليه', 'Share')}">${shareIcon()}<span>${tr('مشاركة', 'Share')}</span></button>` : ''}</span></div>
        <div class="c-head am-up">
          <div style="display:flex;gap:6px;align-items:center">${ASK && can ? '' : rent && can ? (stay ? (stayOk === false ? `<span class="badge b-warn">${tr('محجوز في التواريخ دي', 'Booked on these dates')}</span>` : stayOk ? `<span class="badge b-ok">${tr('متاح', 'Available')} ${esc(fmtRange(stay.from, stay.to))}</span>` : '') : nextFree(c) ? `<span class="badge b-ok">${esc(freeLabel(nextFree(c)))}</span>` : '') : statusBadge(c.status)}</div>
          <h1>${esc(chaletTitle(c))}</h1>
          <span class="sub" style="display:flex;gap:6px;align-items:center;font-size:14px">${icon('pin')} ${tr('قرية', '')} ${esc(v.name || '')}${chaletSubline(c) ? ` · ${esc(chaletSubline(c))}` : ''}</span>
          ${chaletTitle(c).includes(chaletHeadline(c)) ? '' : `<span class="sub" style="font-size:13px">${esc(chaletHeadline(c))}</span>`}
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
            ${Number(c.security_deposit) > 0 ? `<div>${icon('shield')}<span>${depLine(c.security_deposit).replace(/^وفيه /, '')}</span></div>` : ''}
            <div>${icon(ASK ? 'check' : 'cal')}<span>${tr('مفيش حد أدنى للحجز، تقدر تحجز أي عدد ليالي', 'No minimum stay, book any number of nights')}</span></div>
            <div>${icon('home')}<span>${tr('الكهربا والمياه شاملين في السعر', 'Electricity and water included')}</span></div>
            ${hasF('wifi') ? `<div>${icon('wifi')}<span>${tr('فيه واي فاي', 'Wi-Fi available')}</span></div>` : ''}
            <div>${icon('home')}<span>${tr('العنوان: لا هاسياندا، راس سدر. قدام القرية يافطة كبيرة عليها لوجو لا هاسياندا.', 'Address: La Hacienda, Ras Sudr. A large sign with the La Hacienda logo marks the entrance.')}${v.map_url ? ` <a href="${esc(v.map_url)}" target="_blank" rel="noopener">${tr('افتح اللوكيشن', 'Open location')}</a>` : ''}</span></div>
            <div>${icon('pin')}<span>${tr('حوالي ٢٠٠ كم من القاهرة، يعني من ساعتين لساعتين ونص بالعربية عبر نفق الشهيد أحمد حمدي.', 'About 200 km from Cairo, 2 to 2.5 hours by car via the Ahmed Hamdi Tunnel.')} <a href="ras-sedr.html#arrive">${tr('دليل راس سدر', 'Ras Sudr guide')}</a></span></div>
            <div>${icon('whatsapp')}<span>${ASK ? tr('بنرد على الطلبات من ١٠ الصبح لحد ٢ بالليل', 'We reply to enquiries from 10 am to 2 am') : tr('بنرد على الطلبات من ١٠ الصبح لحد ٢ بالليل', 'We reply to requests from 10 am to 2 am')}</span></div>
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
          <div class="p">${rent ? `<b>${n ? money(pr.total) : (() => { const om = Math.min(...(c._offers || []).filter((o) => o.kind !== 'season').map((o) => Number(o.price)).filter((x) => x > 0)); return om < Number(c.price_night) ? `${tr('من ', 'From ')}${money(om)}` : money(c.price_night); })()}</b><small>${n ? `${EN ? `${n} ${n === 1 ? 'night' : 'nights'}` : nightsN(n)}` : tr('/ الليلة', '/ night')}</small>` : `<b>${money(c.price_total)}</b><small>${c.down_payment ? `${tr('مقدم', 'Down payment')} ${money(c.down_payment)}` : tr('السعر الإجمالي', 'Total price')}</small>`}</div>
          ${can ? `<button class="btn btn-dark am-cta" type="button" data-req>${esc(ASK ? tr('احجز', 'Book') : rent ? T('btnRequest') : T('btnViewing'))}</button>` : `<span class="badge b-off" style="padding:8px 12px">${c.status === 'sold' ? tr('تم البيع', 'Sold') : tr('غير متاح حاليًا', 'Not available')}</span>`}
          <a class="btn btn-soft" href="${waLink(s, ASK ? askMsg(stay) : (stay ? `${tr('أهلًا، عندي سؤال عن الشاليه ده', 'Hello, I have a question about this chalet')}\n\n${stayLines(stay)}` : waMessage(s, c, v)))}" target="_blank" rel="noopener" aria-label="${tr('تواصل عبر واتساب', 'WhatsApp')}">${icon('whatsapp')}</a>
        </div>${rent && can ? `<p class="d-pay">${tr('الدفع بعد التأكيد', 'Pay after confirmation')}</p>` : ''}</div>
      </div>
    </div>`;
    glide(page); wireSlider(page);
  }

  const openCal = (next) => calendarSheet(c, {
    from: stay?.from, to: stay?.to, guests: stay?.guests, villageName: v.name,
    onDone: (r) => {
      stay = r; keep(r); stayOk = null; checkStay();
      history.replaceState(null, '', `chalet-try.html?id=${c.id}&from=${r.from}&to=${r.to}&g=${r.guests}`);
      render();
      if (next) setTimeout(next, 0);
    },
  });


  // ---------- الحجز بتأكيد محارب: الأيام، وبعدها الاسم والرقم ----------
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
  // بيبعت الطلب ويتأكد إنه اتسجل فعلًا قبل ما نقول للعميل «وصل»
  async function sendAsk(r) {
    return { ref: '1234', state: 'waiting', token: '' }; // تجربة: مفيش طلب بيتبعت
    const id = `${c.id}|${r.from}|${r.to}|${r.guests}`;
    const look = async (t) => { const { data, error } = await sb.rpc('get_inquiry', { p_token: t }); if (error) throw error; return data; };
    let ref = askRef(r);
    if (toks[id]) { const old = await look(toks[id]); if (old && ['open', 'done'].includes(old.state)) return { ...old, token: toks[id] }; if (old && old.state !== 'waiting') { delete toks[id]; ref = String(1000 + (crypto.getRandomValues(new Uint32Array(1))[0] % 9000)); } }
    const token = askTok(r);
    const { error } = await sb.rpc('ask_booking', { p_chalet: c.id, p_in: r.from, p_out: r.to, p_guests: r.guests, p_ref: ref, p_key: askKey, p_token: token, p_phone: me().phone || '', p_name: me().name || '', p_lang: EN ? 'en' : 'ar' });
    if (error) throw error;
    const now = await look(token); if (!now) throw new Error('not_saved');
    return { ...now, token };
  }
  // كام واحد وصل لكل خطوة (من غير أسماء ولا أرقام). جهاز محارب مش محسوب
  const step = (n) => { try { const vid = localStorage.getItem('aqar-vid'); if (!vid || localStorage.getItem('aqar-own') === '1' || navigator.webdriver) return; sb.rpc('log_step', { p_vid: vid, p_chalet: c.id, p_step: n }).then(() => {}, () => {}); } catch { /* */ } };
  // كل معلومة في سطر لوحدها
  function stayLines(r) {
    return [[tr('الشاليه', 'Chalet'), chaletTitle(c)], [tr('القرية', 'Resort'), v.name], [tr('الوصول', 'Arrival'), fmtDay(r.from)], [tr('المغادرة', 'Departure'), fmtDay(r.to)], [tr('الليالي', 'Nights'), num(nightsBetween(r.from, r.to))], [tr('الأفراد', 'Guests'), num(r.guests)]].filter((x0) => x0[1]).map((x0) => x0.join(': ')).join('\n');
  }
  function askMsg(r, sentRef = '') {
    if (!r) return waMessage(s, c, v);
    // الإجمالي: الإيجار + الهاوس كيبنج، والتأمين في سطر لوحده عشان بيرجع
    const pm = rent ? stayPrice(c, r.from, r.to) : null;
    const cost = pm && pm.total ? `\n${tr(pm.hk ? 'الإجمالي بالهاوس كيبنج' : 'الإجمالي', pm.hk ? 'Total with housekeeping' : 'Total')}: ${money(pm.total)}${pm.deposit ? `\n${tr('تأمين بيرجع عند الخروج', 'Deposit, refunded at check-out')}: ${money(pm.deposit)}` : ''}` : '';
    return `${tr(sentRef ? 'أهلًا، بعت طلب حجز من الويب سايت' : 'أهلًا، عايز أحجز الشاليه ده', sentRef ? 'Hello, I sent a booking request on the website' : 'Hello, I would like to book this chalet')}

${me().name ? `${tr('الاسم', 'Name')}: ${me().name}\n` : ''}${stayLines(r)}${cost}${sentRef ? `\n${tr('رقم الحجز', 'Booking no.')}: ${sentRef}` : ''}`;
  }
  // الحجز بخطوتين: الأيام ← الاسم والرقم ← «طلبك وصل». العميل مش بيخرج من الويب سايت
  const stepW = (n) => tr(`خطوة ${num(n)} من ${num(2)}`, `Step ${n} of 2`);
  const nW = (n) => (EN ? `${n} ${n === 1 ? 'night' : 'nights'}` : n === 1 ? 'ليلة' : n === 2 ? 'ليلتين' : `${num(n)} ${n < 11 ? 'ليالي' : 'ليلة'}`);
  const gW = (n) => (EN ? `${n} ${n === 1 ? 'guest' : 'guests'}` : n === 1 ? 'فرد واحد' : n === 2 ? 'فردين' : `${num(n)} ${n < 11 ? 'أفراد' : 'فرد'}`);
  const toEnNum = (t) => String(t).replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[۰-۹]/g, (d) => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d));
  const sumBox = (g = true) => `<div class="bk-sum2"><b>${esc(chaletHeadline(c))}</b><span>${tr('الوصول', 'Arrival')}: ${dayLabel(stay.from).replace('،', '')}</span><span>${tr('المغادرة', 'Departure')}: ${dayLabel(stay.to).replace('،', '')}</span><span>${[nW(nightsBetween(stay.from, stay.to)), g ? gW(stay.guests) : ''].filter(Boolean).join(tr('، ', ', '))}</span></div>`;
  function openAsk() {
    step(1);
    calendarSheet(c, { from: stay?.from, to: stay?.to, guests: stay?.guests, villageName: v.name, quick: true, steps: stepW(1),
      onDone: (r) => { stay = r; keep(r); history.replaceState(history.state, '', `chalet-try.html?id=${c.id}&from=${r.from}&to=${r.to}&g=${r.guests}`); render(); setTimeout(openWho, 0); } });
  }
  // الأيام متحددة من قبل كده: نتأكد إنها لسه فاضية، وندخل على الاسم والرقم على طول
  let going = false;
  async function goBook() {
    if (!stay) return openAsk();
    if (going) return; going = true;
    let taken = false;
    try { const { data } = await sb.from('blocked_dates').select('day').eq('chalet_id', c.id).gte('day', stay.from).lt('day', stay.to).limit(1); taken = !!(data && data.length); } catch { /* */ }
    going = false;
    if (taken) return openAsk();
    step(1); openWho(true);
  }
  // آخر يوم العربون بيرجع فيه: عدد الأيام من سياسة الإلغاء المكتوبة في لوحة التحكم
  function refundLine() {
    const pol = String(T('cancelPolicy') || '').trim(); const m = toEnNum(pol).match(/(\d+)\s*(?:أيام|ايام|يوم|days?)/);
    if (!m) return pol;
    const last = iso(addDays(parse(stay.from), -Number(m[1])));
    if (last < iso(new Date())) return tr(`باقي أقل من ${num(Number(m[1]))} أيام على الوصول، فالعربون مش بيرجع لو لغيت.`, `Arrival is less than ${m[1]} days away, so the deposit is non-refundable.`);
    const d = Number(m[1]);
    return tr(`العربون بيرجعلك لحد ${d === 7 ? 'أسبوع' : `${num(d)} ${d > 10 ? 'يوم' : 'أيام'}`} قبل الوصول، يعني لحد ${dayLabel(last).replace('،', '')}.`, `Your deposit is refundable up to ${d === 7 ? 'a week' : `${d} days`} before arrival, until ${dayLabel(last)}.`);
  }
  // الحساب: سعر الليلة × عدد الليالي والنظافة، وبعدهم الإجمالي والعربون والباقي، والتأمين سطر في الآخر
  const billHtml = (pr) => {
    const row = (l, v, cls = '', sub = '') => `<div${cls ? ` class="${cls}"` : ''}><span>${l}${sub ? ` <small>${sub}</small>` : ''}</span><b>${money(v)}</b></div>`;
    const x1 = (n, each) => (each ? `${money(each)} × ${nW(n)}` : nW(n)); const one = [pr.normN, pr.wkN, pr.offN, pr.seaN].filter(Boolean).length === 1;
    const L = [];
    if (pr.normN) L.push(row(one ? tr('سعر الليلة', 'Nightly price') : tr('الليالي العادية', 'Weeknights'), pr.base * pr.normN, '', x1(pr.normN, pr.base)));
    if (pr.wkN) L.push(row(tr('ليالي الويك إند', 'Weekend nights'), pr.wk * pr.wkN, '', x1(pr.wkN, pr.wk)));
    if (pr.offN) L.push(row(tr('ليالي العرض', 'Offer nights'), pr.offRent, '', x1(pr.offN, Number.isInteger(pr.offRent / pr.offN) && pr.offN === 1 ? pr.offRent : 0)));
    (pr.seas || []).forEach((g) => L.push(row(esc(g.name), g.sum, '', x1(g.n, g.n === 1 || g.same ? g.sum / g.n : 0))));
    if (pr.hk) L.push(row(tr('النظافة', 'Cleaning'), pr.hk, '', tr('مرة واحدة للحجز', 'once per booking')));
    return `<div class="bk-bill bk-full">${L.join('')}${row(tr('الإجمالي', 'Total'), pr.total, 'tt')}${pr.arboun ? row(tr('العربون', 'To confirm'), pr.arboun, '', tr('بعد ما نأكدلك إنه فاضي', 'once we say it is free')) + row(tr('الباقي عند الوصول', 'On arrival'), pr.rest) : ''}</div>${pr.deposit ? `<p class="bk-ref">${depLine(pr.deposit)}</p>` : ''}`;
  };
  function openWho(direct) {
    step(2);
    const pr = stayPrice(c, stay.from, stay.to);
    const top = (st0, h) => `<div class="sheet-handle"></div><div class="ab-top"><div>${st0 ? `<p class="bk-st">${st0}</p>` : ''}<h2>${h}</h2></div><button class="x-btn" type="button" data-close aria-label="${tr('إغلاق', 'Close')}">${x()}</button></div>`;
    const sh = sheet(`${top(direct === true ? '' : stepW(2), tr('نرد عليك فين؟', 'Where do we reply?'))}
      <form class="bk-form" novalidate><div class="bk-body">
        <div class="bk-top">${sumBox()}<button type="button" class="bk-ed" data-back aria-label="${tr('غيّر الأيام أو عدد الأفراد', 'Change dates or guests')}">${tr('تغيير', 'Change')}</button></div>
        <label class="field">${tr('اسمك', 'Your name')}<input name="nm" autocomplete="name" maxlength="80" value="${esc(me().name || '')}"></label>
        <label class="field">${tr('رقم الواتساب', 'WhatsApp number')}<input name="ph" type="tel" autocomplete="tel" inputmode="tel" maxlength="20" dir="ltr" placeholder="01xxxxxxxxx" value="${esc(me().phone || '')}"></label>
        <p class="err" role="alert" hidden></p>
        ${billHtml(pr)}
        ${pr.arboun ? `<p class="bk-ref">${esc(refundLine())}</p>` : ''}
      </div><div class="ab-foot"><button class="btn btn-dark btn-block" type="submit">${tr('ابعت الطلب', 'Send request')}</button><p class="d-pay">${tr('الدفع بعد التأكيد', 'Pay after confirmation')}</p></div></form>`, { label: tr('بيانات الحجز', 'Your details') });
    sh.el.classList.add('ab-sheet', 'bk-sheet');
    const f = $('form', sh.el); const er = $('.err', sh.el); const go = $('[type=submit]', f);
    const say = (m, el) => { er.textContent = m; er.hidden = !m; if (el) { el.focus(); er.scrollIntoView({ block: 'center' }); } };
    $('[data-back]', sh.el).onclick = () => { sh.close(); setTimeout(openAsk, 0); };
    f.addEventListener('submit', async (e) => {
      e.preventDefault(); if (go.disabled) return;
      const nm = f.nm.value.trim().replace(/\s+/g, ' '); const ph = toEnNum(f.ph.value).replace(/[^\d+]/g, '');
      if (nm.length < 2) return void say(tr('اكتب اسمك.', 'Enter your name.'), f.nm);
      if (!/^(?:(?:\+?20|0020)?0?1[0125]\d{8}|(?:\+|00)\d{8,15})$/.test(ph)) return void say(tr('الرقم مش مظبوط. اكتبه كده: 01xxxxxxxxx', 'Please check the number, with the country code if it is not Egyptian.'), f.ph);
      say(''); saveMe(nm, ph); go.disabled = true; go.textContent = tr('بيتبعت', 'Sending');
      try { const r = await sendAsk(stay); step(3); done(r, ph); }
      catch { go.disabled = false; go.textContent = tr('ابعت الطلب', 'Send request'); er.innerHTML = `${tr('الطلب ما اتبعتش. اتأكد من النت وجرّب تاني، أو', 'The request was not sent. Check your connection and try again, or')} <a href="${esc(waLink(s, askMsg(stay)))}" target="_blank" rel="noopener">${tr('ابعته على واتساب', 'send it on WhatsApp')}</a>.`; er.hidden = false; er.scrollIntoView({ block: 'center' }); }
    });
    const done = (r, ph) => {
      const live = r.state !== 'waiting';
      sh.el.innerHTML = `${top('', '')}<div class="bk-form"><div class="bk-body bk-done">
        <svg viewBox="0 0 24 24" width="68" height="68" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M7.5 12.4l3 3 6-6.6"/></svg>
        <h2 tabindex="-1">${live ? tr('طلبك متسجل عندنا', 'We already have your request') : tr('طلبك وصل', 'We got your request')}</h2>
        <p>${live ? tr('ردينا عليك على واتساب. افتح المحادثة وكمّل.', 'We replied on WhatsApp. Open the chat to continue.') : tr('هنتأكد إن الشاليه فاضي، ونرد عليك على واتساب.', 'We are checking that the chalet is free, and will reply on WhatsApp.')}</p>
        <b class="bk-ph" dir="ltr">${esc(ph)}</b>${live ? '' : `<button type="button" class="bk-ed" data-fix>${tr('الرقم غلط؟ عدّله', 'Wrong number? Edit it')}</button>`}
        ${sumBox()}<div class="bk-bill"><div><span>${tr('رقم الحجز', 'Booking no.')}</span><b>${esc(num(Number(r.ref)).replace(/[٬,]/g, ''))}</b></div></div>
        <p class="bk-hr">${tr('بنرد من ١٠ الصبح لحد ٢ بالليل', 'We reply from 10 am to 2 am')}</p>
      </div><div class="ab-foot"><a class="btn btn-soft btn-block" href="${esc(waLink(s, askMsg(stay, r.ref)))}" target="_blank" rel="noopener">${icon('whatsapp')} ${tr('مستعجل؟ كلمنا على واتساب', 'In a hurry? Message us on WhatsApp')}</a></div></div>`;
      $('h2[tabindex]', sh.el).focus({ preventScroll: true });
      const fx = $('[data-fix]', sh.el); if (fx) fx.onclick = () => { sh.close(); setTimeout(() => openWho(direct), 0); };
    };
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
    if (ASK) return goBook();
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
          ${stay ? `<span style="color:var(--ink)">${fmtRange(stay.from, stay.to)}، ${EN ? `${n} ${n === 1 ? 'night' : 'nights'}` : nightsN(n)}، ${EN ? `${stay.guests} guests` : peopleW(stay.guests)}</span><b>${money(pr.total)}${pr.hk ? ` <small style="font-weight:400;color:var(--muted)">${tr('شامل هاوس كيبنج', 'incl. housekeeping')}</small>` : ''}</b>` : `<b>${money(c.price_total)}</b>`}</div></div>
        ${stay ? `<button type="button" class="rq-recal" data-recal>${calIcon()} ${tr('تعديل التواريخ أو عدد الأفراد', 'Change dates or guests')}</button>` : ''}
        ${stay ? `<div class="price-note-box" style="margin:0">${esc(T('checkin'))} · ${esc(T('checkout'))}</div>` : ''}
        ${pr && pr.nights ? `<div class="rows pay-rows">${pr.hk ? `<div><span>${tr('الإيجار', 'Rent')} (${nW(pr.nights)})</span><b>${money(pr.rent)}</b></div><div><span>+ ${tr('هاوس كيبنج', 'Housekeeping')}</span><b>${money(pr.hk)}</b></div>` : ''}${payRowsHtml(pr)}</div>` : ''}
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
            err.insertAdjacentHTML('afterend', `<div class="alt-box" id="rq-alt"><b>${tr('فاضيين في نفس التواريخ', 'Free on the same dates')}</b>${alt.map((x) => `<a href="chalet-try.html?id=${x.id}&from=${stay.from}&to=${stay.to}&g=${stay.guests}"><img src="${esc(thumb(x.cover_image))}" alt=""><span><b>${esc(chaletHeadline(x))}</b><small>${esc(x.code)} · ${money(x.price_night)} ${tr('/ الليلة', '/ night')}</small></span></a>`).join('')}</div>`);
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
            L0(tr('الإجمالي', 'Total'), money(pr.total)),
            ...(pr.arboun ? [L0(tr('العربون', 'To confirm'), money(pr.arboun)), L0(tr('الباقي عند الوصول', 'On arrival'), money(pr.rest))] : []),
            ...(pr.deposit ? [L0(tr('تأمين بيرجع عند الخروج', 'Deposit, refunded at check-out'), money(pr.deposit))] : [])] : [])].join('\n');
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
          ${stay ? row(tr('التواريخ', 'Dates'), `${esc(fmtRange(stay.from, stay.to))} <small>${EN ? `${n} ${n === 1 ? 'night' : 'nights'}` : nightsN(n)}</small>`) + row(tr('الأفراد', 'Guests'), num(stay.guests)) : ''}
          ${pr ? row(tr('الإجمالي', 'Total'), money(pr.total)) : !rent ? row(tr('السعر', 'Price'), money(c.price_total)) : ''}
          ${dep ? row(tr('عربون تأكيد الحجز بإنستا باي بعد التواصل', 'Confirmation deposit via InstaPay, after we contact you'), money(dep)) + row(tr('الباقي عند الوصول', 'Paid on arrival'), money(pr.rest)) : ''}
          ${row(tr('الاسم', 'Name'), `${esc(name)} <small dir="ltr">${esc(phone)}</small>`)}
        </div>
        <p class="done-eta">${tr('بنرد على الطلبات خلال ساعة، من ١٠ الصبح لـ ٢ بالليل.', 'We usually reply within an hour, 10 am to 2 am.')}</p>
        <a class="btn btn-gold" target="_blank" rel="noopener" href="${waLink(s, reqMsg(id))}">${icon('whatsapp')} ${tr('ابعت الطلب على واتساب', 'Send the request on WhatsApp')}</a>
        <p class="done-change">${tr('عايز تغيّر حاجة؟ اكتبها في نفس رسالة الواتساب ومعاها رقم الطلب.', 'Need to change something? Add it to the same WhatsApp message with your request number.')}</p>
        ${document.body.classList.contains('lux') ? `<p class="done-track">${tr('تقدر تتابع طلبك في أي وقت من الصفحة الرئيسية: «تسجيل دخول» وبعدها طلباتك.', 'You can follow your request anytime from the home page: Sign in, then your requests.')}</p>` : ''}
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

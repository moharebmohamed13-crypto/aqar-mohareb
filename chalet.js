import { sb, img, esc, num, money, icon, waLink, waMessage, T, SHOW, weekendLabel } from './lib.js?v=21';
import { $, $$, params, bar, footer, sheet, calendarSheet, fmtRange, nightsBetween, statusBadge, calIcon, x, slidesHtml, wireSlider, stayPrice, priceRowsHtml, shareIcon, shareChalet, chaletHeadline, chaletSubline } from './ui.js?v=22';

const p = params();
const page = $('#page');
const fromSite = document.referrer && new URL(document.referrer).host === location.host;
const s = await bar({ back: fromSite ? 'javascript:history.back()' : 'index.html', title: 'تفاصيل الشاليه' });
document.body.classList.add('has-dock');
footer(s);

const { data: c } = /^[0-9a-f-]{36}$/i.test(p.id || '')
  ? await sb.from('chalets').select('*, villages(id, name, slug, tagline, cover_image, village_features(features(name, sort_order))), chalet_features(features(name, icon, sort_order))').eq('id', p.id).maybeSingle()
  : { data: null };

if (!c) {
  page.innerHTML = '<div class="wrap" style="padding-top:24px"><div class="empty">الشاليه ده مش موجود أو اتشال. <a href="index.html">ارجع للرئيسية</a></div></div>';
} else {
  const v = c.villages || {};
  const rent = c.offer_type === 'rent';
  const can = c.status === 'available';
  const pics = [c.cover_image, ...(c.gallery || [])].filter(Boolean).filter((x, i, a) => a.indexOf(x) === i);
  const feats = (c.chalet_features || []).map((x) => x.features).filter(Boolean).sort((a, b) => a.sort_order - b.sort_order);
  let stay = rent && p.from && p.to && nightsBetween(p.from, p.to) > 0 ? { from: p.from, to: p.to, guests: Number(p.g) || 2 } : null;
  document.title = `${chaletHeadline(c)} – ${v.name || ''} | عقار محارب`;

  // آراء الشاليه ده، ولو لسه مفيش: آراء عامة من عملاء عقار محارب
  const RV = 'id, name, place, body, rating, image';
  let { data: rvs } = await sb.from('reviews').select(RV).eq('status', 'approved').eq('chalet_id', c.id).order('sort_order').order('created_at', { ascending: false }).limit(10);
  const own = !!(rvs && rvs.length);
  if (!own) ({ data: rvs } = await sb.from('reviews').select(RV).eq('status', 'approved').order('sort_order').order('created_at', { ascending: false }).limit(3));
  rvs = rvs || [];
  const stars = (k) => '★'.repeat(k) + '☆'.repeat(5 - k);
  const avg = own ? rvs.reduce((a, r) => a + r.rating, 0) / rvs.length : 0;
  const rvHtml = rvs.length ? `<div class="block"><h2 class="h3">${own ? 'اللي أجّروه بيقولوا' : 'آراء عملاء عقار محارب'}</h2>
    ${own ? `<p style="margin:-4px 0 0;font-size:13px;color:var(--muted)"><span style="color:#B8862E;letter-spacing:1px">${stars(Math.round(avg))}</span> ${num(avg.toFixed(1))} من ٥ · ${num(rvs.length)} ${rvs.length > 10 ? 'رأي' : 'آراء'}</p>` : ''}
    <div class="rv-list">${rvs.map((r) => `<figure class="rv-c"><span style="color:#B8862E;letter-spacing:1px">${stars(r.rating)}</span><blockquote>${esc(r.body)}</blockquote>${r.image ? `<img src="${esc(img(r.image))}" alt="سكرين شوت من رسالة العميل" loading="lazy">` : ''}<figcaption><b>${esc(r.name)}</b>${r.place ? ` · ${esc(r.place)}` : ''}</figcaption></figure>`).join('')}</div></div>` : '';

  const specs = [
    ['bed', c.rooms === 0 ? 'استوديو' : c.rooms != null ? num(c.rooms) : null, c.rooms === 0 ? '' : c.rooms === 1 ? 'غرفة' : 'غرف'],
    ['bath', c.bathrooms != null ? num(c.bathrooms) : null, c.bathrooms > 1 ? 'حمام' : 'حمام'],
    ['area', c.area_m2 ? `${num(c.area_m2)} م²` : null, ''],
    ['floor', c.floor, ''],
    ['eye', c.view ? `فيو ${c.view}` : null, ''],
    ['users', c.max_guests ? num(c.max_guests) : null, 'أفراد'],
  ].filter((x) => x[1]);

  // تعليمات الإقامة (بتتعدل من لوحة التحكم ← النصوص)
  function rulesHtml(compact) {
    const lines = String(T('houseRules') || '').split('\n').map((x) => x.replace(/^[-•\s]+/, '').trim()).filter(Boolean);
    if (!lines.length) return '';
    return `<details class="house-rules"${compact ? '' : ' open'}><summary>تعليمات الإقامة</summary><ul>${lines.map((l) => `<li>${esc(l)}</li>`).join('')}</ul></details>`;
  }

  function render() {
    const n = stay ? nightsBetween(stay.from, stay.to) : 0;
    const pr = rent ? stayPrice(c, stay?.from, stay?.to) : null;
    page.innerHTML = `
    <div class="wrap c-layout">
      <div>
        ${slidesHtml(pics, c.title, 'gal')}
        ${pics.length > 1 ? `<div class="thumbs" style="padding-inline:0">${pics.map((q, i) => `<button type="button" data-i="${i}" aria-label="صورة ${i + 1}" aria-current="${i === 0}"><img src="${esc(img(q))}" alt="" loading="lazy"></button>`).join('')}</div>` : ''}
        <div class="c-head am-up">
          <div style="display:flex;gap:6px;align-items:center">${statusBadge(c.status)}<span class="tag code" style="padding:2px 9px">${esc(c.code)}</span>
            ${SHOW('share') ? `<button class="share-btn" type="button" data-share aria-label="مشاركة الشاليه">${shareIcon()}<span>مشاركة</span></button>` : ''}</div>
          <h1>${esc(chaletHeadline(c))}</h1>
          <span class="sub" style="display:flex;gap:6px;align-items:center;font-size:14px">${icon('pin')} قرية ${esc(v.name || '')}${chaletSubline(c) ? ` · ${esc(chaletSubline(c))}` : ''}</span>
          ${c.title && !chaletHeadline(c).includes(c.title.trim()) ? `<span class="sub" style="font-size:13px">${esc(c.title)}</span>` : ''}
          ${c.description ? `<p class="c-desc">${esc(c.description)}</p>` : ''}
        </div>
        ${v.id ? `<div class="c-village">
          <a class="v-about" href="village.html?v=${encodeURIComponent(v.slug || v.id)}">
            ${v.cover_image ? `<img src="${esc(img(v.cover_image))}" alt="" loading="lazy">` : ''}
            <span><b>قرية ${esc(v.name || '')}</b>${v.tagline ? `<small>${esc(v.tagline)}</small>` : ''}<em>شوف القرية ومميزاتها <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 6l-6 6 6 6"/></svg></em></span>
          </a></div>` : ''}
        <div class="block am-up">
          <h2 class="h3">السعر</h2>
          <div class="rows">
            ${rent ? `${priceRowsHtml(c, pr)}${c.price_week && !n ? `<div><span>سعر الأسبوع</span><b>${money(c.price_week)}</b></div>` : ''}`
            : `
              <div class="tot"><span>السعر الإجمالي</span><b>${money(c.price_total)}</b></div>
              ${c.down_payment ? `<div><span>المقدم</span><b>${money(c.down_payment)}</b></div>` : ''}
              ${c.installment_period ? `<div><span>مدة التقسيط</span><b>${esc(c.installment_period)}</b></div>` : ''}`}
          </div>
          ${rent && n && pr.wkN ? `<p class="price-note-box">${esc(T('seasonNote'))}</p>` : ''}
        </div>
        <div class="block"><h2 class="h3">المواصفات</h2><div class="spec-grid am-list" style="margin-top:0">${specs.map(([ic, val, l]) => `<div class="spec">${icon(ic)}<b>${esc(val)}</b>${l ? `<small>${l}</small>` : ''}</div>`).join('')}</div></div>
        ${feats.length ? `<div class="block"><h2 class="h3">مميزات الشاليه</h2><div class="feat-grid am-list">${feats.map((f) => `<div class="feat" style="background:#fff;border:1px solid var(--line)">${icon(f.icon)}${esc(f.name)}</div>`).join('')}</div></div>` : ''}
        ${rent ? `<div class="block"><h2 class="h3">قبل ما تحجز</h2><div class="rows">
          <div><span style="color:var(--ink)">${esc(T('checkin'))}</span></div>
          <div><span style="color:var(--ink)">${esc(T('checkout'))}</span></div>
          <div><span>السعر ممكن يختلف في المواسم والأعياد</span></div>
        </div>${rulesHtml()}</div>` : ''}
        ${rvHtml}
        ${rent ? `<div class="block" style="margin-top:${rvs.length ? '10px' : '26px'}"><button type="button" class="btn btn-soft btn-block" data-write>${rvs.length ? 'اكتب رأيك في الشاليه ده' : 'أجّرت الشاليه ده؟ اكتب رأيك'}</button></div>` : ''}
      </div>
      <div class="c-side">
        <div class="dock"><div class="wrap">
          <div class="p">${rent ? `<b>${n ? money(pr.total) : money(c.price_night)}</b><small>${n ? `${num(n)} ليالي${pr.deposit ? ` + تأمين ${money(pr.deposit)}` : ''}` : '/ الليلة'}</small>` : `<b>${money(c.price_total)}</b><small>${c.down_payment ? `مقدم ${money(c.down_payment)}` : 'السعر الإجمالي'}</small>`}</div>
          ${can ? `<button class="btn btn-dark am-cta" type="button" data-req>${esc(rent ? T('btnRequest') : T('btnViewing'))}</button>` : `<span class="badge b-off" style="padding:8px 12px">${c.status === 'sold' ? 'تم البيع' : 'غير متاح حاليًا'}</span>`}
          <a class="btn btn-soft" href="${waLink(s, waMessage(s, c, v) + (stay ? `\nمن ${stay.from} لـ ${stay.to} · ${stay.guests} أفراد` : ''))}" target="_blank" rel="noopener" aria-label="تواصل عبر واتساب">${icon('whatsapp')}</a>
        </div></div>
      </div>
    </div>`;
    wireSlider(page);
  }

  const openCal = (next) => calendarSheet(c, {
    from: stay?.from, to: stay?.to, guests: stay?.guests, villageName: v.name,
    onDone: (r) => {
      stay = r;
      history.replaceState(null, '', `chalet.html?id=${c.id}&from=${r.from}&to=${r.to}&g=${r.guests}`);
      render();
      if (next) setTimeout(next, 0);
    },
  });


  function openReview() {
    let rating = 5;
    const sh = sheet(`<div class="sheet-handle"></div>
      <div class="sheet-top"><h2>رأيك في ${esc(c.title)}</h2><button class="x-btn" type="button" data-close aria-label="إغلاق" style="background:var(--chip)">${x()}</button></div>
      <form class="sheet-pad" id="rvf" style="display:flex;flex-direction:column;gap:12px;padding-bottom:22px">
        <p style="margin:0;font-size:13px;color:var(--muted)">رأيك بيساعد غيرك يختار، وهيظهر بعد مراجعته.</p>
        <div class="rv-pick" role="radiogroup" aria-label="التقييم" style="display:flex;gap:6px;justify-content:center;direction:ltr">${[1, 2, 3, 4, 5].map((k) => `<button type="button" role="radio" data-n="${k}" aria-label="${k} من 5" style="width:46px;height:46px;border:0;background:none;font-size:34px;cursor:pointer;padding:0">★</button>`).join('')}</div>
        <label class="field">اسمك<input name="name" required minlength="2" maxlength="60" autocomplete="name" placeholder="مثلاً: أحمد محمد"></label>
        <label class="field">رقم الموبايل (اختياري — مش هيظهر لحد)<input name="phone" type="tel" inputmode="tel" maxlength="20" dir="ltr" style="text-align:right" placeholder="01xxxxxxxxx" autocomplete="tel"></label>
        <label class="field">رأيك<textarea name="body" required minlength="5" maxlength="600" rows="4" placeholder="احكيلنا تجربتك في الشاليه…"></textarea></label>
        <p class="err" id="rv-err" hidden></p>
        <button class="btn btn-dark btn-block" type="submit">ابعت رأيي</button>
      </form>`, { label: 'اكتب رأيك' });
    const f = $('#rvf', sh.el);
    const paint = () => f.querySelectorAll('[data-n]').forEach((b) => { b.style.color = Number(b.dataset.n) <= rating ? '#C9A96A' : '#E4DFD5'; b.setAttribute('aria-checked', Number(b.dataset.n) === rating); });
    paint();
    f.querySelector('.rv-pick').addEventListener('click', (e) => { const b = e.target.closest('[data-n]'); if (b) { rating = Number(b.dataset.n); paint(); } });
    f.addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(f);
      const btn = f.querySelector('[type=submit]');
      btn.disabled = true; btn.textContent = 'بيتبعت…';
      const { error: er } = await sb.rpc('submit_review', { p_name: fd.get('name'), p_body: fd.get('body'), p_rating: rating, p_place: v.name || null, p_chalet: c.id, p_phone: fd.get('phone') || null });
      if (er) { const m = $('#rv-err', sh.el); m.hidden = false; m.textContent = er.message.includes('too_many') ? 'فيه ضغط دلوقتي، جرّب كمان شوية.' : 'اتأكد إنك كتبت اسمك ورأيك وجرّب تاني.'; btn.disabled = false; btn.textContent = 'ابعت رأيي'; return; }
      f.innerHTML = '<div style="text-align:center;display:flex;flex-direction:column;gap:8px;padding:10px 0"><div style="font-size:30px">✓</div><h3 style="margin:0">شكرًا ليك!</h3><p style="margin:0;color:var(--muted)">رأيك وصل، وهيظهر بعد مراجعته.</p><button class="btn btn-dark btn-block" type="button" data-close>تمام</button></div>';
    });
  }

  const dayLabel = (iso) => new Date(iso + 'T00:00:00').toLocaleDateString('ar-EG', { weekday: 'long', day: 'numeric', month: 'long' });
  function openRequest() {
    if (rent && !stay) return openCal(openRequest);
    const n = stay ? nightsBetween(stay.from, stay.to) : 0;
    const pr = stay ? stayPrice(c, stay.from, stay.to) : null;
    const sh = sheet(`<div class="sheet-handle"></div>
      <div class="sheet-top"><h2>${rent ? 'طلب الحجز' : 'طلب معاينة'}</h2><button class="x-btn" type="button" data-close aria-label="إغلاق" style="background:var(--chip)">${x()}</button></div>
      <form class="sheet-pad" id="rq" style="display:flex;flex-direction:column;gap:12px" novalidate>
        <div id="rq-fields" style="display:flex;flex-direction:column;gap:12px">
        <div class="sum"><img src="${esc(img(c.cover_image))}" alt=""><div><b>${esc(c.title)}</b><span>${esc(v.name || '')} · ${esc(c.code)}</span>
          ${stay ? `<span style="color:var(--ink)">${fmtRange(stay.from, stay.to)} · ${num(n)} ليالي · ${num(stay.guests)} أفراد <button type="button" class="linklike" data-recal style="padding:0;border:0;background:none;color:var(--gold-dark);font:inherit;font-weight:600;cursor:pointer;text-decoration:underline">تغيير</button></span><b>${money(pr.total)}${pr.hk ? ' <small style="font-weight:400;color:var(--muted)">شامل هاوس كيبنج</small>' : ''}</b>` : `<b>${money(c.price_total)}</b>`}</div></div>
        ${stay ? `<div class="price-note-box" style="margin:0">${esc(T('checkin'))} · ${esc(T('checkout'))}</div>` : ''}
        ${pr && (pr.deposit || pr.wkN) ? `<div class="price-note-box" style="margin:0">${pr.deposit ? `<b>تأمين مسترد ${money(pr.deposit)}</b> — ${esc(T('depositNote'))}` : ''}${pr.deposit && pr.wkN ? '<br>' : ''}${pr.wkN ? esc(T('seasonNote')) : ''}</div>` : ''}
        <label class="field">الاسم<input name="name" autocomplete="name" required minlength="2" maxlength="80" placeholder="اسمك بالكامل"></label>
        <label class="field">رقم الموبايل<input name="phone" type="tel" autocomplete="tel" inputmode="tel" required dir="ltr" style="text-align:right" placeholder="01xxxxxxxxx"></label>
        <label class="field">ملاحظات (اختياري)<textarea name="notes" rows="2" maxlength="500" placeholder="${rent ? 'أي طلب خاص؟' : 'أنسب معاد للمعاينة؟'}"></textarea></label>
        ${rent ? `<p class="note-box" style="margin:0;display:block;line-height:1.7">${esc(T('requestNote'))}</p>` : ''}
        </div>
        <div id="rq-review" hidden style="display:flex;flex-direction:column;gap:12px"></div>
        <p class="err" id="rq-err" hidden></p>
        <button class="btn btn-dark btn-block" type="submit" id="rq-go">راجع طلبك</button>
        <a class="btn btn-soft btn-block" id="rq-wa" href="${waLink(s, waMessage(s, c, v) + (stay ? `\nمن ${stay.from} لـ ${stay.to} · ${stay.guests} أفراد` : ''))}" target="_blank" rel="noopener">${icon('whatsapp')} أو كمّل على واتساب</a>
      </form>`, { label: 'طلب الحجز' });
    const f = $('#rq', sh.el);
    const rc = $('[data-recal]', sh.el);
    if (rc) rc.addEventListener('click', () => { sh.close(); openCal(openRequest); });
    const err = $('#rq-err', sh.el);
    const fields = $('#rq-fields', sh.el), review = $('#rq-review', sh.el), go = $('#rq-go', sh.el), wa = $('#rq-wa', sh.el);
    const sendLabel = rent ? 'تأكيد وإرسال الطلب' : 'تأكيد وإرسال';
    let mode = 'form';
    const backToForm = (focus) => { mode = 'form'; review.hidden = true; fields.hidden = false; wa.hidden = false; go.textContent = 'راجع طلبك'; err.hidden = true; sh.el.querySelector('.sheet-top h2').textContent = rent ? 'طلب الحجز' : 'طلب معاينة'; if (focus) f[focus].focus(); };
    const edit = (label, attr) => `<button type="button" class="rv-edit" ${attr}>${label}</button>`;
    // شاشة "راجع طلبك" قبل الإرسال
    const showReview = (name, phone) => {
      mode = 'review';
      sh.el.querySelector('.sheet-top h2').textContent = 'راجع طلبك';
      review.innerHTML = `
        <p class="rv-lead">اتأكد إن كل حاجة مظبوطة قبل ما تبعت. لو فيه حاجة محتاجة تتغير دوس «تعديل».</p>
        <div class="rv-sec"><div class="rv-h"><b>الشاليه</b></div>
          <div class="rv-chalet"><img src="${esc(img(c.cover_image))}" alt=""><span><b>${esc(chaletHeadline(c))}</b><small>${esc(c.code)} · قرية ${esc(v.name || '')}</small></span></div></div>
        ${stay ? `<div class="rv-sec"><div class="rv-h"><b>الإقامة</b>${edit('تعديل', 'data-rv-dates')}</div>
          <div class="rows"><div><span>الوصول</span><b>${esc(dayLabel(stay.from))}</b></div><div><span>المغادرة</span><b>${esc(dayLabel(stay.to))}</b></div><div><span>عدد الليالي</span><b>${num(n)}</b></div><div><span>عدد الأفراد</span><b>${num(stay.guests)}</b></div></div></div>
        <div class="rv-sec"><div class="rv-h"><b>الحساب</b></div><div class="rows">${priceRowsHtml(c, pr)}</div></div>` : `<div class="rv-sec"><div class="rv-h"><b>السعر</b></div><div class="rows"><div class="tot"><span>السعر الإجمالي</span><b>${money(c.price_total)}</b></div></div></div>`}
        <div class="rv-sec"><div class="rv-h"><b>بياناتك</b>${edit('تعديل', 'data-rv-info')}</div>
          <div class="rows"><div><span>الاسم</span><b>${esc(name)}</b></div><div><span>الموبايل</span><b dir="ltr">${esc(phone)}</b></div>${f.notes.value.trim() ? `<div><span>ملاحظات</span><b style="font-weight:400">${esc(f.notes.value.trim())}</b></div>` : ''}</div></div>
        ${rent && rulesHtml(true) ? `${rulesHtml(true)}<label class="rv-agree"><input type="checkbox" id="rv-ok"><span>قريت تعليمات الإقامة وموافق عليها</span></label>` : ''}`;
      fields.hidden = true; review.hidden = false; wa.hidden = true; go.textContent = sendLabel; err.hidden = true;
      sh.el.scrollTop = 0;
      const d = $('[data-rv-dates]', review); if (d) d.onclick = () => { sh.close(); openCal(openRequest); };
      $('[data-rv-info]', review).onclick = () => backToForm('name');
    };
    f.addEventListener('submit', async (e) => {
      e.preventDefault();
      err.hidden = true;
      const name = f.name.value.trim();
      const phone = f.phone.value.replace(/[^\d+]/g, '');
      if (mode === 'form') {
        if (name.length < 2) { err.textContent = 'اكتب اسمك'; err.hidden = false; return f.name.focus(); }
        if (phone.length < 8) { err.textContent = 'اكتب رقم موبايل صحيح'; err.hidden = false; return f.phone.focus(); }
        return showReview(name, phone);
      }
      const ok = $('#rv-ok', sh.el);
      if (ok && !ok.checked) { err.textContent = 'علّم على «موافق على تعليمات الإقامة» عشان تكمل'; err.hidden = false; return ok.focus(); }
      const btn = go;
      btn.disabled = true; btn.textContent = 'بيتبعت...';
      const { data: id, error } = await sb.rpc('request_booking', {
        p_chalet: c.id, p_kind: rent ? 'rent' : 'viewing', p_name: name, p_phone: phone,
        p_in: stay?.from || null, p_out: stay?.to || null, p_guests: stay?.guests || null, p_notes: f.notes.value,
      });
      if (error) {
        btn.disabled = false; btn.textContent = sendLabel;
        err.textContent = error.message.includes('dates_not_available') ? 'للأسف الأيام دي اتحجزت دلوقتي — اختار تواريخ تانية.' : 'حصلت مشكلة، جرّب تاني أو كلمنا واتساب.';
        err.hidden = false;
        return;
      }
      sh.el.innerHTML = `<div class="done">
        <span class="ok am-pop">${icon('check')}</span>
        <h2>طلبك وصل</h2>
        <p>رقم الطلب <b style="color:var(--ink)">#${esc(id)}</b><br>هنكلمك قريب على ${esc(phone)} نأكد ${rent ? 'الحجز' : 'المعاد'}.</p>
        <a class="btn btn-gold" href="index.html" style="margin-top:8px">رجوع للرئيسية</a>
        <button class="btn btn-soft" type="button" data-close>إغلاق</button>
      </div>`;
    });
  }

  page.addEventListener('click', (e) => {
    if (e.target.closest('[data-share]')) shareChalet(c, v.name);
    if (e.target.closest('[data-cal]')) openCal();
    if (e.target.closest('[data-req]')) openRequest();
    if (e.target.closest('[data-write]')) openReview();
  });
  render();
  if (p.book === '1') openRequest();
}

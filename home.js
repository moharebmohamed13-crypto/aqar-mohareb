import { sb, img, esc, num, icon, T, SHOW, waLink, FOCUS } from './lib.js?v=40';
import { $, bar, footer, sheet, chaletCardHtml, wireCards, villageCardsHtml, villageHomeCardsHtml, sortVillages, soonSheet } from './ui.js?v=78';

const s = await bar({ float: true });
footer(s);
$('#vh').textContent = T('villagesTitle'); $('#vsub').textContent = T('villagesSub'); if ($('#sgo-t')) $('#sgo-t').textContent = T('searchBtn');
$('#search select[name="v"] option[value=""]').textContent = T('searchVillage');
if (s.hero_image) $('#hero-bg').src = img(s.hero_image);
if (s.hero_title) $('#h').textContent = s.hero_title;
if (s.hero_subtitle) $('#hero-sub').textContent = s.hero_subtitle;

const F = FOCUS();
if (F) await focusHome(F);
else await allVillages();

// ============ وضع القرية الواحدة: الشاليهات على طول ============
async function focusHome(fid) {
  const [{ data: v }, { data: cs }] = await Promise.all([
    sb.from('villages').select('id, name, tagline, description').eq('id', fid).maybeSingle(),
    sb.from('chalets').select('*, villages(id, name), chalet_features(features(name, icon, sort_order))').eq('village_id', fid).eq('is_visible', true).order('created_at', { ascending: false }),
  ]);
  const list = (cs || []).sort((a, b) => (a.offer_type === b.offer_type ? 0 : a.offer_type === 'rent' ? -1 : 1));
  $('#vh').textContent = `شاليهات ${v?.name || ''}`;
  $('#vsub').innerHTML = `${esc(v?.tagline || 'اختار شاليهك وشوف الأيام المتاحة.')}${v?.description ? ` <a class="f-vinfo" href="village.html?v=${fid}">${icon('eye')}تفاصيل القرية</a>` : ''}`;
  const row = $('#villages');
  row.className = 'list am-list f-grid';
  row.innerHTML = list.length ? list.map((c) => chaletCardHtml(c, { village: false })).join('') : '<div class="empty" style="grid-column:1/-1">الشاليهات هتنزل قريب.</div>';
  wireCards(row);
  if (s.whatsapp) row.insertAdjacentHTML('afterend', `<a class="f-other" href="${esc(waLink(s, 'أهلًا يا محارب، بدوّر على شاليه في قرية تانية في راس سدر'))}" target="_blank" rel="noopener"><span><b>بتدوّر على شاليه في قرية تانية؟</b><small>بنساعدك في البيع والشراء في قرى راس سدر كلها.</small></span><em>كلّمنا</em></a>`);
  const sel = $('#search select[name="v"]');
  sel.name = 'o'; sel.setAttribute('aria-label', 'إيجار ولا بيع');
  sel.innerHTML = `<option value="">إيجار ولا بيع؟</option>${list.some((c) => c.offer_type === 'rent') ? '<option value="rent">إيجار</option>' : ''}${list.some((c) => c.offer_type === 'sale') ? '<option value="sale">بيع</option>' : ''}`;
  $('#search').addEventListener('submit', (e) => {
    e.preventDefault(); e.stopImmediatePropagation();
    const o = e.target.o.value; const p = new URLSearchParams({ v: fid });
    if (o) p.set('o', o); p.set('step', o ? 3 : 2);
    location.href = `index.html${o === 'sale' ? '?o=sale' : ''}#list`;
  }, true);
}

async function allVillages() {
const { data: villages, error } = await sb.from('villages')
  .select('id, name, slug, tagline, description, cover_image, chalets(id)')
  .eq('is_visible', true).order('sort_order').order('created_at');
const row = $('#villages');
const arrow = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';
const count = (n) => n === 1 ? 'شاليه واحد' : n === 2 ? 'شاليهين' : n < 11 ? `${num(n)} شاليهات` : `${num(n)} شاليه`;
if (error || !villages) {
  row.innerHTML = '<div class="empty" style="grid-column:1/-1">حصلت مشكلة في التحميل، جرّب تعمل تحديث.</div>';
} else {
  // كل القرى ظاهرة، واللي فيها شاليهات الأول
  const list = sortVillages(villages);
  row.className = 'v2-grid am-list';
  row.innerHTML = villageHomeCardsHtml(list) || '<div class="empty" style="grid-column:1/-1">لسه مفيش قرى.</div>';
  row.addEventListener('click', (e) => { const a = e.target.closest('[data-soon]'); if (a) { e.preventDefault(); soonSheet(a.dataset.soon); } });
  const sel = $('#search select[name="v"]');
  sel.insertAdjacentHTML('beforeend', list.filter((v) => (v.chalets || []).length).map((v) => `<option value="${v.id}">${esc(v.name)}</option>`).join(''));
}

}

// ============ شاليهات مختارة (اللي محارب بيختارها من لوحة التحكم) ============
const { data: fc } = await sb.from('chalets').select('*, villages(id, name, is_visible), chalet_features(features(name, icon, sort_order))')
  .eq('featured', true).eq('is_visible', true).order('updated_at', { ascending: false }).limit(4);
const featured = (fc || []).filter((c) => c.villages?.is_visible !== false);
if (featured.length && !F) {
  $('#featured').innerHTML = featured.map((c) => `<div class="fitem"><span class="fv">${icon('pin')}${esc(c.villages?.name || '')}</span>${chaletCardHtml(c, { village: false })}</div>`).join('');
  wireCards($('#featured'));
  $('#featured-sec').hidden = false;
}

if (!F) $('#search').addEventListener('submit', (e) => {
  e.preventDefault();
  const v = e.target.v.value;
  const p = new URLSearchParams();
  if (v) p.set('v', v);
  p.set('step', v ? 2 : 1);
  location.href = 'index.html#list';
});

// ============ مين محارب ============
if (s.about_visible && (s.about_text || '').trim()) {
  $('#ah').textContent = s.about_title || 'مين محارب؟';
  $('#about-text').textContent = s.about_text;
  if (s.about_photo) { const ph = $('#about-photo'); ph.src = img(s.about_photo); ph.hidden = false; }
  const stats = Array.isArray(s.about_stats) ? s.about_stats.filter((x) => x && (x.n || x.t)) : [];
  if (s.about_clients_auto) {
    const { data: cc } = await sb.rpc('client_count');
    if (cc > 0) stats.push({ n: `${num(cc)}+`, t: s.about_clients_label || 'عميل اتعامل معانا' });
  }
  $('#about-stats').innerHTML = stats.map((x) => `<div><b>${esc(x.n || '')}</b><small>${esc(x.t || '')}</small></div>`).join('');
  if (s.whatsapp) { const wa = $('#about-wa'); wa.href = waLink(s, 'أهلًا يا محارب، شفت موقعك وعايز أستفسر'); wa.hidden = false; }
  $('#about-sec').hidden = false;
}

// ============ آراء العملاء ============
const stars = (n) => '★'.repeat(n) + '☆'.repeat(5 - n);
const { data: reviews } = await sb.from('reviews').select('id, name, place, body, rating, image')
  .eq('status', 'approved').order('sort_order').order('created_at', { ascending: false }).limit(30);
if (reviews && reviews.length) {
  $('#rh').textContent = s.reviews_title || 'آراء العملاء';
  const avg = reviews.reduce((a, r) => a + r.rating, 0) / reviews.length;
  $('#reviews-sum').innerHTML = `<span class="rv-stars">${stars(Math.round(avg))}</span> ${num(avg.toFixed(1))} من ٥ · ${num(reviews.length)} ${reviews.length > 10 ? 'رأي' : 'آراء'}`;
  $('#reviews').innerHTML = reviews.map((r) => `
    <figure class="rv">
      <span class="rv-stars" aria-label="${r.rating} من 5">${stars(r.rating)}</span>
      <blockquote>${esc(r.body)}</blockquote>
      ${r.image ? `<img class="rv-img" src="${esc(img(r.image))}" alt="سكرين شوت من رسالة العميل" loading="lazy">` : ''}
      <figcaption><span class="rv-av">${esc((r.name || '?').trim().charAt(0))}</span><span><b>${esc(r.name)}</b>${r.place ? `<small>${esc(r.place)}</small>` : ''}</span></figcaption>
    </figure>`).join('');
  $('#reviews-sec').hidden = false;
} else {
  // لسه مفيش آراء: سطر صغير بس يخلّي أي حد يكتب أول رأي
  const sec = $('#reviews-sec');
  sec.querySelector('.vhead').hidden = true;
  $('#reviews').hidden = true;
  sec.hidden = false;
}

// العميل يكتب رأيه — ابعتله لينك: index.html#review
function reviewForm() {
  let rating = 5;
  const sh = sheet(`<div class="sheet-handle"></div>
    <div class="sheet-top"><h2>إيه رأيك في تعاملك مع محارب؟</h2><button class="bar-btn" type="button" data-close aria-label="إغلاق" style="color:var(--ink)">✕</button></div>
    <form class="sheet-pad rv-form" id="rvf">
      <p class="muted" style="margin:0 0 4px;font-size:13px">في الرد، والأمانة، والمتابعة… رأيك بيساعد غيرك. هيظهر بعد مراجعته.</p>
      <div class="rv-pick" role="radiogroup" aria-label="التقييم">${[1, 2, 3, 4, 5].map((n) => `<button type="button" role="radio" data-n="${n}" aria-label="${n} من 5">★</button>`).join('')}</div>
      <label class="field">اسمك<input name="name" required minlength="2" maxlength="60" placeholder="مثلاً: أحمد محمد" autocomplete="name"></label>
      <label class="field">القرية أو المدينة (اختياري)<input name="place" maxlength="80" placeholder="مثلاً: لا هاسياندا — القاهرة"></label>
      <label class="field">رقم الموبايل (اختياري — مش هيظهر لحد)<input name="phone" type="tel" inputmode="tel" maxlength="20" dir="ltr" style="text-align:right" placeholder="01xxxxxxxxx" autocomplete="tel"></label>
      <label class="field">رأيك<textarea name="body" required minlength="5" maxlength="600" rows="4" placeholder="احكيلنا تجربتك مع محارب…"></textarea></label>
      <button class="btn btn-gold btn-block" type="submit">ابعت رأيي</button>
      <p class="rv-err" id="rv-err" hidden></p>
    </form>`, { label: 'اكتب رأيك', onClose: () => { if (location.hash === '#review') history.replaceState(null, '', location.pathname + location.search); } });
  const f = sh.el.querySelector('#rvf');
  const paint = () => f.querySelectorAll('[data-n]').forEach((b) => { const on = Number(b.dataset.n) <= rating; b.classList.toggle('on', on); b.setAttribute('aria-checked', Number(b.dataset.n) === rating); });
  paint();
  f.querySelector('.rv-pick').addEventListener('click', (e) => { const b = e.target.closest('[data-n]'); if (b) { rating = Number(b.dataset.n); paint(); } });
  f.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(f);
    const btn = f.querySelector('[type=submit]');
    btn.disabled = true; btn.textContent = 'بيتبعت…';
    const { error: er } = await sb.rpc('submit_review', { p_name: fd.get('name'), p_body: fd.get('body'), p_rating: rating, p_place: fd.get('place') || null, p_phone: fd.get('phone') || null, p_chalet: /^[0-9a-f-]{36}$/i.test(new URLSearchParams(location.search).get('chalet') || '') ? new URLSearchParams(location.search).get('chalet') : null });
    if (er) {
      const m = $('#rv-err', sh.el); m.hidden = false;
      m.textContent = er.message.includes('too_many') ? 'فيه ضغط دلوقتي، جرّب كمان شوية.' : 'حصلت مشكلة، اتأكد إنك كتبت اسمك ورأيك وجرّب تاني.';
      btn.disabled = false; btn.textContent = 'ابعت رأيي'; return;
    }
    f.innerHTML = '<div class="rv-done"><div class="rv-ok">✓</div><h3>شكرًا ليك</h3><p class="muted">رأيك وصل، وهيظهر في الموقع بعد مراجعته.</p><button class="btn btn-dark btn-block" type="button" data-close>تمام</button></div>';
  });
}
$('#write-review').addEventListener('click', reviewForm);
if (location.hash === '#review') reviewForm();

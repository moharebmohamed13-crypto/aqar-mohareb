import { sb, img, esc, num, money, waLink, FOCUS, getSettings, BRAND } from './lib.js?v=23';
import { $, $$, params, footer, calendarSheet, fmtDay, stayPrice, wireCards } from './ui.js?v=26';

const s = await getSettings();
footer(s);
{ const br = BRAND(); if (br.logo) $('#x-logo').src = img(br.logo); }
if (s.whatsapp) { const a = $('#x-wa'); a.href = waLink(s, 'مرحبًا، أستفسر عن الإقامة في لا هاسياندا'); a.target = '_blank'; a.rel = 'noopener'; }

const p = params();
const F = FOCUS() || '8f4519ca-b17a-41e9-abd7-86f532bf448f';
const st = { o: p.o === 'sale' ? 'sale' : 'rent', from: p.from || '', to: p.to || '', g: Number(p.g) || 2, rooms: 'all' };

const [{ data: v }, { data: cs }] = await Promise.all([
  sb.from('villages').select('id, name, tagline, description, map_url').eq('id', F).maybeSingle(),
  sb.from('chalets').select('*').eq('village_id', F).eq('is_visible', true),
]);
const ALL = cs || [];
if (v) document.title = `${v.name} | عقار مُحارب`;

const nightsW = (n) => (n === 1 ? 'ليلة واحدة' : n === 2 ? 'ليلتين' : n < 11 ? `${num(n)} ليالٍ` : `${num(n)} ليلة`);
const guestsW = (n) => (n === 1 ? 'ضيف واحد' : n === 2 ? 'ضيفان' : n < 11 ? `${num(n)} ضيوف` : `${num(n)} ضيفًا`);
const roomsW = (r) => (r === 0 ? 'استوديو' : r === 1 ? 'غرفة نوم' : r === 2 ? 'غرفتا نوم' : r != null ? `${num(r)} غرف نوم` : '');
const bathW = (b) => (!b ? '' : b === 1 ? 'حمام' : b === 2 ? 'حمامان' : `${num(b)} حمامات`);
const nameOf = (c) => (c.title && c.title.trim()) || (c.rooms === 0 ? 'استوديو' : 'شاليه');
const roomsOf = (c) => (c.rooms >= 3 ? 3 : Number(c.rooms) || 0);
const ROOM_CH = [['all', 'الكل'], [0, 'استوديو'], [1, 'غرفة'], [2, 'غرفتان'], [3, '٣ غرف فأكثر']];
const chev = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;

function card(c, dated) {
  const ps = [c.cover_image, ...(c.gallery || [])].filter(Boolean).filter((x, i, a) => a.indexOf(x) === i).slice(0, 8);
  const href = `chalet.html?id=${c.id}${dated ? `&from=${st.from}&to=${st.to}&g=${st.g}` : ''}`;
  const specs = [c.max_guests ? guestsW(c.max_guests) : '', roomsW(c.rooms), bathW(c.bathrooms)].filter(Boolean).join(' · ');
  let price;
  if (c.offer_type === 'sale') price = `<b>${money(c.price_total)}</b><span>${c.installment_period ? `تقسيط ${esc(c.installment_period)}` : 'السعر الإجمالي'}</span>`;
  else if (dated) { const pr = stayPrice(c, st.from, st.to); price = `<b>${money(pr.total)}</b><span>إجمالي ${nightsW(pr.nights)}</span>`; }
  else price = `<span>تبدأ من</span><b>${money(c.price_night)}</b><span>لليلة</span>`;
  return `<article class="rcard x-card">
    <div class="media">
      <div class="mslides" dir="ltr">${(ps.length ? ps : ['']).map((u) => `<img src="${esc(img(u))}" alt="" loading="lazy" draggable="false">`).join('')}</div>
      ${ps.length > 1 ? `<button class="marr prev" type="button" data-mv="-1" aria-label="الصورة السابقة">${chev('M15 6l-6 6 6 6')}</button><button class="marr next" type="button" data-mv="1" aria-label="الصورة التالية">${chev('M9 6l6 6-6 6')}</button><div class="mdots">${ps.map((_, i) => `<i${i ? '' : ' class="on"'}></i>`).join('')}</div>` : ''}
    </div>
    <a class="x-txt" href="${href}">
      <small>${esc(c.rooms === 0 ? 'استوديو' : roomsW(c.rooms) || 'شاليه')}${c.view ? ` · إطلالة ${esc(c.view)}` : ''}</small>
      <h3>${esc(nameOf(c))}</h3>
      <hr>
      ${specs ? `<p>${specs}</p>` : ''}
      <div class="x-price">${price}</div>
      <span class="x-more">اكتشف الشاليه</span>
    </a>
  </article>`;
}

let busy = new Set();
async function loadBusy() {
  busy = new Set();
  if (!st.from || !st.to) return;
  const { data } = await sb.from('blocked_dates').select('chalet_id').in('chalet_id', ALL.map((c) => c.id)).gte('day', st.from).lt('day', st.to);
  (data || []).forEach((r) => busy.add(r.chalet_id));
}

function drawSearch() {
  $$('.x-tabs [data-o]').forEach((b) => b.setAttribute('aria-selected', b.dataset.o === st.o));
  $('.x-strip').classList.toggle('sale', st.o !== 'rent');
  $('#f-d').textContent = st.from ? `${fmtDay(st.from)} ← ${fmtDay(st.to)}` : 'اختر تواريخك';
  $('#f-g').textContent = guestsW(st.g);
  $('#x-go').textContent = st.o === 'rent' ? 'ابحث' : 'شاهد الشاليهات';
}

function sync() {
  const q = new URLSearchParams();
  if (st.o === 'sale') q.set('o', 'sale');
  if (st.from) { q.set('from', st.from); q.set('to', st.to); q.set('g', st.g); }
  history.replaceState(null, '', `lh.html${q.toString() ? `?${q}` : ''}`);
}

async function pickDates() {
  await calendarSheet({ id: null, max_guests: 10, code: '' }, {
    from: st.from, to: st.to, guests: st.g, villageName: v?.name || '',
    onDone: async (r) => { st.from = r.from; st.to = r.to; st.g = r.guests; sync(); drawSearch(); await loadBusy(); drawList(); $('#res').scrollIntoView({ behavior: 'smooth' }); },
  });
  $$('.sheet-top .sub').forEach((x) => { x.textContent = `${v?.name || ''} · اختر يوم الوصول ثم يوم المغادرة`; });
}

function drawList() {
  const pool = ALL.filter((c) => c.offer_type === st.o);
  const here = new Set(pool.map(roomsOf));
  $('#chips').innerHTML = pool.length > 2 ? ROOM_CH.filter(([k]) => k === 'all' || here.has(k)).map(([k, l]) => `<button type="button" data-r="${k}" aria-pressed="${String(st.rooms) === String(k)}">${l}</button>`).join('') : '';
  let list = pool.filter((c) => st.rooms === 'all' || roomsOf(c) === Number(st.rooms));
  const dated = st.o === 'rent' && st.from;
  if (dated) list = list.filter((c) => !busy.has(c.id) && (!c.max_guests || c.max_guests >= st.g));
  const key = st.o === 'rent' ? 'price_night' : 'price_total';
  list.sort((a, b) => (Number(a[key]) || 9e9) - (Number(b[key]) || 9e9));
  $('#res-k').textContent = dated ? `${fmtDay(st.from)} ← ${fmtDay(st.to)}` : st.o === 'sale' ? 'للتمليك' : 'الشاليهات';
  $('#res-h').textContent = st.o === 'sale' ? 'شاليهات للتمليك' : dated ? `${num(list.length)} ${list.length === 1 ? 'شاليه متاح' : list.length === 2 ? 'شاليهان متاحان' : 'شاليهات متاحة'}` : 'اختر إقامتك';
  const L = $('#list');
  if (!list.length) {
    L.innerHTML = `<div class="x-empty"><b>${dated ? 'لا توجد شاليهات متاحة في هذه التواريخ' : 'لا توجد شاليهات حاليًا'}</b><small>${dated ? 'جرّب تواريخ أخرى، أو تواصل معنا لنساعدك.' : 'تواصل معنا لنساعدك.'}</small>${dated ? '<button type="button" class="x-btn" data-cal>تغيير التواريخ</button>' : ''}</div>`;
    return;
  }
  L.innerHTML = list.map((c) => card(c, dated)).join('');
}

function drawVillage() {
  if (!v) return;
  const pts = String(v.description || '').split(/\n+|(?<=\.)\s+/).map((x) => x.trim()).filter(Boolean).slice(0, 3);
  $('#vil').innerHTML = `<div class="x-head"><p class="x-k dark">${esc(v.tagline || 'القرية')}</p><h2>عن ${esc(v.name)}</h2><hr></div>
    ${pts.length ? `<ul class="x-pts">${pts.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
    <div class="x-acts">
      ${v.map_url ? `<a class="x-btn" href="${esc(v.map_url)}" target="_blank" rel="noopener">الموقع على الخريطة</a>` : ''}
      <a class="x-btn line" href="village.html?v=${v.id}">تفاصيل القرية</a>
    </div>
    ${s.whatsapp ? `<a class="x-other" href="${esc(waLink(s, 'مرحبًا، أبحث عن شاليه في قرية أخرى في راس سدر'))}" target="_blank" rel="noopener"><span><b>تبحث في قرية أخرى؟</b><small>نساعدك في الإيجار والتمليك في قرى راس سدر كلها.</small></span><em>تواصل معنا</em></a>` : ''}`;
  $('#vil').hidden = false;
}

document.addEventListener('click', (e) => {
  const t = e.target.closest('.x-tabs [data-o]');
  if (t) { st.o = t.dataset.o; st.rooms = 'all'; sync(); drawSearch(); drawList(); return; }
  const r = e.target.closest('[data-r]');
  if (r) { st.rooms = r.dataset.r === 'all' ? 'all' : Number(r.dataset.r); drawList(); return; }
  if (e.target.closest('[data-cal]')) { pickDates(); return; }
  if (e.target.closest('#x-go')) {
    if (st.o === 'rent' && !st.from) { pickDates(); return; }
    $('#res').scrollIntoView({ behavior: 'smooth' });
  }
});

wireCards($('#list'));
drawSearch();
await loadBusy();
drawList();
drawVillage();

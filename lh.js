import { sb, img, esc, num, money, icon, waLink, FOCUS } from './lib.js?v=23';
import { $, $$, params, bar, footer, calendarSheet, fmtRange, nightsBetween, stayPrice, wireCards } from './ui.js?v=26';

const s = await bar();
footer(s);
if (s.hero_image) $('#hero-bg').src = img(s.hero_image);

const p = params();
const F = FOCUS() || '8f4519ca-b17a-41e9-abd7-86f532bf448f';
const st = { o: p.o === 'sale' ? 'sale' : 'rent', from: p.from || '', to: p.to || '', g: Number(p.g) || 2, rooms: 'all' };

const [{ data: v }, { data: cs }] = await Promise.all([
  sb.from('villages').select('id, name, tagline, description, map_url').eq('id', F).maybeSingle(),
  sb.from('chalets').select('*, chalet_features(features(name, icon, sort_order))').eq('village_id', F).eq('is_visible', true),
]);
const ALL = cs || [];
if (v) { $('#h').textContent = `إقامتك في ${v.name}`; document.title = `${v.name} | عقار مُحارب`; }

const nightsWord = (n) => (n === 1 ? 'ليلة' : n === 2 ? 'ليلتان' : n < 11 ? `${num(n)} ليالٍ` : `${num(n)} ليلة`);
const guestsWord = (n) => (n === 1 ? 'ضيف' : n === 2 ? 'ضيفان' : n < 11 ? `${num(n)} ضيوف` : `${num(n)} ضيفًا`);
const roomsW = (r) => (r === 0 ? 'استوديو' : r === 1 ? 'غرفة نوم' : r === 2 ? 'غرفتا نوم' : r != null ? `${num(r)} غرف نوم` : '');
const bathW = (b) => (!b ? '' : b === 1 ? 'حمام' : b === 2 ? 'حمامان' : `${num(b)} حمامات`);
const nameOf = (c) => (c.title && c.title.trim()) || (c.rooms === 0 ? 'استوديو' : `شاليه ${roomsW(c.rooms)}`.replace(' نوم', ''));
const chev = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
function lxCard(c, dated) {
  const ps = [c.cover_image, ...(c.gallery || [])].filter(Boolean).filter((x, i, a) => a.indexOf(x) === i).slice(0, 8);
  const q = dated ? `&from=${st.from}&to=${st.to}&g=${st.g}` : '';
  const href = `chalet.html?id=${c.id}${q}`;
  const specs = [c.max_guests ? guestsWord(c.max_guests) : '', roomsW(c.rooms), bathW(c.bathrooms)].filter(Boolean).join(' · ');
  let price;
  if (c.offer_type === 'sale') price = `<b>${money(c.price_total)}</b><span>${c.installment_period ? `تقسيط ${esc(c.installment_period)}` : 'السعر الإجمالي'}</span>`;
  else if (dated) { const pr = stayPrice(c, st.from, st.to); price = `<b>${money(pr.total)}</b><span>لـ ${nightsWord(pr.nights)}</span>`; }
  else price = `<b>${money(c.price_night)}</b><span>/ الليلة</span>`;
  return `<article class="rcard lx-card">
    <div class="media">
      <div class="mslides" dir="ltr">${(ps.length ? ps : ['']).map((u) => `<img src="${esc(img(u))}" alt="" loading="lazy" draggable="false">`).join('')}</div>
      ${ps.length > 1 ? `<button class="marr prev" type="button" data-mv="-1" aria-label="الصورة السابقة">${chev('M15 6l-6 6 6 6')}</button><button class="marr next" type="button" data-mv="1" aria-label="الصورة التالية">${chev('M9 6l6 6-6 6')}</button><div class="mdots">${ps.map((_, i) => `<i${i ? '' : ' class="on"'}></i>`).join('')}</div>` : ''}
    </div>
    <a class="lx-info" href="${href}">
      <small>${esc(v?.name || '')}، راس سدر${c.view ? ` · إطلالة ${esc(c.view)}` : ''}</small>
      <h3>${esc(nameOf(c))}</h3>
      ${specs ? `<p>${specs}</p>` : ''}
      <div class="lx-price">${price}</div>
    </a>
  </article>`;
}
const roomsOf = (c) => (c.rooms >= 3 ? 3 : Number(c.rooms) || 0);
const ROOM_CH = [['all', 'الكل'], [0, 'استوديو'], [1, 'غرفة'], [2, 'غرفتان'], [3, '٣ غرف فأكثر']];

let busy = new Set();
async function loadBusy() {
  busy = new Set();
  if (!st.from || !st.to) return;
  const { data } = await sb.from('blocked_dates').select('chalet_id').in('chalet_id', ALL.map((c) => c.id)).gte('day', st.from).lt('day', st.to);
  (data || []).forEach((r) => busy.add(r.chalet_id));
}

function drawSearch() {
  $$('.lx-tabs [data-o]').forEach((b) => b.setAttribute('aria-selected', b.dataset.o === st.o));
  const w = $('#lh-when');
  w.hidden = st.o !== 'rent';
  w.innerHTML = st.from
    ? `<small>تواريخ الإقامة</small><b>${fmtRange(st.from, st.to)}</b><em>${nightsWord(nightsBetween(st.from, st.to))} · ${guestsWord(st.g)}</em>`
    : `<small>تواريخ الإقامة</small><b>الوصول — المغادرة</b><em>وعدد الضيوف</em>`;
  $('#lh-go').textContent = 'ابحث';
}

async function pickDates() {
  await calendarSheet({ id: null, max_guests: 10, code: '' }, {
    from: st.from, to: st.to, guests: st.g, villageName: v?.name || '',
    onDone: async (r) => { st.from = r.from; st.to = r.to; st.g = r.guests; sync(); drawSearch(); await loadBusy(); drawList(); $('#res').scrollIntoView({ behavior: 'smooth' }); },
  });
  $$('.sheet-top .sub').forEach((x) => { x.textContent = `${v?.name || ''} · اختر يوم الوصول ثم يوم المغادرة`; });
}

function sync() {
  const q = new URLSearchParams();
  if (st.o === 'sale') q.set('o', 'sale');
  if (st.from) { q.set('from', st.from); q.set('to', st.to); q.set('g', st.g); }
  history.replaceState(null, '', `lh.html${q.toString() ? `?${q}` : ''}`);
}

function drawList() {
  const pool = ALL.filter((c) => c.offer_type === st.o);
  const roomsHere = new Set(pool.map(roomsOf));
  $('#chips').innerHTML = pool.length > 1 ? ROOM_CH.filter(([k]) => k === 'all' || roomsHere.has(k)).map(([k, l]) => `<button type="button" data-r="${k}" aria-pressed="${String(st.rooms) === String(k)}">${l}</button>`).join('') : '';
  let list = pool.filter((c) => st.rooms === 'all' || roomsOf(c) === Number(st.rooms));
  const dated = st.o === 'rent' && st.from;
  if (dated) list = list.filter((c) => !busy.has(c.id) && (!c.max_guests || c.max_guests >= st.g));
  list.sort((a, b) => (st.o === 'rent' ? (Number(a.price_night) || 9e9) - (Number(b.price_night) || 9e9) : (Number(a.price_total) || 9e9) - (Number(b.price_total) || 9e9)));
  $('#res-k').textContent = dated ? fmtRange(st.from, st.to) : st.o === 'sale' ? 'للبيع' : 'للإيجار';
  $('#res-h').textContent = st.o === 'sale' ? 'شاليهات للبيع' : dated ? 'المتاح في تواريخك' : 'الشاليهات';
  $('#res-n').textContent = list.length ? `${num(list.length)} ${list.length > 10 ? 'شاليه' : list.length > 2 ? 'شاليهات' : list.length === 2 ? 'شاليهان' : 'شاليه'}` : '';
  const L = $('#list');
  if (!list.length) {
    L.innerHTML = `<div class="lx-empty"><b>${dated ? 'لا توجد شاليهات متاحة في هذه التواريخ' : 'لا توجد شاليهات حاليًا'}</b><small>${dated ? 'جرّب تواريخ أخرى، أو تواصل معنا لنساعدك.' : 'تواصل معنا عبر واتساب.'}</small>${dated ? '<button type="button" class="lx-btn" data-redate>تغيير التواريخ</button>' : ''}</div>`;
    return;
  }
  L.innerHTML = list.map((c) => lxCard(c, dated)).join('');
}

function drawVillage() {
  if (!v) return;
  const pts = String(v.description || '').split(/\n+|(?<=\.)\s+/).map((x) => x.trim()).filter(Boolean).slice(0, 3);
  $('#vil').innerHTML = `<div class="lx-head"><div><p class="lx-eyebrow dark">${esc(v.tagline || 'القرية')}</p><h2>عن ${esc(v.name)}</h2></div></div>
    <div class="lx-vil">
      ${pts.length ? `<ul>${pts.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
      <div class="lx-vacts">
        ${v.map_url ? `<a class="lx-btn" href="${esc(v.map_url)}" target="_blank" rel="noopener">الموقع على الخريطة</a>` : ''}
        <a class="lx-btn line" href="village.html?v=${v.id}">تفاصيل القرية</a>
      </div>
    </div>
    ${s.whatsapp ? `<a class="lx-other" href="${esc(waLink(s, 'مرحبًا، أبحث عن شاليه في قرية أخرى في راس سدر'))}" target="_blank" rel="noopener"><span><b>تبحث في قرية أخرى؟</b><small>نساعدك في البيع والشراء في قرى راس سدر كلها.</small></span><em>تواصل معنا</em></a>` : ''}`;
  $('#vil').hidden = false;
}

document.addEventListener('click', async (e) => {
  const t = e.target.closest('[data-o]');
  if (t && t.closest('.lx-tabs')) { st.o = t.dataset.o; st.rooms = 'all'; sync(); drawSearch(); drawList(); return; }
  const r = e.target.closest('[data-r]');
  if (r) { st.rooms = r.dataset.r === 'all' ? 'all' : Number(r.dataset.r); drawList(); return; }
  if (e.target.closest('#lh-when') || e.target.closest('[data-redate]')) { pickDates(); return; }
  if (e.target.closest('#lh-go')) {
    if (st.o === 'rent' && !st.from) { pickDates(); return; }
    $('#res').scrollIntoView({ behavior: 'smooth' });
  }
});

wireCards($('#list'));
drawSearch();
await loadBusy();
drawList();
drawVillage();

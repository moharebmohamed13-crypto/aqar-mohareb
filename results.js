import { sb, img, esc, num, money, icon, T } from './lib.js?v=19';
import { $, params, bar, footer, chaletPreview, calendarSheet, unitName, statusBadge, UNITS } from './ui.js?v=19';

const p = params();
const s = await bar({ back: `book.html?v=${p.v || ''}&o=${p.o || ''}&step=3`, title: 'النتائج' });
footer(s);
$('#edit').href = `book.html?v=${p.v || ''}&o=${p.o || ''}&step=1`;

let q = sb.from('chalets').select('*, villages(id, name, slug), chalet_features(features(name, icon, sort_order))');
if (p.v) q = q.eq('village_id', p.v);
if (p.o) q = q.eq('offer_type', p.o);
const maxR = Math.max(...UNITS.map((u) => Number(u.rooms)));
if (p.r !== undefined && p.r !== '') q = Number(p.r) >= maxR ? q.gte('rooms', maxR) : q.eq('rooms', Number(p.r));
const { data, error } = await q;
const list = $('#list');
let items = data || [];
// تقييم كل شاليه من آراء العملاء المتوافق عليها
const RATE = {};
if (items.length) {
  const { data: rr } = await sb.from('reviews').select('chalet_id, rating').eq('status', 'approved').in('chalet_id', items.map((x) => x.id));
  (rr || []).forEach((r) => { const o = RATE[r.chalet_id] || (RATE[r.chalet_id] = { s: 0, n: 0 }); o.s += r.rating; o.n += 1; });
}

const vName = items[0]?.villages?.name || '';
if (p.v && !vName) {
  const { data: v } = await sb.from('villages').select('name').eq('id', p.v).maybeSingle();
  if (v) $('#tags').dataset.v = v.name;
}
$('#tags').innerHTML = [vName || $('#tags').dataset.v, p.o === 'rent' ? 'إيجار' : p.o === 'sale' ? 'بيع' : '', p.r !== undefined && p.r !== '' ? unitName(p.r) : 'كل الأنواع']
  .filter(Boolean).map((t) => `<span class="tag">${esc(t)}</span>`).join('');

const priceOf = (c) => (c.offer_type === 'rent' ? c.price_night : c.price_total) ?? Infinity;
function draw() {
  const sort = $('#sort').value;
  const arr = [...items].sort((a, b) => {
    if (a.status !== b.status) return a.status === 'available' ? -1 : b.status === 'available' ? 1 : 0;
    if (sort === 'new') return new Date(b.created_at) - new Date(a.created_at);
    return sort === 'price' ? priceOf(a) - priceOf(b) : priceOf(b) - priceOf(a);
  });
  const n = arr.length;
  $('#count').textContent = error ? 'حصلت مشكلة' : n === 1 ? 'لقينا شاليه واحد مناسب ليك' : n === 2 ? 'لقينا شاليهين مناسبين ليك' : n > 2 && n < 11 ? `لقينا ${num(n)} شاليهات مناسبة ليك` : n ? `لقينا ${num(n)} شاليه مناسب ليك` : 'مفيش نتائج مطابقة';
  if (error) { list.innerHTML = '<div class="empty">حصلت مشكلة في التحميل، جرّب تعمل تحديث.</div>'; return; }
  if (!arr.length) { list.innerHTML = `<div class="empty">مفيش شاليهات بالمواصفات دي دلوقتي. <a href="book.html?v=${p.v || ''}&o=${p.o || ''}&step=3">غيّر نوع الوحدة</a></div>`; return; }
  list.innerHTML = arr.map((c) => {
    const feats = (c.chalet_features || []).map((x) => x.features).filter(Boolean).sort((a, b) => a.sort_order - b.sort_order).slice(0, 2);
    const rent = c.offer_type === 'rent';
    const can = c.status === 'available';
    return `<article class="rcard">
      <div class="media">
        ${(() => { const ps = [c.cover_image, ...(c.gallery || [])].filter(Boolean).filter((x, i, a) => a.indexOf(x) === i).slice(0, 8); return `<div class="mslides" dir="ltr">${(ps.length ? ps : ['']).map((u, i) => `<img src="${esc(img(u))}" alt="" loading="lazy" draggable="false"${i ? '' : ' fetchpriority="auto"'}>`).join('')}</div>${ps.length > 1 ? `<button class="marr prev" type="button" data-mv="-1" aria-label="الصورة اللي قبلها"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 6l-6 6 6 6"/></svg></button><button class="marr next" type="button" data-mv="1" aria-label="الصورة اللي بعدها"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg></button><div class="mdots">${ps.map((_, i) => `<i${i ? '' : ' class="on"'}></i>`).join('')}</div>` : ''}`; })()}
        <button class="peek" type="button" data-peek="${c.id}" aria-label="معاينة شاليه ${esc(c.code)}">${icon('eye')}معاينة</button>
      </div>
      <div class="info">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:6px"><span class="code">${esc(c.code)}</span>${statusBadge(c.status)}</div>
        <span class="ttl">${esc(c.title)}</span>
        ${RATE[c.id] ? `<span style="font-size:12px;color:#8A6D35;font-weight:600">★ ${num((RATE[c.id].s / RATE[c.id].n).toFixed(1))} <span style="color:var(--muted);font-weight:400">(${num(RATE[c.id].n)})</span></span>` : ''}
        <span class="sub">${esc(c.villages?.name || '')}${c.floor ? ` · ${esc(c.floor)}` : ''}</span>
        <div class="specs">
          <span>${icon('bed')}${c.rooms === 0 ? 'استوديو' : `${num(c.rooms ?? 0)} غرف`}</span>
          ${c.bathrooms != null ? `<span>${icon('bath')}${num(c.bathrooms)}</span>` : ''}
          ${c.max_guests ? `<span>${icon('users')}${num(c.max_guests)}</span>` : ''}
        </div>
        ${feats.length || c.view ? `<div class="mini-tags">${c.view ? `<span>فيو ${esc(c.view)}</span>` : ''}${feats.map((f) => `<span>${esc(f.name)}</span>`).join('')}</div>` : ''}
        <div class="bottom">
          <div class="price">${rent ? `<b>${money(c.price_night)}</b><small>/ الليلة</small>` : `<b>${money(c.price_total)}</b><small>${c.installment_period ? `تقسيط ${esc(c.installment_period)}` : 'السعر الإجمالي'}</small>`}</div>
          ${rent ? '' : `<a class="btn btn-soft btn-sm" href="chalet.html?id=${c.id}">التفاصيل</a>`}
        </div>
      </div>
    </article>`;
  }).join('');
}
$('#sort').addEventListener('change', draw);
draw();

const openDates = (c) => calendarSheet(c, {
  villageName: c.villages?.name,
  onDone: ({ from, to, guests }) => { location.href = `chalet.html?id=${c.id}&from=${from}&to=${to}&g=${guests}`; },
});
// تقليب صور الكارت بالأسهم (والسحب بالصباع شغال لوحده)
list.addEventListener('click', (e) => {
  const mv = e.target.closest('[data-mv]');
  if (!mv) return;
  e.stopPropagation();
  const tr = mv.parentElement.querySelector('.mslides');
  const w = tr.clientWidth || 1;
  const n = tr.children.length;
  const i = Math.round(tr.scrollLeft / w);
  const k = Math.min(n - 1, Math.max(0, i + Number(mv.dataset.mv)));
  tr.scrollTo({ left: k * w, behavior: 'smooth' });
}, true);
list.addEventListener('scroll', (e) => {
  const tr = e.target;
  if (!tr.classList || !tr.classList.contains('mslides')) return;
  const i = Math.round(tr.scrollLeft / (tr.clientWidth || 1));
  tr.parentElement.querySelectorAll('.mdots i').forEach((d, j) => d.classList.toggle('on', j === i));
}, true);
list.addEventListener('click', (e) => {
  const peek = e.target.closest('[data-peek]');
  const dates = e.target.closest('[data-dates]');
  const id = peek?.dataset.peek || dates?.dataset.dates;
  const c = items.find((x) => x.id === id);
  if (!c) return;
  if (peek) { location.href = `chalet.html?id=${c.id}`; return; }
  if (dates) openDates(c);
});

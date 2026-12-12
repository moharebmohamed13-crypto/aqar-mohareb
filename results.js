import { sb, esc, num } from './lib.js?v=28';
import { $, params, bar, footer, unitName, UNITS, chaletCardHtml, wireCards } from './ui.js?v=37';

const p = params();
const s = await bar({ back: `book.html?v=${p.v || ''}&o=${p.o || ''}&step=3`, title: 'النتائج' });
footer(s);
$('#edit').href = `book.html?v=${p.v || ''}&o=${p.o || ''}&step=1`;

let q = sb.from('chalets').select('*, villages(id, name, slug), chalet_features(features(name, icon, sort_order))');
if (p.v) q = q.eq('village_id', p.v);
// النتايج دايمًا نوع واحد (إيجار أو تمليك) علشان العدد يطابق باقي الصفحات
if (p.o !== 'sale') p.o = 'rent';
q = q.eq('offer_type', p.o).eq('is_visible', true);
const maxR = Math.max(...UNITS.map((u) => Number(u.rooms)));
if (p.r !== undefined && p.r !== '' && !/^\d+$/.test(p.r)) delete p.r;
if (p.r !== undefined && p.r !== '') q = Number(p.r) >= maxR ? q.or(`rooms.gte.${maxR},is_villa.eq.true`) : q.eq('rooms', Number(p.r));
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
  const w = p.o === 'sale' ? 'للتمليك' : 'للإيجار';
  $('#count').textContent = error ? 'حصلت مشكلة' : n === 1 ? `لقينا شاليه واحد ${w}` : n === 2 ? `لقينا شاليهين ${w}` : n > 2 && n < 11 ? `لقينا ${num(n)} شاليهات ${w}` : n ? `لقينا ${num(n)} شاليه ${w}` : 'مفيش نتائج مطابقة';
  if (error) { list.innerHTML = '<div class="empty">حصلت مشكلة في التحميل، جرّب تعمل تحديث.</div>'; return; }
  if (!arr.length) { list.innerHTML = `<div class="empty">مفيش شاليهات بالمواصفات دي دلوقتي. <a href="book.html?v=${p.v || ''}&o=${p.o || ''}&step=3">غيّر نوع الوحدة</a></div>`; return; }
  list.innerHTML = arr.map((c) => chaletCardHtml(c, { rate: RATE[c.id] })).join('');
}
$('#sort').addEventListener('change', draw);
draw();

wireCards(list);

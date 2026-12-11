// صفحة صاحب الشاليه: يقفل ويفتح الأيام اللي أجّرها بنفسه (من لينك سري، من غير حساب)
import { sb, esc, num } from './lib.js?v=27';

const app = document.getElementById('app');
const token = new URLSearchParams(location.search).get('k') || '';
const MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const LABEL = { owner: 'قفلته إنت', booked: 'محجوز', admin: 'مقفول', pending: 'طلب حجز' };
const t0 = new Date();
let view = new Date(t0.getFullYear(), t0.getMonth(), 1);
let info = null; let days = new Map(); let busy = false; let tab = 'days'; let pr = null;

const bad = () => { app.innerHTML = '<p class="ow-msg">اللينك ده مش شغال. كلّم مُحارب يبعتلك اللينك الجديد.</p>'; };
if (token.length < 20) bad(); else load();

async function load() {
  const a = iso(view); const b = iso(new Date(view.getFullYear(), view.getMonth() + 1, 0));
  const { data, error } = await sb.rpc('owner_calendar', { p_token: token, p_from: a, p_to: b });
  if (error) return bad();
  info = data; days = new Map((data.days || []).map((x) => [x.d, x.s]));
  draw();
}

function draw() {
  const today = iso(new Date());
  const offset = (view.getDay() + 1) % 7;
  const n = new Date(view.getFullYear(), view.getMonth() + 1, 0).getDate();
  let cells = ['سبت', 'أحد', 'إتنين', 'تلات', 'أربع', 'خميس', 'جمعة'].map((w) => `<span class="ow-wd">${w}</span>`).join('');
  for (let i = 0; i < offset; i++) cells += '<span></span>';
  for (let d = 1; d <= n; d++) {
    const k = iso(new Date(view.getFullYear(), view.getMonth(), d));
    const s = days.get(k) || 'free'; const past = k < today;
    const can = !past && (s === 'free' || s === 'owner');
    cells += `<button type="button" class="ow-d ${s}${past ? ' past' : ''}" data-day="${k}" ${can ? '' : 'disabled'} aria-label="${num(d)} ${MONTHS[view.getMonth()]}${LABEL[s] ? `، ${LABEL[s]}` : ''}"><b>${num(d)}</b>${LABEL[s] ? `<small>${LABEL[s]}</small>` : ''}</button>`;
  }
  const isFirst = view.getFullYear() === t0.getFullYear() && view.getMonth() === t0.getMonth();
  app.innerHTML = `
    ${head()}
    ${tabs()}
    <p class="ow-sub">اضغط على اليوم اللي أجّرته عشان يتقفل على الموقع، واضغط تاني عشان تفتحه.</p>
    <div class="ow-card">
      <div class="ow-nav">
        <button type="button" data-m="-1" ${isFirst ? 'disabled' : ''} aria-label="الشهر اللي فات">›</button>
        <b>${MONTHS[view.getMonth()]} ${num(view.getFullYear())}</b>
        <button type="button" data-m="1" aria-label="الشهر الجاي">‹</button>
      </div>
      <div class="ow-grid">${cells}</div>
      <div class="ow-legend"><span><i class="owner"></i>قفلته إنت</span><span><i class="booked"></i>محجوز عن طريق مُحارب</span><span><i class="pending"></i>طلب حجز</span></div>
    </div>
    <p class="ow-note">الأيام المحجوزة عن طريق مُحارب مش بتتفتح من هنا. لو في أي تغيير كلّمه.</p>`;
}

app.addEventListener('click', async (e) => {
  const m = e.target.closest('[data-m]');
  if (m && !m.disabled) { view = new Date(view.getFullYear(), view.getMonth() + Number(m.dataset.m), 1); return load(); }
  const c = e.target.closest('[data-day]');
  if (!c || c.disabled || busy) return;
  busy = true; c.classList.add('busy');
  const { data, error } = await sb.rpc('owner_toggle', { p_token: token, p_day: c.dataset.day });
  busy = false;
  if (error) { c.classList.remove('busy'); return load(); }
  if (data === 'closed') days.set(c.dataset.day, 'owner'); else days.delete(c.dataset.day);
  draw();
});

const tabs = () => `<div class="ow-tabs" role="tablist"><button type="button" role="tab" data-tab="days" aria-selected="${tab === 'days'}">الأيام</button><button type="button" role="tab" data-tab="prices" aria-selected="${tab === 'prices'}">الأسعار</button></div>`;
const fmt = (d) => { const [y, m, dd] = d.split('-').map(Number); return `${num(dd)} ${MONTHS[m - 1]}`; };
const field = (n, label, v, hint = '') => `<label class="ow-f"><span>${label}</span><input type="number" inputmode="numeric" min="100" step="50" name="${n}" value="${v ?? ''}" placeholder="مثال: 2500"><em>جنيه</em>${hint ? `<small>${hint}</small>` : ''}</label>`;

async function loadPrices() {
  const { data, error } = await sb.rpc('owner_prices', { p_token: token });
  if (error) return bad();
  pr = data; drawPrices();
}
function drawPrices() {
  const today = iso(new Date());
  app.innerHTML = `
    ${head()}
    ${tabs()}
    <p class="ow-sub">اكتب السعر اللي عايزه يوصلك. مُحارب هيراجعه وينزله على الموقع.</p>
    ${pr.pending ? '<p class="ow-wait">أسعارك الجديدة اتبعتت ومستنية موافقة مُحارب.</p>' : ''}
    <form class="ow-card ow-form" id="pf">
      ${field('night', 'الليلة العادية', pr.night)}
      ${field('weekend', 'ليلة الخميس والجمعة', pr.weekend)}
      ${field('week', 'الأسبوع كامل', pr.week, 'اختياري')}
      <button class="ow-btn" type="submit">حفظ الأسعار</button>
    </form>
    <h2 class="ow-h2">عروض على أيام معينة</h2>
    <p class="ow-sub">مثلًا: من ٢٠ لـ ٢٥ يناير الليلة بسعر أقل. السعر ده بيغلب على السعر العادي في الأيام دي.</p>
    ${(pr.offers || []).length ? `<div class="ow-offers">${pr.offers.map((o) => `<div class="ow-offer"><div><b>${fmt(o.from)} – ${fmt(o.to)}</b><span>${num(o.price)} جنيه الليلة</span><small>${o.status === 'approved' ? (o.promote ? 'شغال، وظاهر في الشاليهات المختارة' : 'شغال على الموقع') : 'مستني موافقة مُحارب'}</small></div><button type="button" data-del="${o.id}" aria-label="امسح العرض">مسح</button></div>`).join('')}</div>` : ''}
    <form class="ow-card ow-form" id="of">
      <div class="ow-row"><label class="ow-f"><span>من يوم</span><input type="date" name="from" min="${today}" required></label><label class="ow-f"><span>لحد يوم</span><input type="date" name="to" min="${today}" required></label></div>
      ${field('price', 'سعر الليلة في العرض', '')}
      <label class="ow-check"><input type="checkbox" name="notify" checked><span><b>ابعت العرض لمُحارب</b><small>هيوصله رسالة بالعرض، وبعد موافقته الشاليه يظهر في الشاليهات المختارة على الموقع.</small></span></label>
      <button class="ow-btn" type="submit">أضف العرض</button>
    </form>`;
}
const toast = (m) => { const n = document.createElement('div'); n.className = 'ow-toast'; n.textContent = m; document.body.append(n); setTimeout(() => n.remove(), 2600); };

app.addEventListener('click', async (e) => {
  const tb = e.target.closest('[data-tab]');
  if (tb) { tab = tb.dataset.tab; return tab === 'days' ? draw() : loadPrices(); }
  const del = e.target.closest('[data-del]');
  if (del) { if (!confirm('تمسح العرض ده؟')) return; await sb.rpc('owner_delete_offer', { p_token: token, p_id: Number(del.dataset.del) }); toast('العرض اتمسح'); return loadPrices(); }
}, true);

app.addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = new FormData(e.target); const n = (k) => (f.get(k) ? Number(f.get(k)) : null);
  const btn = e.target.querySelector('button'); btn.disabled = true;
  if (e.target.id === 'pf') {
    if (!n('night') || n('night') < 100) { btn.disabled = false; return toast('اكتب سعر الليلة العادية'); }
    const { error } = await sb.rpc('owner_set_prices', { p_token: token, p_night: n('night'), p_weekend: n('weekend'), p_week: n('week') });
    toast(error ? 'في مشكلة، جرب تاني' : 'اتبعت لمُحارب للموافقة');
  } else {
    if (!f.get('from') || !f.get('to') || f.get('to') < f.get('from')) { btn.disabled = false; return toast('اختار الأيام صح'); }
    if (!n('price') || n('price') < 100) { btn.disabled = false; return toast('اكتب سعر الليلة'); }
    const { error } = await sb.rpc('owner_add_offer', { p_token: token, p_from: f.get('from'), p_to: f.get('to'), p_price: n('price'), p_notify: !!f.get('notify') });
    toast(error ? 'في مشكلة، جرب تاني' : f.get('notify') ? 'العرض اتبعت لمُحارب' : 'العرض اتضاف ومستني موافقة مُحارب');
  }
  loadPrices();
});

function head() { return `${info.owner ? `<p class="ow-hi">أهلًا ${info.otitle ? `${esc(info.otitle)} ` : ''}${esc(info.owner)}</p>` : ''}<h1 class="ow-h">${esc(info.title)}</h1><p class="ow-code">شاليه رقم ${esc(info.code)}</p>`; }

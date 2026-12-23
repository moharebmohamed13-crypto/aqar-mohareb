// صفحة صاحب الشاليه: يقفل ويفتح الأيام اللي أجّرها بنفسه (من لينك سري، من غير حساب)
import { sb, esc, num } from './lib.js?v=35';

const app = document.getElementById('app');
const token = new URLSearchParams(location.search).get('k') || '';
const MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const LABEL = { owner: 'قفلته إنت', booked: 'محجوز', admin: 'مقفول', pending: 'طلب حجز' };
const t0 = new Date();
const MN = 6; // عدد الشهور اللي بتظهر
let info = null; let days = new Map(); let busy = false; let tab = 'days'; let pr = null;
let sa = null; let sb2 = null; // أول وآخر يوم في الاختيار

const bad = () => { app.innerHTML = '<p class="ow-msg">اللينك ده مش شغال. كلّم مُحارب يبعتلك اللينك الجديد.</p><p class="ow-msg"><a class="ow-wa" href="https://wa.me/201271064555?text=' + encodeURIComponent('أهلًا، لينك أيام الشاليه مش شغال معايا، ممكن تبعتلي اللينك الجديد؟') + '" target="_blank" rel="noopener">كلّم مُحارب على واتساب</a></p>'; };
if (token.length < 20) bad(); else load();

async function load() {
  const a = iso(new Date(t0.getFullYear(), t0.getMonth(), 1)); const b = iso(new Date(t0.getFullYear(), t0.getMonth() + MN, 0));
  const { data, error } = await sb.rpc('owner_calendar', { p_token: token, p_from: a, p_to: b });
  if (error) return bad();
  info = data; days = new Map((data.days || []).map((x) => [x.d, x.s]));
  draw();
}

const fmt = (d) => { const [y, m, dd] = d.split('-').map(Number); return `${num(dd)} ${MONTHS[m - 1]}`; };
const span = () => { if (!sa) return []; const out = []; const e = sb2 || sa; const [y0, m0, d0] = sa.split('-').map(Number); for (let d = new Date(y0, m0 - 1, d0); iso(d) <= e; d.setDate(d.getDate() + 1)) out.push(iso(d)); return out; };

function month(y, m, today) {
  const first = new Date(y, m, 1); const n = new Date(y, m + 1, 0).getDate();
  let g = ''; for (let i = 0; i < (first.getDay() + 1) % 7; i++) g += '<i class="ab-e"></i>';
  const e = sb2 || sa;
  for (let d = 1; d <= n; d++) {
    const k = iso(new Date(y, m, d)); const s = days.get(k) || 'free'; const past = k < today;
    const lock = s === 'booked' || s === 'admin';
    let cls = `ab-d ow-${s}${past ? ' past' : ''}`;
    if (sa && k === sa) cls += ' start'; if (sa && k === e) cls += ' end';
    if (sa && sb2 && sb2 !== sa) { if (k > sa && k < sb2) cls += ' in'; if (k === sa || k === sb2) cls += ' range'; }
    g += `<button type="button" class="${cls}" data-day="${k}" ${past || lock ? 'disabled' : ''} aria-label="${num(d)} ${MONTHS[m]}${LABEL[s] ? `، ${LABEL[s]}` : ''}"><span>${num(d)}</span></button>`;
  }
  return `<div class="ab-m"><h3>${MONTHS[m]} ${String(y).replace(/\d/g, (c) => '٠١٢٣٤٥٦٧٨٩'[c])}</h3><div class="ab-g">${g}</div></div>`;
}

function draw() {
  const today = iso(new Date());
  let ms = ''; for (let i = 0; i < MN; i++) { const d = new Date(t0.getFullYear(), t0.getMonth() + i, 1); ms += month(d.getFullYear(), d.getMonth(), today); }
  const keep = document.querySelector('.ow-cal')?.scrollTop || 0;
  app.innerHTML = `
    ${head()}
    ${tabs()}
    <p class="ow-sub">اختار أول يوم وآخر يوم، وبعدين اقفلهم أو افتحهم.</p>
    <div class="ow-card ow-calcard">
      <div class="ab-wd">${['سبت', 'أحد', 'إتنين', 'تلات', 'أربع', 'خميس', 'جمعة'].map((w) => `<span>${w}</span>`).join('')}</div>
      <div class="ow-cal">${ms}</div>
      ${foot()}
    </div>
    <div class="ow-legend"><span><i class="owner"></i>قفلته إنت</span><span><i class="booked"></i>محجوز عن طريق مُحارب</span><span><i class="pending"></i>طلب حجز</span></div>
    <p class="ow-note">الأيام المحجوزة عن طريق مُحارب مش بتتفتح من هنا. لو في أي تغيير كلّمه.</p>`;
  const c = document.querySelector('.ow-cal'); if (c) c.scrollTop = keep;
}

function foot() {
  const list = span().filter((k) => k >= iso(new Date()));
  const free = list.filter((k) => !days.has(k) || days.get(k) === 'pending').length;
  const mine = list.filter((k) => days.get(k) === 'owner').length;
  const lbl = !sa ? 'اختار الأيام من التقويم' : `${fmt(sa)}${sb2 && sb2 !== sa ? ` – ${fmt(sb2)}` : ''}`;
  const sub = !sa ? '' : `${num(list.length)} ${list.length === 1 ? 'يوم' : list.length === 2 ? 'يومين' : list.length <= 10 ? 'أيام' : 'يوم'}`;
  return `<div class="ow-foot">
    <div class="ow-sel"><b>${lbl}</b>${sub ? `<small>${sub}</small>` : ''}${sa ? '<button type="button" class="ab-clear" data-clear>امسح</button>' : ''}</div>
    <div class="ow-acts"><button type="button" class="ow-btn" data-set="1" ${free && !busy ? '' : 'disabled'}>اقفل الأيام دي</button><button type="button" class="ow-btn ow-ghost" data-set="0" ${mine && !busy ? '' : 'disabled'}>افتحها</button></div>
  </div>`;
}

app.addEventListener('click', async (e) => {
  if (e.target.closest('[data-clear]')) { sa = sb2 = null; return draw(); }
  const st = e.target.closest('[data-set]');
  if (st && !st.disabled && sa) {
    busy = true; draw();
    const close = st.dataset.set === '1';
    const { error } = await sb.rpc('owner_set_range', { p_token: token, p_from: sa, p_to: sb2 || sa, p_close: close });
    busy = false;
    toast(error ? 'في مشكلة، جرب تاني' : close ? 'الأيام اتقفلت على الويب سايت' : 'الأيام اتفتحت على الويب سايت');
    if (!error) sa = sb2 = null;
    return load();
  }
  const c = e.target.closest('[data-day]');
  if (!c || c.disabled || busy) return;
  const k = c.dataset.day;
  if (!sa || (sb2 && sb2 !== sa)) { sa = k; sb2 = null; }
  else if (k === sa && !sb2) { sa = null; }
  else if (k < sa) { sb2 = sb2 || sa; sa = k; }
  else sb2 = k;
  draw();
});

const tabs = () => `<div class="ow-tabs" role="tablist"><button type="button" role="tab" data-tab="days" aria-selected="${tab === 'days'}">الأيام</button><button type="button" role="tab" data-tab="prices" aria-selected="${tab === 'prices'}">الأسعار</button></div>`;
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
    <p class="ow-sub">اكتب السعر اللي عايزه يوصلك. مُحارب هيراجعه وينزله على الويب سايت.</p>
    ${pr.pending ? '<p class="ow-wait">أسعارك الجديدة اتبعتت ومستنية موافقة مُحارب.</p>' : ''}
    <form class="ow-card ow-form" id="pf">
      ${field('night', 'الليلة العادية', pr.night)}
      ${field('weekend', 'ليلة الخميس والجمعة', pr.weekend)}
      ${field('week', 'الأسبوع كامل', pr.week, 'اختياري')}
      <button class="ow-btn" type="submit">حفظ الأسعار</button>
    </form>
    <h2 class="ow-h2">عروض على أيام معينة</h2>
    <p class="ow-sub">مثلًا: من ٢٠ لـ ٢٥ يناير الليلة بسعر أقل. السعر ده بيغلب على السعر العادي في الأيام دي.</p>
    ${(pr.offers || []).length ? `<div class="ow-offers">${pr.offers.map((o) => `<div class="ow-offer"><div><b>${fmt(o.from)} – ${fmt(o.to)}</b><span>${num(o.price)} جنيه الليلة</span><small>${o.status === 'approved' ? (o.promote ? 'شغال، وظاهر في الشاليهات المختارة' : 'شغال على الويب سايت') : 'مستني موافقة مُحارب'}</small></div><button type="button" data-del="${o.id}" aria-label="امسح العرض">مسح</button></div>`).join('')}</div>` : ''}
    <form class="ow-card ow-form" id="of">
      <div class="ow-row"><label class="ow-f"><span>من يوم</span><input type="date" name="from" min="${today}" required></label><label class="ow-f"><span>لحد يوم</span><input type="date" name="to" min="${today}" required></label></div>
      ${field('price', 'سعر الليلة في العرض', '')}
      <label class="ow-check"><input type="checkbox" name="notify" checked><span><b>ابعت العرض لمُحارب</b><small>هيوصله رسالة بالعرض، وبعد موافقته الشاليه يظهر في الشاليهات المختارة على الويب سايت.</small></span></label>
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

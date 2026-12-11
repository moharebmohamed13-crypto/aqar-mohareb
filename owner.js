// صفحة صاحب الشاليه: يقفل ويفتح الأيام اللي أجّرها بنفسه (من لينك سري، من غير حساب)
import { sb, esc, num } from './lib.js?v=26';

const app = document.getElementById('app');
const token = new URLSearchParams(location.search).get('k') || '';
const MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const LABEL = { owner: 'قفلته إنت', booked: 'محجوز', admin: 'مقفول', pending: 'طلب حجز' };
const t0 = new Date();
let view = new Date(t0.getFullYear(), t0.getMonth(), 1);
let info = null; let days = new Map(); let busy = false;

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
    <h1 class="ow-h">${esc(info.title)}</h1>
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

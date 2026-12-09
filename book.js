import { sb, img, esc, num, icon, getSettings, waLink } from './lib.js?v=19';
import { $, $$, params, bar, villagePreview, UNITS, arrowNext, calIcon } from './ui.js?v=20';

const p = params();
const st = { v: p.v || '', o: p.o || '', r: p.r ?? '', step: Number(p.step) || 1 };

const { data: villages } = await sb.from('villages')
  .select('id, name, slug, tagline, description, cover_image, gallery, village_features(features(name, icon, sort_order)), chalets(id, offer_type, rooms, price_night, status)')
  .eq('is_visible', true).order('sort_order').order('created_at');
const V = villages || [];
if (st.v && !V.some((x) => x.id === st.v)) { st.v = ''; st.step = 1; }
if (st.step > 1 && !st.v) st.step = 1;
if (st.step > 2 && !st.o) st.step = 2;

const body = $('#body');
const next = $('#next');

// شريط الاختيارات: كل اختيار بيظهر فوق بعلامة صح، والدوس عليه يرجّع للخطوة دي
const unitLabel = (r) => (r === 'all' ? 'كل الأنواع' : (UNITS.find((u) => String(u.rooms) === String(r)) || {}).name || '');
function drawBar() {
  const v = V.find((x) => x.id === st.v);
  const items = [
    { step: 1, done: st.step > 1 || !!st.v, label: v ? v.name : 'القرية' },
    { step: 2, done: st.step > 2 || (st.step === 2 && !!st.o), label: st.o ? (st.o === 'rent' ? 'إيجار' : 'بيع') : 'إيجار ولا بيع' },
    { step: 3, done: st.step === 3 && st.r !== '', label: st.r !== '' && st.step === 3 ? unitLabel(st.r) : 'نوع الوحدة' },
  ];
  const picked = items.filter((it) => it.done);
  $('#pickbar').hidden = !picked.length;
  $('#pickbar').innerHTML = picked.map((it) => {
    const tick = '<span class="tk" aria-hidden="true">✓</span>';
    return it.step !== st.step
      ? `<button type="button" class="pk done" data-go="${it.step}" aria-label="غيّر ${it.label}">${tick}${it.label}</button>`
      : `<span class="pk done">${tick}${it.label}</span>`;
  }).join('<span class="pk-sep" aria-hidden="true">‹</span>');
}
document.addEventListener('click', (e) => { const g = e.target.closest('[data-go]'); if (g) go(Number(g.dataset.go)); });

async function render() {
  const back = st.step === 1 ? 'index.html' : null;
  await bar({ back: back || '#', title: 'احجز شاليه', close: 'index.html' });
  const backBtn = $('#bar .bar-btn');
  if (st.step > 1) backBtn.addEventListener('click', (e) => { e.preventDefault(); go(st.step - 1); });

  drawBar();
  const village = V.find((x) => x.id === st.v);
  const t = $('#title');
  t.classList.remove('am-up'); void t.offsetWidth; t.classList.add('am-up');

  if (st.step === 1) {
    t.textContent = 'اختار القرية';
    const S = await getSettings();
    const withC = V.filter((v) => (v.chalets || []).length);
    const noC = V.filter((v) => !(v.chalets || []).length);
    const cnt = (n) => (n === 1 ? 'شاليه واحد' : n === 2 ? 'شاليهين' : n < 11 ? `${num(n)} شاليهات` : `${num(n)} شاليه`);
    body.innerHTML = `<div class="opts am-list" role="radiogroup" aria-label="القرية">${withC.map((v) => `
      <div class="opt-row">
        <button type="button" class="opt" role="radio" aria-checked="${v.id === st.v}" data-v="${v.id}">
          <img src="${esc(img(v.cover_image))}" alt="">
          <span class="t"><b>${esc(v.name)}</b><small>${cnt(v.chalets.length)}</small></span>
          <span class="radio"></span>
        </button>
        <a class="eye-btn" href="village.html?v=${encodeURIComponent(v.slug || v.id)}" aria-label="شوف قرية ${esc(v.name)}">${icon('eye')}شوف القرية</a>
      </div>`).join('') || '<div class="empty">لسه مفيش قرى.</div>'}</div>
      ${noC.length ? `<h2 class="h3" style="margin:22px 0 4px">قرى تانية في راس سدر</h2>
      <p class="sub" style="margin:0 0 10px;font-size:13px">لسه مفيش شاليهات معروضة فيها على الموقع، اسألنا عن المتاح.</p>
      <div class="ask-list">${noC.map((v) => `<a class="ask-row" href="${waLink(S, `أهلًا، عايز أعرف الوحدات المتاحة في قرية ${v.name}`)}" target="_blank" rel="noopener"><span>${esc(v.name)}</span><small>${icon('whatsapp')} اسأل عن الوحدات</small></a>`).join('')}</div>` : ''}`;
    next.innerHTML = `التالي ${arrowNext()}`;
    next.disabled = !st.v;
  }

  if (st.step === 2) {
    t.textContent = 'هتأجّر ولا تشتري؟';
    const cs = village?.chalets || [];
    const nRent = cs.filter((c) => c.offer_type === 'rent').length;
    const nSale = cs.filter((c) => c.offer_type === 'sale').length;
    body.innerHTML = `<div class="big-opts am-list" role="radiogroup" aria-label="نوع العملية">
      <button type="button" class="opt big-opt" role="radio" aria-checked="${st.o === 'rent'}" data-o="rent">
        <span class="circle">${calIcon()}</span>
        <span><b>إيجار</b><small>شاليهات بالليلة أو بالأسبوع · ${num(nRent)} متاح</small></span>
        <span class="tick">${icon('check')}</span>
      </button>
      <button type="button" class="opt big-opt" role="radio" aria-checked="${st.o === 'sale'}" data-o="sale">
        <span class="circle">${icon('home')}</span>
        <span><b>بيع</b><small>وحدات للبيع كاش أو تقسيط · ${num(nSale)} متاح</small></span>
        <span class="tick">${icon('check')}</span>
      </button>
    </div>`;
    next.innerHTML = `التالي ${arrowNext()}`;
    next.disabled = !st.o;
  }

  if (st.step === 3) {
    t.textContent = 'نوع الوحدة إيه؟';
    const cs = (village?.chalets || []).filter((c) => c.offer_type === st.o);
    const count = (r) => cs.filter((c) => (r === 4 ? c.rooms >= 4 : c.rooms === r)).length;
    body.innerHTML = `<div class="opts am-list" role="radiogroup" aria-label="نوع الوحدة">
      <button type="button" class="opt" role="radio" aria-checked="${st.r === 'all'}" data-r="all">
        <span class="unit-badge">${icon('grid')}</span><span class="t"><b>كل الأنواع</b><small>${num(cs.length)} وحدة</small></span><span class="radio"></span>
      </button>
      ${UNITS.map((u) => `
      <button type="button" class="opt" role="radio" aria-checked="${String(st.r) === String(u.rooms)}" data-r="${u.rooms}">
        <span class="unit-badge">${u.n}</span><span class="t"><b>${u.name}</b><small>${u.guests} · ${count(u.rooms) ? `${num(count(u.rooms))} متاح` : 'مفيش دلوقتي'}</small></span><span class="radio"></span>
      </button>`).join('')}
    </div>`;
    next.innerHTML = `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg> اعرض النتائج`;
    next.disabled = st.r === '';
  }
}

function go(step) {
  st.step = step;
  const q = new URLSearchParams({ step: String(step) });
  if (st.v) q.set('v', st.v);
  if (st.o) q.set('o', st.o);
  if (st.r !== '') q.set('r', st.r);
  history.replaceState(null, '', `book.html?${q}`);
  render();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

body.addEventListener('click', (e) => {
  const peek = e.target.closest('[data-peek]');
  if (peek) {
    const v = V.find((x) => x.id === peek.dataset.peek);
    villagePreview(v, { onChoose: () => { st.v = v.id; go(2); } });
    return;
  }
  const b = e.target.closest('.opt');
  if (!b) return;
  if (b.dataset.v) { if (st.v !== b.dataset.v) { st.o = ''; st.r = ''; } st.v = b.dataset.v; }
  if (b.dataset.o) { if (st.o !== b.dataset.o) st.r = ''; st.o = b.dataset.o; }
  if (b.dataset.r) st.r = b.dataset.r;
  $$('.opt', body).forEach((x) => x.setAttribute('aria-checked', x === b));
  next.disabled = false;
  drawBar();
});

next.addEventListener('click', () => {
  if (st.step < 3) return go(st.step + 1);
  const q = new URLSearchParams({ v: st.v, o: st.o });
  if (st.r !== 'all') q.set('r', st.r);
  location.href = `results.html?${q}`;
});

render();

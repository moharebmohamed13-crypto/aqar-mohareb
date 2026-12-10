import { sb, img, esc, num, icon, money, getSettings, waLink } from './lib.js?v=21';
import { $, $$, params, bar, UNITS, arrowNext, calIcon, villageCardsHtml, sortVillages, soonSheet, chaletsCount } from './ui.js?v=22';

const p = params();
const st = { v: p.v || '', o: p.o || '', r: p.r ?? '', step: Number(p.step) || 1 };

const { data: villages } = await sb.from('villages')
  .select('id, name, slug, tagline, description, cover_image, gallery, village_features(features(name, icon, sort_order)), chalets(id, offer_type, rooms, price_night, price_total, cover_image, status)')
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
    const sel = V.find((v) => v.id === st.v);
    body.innerHTML = `<a class="v-more" id="v-more" href="${sel ? `village.html?v=${encodeURIComponent(sel.slug || sel.id)}` : '#'}"${sel ? '' : ' hidden'}>${icon('eye')}<span>عن قرية ${esc(sel?.name || '')}</span></a>
      <div class="vg2 am-list" role="radiogroup" aria-label="القرية">${villageCardsHtml(sortVillages(V), { pick: true, selected: st.v }) || '<div class="empty">لسه مفيش قرى.</div>'}</div>`;
    next.innerHTML = `التالي ${arrowNext()}`;
    next.disabled = !st.v;
  }

  if (st.step === 2) {
    t.textContent = 'هتأجّر ولا تشتري؟';
    const cs = village?.chalets || [];
    const nRent = cs.filter((c) => c.offer_type === 'rent').length;
    const nSale = cs.filter((c) => c.offer_type === 'sale').length;
    const rentC = cs.filter((c) => c.offer_type === 'rent'), saleC = cs.filter((c) => c.offer_type === 'sale');
    const minOf = (arr, k) => { const v = arr.map((c) => Number(c[k])).filter((x) => x > 0); return v.length ? Math.min(...v) : 0; };
    const pic = (arr) => (arr.find((c) => c.status === 'available' && c.cover_image) || arr.find((c) => c.cover_image) || {}).cover_image || village?.cover_image;
    const card = (k, title, sub, price, arr) => `<button type="button" class="opt pcard tall" role="radio" aria-checked="${st.o === k}" data-o="${k}"${arr.length ? '' : ' disabled'}>
        <img src="${esc(img(pic(arr)))}" alt="" loading="lazy"><span class="pc-check">${icon('check')}</span>
        <span class="pc-txt"><b>${title}</b><small>${arr.length ? sub : 'مفيش شاليهات دلوقتي'}</small>${arr.length && price ? `<em>${price}</em>` : ''}</span>
      </button>`;
    body.innerHTML = `<div class="pcards am-list" role="radiogroup" aria-label="نوع العملية">
      ${card('rent', 'إيجار', `بالليلة أو بالأسبوع · ${chaletsCount(nRent)}`, minOf(rentC, 'price_night') ? `من ${money(minOf(rentC, 'price_night'))} / الليلة` : '', rentC)}
      ${card('sale', 'بيع', `كاش أو تقسيط · ${chaletsCount(nSale)}`, minOf(saleC, 'price_total') ? `من ${money(minOf(saleC, 'price_total'))}` : '', saleC)}
    </div>`;
    next.innerHTML = `التالي ${arrowNext()}`;
    next.disabled = !st.o;
  }

  if (st.step === 3) {
    t.textContent = 'نوع الوحدة إيه؟';
    const cs = (village?.chalets || []).filter((c) => c.offer_type === st.o);
    const count = (r) => cs.filter((c) => (r === 4 ? c.rooms >= 4 : c.rooms === r)).length;
    const ofR = (r) => cs.filter((c) => (r === 'all' ? true : r === 4 ? c.rooms >= 4 : c.rooms === r));
    const picR = (arr) => (arr.find((c) => c.status === 'available' && c.cover_image) || arr.find((c) => c.cover_image) || {}).cover_image || village?.cover_image;
    const fromR = (arr) => { const k = st.o === 'rent' ? 'price_night' : 'price_total'; const v = arr.map((c) => Number(c[k])).filter((x) => x > 0); return v.length ? `من ${money(Math.min(...v))}${st.o === 'rent' ? ' / الليلة' : ''}` : ''; };
    const ucard = (r, name, sub) => { const arr = ofR(r); return `<button type="button" class="opt pcard" role="radio" aria-checked="${String(st.r) === String(r)}" data-r="${r}">
        <img src="${esc(img(picR(arr)))}" alt="" loading="lazy"><span class="pc-check">${icon('check')}</span>
        <span class="pc-txt"><b>${name}</b><small>${sub}</small>${fromR(arr) ? `<em>${fromR(arr)}</em>` : ''}</span>
      </button>`; };
    body.innerHTML = `<div class="pcards grid am-list" role="radiogroup" aria-label="نوع الوحدة">
      ${ucard('all', 'كل الأنواع', chaletsCount(cs.length))}
      ${UNITS.filter((u) => count(u.rooms)).map((u) => ucard(u.rooms, u.name, `${u.guests} · ${chaletsCount(count(u.rooms))}`)).join('')}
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
  const soon = e.target.closest('[data-soon]');
  if (soon) return soonSheet(soon.dataset.soon);
  const b = e.target.closest('.opt');
  if (!b) return;
  if (b.dataset.v) {
    if (st.v !== b.dataset.v) { st.o = ''; st.r = ''; }
    st.v = b.dataset.v;
    const v = V.find((x) => x.id === st.v), m = $('#v-more');
    if (m && v) { m.hidden = false; m.href = `village.html?v=${encodeURIComponent(v.slug || v.id)}`; m.querySelector('span').textContent = `عن قرية ${v.name}`; }
  }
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

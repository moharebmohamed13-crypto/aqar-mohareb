import { sb, img, esc, num, money, icon, waLink, FOCUS } from './lib.js?v=23';
import { $, $$, params, bar, footer, calendarSheet, fmtRange, nightsBetween, stayPrice, chaletCardHtml, wireCards, iso, addDays } from './ui.js?v=26';

const s = await bar({ float: true });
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
if (v) { $('#h').textContent = `شاليهات ${v.name}`; document.title = `شاليهات ${v.name} | عقار مُحارب`; }

const nightsWord = (n) => (n === 1 ? 'ليلة' : n === 2 ? 'ليلتين' : `${num(n)} ليالي`);
const roomsOf = (c) => (c.rooms >= 3 ? 3 : Number(c.rooms) || 0);
const ROOM_CH = [['all', 'الكل'], [0, 'استوديو'], [1, 'غرفة'], [2, 'غرفتين'], [3, '٣ غرف أو أكتر']];

let busy = new Set();
async function loadBusy() {
  busy = new Set();
  if (!st.from || !st.to) return;
  const { data } = await sb.from('blocked_dates').select('chalet_id').in('chalet_id', ALL.map((c) => c.id)).gte('day', st.from).lt('day', st.to);
  (data || []).forEach((r) => busy.add(r.chalet_id));
}

function drawSearch() {
  $$('.lh-tabs [data-o]').forEach((b) => b.setAttribute('aria-selected', b.dataset.o === st.o));
  const w = $('#lh-when');
  w.hidden = st.o !== 'rent';
  w.innerHTML = st.from
    ? `${icon('cal')}<span><b>${fmtRange(st.from, st.to)}</b><small>${nightsWord(nightsBetween(st.from, st.to))} · ${num(st.g)} أفراد</small></span>`
    : `${icon('cal')}<span><b>امتى؟</b><small>اختار أيام الوصول والمغادرة</small></span>`;
  $('#lh-go').textContent = st.o === 'rent' ? (st.from ? 'شوف المتاح' : 'اختار أيامك') : 'شوف الشاليهات';
}

async function pickDates() {
  await calendarSheet({ id: null, max_guests: 10, code: '' }, {
    from: st.from, to: st.to, guests: st.g, villageName: v?.name || '',
    onDone: async (r) => { st.from = r.from; st.to = r.to; st.g = r.guests; sync(); drawSearch(); await loadBusy(); drawList(); $('#res').scrollIntoView({ behavior: 'smooth' }); },
  });
  $$('.sheet-top .sub').forEach((x) => { x.textContent = `${v?.name || ''} · اختار يوم الوصول ويوم المغادرة`; });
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
  $('#res-h').textContent = st.o === 'sale' ? 'شاليهات للبيع' : dated ? 'المتاح في أيامك' : 'شاليهات للإيجار';
  $('#res-n').textContent = list.length ? `${num(list.length)} ${list.length > 10 ? 'شاليه' : list.length > 2 ? 'شاليهات' : list.length === 2 ? 'شاليهين' : 'شاليه'}` : '';
  const L = $('#list');
  if (!list.length) {
    L.innerHTML = `<div class="lh-empty"><b>${dated ? 'مفيش شاليه فاضي في الأيام دي' : 'مفيش شاليهات هنا دلوقتي'}</b><small>${dated ? 'جرّب أيام تانية، أو كلّمنا ونشوفلك حل.' : 'كلّمنا على واتساب ونساعدك.'}</small>${dated ? '<button type="button" class="lh-btn" data-redate>غيّر الأيام</button>' : ''}</div>`;
    return;
  }
  L.innerHTML = list.map((c) => chaletCardHtml(c, { village: false })).join('');
  $$('.rcard', L).forEach((el, i) => {
    const c = list[i];
    const q = dated ? `&from=${st.from}&to=${st.to}&g=${st.g}` : '';
    $$('a[href^="chalet.html"]', el).forEach((a) => { a.href = `chalet.html?id=${c.id}${q}`; });
    if (dated) {
      const pr = stayPrice(c, st.from, st.to);
      el.querySelector('.price').innerHTML = `<b>${money(pr.total)}</b><small>${nightsWord(pr.nights)}</small>`;
    }
  });
}

function drawVillage() {
  if (!v) return;
  const pts = String(v.description || '').split(/\n+|(?<=\.)\s+/).map((x) => x.trim()).filter(Boolean).slice(0, 3);
  $('#vil').innerHTML = `<div class="lh-head"><h2>عن ${esc(v.name)}</h2></div>
    <div class="lh-vil">
      ${v.tagline ? `<p class="lh-tag">${esc(v.tagline)}</p>` : ''}
      ${pts.length ? `<ul>${pts.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
      <div class="lh-vacts">
        ${v.map_url ? `<a class="lh-btn" href="${esc(v.map_url)}" target="_blank" rel="noopener">${icon('pin')}الموقع على الخريطة</a>` : ''}
        <a class="lh-btn soft" href="village.html?v=${v.id}">${icon('eye')}تفاصيل القرية</a>
      </div>
    </div>
    ${s.whatsapp ? `<a class="f-other" href="${esc(waLink(s, 'أهلًا يا محارب، بدوّر على شاليه في قرية تانية في راس سدر'))}" target="_blank" rel="noopener"><span><b>بتدوّر على شاليه في قرية تانية؟</b><small>بنساعدك في البيع والشراء في قرى راس سدر كلها.</small></span><em>كلّمنا</em></a>` : ''}`;
  $('#vil').hidden = false;
}

document.addEventListener('click', async (e) => {
  const t = e.target.closest('[data-o]');
  if (t && t.closest('.lh-tabs')) { st.o = t.dataset.o; st.rooms = 'all'; sync(); drawSearch(); drawList(); return; }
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
void iso; void addDays;
